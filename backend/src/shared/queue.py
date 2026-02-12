"""Shared background job queue using arq."""

from typing import Any
from arq import create_pool
from arq.connections import RedisSettings
from src.config import get_settings

settings = get_settings()

async def get_redis_pool():
    """Create a connection pool for arq."""
    # Parse redis_url to get host and port
    # redis://localhost:6379
    redis_url = settings.redis_url
    if "://" in redis_url:
        host_port = redis_url.split("://")[1]
        host = host_port.split(":")[0]
        port = int(host_port.split(":")[1])
    else:
        host = "localhost"
        port = 6379

    return await create_pool(RedisSettings(host=host, port=port))

async def enqueue_job(job_name: str, *args: Any, **kwargs: Any) -> str | None:
    """
    Enqueue a job to the arq worker.
    
    Returns:
        The job ID if successful, None otherwise.
    """
    try:
        pool = await get_redis_pool()
        job = await pool.enqueue_job(job_name, *args, **kwargs)
        if job:
            return job.job_id
        return None
    except Exception as e:
        print(f"Failed to enqueue job {job_name}: {e}")
        return None
