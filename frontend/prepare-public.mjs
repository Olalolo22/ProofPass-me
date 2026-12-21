import { cp, mkdir, readFile, readdir, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

const root = new URL('./', import.meta.url);
const publicDir = new URL('public/', root);
const demoSource = new URL('../app/', root);
const demoDir = new URL('me-demo/', publicDir);
await mkdir(publicDir, { recursive: true });
await mkdir(demoDir, { recursive: true });

const files = await readdir(root, { withFileTypes: true });
const legacyFiles = files.filter((entry) => entry.name === 'docs' || (entry.isFile() &&
  /^[\w.-]+\.(?:html|css|js|ico|png|svg|webmanifest|txt|xml)$/.test(entry.name)));
const copy = (name, from, to) => cp(fileURLToPath(new URL(name, from)),
  fileURLToPath(new URL(name, to)), { recursive: true });

// The same HTML also runs under the GitHub Pages project path. Only the
// mounted copy uses HARBOR's asset paths and its same-origin home link.
const demo = (await readFile(new URL('index.html', demoSource), 'utf8'))
  .replace(/(\b(?:src|href)=")\.\//g, '$1/me-demo/')
  .replaceAll('href="https://proofpass-harbor-2026.vercel.app/"', 'href="/"')
  .replaceAll('href="https://proof-pass-me.vercel.app/docs/"', 'href="/docs/"')
  .replace('class="brand" href="/"', 'class="brand" href="/" aria-label="ProofPass home"');

await Promise.all([
  ...legacyFiles.map(({ name }) => copy(name, root, publicDir)),
  ...['app.js', 'style.css', 'assets', 'vendor'].map((name) => copy(name, demoSource, demoDir)),
  cp(new URL('../run-records/mechain_400-1.json', root), new URL('deployment.json', demoDir)),
  writeFile(new URL('index.html', demoDir), demo),
]);
