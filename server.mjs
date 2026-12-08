import {execSync} from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const distDir = path.join(__dirname, 'dist');

if (!fs.existsSync(path.join(distDir, 'index.html'))) {
  execSync('npm run build', {cwd: __dirname, stdio: 'inherit'});
}

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.webp': 'image/webp',
};

function createServer() {
  return http.createServer((req, res) => {
    const reqPath = (req.url || '/').split('?')[0];
    if (reqPath === '/health' || reqPath === '/_ah/health') {
      res.writeHead(200, {'Content-Type': 'application/json'});
      res.end(JSON.stringify({status: 'ok'}));
      return;
    }

    const safeRelPath = path.normalize(reqPath).replace(/^(\.\.[/\\])+/, '');
    let filePath = path.join(distDir, safeRelPath === '/' ? 'index.html' : safeRelPath);

    if (!fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
      filePath = path.join(distDir, 'index.html');
    }

    const ext = path.extname(filePath).toLowerCase();
    const contentType = MIME_TYPES[ext] || 'application/octet-stream';
    res.writeHead(200, {'Content-Type': contentType});
    fs.createReadStream(filePath).pipe(res);
  });
}

const preferredPort = Number(process.env.PORT) || 3000;
const server = createServer();

server.on('error', (err) => {
  if (err && err.code === 'EADDRINUSE' && preferredPort !== 3000) {
    const fallbackServer = createServer();
    fallbackServer.listen(3000, '0.0.0.0', () => {
      console.log('Bharat Ride production server listening on http://0.0.0.0:3000');
    });
  } else {
    console.error(err);
    process.exit(1);
  }
});

server.listen(preferredPort, '0.0.0.0', () => {
  console.log(`Bharat Ride production server listening on http://0.0.0.0:${preferredPort}`);
});
