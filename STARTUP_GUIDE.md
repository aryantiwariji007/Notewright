# NoteWright Startup Guide

This guide will help you get started with NoteWright using **Gemini 3 Flash** for AI reasoning and **Faster Whisper** for local transcription.

## 1. Prerequisites

- **Docker Desktop** (for Windows/Mac) or Docker Engine (Linux)
- **Google AI API Key**: Obtain one from [Google AI Studio](https://aistudio.google.com/)

## 2. Environment Configuration

NoteWright uses Gemini 3 Flash as the primary engine for document reasoning, image analysis, and note summarization.

1.  **Create .env file**: Ensure you have a `.env` file in the root directory.
2.  **Add your Google API Key**:
    ```bash
    AI_PROVIDER=gemini
    GOOGLE_API_KEY=your_gemini_api_key_here
    ```
3.  **Local Transcription**: The system will automatically use **Faster Whisper** for audio transcription. This runs locally within the worker container to ensure fast processing and data privacy.

## 3. Start the Application

1.  **Navigate to the docker directory**:
    ```bash
    cd docker
    ```

2.  **Start Services**:
    ```bash
    docker-compose --env-file ..\.env up -d
    ```
    This will start:
    - PostgreSQL (Metadata & Action Items)
    - Redis (Task Queue)
    - Qdrant (Vector Database)
    - Backend API
    - Worker (Faster Whisper & Gemini Pipeline)
    - Frontend (React Dashboard)

3.  **Run Migrations**:
    ```bash
    docker-compose exec backend alembic upgrade head
    ```

## 4. Verify Installation

1.  **Frontend**: Open [http://localhost:3000](http://localhost:3000)
2.  **API Docs**: Open [http://localhost:8000/docs](http://localhost:8000/docs)
3.  **Test the Pipeline**:
    - **Audio**: Upload an MP3/WAV. Faster Whisper will transcribe it, and Gemini 3 Flash will summarize/extract tasks.
    - **Images/OCR**: Upload a picture of a handwritten note. Gemini 3 Flash will perform vision-based reasoning to digitize the text.
    - **Text**: Enter raw notes. Gemini will structure them into key points and entities.

## Troubleshooting

-   **Gemini API Errors**:
    -   Ensure your `GOOGLE_API_KEY` is valid and has sufficient quota.
    -   Verify your internet connection (needed for Gemini API calls).

-   **Worker Failures**:
    -   Faster Whisper may take a moment to load the initial model on the first run.
    -   Check worker logs: `docker-compose logs -f worker`

-   **Database Issues**:
    -   Ensure PostgreSQL is healthy: `docker-compose ps`
    -   Verify migrations were applied successfully.
