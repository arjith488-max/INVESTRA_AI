const fs = require('fs');
const path = require('path');

const srcDir = path.resolve(__dirname, '..', '..', 'mobile', 'dist');
const destDir = path.resolve(__dirname, '..', 'web-dist');

if (!fs.existsSync(srcDir)) {
  console.error(`Expo Web export not found at: ${srcDir}`);
  console.error('Run "npx expo export --platform web" in d:\\innovate india\\mobile first.');
  process.exit(1);
}

fs.rmSync(destDir, { recursive: true, force: true });
fs.cpSync(srcDir, destDir, { recursive: true });
console.log(`Synced Expo Web bundle from ${srcDir} to ${destDir}`);
