'use strict';

const http = require('node:http');
const https = require('node:https');
const crypto = require('node:crypto');

const USER_AGENT = 'CountAway-Desktop';
const MAX_PAYLOAD_BYTES = 8 * 1024 * 1024;
const BACKUP_FILE_NAME = 'CountAway-latest.json';
const REDIRECT_STATUS = [301, 302, 303, 307, 308];

/** Normalize a folder URL so it always ends with a slash. */
function normalizeFolderUrl(raw) {
  const url = String(raw || '').trim();
  if (!/^https?:\/\//i.test(url)) {
    throw new Error('地址必须以 http:// 或 https:// 开头');
  }
  return url.endsWith('/') ? url : `${url}/`;
}

function backupFileUrl(folderUrl) {
  return `${folderUrl}${BACKUP_FILE_NAME}`;
}

function basicAuth(username, password) {
  return `Basic ${Buffer.from(`${username}:${password}`, 'utf8').toString('base64')}`;
}

/**
 * Perform a single HTTP request and follow redirects.
 * @returns {Promise<{status:number, headers:object, body:Buffer}>}
 */
function request(method, url, options = {}) {
  const {
    username = '',
    password = '',
    body = null,
    headers = {},
    timeout = 30000,
    redirects = 3,
  } = options;

  return new Promise((resolve, reject) => {
    let target;
    try {
      target = new URL(url);
    } catch (error) {
      reject(new Error('无效的服务器地址'));
      return;
    }
    if (target.protocol !== 'http:' && target.protocol !== 'https:') {
      reject(new Error('仅支持 http:// 或 https:// 地址'));
      return;
    }

    const mod = target.protocol === 'https:' ? https : http;
    const headerMap = {
      'User-Agent': USER_AGENT,
      Authorization: basicAuth(username, password),
      ...headers,
    };
    if (body != null) {
      headerMap['Content-Type'] = 'application/octet-stream';
      headerMap['Content-Length'] = Buffer.byteLength(body, 'utf8');
    }

    const req = mod.request(target, { method, headers: headerMap, timeout }, (res) => {
      const chunks = [];
      res.on('data', (chunk) => chunks.push(chunk));
      res.on('end', () => {
        const status = res.statusCode || 0;
        const location = res.headers.location;
        if (REDIRECT_STATUS.includes(status) && redirects > 0 && location) {
          const next = new URL(location, target).toString();
          resolve(request(method, next, {
            username,
            password,
            body,
            headers,
            timeout,
            redirects: redirects - 1,
          }));
          return;
        }
        resolve({ status, headers: res.headers, body: Buffer.concat(chunks) });
      });
    });

    req.on('timeout', () => {
      const error = new Error('连接超时');
      error.code = 'ETIMEDOUT';
      req.destroy(error);
    });
    req.on('error', reject);

    if (body != null) req.write(body);
    req.end();
  });
}

/** Translate common WebDAV/HTTP statuses into user-facing errors. */
function statusError(operation, status) {
  if (status === 401) return new Error('认证失败：用户名或密码错误');
  if (status === 403) return new Error('没有访问权限（403）');
  if (status === 404) return new Error(`${operation}：目标不存在（404）`);
  if (status === 405) return new Error(`${operation}：服务器不支持该操作（405）`);
  if (status === 507) return new Error(`${operation}：服务器存储空间不足（507）`);
  return new Error(`${operation}：服务器返回 HTTP ${status}`);
}

/** Check that the configured folder exists and credentials are valid. */
async function test(config) {
  const folder = normalizeFolderUrl(config.url);
  const res = await request('PROPFIND', folder, {
    username: config.username,
    password: config.password,
    headers: { Depth: '0' },
  });
  if (res.status >= 200 && res.status < 400) return { ok: true, folder };
  throw statusError('测试连接', res.status);
}

/** Upload a JSON payload and verify it by reading it back. */
async function upload(config, payload) {
  const folder = normalizeFolderUrl(config.url);
  const bytes = Buffer.byteLength(payload, 'utf8');
  if (bytes > MAX_PAYLOAD_BYTES) throw new Error('备份超过 8 MB 上限');

  const target = backupFileUrl(folder);
  const putRes = await request('PUT', target, {
    username: config.username,
    password: config.password,
    body: payload,
  });
  if (putRes.status < 200 || putRes.status >= 300) throw statusError('上传', putRes.status);

  const getRes = await request('GET', target, {
    username: config.username,
    password: config.password,
  });
  if (getRes.status !== 200) throw statusError('回读校验', getRes.status);

  const remoteHash = crypto.createHash('sha256').update(getRes.body).digest('hex');
  const localHash = crypto.createHash('sha256').update(Buffer.from(payload, 'utf8')).digest('hex');
  if (remoteHash !== localHash) throw new Error('校验失败：回读内容与本地不一致');

  let count = 0;
  try {
    count = JSON.parse(payload).length || 0;
  } catch (error) {
    // count is informational only
  }
  return { bytes, count };
}

/** Download the backup JSON from the configured folder. */
async function download(config) {
  const folder = normalizeFolderUrl(config.url);
  const target = backupFileUrl(folder);
  const res = await request('GET', target, {
    username: config.username,
    password: config.password,
  });
  if (res.status !== 200) throw statusError('下载', res.status);
  if (res.body.length > MAX_PAYLOAD_BYTES) throw new Error('备份文件超过 8 MB 上限');
  return res.body.toString('utf8');
}

module.exports = {
  test,
  upload,
  download,
  normalizeFolderUrl,
  backupFileUrl,
  request,
  BACKUP_FILE_NAME,
  MAX_PAYLOAD_BYTES,
};
