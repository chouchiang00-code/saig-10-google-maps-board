'use strict';

const fs = require('node:fs');
const path = require('node:path');
const http = require('node:http');
const { spawn } = require('node:child_process');

const HOST = '127.0.0.1';
const MAPS_PORT = 8311;
const HINT = path.join(__dirname, '..', '联动数据', 'desktop.port');
const address = port => 'http://' + HOST + ':' + port + '/';

function desktopPorts(value = '8310') {
  const port = Number(value);
  if (!/^\d+$/.test(value) || port < 1024 || port > 65535 || port === MAPS_PORT) {
    throw new Error('请将 SAIG_DESKTOP_PORT 设为 1024 到 65535 的整数，保留地图专用端口 8311。');
  }
  return Array.from({length: 10}, (_, i) => port + i)
    .filter(n => n !== MAPS_PORT && n <= 65535);
}

// Also recognise v1.2, which has no separate health endpoint. Only check the
// local HTML. Do not follow redirects, log its keys or read any business data.
function isDashboard(port, timeout = 1250) {
  return new Promise(resolve => {
    let finished = false;
    const req = http.get({host: HOST, port, path: '/', agent: false}, res => {
      if (res.statusCode !== 200 || !/^text\/html(?:;|$)/i.test(res.headers['content-type'] || '')) {
        return finish(false);
      }
      let html = '';
      res.setEncoding('utf8');
      res.on('data', chunk => {
        html += chunk;
        if (html.length > 2 * 1024 * 1024) finish(false);
      });
      res.on('error', () => finish(false));
      res.on('end', () => finish(res.complete && [
        '<title>平安街区 · 统一预警与人工复核</title>',
        'data-role="desk"', 'const PhotoDesk=', 'const Atlas='
      ].every(marker => html.includes(marker))));
    });
    const timer = setTimeout(() => finish(false), timeout);
    function finish(value) {
      if (finished) return;
      finished = true;
      clearTimeout(timer);
      req.destroy();
      resolve(value);
    }
    req.on('error', () => finish(false));
    req.on('upgrade', (_res, socket) => { socket.destroy(); finish(false); });
  });
}

// If the previous launch moved to another port, prefer its live instance
// even when the default port has since been released.
async function acquire(create, {ports = desktopPorts(), hint = null} = {}) {
  if (hint) {
    try {
      const last = Number(fs.readFileSync(hint, 'utf8').trim());
      if (ports.includes(last) && last && await isDashboard(last)) return {port: last, reused: true};
    } catch { /* The first run has no saved port. */ }
  }
  const app = create();
  for (const candidate of ports) {
    let port;
    try {
      port = await app.listen(candidate);
    } catch (err) {
      if (!['EADDRINUSE','EACCES'].includes(err.code)) throw err;
      if (await isDashboard(candidate)) return {port: candidate, reused: true};
      continue;
    }
    if (hint && (port !== ports[0] || fs.existsSync(hint))) {
      try {
        fs.mkdirSync(path.dirname(hint), {recursive: true});
        fs.writeFileSync(hint, String(port), 'utf8');
      } catch {
        console.warn('启动目录不可写。请将完整文件夹移到可写位置后再保存复核记录。');
      }
    }
    return {app, port, reused: false};
  }
  throw new Error('本机候选端口均不可用。请在 CMD 中设置 SAIG_DESKTOP_PORT 为其他空闲端口后重试。');
}

function openWindows(url) {
  if (!/^http:\/\/127\.0\.0\.1:\d+\/$/.test(url)) return Promise.resolve(false);
  const root = process.env.SystemRoot || process.env.windir;
  if (!root || !path.isAbsolute(root)) return Promise.resolve(false);
  const system = path.join(root, 'System32');
  const execute = (name, args) => new Promise(resolve => {
    const child = spawn(path.join(system, name), args, {windowsHide: true, stdio: 'ignore'});
    child.once('error', () => resolve(false));
    child.once('exit', code => resolve(code === 0));
  });
  return execute('cmd.exe', ['/d', '/c', 'start', '', url])
    .then(ok => ok || execute('rundll32.exe', ['url.dll,FileProtocolHandler', url]));
}

async function run(create, {
  ports = desktopPorts(process.env.SAIG_DESKTOP_PORT),
  hint = HINT,
  log = console,
  open = process.platform === 'win32' && process.argv.includes('--open') ? openWindows : null
} = {}) {
  const result = await acquire(create, {ports, hint});
  const {app, port, reused} = result;
  const url = address(port);
  log.log('平安街区 · Google 地图联动版');
  if (reused) {
    log.log('看板已在运行，继续使用原窗口的工作区和记录。');
  } else {
    if (ports[0] && port !== ports[0]) log.log('首选端口 ' + ports[0] + ' 不可用，已切换至 ' + port + '。');
    log.log('请保留本窗口。按 Ctrl+C 可结束服务。');
    const stop = () => app.close();
    for (const sig of ['SIGINT', 'SIGTERM']) process.once(sig, stop);
    app.local.once('close', () => {
      for (const sig of ['SIGINT', 'SIGTERM']) process.removeListener(sig, stop);
    });
  }
  log.log('本机看板地址  ' + url);
  if (open) {
    let opened = false;
    try { opened = await open(url); } catch { /* Leave the server available. */ }
    if (!opened) {
      log.error('浏览器未能自动打开。请复制上方地址到 Chrome 或 Edge。');
      if (reused) process.exitCode = 2;
    }
  }
  return result;
}

module.exports = {acquire, desktopPorts, isDashboard, openWindows, run};
