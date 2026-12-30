import { cp, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { STATIC_QRIS } from '../site/assets/qris.mjs';
const require = createRequire(import.meta.url);
const qrEncoder = require('../site/assets/vendor/qrcode.js');
const out = new URL('../dist/', import.meta.url);
await rm(out, { recursive:true, force:true });
await mkdir(out, { recursive:true });
await cp(new URL('../site/', import.meta.url), out, { recursive: true });
const html = await readFile(new URL('index.html', out), 'utf8');
await writeFile(new URL('404.html', out), html);
await writeFile(new URL('.nojekyll', out), '');
await writeFile(new URL('CNAME', out), 'donate.ren\n');
const qr = qrEncoder(0, 'M');
qr.addData(STATIC_QRIS, 'Byte'); qr.make();
const gif = qr.createDataURL(8, 32);
await writeFile(new URL('assets/any-amount.gif', out), Buffer.from(gif.split(',')[1], 'base64'));
// Real static routes for common amounts. Everything else uses the Pages 404 fallback.
const amounts = [1, 1000, 1234, 2000, 5000, 6767, 10000, 15000, 20000, 25000, 50000, 75000, 100000, 200000, 250000, 500000, 1000000, 2000000, 5000000, 10000000];
const routes = new Set();
for (const amount of amounts) {
  routes.add(String(amount));
  if (amount % 1000 === 0) routes.add(String(amount / 1000) + 'k');
  if (amount % 1000000 === 0) routes.add(String(amount / 1000000) + 'm');
}
for (const route of routes) {
  await mkdir(new URL(route + '/', out), {recursive:true});
  await writeFile(new URL(route + '/index.html', out), html);
}
console.log('Built dist/ with ' + routes.size + ' common payment URLs and arbitrary-amount fallback.');
