import fs from 'node:fs';
import path from 'node:path';

const outDir = path.resolve('assets/fonts');
fs.mkdirSync(outDir, { recursive: true });

async function getJson(url) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`HTTP ${res.status} ${url}`);
  return res.json();
}

async function listFiles(pkg, version) {
  const data = await getJson(`https://data.jsdelivr.com/v1/package/npm/${pkg}@${version}/flat`);
  return data.files.map(f => f.name);
}

async function download(url, name) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`HTTP ${res.status} ${url}`);
  const buf = Buffer.from(await res.arrayBuffer());
  fs.writeFileSync(path.join(outDir, name), buf);
  console.log(`downloaded ${name} (${(buf.length / 1024).toFixed(1)} KB)`);
}

const arFiles = await listFiles('@fontsource/ibm-plex-sans-arabic', '5.2.6');
const wantedAr = [];
for (const w of [300, 400, 500, 600, 700]) {
  for (const subset of ['arabic', 'latin']) {
    const suffix = `/files/ibm-plex-sans-arabic-${subset}-${w}-normal.woff2`;
    if (arFiles.includes(suffix)) wantedAr.push(suffix);
    else console.log('MISSING', suffix);
  }
}
for (const f of wantedAr) {
  await download(`https://cdn.jsdelivr.net/npm/@fontsource/ibm-plex-sans-arabic@5.2.6${f}`, path.basename(f));
}

const frFiles = await listFiles('@fontsource-variable/fraunces', '5.2.6');
console.log('FRAUNCES MATCHES:');
console.log(frFiles.filter(f => f.endsWith('.woff2') && f.includes('latin') && !f.includes('ext')).join('\n'));
const wantedFr = frFiles.filter(f => /fraunces-latin-(wght|full)-normal\.woff2$/.test(f));
for (const f of wantedFr) {
  await download(`https://cdn.jsdelivr.net/npm/@fontsource-variable/fraunces@5.2.6${f}`, path.basename(f));
}

console.log('DONE');
