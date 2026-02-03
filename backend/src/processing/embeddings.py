"""Embeddings service using sentence-transformers."""

from functools import lru_cache
from typing import List

import numpy as np

from src.config import get_settings

settings = get_settings()


class EmbeddingsService:
    """Service for generating text embeddings using sentence-transformers."""

    def __init__(self, model_name: str = "all-MiniLM-L6-v2"):
        """
        Initialize the embeddings service.

        Args:
            model_name: The sentence-transformers model to use.
                       Default is all-MiniLM-L6-v2 (384 dimensions, fast, good quality).
        """
        self.model_name = model_name
        self._model = None

    @property
    def model(self):
        """Lazy load the model to avoid slow startup."""
        if self._model is None:
            from sentence_transformers import SentenceTransformer

            self._model = SentenceTransformer(self.model_name)
        return self._model

    @property
    def embedding_dimension(self) -> int:
        """Get the dimension of embeddings produced by this model."""
        # all-MiniLM-L6-v2 produces 384-dimensional embeddings
        return 384

    def embed_text(self, text: str) -> List[float]:
        """
        Generate embedding for a single text.

        Args:
            text: The text to embed.

        Returns:
            List of floats representing the embedding vector.
        """
        if not text or not text.strip():
            # Return zero vector for empty text
            return [0.0] * self.embedding_dimension

        embedding = self.model.encode(text, convert_to_numpy=True)
        return embedding.tolist()

    def embed_texts(self, texts: List[str]) -> List[List[float]]:
        """
        Generate embeddings for multiple texts.

        Args:
            texts: List of texts to embed.

        Returns:
            List of embedding vectors.
        """
        if not texts:
            return []

        # Filter out empty texts but keep track of indices
        non_empty_indices = []
        non_empty_texts = []
        for i, text in enumerate(texts):
            if text and text.strip():
                non_empty_indices.append(i)
                non_empty_texts.append(text)

        # Generate embeddings for non-empty texts
        if non_empty_texts:
            embeddings = self.model.encode(non_empty_texts, convert_to_numpy=True)
        else:
            embeddings = np.array([])

        # Build result with zero vectors for empty texts
        result = []
        embedding_idx = 0
        for i in range(len(texts)):
            if i in non_empty_indices:
                result.append(embeddings[embedding_idx].tolist())
                embedding_idx += 1
            else:
                result.append([0.0] * self.embedding_dimension)

        return result

    def embed_note(self, title: str | None, content: str | None) -> List[float]:
        """
        Generate embedding for a note by combining title and content.

        Args:
            title: The note title (optional).
            content: The note content (optional).

        Returns:
            Embedding vector for the combined text.
        """
        parts = []
        if title:
            parts.append(f"Title: {title}")
        if content:
            parts.append(content)

        combined = "\n\n".join(parts) if parts else ""
        return self.embed_text(combined)


# Singleton instance
_embeddings_service: EmbeddingsService | None = None


def get_embeddings_service() -> EmbeddingsService:
    """Get or create the embeddings service singleton."""
    global _embeddings_service
    if _embeddings_service is None:
        _embeddings_service = EmbeddingsService()
    return _embeddings_service
