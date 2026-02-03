"""OCR service using Tesseract for extracting text from images."""

import io
from pathlib import Path

import pytesseract
from PIL import Image, ImageEnhance, ImageFilter

from src.config import get_settings

settings = get_settings()


class OCRService:
    """Service for extracting text from images using Tesseract OCR."""

    def __init__(self, language: str = "eng"):
        self.language = language
        # Tesseract config for better handwriting recognition
        self.config = "--oem 3 --psm 6"

    def preprocess_image(self, image: Image.Image) -> Image.Image:
        """
        Preprocess image for better OCR results.

        Steps:
        1. Convert to grayscale
        2. Enhance contrast
        3. Apply slight sharpening
        4. Resize if too small
        """
        # Convert to grayscale
        if image.mode != "L":
            image = image.convert("L")

        # Resize small images
        min_dimension = 1000
        if min(image.size) < min_dimension:
            scale = min_dimension / min(image.size)
            new_size = (int(image.width * scale), int(image.height * scale))
            image = image.resize(new_size, Image.Resampling.LANCZOS)

        # Enhance contrast
        enhancer = ImageEnhance.Contrast(image)
        image = enhancer.enhance(1.5)

        # Sharpen slightly
        image = image.filter(ImageFilter.SHARPEN)

        return image

    def extract_text(self, image_path: str | Path) -> str:
        """
        Extract text from an image file.

        Args:
            image_path: Path to the image file

        Returns:
            Extracted text string
        """
        image = Image.open(image_path)
        return self.extract_text_from_image(image)

    def extract_text_from_image(self, image: Image.Image) -> str:
        """
        Extract text from a PIL Image object.

        Args:
            image: PIL Image object

        Returns:
            Extracted text string
        """
        # Preprocess the image
        processed = self.preprocess_image(image)

        # Run OCR
        text = pytesseract.image_to_string(
            processed,
            lang=self.language,
            config=self.config,
        )

        # Clean up the text
        text = self._clean_text(text)

        return text

    def extract_text_from_bytes(self, image_bytes: bytes) -> str:
        """
        Extract text from image bytes.

        Args:
            image_bytes: Raw image bytes

        Returns:
            Extracted text string
        """
        image = Image.open(io.BytesIO(image_bytes))
        return self.extract_text_from_image(image)

    def _clean_text(self, text: str) -> str:
        """Clean up extracted text."""
        # Remove excessive whitespace
        lines = [line.strip() for line in text.split("\n")]
        lines = [line for line in lines if line]  # Remove empty lines

        # Join with single newlines
        text = "\n".join(lines)

        return text

    def get_image_info(self, image_path: str | Path) -> dict:
        """Get information about an image."""
        image = Image.open(image_path)
        return {
            "width": image.width,
            "height": image.height,
            "format": image.format,
            "mode": image.mode,
        }


# Singleton instance
_ocr_service: OCRService | None = None


def get_ocr_service() -> OCRService:
    """Get or create OCR service instance."""
    global _ocr_service
    if _ocr_service is None:
        _ocr_service = OCRService()
    return _ocr_service
