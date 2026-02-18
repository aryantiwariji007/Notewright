from fastapi.testclient import TestClient
from src.main import app
import time

client = TestClient(app)

print("Testing /health ...")
start = time.time()
try:
    response = client.get("/health")
    print(f"Status: {response.status_code}")
    print(f"Content: {response.json()}")
except Exception as e:
    print(f"Error: {e}")
print(f"Time taken: {time.time() - start:.2f}s")
