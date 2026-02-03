import pytest
from httpx import AsyncClient


@pytest.mark.asyncio
async def test_health_check(client: AsyncClient):
    """Test health check endpoint."""
    response = await client.get("/health")
    assert response.status_code == 200
    assert response.json()["status"] == "healthy"


@pytest.mark.asyncio
async def test_create_note(client: AsyncClient):
    """Test creating a note."""
    response = await client.post(
        "/api/v1/notes",
        json={
            "content": "This is a test note",
            "title": "Test Note",
        },
    )
    assert response.status_code == 201
    data = response.json()
    assert data["title"] == "Test Note"
    assert data["processed_content"] == "This is a test note"
    assert data["processing_status"] == "completed"


@pytest.mark.asyncio
async def test_list_notes(client: AsyncClient):
    """Test listing notes."""
    # Create a note first
    await client.post(
        "/api/v1/notes",
        json={"content": "Test note for listing"},
    )

    response = await client.get("/api/v1/notes")
    assert response.status_code == 200
    data = response.json()
    assert "items" in data
    assert "total" in data
    assert data["total"] >= 1


@pytest.mark.asyncio
async def test_get_note(client: AsyncClient):
    """Test getting a specific note."""
    # Create a note first
    create_response = await client.post(
        "/api/v1/notes",
        json={"content": "Test note for getting", "title": "Get Test"},
    )
    note_id = create_response.json()["id"]

    response = await client.get(f"/api/v1/notes/{note_id}")
    assert response.status_code == 200
    data = response.json()
    assert data["title"] == "Get Test"


@pytest.mark.asyncio
async def test_update_note(client: AsyncClient):
    """Test updating a note."""
    # Create a note first
    create_response = await client.post(
        "/api/v1/notes",
        json={"content": "Original content", "title": "Original Title"},
    )
    note_id = create_response.json()["id"]

    response = await client.patch(
        f"/api/v1/notes/{note_id}",
        json={"title": "Updated Title"},
    )
    assert response.status_code == 200
    data = response.json()
    assert data["title"] == "Updated Title"


@pytest.mark.asyncio
async def test_delete_note(client: AsyncClient):
    """Test deleting a note."""
    # Create a note first
    create_response = await client.post(
        "/api/v1/notes",
        json={"content": "Note to delete"},
    )
    note_id = create_response.json()["id"]

    response = await client.delete(f"/api/v1/notes/{note_id}")
    assert response.status_code == 204

    # Verify it's deleted
    get_response = await client.get(f"/api/v1/notes/{note_id}")
    assert get_response.status_code == 404


@pytest.mark.asyncio
async def test_get_nonexistent_note(client: AsyncClient):
    """Test getting a note that doesn't exist."""
    response = await client.get("/api/v1/notes/00000000-0000-0000-0000-000000000000")
    assert response.status_code == 404
