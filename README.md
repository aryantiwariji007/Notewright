# NoteWright

Transform paper notes and voice recordings into searchable, actionable digital content.

## Quick Start

### Prerequisites

- Docker and Docker Compose
- Node.js 20+ (for local frontend development)
- Python 3.12+ (for local backend development)

### 1. Environment Setup

Copy the example environment file and configure your settings:

```bash
cp .env.example .env
```

Edit `.env` and add your Anthropic API key:

```env
ANTHROPIC_API_KEY=your_api_key_here
```

### 2. Start with Docker Compose

```bash
cd docker
docker-compose up -d
```

This will start:
- **PostgreSQL** (port 5432) - Main database
- **Redis** (port 6379) - Task queue
- **Qdrant** (port 6333) - Vector database
- **Backend** (port 8000) - FastAPI API
- **Worker** - Background task processor
- **Frontend** (port 3000) - Next.js web interface

### 3. Run Database Migrations

```bash
docker-compose exec backend alembic upgrade head
```

### 4. Access the Application

- **Frontend**: http://localhost:3000
- **API Documentation**: http://localhost:8000/docs
- **API Health Check**: http://localhost:8000/health

## Local Development

### Backend

```bash
cd backend
python -m venv venv
source venv/bin/activate  # On Windows: venv\Scripts\activate
pip install -r requirements.txt

# Run the API
uvicorn src.main:app --reload
```

### Frontend

```bash
cd frontend
npm install
npm run dev
```

## Project Structure

```
NoteWright/
├── docker/                 # Docker configuration
├── backend/               # FastAPI backend
│   ├── alembic/          # Database migrations
│   └── src/
│       ├── notes/        # Notes domain
│       ├── processing/   # OCR, STT, AI analysis
│       ├── search/       # Semantic search
│       └── shared/       # Shared utilities
├── worker/               # Background task worker
└── frontend/            # Next.js frontend
    └── src/
        ├── app/         # Pages (App Router)
        ├── components/  # React components
        ├── hooks/       # React Query hooks
        └── lib/         # Utilities
```

## Features

### Phase 1 (Current) - Foundation
- [x] Note CRUD operations (create, read, update, delete)
- [x] Basic text note creation
- [x] Notes list with pagination
- [x] Note detail view
- [x] Action items display
- [x] Dashboard with statistics

### Phase 2 - Input Handling (Coming Soon)
- [ ] Image upload with OCR
- [ ] Voice recording with transcription
- [ ] Image cropping
- [ ] Batch uploads

### Phase 3 - AI Analysis (Coming Soon)
- [ ] Claude API integration
- [ ] Automatic summarization
- [ ] Action item extraction
- [ ] Customer detection

### Phase 4 - Semantic Search (Coming Soon)
- [ ] Vector embeddings
- [ ] Natural language search
- [ ] Filtered search

### Phase 5 - Customer Intelligence (Coming Soon)
- [ ] Customer auto-detection
- [ ] Customer profiles
- [ ] Meeting history

### Phase 6 - Organization (Coming Soon)
- [ ] Hierarchical categories
- [ ] Note linking

### Phase 7 - Export & Webhooks (Coming Soon)
- [ ] JSON/CSV export
- [ ] Webhook notifications

## API Endpoints

### Notes
- `GET /api/v1/notes` - List notes
- `POST /api/v1/notes` - Create note
- `GET /api/v1/notes/{id}` - Get note
- `PATCH /api/v1/notes/{id}` - Update note
- `DELETE /api/v1/notes/{id}` - Delete note

### Action Items
- `GET /api/v1/action-items/pending` - Get pending action items
- `GET /api/v1/action-items/{id}` - Get action item
- `PATCH /api/v1/action-items/{id}` - Update action item

## Tech Stack

- **Backend**: FastAPI, SQLAlchemy, Alembic
- **Frontend**: Next.js 15, React 19, Tailwind CSS
- **Database**: PostgreSQL
- **Vector DB**: Qdrant
- **Task Queue**: ARQ (Redis)
- **AI**: Claude API (Anthropic)
- **OCR**: Tesseract
- **Speech-to-Text**: Whisper

## License

Private - All rights reserved
