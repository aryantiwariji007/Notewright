"""Embeddings service using sentence-transformers."""

from functools import lru_cache
from typing import List

import numpy as np

from src.config import get_settings

settings = get_settings()


class EmbeddingsService:
    """Service for generating text embeddings using sentence-transformers."""

    def __init__(self, model_name: str = "BAAI/bge-base-en-v1.5"):
        """
        Initialize the embeddings service.

        Args:
        Args:
        Args:
            model_name: The sentence-transformers model to use.
                       Default is BAAI/bge-base-en-v1.5 (768 dimensions, high quality).
        """
        self.model_name = model_name
        self._model = None
        self._lock = None # Initialize lazily or in __init__
        import threading
        self._load_lock = threading.Lock()
        # Instructions for BGE model
        # For BGE, only queries usually need a prefix
        self.index_instruction = "" 
        self.query_instruction = "Represent this sentence for searching relevant passages: "

    @property
    def model(self):
        """Lazy load the model to avoid slow startup."""
        if self._model is None:
            with self._load_lock:
                if self._model is None:
                    from sentence_transformers import SentenceTransformer
                    print(f"Loading SentenceTransformer model: {self.model_name}...")
                    self._model = SentenceTransformer(self.model_name)
        return self._model

    @property
    def embedding_dimension(self) -> int:
        """Get the dimension of embeddings produced by this model."""
        # bge-base produces 768-dimensional embeddings
        return 768

    def embed_text(self, text: str, instruction: str | None = None) -> List[float]:
        """
        Generate embedding for a single text.

        Args:
            text: The text to embed.
            instruction: Optional instruction for the model.

        Returns:
            List of floats representing the embedding vector.
        """
        if not text or not text.strip():
            # Return zero vector for empty text
            return [0.0] * self.embedding_dimension

        # Prepend instruction if provided
        input_text = f"{instruction}{text}" if instruction else text
        embedding = self.model.encode(input_text, convert_to_numpy=True)
        
        return embedding.tolist()

    def embed_texts(self, texts: List[str], instruction: str | None = None) -> List[List[float]]:
        """
        Generate embeddings for multiple texts.

        Args:
            texts: List of texts to embed.
            instruction: Optional instruction for all texts.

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
                non_empty_texts.append(f"{instruction}{text}" if instruction else text)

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
        Uses the default indexing instruction.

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
        return self.embed_text(combined, instruction=self.index_instruction)

    def embed_query(self, query: str) -> List[float]:
        """
        Generate embedding for a search query.
        Uses the default query instruction.
        """
        return self.embed_text(query, instruction=self.query_instruction)


# Singleton instance
_embeddings_service: EmbeddingsService | None = None


def get_embeddings_service() -> EmbeddingsService:
    """Get or create the embeddings service singleton."""
    global _embeddings_service
    if _embeddings_service is None:
        _embeddings_service = EmbeddingsService()
    return _embeddings_service
