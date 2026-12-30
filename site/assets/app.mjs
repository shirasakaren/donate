import { MERCHANT, STATIC_QRIS, generateQris, parseAmount, parseRoute, formatIdr } from './qris.mjs';
import { paymentMethods } from './payments.mjs';

const byId = id => document.getElementById(id);
const base = new URL(document.baseURI);
let route;
let qrReady = false;
let messageTimer;
const canvas = byId('qr');
const status = byId('status');

function setStatus(message) {
  clearTimeout(messageTimer);
  status.hidden = !message;
  status.textContent = message;
  if (message) messageTimer = setTimeout(() => { status.hidden = true; }, 5500);
}
function renderQr(payload, label, target = canvas) {
  // ISO QR encoding, 4-module quiet zone, black on white.
  const qr = window.qrcode(0, 'M');
  qr.addData(payload, 'Byte');
  qr.make();
  const count = qr.getModuleCount();
  const scale = 12;
  const quiet = 4;
  const size = (count + 2 * quiet) * scale;
  target.width = size;
  target.height = size;
  const context = target.getContext('2d');
  context.fillStyle = '#ffffff';
  context.fillRect(0, 0, size, size);
  context.fillStyle = '#000000';
  for (let y = 0; y < count; y++) for (let x = 0; x < count; x++) {
    if (qr.isDark(y, x)) context.fillRect((x + quiet) * scale, (y + quiet) * scale, scale, scale);
  }
  target.setAttribute('aria-label', label);
}
function render() {
  route = parseRoute(location.pathname, base.pathname);
  const fixed = route.kind === 'fixed';
  const invalid = route.kind === 'invalid';
  qrReady = false;
  byId('save-qr').disabled = true;
  canvas.hidden = true;
  byId('static-qr').hidden = true;
  byId('status').hidden = true;
  document.body.classList.toggle('fixed', fixed);
  byId('payment-layout').hidden = invalid;
  byId('intro').hidden = fixed;
  byId('fixed-back').hidden = !fixed;
  byId('invalid').hidden = !invalid;
  byId('other-payments').hidden = route.kind !== 'home' || !byId('method-list').childElementCount;
  if (invalid) {
    document.title = 'invalid amount · support ren ♡';
    return;
  }
  document.title = fixed ? formatIdr(route.amount) + ' · support ren ♡' : 'support ren ♡';
  byId('amount-caption').textContent = fixed ? 'Payment amount' : 'Your choice';
  byId('payment-title').textContent = fixed ? formatIdr(route.amount) : 'Any amount';
  byId('payment-instruction').textContent = fixed ? 'The amount is already set in this QR.' : 'Enter the amount in your payment app.';
  byId('payment-title').setAttribute('aria-level', fixed ? '1' : '2');
  try {
    renderQr(fixed ? generateQris(route.amount) : STATIC_QRIS, 'QRIS for ' + MERCHANT.name + ', ' + (fixed ? formatIdr(route.amount) : 'any amount'));
    canvas.hidden = false;
    qrReady = true;
    byId('save-qr').disabled = false;
  } catch (e) {
    // Never swap in an open-amount QR when a fixed amount was requested.
    if (!fixed) byId('static-qr').hidden = false;
    setStatus('The QR could not be generated. Please reload the page.');
    console.error(e);
  }
}
function navigate(path) {
  const target = new URL(path, base);
  if (target.origin !== location.origin) return;
  history.pushState(null, '', target.pathname);
  render();
  window.scrollTo({top:0, behavior:'instant'});
  byId('content').focus({preventScroll:true});
}
byId('amount-form').addEventListener('submit', e => {
  e.preventDefault();
  const input = byId('amount-input');
  const raw = input.value.trim();
  // Accept unformatted digits and well-formed Indonesian thousands separators.
  const digits = /^\d{1,3}(?:\.\d{3})+$/.test(raw) ? raw.replace(/\./g, '') : raw;
  const amount = /^\d+$/.test(digits) ? parseAmount(digits) : null;
  const error = byId('amount-error');
  error.hidden = amount !== null;
  input.setAttribute('aria-invalid', String(amount === null));
  if (amount === null) {
    error.textContent = 'Enter Rp1 to Rp10.000.000 in whole rupiah.';
    input.focus();
    return;
  }
  navigate(String(amount));
});
byId('amount-input').addEventListener('input', () => {
  byId('amount-error').hidden = true;
  byId('amount-input').removeAttribute('aria-invalid');
});
document.querySelectorAll('a[data-amount], .brand, #fixed-back a, #invalid a').forEach(link => {
  link.addEventListener('click', e => {
    if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    navigate(link.getAttribute('href'));
  });
});
window.addEventListener('popstate', render);

