// serve.ts — tiny static server for playing DEAD ORBIT locally.
// Usage: node serve.ts [port]   (defaults to 8080)

import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { dirname, extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';

const gameDir = join(dirname(fileURLToPath(import.meta.url)), 'game');
const port = Number(process.argv[2] || 8080);

const CONTENT_TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.png': 'image/png',
};

const server = createServer(async (request, response) => {
  const urlPath = decodeURIComponent((request.url || '/').split('?')[0]);
  const relative = normalize(urlPath === '/' ? 'index.html' : urlPath.slice(1));
  if (relative.startsWith('..')) {
    response.writeHead(403);
    response.end('forbidden');
    return;
  }
  try {
    const data = await readFile(join(gameDir, relative));
    response.writeHead(200, {
      'content-type': CONTENT_TYPES[extname(relative)] || 'application/octet-stream',
    });
    response.end(data);
  } catch {
    response.writeHead(404);
    response.end('not found');
  }
});

server.listen(port, () => {
  console.log(`DEAD ORBIT at http://localhost:${port}/`);
});
