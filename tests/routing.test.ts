import test from 'node:test';
import assert from 'node:assert/strict';
import { planRoute, RouteError } from '@/lib/train-route';
import { planMultimodalRoute, type DbLineInput, type DbStationInput } from '@/lib/multimodal-route';
import { stationKey } from '@/lib/train-format';

const MOCK_LINES: DbLineInput[] = [
  { id: 'line-1', name: 'خط ۱ (تجریش - کهریزک)', mode: 'metro', color: '#E31E24' },
  { id: 'line-2', name: 'خط ۲ (فرهنگسرا - صادقیه)', mode: 'metro', color: '#1E40AF' },
  { id: 'line-4', name: 'خط ۴ (شهید کلاهدوز - علامه جعفری)', mode: 'metro', color: '#FACC15' },
  { id: 'brt-1', name: 'خط ۱ BRT (تهرانپارس - آزادی)', mode: 'brt', color: '#FF0000' },
];

const MOCK_STATIONS: DbStationInput[] = [
  { id: 'm-tajrish', name: 'تجریش', lines: '["line-1"]', lat: 35.8055, lng: 51.4284, sortOrder: 1, lineOrders: '{"line-1":1}' },
  { id: 'm-darvazeh', name: 'دروازه دولت', lines: '["line-1","line-4"]', lat: 35.7016, lng: 51.4265, sortOrder: 10, lineOrders: '{"line-1":10,"line-4":10}' },
  { id: 'm-sadeghiyeh', name: 'صادقیه', lines: '["line-2"]', lat: 35.7212, lng: 51.3315, sortOrder: 20, lineOrders: '{"line-2":20}' },
  // ایستگاه‌های BRT خط ۱ (دارای هم‌پوشانی پیاده‌روی با دروازه دولت مترو)
  { id: 'b-darvazeh', name: 'دروازه دولت (BRT)', lines: '["brt-1"]', lat: 35.7017, lng: 51.4267, sortOrder: 1, lineOrders: '{"brt-1":1}' },
  { id: 'b-ferdowsi', name: 'میدان فردوسی (BRT)', lines: '["brt-1"]', lat: 35.7015, lng: 51.419, sortOrder: 2, lineOrders: '{"brt-1":2}' },
  { id: 'b-valiasr', name: 'چهارراه ولیعصر (BRT)', lines: '["brt-1"]', lat: 35.7011, lng: 51.406, sortOrder: 3, lineOrders: '{"brt-1":3}' },
  { id: 'b-ut', name: 'دانشگاه تهران (BRT)', lines: '["brt-1"]', lat: 35.7009, lng: 51.396, sortOrder: 4, lineOrders: '{"brt-1":4}' },
];

// یک سه‌شنبه ساعت ۱۰ صبح به وقت تهران
const TUESDAY_10AM = new Date('2026-10-13T06:30:00Z');

test('planRoute: finds valid Metro route between Tajrish and Sadeghiyeh', () => {
  const plan = planRoute('تجریش', 'صادقیه', { mode: 'fastest', day: 'sw', time: '10:00' }, TUESDAY_10AM);
  assert.equal(plan.ok, true);
  assert.ok(plan.legs.length >= 2, 'should require at least 1 transfer');
  assert.ok(plan.travelMin != null && plan.travelMin > 10);
  assert.equal(plan.origin, 'تجریش');
  assert.equal(plan.destination, 'صادقیه');
});

test('planRoute: throws RouteError when origin equals destination', () => {
  assert.throws(() => planRoute('تجریش', 'تجریش', {}, TUESDAY_10AM), RouteError);
});

test('planRoute: throws RouteError for unknown station', () => {
  assert.throws(() => planRoute('ایستگاه-ناموجود', 'تجریش', {}, TUESDAY_10AM), RouteError);
});

test('planMultimodalRoute: routes purely on BRT between two BRT stops', () => {
  const from = MOCK_STATIONS.find((s) => s.id === 'b-darvazeh')!;
  const to = MOCK_STATIONS.find((s) => s.id === 'b-ut')!;
  const plan = planMultimodalRoute(from, to, MOCK_STATIONS, MOCK_LINES, { day: 'sw', time: '10:00' }, TUESDAY_10AM);

  assert.equal(plan.ok, true);
  assert.equal(plan.isMultimodal, true);
  assert.equal(plan.legs.length, 1);
  assert.equal(plan.legs[0].mode, 'brt');
  assert.equal(plan.legs[0].lineId, 'brt-1');
  assert.equal(plan.legs[0].stations.length, 4);
  assert.ok(plan.travelMin != null && plan.travelMin > 0);
});

test('planMultimodalRoute: combines Metro + walking transfer + BRT', () => {
  const from = MOCK_STATIONS.find((s) => s.id === 'm-tajrish')!;
  const to = MOCK_STATIONS.find((s) => s.id === 'b-ut')!;
  const plan = planMultimodalRoute(from, to, MOCK_STATIONS, MOCK_LINES, { day: 'sw', time: '10:00' }, TUESDAY_10AM);

  assert.equal(plan.ok, true);
  assert.equal(plan.isMultimodal, true);
  assert.equal(plan.legs.length, 2);
  assert.equal(plan.legs[0].mode, 'metro');
  assert.equal(plan.legs[1].mode, 'brt');
  assert.ok((plan.legs[1].walkBeforeMin ?? 0) >= 1, 'should include walking transfer time');
});

test('planMultimodalRoute: accessible mode avoids interchange station with broken elevator', () => {
  const from = MOCK_STATIONS.find((s) => s.id === 'm-tajrish')!;
  const to = MOCK_STATIONS.find((s) => s.id === 'm-sadeghiyeh')!;
  const normal = planMultimodalRoute(from, to, MOCK_STATIONS, MOCK_LINES, { mode: 'fastest', day: 'sw', time: '10:00' }, TUESDAY_10AM);
  assert.equal(normal.ok, true);
  // ایستگاه تعویض مسیر عادی را مسدود می‌کنیم و می‌بینیم مسیر دسترس‌پذیر از ایستگاه تبادلی دیگری عبور می‌کند
  const normalTransfer = normal.legs[0].stations[normal.legs[0].stations.length - 1];
  const accessible = planMultimodalRoute(
    from,
    to,
    MOCK_STATIONS,
    MOCK_LINES,
    { mode: 'accessible', day: 'sw', time: '10:00', avoidStationKeys: new Set([stationKey(normalTransfer)]) },
    TUESDAY_10AM,
  );
  assert.equal(accessible.ok, true);
  const accTransfer = accessible.legs[0].stations[accessible.legs[0].stations.length - 1];
  assert.notEqual(accTransfer, normalTransfer, 'accessible mode should avoid broken transfer station');
});

test('planMultimodalRoute: network=brt stays strictly on BRT lines', () => {
  const from = MOCK_STATIONS.find((s) => s.id === 'b-darvazeh')!;
  const to = MOCK_STATIONS.find((s) => s.id === 'b-ut')!;
  const plan = planMultimodalRoute(from, to, MOCK_STATIONS, MOCK_LINES, { day: 'sw', time: '10:00', network: 'brt' }, TUESDAY_10AM);
  assert.equal(plan.ok, true);
  assert.ok(plan.legs.every((l) => l.mode === 'brt'));
});
