// UUIDv7 (RFC 9562): 48-bit Unix ms timestamp, version 7, 74 random bits. Ids sort by creation time.

export type RandomBytes = (length: number) => Uint8Array;

const defaultRandom: RandomBytes = (length) => {
  const c = (globalThis as { crypto?: { getRandomValues?: (a: Uint8Array) => Uint8Array } }).crypto;
  if (!c?.getRandomValues) {
    throw new Error('No crypto.getRandomValues; pass a random source (expo-crypto on device).');
  }
  return c.getRandomValues(new Uint8Array(length));
};

const hex = (bytes: Uint8Array) => Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');

export function newId(options: { now?: number; random?: RandomBytes } = {}): string {
  const now = options.now ?? Date.now();
  const bytes = (options.random ?? defaultRandom)(16);
  // 48-bit timestamp, big-endian. Division keeps it exact beyond 32 bits.
  let ts = now;
  for (let i = 5; i >= 0; i--) {
    bytes[i] = ts % 256;
    ts = Math.floor(ts / 256);
  }
  bytes[6] = (bytes[6]! & 0x0f) | 0x70;
  bytes[8] = (bytes[8]! & 0x3f) | 0x80;
  const h = hex(bytes);
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
}

const UUID_V7 = /^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

export const isId = (value: string): boolean => UUID_V7.test(value);

/** Creation time in Unix ms encoded in a UUIDv7. */
export const idTime = (id: string): number => parseInt(id.replace(/-/g, '').slice(0, 12), 16);
