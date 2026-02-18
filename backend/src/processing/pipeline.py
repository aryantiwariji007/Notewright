"""Note processing pipeline - orchestrates OCR, transcription, AI analysis, and embeddings."""

from dataclasses import dataclass
from datetime import datetime
from enum import Enum
from uuid import UUID

from sqlalchemy.ext.asyncio import AsyncSession

from src.notes.models import ActionItem, Note, NoteMedia, ProcessingStatus, SourceType
from src.notes.repository import NoteRepository
from src.processing.storage import get_storage_service
# from src.processing.ocr import get_ocr_service
from src.processing.vision import get_vision_service
from src.processing.transcription import get_transcription_service
from src.processing.analysis import get_analysis_service, AnalysisResult
from src.processing.embeddings import get_embeddings_service
from src.search.vector_store import get_qdrant_service
from src.config import get_settings

settings = get_settings()


class ProcessingStage(str, Enum):
    """Processing pipeline stages."""
    RECEIVED = "received"
    STORED = "stored"
    EXTRACTING = "extracting"
    ANALYZING = "analyzing"
    EMBEDDING = "embedding"  # Future: Vector embeddings
    COMPLETED = "completed"
    FAILED = "failed"


@dataclass
class ProcessingResult:
    """Result from processing pipeline."""
    success: bool
    extracted_text: str | None = None
    analysis: AnalysisResult | None = None
    error: str | None = None
    duration_seconds: int | None = None
    language: str | None = None


