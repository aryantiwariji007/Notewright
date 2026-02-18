from fastapi.testclient import TestClient
from src.main import app
import time

print("Testing /health with lifespan ...")
start = time.time()
try:
    with TestClient(app) as client:
        response = client.get("/health")
        print(f"Status: {response.status_code}")
        print(f"Content: {response.json()}")
except Exception as e:
    print(f"Error: {e}")
print(f"Time taken: {time.time() - start:.2f}s")
