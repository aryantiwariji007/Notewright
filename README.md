# NoteWright: AI-Powered Note Transformation Pipeline

NoteWright is a sophisticated microservice-based application designed to transform ephemeral information—handwritten notes, voice recordings, and raw text—into highly structured, searchable, and actionable digital knowledge. 

It leverages modern AI technologies for OCR (Vision), Speech-to-Text (Faster Whisper), and Semantic Analysis (Gemini 3 Flash) to help users bridge the gap between physical capturing and digital productivity.

---

## 🏗 Architecture Overview

NoteWright is built as a distributed system using a task-queue architecture to handle compute-intensive AI processing asynchronously.

### Core Components:
- **API Backend (FastAPI)**: The orchestration layer that handles user requests, file uploads, and manages the Relational Database.
- **Worker Pipeline (ARQ/Python)**: A dedicated processing engine that runs heavy computational tasks:
  - **Vision & Scanned Documents**: Document reasoning and handwriting recognition using **Gemini 3 Flash**.
  - **Transcription**: High-fidelity, local audio-to-text conversion via **Faster Whisper**.
  - **AI Analysis**: Intelligence extraction (summaries, action items, entities) using **Gemini 3 Flash**.
  - **Vector Embedding**: Semantic indexing using `sentence-transformers` (BGE-Base).
- **Frontend (Next.js 15)**: A modern, responsive dashboard for managing notes, exploring search results, and tracking action items.

### Data Stack:
- **PostgreSQL**: Stores structured note metadata, relationships, and action items.
- **Redis**: Acts as the message broker for the task queue and temporary cache.
- **Qdrant**: High-performance vector database for semantic search and similarity retrieval.
- **Local/Cloud Storage**: Persistence layer for uploaded media files.

---

## ⚡ Key Features

- **Multi-Modal Ingestion**: Upload images of handwritten paper notes or voice recordings.
- **Advanced Document Reasoning**: Leverages Gemini 3 Flash's long context and vision capabilities for complex document analysis.
- **Privacy-First Transcription**: Faster Whisper runs locally on your worker node for secure audio processing.
- **Semantic Search**: Search by meaning, not just keywords, using vector embeddings.
- **Action Item Tracking**: Centralized dashboard for tasks extracted from meetings or notes.
- **Email Draft Generation**: Automatically generate follow-up emails based on note content.

---

## 🚀 Getting Started

### Prerequisites
- **Docker & Docker Compose**
- **Google AI API Key** (for Gemini 3 Flash)

### Environment Setup
1. Create a `.env` file in the root directory:
   ```bash
   # Database
   DATABASE_URL=postgresql+asyncpg://notewright:notewright_dev@db:5432/notewright
   
   # AI Provider
   AI_PROVIDER=gemini
   GOOGLE_API_KEY=your_gemini_api_key_here
   
   # Search & Storage
   QDRANT_URL=http://qdrant:6333
   REDIS_URL=redis://redis:6379
   ```

### Quick Start (Docker - Recommended)
The fastest way to get NoteWright running is using Docker Compose:

```bash
# Navigate to the docker directory
cd docker

# Start all services using the root .env file
docker-compose --env-file ..\.env up -d
```
*Note: The `--env-file` flag ensures the `.env` from your project root is loaded correctly.*
*Access the dashboard at `http://localhost:3000` and API docs at `http://localhost:8000/docs`.*

---

## 🧪 Development Workflow

- **Database Migrations**: We use Alembic. Run `alembic upgrade head` in the backend directory.
- **Service Logs**: Use `docker-compose logs -f backend` or `worker` to monitor processing.
- **Model Loading**: The worker will download required local ML models (Faster Whisper & BGE Embeddings) on the first run. Ensure you have sufficient disk space (~2.5GB).

---

## 🛡 Internal Documentation

For detailed implementation patterns, please check the internal KIs:
- **Search Logic**: `backend/src/search/service.py`
- **Processing Pipelines**: `backend/src/processing/pipeline.py`
- **Entity Resolution**: `backend/src/customers/service.py`
