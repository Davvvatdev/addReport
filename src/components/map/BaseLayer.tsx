'use client';

import { useEffect } from 'react';
import L from 'leaflet';
import { useMap } from 'react-leaflet';
import { createBaseLayer } from './basemap';

const OSM_URL = 'https://tile.openstreetmap.org/{z}/{x}/{y}.png';
const OSM_ATTRIBUTION = '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>';

export default function BaseLayer() {
  const map = useMap();

  useEffect(() => {
    let cancelled = false;
    let layer: L.Layer | null = null;
    createBaseLayer()
      .then((created) => {
        if (cancelled) return;
        layer = created.addTo(map);
      })
      // اگر طرح برداری لود نشد (مثلاً دستگاه بدون WebGL)، نقشه ساده OSM نشان داده می‌شود
      .catch((error) => {
        console.warn('vector basemap failed', error);
        if (cancelled) return;
        layer?.remove();
        layer = L.tileLayer(OSM_URL, { maxZoom: 19, attribution: OSM_ATTRIBUTION }).addTo(map);
      });

    return () => {
      cancelled = true;
      layer?.remove();
    };
  }, [map]);

  return null;
}
