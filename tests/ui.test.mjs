import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile, access } from 'node:fs/promises';
import { paymentMethods } from '../site/assets/payments.mjs';
const root = new URL('../site/', import.meta.url);
test('Payment logo files are local and every coin has a logo', async () => {
  const png = await readFile(new URL('assets/logos/qris.png', root));
  assert.equal(png.subarray(0,8).toString('hex'), '89504e470d0a1a0a');
  for (const method of paymentMethods) {
    assert.match(method.logo, /^assets\/logos\/[a-z]+\.svg$/);
    await access(new URL(method.logo, root));
  }
});
test('Minimal payment template retains required payment controls', async () => {
  const html = await readFile(new URL('index.html', root), 'utf8');
  assert.doesNotMatch(html, /DANA\s+Bisnis/i);
  assert.match(html, /src="assets\/logos\/qris\.png"/);
  for (const id of ['qr','save-qr','copy-link','amount-form','amount-input','method-list','payment-title','payment-instruction','fixed-back','invalid']) assert.match(html, new RegExp('id="'+id+'"'));
});
