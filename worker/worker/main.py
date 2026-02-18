"""ARQ Worker configuration and tasks for NoteWright processing pipeline."""

import os
import sys
from uuid import UUID

# Add backend source to path for shared code BEFORE any backend imports
# In Docker: backend is mounted at /app/backend
# Locally: backend is at ../../backend relative to this file
backend_docker_path = '/app/backend'
backend_local_path = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..', 'backend'))

if os.path.exists(backend_docker_path):
    sys.path.insert(0, backend_docker_path)
elif os.path.exists(backend_local_path):
    sys.path.insert(0, backend_local_path)

from arq.connections import RedisSettings

# Now we can import from backend
from dotenv import load_dotenv

# Load .env from project root
dotenv_path = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..', '.env'))
if os.path.exists(dotenv_path):
    load_dotenv(dotenv_path)
    print(f"[Worker] Loaded environment from {dotenv_path}")
else:
    # Try backend folder
    dotenv_path = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..', 'backend', '.env'))
    if os.path.exists(dotenv_path):
        load_dotenv(dotenv_path)
        print(f"[Worker] Loaded environment from {dotenv_path}")

from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker, create_async_engine

from src.config import get_settings
from src.processing.pipeline import ProcessingPipeline
from src.processing.embeddings import get_embeddings_service
from src.processing.transcription import get_transcription_service
from src.search.vector_store import get_qdrant_service
from src.notes.repository import NoteRepository
# Import models to ensure SQLAlchemy can resolve relationships
from src.notes.models import Note, ActionItem, NoteMedia
from src.customers.models import Customer, Company
from src.categories.models import Category

settings = get_settings()


async def process_note_task(ctx: dict, note_id: str) -> dict:
    """
    Process a note through the full pipeline (OCR/STT, analysis, embeddings).

    Args:
        ctx: ARQ context containing session_maker
        note_id: UUID string of the note to process

    Returns:
        dict with status and any error message
    """
    print(f"[Worker] Processing note: {note_id}")

    session_maker = ctx.get("session_maker")
    if not session_maker:
        return {"status": "failed", "note_id": note_id, "error": "Session maker not initialized"}

    try:
        async with session_maker() as session:
            pipeline = ProcessingPipeline(session)
            result = await pipeline.process_note(UUID(note_id))

            if result.success:
                print(f"[Worker] Note {note_id} processed successfully")
                return {
                    "status": "completed",
                    "note_id": note_id,
                    "extracted_text_length": len(result.extracted_text) if result.extracted_text else 0,
                    "has_analysis": result.analysis is not None,
                }
            else:
                print(f"[Worker] Note {note_id} processing failed: {result.error}")
                return {
                    "status": "failed",
                    "note_id": note_id,
                    "error": result.error,
                }

    except Exception as e:
        import traceback
        error_msg = f"[Worker] Error processing note {note_id}: {str(e)}\n{traceback.format_exc()}"
        print(error_msg)
        return {"status": "failed", "note_id": note_id, "error": str(e)}


async def generate_embeddings_task(ctx: dict, note_id: str) -> dict:
    """
    Generate embeddings for a note (can be used for reprocessing embeddings only).

    Args:
        ctx: ARQ context containing session_maker and services
        note_id: UUID string of the note

    Returns:
        dict with status and any error message
    """
    print(f"[Worker] Generating embeddings for note: {note_id}")

    session_maker = ctx.get("session_maker")
    embeddings_service = ctx.get("embeddings_service")
    qdrant_service = ctx.get("qdrant_service")

    if not session_maker:
        return {"status": "failed", "note_id": note_id, "error": "Session maker not initialized"}

    if not embeddings_service or not qdrant_service:
        return {"status": "failed", "note_id": note_id, "error": "Embeddings services not initialized"}

    try:
        async with session_maker() as session:
            repo = NoteRepository(session)
            note = await repo.get_by_id(UUID(note_id))

            if not note:
                return {"status": "failed", "note_id": note_id, "error": "Note not found"}

            text = note.processed_content or note.raw_content
            if not text or not text.strip():
                return {"status": "failed", "note_id": note_id, "error": "Note has no content"}

            # Generate embedding
            embedding = embeddings_service.embed_note(note.title, text)

            # Extract tags from key_information if available
            tags = []
            if note.key_information and isinstance(note.key_information, dict):
                tags = note.key_information.get("tags_suggested", [])

            # Store in Qdrant
            qdrant_service.upsert_note(
                note_id=note.id,
                embedding=embedding,
                title=note.title,
                source_type=note.source_type,
                note_type=note.note_type,
                processing_status=note.processing_status,
                created_at=note.created_at,
                tags=tags,
            )

            print(f"[Worker] Embeddings generated for note {note_id}")
            return {"status": "completed", "note_id": note_id, "embedding_dimension": len(embedding)}

    except Exception as e:
        print(f"[Worker] Error generating embeddings for note {note_id}: {e}")
        return {"status": "failed", "note_id": note_id, "error": str(e)}


