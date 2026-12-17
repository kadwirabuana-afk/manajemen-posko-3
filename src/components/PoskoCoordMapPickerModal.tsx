import React, {useEffect, useRef, useState} from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import {AlertTriangle, Check, MapPin, X} from 'lucide-react';
import {isWithinBantenBounds} from '../lib/bantenTraffic';

const OSM_TILE_URL = 'https://tile.openstreetmap.org/{z}/{x}/{y}.png';
const ESRI_FALLBACK_URL =
  'https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/{z}/{x}/{y}';

interface PoskoCoordMapPickerModalProps {
  isOpen: boolean;
  initialLat: number;
  initialLng: number;
  poskoTitle: string;
  radiusMeters?: number;
  onConfirm: (coords: {lat: number; lng: number}) => void;
  onClose: () => void;
}

export function PoskoCoordMapPickerModal({
  isOpen,
  initialLat,
  initialLng,
  poskoTitle,
  radiusMeters = 100,
  onConfirm,
  onClose,
}: PoskoCoordMapPickerModalProps) {
  const safeInitLat = Number.isFinite(initialLat) && initialLat >= -90 && initialLat <= 90 ? initialLat : -6.12;
  const safeInitLng = Number.isFinite(initialLng) && initialLng >= -180 && initialLng <= 180 ? initialLng : 106.1503;

  const [picked, setPicked] = useState<{lat: number; lng: number}>({
    lat: Number(safeInitLat.toFixed(6)),
    lng: Number(safeInitLng.toFixed(6)),
  });

  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const markerRef = useRef<L.Marker | null>(null);
  const circleRef = useRef<L.Circle | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setPicked({
      lat: Number(safeInitLat.toFixed(6)),
      lng: Number(safeInitLng.toFixed(6)),
    });
  }, [isOpen, safeInitLat, safeInitLng]);

  useEffect(() => {
    if (!isOpen) return;
    const container = containerRef.current;
    if (!container) return;

    const map = L.map(container, {
      center: [safeInitLat, safeInitLng],
      zoom: 15,
      zoomControl: true,
      maxZoom: 19,
      minZoom: 5,
    });

    const osmLayer = L.tileLayer(OSM_TILE_URL, {
      maxZoom: 19,
      attribution: '&copy; OpenStreetMap contributors',
    }).addTo(map);

    let fallbackAdded = false;
    osmLayer.on('tileerror', () => {
      if (fallbackAdded) return;
      fallbackAdded = true;
      L.tileLayer(ESRI_FALLBACK_URL, {
        maxZoom: 19,
        attribution: 'Tiles &copy; Esri',
      }).addTo(map);
    });

    const pinIcon = L.divIcon({
      className: 'posko-picker-pin',
      html: `<div style="width:28px;height:28px;border-radius:9999px;background:#dc2626;border:3px solid #ffffff;box-shadow:0 3px 10px rgba(0,0,0,0.4);display:flex;align-items:center;justify-content:center;"><div style="width:8px;height:8px;border-radius:9999px;background:#ffffff;"></div></div>`,
      iconSize: [28, 28],
      iconAnchor: [14, 14],
    });

    const marker = L.marker([safeInitLat, safeInitLng], {
      icon: pinIcon,
      draggable: true,
    }).addTo(map);

    const circle = L.circle([safeInitLat, safeInitLng], {
      radius: radiusMeters,
      color: '#0284c7',
      fillColor: '#0284c7',
      fillOpacity: 0.14,
      weight: 1.5,
    }).addTo(map);

    const updatePoint = (lat: number, lng: number) => {
      const next = {
        lat: Number(lat.toFixed(6)),
        lng: Number(lng.toFixed(6)),
      };
      marker.setLatLng([next.lat, next.lng]);
      circle.setLatLng([next.lat, next.lng]);
      setPicked(next);
    };

    map.on('click', (ev: L.LeafletMouseEvent) => {
      updatePoint(ev.latlng.lat, ev.latlng.lng);
    });

    marker.on('dragend', () => {
      const pos = marker.getLatLng();
      updatePoint(pos.lat, pos.lng);
    });

    mapRef.current = map;
    markerRef.current = marker;
    circleRef.current = circle;

    const timer = window.setTimeout(() => {
      map.invalidateSize({animate: false});
    }, 80);

    return () => {
      window.clearTimeout(timer);
      map.remove();
      mapRef.current = null;
      markerRef.current = null;
      circleRef.current = null;
    };
  }, [isOpen, safeInitLat, safeInitLng, radiusMeters]);

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const inBanten = isWithinBantenBounds(picked.lat, picked.lng);

  return (
    <div
      className="fixed inset-0 z-[70] bg-slate-900/65 dark:bg-black/80 backdrop-blur-[2px] flex items-end sm:items-center justify-center p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Pilih koordinat dari peta"
    >
      <div className="bg-white dark:bg-[#1E1E24] border-0 sm:border sm:border-slate-200 dark:sm:border-slate-700 rounded-none sm:rounded-2xl w-full max-w-3xl h-[92dvh] sm:h-auto sm:max-h-[90vh] shadow-2xl flex flex-col overflow-hidden">
        <div className="flex items-center justify-between gap-3 px-4 sm:px-5 py-3.5 border-b border-slate-200 dark:border-slate-800">
          <div className="min-w-0">
            <h3 className="text-sm sm:text-base font-bold text-slate-900 dark:text-slate-100 truncate">
              Pilih Koordinat dari Peta — {poskoTitle}
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Klik pada peta atau geser penanda merah untuk menetapkan titik Lintang &amp; Bujur.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup pemilih peta"
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="relative flex-1 min-h-[320px] sm:h-[420px] bg-slate-100 dark:bg-slate-900">
          <div ref={containerRef} className="w-full h-full min-h-[320px] cursor-crosshair" />
        </div>

        <div className="px-4 sm:px-5 py-3.5 border-t border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#16161B] space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="inline-flex items-center gap-2 text-xs sm:text-sm font-mono tabular-nums text-slate-800 dark:text-slate-100">
              <MapPin className="w-4 h-4 text-red-600 dark:text-red-400 shrink-0" />
              <span>
                {picked.lat.toFixed(6)}, {picked.lng.toFixed(6)}
              </span>
            </div>
            {!inBanten && (
              <div className="inline-flex items-center gap-1.5 text-xs font-medium text-amber-800 dark:text-amber-200 bg-amber-100 dark:bg-amber-950/70 border border-amber-300 dark:border-amber-700 px-2.5 py-1 rounded-lg">
                <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                <span>Di luar batas Provinsi Banten</span>
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[44px] px-4 py-2 text-xs sm:text-sm font-semibold text-slate-700 dark:text-slate-200 bg-white dark:bg-[#24242C] border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl cursor-pointer"
            >
              Batal
            </button>
            <button
              type="button"
              onClick={() => onConfirm(picked)}
              className="min-h-[44px] px-4 py-2 text-xs sm:text-sm font-semibold text-white bg-sky-700 hover:bg-sky-600 dark:bg-sky-600 dark:hover:bg-sky-500 rounded-xl inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Check className="w-4 h-4" />
              <span>Gunakan Titik Ini</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
