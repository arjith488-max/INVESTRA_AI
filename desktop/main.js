const { app, BrowserWindow, protocol, net, dialog, ipcMain } = require('electron');
const path = require('path');
const fs = require('fs');
const http = require('http');
const crypto = require('crypto');
const { spawn, execFile } = require('child_process');
const { pathToFileURL } = require('url');

const APP_SCHEME = 'app';
const APP_HOST = 'investra.local';
const APP_ORIGIN = `${APP_SCHEME}://${APP_HOST}`;
const DEFAULT_BACKEND_HOST = '127.0.0.1';
const DEFAULT_BACKEND_PORT = '8000';
const BACKEND_HEALTH_URL = `http://${DEFAULT_BACKEND_HOST}:${DEFAULT_BACKEND_PORT}/health`;
const WEB_DIST_DIR = path.resolve(__dirname, 'web-dist');

protocol.registerSchemesAsPrivileged([
  {
    scheme: APP_SCHEME,
    privileges: {
      standard: true,
      secure: true,
      supportFetchAPI: true,
      corsEnabled: true,
    },
  },
]);

let mainWindow = null;
let ownedBackendProcess = null;
let isShuttingDown = false;
let backendState = {
  mode: 'checking', // 'checking' | 'managed' | 'external' | 'error'
  healthy: false,
  url: `http://${DEFAULT_BACKEND_HOST}:${DEFAULT_BACKEND_PORT}`,
  dataDir: '',
  message: 'Checking investigation backend...',
};

function getPersistentPaths() {
  const userDataDir = app.getPath('userData');
  const dataDir = path.join(userDataDir, 'data');
  // Preserve existing data/uploads if present, otherwise support userData/uploads
  const legacyDataUploads = path.join(dataDir, 'uploads');
  const rootUploads = path.join(userDataDir, 'uploads');
  const uploadsDir = fs.existsSync(legacyDataUploads) ? legacyDataUploads : rootUploads;
  const backupsDir = path.join(userDataDir, 'backups');
  const logsDir = path.join(userDataDir, 'logs');
  const dbPath = path.join(dataDir, 'investra.db');
  const configPath = path.join(userDataDir, 'desktop-config.json');

  fs.mkdirSync(dataDir, { recursive: true });
  fs.mkdirSync(uploadsDir, { recursive: true });
  fs.mkdirSync(backupsDir, { recursive: true });
  fs.mkdirSync(logsDir, { recursive: true });

  return { userDataDir, dataDir, uploadsDir, backupsDir, logsDir, dbPath, configPath };
}

function loadOrCreateDesktopConfig(configPath) {
  let config = {};
  if (fs.existsSync(configPath)) {
    try {
      config = JSON.parse(fs.readFileSync(configPath, 'utf-8'));
    } catch {
      config = {};
    }
  }
  if (!config.secretKey || typeof config.secretKey !== 'string' || config.secretKey.length < 32) {
    config.secretKey = crypto.randomBytes(32).toString('hex');
    fs.writeFileSync(configPath, JSON.stringify(config, null, 2), { encoding: 'utf-8' });
  }
  return config;
}

function resolveBackendExecutable() {
  const packagedExe = path.join(process.resourcesPath, 'backend', 'investra-backend.exe');
  if (fs.existsSync(packagedExe)) return packagedExe;

  const devExe = path.join(__dirname, 'resources', 'backend', 'investra-backend.exe');
  if (fs.existsSync(devExe)) return devExe;

  return null;
}

function checkBackendHealth(url = BACKEND_HEALTH_URL, timeoutMs = 2000) {
  return new Promise((resolve) => {
    const req = http.get(url, { timeout: timeoutMs }, (res) => {
      let body = '';
      res.on('data', (chunk) => { body += chunk; });
      res.on('end', () => {
        resolve({ ok: res.statusCode === 200, statusCode: res.statusCode, body });
      });
    });
    req.on('timeout', () => {
      req.destroy();
      resolve({ ok: false, error: 'Connection timed out' });
    });
    req.on('error', (err) => {
      resolve({ ok: false, error: err.message });
    });
  });
}

async function waitForBackendHealthy(maxWaitMs = 25000) {
  const deadline = Date.now() + maxWaitMs;
  while (Date.now() < deadline) {
    if (ownedBackendProcess && ownedBackendProcess.exitCode !== null) {
      return false;
    }
    const res = await checkBackendHealth();
    if (res.ok) return true;
    await new Promise((r) => setTimeout(r, 500));
  }
  return false;
}

