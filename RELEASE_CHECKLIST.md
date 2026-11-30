# INVESTRA AI — Release Verification Checklist

## Backend & Security
- [ ] All backend unit, security, SQLite WAL, CORS, swarm, and backup tests pass (`python -m pytest tests/ -v`).
- [ ] `ENVIRONMENT=production` enforces a non-default `SECRET_KEY`.
- [ ] Public `/api/v1/auth/register` forces `investigator` role.
- [ ] `.env`, `*.keystore`, `*.jks`, and `keystore.properties` are excluded in `.gitignore`.
- [ ] `investra.db` and `uploads/` are backed up and preserved.

## Shared Frontend
- [ ] `npm run typecheck` passes with `0` errors in `mobile/`.
- [ ] `npx expo export --platform web` succeeds cleanly into `mobile/dist/`.
- [ ] Production build has no prefilled passwords or one-tap demo/admin credentials.
- [ ] First-launch health check and Connection Settings work on both Windows and Android.

## Windows Desktop (`desktop/`)
- [ ] Standalone `investra-backend.exe` verified (`/health`, `/auth/login`, `/investigations`).
- [ ] `INVESTRA AI Setup 1.0.0.exe` and `INVESTRA AI 1.0.0.exe` built in `desktop/dist/`.
- [ ] Electron auto-starts owned backend, prevents duplicate processes, and stops owned backend on quit.
- [ ] User data persists in `%APPDATA%\investra-ai-desktop\` across restarts and uninstalls.

## Android (`mobile/android/`)
- [ ] Package ID confirmed as `com.cyberdawn.investraai`.
- [ ] Signed `app-release.apk` verified with `apksigner` (not signed by Android Debug).
- [ ] Signed `app-release.aab` verified with `jarsigner`.
- [ ] Existing `app-debug.apk` preserved.
