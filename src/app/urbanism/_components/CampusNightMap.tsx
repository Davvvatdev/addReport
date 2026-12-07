'use client';

import { useEffect, useRef, useState } from 'react';
import 'maplibre-gl/dist/maplibre-gl.css';
import { RotateCcw, Plus, Minus } from 'lucide-react';
import {
  CAMPUS_OVERVIEW,
  COMMUNITY_CIRCLES,
  UT_CAMPUS_POLYGON,
  type CommunityCircle,
} from '../_data/communityData';

interface CampusNightMapProps {
  activeCircleId: string;
  overviewMode: boolean;
  onSelectCircle: (circleId: string) => void;
  onResetOverview: () => void;
}

const NIGHT_PALETTE = {
  land: '#070d1e',
  park: '#091f2b',
  water: '#0c2748',
  building: '#0d1832',
  buildingOutline: '#192d58',
  roadMinor: '#132242',
  roadSec: '#1a2e57',
  roadMajor: '#243f75',
  roadCasing: '#0a1328',
  label: '#93afd4',
  labelHalo: '#070d1e',
};

const ICON_SVG: Record<CommunityCircle['iconName'], string> = {
  compass:
    '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="10"/><polygon points="16.24 7.76 14.12 14.12 7.76 16.24 9.88 9.88 16.24 7.76"/></svg>',
  book:
    '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 19.5v-15A2.5 2.5 0 0 1 6.5 2H19a1 1 0 0 1 1 1v18a1 1 0 0 1-1 1H6.5a1 1 0 0 1 0-5H20"/></svg>',
  layers:
    '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m12.83 2.18a2 2 0 0 0-1.66 0L2.6 6.08a1 1 0 0 0 0 1.83l8.58 3.91a2 2 0 0 0 1.66 0l8.58-3.9a1 1 0 0 0 0-1.83Z"/><path d="m22 17.65-9.17 4.16a2 2 0 0 1-1.66 0L2 17.65"/><path d="m22 12.65-9.17 4.16a2 2 0 0 1-1.66 0L2 12.65"/></svg>',
  footprints:
    '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 16v-2.38C4 11.5 2.97 10.5 3 8c.03-2.72 1.49-6 4.5-6C9.37 2 10 3.8 10 5.5c0 3.11-2 5.66-2 8.68V16a2 2 0 1 1-4 0Z"/><path d="M20 20v-2.38c0-2.12 1.03-3.12 1-5.62-.03-2.72-1.49-6-4.5-6C14.63 6 14 7.8 14 9.5c0 3.11 2 5.66 2 8.68V20a2 2 0 1 0 4 0Z"/></svg>',
};

/* eslint-disable @typescript-eslint/no-explicit-any */
function scaleTextSize(size: any, factor = 1.35): any {
  if (typeof size === 'number') return size * factor;
  if (Array.isArray(size?.stops)) {
    return { ...size, stops: size.stops.map(([z, v]: [number, number]) => [z, v * factor]) };
  }
  return size;
}

/** استایل کاملاً تخت و ۲بعدی شبانه (بدون حجم سه‌بعدی و بدون زاویه دوربین) */
function buildFlatNightStyle(rawStyle: any) {
  const style = structuredClone ? structuredClone(rawStyle) : JSON.parse(JSON.stringify(rawStyle));

  style.layers = style.layers.filter((layer: any) => {
    if (layer.type === 'symbol') {
      return /^roadname/.test(layer.id);
    }
    if (layer.id === 'building-top') return false;
    return !/^boundary/.test(layer.id) && !(layer.type === 'fill' && /^landuse/.test(layer.id));
  });

  for (const layer of style.layers) {
    const id: string = layer.id;
    const paint = (layer.paint ??= {});

    if (layer.type === 'background') {
      paint['background-color'] = NIGHT_PALETTE.land;
    } else if (layer.type === 'fill') {
      if (id === 'water' || id === 'water_shadow') {
        paint['fill-color'] = NIGHT_PALETTE.water;
      } else if (id === 'landcover' || /^park_/.test(id)) {
        paint['fill-color'] = NIGHT_PALETTE.park;
      } else if (id === 'building') {
        paint['fill-color'] = NIGHT_PALETTE.building;
        paint['fill-outline-color'] = NIGHT_PALETTE.buildingOutline;
        paint['fill-opacity'] = 0.72;
      } else {
        paint['fill-color'] = NIGHT_PALETTE.land;
      }
    } else if (layer.type === 'line') {
      if (id === 'waterway') {
        paint['line-color'] = NIGHT_PALETTE.water;
      } else if (/_case/.test(id)) {
        paint['line-color'] = NIGHT_PALETTE.roadCasing;
      } else if (/(mot|trunk|pri).*_fill/.test(id)) {
        paint['line-color'] = NIGHT_PALETTE.roadMajor;
      } else if (/sec.*_fill/.test(id)) {
        paint['line-color'] = NIGHT_PALETTE.roadSec;
      } else if (/(minor|service).*_fill|^(road|bridge|tunnel)_path$/.test(id)) {
        paint['line-color'] = NIGHT_PALETTE.roadMinor;
      } else if (/rail/.test(id)) {
        paint['line-color'] = '#1b3159';
      }
    } else if (layer.type === 'symbol') {
      paint['text-color'] = NIGHT_PALETTE.label;
      paint['text-halo-color'] = NIGHT_PALETTE.labelHalo;
      paint['text-halo-width'] = 1.6;
      if (layer.layout) {
        layer.layout['text-size'] = scaleTextSize(layer.layout['text-size']);
      }
    }
  }

  return style;
}
/* eslint-enable @typescript-eslint/no-explicit-any */

