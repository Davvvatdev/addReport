#!/usr/bin/env node
/**
 * جدول زمان حرکت قطارهای مترو را از metro-line.ir می‌گیرد و به
 * src/data/train-schedules.json تبدیل می‌کند (نام ایستگاه‌ها مطابق دیتابیس ما).
 *
 * منبع: https://metro-line.ir (که خودش از جداول رسمی متروی تهران برداشته).
 *
 *   node scripts/build-train-schedules.mjs            # دانلود و ساخت
 *   node scripts/build-train-schedules.mjs --from DIR # از CSVهای دانلودشده
 *   node scripts/build-train-schedules.mjs --network-only # فقط شبکهٔ مسیریابی
 *
 * نام فایل‌ها در DIR: {day}__{line}__{towardsEn}.csv
 */
import { mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const OUT = join(ROOT, 'src/data/train-schedules.json');
const BASE = 'https://metro-line.ir';
const DAYS = ['saturday_wednesday', 'thursday', 'friday'];
const DAY_KEY = { saturday_wednesday: 'sw', thursday: 'th', friday: 'fr' };

/** خط‌های metro-line → شناسه خط در دیتابیس ما (شاخه‌ها زیر همان خط اصلی) */
const LINE_MAP = {
  l1: 'line-1', l1w: 'line-1', l2: 'line-2', l3: 'line-3', l4: 'line-4',
  l4s: 'line-4', l5: 'line-5', l5w: 'line-5', l6: 'line-6', l7: 'line-7',
};

/** نام‌هایی که با نرمال‌سازی ساده جور نمی‌شوند */
const ALIASES = {
  'میدان حضرت ولیعصر (عج)': 'میدان ولیعصر',
  'عبدل آباد': 'عبدالآباد',
  'برج میلاد تهران': 'برج میلاد',
  'پایانه 4و6 فرودگاه مهرآباد': 'پایانه ۴ و ۶ فرودگاه مهرآباد',
  'پایانه 1و2 فرودگاه مهرآباد': 'پایانه ۱ و ۲ فرودگاه مهرآباد',
  'شهر پرند': 'پرند',
  'تهران (صادقیه)': 'صادقیه',
  'آیت الله طالقانی': 'طالقانی',
  'شهید سپهبد قاسم سلیمانی': 'شهید سپهبد قاسم سلیمانی (هشتگرد)',
  'شهدای دولت آباد': 'دولت‌آباد',
  'میدان شهداء': 'میدان شهدا',
  'امام حسین (ع)': 'امام حسین',
  'سرباز وطن': 'سرباز',
  'شهید آرمان علی وردی (کوهسار)': 'کوهسار',
  'نیرو هوایی': 'نیروی هوایی',
  'دکتر حبیب اله': 'دکتر حبیب‌الله',
  'دانشگاه امام علی (ع)': 'دانشگاه امام علی',
};

const fa = (s) => s.replace(/ي/g, 'ی').replace(/ك/g, 'ک').trim();
const ourName = (s) => ALIASES[fa(s)] ?? fa(s);

async function fetchText(url, tries = 4) {
  for (let i = 1; ; i++) {
    try {
      const res = await fetch(url, { signal: AbortSignal.timeout(30_000) });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const text = await res.text();
      if (text.trimStart().startsWith('<')) throw new Error('HTML instead of CSV');
      return text;
    } catch (err) {
      if (i >= tries) throw new Error(`${url}: ${err.message}`);
      await new Promise((r) => setTimeout(r, 1500 * i));
    }
  }
}

async function downloadAll() {
  const [lines, stations] = await Promise.all([
    fetchText(`${BASE}/data/db/lines.json`).then(JSON.parse),
    fetchText(`${BASE}/data/db/stations.json`).then(JSON.parse),
  ]);
  const byId = new Map(stations.map((s) => [s.id, s]));
  const files = [];
  for (const l of lines) {
    for (const term of [l.first_station, l.last_station]) {
      const towardsEn = byId.get(term).name_en;
      for (const day of DAYS) {
        const url = `${BASE}/data/schedules/${day}/${l.name}_${encodeURIComponent(towardsEn)}.csv`;
        files.push({ day, line: l.name, text: await fetchText(url) });
      }
    }
  }
  return files;
}

function readDir(dir) {
  return readdirSync(dir)
    .filter((f) => f.endsWith('.csv'))
    .map((f) => {
      const [day, line] = f.replace(/\.csv$/, '').split('__');
      return { day, line, text: readFileSync(join(dir, f), 'utf8') };
    });
}

const toMin = (t) => {
  const m = /^(\d{1,2}):(\d{2})$/.exec(t.trim());
  return m ? Number(m[1]) * 60 + Number(m[2]) : -1;
};

function build(files) {
  /** کلید مسیر: خط + ترتیب ایستگاه‌ها؛ سه روز هفته زیر یک مسیر جمع می‌شوند */
  const routes = new Map();
  for (const { day, line, text } of files) {
    const rows = text.replace(/^﻿/, '').trim().split(/\r?\n/).map((r) => r.split(','));
    const stations = rows[0].map(ourName);
    const key = `${line}:${stations.join('>')}`;
    if (!routes.has(key)) {
      routes.set(key, {
        id: `${line}-${stations.length}-${routes.size}`,
        lineId: LINE_MAP[line],
        branch: line,
        towards: stations[stations.length - 1],
        stations,
        days: {},
      });
    }
    const trips = rows.slice(1)
      .map((r) => stations.map((_, i) => toMin(r[i] ?? '')))
      .filter((t) => t.filter((m) => m >= 0).length >= 2)
      .sort((a, b) => Math.min(...a.filter((m) => m >= 0)) - Math.min(...b.filter((m) => m >= 0)));
    routes.get(key).days[DAY_KEY[day]] = trips;
  }
  return [...routes.values()];
}

/**
 * شبکهٔ خطوط برای مسیریابی: ایستگاه‌ها، شاخه‌ها به ترتیب مسیر و زمان هر اتصال.
 * همان داده‌ای که metro-line.ir با آن مسیر پیدا می‌کند.
 */
async function buildNetwork() {
  const [stations, lines, connections] = await Promise.all(
    ['stations', 'lines', 'connections'].map((f) => fetchText(`${BASE}/data/db/${f}.json`).then(JSON.parse)),
  );
  const byId = new Map(stations.map((s) => [s.id, s]));
  const lineById = new Map(lines.map((l) => [l.id, l]));
  const ordered = (l) => {
    const conns = connections.filter((c) => c.line === l.id);
    const out = [];
    const seen = new Set();
    let cur = l.first_station;
    while (cur != null && !seen.has(cur)) {
      out.push(cur);
      seen.add(cur);
      const next = conns.find((c) => (c.st1 === cur && !seen.has(c.st2)) || (c.st2 === cur && !seen.has(c.st1)));
      cur = next ? (next.st1 === cur ? next.st2 : next.st1) : null;
    }
    return out;
  };
  const network = {
    source: 'metro-line.ir',
    builtAt: new Date().toISOString().slice(0, 10),
    stations: stations.map((s) => ({ id: s.id, name: ourName(s.name), en: s.name_en, transfer: !!s.is_transfer })),
    lines: lines.map((l) => ({
      id: l.id,
      branch: l.name,
      lineId: LINE_MAP[l.name],
      number: l.number,
      first: l.first_station,
      last: l.last_station,
      stations: ordered(l),
    })),
    /** [ایستگاه۱، ایستگاه۲، شناسهٔ شاخه، دقیقه] */
    edges: connections.filter((c) => byId.has(c.st1) && byId.has(c.st2) && lineById.has(c.line)).map((c) => [c.st1, c.st2, c.line, c.time]),
  };
  const out = join(ROOT, 'src/data/metro-network.json');
  writeFileSync(out, JSON.stringify(network));
  console.log(`✓ ${network.stations.length} ایستگاه، ${network.edges.length} اتصال → ${out}`);
}

await buildNetwork();
if (process.argv.includes('--network-only')) process.exit(0);

const fromIdx = process.argv.indexOf('--from');
const files = fromIdx > 0 ? readDir(process.argv[fromIdx + 1]) : await downloadAll();
const holidays = await fetchText(`${BASE}/data/db/holidays.json`).then(JSON.parse).catch(() => []);

const data = {
  source: 'metro-line.ir',
  sourceUrl: 'https://metro-line.ir',
  note: 'برنامهٔ زمانی رسمی متروی تهران؛ زمان واقعی ممکن است چند دقیقه فرق کند.',
  builtAt: new Date().toISOString().slice(0, 10),
  holidays: holidays.map((h) => ({ date: h.date, title: h.description })),
  routes: build(files),
};

mkdirSync(dirname(OUT), { recursive: true });
writeFileSync(OUT, JSON.stringify(data));
console.log(`✓ ${data.routes.length} مسیر، ${files.length} جدول → ${OUT}`);
