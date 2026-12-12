import fs from 'node:fs';
import path from 'node:path';

const CDP = 'http://127.0.0.1:9222';
const specPath = process.argv[2];
if (!specPath) { console.error('usage: node shoot.mjs spec.json'); process.exit(1); }
const spec = JSON.parse(fs.readFileSync(specPath, 'utf8'));
const outDir = spec.outDir || path.resolve('qa');
fs.mkdirSync(outDir, { recursive: true });

async function json(url, opts) {
  const res = await fetch(url, opts);
  if (!res.ok) throw new Error(`HTTP ${res.status} ${url}`);
  return res.json();
}

const version = await json(CDP + '/json/version');
console.log('Browser:', version.Browser);
const targets = await json(CDP + '/json/list');
let target = targets.find(t => t.type === 'page');
if (!target) {
  target = await json(CDP + '/json/new?about:blank', { method: 'PUT' });
}
const ws = new WebSocket(target.webSocketDebuggerUrl);
await new Promise((resolve, reject) => { ws.onopen = resolve; ws.onerror = reject; });

let seq = 0;
const pending = new Map();
const events = [];
ws.onmessage = (m) => {
  const msg = JSON.parse(m.data);
  if (msg.id && pending.has(msg.id)) {
    const { resolve, reject } = pending.get(msg.id);
    pending.delete(msg.id);
    if (msg.error) reject(new Error(msg.error.message));
    else resolve(msg.result);
  } else if (msg.method) {
    events.push(msg);
  }
};
function send(method, params = {}) {
  const id = ++seq;
  ws.send(JSON.stringify({ id, method, params }));
  return new Promise((resolve, reject) => pending.set(id, { resolve, reject }));
}
const sleep = ms => new Promise(r => setTimeout(r, ms));

await send('Page.enable');
await send('Runtime.enable');
await send('Log.enable');

async function waitLoad(timeout = 15000) {
  const start = Date.now();
  while (Date.now() - start < timeout) {
    const state = await send('Runtime.evaluate', { expression: 'document.readyState', returnByValue: true });
    if (state.result && state.result.value === 'complete') return;
    await sleep(120);
  }
}

for (const shot of spec.shots) {
  const width = shot.width || spec.width || 1440;
  const height = shot.height || spec.height || 1000;
  await send('Emulation.setDeviceMetricsOverride', {
    width, height, deviceScaleFactor: shot.scale || 1, mobile: !!shot.mobile,
    screenWidth: width, screenHeight: height
  });
  const url = spec.url + (shot.hash || '');
  await send('Page.navigate', { url });
  await sleep(300);
  await waitLoad();
  await send('Runtime.evaluate', { expression: 'document.fonts.ready.then(()=>true)', awaitPromise: true, returnByValue: true });
  await sleep(shot.wait != null ? shot.wait : 900);
  if (shot.script) {
    const r = await send('Runtime.evaluate', { expression: shot.script, awaitPromise: true, returnByValue: true });
    if (r.exceptionDetails) console.error('SCRIPT ERROR:', r.exceptionDetails.text, r.exceptionDetails.exception?.description);
    await sleep(shot.after || 600);
  }
  const evalTheme = await send('Runtime.evaluate', {
    expression: 'document.documentElement.getAttribute("data-theme")+"|"+location.hash+"|"+(document.getElementById("pageTitle")||{}).textContent+"|"+(document.getElementById("view")||{}).childElementCount',
    returnByValue: true
  });
  console.log(shot.name, '→', evalTheme.result?.value);
  const result = await send('Page.captureScreenshot', { format: 'png', fromSurface: true, captureBeyondViewport: false });
  const file = path.join(outDir, shot.name + '.png');
  fs.writeFileSync(file, Buffer.from(result.data, 'base64'));
  console.log('saved', file, fs.statSync(file).size);
}

const errors = events.filter(e => e.method === 'Runtime.exceptionThrown' || e.method === 'Log.entryAdded');
if (errors.length) {
  console.log('--- browser errors ---');
  for (const e of errors.slice(0, 30)) {
    if (e.method === 'Runtime.exceptionThrown') {
      console.log('EXCEPTION:', e.params.exceptionDetails.text, e.params.exceptionDetails.exception?.description || '');
    } else {
      console.log('LOG:', e.params.entry.level, e.params.entry.text);
    }
  }
} else {
  console.log('No browser errors.');
}
const consoleMsgs = events.filter(e => e.method === 'Runtime.consoleAPICalled' && e.params.type !== 'log');
if (consoleMsgs.length) {
  console.log('--- console ---');
  for (const e of consoleMsgs.slice(0, 20)) console.log(e.params.type, e.params.args.map(a => a.value || a.description).join(' '));
}
ws.close();
