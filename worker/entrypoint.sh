#!/bin/bash
# Worker entrypoint script
# Sets up Python path correctly to avoid module conflicts between worker and backend

# First ensure /app is in PYTHONPATH (for worker's src.main)
# Then add /app/backend (for backend imports like src.config)
# The order matters: arq needs to find worker's src.main first

export PYTHONPATH="/app:/app/backend:${PYTHONPATH:-}"

exec arq src.main.WorkerSettings