class ProcessingPipeline:
    """Pipeline for processing uploaded notes."""

    def __init__(
        self,
        session: AsyncSession,
        skip_analysis: bool = False,
        capture_only: bool = True,  # New: stop after extraction, await user context
    ):
        self.session = session
        self.repository = NoteRepository(session)
        self.storage = get_storage_service()
        # self.ocr = get_ocr_service()  # OCR Disabled
        self.transcription = get_transcription_service()
        self.skip_analysis = skip_analysis
        self.capture_only = capture_only  # If True, don't run analysis until context provided

        # Initialize vision service for image text extraction
        self._vision_service = None
        has_vision_provider = (
            (settings.ai_provider == "anthropic" and settings.anthropic_api_key) or
            (settings.ai_provider == "gemini" and settings.google_api_key)
        )
        if settings.use_vision_extraction and has_vision_provider:
            try:
                self._vision_service = get_vision_service()
            except Exception:
                pass

        # Only initialize analysis service if provider is configured
        self._analysis_service = None
        has_ai_provider = (
            (settings.ai_provider == "anthropic" and settings.anthropic_api_key) or
            (settings.ai_provider == "gemini" and settings.google_api_key) or
            settings.ai_provider == "ollama"
        )
        
        if has_ai_provider and not skip_analysis:
            try:
                self._analysis_service = get_analysis_service()
            except Exception as e:
                print(f"Failed to initialize analysis service: {e}")

        # Initialize embeddings and vector store services
        self._embeddings_service = None
        self._qdrant_service = None
        try:
            self._embeddings_service = get_embeddings_service()
            self._qdrant_service = get_qdrant_service()
        except Exception:
            pass

    async def _run_analysis(
        self,
        note: Note,
        text: str,
        user_context: str | None = None,
        output_preferences: dict | None = None,
    ) -> AnalysisResult | None:
        """Run Claude analysis on the extracted text with optional user context."""
        if not self._analysis_service or not text or not text.strip():
            return None

        try:
            # Get persona and modes from settings
            persona = await self._get_analysis_persona()
            modes = await self._get_analysis_modes()
            
            # Use context-aware analysis if user provided context
            analysis = self._analysis_service.analyze(
                text,
                user_context=user_context or note.user_context,
                output_preferences=output_preferences or note.output_preferences,
                persona=persona,
                modes=modes
            )

            # Update note with analysis results
            note.summary = analysis.summary
            note.note_type = analysis.note_type

            # Build key_information with points, sentiment, tags, and reminders
            key_info = {
                "points": analysis.key_information,
                "sentiment": analysis.sentiment,
                "tags_suggested": analysis.tags_suggested,
            }

            # Add reminders if present
            if analysis.reminders:
                key_info["reminders"] = [
                    {
                        "content": r.content,
                        "due_date": r.due_date,
                        "context": r.context,
                    }
                    for r in analysis.reminders
                ]

            note.key_information = key_info
            note.detected_entities = {
                "customers": [
                    {
                        "name": c.name,
                        "company": c.company,
                        "role": c.role,
                        "email": c.email,
                        "phone": c.phone,
                        "linkedin_url": c.linkedin_url,
                        "location": c.location,
                    }
                    for c in analysis.customers
                ],
                "companies": analysis.companies,
            }

            # Create action items
            for item in analysis.action_items:
                action_item = ActionItem(
                    note_id=note.id,
                    content=item.content,
                    assignee=item.assignee,
                    priority=item.priority,
                    status="pending",
                )

                # Parse due date if provided
                if item.due_date:
                    try:
                        action_item.due_date = datetime.fromisoformat(item.due_date)
                    except ValueError:
                        pass

                self.session.add(action_item)

            # Resolve and link customers
            await self._resolve_customers(note, analysis)

            return analysis

        except Exception as e:
            print(f"Analysis error: {e}")
            return None

    async def _resolve_customers(self, note: Note, analysis: AnalysisResult) -> None:
        """Resolve detected customers and link them to the note."""
        from src.customers.service import CustomerService
        from src.customers.schemas import CustomerCreate
        
        service = CustomerService(self.session)
        
        for mention in analysis.customers:
            # Skip mentions with no name (AI extraction error)
            if not mention.name or not mention.name.strip():
                continue
                
            # 1. Resolve company if present
            company_id = None
            if mention.company and mention.company.strip():
                company = await service.get_or_create_company(mention.company.strip())
                company_id = company.id
            
            # 2. Resolve customer by name (and optionally company/job title)
            # This is a simple heuristic - can be improved with better entity resolution
            customer = await service.find_customer_by_name(mention.name.strip())
            
            if not customer:
                # Create new customer profile
                customer = await service.create_customer(CustomerCreate(
                    name=mention.name.strip(),
                    company_id=company_id,
                    job_title=mention.role,
                    email=mention.email,
                    phone=mention.phone,
                    linkedin_url=mention.linkedin_url,
                    location=mention.location
                ))
            else:
                # Update existing customer if missing info
                needs_update = False
                if not customer.email and mention.email:
                    customer.email = mention.email
                    needs_update = True
                if not customer.phone and mention.phone:
                    customer.phone = mention.phone
                    needs_update = True
                if not customer.job_title and mention.role:
                    customer.job_title = mention.role
                    needs_update = True
                if not customer.company_id and company_id:
                    customer.company_id = company_id
                    needs_update = True
                if not getattr(customer, 'linkedin_url', None) and mention.linkedin_url:
                    customer.linkedin_url = mention.linkedin_url
                    needs_update = True
                if not getattr(customer, 'location', None) and mention.location:
                    customer.location = mention.location
                    needs_update = True
                
                if needs_update:
                    self.session.add(customer)
            
            # 3. Link to note if not already linked
            if customer not in note.customers:
                note.customers.append(customer)

    async def _generate_embeddings(self, note: Note, text: str) -> None:
        """Generate and store embeddings for the note."""
        if not self._embeddings_service or not self._qdrant_service:
            return

        if not text or not text.strip():
            return

        try:
            # Generate embedding
            embedding = self._embeddings_service.embed_note(note.title, text)

            # Extract tags from key_information if available
            tags = []
            if note.key_information and isinstance(note.key_information, dict):
                tags = note.key_information.get("tags_suggested", [])

            # Store in Qdrant
            self._qdrant_service.upsert_note(
                note_id=note.id,
                embedding=embedding,
                content=text,
                title=note.title,
                source_type=note.source_type,
                note_type=note.note_type,
                processing_status=note.processing_status,
                created_at=note.created_at,
                tags=tags,
            )
        except Exception as e:
            print(f"Embedding error: {e}")

    async def process_image(self, note: Note, media: NoteMedia) -> ProcessingResult:
        """
        Process an image note through vision extraction (or OCR fallback) and analysis.

        Args:
            note: The Note object
            media: The NoteMedia object with file info

        Returns:
            ProcessingResult with extracted text and analysis
        """
        try:
            # Update status to processing
            note.processing_status = ProcessingStatus.PROCESSING.value
            await self.session.commit()

            # Get full path to the image
            full_path = self.storage.get_full_path(media.file_path)

            if not full_path.exists():
                return ProcessingResult(
                    success=False,
                    error=f"Image file not found: {media.file_path}",
                )

            # Get image info using PIL directly (skip for PDFs)
            is_pdf = full_path.suffix.lower() == ".pdf"
            if not is_pdf:
                from PIL import Image
                with Image.open(full_path) as img:
                    media.width = img.width
                    media.height = img.height

            # Extract text using Vision API or OCR fallback
            extraction_confidence = None
            if self._vision_service:
                print(f"[Pipeline] Using Vision Service for {media.file_path}")
                # Use Claude Vision for better handwriting recognition
                vision_result = self._vision_service.extract_text(full_path)
                extracted_text = vision_result.text
                extraction_confidence = vision_result.confidence
                print(f"[Pipeline] Vision Service extracted {len(extracted_text)} chars")

                # Store extraction metadata
                if not hasattr(media, 'extraction_metadata'):
                    media.extraction_metadata = {}
                media.extraction_metadata = {
                    "method": "vision",
                    "confidence": vision_result.confidence,
                    "has_diagrams": vision_result.has_diagrams,
                    "unclear_count": vision_result.unclear_count,
                    "model": settings.vision_model,
                }
            else:
                 # Vision service unavailable or failed initialization
                 raise RuntimeError("Vision service unavailable. Please configure Gemini/Claude API keys.")

            # Update media with transcription
            media.transcription = extracted_text

            # Update note with extracted content
            note.raw_content = extracted_text
            note.processed_content = extracted_text

            # If capture_only mode, stop here and await user context
            if self.capture_only and not self.skip_analysis:
                note.processing_status = ProcessingStatus.AWAITING_CONTEXT.value
                await self.session.commit()
                return ProcessingResult(
                    success=True,
                    extracted_text=extracted_text,
                    analysis=None,
                )

            # Run AI analysis (if context provided or skip_analysis)
            analysis = None
            if not self.skip_analysis:
                analysis = await self._run_analysis(note, extracted_text)

            # Generate embeddings
            await self._generate_embeddings(note, extracted_text)

            note.processing_status = ProcessingStatus.COMPLETED.value
            note.processing_error = None
            await self.session.commit()

            return ProcessingResult(
                success=True,
                extracted_text=extracted_text,
                analysis=analysis,
            )

        except Exception as e:
            note.processing_status = ProcessingStatus.FAILED.value
            note.processing_error = str(e)
            await self.session.commit()

            return ProcessingResult(
                success=False,
                error=str(e),
            )

    async def process_audio(self, note: Note, media: NoteMedia) -> ProcessingResult:
        """
        Process an audio note through speech-to-text and analysis.

        Args:
            note: The Note object
            media: The NoteMedia object with file info

        Returns:
            ProcessingResult with transcribed text and analysis
        """
        try:
            # Update status to processing
            note.processing_status = ProcessingStatus.PROCESSING.value
            await self.session.commit()

            # Get full path to the audio
            full_path = self.storage.get_full_path(media.file_path)

            if not full_path.exists():
                return ProcessingResult(
                    success=False,
                    error=f"Audio file not found: {media.file_path}",
                )

            # Transcribe audio
            result = self.transcription.transcribe(full_path)

            # Update media
            media.transcription = result["text"]
            media.duration_seconds = result.get("duration_seconds")

            # Update note with transcribed content
            note.raw_content = result["text"]
            note.processed_content = result["text"]

            # If capture_only mode, stop here and await user context
            if self.capture_only and not self.skip_analysis:
                note.processing_status = ProcessingStatus.AWAITING_CONTEXT.value
                await self.session.commit()
                return ProcessingResult(
                    success=True,
                    extracted_text=result["text"],
                    analysis=None,
                    duration_seconds=result.get("duration_seconds"),
                    language=result.get("language"),
                )

            # Run AI analysis (if context provided or skip_analysis)
            analysis = None
            if not self.skip_analysis:
                analysis = await self._run_analysis(note, result["text"])

            # Generate embeddings
            await self._generate_embeddings(note, result["text"])

            note.processing_status = ProcessingStatus.COMPLETED.value
            note.processing_error = None
            await self.session.commit()

            return ProcessingResult(
                success=True,
                extracted_text=result["text"],
                analysis=analysis,
                duration_seconds=result.get("duration_seconds"),
                language=result.get("language"),
            )

        except Exception as e:
            note.processing_status = ProcessingStatus.FAILED.value
            note.processing_error = str(e)
            await self.session.commit()

            return ProcessingResult(
                success=False,
                error=str(e),
            )

    async def process_text(self, note: Note) -> ProcessingResult:
        """
        Process a text note through analysis only.

        Args:
            note: The Note object with text content

        Returns:
            ProcessingResult with analysis
        """
        try:
            note.processing_status = ProcessingStatus.PROCESSING.value
            await self.session.commit()

            text = note.raw_content or note.processed_content or ""

            # If capture_only mode, stop here and await user context
            if self.capture_only and not self.skip_analysis:
                note.processing_status = ProcessingStatus.AWAITING_CONTEXT.value
                await self.session.commit()
                return ProcessingResult(
                    success=True,
                    extracted_text=text,
                    analysis=None,
                )

            # Run AI analysis
            analysis = None
            if not self.skip_analysis:
                analysis = await self._run_analysis(note, text)

            # Generate embeddings
            await self._generate_embeddings(note, text)

            note.processing_status = ProcessingStatus.COMPLETED.value
            note.processing_error = None
            await self.session.commit()

            return ProcessingResult(
                success=True,
                extracted_text=text,
                analysis=analysis,
            )

        except Exception as e:
            note.processing_status = ProcessingStatus.FAILED.value
            note.processing_error = str(e)
            await self.session.commit()

            return ProcessingResult(
                success=False,
                error=str(e),
            )

    async def process_note(self, note_id: UUID) -> ProcessingResult:
        """
        Process a note based on its source type.

        Args:
            note_id: UUID of the note to process

        Returns:
            ProcessingResult
        """
        note = await self.repository.get_by_id(note_id)
        if not note:
            return ProcessingResult(success=False, error="Note not found")

        # For text notes without media, just run analysis
        if note.source_type == SourceType.TEXT.value:
            return await self.process_text(note)

        if not note.media:
            return ProcessingResult(success=False, error="No media attached to note")

        media = note.media[0]  # Process first media item

        if note.source_type == SourceType.IMAGE.value:
            return await self.process_image(note, media)
        if note.source_type == SourceType.VOICE.value:
            return await self.process_audio(note, media)

        return ProcessingResult(
            success=False,
            error=f"Unknown source type: {note.source_type}",
        )

    async def analyze_note(
        self,
        note_id: UUID,
        user_context: str | None = None,
        output_preferences: dict | None = None,
        labels: list[str] | None = None,
    ) -> ProcessingResult:
        """
        Run analysis on an existing note with user context.

        Args:
            note_id: UUID of the note to analyze
            user_context: User-provided context about what this note is about
            output_preferences: What the user wants extracted (action_items, reminders, key_info)
            labels: User-provided labels for the note

        Returns:
            ProcessingResult with analysis
        """
        note = await self.repository.get_by_id(note_id)
        if not note:
            return ProcessingResult(success=False, error="Note not found")

        text = note.processed_content or note.raw_content
        
        # If content is missing but media exists, try to extract it first
        if not text or not text.strip():
            if note.media:
                print(f"[Pipeline] Note {note_id} has no content but has media. Attempting extraction first.")
                media = note.media[0]
                
                # We use capture_only=True to ensure we stop after extraction before running our specific analysis
                original_capture_only = self.capture_only
                self.capture_only = True
                
                if note.source_type == SourceType.IMAGE.value:
                    ext_result = await self.process_image(note, media)
                elif note.source_type == SourceType.VOICE.value:
                    ext_result = await self.process_audio(note, media)
                else:
                    return ProcessingResult(success=False, error=f"Unsupported source type for extraction: {note.source_type}")
                
                self.capture_only = original_capture_only
                
                if not ext_result.success:
                    return ext_result
                
                text = ext_result.extracted_text
                
            if not text or not text.strip():
                return ProcessingResult(success=False, error="Note has no content to analyze and extraction failed or returned nothing")

        try:
            # Update note with user-provided context
            if user_context is not None:
                note.user_context = user_context
            if output_preferences is not None:
                note.output_preferences = output_preferences
            if labels is not None:
                current_metadata = note.note_metadata or {}
                current_metadata["labels"] = labels
                note.note_metadata = current_metadata

            # Clear existing action items before re-analysis
            for action_item in note.action_items:
                await self.session.delete(action_item)

            # Run analysis with context
            analysis = await self._run_analysis(
                note,
                text,
                user_context=user_context,
                output_preferences=output_preferences,
            )

            # Regenerate embeddings with updated analysis
            await self._generate_embeddings(note, text)

            # Update status to completed
            note.processing_status = ProcessingStatus.COMPLETED.value
            await self.session.commit()

            return ProcessingResult(
                success=True,
                extracted_text=text,
                analysis=analysis,
            )

        except Exception as e:
            print(f"Error in analyze_note: {e}")
            note.processing_status = ProcessingStatus.FAILED.value
            note.processing_error = str(e)
            await self.session.commit()
            return ProcessingResult(
                success=False,
                error=str(e),
            )
    async def _get_analysis_persona(self) -> str:
        """Get the configured analysis persona from settings table."""
        try:
            from src.settings.models import UserSetting
            from sqlalchemy import select
            result = await self.session.execute(
                select(UserSetting.value).where(UserSetting.key == "analysis_persona")
            )
            persona = result.scalar_one_or_none()
            return persona or settings.analysis_persona
        except Exception as e:
            print(f"Error fetching analysis persona: {e}")
            return settings.analysis_persona

    async def _get_analysis_modes(self) -> list[str] | None:
        """Get the configured analysis modes from settings table."""
        try:
            import json
            from src.settings.models import UserSetting
            from sqlalchemy import select
            result = await self.session.execute(
                select(UserSetting.value).where(UserSetting.key == "analysis_modes")
            )
            val = result.scalar_one_or_none()
            if val:
                return json.loads(val)
            return None
        except Exception as e:
            print(f"Error fetching analysis modes: {e}")
            return None
