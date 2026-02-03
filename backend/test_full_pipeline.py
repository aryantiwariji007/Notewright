"""Test full vision + analysis pipeline."""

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
from src.processing.analysis import ClaudeAnalysisService
from src.config import Settings


def main():
    settings = Settings()
    print("Testing Full Vision + Analysis Pipeline")
    print("=" * 60)

    # Initialize services
    vision = VisionExtractionService(
        api_key=settings.anthropic_api_key,
        model=settings.vision_model,
        max_tokens=settings.vision_max_tokens,
    )
    analysis = ClaudeAnalysisService(api_key=settings.anthropic_api_key)

    # Test on the clearest handwritten image
    image_path = Path(__file__).parent.parent / "6531.jpg"

    print(f"\nProcessing: {image_path.name}")
    print("-" * 60)

    # Stage 1: Vision Extraction
    print("\n[Stage 1: Vision Extraction]")
    vision_result = vision.extract_text(image_path)
    print(f"Confidence: {vision_result.confidence:.0%}")
    print(f"Extracted Markdown:\n{vision_result.text}\n")

    # Stage 2: Analysis
    print("[Stage 2: Text Analysis]")
    analysis_result = analysis.analyze(vision_result.text)

    print(f"\nSummary: {analysis_result.summary}")
    print(f"Note Type: {analysis_result.note_type}")
    print(f"Sentiment: {analysis_result.sentiment}")

    print(f"\nKey Information:")
    for info in analysis_result.key_information:
        print(f"  - {info}")

    print(f"\nAction Items ({len(analysis_result.action_items)}):")
    for item in analysis_result.action_items:
        assignee = f" [{item.assignee}]" if item.assignee else ""
        due = f" (due: {item.due_date})" if item.due_date else ""
        print(f"  [{item.priority.upper()}]{assignee} {item.content}{due}")

    print(f"\nPeople/Companies Mentioned:")
    for customer in analysis_result.customers:
        company = f" ({customer.company})" if customer.company else ""
        print(f"  - {customer.name}{company}")
    for company in analysis_result.companies:
        print(f"  - {company} (company)")

    print(f"\nSuggested Tags: {', '.join(analysis_result.tags_suggested)}")


if __name__ == "__main__":
    main()
