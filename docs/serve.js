const http = require('http');
const fs = require('fs');
const path = require('path');
const root = path.join(__dirname);
http.createServer((req, res) => {
  let p = req.url.split('?')[0];
  if (p === '/') p = '/index.html';
  const fp = path.join(root, decodeURIComponent(p));
  fs.readFile(fp, (err, data) => {
    if (err) { res.writeHead(404); res.end('Not found: ' + p); return; }
    const ext = path.extname(fp);
    const types = { '.html': 'text/html', '.css': 'text/css', '.js': 'application/javascript', '.mm': 'text/plain' };
    res.writeHead(200, { 'Content-Type': (types[ext] || 'text/plain') + '; charset=utf-8' });
    res.end(data);
  });
}).listen(8765, () => console.log('✅ 本地预览已启动 http://localhost:8765'));