async function copy(text) {
  if (navigator.clipboard && window.isSecureContext) {
    await navigator.clipboard.writeText(text);
    return;
  }
  const area = document.createElement('textarea');
  area.value = text;
  area.style.position = 'fixed'; area.style.opacity = '0';
  document.body.append(area); area.select();
  try { if (!document.execCommand('copy')) throw new Error('Copy unavailable'); }
  finally { area.remove(); }
}
byId('copy-link').addEventListener('click', async () => {
  try { await copy(location.origin + location.pathname); setStatus('Link copied ♡'); }
  catch { setStatus('Copy the link from your address bar.'); }
});
byId('save-qr').addEventListener('click', () => {
  if (!qrReady) return;
  const name = route.kind === 'fixed' ? route.amount : 'any-amount';
  canvas.toBlob(blob => {
    if (!blob) { setStatus('Save failed. Try taking a screenshot of the QR.'); return; }
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = 'ren-qris-' + name + '.png'; document.body.append(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
    setStatus('QR prepared for download ♡');
  }, 'image/png');
});
function renderMethods() {
  const list = byId('method-list');
  for (const method of paymentMethods) {
    if (!method || typeof method.label !== 'string' || !method.label.trim()) continue;
    const item = document.createElement('article'); item.className = 'method';
    const title = document.createElement('strong'); title.textContent = method.label; item.append(title);
    if (typeof method.address === 'string' && method.address.trim() && typeof method.network === 'string' && method.network.trim() && !/[<>]/.test(method.address)) {
      const detail = document.createElement('small'); detail.textContent = method.network; item.append(detail);
      const code = document.createElement('code'); code.textContent = method.address; item.append(code);
      const button = document.createElement('button'); button.className = 'outline'; button.type = 'button'; button.textContent = 'Copy address';
      const note = document.createElement('small'); note.setAttribute('role','status'); note.textContent = 'Use the exact network shown.';
      button.addEventListener('click', async () => {
        try { await copy(method.address); note.textContent = 'Address copied ♡'; }
        catch { note.textContent = 'Select and copy the address manually.'; }
      });
      const showQr = document.createElement('button'); showQr.className = 'outline'; showQr.type = 'button'; showQr.textContent = 'Show QR'; showQr.setAttribute('aria-expanded','false');
      const addressQr = document.createElement('canvas'); addressQr.className = 'wallet-qr'; addressQr.hidden = true; addressQr.setAttribute('role','img');
      showQr.addEventListener('click', () => {
        if (!addressQr.hidden) {
          addressQr.hidden = true; showQr.textContent = 'Show QR'; showQr.setAttribute('aria-expanded','false');
          return;
        }
        try {
          renderQr(method.address, method.label + ' wallet address on ' + method.network, addressQr);
          addressQr.hidden = false; showQr.textContent = 'Hide QR'; showQr.setAttribute('aria-expanded','true');
        } catch { note.textContent = 'QR unavailable. Copy the address instead.'; }
      });
      item.append(button, showQr, note, addressQr);
    } else if (typeof method.url === 'string') {
      try {
        const url = new URL(method.url);
        if (url.protocol !== 'https:') continue;
        const link = document.createElement('a'); link.href = url.href; link.textContent = 'Open ↗'; link.rel = 'noopener noreferrer'; item.append(link);
      } catch { continue; }
    } else continue;
    list.append(item);
  }
}
renderMethods();
render();
