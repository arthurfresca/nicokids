const { mkdtempSync, rmSync } = require('node:fs');
const { tmpdir } = require('node:os');
const { join, resolve } = require('node:path');
const { spawnSync } = require('node:child_process');

const root = resolve(__dirname, '../../..');
const modules = mkdtempSync(join(tmpdir(), 'minha-frontend-tests-'));
try {
  const compile = spawnSync(process.execPath, [require.resolve('typescript/lib/tsc.js'),
    '--strict', '--target', 'es2022', '--module', 'commonjs', '--skipLibCheck', '--outDir', modules,
    'packages/api-client/src/core.ts', 'packages/api-client/src/management.ts'], { cwd: root, stdio: 'inherit' });
  if (compile.error) throw compile.error;
  if (compile.status !== 0) process.exitCode = compile.status ?? 1;
  else {
    const test = spawnSync(process.execPath, ['--test', 'packages/api-client/test/core.test.cjs'],
      { cwd: root, stdio: 'inherit', env: { ...process.env, FRONTEND_TEST_MODULES: modules } });
    if (test.error) throw test.error;
    process.exitCode = test.status ?? 1;
  }
} finally {
  rmSync(modules, { recursive: true, force: true });
}
