import { readdir } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const publicDir = fileURLToPath(new URL('./public/', import.meta.url));

async function docRoutes(directory, route = '/docs') {
  const entries = await readdir(directory, { withFileTypes: true });
  const nested = await Promise.all(
    entries.filter((entry) => entry.isDirectory()).map((entry) =>
      docRoutes(join(directory, entry.name), `${route}/${entry.name}`)),
  );
  const routes = nested.flat();
  if (entries.some((entry) => entry.name === 'index.html')) {
    routes.push({ source: route, destination: `${route}/index.html` });
    routes.push({ source: `${route}/`, destination: `${route}/index.html` });
  }
  return routes;
}

/** @type {import('next').NextConfig} */
export default {
  skipTrailingSlashRedirect: true,
  async rewrites() {
    return [
      { source: '/app', destination: '/ProofPassApp.dc.html' },
      { source: '/app/', destination: '/ProofPassApp.dc.html' },
      { source: '/me-demo', destination: '/me-demo/index.html' },
      { source: '/me-demo/', destination: '/me-demo/index.html' },
      ...(await docRoutes(join(publicDir, 'docs'))),
    ];
  },
};
