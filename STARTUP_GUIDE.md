# NoteWright Startup Guide

This guide will help you get started with NoteWright using a local Ollama setup for AI processing.

## 1. Prerequisites

- **Docker Desktop** (for Windows/Mac) or Docker Engine (Linux)
- **Ollama**: Download and install from [ollama.com](https://ollama.com)

## 2. Setup Ollama (Local AI)

NoteWright is configured to use your local Ollama instance. This avoids API costs and keeps your data private.

1.  **Install Ollama**: Follow the instructions for your OS.
2.  **Pull the Model**: Open your terminal and run:
    ```bash
    ollama pull llama3
    ```
    *Note: You can use other models like `mistral` or `llama3.2`, but you'll need to update `ollama_model` in `backend/src/config.py`.*
3.  **Verify Ollama is Running**:
    - By default, Ollama runs on `http://localhost:11434`.
    - Check by visiting `http://localhost:11434` in your browser. You should see "Ollama is running".

## 3. Start the Application

1.  **Navigate to the docker directory**:
    ```bash
    cd docker
    ```

2.  **Start Services**:
    ```bash
    docker-compose up -d --build
    ```
    This will start:
    - PostgreSQL
    - Redis
    - Qdrant
    - Backend API (configured to talk to host's Ollama)
    - Worker (configured to talk to host's Ollama)
    - Frontend

3.  **Run Migrations**:
    ```bash
    docker-compose exec backend alembic upgrade head
    ```

## 4. Verify Installation

1.  **Frontend**: Open [http://localhost:3000](http://localhost:3000)
2.  **API Docs**: Open [http://localhost:8000/docs](http://localhost:8000/docs)
3.  **Test AI**:
    - Create a new note with some content.
    - The worker should pick it up, send it to your local Ollama, and generate a summary/tags.
    - Check the logs: `docker-compose logs -f worker`

## Troubleshooting

-   **Ollama Connection Refused**:
    -   Ensure Ollama is running (`ollama serve`).
    -   If on Linux, you might need to start Ollama with `OLLAMA_HOST=0.0.0.0` to allow Docker containers to access it.
    -   On Windows/Mac, `host.docker.internal` (configured in docker-compose) usually handles this automatically.

-   **Slow Processing**:
    -   Local LLMs can be resource-intensive. Ensure your machine has enough RAM (8GB+ recommended for 7B models).
    -   If you have a GPU, ensure Ollama is using it.
