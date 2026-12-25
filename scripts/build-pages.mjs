import fs from 'node:fs/promises';
import path from 'node:path';
import { execSync } from 'node:child_process';

const root = process.cwd();
const apiDir = path.join(root, 'src', 'app', 'api');
const backupDir = path.join(root, '.api-backup-for-static-build');

async function main() {
  let moved = false;
  try {
    try {
      await fs.access(apiDir);
      await fs.rename(apiDir, backupDir);
      moved = true;
    } catch {
      // No api dir
    }

    execSync('npx next build', {
      stdio: 'inherit',
      env: {
        ...process.env,
        NEXT_PUBLIC_STATIC_EXPORT: 'true',
        NEXT_PUBLIC_BASE_PATH: process.env.NEXT_PUBLIC_BASE_PATH || '/youtube-command-center',
        NEXT_PUBLIC_GITHUB_REPO: process.env.NEXT_PUBLIC_GITHUB_REPO || 'Vikram-Bosak/youtube-command-center',
      },
    });
  } finally {
    if (moved) {
      await fs.rename(backupDir, apiDir);
    }
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
