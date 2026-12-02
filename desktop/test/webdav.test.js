'use strict';

const test = require('node:test');
const assert = require('node:assert');
const http = require('node:http');
const webdav = require('../src/webdav');

function startServer() {
  const store = new Map();
  const server = http.createServer((req, res) => {
    const auth = req.headers.authorization || '';
    const expected = `Basic ${Buffer.from('alice:secret').toString('base64')}`;

    if (auth !== expected) {
      res.writeHead(401, { 'WWW-Authenticate': 'Basic realm="test"' });
      res.end('unauthorized');
      return;
    }

    if (req.method === 'PROPFIND') {
      res.writeHead(207, { 'Content-Type': 'application/xml; charset=utf-8' });
      res.end('<?xml version="1.0"?><d:multistatus xmlns:d="DAV:"><d:response><d:href>/dav/</d:href></d:response></d:multistatus>');
      return;
    }

    if (req.method === 'PUT') {
      const chunks = [];
      req.on('data', (c) => chunks.push(c));
      req.on('end', () => {
        store.set(req.url, Buffer.concat(chunks));
        res.writeHead(201);
        res.end();
      });
      return;
    }

    if (req.method === 'GET') {
      const body = store.get(req.url);
      if (!body) {
        res.writeHead(404);
        res.end('not found');
        return;
      }
      res.writeHead(200, { 'Content-Type': 'application/octet-stream' });
      res.end(body);
      return;
    }

    res.writeHead(405);
    res.end();
  });

  return new Promise((resolve) => {
    server.listen(0, '127.0.0.1', () => {
      const { port } = server.address();
      resolve({ server, url: `http://127.0.0.1:${port}/dav/` });
    });
  });
}

test('WebDAV client round-trips a backup', async (t) => {
  const { server, url } = await startServer();
  t.after(() => server.close());

  const config = { url, username: 'alice', password: 'secret' };

  const check = await webdav.test(config);
  assert.strictEqual(check.ok, true);

  const payload = JSON.stringify([{ id: '1', title: '生日' }]);
  const up = await webdav.upload(config, payload);
  assert.strictEqual(up.count, 1);
  assert.strictEqual(up.bytes, Buffer.byteLength(payload, 'utf8'));

  const text = await webdav.download(config);
  assert.strictEqual(text, payload);
});

test('WebDAV client rejects bad credentials', async (t) => {
  const { server, url } = await startServer();
  t.after(() => server.close());

  await assert.rejects(
    () => webdav.test({ url, username: 'alice', password: 'wrong' }),
    /认证失败/,
  );
});

test('WebDAV download reports a missing backup', async (t) => {
  const { server, url } = await startServer();
  t.after(() => server.close());

  await assert.rejects(
    () => webdav.download({ url, username: 'alice', password: 'secret' }),
    /下载：目标不存在（404）/,
  );
});

test('WebDAV URL validation', () => {
  assert.throws(() => webdav.normalizeFolderUrl('ftp://example.com/'), /http/);
  assert.strictEqual(webdav.normalizeFolderUrl('https://example.com/dav'), 'https://example.com/dav/');
});
