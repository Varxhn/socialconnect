const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');

const rootDir = path.resolve(__dirname, '..');

function copyEnvIfMissing(folder) {
  const examplePath = path.join(rootDir, folder, '.env.example');
  const envPath = path.join(rootDir, folder, '.env');

  if (!fs.existsSync(envPath) && fs.existsSync(examplePath)) {
    fs.copyFileSync(examplePath, envPath);
    console.log(`Created ${folder}/.env from ${folder}/.env.example`);
  }
}

function runNpmInstall(folder) {
  console.log(`\nInstalling dependencies in ${folder}/...`);
  const result = spawnSync('npm', ['install'], {
    cwd: path.join(rootDir, folder),
    stdio: 'inherit',
    shell: process.platform === 'win32',
  });
  if (result.status !== 0) {
    process.exit(result.status || 1);
  }
}

copyEnvIfMissing('backend');
copyEnvIfMissing('frontend');
runNpmInstall('backend');
runNpmInstall('frontend');

console.log('\nSocialConnect setup complete! Start both servers with: npm run dev');
