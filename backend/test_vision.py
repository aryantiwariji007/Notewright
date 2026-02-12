"""Quick test script for vision extraction pipeline."""

import os
import sys
from pathlib import Path

# Load .env from project root
from dotenv import load_dotenv
env_path = Path(__file__).parent.parent / ".env"
load_dotenv(env_path)

# Add src to path
sys.path.insert(0, str(Path(__file__).parent / "src"))

from src.processing.vision import VisionExtractionService
from src.config import Settings

def main():
    # Create fresh settings instance (bypasses lru_cache which may have cached empty values)
    settings = Settings()
    print(f"Vision extraction enabled: {settings.use_vision_extraction}")
    print(f"Vision model: {settings.vision_model}")
    print(f"API key configured: {'Yes' if settings.anthropic_api_key else 'No'}")
    print("-" * 50)

    # Initialize vision service - let it load its own defaults from settings
    # unless we want to override them.
    provider = settings.ai_provider
    api_key = settings.google_api_key if provider == "gemini" else settings.anthropic_api_key
    model = "gemini-3-flash-preview" if provider == "gemini" else settings.vision_model

    print(f"Using provider: {provider}")
    print(f"Using model: {model}")

    vision = VisionExtractionService(
        provider=provider,
        api_key=api_key,
        model=model,
        max_tokens=settings.vision_max_tokens,
    )

    # Test images - include both storage PNGs and root JPGs
    image_dir = Path(__file__).parent / "storage" / "images"
    root_dir = Path(__file__).parent.parent

    images = list(image_dir.glob("*.png")) + list(root_dir.glob("*.jpg"))

    print(f"Found {len(images)} images to process\n")

    for image_path in images:
        print(f"Processing: {image_path.name}")
        print("=" * 50)

        result = vision.extract_text(image_path)

        print(f"Confidence: {result.confidence:.0%}")
        print(f"Has diagrams: {result.has_diagrams}")
        print(f"Unclear sections: {result.unclear_count}")
        print("\n--- Extracted Text ---")
        # Handle unicode characters that Windows terminal can't display
        try:
            print(result.text)
        except UnicodeEncodeError:
            print(result.text.encode('utf-8', errors='replace').decode('utf-8'))
        print("\n")


if __name__ == "__main__":
    main()
