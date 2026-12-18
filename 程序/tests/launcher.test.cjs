'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const http = require('node:http');
const { once } = require('node:events');
const { create } = require('../server.cjs');
const { acquire, desktopPorts, isDashboard, openWindows, run } = require('../launcher.cjs');

const board = () => create({test: true});
const quiet = {log() {}, error() {}};
async function fixture(t, fn) {
  const srv = http.createServer(fn);
  srv.listen(0, '127.0.0.1');
  await once(srv, 'listening');
  t.after(() => { srv.close(); srv.closeAllConnections(); });
  return srv;
}

test('启动端口优先使用 8310，保留地图专用的 8311 并校验自定义配置', async () => {
  assert.deepEqual(desktopPorts().slice(0, 3), [8310, 8312, 8313]);
  assert.deepEqual(desktopPorts('65535'), [65535]);
  for (const value of ['8311', '65536', '0', '80', '8310 & echo', '', '3e3']) {
    assert.throws(() => desktopPorts(value), /SAIG_DESKTOP_PORT/);
  }
  assert.equal(await openWindows('http://127.0.0.1:8310/ & echo'), false);
  assert.equal(await openWindows('https://example.org/'), false);
});

test('首次打开及重复启动指向同一看板，原服务继续响应', async t => {
  const urls = [];
  const open = async url => { urls.push(url); return true; };
  const first = await run(board, {log: quiet, ports: [0], hint: null, open});
  t.after(first.app.close);
  assert.equal(first.reused, false);
  assert.equal(first.app.local.address().address, '127.0.0.1');
  const next = await run(board, {log: quiet, ports: [first.port, 0], hint: null, open});
  assert.equal(next.reused, true);
  assert.equal(next.app, undefined);
  assert.equal(next.port, first.port);
  assert.deepEqual(urls, Array(2).fill('http://127.0.0.1:' + first.port + '/'));
  assert.ok(await isDashboard(first.port));
});

test('无关网页即使标题相同也不能复用，换端口后只打开本应用', async t => {
  const other = await fixture(t, (_req, res) => {
    res.setHeader('Content-Type', 'text/html');
    res.end('<title>平安街区 · 统一预警与人工复核</title>');
  });
  const original = other.address().port;
  let target;
  const result = await run(board, {log: quiet, ports: [original, 0], hint: null,
    open: async url => { target = url; return true; }});
  t.after(result.app.close);
  assert.ok(!result.reused && result.port !== original);
  assert.equal(target, 'http://127.0.0.1:' + result.port + '/');
  assert.ok(other.listening && await isDashboard(result.port));
});

test('原端口恢复空闲后仍复用备用端口，失效的端口记录不会阻止启动', async t => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'saig-desktop-'));
  const hint = path.join(dir, 'desktop.port');
  t.after(() => { fs.unlinkSync(hint); fs.rmdirSync(dir); });
  fs.writeFileSync(hint, 'invalid');
  const other = await fixture(t, (_req, res) => res.end('unrelated'));
  const port = other.address().port;
  const first = await acquire(board, {ports: [port, 0], hint});
  t.after(first.app.close);
  assert.equal(fs.readFileSync(hint, 'utf8'), String(first.port));
  await new Promise(resolve => other.close(resolve));
  const next = await acquire(() => assert.fail('不应再初始化记录'), {ports: [port, first.port], hint});
  assert.equal(next.reused, true);
  assert.equal(next.port, first.port);
});

test('不跟随重定向，不等待无响应的程序，不接受超大页面', async t => {
  let hits = 0;
  const unrelated = await fixture(t, (_req, res) => { hits++; res.end('unrelated'); });
  const link = await fixture(t, (_req, res) => {
    res.writeHead(302, {Location: 'http://127.0.0.1:' + unrelated.address().port + '/'});
    res.end();
  });
  const silent = await fixture(t, () => {});
  const large = await fixture(t, (_req, res) => {
    res.setHeader('Content-Type', 'text/html'); res.end('0'.repeat(2100000));
  });
  assert.equal(await isDashboard(link.address().port), false);
  assert.equal(hits, 0);
  assert.equal(await isDashboard(silent.address().port, 80), false);
  assert.equal(await isDashboard(large.address().port), false);
});

test('浏览器拉起失败时保留本机服务，仍可手动打开', async t => {
  let message;
  const log = {log() {}, error(text) { message = text; }};
  const result = await run(board, {log, ports: [0], hint: null, open: async () => { throw new Error('浏览器不可用'); }});
  assert.match(message, /复制上方地址/);
  t.after(result.app.close);
  assert.ok(await isDashboard(result.port));
});

test('所有候选端口均冲突时给出排查提示，其他服务保持可用', async t => {
  const other = await fixture(t, (_req, res) => res.end('other'));
  await assert.rejects(acquire(board, {ports: [other.address().port]}), /SAIG_DESKTOP_PORT/);
  assert.ok(other.listening);
  const bad = () => ({listen: async () => { throw new Error('invalid'); }});
  await assert.rejects(acquire(bad, {ports: [0]}), /invalid/);
});
