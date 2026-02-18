FROM python:3.12-slim

WORKDIR /app

# Install only required system dependencies
RUN apt-get update && apt-get install -y \
    libgomp1 \
    ffmpeg \
    libpq-dev \
    gcc \
    && rm -rf /var/lib/apt/lists/*

# Install Python dependencies
COPY requirements.txt .
RUN --mount=type=cache,target=/root/.cache/pip \
    pip install --default-timeout=1000 -r requirements.txt --extra-index-url https://download.pytorch.org/whl/cpu

# Copy application code
COPY worker/ ./worker/

# Create storage directory
RUN mkdir -p /app/storage

# Start ARQ worker
CMD ["arq", "worker.main.WorkerSettings"]
