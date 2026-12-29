import test from 'node:test';
import assert from 'node:assert/strict';
import { stationKey, fmtClock, fmtDuration } from '@/lib/train-format';
import { scoreToLevel } from '@/lib/crowding';

test('stationKey normalizes Arabic chars, spaces, and honorific suffixes', () => {
  assert.equal(stationKey('امام خميني (ره)'), stationKey('امام خمینی'));
  assert.equal(stationKey('تئاتر‌شهر'), stationKey('تئاتر شهر'));
  assert.equal(stationKey('كلاهدوز'), stationKey('کلاهدوز'));
});

test('train-format formats Persian clock and duration cleanly', () => {
  assert.equal(fmtClock(9 * 60 + 5), '۹:۰۵');
  assert.equal(fmtDuration(75), '۱ ساعت و ۱۵ دقیقه');
});

test('crowding scoreToLevel maps score buckets accurately', () => {
  assert.equal(scoreToLevel(1.0), 'empty');
  assert.equal(scoreToLevel(2.0), 'normal');
  assert.equal(scoreToLevel(3.0), 'crowded');
  assert.equal(scoreToLevel(3.8), 'packed');
});
