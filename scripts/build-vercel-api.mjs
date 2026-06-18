/**
 * Bundle all /api routes into a single CJS serverless function for Vercel Hobby.
 * Avoids ERR_REQUIRE_ESM (jwks-rsa → jose) from unbundled includeFiles deployment.
 */
import esbuild from 'esbuild';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));

await esbuild.build({
  entryPoints: [path.join(root, 'api/_router/index.ts')],
  bundle: true,
  platform: 'node',
  target: 'node22',
  format: 'cjs',
  outfile: path.join(root, 'api/index.js'),
  sourcemap: true,
  logLevel: 'info',
});

console.log('[build-vercel-api] Wrote api/index.js');
