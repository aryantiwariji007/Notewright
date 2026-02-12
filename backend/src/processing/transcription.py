"""Speech-to-text transcription service using Whisper."""

import os
from pathlib import Path
from typing import Literal

from src.config import get_settings

settings = get_settings()

# Whisper model sizes
ModelSize = Literal["tiny", "base", "small", "medium", "large-v3"]


class TranscriptionService:
    """Service for transcribing audio to text using Whisper."""

    def __init__(self, model_size: ModelSize | None = None):
        self.model_size = model_size or settings.whisper_model
        self._model = None

    def _load_model(self):
        """Lazy load the Whisper model."""
        if self._model is None:
            try:
                from faster_whisper import WhisperModel

                # Use CPU by default, can be changed to "cuda" for GPU
                self._model = WhisperModel(
                    self.model_size,
                    device="cpu",
                    compute_type="int8",
                )
            except ImportError:
                # Fallback to openai-whisper if faster-whisper not available
                import whisper

                self._model = whisper.load_model(self.model_size)
                self._use_faster_whisper = False
            else:
                self._use_faster_whisper = True

        return self._model

    def transcribe(self, audio_path: str | Path) -> dict:
        """
        Transcribe an audio file to text.

        Args:
            audio_path: Path to the audio file

        Returns:
            dict with text, language, and duration
        """
        audio_path = Path(audio_path)
        
        model = self._load_model()
        audio_path_str = str(audio_path)

        if self._use_faster_whisper:
            return self._transcribe_faster_whisper(model, audio_path_str)
        else:
            return self._transcribe_openai_whisper(model, audio_path_str)

    def _transcribe_faster_whisper(self, model, audio_path: str) -> dict:
        """Transcribe using faster-whisper."""
        segments, info = model.transcribe(
            audio_path,
            beam_size=5,
            language=None,  # Auto-detect
            vad_filter=True,  # Filter out non-speech
        )

        # Collect all segments
        text_segments = []
        for segment in segments:
            text_segments.append(segment.text.strip())

        full_text = " ".join(text_segments)

        return {
            "text": full_text,
            "language": info.language,
            "language_probability": info.language_probability,
            "duration_seconds": int(info.duration),
        }

    def _transcribe_openai_whisper(self, model, audio_path: str) -> dict:
        """Transcribe using openai-whisper."""
        result = model.transcribe(
            audio_path,
            language=None,  # Auto-detect
        )

        return {
            "text": result["text"].strip(),
            "language": result.get("language", "unknown"),
            "language_probability": None,
            "duration_seconds": None,  # Would need to calculate separately
        }

    def get_audio_duration(self, audio_path: str | Path) -> int | None:
        """Get the duration of an audio file in seconds."""
        try:
            import subprocess
            import json

            result = subprocess.run(
                [
                    "ffprobe",
                    "-v", "quiet",
                    "-print_format", "json",
                    "-show_format",
                    str(audio_path),
                ],
                capture_output=True,
                text=True,
            )

            if result.returncode == 0:
                data = json.loads(result.stdout)
                duration = float(data["format"]["duration"])
                return int(duration)
        except Exception:
            pass

        return None


# Singleton instance
_transcription_service: TranscriptionService | None = None


def get_transcription_service() -> TranscriptionService:
    """Get or create transcription service instance."""
    global _transcription_service
    if _transcription_service is None:
        _transcription_service = TranscriptionService()
    return _transcription_service