async def reanalyze_note_task(ctx: dict, note_id: str) -> dict:
    """
    Re-run AI analysis on a note (without OCR/transcription).

    Args:
        ctx: ARQ context containing session_maker
        note_id: UUID string of the note

    Returns:
        dict with status and any error message
    """
    print(f"[Worker] Re-analyzing note: {note_id}")

    session_maker = ctx.get("session_maker")
    if not session_maker:
        return {"status": "failed", "note_id": note_id, "error": "Session maker not initialized"}

    try:
        async with session_maker() as session:
            pipeline = ProcessingPipeline(session)
            result = await pipeline.analyze_note(UUID(note_id))

            if result.success:
                print(f"[Worker] Note {note_id} re-analyzed successfully")
                return {
                    "status": "completed",
                    "note_id": note_id,
                    "has_analysis": result.analysis is not None,
                }
            else:
                print(f"[Worker] Note {note_id} re-analysis failed: {result.error}")
                return {"status": "failed", "note_id": note_id, "error": result.error}

    except Exception as e:
        print(f"[Worker] Error re-analyzing note {note_id}: {e}")
        return {"status": "failed", "note_id": note_id, "error": str(e)}


async def startup(ctx: dict) -> None:
    """
    Initialize worker on startup.

    Pre-loads ML models and initializes database connections.
    """
    print("[Worker] Starting NoteWright worker...")

    # Create async database engine and session maker
    engine = create_async_engine(
        settings.database_url,
        pool_pre_ping=True,
        pool_size=5,
        max_overflow=10,
    )

    session_maker = async_sessionmaker(
        engine,
        class_=AsyncSession,
        expire_on_commit=False,
        autocommit=False,
        autoflush=False,
    )

    ctx["engine"] = engine
    ctx["session_maker"] = session_maker
    print("[Worker] Database connection initialized")

    print("[Worker] Loading AI models...")
    
    try:
        # Load embeddings model
        embeddings_service = get_embeddings_service()
        print(f"[Worker] Loading embeddings model: {embeddings_service.model_name}...")
        _ = embeddings_service.model  # Trigger load
        ctx["embeddings_service"] = embeddings_service
        print("[Worker] Embeddings model loaded")
    except Exception as e:
        print(f"[Worker] Error loading embeddings model: {e}")
        ctx["embeddings_service"] = None

    try:
        # Load transcription model
        transcription_service = get_transcription_service()
        print(f"[Worker] Loading transcription model: {transcription_service.model_size}...")
        # Trigger load - accessing private method but necessary for eager load
        _ = transcription_service._load_model() 
        ctx["transcription_service"] = transcription_service
        print("[Worker] Transcription model loaded")
    except Exception as e:
        print(f"[Worker] Error loading transcription model: {e}")
        ctx["transcription_service"] = None

    # try:
    #     # Load OCR model
    #     from src.processing.ocr import get_ocr_service
    #     ocr_service = get_ocr_service()
    #     print(f"[Worker] Loading OCR model ({ocr_service.engine})...")
    #     ocr_service._load_model()
    #     ctx["ocr_service"] = ocr_service
    #     print("[Worker] OCR model loaded")
    # except Exception as e:
    #     print(f"[Worker] Warning: Failed to load OCR model: {e}")
    #     ctx["ocr_service"] = None

    try:
        # Initialize Qdrant service
        qdrant_service = get_qdrant_service()
        _ = qdrant_service.client  # Trigger lazy load and collection creation
        ctx["qdrant_service"] = qdrant_service
        print("[Worker] Qdrant connection initialized")
    except Exception as e:
        print(f"[Worker] Warning: Failed to connect to Qdrant: {e}")
        ctx["qdrant_service"] = None

    print("[Worker] Startup complete - ready to process jobs")


async def shutdown(ctx: dict) -> None:
    """Cleanup on worker shutdown."""
    print("[Worker] Shutting down NoteWright worker...")

    # Dispose of database engine
    engine = ctx.get("engine")
    if engine:
        await engine.dispose()
        print("[Worker] Database connection closed")

    print("[Worker] Shutdown complete")


class WorkerSettings:
    """ARQ Worker settings."""

    functions = [
        process_note_task,
        generate_embeddings_task,
        reanalyze_note_task,
    ]
    on_startup = startup
    on_shutdown = shutdown
    # Determine Redis settings
    redis_url = os.getenv("REDIS_URL")
    if redis_url and "://" in redis_url:
        # Parse redis://host:port
        try:
            host_port = redis_url.split("://")[1]
            if ":" in host_port:
                redis_host = host_port.split(":")[0]
                redis_port = int(host_port.split(":")[1])
            else:
                redis_host = host_port
                redis_port = 6379
        except Exception:
            redis_host = os.getenv("REDIS_HOST", "localhost")
            redis_port = int(os.getenv("REDIS_PORT", "6379"))
    else:
        redis_host = os.getenv("REDIS_HOST", "localhost")
        redis_port = int(os.getenv("REDIS_PORT", "6379"))

    redis_settings = RedisSettings(
        host=redis_host,
        port=redis_port,
        conn_timeout=30,
    )
    max_jobs = 5
    job_timeout = 1200  # Increased to 20 minutes
