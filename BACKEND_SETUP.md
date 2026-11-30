# INVESTRA AI — Backend Setup & Deployment Guide

The INVESTRA AI backend is a Python 3.11 FastAPI application (`d:\innovate india\backend`) backed by SQLite in WAL mode.

---

## 1. Standalone Development / Server Launch

```powershell
cd "d:\innovate india\backend"
pip install -r requirements.txt
python -m uvicorn app.main:app --host 0.0.0.0 --port 8000
```

Verify health:
```powershell
Invoke-RestMethod -Uri "http://127.0.0.1:8000/health"
```

---

## 2. Environment Variables (`backend/.env` or Process Environment)

| Variable | Purpose | Production Requirement |
|---|---|---|
| `ENVIRONMENT` | `development` or `production` | Set `production` for deployed servers |
| `SECRET_KEY` | JWT signing secret | **Required** in production (must not use dev fallback) |
| `DATABASE_URL` | SQLite connection string | e.g. `sqlite:///./investra.db` or persistent path |
| `STORAGE_DIR` | Evidence upload directory | Persistent writable directory |
| `BACKUP_DIR` | Backup ZIP archive directory | Persistent writable directory |
| `BACKUP_RETENTION_COUNT` | Max retained valid backups | Default `10` |
| `CORS_ORIGINS` | Comma-separated allowed origins | Include `app://investra.local` and web origins |
| `GEMINI_API_KEY` | Optional Google Gemini key | Deterministic fallback runs if unset |

> [!CAUTION]
> Never commit `.env` files, `SECRET_KEY` values, or database files to version control.

---

## 3. Running Automated Backend Tests

```powershell
cd "d:\innovate india\backend"
python -m pytest tests/ -v
```
