# Local Development Workflow

This guide details the recommended workflow for developing and running NoteWright locally using Docker Compose. This ensures your development environment matches production and simplifies service management.

## 📋 Prerequisites
- **Docker Desktop** (Running)
- **.env** file in the project root (see [Start Guide](STARTUP_GUIDE.md))

---

## 🚀 Starting the Application (Preferred Method)

The entire application stack (Frontend, Backend, Worker, Database, Redis, Qdrant) is containerized. To start it:

1. Open your terminal in the project root.
2. Navigate to the `docker` directory:
   ```powershell
   cd docker
   ```
3. Run the following command:
   ```powershell
   docker-compose --env-file ..\.env up -d
   ```
   *This command loads the `.env` file from the parent directory and starts all services in the background (`-d`).*

### Component URLs
Once running, access the services at:
- **Frontend Dashboard**: [http://localhost:3000](http://localhost:3000)
- **Backend API Docs**: [http://localhost:8000/docs](http://localhost:8000/docs)
- **Qdrant Dashboard**: [http://localhost:6333/dashboard](http://localhost:6333/dashboard)

---

## 🛠 Managing Services

### Viewing Logs
To see the logs of a specific service (e.g., backend errors or worker processing):
```powershell
# In the docker directory
docker-compose logs -f backend
# or
docker-compose logs -f worker
```
*(Press `Ctrl+C` to exit log view)*

### Rebuilding a Service
If you make code changes (e.g., in the backend), you may need to rebuild the specific container to see updates if hot-reloading isn't sufficient or if you installed new dependencies:
```powershell
docker-compose up -d --build backend
```

### Stopping Everything
To stop and remove the containers:
```powershell
docker-compose down
```

---

## ⚠️ Common Warnings & Troubleshooting

### API Key Warnings
You may see warnings like this during startup:
```
WARN[0000] The "ANTHROPIC_API_KEY" variable is not set. Defaulting to a blank string.
```
**This is normal and safe to ignore.**
- It happens because Docker Compose looks for these variables in your shell environment if they aren't explicitly defined in the `.env` file passed. 
- The application will still start, and `ANTHROPIC_API_KEY` (or others) will simply be empty or use defaults defined in `backend/src/config.py`.

### Port Conflicts
If a port (e.g., 5432 or 3000) is already in use:
1. Check if another instance of Postgres or a dev server is running.
2. Stop the conflicting service or modify the `ports` mapping in `docker/docker-compose.yml`.
