# INVESTRA AI — Database Backup & Recovery Guide

**Application:** INVESTRA AI (`com.cyberdawn.investraai`)  
**Team:** CYBER DAWN — Panimalar Engineering College, Chennai

---

## 1. Where Your Data Is Stored

### Windows Desktop Application
All investigation records, uploaded evidence files, backups, and logs are stored in your persistent Windows user-data folder — **not** inside `Program Files` or temporary installer folders. Upgrading or uninstalling the desktop app preserves your data.

- **Database:** `%APPDATA%\investra-ai-desktop\data\investra.db`
- **Uploaded Evidence:** `%APPDATA%\investra-ai-desktop\uploads\` (or `data\uploads\` if migrated from an earlier build)
- **Backup Archives:** `%APPDATA%\investra-ai-desktop\backups\`
- **Application Logs:** `%APPDATA%\investra-ai-desktop\logs\backend.log`
- **Installation Config:** `%APPDATA%\investra-ai-desktop\desktop-config.json`

### Development / Standalone Server
- **Database:** `d:\innovate india\backend\investra.db`
- **Uploaded Evidence:** `d:\innovate india\backend\uploads\`
- **Backup Archives:** `d:\innovate india\backend\backups\`

---

## 2. How to Create a Backup

1. Sign in to **INVESTRA AI** as an **Administrator** or **Investigator**.
2. Open **Intelligence → Settings** (or the **Settings** tab).
3. Scroll to the **DATABASE BACKUP & RECOVERY** card.
4. Click **+ Create Verified Backup**.

What happens automatically:
- INVESTRA AI uses SQLite's online backup API (`sqlite3.Connection.backup()`) so WAL-mode transactions are captured safely while the app is running.
- All uploaded evidence files are archived alongside a `manifest.json` containing file sizes and SHA-256 checksums.
- A timestamped ZIP archive is saved as:
  `INVESTRA_AI_Backup_YYYY-MM-DD_HH-MM-SS.zip`
- Every backup is immediately validated before being reported as successful.

---

## 3. How to Validate a Backup

Backups are validated automatically at creation and whenever listed in Settings. Validation checks:
1. ZIP archive CRC integrity (`testzip`).
2. Absence of unsafe or traversal paths.
3. Presence of `manifest.json` and `data/investra.db`.
4. Database `PRAGMA integrity_check == ok` and required schema tables.
5. Exact file size and SHA-256 checksum match for the database and every evidence file.

---

## 4. How to Restore a Backup

> [!IMPORTANT]
> Only an **Administrator** can restore or delete backups.

1. Open **Settings → DATABASE BACKUP & RECOVERY**.
2. Locate the valid backup archive you want to restore.
3. Click **Restore** and confirm the prompt.

Safety guarantees during restore:
- The backup archive is validated **before** touching live data.
- A **safety backup** (`SAFETY_PreRestore_...zip`) of your current live database and uploads is created automatically first.
- Files are staged and checksum-verified in a temporary folder before replacing live data.
- If any error occurs during replacement, INVESTRA AI automatically rolls back to your previous valid database and uploads.
- The original backup archive is never deleted during restore.

---

## 5. Recovering After a Failed Restore & Windows File-Handle Note

> [!NOTE]
> **Windows File-Handle Behavior:** During a live restore, INVESTRA AI closes its internal SQLAlchemy connection pool (`engine.dispose()`) before swapping `investra.db`. However, on Windows, if an active background task or external tool holds a file handle on `investra.db`, the swap will safely abort and roll back. In that case, close the desktop app (which stops the managed backend), relaunch it, and retry the restore — or restore directly while the backend is stopped.

If a restore is interrupted (for example, by a power loss):
1. Do **not** delete your `backups\` folder.
2. Relaunch INVESTRA AI and open **Settings → DATABASE BACKUP & RECOVERY**.
3. Select either your target `INVESTRA_AI_Backup_...zip` or the automatically created `SAFETY_PreRestore_...zip` and click **Restore**.

---

## 6. Backup Retention Policy

- By default, INVESTRA AI keeps the **latest 10 valid** `INVESTRA_AI_Backup_*.zip` archives.
- INVESTRA AI **never** deletes the only remaining valid backup.
- Backups cannot be deleted while a restore is in progress, and deletion always requires explicit confirmation.
- Your live database and uploaded evidence files are never deleted by retention cleanup.

---

## 7. Security & External Backup Best Practices

- Backup archives intentionally **exclude** `.env` files, `desktop-config.json`, Android signing keystores (`*.keystore`, `*.jks`), and `keystore.properties`.
- Store periodic copies of your `%APPDATA%\investra-ai-desktop\backups\` folder on an encrypted external drive or enterprise network share for off-device disaster recovery.
- Keep your Android release keystore (`investra-release.keystore`) backed up separately in a secure password-protected vault.
