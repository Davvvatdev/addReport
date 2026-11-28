// maplibre-gl نسخه ۶ worker خودش را جدا لود می‌کند و زیر bundler مسیر پیش‌فرضش وجود ندارد،
// پس از خود سامانه سرو می‌شود (basemap.ts آن را با setWorkerUrl معرفی می‌کند).
import { copyFileSync, mkdirSync } from 'node:fs';

mkdirSync('public/map', { recursive: true });
copyFileSync('node_modules/maplibre-gl/dist/maplibre-gl-worker.mjs', 'public/map/maplibre-gl-worker.mjs');
