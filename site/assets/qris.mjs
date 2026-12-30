/** Merchant template verified against eight fixed-amount DANA Bisnis scans. */
export const MERCHANT = Object.freeze({
  name: 'Shirasaka Ren, Service',
  nmid: 'ID1026668443538',
  maxAmount: 10_000_000,
});
export const STATIC_QRIS = '00020101021126570011ID.DANA.WWW011893600915303816012302090381601230303UMI51440014ID.CO.QRIS.WWW0215ID10266684435380303UMI5204899953033605802ID5922Shirasaka Ren, Service6010Pekalongan61055112263049C40';

const PREFIX = '00020101021226570011ID.DANA.WWW011893600915003816012302090381601230303UMI51440014ID.CO.QRIS.WWW0215ID10266684435380303UMI520489995303360';
const SUFFIX = '5802ID5922Shirasaka Ren, Service6010Pekalongan610551122621960150011ID.DANA.WWW6304';

export function crc16(text) {
  let crc = 0xffff;
  for (const byte of new TextEncoder().encode(text)) {
    crc ^= byte << 8;
    for (let i = 0; i < 8; i++) crc = ((crc << 1) ^ ((crc & 0x8000) ? 0x1021 : 0)) & 0xffff;
  }
  return crc.toString(16).toUpperCase().padStart(4, '0');
}

export function validAmount(value) {
  return Number.isSafeInteger(value) && value >= 1 && value <= MERCHANT.maxAmount;
}

export function generateQris(amount) {
  if (!validAmount(amount)) throw new RangeError('Amount must be 1–10,000,000 IDR.');
  const digits = String(amount);
  const body = PREFIX + '54' + String(digits.length).padStart(2, '0') + digits + SUFFIX;
  return body + crc16(body);
}

/** Whole rupiah only. Accept 10000, 10k, 1m, or decimal shorthand 1.5k. */
export function parseAmount(value) {
  if (typeof value !== 'string' || value.length > 24) return null;
  let amount;
  if (/^\d+$/.test(value)) amount = Number(value);
  else {
    const match = /^(\d+)(?:\.(\d{1,6}))?([km])$/i.exec(value);
    if (!match) return null;
    const factor = match[3].toLowerCase() === 'k' ? 1_000n : 1_000_000n;
    const decimal = match[2] || '';
    const denominator = 10n ** BigInt(decimal.length);
    const numerator = (BigInt(match[1]) * denominator + BigInt(decimal || '0')) * factor;
    if (numerator % denominator !== 0n) return null;
    amount = Number(numerator / denominator);
  }
  return validAmount(amount) ? amount : null;
}

export function parseRoute(pathname, basePath = '/') {
  if (!pathname.startsWith(basePath)) return { kind: 'invalid' };
  const relative = pathname.slice(basePath.length).replace(/\/$/, '');
  if (!relative || relative === 'index.html') return { kind: 'home' };
  const amount = parseAmount(relative);
  return amount === null ? { kind: 'invalid' } : { kind: 'fixed', amount };
}

export function formatIdr(amount) {
  return 'Rp' + new Intl.NumberFormat('id-ID', { maximumFractionDigits: 0 }).format(amount);
}