async function ensureBackendRunning() {
  const paths = getPersistentPaths();
  backendState.dataDir = paths.dataDir;

  // 1. Check if backend is already running (prevents duplicate processes)
  const existing = await checkBackendHealth();
  if (existing.ok) {
    backendState = {
      mode: 'external',
      healthy: true,
      url: `http://${DEFAULT_BACKEND_HOST}:${DEFAULT_BACKEND_PORT}`,
      dataDir: paths.dataDir,
      message: 'Connected to active INVESTRA AI backend service.',
    };
    return;
  }

  // 2. Spawn bundled PyInstaller backend if available
  const backendExe = resolveBackendExecutable();
  if (!backendExe) {
    backendState = {
      mode: 'error',
      healthy: false,
      url: `http://${DEFAULT_BACKEND_HOST}:${DEFAULT_BACKEND_PORT}`,
      dataDir: paths.dataDir,
      message: 'Bundled backend executable not found and no external backend is running.',
    };
    return;
  }

  const config = loadOrCreateDesktopConfig(paths.configPath);
  const dbUri = `sqlite:///${paths.dbPath.replace(/\\/g, '/')}`;
  const logFile = path.join(paths.logsDir, 'backend.log');
  const logStream = fs.createWriteStream(logFile, { flags: 'a' });

  const childEnv = {
    ...process.env,
    INVESTRA_HOST: DEFAULT_BACKEND_HOST,
    PORT: DEFAULT_BACKEND_PORT,
    ENVIRONMENT: 'production',
    SECRET_KEY: config.secretKey,
    DATABASE_URL: dbUri,
    STORAGE_DIR: paths.uploadsDir,
    BACKUP_DIR: paths.backupsDir,
    CORS_ORIGINS: 'app://investra.local,http://localhost:8081,http://127.0.0.1:8081',
  };

  ownedBackendProcess = spawn(backendExe, [], {
    cwd: paths.dataDir,
    env: childEnv,
    windowsHide: true,
    stdio: ['ignore', 'pipe', 'pipe'],
  });

  ownedBackendProcess.stdout.pipe(logStream);
  ownedBackendProcess.stderr.pipe(logStream);

  ownedBackendProcess.on('exit', (code) => {
    const exitedUnexpectedly = !isShuttingDown;
    ownedBackendProcess = null;
    if (exitedUnexpectedly) {
      backendState = {
        mode: 'error',
        healthy: false,
        url: `http://${DEFAULT_BACKEND_HOST}:${DEFAULT_BACKEND_PORT}`,
        dataDir: paths.dataDir,
        message: `Local backend terminated unexpectedly (exit code ${code}).`,
      };
      if (mainWindow && !mainWindow.isDestroyed() && process.env.INVESTRA_HEADLESS_TEST !== '1') {
        dialog.showErrorBox(
          'INVESTRA AI — Backend Stopped',
          `The local investigation backend stopped unexpectedly (code ${code}).\n\nCheck logs at:\n${logFile}`
        );
      }
    }
  });

  const ready = await waitForBackendHealthy(25000);
  if (ready) {
    backendState = {
      mode: 'managed',
      healthy: true,
      url: `http://${DEFAULT_BACKEND_HOST}:${DEFAULT_BACKEND_PORT}`,
      dataDir: paths.dataDir,
      message: 'Local INVESTRA AI backend running.',
    };
  } else {
    backendState = {
      mode: 'error',
      healthy: false,
      url: `http://${DEFAULT_BACKEND_HOST}:${DEFAULT_BACKEND_PORT}`,
      dataDir: paths.dataDir,
      message: `Backend failed to respond within 25s. See log: ${logFile}`,
    };
  }
}

function stopOwnedBackend() {
  return new Promise((resolve) => {
    if (!ownedBackendProcess || !ownedBackendProcess.pid) {
      resolve();
      return;
    }
    const proc = ownedBackendProcess;
    const pid = proc.pid;
    ownedBackendProcess = null;

    let done = false;
    const finish = () => {
      if (!done) {
        done = true;
        resolve();
      }
    };

    proc.once('exit', finish);
    if (process.platform === 'win32') {
      execFile('taskkill', ['/PID', String(pid), '/T', '/F'], () => {
        setTimeout(finish, 400);
      });
    } else {
      try {
        process.kill(pid, 'SIGTERM');
      } catch {
        // ignore
      }
      setTimeout(finish, 400);
    }
    setTimeout(finish, 4000);
  });
}

function registerAppProtocol() {
  protocol.handle(APP_SCHEME, (request) => {
    const urlObj = new URL(request.url);
    if (urlObj.hostname !== APP_HOST) {
      return new Response('Forbidden', { status: 403 });
    }

    let relPath = decodeURIComponent(urlObj.pathname || '/');
    if (relPath === '/' || relPath === '') {
      relPath = '/index.html';
    }

    const candidatePath = path.resolve(WEB_DIST_DIR, '.' + relPath);
    if (!candidatePath.startsWith(WEB_DIST_DIR + path.sep) && candidatePath !== WEB_DIST_DIR) {
      return new Response('Forbidden', { status: 403 });
    }

    const targetPath = fs.existsSync(candidatePath) && fs.statSync(candidatePath).isFile()
      ? candidatePath
      : path.join(WEB_DIST_DIR, 'index.html');

    return net.fetch(pathToFileURL(targetPath).toString());
  });
}

