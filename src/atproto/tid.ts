const B32 = '234567abcdefghijklmnopqrstuvwxyz';

let lastMicros = 0;
let clockId = Math.floor(Math.random() * 1024);

/**
 * TID rkey: 64 bits — 1 leading zero bit, 53-bit microsecond timestamp, 10-bit clock id,
 * encoded base32-sortable. Lexical rkey order equals creation order, which is why the
 * library can sort on rkey alone.
 */
export function tid(): string {
  let micros = Date.now() * 1000;
  if (micros <= lastMicros) micros = lastMicros + 1;
  lastMicros = micros;

  const n = (BigInt(micros) << 10n) | BigInt(clockId);
  let s = '';
  for (let i = 13; i > 0; i--) {
    const shift = BigInt((i - 1) * 5);
    s += B32[Number((n >> shift) & 31n)];
  }
  return s;
}

/** Call after a clock change or a detected collision. */
export function newClockId(): void {
  clockId = Math.floor(Math.random() * 1024);
}
