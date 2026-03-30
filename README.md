# StreamSphere - Advanced Netflix-like Streaming App

A full-stack streaming platform starter with production-oriented architecture:

- Django REST backend with JWT auth
- React + Vite frontend with modern streaming UI
- Content catalog (movies and series)
- Genres, watchlist, and watch history models
- Signed playback URL generation for secure streaming links
- Dockerized local stack with PostgreSQL

## Tech Stack

- Backend: Django, DRF, SimpleJWT, PostgreSQL
- Frontend: React, React Router, Vite
- Infra: Docker Compose

## Project Structure

- `backend/`: API, data models, auth, dashboard feeds
- `frontend/`: UI, browsing, login, protected playback page
- `docker-compose.yml`: full local orchestration

## Quick Start (Docker)

1. From project root, start the stack:

```bash
docker compose up --build
```

2. Open:

- Frontend: http://localhost:5173
- Backend API: http://localhost:8000/api/dashboard/
- Django admin: http://localhost:8000/admin/

## Local Dev Without Docker

### Backend

```bash
cd backend
python -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
cp .env.example .env
python manage.py makemigrations streaming
python manage.py migrate
python manage.py seed_content
python manage.py createsuperuser
python manage.py runserver
```

### Frontend

```bash
cd frontend
npm install
npm run dev
```

## Key API Endpoints

- `POST /api/auth/register/`
- `POST /api/auth/login/`
- `POST /api/auth/refresh/`
- `GET|PATCH /api/auth/profile/`
- `GET /api/dashboard/`
- `GET /api/titles/`
- `GET /api/titles/:id/`
- `GET /api/genres/`
- `GET|POST|DELETE /api/watchlist/`
- `GET|POST|PATCH /api/history/`

## Important Notes

- `playback_url` is signed and time-limited; integrate it with your CDN/edge validator for production.
- To become truly Netflix-scale, next upgrades should include:
  - HLS/DASH transcoding pipeline (FFmpeg + job queue)
  - Multi-profile household support
  - Recommendation engine (collaborative + content-based)
  - Payment and subscription handling
  - Observability (tracing/metrics/logs), rate limiting, and CDN hardening

