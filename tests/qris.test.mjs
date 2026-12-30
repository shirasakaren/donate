import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { generateQris, parseAmount, parseRoute, formatIdr, STATIC_QRIS, crc16 } from '../site/assets/qris.mjs';
const fixtures = JSON.parse(await readFile(new URL('fixtures.json', import.meta.url), 'utf8'));
test('Unmodified static QR is identical to issued QR', () => {
  assert.equal(STATIC_QRIS, fixtures.static);
  assert.equal(crc16(STATIC_QRIS.slice(0,-4)), STATIC_QRIS.slice(-4));
});
for (const [i, sample] of fixtures.fixed.entries()) {
  test('DANA-issued fixture '+ (i+1) + ': Rp'+sample.amount, () => {
    assert.equal(generateQris(sample.amount), sample.payload);
  });
}
test('New generated amounts have valid amount fields and checksums', () => {
  for (const amount of [2, 99, 12345, 499999, 9999999, 10000000]) {
    const qr = generateQris(amount); const fields = {};
    let offset = 0;
    while (offset < qr.length) {
      const tag = qr.slice(offset,offset+2), len=Number(qr.slice(offset+2,offset+4));
      fields[tag] = qr.slice(offset+4,offset+4+len); offset+=4+len;
    }
    assert.equal(offset,qr.length);
    assert.equal(fields['54'],String(amount));
    assert.equal(fields['63'],crc16(qr.slice(0,-4)));
    assert.equal(fields['01'],'12');
    assert.equal(fields['53'],'360');
  }
});
test('Amount parsing is strict and whole-rupiah', () => {
  for (const [raw, expected] of Object.entries({'10000':10000,'10k':10000,'10K':10000,'1m':1000000,'1.5k':1500,'1.234567m':1234567,'10m':10000000,'1':1})) assert.equal(parseAmount(raw),expected);
  for (const raw of ['','0','-5','1.1','1e3','1.0001k','10.1m','1%30','1/2','NaN','Infinity','<script>','1k/','1kk','10000001']) assert.equal(parseAmount(raw),null,raw);
});
test('Invalid amounts cannot be encoded', () => {
  for(const amount of [0,-1,0.5,NaN,Infinity,10000001,'10000']) assert.throws(()=>generateQris(amount));
});
test('Route handling supports custom domain and project path', () => {
  assert.deepEqual(parseRoute('/'),{kind:'home'});
  assert.deepEqual(parseRoute('/10k/'),{kind:'fixed',amount:10000});
  assert.deepEqual(parseRoute('/12345'),{kind:'fixed',amount:12345});
  assert.deepEqual(parseRoute('/donate/10000','/donate/'),{kind:'fixed',amount:10000});
  assert.deepEqual(parseRoute('/donate/','/donate/'),{kind:'home'});
  assert.deepEqual(parseRoute('/donate/invalid','/donate/'),{kind:'invalid'});
  assert.deepEqual(parseRoute('/10000/other'),{kind:'invalid'});
  assert.equal(formatIdr(10000),'Rp10.000');
});
