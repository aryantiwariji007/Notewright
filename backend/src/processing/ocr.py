import io
import os
from pathlib import Path

# Disable oneDNN/MKLDNN to prevent "ConvertPirAttribute2RuntimeAttribute" errors on some CPUs
os.environ["FLAGS_use_onednn"] = "0"
os.environ["FLAGS_use_mkldnn"] = "0"
os.environ["ENABLE_ONEDNN"] = "0"
os.environ["KMP_DUPLICATE_LIB_OK"] = "TRUE"

import numpy as np
from PIL import Image, ImageEnhance, ImageFilter

from src.config import get_settings

settings = get_settings()


class OCRService:
    """Service for extracting text from images using PaddleOCR or EasyOCR."""

    def __init__(self, language: str = "en", engine: str | None = None):
        self.language = language
        self.engine = engine or getattr(settings, "ocr_engine", "paddle")
        self.ocr = None
        self._initialized = False

    def _load_model(self):
        """Lazy loader for OCR models."""
        if self._initialized:
            return

        if self.engine == "paddle":
            try:
                from paddleocr import PaddleOCR
                print(f"[OCR] Loading PaddleOCR model (lang={self.language})...")
                # use_angle_cls=True enables orientation classification
                self.ocr = PaddleOCR(use_angle_cls=True, lang=self.language, show_log=False)
                self._initialized = True
            except Exception as e:
                print(f"Warning: Failed to initialize PaddleOCR: {e}")
                print("Falling back to EasyOCR if available...")
                self.engine = "easyocr"

        if self.engine == "easyocr" and not self._initialized:
            try:
                import easyocr
                print(f"[OCR] Loading EasyOCR model (lang={self.language})...")
                self.ocr = easyocr.Reader([self.language])
                self.engine = "easyocr"
                self._initialized = True
            except Exception as e:
                print(f"Error: Failed to initialize EasyOCR: {e}")
                self.ocr = None
                self._initialized = True

    def preprocess_image(self, image: Image.Image) -> Image.Image:
        """
        Preprocess image for better OCR results.
        Uses a more sophisticated enhancement chain.
        """
        # 1. Convert to RGB
        if image.mode != "RGB":
            image = image.convert("RGB")

        # 2. Rescale if too small
        min_dimension = 1500  # Increased for better detail
        if min(image.size) < min_dimension:
            scale = min_dimension / min(image.size)
            new_size = (int(image.width * scale), int(image.height * scale))
            image = image.resize(new_size, Image.Resampling.LANCZOS)

        # 3. Enhance Contrast & Brightness
        image = ImageEnhance.Contrast(image).enhance(1.4)
        image = ImageEnhance.Brightness(image).enhance(1.1)
        
        # 4. Sharpening (helpful for handwriting)
        image = image.filter(ImageFilter.SHARPEN)
        
        return image

    def refine_image_v2(self, image: Image.Image) -> Image.Image:
        """Second stage refinement for difficult text (e.g., binarization)."""
        # Convert to grayscale
        gray = image.convert("L")
        # Increase contrast heavily
        gray = ImageEnhance.Contrast(gray).enhance(2.0)
        # Apply a slight blur to remove noise then sharpen
        gray = gray.filter(ImageFilter.SMOOTH_MORE)
        gray = gray.filter(ImageFilter.SHARPEN)
        return gray

    def extract_text(self, image_path: str | Path) -> str:
        """
        Extract text from an image file using the configured engine.
        """
        self._load_model()
        if self.ocr is None:
            return ""

        # Check for PDF
        path = Path(image_path)
        if path.suffix.lower() == '.pdf':
             # Return placeholder if we reached here (Vision API failed or disabled)
             return "[System] PDF content could not be extracted via standard OCR. Please configure Vision API for PDF support."
            
        # Load and preprocess
        image = Image.open(image_path)
        processed = self.preprocess_image(image)
        img_array = np.array(processed)
        
        if self.engine == "paddle":
            # Stage 1: Standard extraction
            result = self.ocr.ocr(img_array)
            text1 = self._process_result(result)
            
            # Stage 2: Refined pass if sparse
            if len(text1.strip()) < 50:
                refined = self.refine_image_v2(processed)
                img_array_v2 = np.array(refined.convert("RGB"))
                result_v2 = self.ocr.ocr(img_array_v2)
                text2 = self._process_result(result_v2)
                return text2 if len(text2) > len(text1) else text1
            return text1
        else:
            # EasyOCR extraction
            # detail=0 returns only the text strings
            result = self.ocr.readtext(img_array, detail=0)
            return "\n".join(result)

    def extract_text_from_image(self, image: Image.Image) -> str:
        """
        Extract text from a PIL Image object.
        """
        self._load_model()
        if self.ocr is None:
            return ""

        processed = self.preprocess_image(image)
        img_array = np.array(processed)

        if self.engine == "paddle":
            result = self.ocr.ocr(img_array)
            return self._process_result(result)
        else:
            result = self.ocr.readtext(img_array, detail=0)
            return "\n".join(result)

    def _process_result(self, result) -> str:
        """Process engine results into a single string."""
        if not result:
            return ""
            
        if self.engine == "paddle":
            if result[0] is None:
                return ""
            # Paddle structure: [[[[box], (text, conf)], ...]]
            text_lines = []
            for line in result:
                for word_info in line:
                    if isinstance(word_info, list) and len(word_info) > 1:
                        text_lines.append(word_info[1][0])
            return "\n".join(text_lines)
        else:
            # EasyOCR detail=0 already returns List[str]
            if isinstance(result, list):
                return "\n".join([res for res in result])
            return str(result)

    def extract_text_from_bytes(self, image_bytes: bytes) -> str:
        """
        Extract text from image bytes.
        """
        image = Image.open(io.BytesIO(image_bytes))
        return self.extract_text_from_image(image)

    def get_image_info(self, image_path: str | Path) -> dict:
        """Get information about an image."""
        path = Path(image_path)
        if path.suffix.lower() == '.pdf':
            return {
                "width": 0,
                "height": 0,
                "format": "PDF",
                "mode": "RGB",
            }

        try:
            image = Image.open(image_path)
            return {
                "width": image.width,
                "height": image.height,
                "format": image.format,
                "mode": image.mode,
            }
        except Exception:
            return {
                "width": 0,
                "height": 0,
                "format": "UNKNOWN",
                "mode": "RGB",
            }


# Singleton instance
_ocr_service: OCRService | None = None


def get_ocr_service() -> OCRService:
    """Get or create OCR service instance."""
    global _ocr_service
    if _ocr_service is None:
        _ocr_service = OCRService()
    return _ocr_service
