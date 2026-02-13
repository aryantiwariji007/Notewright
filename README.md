# NoteWright: AI-Powered Note Transformation Pipeline

NoteWright is a sophisticated microservice-based application designed to transform ephemeral information—handwritten notes, voice recordings, and raw text—into highly structured, searchable, and actionable digital knowledge. 

It leverages modern AI technologies for OCR (Vision), Speech-to-Text (Whisper), and Semantic Analysis (LLMs) to help users bridge the gap between physical capturing and digital productivity.

---

## 🏗 Architecture Overview

NoteWright is built as a distributed system using a task-queue architecture to handle compute-intensive AI processing asynchronously.

### Core Components:
- **API Backend (FastAPI)**: The orchestration layer that handles user requests, file uploads, and manages the Relational Database.
- **Worker Pipeline (ARQ/Python)**: A dedicated processing engine that runs heavy computational tasks:
  - **Vision/OCR**: Handwriting recognition and document layout analysis.
  - **Transcription**: High-fidelity audio-to-text conversion via OpenAI's Whisper.
  - **AI Analysis**: Intelligence extraction (summaries, action items, entities) using Claude, Gemini, or Ollama.
  - **Vector Embedding**: Semantic indexing using `sentence-transformers`.
- **Frontend (Next.js 15)**: A modern, responsive dashboard for managing notes, exploring search results, and tracking action items.

### Data Stack:
- **PostgreSQL**: Stores structured note metadata, relationships, and action items.
- **Redis**: Acts as the message broker for the task queue and temporary cache.
- **Qdrant**: High-performance vector database for semantic search and similarity retrieval.
- **Local/Cloud Storage**: Persistence layer for uploaded media files.

---

## ⚡ Key Features

- **Multi-Modal Ingestion**: Upload images of paper notes or voice recordings.
- **AI-Powered Extraction**: Automatically extracts action items, key points, and entities (people/companies).
- **Semantic Search**: Search by meaning, not just keywords, using vector embeddings.
- **Action Item Tracking**: Centralized dashboard for tasks extracted from meetings or notes.
- **Email Draft Generation**: Automatically generate follow-up emails based on note content.
- **Flexible AI Integration**: Support for Cloud (Claude/Gemini) and Local (Ollama) LLMs.

---

## 🚀 Getting Started

### Prerequisites
- **Docker & Docker Compose**
- **Python 3.10+** (for local development)
- **Node.js 18+** (for local frontend development)

### Environment Setup
1. Create a `.env` file in the root directory:
   ```bash
   # Database
   DATABASE_URL=postgresql+asyncpg://notewright:notewright_dev@db:5432/notewright
   
   # AI Providers (Choose at least one)
   AI_PROVIDER=ollama   # options: ollama, anthropic, gemini
   ANTHROPIC_API_KEY=your_key_here
   GOOGLE_API_KEY=your_key_here
   OLLAMA_BASE_URL=http://host.docker.internal:11434
   
   # Search & Storage
   QDRANT_URL=http://qdrant:6333
   REDIS_URL=redis://redis:6379
   ```

### Quick Start (Docker - Recommended)
The fastest way to get NoteWright running is using Docker Compose:

```bash
# Clone the repository
git clone https://github.com/your-org/notewright.git
cd notewright

# Start all services
docker-compose -f docker/docker-compose.yml up --build
```
*Access the dashboard at `http://localhost:3000` and API docs at `http://localhost:8000/docs`.*

### Manual Installation (Development)
If you want to run services individually for debugging:

**Backend:**
```bash
cd backend
python -m venv .venv
source .venv/bin/activate  # or .venv\Scripts\activate on Windows
pip install -r requirements.txt
python -m uvicorn src.main:app --reload
```

**Worker:**
```bash
cd worker
pip install -r requirements.txt
arq worker.main.WorkerSettings
```

**Frontend:**
```bash
cd frontend
npm install
npm run dev
```

---

## 🧪 Development Workflow

- **Database Migrations**: We use Alembic. Run `alembic upgrade head` in the backend directory.
- **Service Logs**: Use `docker-compose logs -f backend` or `worker` to monitor processing.
- **Model Loading**: The worker will download required ML models (Whisper/BGE) on the first run. Ensure you have sufficient disk space (~2GB).

---

## 🛡 Internal Documentation

For detailed implementation patterns, please check the internal KIs:
- **Search Logic**: `backend/src/search/service.py`
- **Processing Pipelines**: `backend/src/processing/pipeline.py`
- **Entity Resolution**: `backend/src/customers/service.py`
