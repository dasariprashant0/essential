// Hybrid logical clock. Format: `<physical ms, 13 digits>-<counter, 4 hex>-<node, 8 hex>`.
// Plain string comparison orders them (docs/architecture/data-model.md#hybrid-logical-clock).

export type Hlc = { ms: number; counter: number; node: string };

const MAX_COUNTER = 0xffff;
const PATTERN = /^(\d{13})-([0-9a-f]{4})-([0-9a-f]{8})$/;

export function format(h: Hlc): string {
  return `${String(h.ms).padStart(13, '0')}-${h.counter.toString(16).padStart(4, '0')}-${h.node}`;
}

export function parse(value: string): Hlc {
  const m = PATTERN.exec(value);
  if (!m) throw new Error(`Not an HLC: ${value}`);
  return { ms: Number(m[1]), counter: parseInt(m[2]!, 16), node: m[3]! };
}

export function newNodeId(random: (length: number) => Uint8Array): string {
  return Array.from(random(4), (b) => b.toString(16).padStart(2, '0')).join('');
}

/** The clock before any event on this node. */
export const zero = (node: string): string => format({ ms: 0, counter: 0, node });

function bump(ms: number, counter: number, node: string): string {
  if (counter > MAX_COUNTER) throw new Error('HLC counter overflow');
  return format({ ms, counter, node });
}

/** Timestamp for a local write. */
export function tick(last: string, now: number): string {
  const l = parse(last);
  return now > l.ms ? bump(now, 0, l.node) : bump(l.ms, l.counter + 1, l.node);
}

/** Merge a timestamp received from another device. Returns the new local clock. */
export function receive(local: string, remote: string, now: number): string {
  const l = parse(local);
  const r = parse(remote);
  const ms = Math.max(l.ms, r.ms, now);
  if (ms === l.ms && ms === r.ms) return bump(ms, Math.max(l.counter, r.counter) + 1, l.node);
  if (ms === l.ms) return bump(ms, l.counter + 1, l.node);
  if (ms === r.ms) return bump(ms, r.counter + 1, l.node);
  return bump(ms, 0, l.node);
}

/** Stateful clock for one device: every call returns a strictly greater timestamp. */
export function createClock(last: string, now: () => number = Date.now) {
  let current = last;
  return {
    tick: () => (current = tick(current, now())),
    receive: (remote: string) => (current = receive(current, remote, now())),
    current: () => current,
  };
}

export type Clock = ReturnType<typeof createClock>;
