from fastapi.testclient import TestClient
from src.main import app
import time

print("Testing /api/v1/notes with lifespan ...")
start = time.time()
try:
    with TestClient(app) as client:
        response = client.get("/api/v1/notes?page=1&page_size=5")
        print(f"Status: {response.status_code}")
        # print first few chars of response
        text = response.text
        print(f"Content length: {len(text)}")
        print(f"Preview: {text[:200]}")
except Exception as e:
    print(f"Error: {e}")
print(f"Time taken: {time.time() - start:.2f}s")
