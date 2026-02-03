FROM python:3.12-slim

WORKDIR /app

# Install system dependencies for Tesseract, FFmpeg, and PostgreSQL
RUN apt-get update && apt-get install -y \
    tesseract-ocr \
    tesseract-ocr-eng \
    ffmpeg \
    libpq-dev \
    gcc \
    && rm -rf /var/lib/apt/lists/*

# Install Python dependencies
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

# Copy application code
COPY worker/ ./worker/

# Create storage directory
RUN mkdir -p /app/storage

CMD ["arq", "worker.main.WorkerSettings"]
