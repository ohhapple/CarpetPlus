import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { spawn } from 'node:child_process';

const frameworkRoot = process.cwd();
const distRoot = path.join(frameworkRoot, 'dist');
const baseUrl = (() => {
  const configured = process.env.DOCS_BASE_URL || '/CarpetPlus/';
  const withLeadingSlash = configured.startsWith('/') ? configured : `/${configured}`;
  return withLeadingSlash.endsWith('/') ? withLeadingSlash : `${withLeadingSlash}/`;
})();
const requestedPort = Number.parseInt(
  process.argv[process.argv.indexOf('--port') + 1] || process.env.PORT || '3000',
  10,
);
const shouldOpen = process.argv.includes('--open');
const mimeTypes = new Map([
  ['.css', 'text/css; charset=utf-8'],
  ['.gif', 'image/gif'],
  ['.html', 'text/html; charset=utf-8'],
  ['.ico', 'image/x-icon'],
  ['.jpeg', 'image/jpeg'],
  ['.jpg', 'image/jpeg'],
  ['.js', 'text/javascript; charset=utf-8'],
  ['.json', 'application/json; charset=utf-8'],
  ['.png', 'image/png'],
  ['.svg', 'image/svg+xml'],
  ['.txt', 'text/plain; charset=utf-8'],
  ['.webp', 'image/webp'],
  ['.woff', 'font/woff'],
  ['.woff2', 'font/woff2'],
]);

if (!fs.existsSync(distRoot)) {
  throw new Error('The production website has not been built. Run "npm run build" first.');
}

function sendFile(request, response, filePath) {
  const extension = path.extname(filePath).toLowerCase();
  response.writeHead(200, {
    'Cache-Control': 'no-store',
    'Content-Type': mimeTypes.get(extension) || 'application/octet-stream',
  });
  if (request.method === 'HEAD') {
    response.end();
    return;
  }
  fs.createReadStream(filePath).pipe(response);
}

function serve(request, response) {
  let pathname;
  try {
    pathname = decodeURIComponent(new URL(request.url, 'http://localhost').pathname);
  } catch {
    response.writeHead(400).end('Bad request');
    return;
  }

  if (pathname === '/') {
    response.writeHead(302, { Location: baseUrl });
    response.end();
    return;
  }

  if (!pathname.startsWith(baseUrl)) {
    response.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
    response.end('Not found');
    return;
  }

  const relativeUrlPath = pathname.slice(baseUrl.length);
  let target = path.resolve(distRoot, relativeUrlPath);
  const relativeTarget = path.relative(distRoot, target);
  if (relativeTarget.startsWith('..') || path.isAbsolute(relativeTarget)) {
    response.writeHead(403, { 'Content-Type': 'text/plain; charset=utf-8' });
    response.end('Forbidden');
    return;
  }

  if (fs.existsSync(target) && fs.statSync(target).isDirectory()) {
    if (!pathname.endsWith('/')) {
      response.writeHead(301, { Location: `${pathname}/${request.url.includes('?') ? request.url.slice(request.url.indexOf('?')) : ''}` });
      response.end();
      return;
    }
    target = path.join(target, 'index.html');
  } else if (pathname.endsWith('/')) {
    target = path.join(target, 'index.html');
  }

  if (fs.existsSync(target) && fs.statSync(target).isFile()) {
    sendFile(request, response, target);
    return;
  }

  const notFound = path.join(distRoot, '404.html');
  if (fs.existsSync(notFound)) {
    response.writeHead(404, {
      'Cache-Control': 'no-store',
      'Content-Type': 'text/html; charset=utf-8',
    });
    fs.createReadStream(notFound).pipe(response);
    return;
  }

  response.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
  response.end('Not found');
}

function listen(port) {
  return new Promise((resolve, reject) => {
    const server = http.createServer(serve);
    server.once('error', reject);
    server.listen(port, '127.0.0.1', () => {
      server.off('error', reject);
      resolve(server);
    });
  });
}

let server;
let activePort = requestedPort;
for (let offset = 0; offset < 10; offset += 1) {
  activePort = requestedPort + offset;
  try {
    server = await listen(activePort);
    break;
  } catch (error) {
    if (error.code !== 'EADDRINUSE') {
      throw error;
    }
  }
}

if (!server) {
  throw new Error(`No free local port was found near ${requestedPort}.`);
}

const url = `http://127.0.0.1:${activePort}${baseUrl}`;
console.log(`Production preview: ${url}`);
console.log(`Documentation:     ${url}docs/`);
console.log('Press Ctrl+C to stop.');

if (shouldOpen && process.platform === 'win32') {
  spawn('cmd.exe', ['/d', '/s', '/c', 'start', '""', url], {
    detached: true,
    stdio: 'ignore',
    windowsHide: true,
  }).unref();
}

function shutdown() {
  server.close(() => process.exit(0));
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
