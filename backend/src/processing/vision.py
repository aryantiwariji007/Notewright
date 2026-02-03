"""Vision extraction service using Claude Vision for extracting text from images."""

import base64
from dataclasses import dataclass
from pathlib import Path

from anthropic import Anthropic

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
    """Service for extracting text from images using Claude Vision API."""

    def __init__(
        self,
        api_key: str | None = None,
        model: str | None = None,
        max_tokens: int | None = None,
    ):
        self.api_key = api_key or settings.anthropic_api_key
        self.model = model or settings.vision_model
        self.max_tokens = max_tokens or settings.vision_max_tokens
        self._client: Anthropic | None = None

    @property
    def client(self) -> Anthropic:
        """Lazy-load the Anthropic client."""
        if self._client is None:
            if not self.api_key:
                raise ValueError("Anthropic API key not configured")
            self._client = Anthropic(api_key=self.api_key)
        return self._client

    def _get_mime_type(self, file_path: Path) -> str:
        """Determine MIME type from file extension."""
        suffix = file_path.suffix.lower()
        mime_types = {
            ".jpg": "image/jpeg",
            ".jpeg": "image/jpeg",
            ".png": "image/png",
            ".gif": "image/gif",
            ".webp": "image/webp",
        }
        return mime_types.get(suffix, "image/jpeg")

    def _encode_image(self, image_path: Path) -> tuple[str, str]:
        """Read and encode image as base64."""
        with open(image_path, "rb") as f:
            image_data = f.read()

        base64_data = base64.standard_b64encode(image_data).decode("utf-8")
        mime_type = self._get_mime_type(image_path)

        return base64_data, mime_type

    def _parse_vision_response(self, response_text: str) -> VisionResult:
        """Parse the vision API response into a VisionResult."""
        text = response_text.strip()

        # Count unclear markers
        unclear_count = text.count("[unclear:")

        # Check for diagram markers
        has_diagrams = "[diagram:" in text

        # Estimate confidence based on unclear markers
        # More unclear sections = lower confidence
        if unclear_count == 0:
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
            raw_response=response_text,
        )

    def extract_text(self, image_path: str | Path) -> VisionResult:
        """
        Extract text from an image file using Claude Vision.

        Args:
            image_path: Path to the image file

        Returns:
            VisionResult with extracted markdown and metadata
        """
        image_path = Path(image_path)

        if not image_path.exists():
            raise FileNotFoundError(f"Image not found: {image_path}")

        # Encode the image
        base64_data, mime_type = self._encode_image(image_path)

        return self._call_vision_api(base64_data, mime_type)

    def extract_text_from_bytes(self, image_bytes: bytes, mime_type: str) -> VisionResult:
        """
        Extract text from raw image bytes using Claude Vision.

        Args:
            image_bytes: Raw image bytes
            mime_type: MIME type of the image (e.g., "image/jpeg")

        Returns:
            VisionResult with extracted markdown and metadata
        """
        base64_data = base64.standard_b64encode(image_bytes).decode("utf-8")
        return self._call_vision_api(base64_data, mime_type)

    def _call_vision_api(self, base64_data: str, mime_type: str) -> VisionResult:
        """
        Call Claude Vision API with the encoded image.

        Args:
            base64_data: Base64 encoded image data
            mime_type: MIME type of the image

        Returns:
            VisionResult with extracted text and metadata
        """
        try:
            response = self.client.messages.create(
                model=self.model,
                max_tokens=self.max_tokens,
                messages=[
                    {
                        "role": "user",
                        "content": [
                            {
                                "type": "image",
                                "source": {
                                    "type": "base64",
                                    "media_type": mime_type,
                                    "data": base64_data,
                                },
                            },
                            {
                                "type": "text",
                                "text": VISION_EXTRACTION_PROMPT,
                            },
                        ],
                    }
                ],
            )

            response_text = response.content[0].text
            return self._parse_vision_response(response_text)

        except Exception as e:
            print(f"Vision extraction error: {e}")
            # Return empty result on error
            return VisionResult(
                text="",
                confidence=0.0,
                has_diagrams=False,
                unclear_count=0,
                raw_response=str(e),
            )


# Singleton instance
_vision_service: VisionExtractionService | None = None


def get_vision_service() -> VisionExtractionService:
    """Get or create vision extraction service instance."""
    global _vision_service
    if _vision_service is None:
        _vision_service = VisionExtractionService()
    return _vision_service
