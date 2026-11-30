# INVESTRA AI — Deployment & Production Guide

## Mobile Application Deployment (Android APK & iOS IPA)

### 1. Android APK Build with EAS
```bash
cd mobile
npm install -g eas-cli
eas login
eas build --platform android --profile preview
```
This generates a standalone APK suitable for installation on any physical Android device.

### 2. iOS Build with EAS
```bash
cd mobile
eas build --platform ios --profile preview
```

---

## Production Backend Deployment (FastAPI + PostgreSQL)

1. Provision a PostgreSQL instance (AWS RDS / Supabase / Neon).
2. Set the environment variable:
   ```env
   DATABASE_URL=postgresql+psycopg2://user:password@host:5432/investra_db
   ```
3. Run migrations or launch backend:
   ```bash
   uvicorn app.main:app --host 0.0.0.0 --port 8000 --workers 4
   ```