function createMainWindow() {
  mainWindow = new BrowserWindow({
    width: 1280,
    height: 820,
    minWidth: 960,
    minHeight: 680,
    title: 'INVESTRA AI',
    icon: path.join(__dirname, 'assets', 'icon.ico'),
    backgroundColor: '#F7F9FC',
    autoHideMenuBar: true,
    show: false,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      webSecurity: true,
      allowRunningInsecureContent: false,
    },
  });

  mainWindow.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  mainWindow.webContents.on('will-navigate', (event, navigationUrl) => {
    if (!navigationUrl.startsWith(APP_ORIGIN)) {
      event.preventDefault();
    }
  });

  mainWindow.once('ready-to-show', () => {
    mainWindow.show();
    if (!backendState.healthy && process.env.INVESTRA_HEADLESS_TEST !== '1') {
      dialog.showMessageBox(mainWindow, {
        type: 'warning',
        title: 'INVESTRA AI — Backend Connection Notice',
        message: 'Local Investigation Backend Not Ready',
        detail:
          `${backendState.message}\n\n` +
          'You can still configure a remote backend server in Settings after signing in.',
        buttons: ['OK'],
      });
    }
  });

  mainWindow.loadURL(`${APP_ORIGIN}/index.html`);
}

ipcMain.handle('investra:get-backend-status', async () => {
  const live = await checkBackendHealth();
  return {
    ...backendState,
    healthy: live.ok,
  };
});

ipcMain.handle('investra:get-storage-paths', async () => {
  const paths = getPersistentPaths();
  return {
    userDataDir: paths.userDataDir,
    dataDir: paths.dataDir,
    uploadsDir: paths.uploadsDir,
    backupsDir: paths.backupsDir,
    logsDir: paths.logsDir,
  };
});

ipcMain.handle('investra:restore-backup', async (_event, filename) => {
  const cleanName = path.basename(String(filename || ''));
  if (!cleanName || cleanName !== filename || !cleanName.toLowerCase().endsWith('.zip')) {
    throw new Error('Invalid backup archive filename.');
  }

  const paths = getPersistentPaths();
  const archivePath = path.resolve(paths.backupsDir, cleanName);
  if (!archivePath.startsWith(paths.backupsDir + path.sep) || !fs.existsSync(archivePath)) {
    throw new Error('Backup archive not found.');
  }

  const backendExe = resolveBackendExecutable();
  if (!backendExe) {
    throw new Error('Managed backend executable not found for offline restore.');
  }
  if (backendState.mode === 'external' && !ownedBackendProcess) {
    throw new Error('Cannot stop an external backend process. Stop the external server before restoring.');
  }

  // 1. Stop owned backend cleanly so all Windows SQLite/WAL/SHM handles are released
  const prevShuttingDown = isShuttingDown;
  isShuttingDown = true;
  await stopOwnedBackend();

  const config = loadOrCreateDesktopConfig(paths.configPath);
  const dbUri = `sqlite:///${paths.dbPath.replace(/\\/g, '/')}`;
  const childEnv = {
    ...process.env,
    ENVIRONMENT: 'production',
    SECRET_KEY: config.secretKey,
    DATABASE_URL: dbUri,
    STORAGE_DIR: paths.uploadsDir,
    BACKUP_DIR: paths.backupsDir,
  };

  try {
    // 2. Run restore in an isolated process with zero live DB locks
    const restoreResult = await new Promise((resolve, reject) => {
      execFile(backendExe, ['--restore', cleanName], { cwd: paths.dataDir, env: childEnv, windowsHide: true }, (err, stdout, stderr) => {
        if (err) {
          reject(new Error((stderr || stdout || err.message).trim()));
          return;
        }
        try {
          resolve(JSON.parse(stdout.trim().split('\n').pop()));
        } catch {
          resolve({ restored: true, filename: cleanName });
        }
      });
    });

    // 3. Restart managed backend and verify /health
    isShuttingDown = prevShuttingDown;
    await ensureBackendRunning();
    if (!backendState.healthy) {
      throw new Error('Backend did not pass /health check after restore.');
    }
    return restoreResult;
  } catch (err) {
    // Ensure backend comes back up even if restore rolled back
    isShuttingDown = prevShuttingDown;
    if (!ownedBackendProcess) {
      await ensureBackendRunning();
    }
    throw err;
  }
});

app.whenReady().then(async () => {
  registerAppProtocol();
  await ensureBackendRunning();
  createMainWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createMainWindow();
    }
  });
});

app.on('before-quit', () => {
  isShuttingDown = true;
  stopOwnedBackend();
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});
