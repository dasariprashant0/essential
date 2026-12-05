import { createFakeAlarms, type AlarmRequest } from '@munshi/core';
import { describe, expect, it, vi } from 'vitest';

import { OEM_GUIDES, oemGuide } from './oem';
import { createAlarmsPort, toNative } from './port';
import type { FireEvent, NativeAlarm, NativeAlarmsModule } from './types';

const req: AlarmRequest = {
  key: 'item1:2026-12-12:1',
  requestCode: 42,
  fireAt: '2026-12-11T03:30:00.000Z',
  level: 'ring',
  title: 'HDFC bill',
  body: '',
  itemId: 'item1',
};

/** An in-memory stand-in for the Kotlin module that behaves like its store. */
function fakeNative() {
  const booked = new Map<number, NativeAlarm>();
  let events: FireEvent[] = [];
  const listeners: ((e: FireEvent) => void)[] = [];
  const native: NativeAlarmsModule = {
    book: vi.fn(async (a: NativeAlarm) => {
      booked.set(a.requestCode, a);
      return 'alarmClock' as const;
    }),
    cancel: vi.fn(async (code: number) => {
      booked.delete(code);
    }),
    list: async () => [...booked.values()],
    consumeFireEvents: async () => {
      const out = events;
      events = [];
      return out;
    },
    ensureChannels: async () => {},
    testRing: vi.fn(async (seconds: number) => {
      const at = Date.parse('2026-12-02T04:30:00Z') + seconds * 1000;
      booked.set(2_000_000_000, {
        ...req,
        key: `test:${at}`,
        requestCode: 2_000_000_000,
        fireAtMs: at,
        fireAt: '',
      });
      return 'alarmClock' as const;
    }),
    stopRinging: async () => {},
    dismissItem: async () => {},
    setPrivate: async () => {},
    permissions: async () => ({
      notifications: true,
      exactAlarm: true,
      fullScreenIntent: true,
      batteryUnrestricted: false,
      dndAccess: false,
      ringChannelEnabled: true,
      notifyChannelEnabled: true,
      nagChannelEnabled: true,
    }),
    oemProfile: async () => ({
      manufacturer: 'xiaomi',
      brand: 'redmi',
      model: 'x',
      os: 'hyperos',
      osVersion: '2',
      sdk: 35,
    }),
    openSettings: async () => true,
    addListener: (_e, l) => {
      listeners.push(l);
      return { remove: () => listeners.splice(listeners.indexOf(l), 1) };
    },
  };
  const emit = (e: FireEvent) => {
    events.push(e);
    listeners.forEach((l) => l(e));
  };
  return { native, booked, emit };
}

describe('toNative', () => {
  it('adds the instant in ms and keeps fireAt exactly as given', () => {
    expect(toNative(req)).toEqual({ ...req, fireAtMs: Date.parse(req.fireAt) });
  });

  it('rejects bad input before it reaches Android', () => {
    expect(() => toNative({ ...req, fireAt: 'tomorrow' })).toThrow(/ISO/);
    expect(() => toNative({ ...req, requestCode: 1.5 })).toThrow(/integer/);
    expect(() => toNative({ ...req, level: 'quiet' as never })).toThrow(/level/);
  });
});

describe('createAlarmsPort', () => {
  it('round-trips book and list so the planner sees exactly what it booked', async () => {
    const { native } = fakeNative();
    const port = createAlarmsPort(native);
    await port.book(req);
    expect(await port.list()).toEqual([req]);
    await port.cancel(42);
    expect(await port.list()).toEqual([]);
  });

  it('matches the fake planner port on the same calls', async () => {
    const { native } = fakeNative();
    const port = createAlarmsPort(native);
    const fake = createFakeAlarms();
    for (const p of [port, fake]) {
      await p.book(req);
      await p.book({ ...req, key: 'item1:2026-12-12:0', requestCode: 43, level: 'notify' });
      await p.cancel(42);
    }
    const sort = (l: AlarmRequest[]) => [...l].sort((a, b) => a.requestCode - b.requestCode);
    expect(sort(await port.list())).toEqual(sort(await fake.list()));
  });

  it('hides test alarms from the planner and their events from the app', async () => {
    const { native, emit } = fakeNative();
    const port = createAlarmsPort(native);
    const seen: FireEvent[] = [];
    const off = port.onEvent((e) => seen.push(e));
    await port.testRing(10, { title: 'Test', body: '' });
    expect(await port.list()).toEqual([]);
    emit({ key: 'test:1', action: 'fired', at: 1, firedAt: 1 });
    emit({ key: req.key, action: 'fired', at: 2, firedAt: 2 });
    expect(seen.map((e) => e.key)).toEqual([req.key]);
    expect((await port.consumeFireEvents()).map((e) => e.key)).toEqual([req.key]);
    expect(await port.consumeFireEvents()).toEqual([]);
    off();
  });
});

describe('oemGuide', () => {
  it('picks the guide by manufacturer or brand', () => {
    expect(oemGuide({ manufacturer: 'Xiaomi', brand: 'Redmi' }).id).toBe('xiaomi');
    expect(oemGuide({ manufacturer: 'vivo', brand: 'iQOO' }).id).toBe('vivo');
    expect(oemGuide({ manufacturer: 'Google', brand: 'google' }).id).toBe('stock');
  });

  it('only links to settings screens the native module knows', () => {
    const kinds = [
      'notifications',
      'ringChannel',
      'exactAlarm',
      'fullScreenIntent',
      'battery',
      'dnd',
      'autostart',
      'app',
    ];
    for (const g of OEM_GUIDES) for (const s of g.steps) if (s.settings) expect(kinds).toContain(s.settings);
  });
});
