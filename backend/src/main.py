import asyncio
from contextlib import asynccontextmanager
from collections.abc import AsyncGenerator

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from src.config import get_settings
from src.notes.router import action_items_router, router as notes_router
from src.search.router import router as search_router
from src.search.chat_router import router as chat_router
from src.customers.router import router as customer_router, companies_router
from src.settings.router import router as settings_router
from src.categories.router import router as categories_router
from src.webhooks.router import router as webhooks_router

settings = get_settings()


@asynccontextmanager
async def lifespan(app: FastAPI) -> AsyncGenerator[None, None]:
    """Application lifespan events."""
    # Startup
    print("Starting NoteWright API...")
    
    # Pre-load embeddings model in a background thread to avoid blocking FastAPI startup
    try:
        import anyio
        from src.processing.embeddings import get_embeddings_service
        
        async def load_model():
            print("Pre-loading embeddings model in background...")
            embeddings_service = get_embeddings_service()
            # This triggers the load in a thread pool to avoid blocking the event loop
            await anyio.to_thread.run_sync(lambda: embeddings_service.model)
            print("Embeddings model loaded successfully.")

        # Fire and forget (or let it run in parallel)
        asyncio.create_task(load_model())
    except Exception as e:
        print(f"Warning: Failed to initiate embeddings model load: {e}")

    yield
    # Shutdown
    print("Shutting down NoteWright API...")


app = FastAPI(
    title="NoteWright API",
    description="Transform paper notes and voice recordings into searchable, actionable digital content",
    version="0.1.0",
    lifespan=lifespan,
)

# Configure CORS
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Include routers
app.include_router(notes_router, prefix=settings.api_v1_prefix)
app.include_router(action_items_router, prefix=settings.api_v1_prefix)
app.include_router(search_router, prefix=settings.api_v1_prefix)
app.include_router(chat_router, prefix=settings.api_v1_prefix)
app.include_router(customer_router, prefix=settings.api_v1_prefix)
app.include_router(companies_router, prefix=settings.api_v1_prefix)
app.include_router(settings_router, prefix=settings.api_v1_prefix)
app.include_router(categories_router, prefix=settings.api_v1_prefix)
app.include_router(webhooks_router, prefix=settings.api_v1_prefix)


@app.get("/health")
async def health_check() -> dict[str, str]:
    """Health check endpoint."""
    return {"status": "healthy", "service": "notewright-api"}


@app.get("/")
async def root() -> dict[str, str]:
    """Root endpoint."""
    return {
        "message": "Welcome to NoteWright API",
        "docs": "/docs",
        "health": "/health",
    }
