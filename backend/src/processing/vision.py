"""Vision extraction service using Gemini/Claude Vision for extracting text from images."""

import base64
from dataclasses import dataclass
from pathlib import Path

from anthropic import Anthropic
from typing import Any

from src.config import get_settings

settings = get_settings()


@dataclass
class VisionResult:
    """Result from vision-based text extraction."""
    text: str              # Extracted markdown
    confidence: float      # 0-1 extraction confidence
    has_diagrams: bool     # Whether diagrams were detected
    unclear_count: int     # Number of unclear sections
    raw_response: str      # Full API response for debugging


VISION_EXTRACTION_PROMPT = """You are analyzing a handwritten/printed note. Extract ALL text exactly as written.

Instructions:
1. Preserve the original structure (headings, lists, paragraphs)
2. Use Markdown formatting:
   - # for main headings
   - ## for subheadings
   - - for bullet points
   - 1. for numbered lists
   - **bold** for emphasized text
   - > for quotes or callouts
3. Mark unclear/illegible text as [unclear: best guess]
4. Preserve dates, times, names, and numbers exactly
5. Note any diagrams/drawings as [diagram: description]

Output ONLY the extracted text in Markdown format."""


class VisionExtractionService:
    """Service for extracting text from images using AI Vision APIs (Claude or Gemini)."""

    def __init__(
        self,
        provider: str | None = None,
        api_key: str | None = None,
        model: str | None = None,
        max_tokens: int | None = None,
    ):
        self.provider = provider or settings.ai_provider
        self.api_key = api_key or (
            settings.google_api_key if self.provider == "gemini" else settings.anthropic_api_key
        )
        self.model = model or (
            "gemini-2.0-flash" if self.provider == "gemini" else settings.vision_model
        )
        self.max_tokens = max_tokens or settings.vision_max_tokens
        self._anthropic_client: Anthropic | None = None
        self._gemini_client: Any | None = None
        
        if self.provider == "gemini":
            print(f"[Vision] Initialized with Gemini provider using model: {self.model}")

    @property
    def anthropic_client(self) -> Anthropic:
        """Lazy-load the Anthropic client."""
        if self._anthropic_client is None:
            if not self.api_key:
                raise ValueError("Anthropic API key not configured")
            self._anthropic_client = Anthropic(api_key=self.api_key)
        return self._anthropic_client

    @property
    def gemini_client(self):
        """Lazy-load the Gemini client."""
        if self._gemini_client is None:
            if not self.api_key:
                raise ValueError("Google API key not configured")
            from google import genai
            self._gemini_client = genai.Client(api_key=self.api_key)
        return self._gemini_client

    def _get_gemini_config(self):
        """Get standard Gemini generation config with safety settings."""
        from google.genai import types
        return types.GenerateContentConfig(
            max_output_tokens=self.max_tokens,
            safety_settings=[
                types.SafetySetting(
                    category="HARM_CATEGORY_HARASSMENT",
                    threshold="BLOCK_NONE",
                ),
                types.SafetySetting(
                    category="HARM_CATEGORY_HATE_SPEECH",
                    threshold="BLOCK_NONE",
                ),
                types.SafetySetting(
                    category="HARM_CATEGORY_SEXUALLY_EXPLICIT",
                    threshold="BLOCK_NONE",
                ),
                types.SafetySetting(
                    category="HARM_CATEGORY_DANGEROUS_CONTENT",
                    threshold="BLOCK_NONE",
                ),
            ]
        )

    def _get_mime_type(self, file_path: Path) -> str:
        """Determine MIME type from file extension."""
        suffix = file_path.suffix.lower()
        mime_types = {
            ".jpg": "image/jpeg",
            ".jpeg": "image/jpeg",
            ".png": "image/png",
            ".gif": "image/gif",
            ".webp": "image/webp",
            ".pdf": "application/pdf",
        }
        return mime_types.get(suffix, "image/jpeg")

    def _encode_image(self, image_path: Path) -> tuple[str, str]:
        """Read and encode image as base64."""
        with open(image_path, "rb") as f:
            image_data = f.read()

        base64_data = base64.standard_b64encode(image_data).decode("utf-8")
        mime_type = self._get_mime_type(image_path)

        return base64_data, mime_type

    def _parse_vision_response(self, response) -> VisionResult:
        """Parse the vision API response into a VisionResult."""
        try:
            # Handle Gemini response object or raw text
            if hasattr(response, 'text'):
                text = response.text.strip()
            else:
                text = str(response).strip()
        except Exception as e:
            print(f"[Vision] Could not get text from response (likely safety block): {e}")
            # Try to get data from candidates if text attribute failed
            try:
                if hasattr(response, 'candidates') and response.candidates:
                    text = response.candidates[0].content.parts[0].text.strip()
                else:
                    text = ""
            except:
                text = ""

        # Count unclear markers
        unclear_count = text.count("[unclear:")

        # Check for diagram markers
        has_diagrams = "[diagram:" in text

        # Estimate confidence based on unclear markers
        # More unclear sections = lower confidence
        if not text:
            confidence = 0.0
        elif unclear_count == 0:
            confidence = 0.95
        elif unclear_count <= 2:
            confidence = 0.85
        elif unclear_count <= 5:
            confidence = 0.70
        else:
            confidence = 0.50

        return VisionResult(
            text=text,
            confidence=confidence,
            has_diagrams=has_diagrams,
            unclear_count=unclear_count,
            raw_response=str(response),
        )

    def extract_text(self, image_path: str | Path) -> VisionResult:
        """
        Extract text from an image file.

        Args:
            image_path: Path to the image file

        Returns:
            VisionResult with extracted markdown and metadata
        """
        image_path = Path(image_path)
        print(f"[Vision] Extracting text from: {image_path.name} using {self.provider}")

        if not image_path.exists():
            raise FileNotFoundError(f"Image not found: {image_path}")

        if self.provider == "gemini":
            return self._call_gemini_vision(image_path)
        
        # Default to Claude
        base64_data, mime_type = self._encode_image(image_path)
        return self._call_claude_vision(base64_data, mime_type)

    def extract_text_from_bytes(self, image_bytes: bytes, mime_type: str) -> VisionResult:
        """
        Extract text from raw image bytes.
        """
        print(f"[Vision] Extracting text from bytes using {self.provider}")
        if self.provider == "gemini":
            return self._call_gemini_vision_bytes(image_bytes, mime_type)
            
        base64_data = base64.standard_b64encode(image_bytes).decode("utf-8")
        return self._call_claude_vision(base64_data, mime_type)

    def _call_claude_vision(self, base64_data: str, mime_type: str) -> VisionResult:
        """Call Claude Vision API."""
        try:
            content_block = {}
            if mime_type == "application/pdf":
                content_block = {
                    "type": "document",
                    "source": {
                        "type": "base64",
                        "media_type": mime_type,
                        "data": base64_data,
                    },
                }
            else:
                content_block = {
                    "type": "image",
                    "source": {
                        "type": "base64",
                        "media_type": mime_type,
                        "data": base64_data,
                    },
                }

            response = self.anthropic_client.messages.create(
                model=self.model,
                max_tokens=self.max_tokens,
                messages=[
                    {
                        "role": "user",
                        "content": [
                            content_block,
                            {
                                "type": "text",
                                "text": VISION_EXTRACTION_PROMPT,
                            },
                        ],
                    }
                ],
            )

            return self._parse_vision_response(response.content[0].text)

        except Exception as e:
            print(f"[Vision] Claude Vision extraction error: {e}")
            return self._empty_result(str(e))

    def _call_gemini_vision(self, image_path: Path) -> VisionResult:
        """Call Gemini Vision API using image path."""
        try:
            from google.genai import types
            mime_type = self._get_mime_type(image_path)
            
            # Use stable model ID for reliability
            model_id = settings.vision_model 
            
            # Handle PDF
            if mime_type == "application/pdf":
                with open(image_path, "rb") as f:
                    data = f.read()
                
                response = self.gemini_client.models.generate_content(
                    model=model_id,
                    contents=[
                        VISION_EXTRACTION_PROMPT,
                        types.Part.from_bytes(data=data, mime_type=mime_type)
                    ],
                    config=self._get_gemini_config()
                )
                return self._parse_vision_response(response)

            from PIL import Image
            img = Image.open(image_path)
            
            response = self.gemini_client.models.generate_content(
                model=model_id,
                contents=[
                    VISION_EXTRACTION_PROMPT,
                    img
                ],
                config=self._get_gemini_config()
            )
            
            return self._parse_vision_response(response)
        except Exception as e:
            print(f"[Vision] Gemini Vision extraction error: {e}")
            return self._empty_result(str(e))

    def _call_gemini_vision_bytes(self, image_bytes: bytes, mime_type: str) -> VisionResult:
        """Call Gemini Vision API using image bytes."""
        try:
            from PIL import Image
            import io
            img = Image.open(io.BytesIO(image_bytes))
            model_id = settings.vision_model
            
            response = self.gemini_client.models.generate_content(
                model=model_id,
                contents=[
                    VISION_EXTRACTION_PROMPT,
                    img
                ],
                config=self._get_gemini_config()
            )
            
            return self._parse_vision_response(response)
        except Exception as e:
            print(f"[Vision] Gemini Vision extraction error: {e}")
            return self._empty_result(str(e))

    def _empty_result(self, error_msg: str) -> VisionResult:
        """Return empty result on error."""
        return VisionResult(
            text="",
            confidence=0.0,
            has_diagrams=False,
            unclear_count=0,
            raw_response=error_msg,
        )


# Singleton instance
_vision_service: VisionExtractionService | None = None


def get_vision_service() -> VisionExtractionService:
    """Get or create vision extraction service instance."""
    global _vision_service
    if _vision_service is None:
        _vision_service = VisionExtractionService()
    return _vision_service
