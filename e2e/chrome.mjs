// The bare minimum needed to drive a real Chrome from node with no dependencies: a static file server,
// a Chrome launcher, and a client for the DevTools protocol over node's built-in WebSocket.
import { spawn } from 'node:child_process';
import { createServer } from 'node:http';
import { existsSync, mkdtempSync, readFileSync, rmSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { extname, join, normalize, resolve, sep } from 'node:path';

export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const TYPES = {
  '.html': 'text/html',
  '.js': 'text/javascript',
  '.mjs': 'text/javascript',
  '.ogg': 'audio/ogg',
  '.mp3': 'audio/mpeg',
  '.css': 'text/css',
  '.json': 'application/json',
};

// Serve `root` on a free local port, never cached (the same as serve.py does for development).
export function serve(root) {
  const base = resolve(root);
  const server = createServer((req, res) => {
    const path = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    let file = normalize(join(base, path));
    if (file !== base && !file.startsWith(base + sep)) {
      res.writeHead(403).end();
      return;
    }
    if (existsSync(file) && statSync(file).isDirectory()) file = join(file, 'index.html');
    if (!existsSync(file)) {
      res.writeHead(404).end();
      return;
    }
    res.writeHead(200, {
      'Content-Type': TYPES[extname(file)] || 'application/octet-stream',
      'Cache-Control': 'no-store',
    });
    res.end(readFileSync(file));
  });
  return new Promise((done) =>
    server.listen(0, '127.0.0.1', () =>
      done({ url: `http://127.0.0.1:${server.address().port}/`, close: () => server.close() }),
    ),
  );
}

export function findChrome() {
  const named = process.env.CHROME_PATH;
  if (named) return existsSync(named) ? named : null;
  const places = [
    '/usr/bin/google-chrome',
    '/usr/bin/google-chrome-stable',
    '/usr/bin/chromium',
    '/usr/bin/chromium-browser',
    '/snap/bin/chromium',
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    '/Applications/Chromium.app/Contents/MacOS/Chromium',
  ];
  return places.find((p) => existsSync(p)) || null;
}

// Launch headless Chrome and attach to its first tab.
export async function launch(chromePath) {
  const profile = mkdtempSync(join(tmpdir(), 'nwtm-e2e-'));
  const args = [
    '--headless=new',
    '--remote-debugging-port=0',
    `--user-data-dir=${profile}`,
    '--no-first-run',
    '--no-default-browser-check',
    '--window-size=1000,700',
    'about:blank',
  ];
  if (process.env.CI) args.unshift('--no-sandbox'); // hosted runners do not allow Chrome's own sandbox
  const chrome = spawn(chromePath, args, { stdio: ['ignore', 'ignore', 'pipe'] });

  // Chrome prints the address it is listening on to stderr.
  const browserWs = await new Promise((done, fail) => {
    let err = '';
    const timer = setTimeout(() => fail(new Error(`Chrome did not start:\n${err}`)), 30000);
    chrome.stderr.on('data', (d) => {
      err += d;
      const m = /DevTools listening on (ws:\/\/\S+)/.exec(err);
      if (m) {
        clearTimeout(timer);
        done(m[1]);
      }
    });
    chrome.on('exit', (code) => {
      clearTimeout(timer);
      fail(new Error(`Chrome exited (${code}):\n${err}`));
    });
  });
  const port = new URL(browserWs).port;
  let target;
  for (let i = 0; i < 50 && !target; i++) {
    target = (await (await fetch(`http://127.0.0.1:${port}/json`)).json()).find((t) => t.type === 'page');
    if (!target) await sleep(100);
  }

  const ws = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((done, fail) => {
    ws.addEventListener('open', done);
    ws.addEventListener('error', fail);
  });
  let id = 0;
  const waiting = new Map(),
    errors = [];
  ws.addEventListener('message', (m) => {
    const d = JSON.parse(m.data);
    if (d.id && waiting.has(d.id)) {
      waiting.get(d.id)(d);
      waiting.delete(d.id);
    }
    if (d.method === 'Runtime.exceptionThrown')
      errors.push(d.params.exceptionDetails.exception?.description || d.params.exceptionDetails.text);
    if (d.method === 'Runtime.consoleAPICalled' && d.params.type === 'error')
      errors.push(`console.error: ${d.params.args.map((a) => a.value ?? a.description).join(' ')}`);
  });
  const send = (method, params = {}) =>
    new Promise((done, fail) => {
      waiting.set(++id, (d) => (d.error ? fail(new Error(`${method}: ${d.error.message}`)) : done(d.result)));
      ws.send(JSON.stringify({ id, method, params }));
    });

  // Run an expression in the page and return its value (promises are awaited).
  const evaluate = async (expression) => {
    const r = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
    if (r.exceptionDetails)
      throw new Error(
        `in page: ${r.exceptionDetails.exception?.description || r.exceptionDetails.text}\n` +
          `  while running: ${expression}`,
      );
    return r.result.value;
  };
  // Poll until the expression is truthy; returns its value.
  const waitFor = async (expression, what = expression, ms = 15000) => {
    const end = Date.now() + ms;
    for (;;) {
      const v = await evaluate(expression);
      if (v) return v;
      if (Date.now() > end) throw new Error(`timed out waiting for: ${what}`);
      await sleep(50);
    }
  };
  const VK = { Enter: 13, Escape: 27, ArrowUp: 38, ArrowRight: 39 };
  const keyDown = (code) =>
    send('Input.dispatchKeyEvent', {
      type: 'keyDown',
      code,
      key: code.replace(/^Key/, '').toLowerCase(),
      windowsVirtualKeyCode: VK[code] ?? code.charCodeAt(code.length - 1),
    });
  const keyUp = (code) =>
    send('Input.dispatchKeyEvent', {
      type: 'keyUp',
      code,
      key: code.replace(/^Key/, '').toLowerCase(),
      windowsVirtualKeyCode: VK[code] ?? code.charCodeAt(code.length - 1),
    });
  const key = async (code) => {
    await keyDown(code);
    await sleep(60);
    await keyUp(code);
    await sleep(60);
  };

  await send('Page.enable');
  await send('Runtime.enable');
  await send('Page.bringToFront');
  await send('Emulation.setFocusEmulationEnabled', { enabled: true }); // fullscreen needs a focused page
  const close = async () => {
    ws.close();
    chrome.removeAllListeners('exit');
    chrome.kill();
    await new Promise((r) => chrome.on('close', r));
    rmSync(profile, { recursive: true, force: true, maxRetries: 5 });
  };
  return { send, evaluate, waitFor, key, keyDown, keyUp, errors, close };
}
