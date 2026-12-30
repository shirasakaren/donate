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
  byId('home-heading').hidden = route.kind !== 'home';
  byId('intro').hidden = fixed;
  byId('copy-link').hidden = !fixed;
  byId('fixed-back').hidden = !fixed;
  byId('invalid').hidden = !invalid;
  byId('other-payments').hidden = route.kind !== 'home' || !byId('method-list').childElementCount;
  if (invalid) {
    document.title = 'Invalid amount · Donate';
    return;
  }
  document.title = fixed ? formatIdr(route.amount) + ' · Donate' : 'Support Ren';
  byId('payment-title').textContent = fixed ? formatIdr(route.amount) : 'Any amount';
  byId('payment-instruction').textContent = fixed ? 'Scan and check the amount before paying.' : 'Scan and enter an amount in your payment app.';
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
  try { await copy(location.origin + location.pathname); setStatus('Link copied.'); }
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
    setStatus('Download started.');
  }, 'image/png');
});
function renderMethods() {
  const list = byId('method-list');
  for (const method of paymentMethods) {
    if (!method || typeof method.label !== 'string' || !method.label.trim()) continue;
    const item = document.createElement('article'); item.className = 'method';
    const main = document.createElement('div'); main.className = 'method-main';
    const heading = document.createElement('div'); heading.className = 'method-heading';
    if (typeof method.logo === 'string' && /^assets\/logos\/[a-z]+\.svg$/.test(method.logo)) {
      const logo = document.createElement('img');
      logo.src = new URL(method.logo, base).href; logo.alt = ''; logo.className = 'coin-logo'; logo.width = 24; logo.height = 24;
      heading.append(logo);
    }
    const title = document.createElement('strong'); title.textContent = method.label; heading.append(title);
    main.append(heading); item.append(main);
    const actions = document.createElement('div'); actions.className = 'method-actions';
    if (typeof method.address === 'string' && method.address.trim() && typeof method.network === 'string' && method.network.trim() && !/[<>]/.test(method.address)) {
      const detail = document.createElement('small'); detail.textContent = method.network; heading.append(detail);
      const code = document.createElement('code'); code.textContent = method.address; main.append(code);
      const button = document.createElement('button'); button.className = 'secondary'; button.type = 'button'; button.textContent = 'Copy';
      button.setAttribute('aria-label', 'Copy ' + method.label + ' address');
      const note = document.createElement('p'); note.className = 'method-status'; note.setAttribute('role','status'); note.hidden = true;
      const message = text => { note.textContent = text; note.hidden = false; };
      button.addEventListener('click', async () => {
        try { await copy(method.address); message('Address copied.'); }
        catch { message('Select and copy the address manually.'); }
      });
      const showQr = document.createElement('button'); showQr.className = 'secondary'; showQr.type = 'button'; showQr.textContent = 'QR'; showQr.setAttribute('aria-expanded','false');
      showQr.setAttribute('aria-label', 'Show ' + method.label + ' QR code');
      const addressQr = document.createElement('canvas'); addressQr.className = 'wallet-qr'; addressQr.hidden = true; addressQr.setAttribute('role','img');
      showQr.addEventListener('click', () => {
        if (!addressQr.hidden) {
          addressQr.hidden = true; showQr.textContent = 'QR'; showQr.setAttribute('aria-expanded','false');
          showQr.setAttribute('aria-label', 'Show ' + method.label + ' QR code');
          return;
        }
        try {
          renderQr(method.address, method.label + ' wallet address on ' + method.network, addressQr);
          addressQr.hidden = false; showQr.textContent = 'Hide QR'; showQr.setAttribute('aria-expanded','true');
          showQr.setAttribute('aria-label', 'Hide ' + method.label + ' QR code');
        } catch { message('QR unavailable. Copy the address instead.'); }
      });
      actions.append(button, showQr); item.append(actions, note, addressQr);
    } else if (typeof method.url === 'string') {
      try {
        const url = new URL(method.url);
        if (url.protocol !== 'https:') continue;
        const link = document.createElement('a'); link.href = url.href; link.textContent = 'Open ↗'; link.className = 'secondary'; link.rel = 'noopener noreferrer';
        actions.append(link); item.append(actions);
      } catch { continue; }
    } else continue;
    list.append(item);
  }
}
renderMethods();
render();
