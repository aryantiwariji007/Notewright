# Local Development Guide (Running Without Docker Compose)

This guide explains how to run the NoteWright code directly on your machine (Windows) while only using Docker for the database infrastructure. This allows for faster development cycles (hot reloading, debugging).

## Prerequisites

1.  **Python 3.12+**
2.  **Node.js 20+**
3.  **PaddleOCR** (Replaces Tesseract):
    *   No system installation required for basic usage on Windows.
    *   It will be installed automatically via `pip install -r requirements.txt`.
    *   (Optional) If you have a GPU, ensure CUDA is installed for faster processing.
4.  **FFmpeg**:
    *   Download from: [https://ffmpeg.org/download.html](https://ffmpeg.org/download.html)
    *   Add the `bin` folder to your System PATH.
5.  **Docker Desktop** (Recommended for running databases) creates the easiest setup.
    *   *Alternative*: Install PostgreSQL, Redis, and Qdrant manually on Windows.

---

## Step 1: Start Infrastructure (Databases)

Instead of running the whole app in Docker, we will only run the databases (Postgres, Redis, Qdrant).

1.  Open a terminal in the `docker` folder.
2.  Run the following command:
    ```powershell
    docker-compose up -d postgres redis qdrant
    ```
    *This starts the databases on their default ports (5432, 6379, 6333).*

---

## Step 2: Setup Backend

1.  **Navigate to backend**:
    ```powershell
    cd backend
    ```

2.  **Create Virtual Environment**:
    ```powershell
    python -m venv venv
    ```

3.  **Activate Virtual Environment**:
    ```powershell
    .\venv\Scripts\Activate
    ```

4.  **Install Dependencies**:
    ```powershell
    pip install -r requirements.txt
    ```

5.  **Run Migrations**:
    ```powershell
    alembic upgrade head
    ```

6.  **Run the API Server**:
    ```powershell
    uvicorn src.main:app --reload
    ```
    *The API is now running at [http://localhost:8000](http://localhost:8000)*

---

## Step 3: Setup Worker (Background Tasks)

The worker processes OCR and AI tasks. Run this in a **new terminal**.

1.  **Navigate to backend** (The worker uses the backend environment):
    ```powershell
    cd backend
    ```

2.  **Activate Virtual Environment**:
    ```powershell
    .\venv\Scripts\Activate
    ```

3.  **Set PYTHONPATH** (Required so the worker can find the backend code):
    ```powershell
    $env:PYTHONPATH = "$PWD;../worker"
    ```
    *(Or on standard Command Prompt: `set PYTHONPATH=%cd%;..\worker`)*

4.  **Run the Worker**:
    ```powershell
    arq worker.worker.main.WorkerSettings
    ```
    *Note: If that fails due to path issues, try running from the root folder:*
    ```powershell
    # From project root
    $env:PYTHONPATH = "$PWD\backend;$PWD\worker"
    arq worker.main.WorkerSettings
    ```

---

## Step 4: Setup Frontend

Run this in a **new terminal**.

1.  **Navigate to frontend**:
    ```powershell
    cd frontend
    ```

2.  **Install Dependencies**:
    ```powershell
    npm install
    ```

3.  **Run Development Server**:
    ```powershell
    npm run dev
    ```
    *The frontend is now running at [http://localhost:3000](http://localhost:3000)*

---

## Verification

1.  Go to [http://localhost:3000](http://localhost:3000).
2.  Upload a file or create a note.
3.  Check the **Worker** terminal window to see the job being processed.
