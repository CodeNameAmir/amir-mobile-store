import 'dotenv/config';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { createDefaultAuthStorage, type BackupSnapshotDTO } from '../server/authStore';
import { resolveSessionSecret } from '../server/config';

function parseArgValue(args: string[], flag: string): string | undefined {
  const eqPrefix = `${flag}=`;
  for (let i = 0; i < args.length; i += 1) {
    const arg = args[i];
    if (arg === flag && i + 1 < args.length) {
      return args[i + 1];
    }
    if (arg.startsWith(eqPrefix)) {
      return arg.slice(eqPrefix.length);
    }
  }
  return undefined;
}

function computeIntegrityHash(snapshot: BackupSnapshotDTO): string {
  const secret = resolveSessionSecret(process.env);
  return crypto
    .createHmac('sha256', secret)
    .update(JSON.stringify(snapshot))
    .digest('hex');
}

function defaultBackupPath(): string {
  const stamp = new Date().toISOString().replace(/[:.]/g, '-');
  return path.resolve(process.cwd(), 'backups', `backup-${stamp}.json`);
}

async function runExport(args: string[]): Promise<void> {
  const outArg = parseArgValue(args, '--out');
  const targetPath = path.resolve(process.cwd(), outArg || defaultBackupPath());
  const storage = createDefaultAuthStorage(process.env);
  const backup = await storage.exportBackupSnapshot();
  const integrityHash = computeIntegrityHash(backup);

  fs.mkdirSync(path.dirname(targetPath), { recursive: true });
  fs.writeFileSync(
    targetPath,
    JSON.stringify({ backup, integrityHash }, null, 2),
    { encoding: 'utf8', mode: 0o600 }
  );

  console.log(
    JSON.stringify({
      ok: true,
      action: 'export',
      file: path.relative(process.cwd(), targetPath),
      mode: backup.mode,
      createdAt: backup.createdAt,
      counts: {
        products: backup.data.products.length,
        categories: backup.data.categories.length,
        brands: backup.data.brands.length,
        orders: backup.data.orders.length,
        users: backup.data.users.length,
      },
    })
  );
}

async function runRestore(args: string[]): Promise<void> {
  const fileArg = parseArgValue(args, '--file');
  if (!fileArg) {
    console.error('Missing required --file <path> argument for restore.');
    process.exit(1);
  }
  const sourcePath = path.resolve(process.cwd(), fileArg);
  if (!fs.existsSync(sourcePath)) {
    console.error(`Backup file not found: ${sourcePath}`);
    process.exit(1);
  }

  const parsed = JSON.parse(fs.readFileSync(sourcePath, 'utf8')) as {
    backup?: BackupSnapshotDTO;
    integrityHash?: string;
  };

  if (
    !parsed.backup ||
    parsed.backup.version !== 1 ||
    !parsed.backup.data ||
    typeof parsed.integrityHash !== 'string' ||
    !parsed.integrityHash.trim()
  ) {
    console.error('Invalid backup payload structure.');
    process.exit(1);
  }

  const expectedHash = computeIntegrityHash(parsed.backup);
  const suppliedBuf = Buffer.from(parsed.integrityHash.trim(), 'hex');
  const expectedBuf = Buffer.from(expectedHash, 'hex');
  if (
    suppliedBuf.length !== expectedBuf.length ||
    !crypto.timingSafeEqual(suppliedBuf, expectedBuf)
  ) {
    console.error('Backup integrity check failed: signature mismatch.');
    process.exit(1);
  }

  const storage = createDefaultAuthStorage(process.env);
  const result = await storage.restoreBackupSnapshot(parsed.backup);

  console.log(
    JSON.stringify({
      ok: true,
      action: 'restore',
      file: path.relative(process.cwd(), sourcePath),
      restoredCounts: result.restoredCounts,
    })
  );
}

async function main(): Promise<void> {
  const [, , command = 'export', ...rest] = process.argv;
  if (command === 'export') {
    await runExport(rest);
    return;
  }
  if (command === 'restore') {
    await runRestore(rest);
    return;
  }
  console.error('Usage: tsx scripts/backup-db.ts <export|restore> [--out <path> | --file <path>]');
  process.exit(1);
}

main().catch((err) => {
  console.error('Backup script failed:', err instanceof Error ? err.message : String(err));
  process.exit(1);
});