export default function CampusNightMap({
  activeCircleId,
  overviewMode,
  onSelectCircle,
  onResetOverview,
}: CampusNightMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const mapRef = useRef<any>(null);
  const markerButtonsRef = useRef<Map<string, HTMLButtonElement>>(new Map());
  const onSelectRef = useRef(onSelectCircle);
  const [fallbackMode, setFallbackMode] = useState(false);
  const [mapReady, setMapReady] = useState(false);

  useEffect(() => {
    onSelectRef.current = onSelectCircle;
  }, [onSelectCircle]);

  useEffect(() => {
    let cancelled = false;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const markers: any[] = [];
    const markerButtons = markerButtonsRef.current;

    async function initMap() {
      if (!containerRef.current) return;

      try {
        const [maplibregl, styleRes] = await Promise.all([
          import('maplibre-gl'),
          fetch('/map/base-style.json'),
        ]);
        if (cancelled || !containerRef.current) return;
        if (!styleRes.ok) throw new Error('Map style missing');

        maplibregl.setWorkerUrl(`/map/maplibre-gl-worker.mjs?v=${maplibregl.getVersion()}`);
        if (maplibregl.getRTLTextPluginStatus() === 'unavailable') {
          maplibregl.setRTLTextPlugin('/map/mapbox-gl-rtl-text.js', true);
        }

        const flatStyle = buildFlatNightStyle(await styleRes.json());
        if (cancelled || !containerRef.current) return;

        const map = new maplibregl.Map({
          container: containerRef.current,
          style: flatStyle,
          center: CAMPUS_OVERVIEW.center,
          zoom: CAMPUS_OVERVIEW.zoom,
          pitch: 0,
          bearing: 0,
          maxPitch: 0,
          dragRotate: false,
          pitchWithRotate: false,
          touchPitch: false,
          minZoom: 13.5,
          maxZoom: 18.2,
          attributionControl: false,
        });

        map.touchZoomRotate.disableRotation();
        mapRef.current = map;

        map.on('error', (err) => {
          const msg = err?.error?.message ?? '';
          if (!mapReady && /webgl/i.test(msg)) {
            setFallbackMode(true);
          }
        });

        map.on('load', () => {
          if (cancelled) return;

          map.addSource('ut-campus-zone', {
            type: 'geojson',
            data: {
              type: 'FeatureCollection',
              features: [
                {
                  type: 'Feature',
                  properties: {},
                  geometry: {
                    type: 'Polygon',
                    coordinates: [UT_CAMPUS_POLYGON],
                  },
                },
              ],
            },
          });

          map.addLayer({
            id: 'ut-campus-fill',
            type: 'fill',
            source: 'ut-campus-zone',
            paint: {
              'fill-color': '#22d3ee',
              'fill-opacity': 0.045,
            },
          });

          map.addLayer({
            id: 'ut-campus-border',
            type: 'line',
            source: 'ut-campus-zone',
            paint: {
              'line-color': '#38bdf8',
              'line-width': 1.5,
              'line-opacity': 0.36,
              'line-dasharray': [3, 3],
            },
          });

          setMapReady(true);
        });

        for (const circle of COMMUNITY_CIRCLES) {
          const btn = document.createElement('button');
          btn.type = 'button';
          btn.className = 'ut-map-pin';
          btn.dataset.circleId = circle.id;
          btn.setAttribute('aria-label', `انتخاب حلقه ${circle.shortLabel} در ${circle.landmark}`);
          btn.style.setProperty('--pin-accent', circle.accent);
          btn.style.setProperty('--pin-glow', circle.accentGlow);
          btn.innerHTML = `
            <span class="ut-map-pin__pulse" aria-hidden="true"></span>
            <span class="ut-map-pin__core">
              <span class="ut-map-pin__icon">${ICON_SVG[circle.iconName]}</span>
              <span class="ut-map-pin__label">${circle.shortLabel}</span>
            </span>
          `;

          btn.addEventListener('click', (e) => {
            e.stopPropagation();
            onSelectRef.current(circle.id);
          });

          markerButtons.set(circle.id, btn);

          const marker = new maplibregl.Marker({ element: btn, anchor: 'center' })
            .setLngLat(circle.coords)
            .addTo(map);
          markers.push(marker);
        }
      } catch {
        if (!cancelled) {
          setFallbackMode(true);
        }
      }
    }

    initMap();

    return () => {
      cancelled = true;
      for (const m of markers) {
        m.remove();
      }
      markerButtons.clear();
      if (mapRef.current) {
        mapRef.current.remove();
        mapRef.current = null;
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    for (const [id, btn] of markerButtonsRef.current.entries()) {
      const isSelected = id === activeCircleId;
      btn.classList.toggle('is-active', isSelected);
      btn.setAttribute('aria-pressed', isSelected ? 'true' : 'false');
    }

    const map = mapRef.current;
    if (!map) return;

    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (overviewMode) {
      map.flyTo({
        center: CAMPUS_OVERVIEW.center,
        zoom: CAMPUS_OVERVIEW.zoom,
        pitch: 0,
        bearing: 0,
        duration: prefersReducedMotion ? 0 : 750,
        essential: true,
      });
      return;
    }

    const target = COMMUNITY_CIRCLES.find((c) => c.id === activeCircleId);
    if (target) {
      map.flyTo({
        center: target.coords,
        zoom: target.zoom,
        pitch: 0,
        bearing: 0,
        offset: [0, -50],
        duration: prefersReducedMotion ? 0 : 800,
        essential: true,
      });
    }
  }, [activeCircleId, overviewMode]);

  function handleZoom(delta: number) {
    const map = mapRef.current;
    if (!map) return;
    map.zoomTo(map.getZoom() + delta, { duration: 240 });
  }

  return (
    <div className="ut-map-stage">
      {!fallbackMode ? (
        <div
          ref={containerRef}
          className="ut-map-canvas"
          aria-label="نقشه ۲بعدی پردیس دانشگاه تهران و خیابان انقلاب"
        />
      ) : (
        <div
          className="ut-fallback-map"
          role="region"
          aria-label="نقشه شماتیک پردیس دانشگاه تهران و خیابان انقلاب"
        >
          <svg
            className="ut-fallback-map__svg"
            viewBox="0 0 800 600"
            preserveAspectRatio="xMidYMid slice"
            aria-hidden="true"
          >
            <rect width="800" height="600" fill="#070d1e" />
            <g stroke="#162749" strokeWidth="10" strokeLinecap="round">
              <line x1="0" y1="410" x2="800" y2="410" stroke="#233d75" strokeWidth="16" />
              <line x1="250" y1="40" x2="250" y2="560" />
              <line x1="560" y1="40" x2="560" y2="560" />
              <line x1="110" y1="0" x2="110" y2="600" stroke="#1b315e" strokeWidth="13" />
              <line x1="180" y1="120" x2="640" y2="120" />
            </g>
            <rect
              x="256"
              y="128"
              width="298"
              height="274"
              rx="14"
              fill="rgba(34, 211, 238, 0.05)"
              stroke="rgba(56, 189, 248, 0.35)"
              strokeWidth="2"
              strokeDasharray="8 8"
            />
            <text x="400" y="438" fill="#8faad0" fontSize="13" textAnchor="middle">
              خیابان انقلاب اسلامی — سردر دانشگاه تهران
            </text>
          </svg>

          <div className="ut-fallback-pins">
            {COMMUNITY_CIRCLES.map((circle, idx) => {
              const positions = [
                { top: '57%', left: '61%' },
                { top: '36%', left: '50%' },
                { top: '45%', left: '38%' },
                { top: '66%', left: '50%' },
              ];
              const isSelected = circle.id === activeCircleId;
              return (
                <button
                  key={circle.id}
                  type="button"
                  className={`ut-map-pin ut-map-pin--fallback${isSelected ? ' is-active' : ''}`}
                  aria-pressed={isSelected}
                  style={{
                    top: positions[idx].top,
                    left: positions[idx].left,
                    ['--pin-accent' as string]: circle.accent,
                    ['--pin-glow' as string]: circle.accentGlow,
                  }}
                  onClick={() => onSelectCircle(circle.id)}
                >
                  <span className="ut-map-pin__pulse" aria-hidden="true" />
                  <span className="ut-map-pin__core">
                    <span className="ut-map-pin__label">{circle.shortLabel}</span>
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      <div className="ut-map-vignette" aria-hidden="true" />

      {!fallbackMode && (
        <div className="ut-map-controls" aria-label="کنترل‌های بزرگ‌نمایی نقشه">
          <button
            type="button"
            className="ut-glass-icon-btn"
            onClick={onResetOverview}
            title="نمای کل پردیس دانشگاه تهران"
            aria-label="بازگشت به نمای کل پردیس دانشگاه تهران"
          >
            <RotateCcw size={16} />
          </button>
          <button
            type="button"
            className="ut-glass-icon-btn"
            onClick={() => handleZoom(0.65)}
            aria-label="بزرگ‌نمایی نقشه"
          >
            <Plus size={16} />
          </button>
          <button
            type="button"
            className="ut-glass-icon-btn"
            onClick={() => handleZoom(-0.65)}
            aria-label="کوچک‌نمایی نقشه"
          >
            <Minus size={16} />
          </button>
        </div>
      )}

      <a
        href="https://www.openstreetmap.org/copyright"
        target="_blank"
        rel="noopener noreferrer"
        className="ut-map-attrib"
        dir="ltr"
      >
        © OpenStreetMap
      </a>
    </div>
  );
}
