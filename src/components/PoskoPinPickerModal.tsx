import React, {useEffect, useMemo, useRef, useState} from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import {
  AlertTriangle,
  Check,
  Crosshair,
  LocateFixed,
  MapPin,
  Navigation,
  Search,
  X,
} from 'lucide-react';
import {BANTEN_POSKO_PRESETS} from '../lib/bantenPoskoPresets';
import {
  DEFAULT_ATTENDANCE_RADIUS_METERS,
  FIELD_LIMITS,
  clampLat,
  clampLng,
  getBantenBoundsWarning,
  parseCoordPairPaste,
  parseStrictDecimalCoord,
  sanitizeText,
} from '../lib/validation';
import {POSKO_TYPE_OPTIONS, type Posko, type PoskoType} from '../types/posko';

const OSM_TILE_URL = 'https://tile.openstreetmap.org/{z}/{x}/{y}.png';
const OSM_ATTRIBUTION = '&copy; OpenStreetMap contributors';
const ESRI_STREET_FALLBACK_URL =
  'https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/{z}/{x}/{y}';

const BANTEN_QUICK_AREAS: Array<{label: string; lat: number; lng: number; zoom: number}> = [
  {label: 'Serang', lat: -6.12, lng: 106.1503, zoom: 13},
  {label: 'Cilegon', lat: -6.0023, lng: 106.0111, zoom: 13},
  {label: 'Merak', lat: -5.9329, lng: 105.9997, zoom: 14},
  {label: 'Pandeglang', lat: -6.3088, lng: 106.1069, zoom: 13},
  {label: 'Lebak / Rks', lat: -6.3542, lng: 106.2471, zoom: 13},
  {label: 'Kota Tangerang', lat: -6.1783, lng: 106.6319, zoom: 13},
  {label: 'Tangsel', lat: -6.2886, lng: 106.7179, zoom: 13},
  {label: 'Kab. Tangerang', lat: -6.2297, lng: 106.5441, zoom: 13},
];

export interface PoskoPinPickerInitialData {
  id: string;
  rawLocation?: string;
  code: string;
  name: string;
  type: PoskoType;
  corridor: string;
  lat: number;
  lng: number;
  radiusMeters: number;
  needsCoordinatePin?: boolean;
}

export interface PoskoPinPickerConfirmResult {
  id: string;
  code: string;
  name: string;
  type: PoskoType;
  corridor: string;
  lat: number;
  lng: number;
  radiusMeters: number;
  linkedPresetCode?: string;
  linkedExistingPoskoId?: string;
}

interface PoskoPinPickerModalProps {
  initialData: PoskoPinPickerInitialData;
  existingPoskos?: Posko[];
  onClose: () => void;
  onConfirm: (result: PoskoPinPickerConfirmResult) => void;
}

export function PoskoPinPickerModal({
  initialData,
  existingPoskos = [],
  onClose,
  onConfirm,
}: PoskoPinPickerModalProps) {
  const [code, setCode] = useState(initialData.code);
  const [name, setName] = useState(initialData.name);
  const [type, setType] = useState<PoskoType>(initialData.type);
  const [corridor, setCorridor] = useState(initialData.corridor);
  const [latText, setLatText] = useState(String(Number(initialData.lat.toFixed(6))));
  const [lngText, setLngText] = useState(String(Number(initialData.lng.toFixed(6))));
  const [coordPasteInput, setCoordPasteInput] = useState('');
  const [radiusMeters, setRadiusMeters] = useState(
    initialData.radiusMeters || DEFAULT_ATTENDANCE_RADIUS_METERS
  );
  const [linkedPresetCode, setLinkedPresetCode] = useState<string | undefined>(undefined);
  const [linkedExistingPoskoId, setLinkedExistingPoskoId] = useState<string | undefined>(undefined);
  const [hasInteractedOnMap, setHasInteractedOnMap] = useState(
    !initialData.needsCoordinatePin
  );
  const [locatingGps, setLocatingGps] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [presetSearch, setPresetSearch] = useState('');

  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const mapInstanceRef = useRef<L.Map | null>(null);
  const markerRef = useRef<L.Marker | null>(null);
  const circleRef = useRef<L.Circle | null>(null);

  const parsedLat = parseStrictDecimalCoord(latText);
  const parsedLng = parseStrictDecimalCoord(lngText);
  const validCoords =
    parsedLat !== null &&
    parsedLng !== null &&
    parsedLat >= -90 &&
    parsedLat <= 90 &&
    parsedLng >= -180 &&
    parsedLng <= 180;

  const boundsWarning = useMemo(
    () => getBantenBoundsWarning(latText, lngText),
    [latText, lngText]
  );

  // Deduplicated reference options from saved Poskos + Banten presets
  const filteredReferenceOptions = useMemo(() => {
    const q = presetSearch.trim().toLowerCase();
    const seenCodes = new Set<string>();
    const items: Array<{
      key: string;
      source: 'existing' | 'preset';
      id?: string;
      code: string;
      name: string;
      type: PoskoType;
      corridor: string;
      lat: number;
      lng: number;
      radiusMeters: number;
    }> = [];

    for (const p of existingPoskos) {
      const k = p.code.toLowerCase();
      if (seenCodes.has(k)) continue;
      seenCodes.add(k);
      items.push({
        key: `ext:${p.id}`,
        source: 'existing',
        id: p.id,
        code: p.code,
        name: p.name,
        type: p.type,
        corridor: p.corridor,
        lat: p.lat,
        lng: p.lng,
        radiusMeters: p.radiusMeters || DEFAULT_ATTENDANCE_RADIUS_METERS,
      });
    }

    for (const pr of BANTEN_POSKO_PRESETS) {
      const k = pr.code.toLowerCase();
      if (seenCodes.has(k)) continue;
      seenCodes.add(k);
      items.push({
        key: `pre:${pr.code}`,
        source: 'preset',
        code: pr.code,
        name: pr.name,
        type: pr.type,
        corridor: pr.corridor,
        lat: pr.lat,
        lng: pr.lng,
        radiusMeters: pr.radiusMeters || DEFAULT_ATTENDANCE_RADIUS_METERS,
      });
    }

    if (!q) return items;
    return items.filter(
      (it) =>
        it.name.toLowerCase().includes(q) ||
        it.code.toLowerCase().includes(q) ||
        it.corridor.toLowerCase().includes(q)
    );
  }, [existingPoskos, presetSearch]);

  // Initialize Leaflet map once on mount
  useEffect(() => {
    const container = mapContainerRef.current;
    if (!container || mapInstanceRef.current) return;

    const startLat =
      Number.isFinite(initialData.lat) && initialData.lat >= -90 && initialData.lat <= 90
        ? initialData.lat
        : -6.12;
    const startLng =
      Number.isFinite(initialData.lng) && initialData.lng >= -180 && initialData.lng <= 180
        ? initialData.lng
        : 106.1503;

    const map = L.map(container, {
      center: [startLat, startLng],
      zoom: initialData.needsCoordinatePin ? 12 : 15,
      zoomControl: true,
    });
    mapInstanceRef.current = map;

    const osmLayer = L.tileLayer(OSM_TILE_URL, {
      attribution: OSM_ATTRIBUTION,
      maxZoom: 19,
    });
    let fallbackAdded = false;
    osmLayer.on('tileerror', () => {
      if (fallbackAdded) return;
      fallbackAdded = true;
      L.tileLayer(ESRI_STREET_FALLBACK_URL, {
        attribution: OSM_ATTRIBUTION,
        maxZoom: 19,
      }).addTo(map);
    });
    osmLayer.addTo(map);

    // Subtle reference pins for existing presets
    const refGroup = L.layerGroup().addTo(map);
    for (const preset of BANTEN_POSKO_PRESETS) {
      L.circleMarker([preset.lat, preset.lng], {
        radius: 5,
        color: '#475569',
        weight: 1.5,
        fillColor: '#94a3b8',
        fillOpacity: 0.65,
      })
        .bindTooltip(`${preset.code} · ${preset.name}`, {direction: 'top'})
        .addTo(refGroup);
    }

    const pinIcon = L.divIcon({
      className: 'posko-pin-picker-icon',
      html: `<div style="width:28px;height:28px;border-radius:9999px;background:#C23B26;border:3px solid #ffffff;box-shadow:0 4px 12px rgba(0,0,0,0.35);display:flex;align-items:center;justify-content:center;color:#ffffff;font-weight:700;font-size:12px;">+</div>`,
      iconSize: [28, 28],
      iconAnchor: [14, 14],
    });

    const marker = L.marker([startLat, startLng], {
      draggable: true,
      icon: pinIcon,
    }).addTo(map);
    markerRef.current = marker;

    const circle = L.circle([startLat, startLng], {
      radius: initialData.radiusMeters || DEFAULT_ATTENDANCE_RADIUS_METERS,
      color: '#C23B26',
      weight: 2,
      fillColor: '#C23B26',
      fillOpacity: 0.14,
    }).addTo(map);
    circleRef.current = circle;

    const applyPickedPoint = (lat: number, lng: number) => {
      const fLat = clampLat(lat);
      const fLng = clampLng(lng);
      setLatText(String(fLat));
      setLngText(String(fLng));
      setLinkedPresetCode(undefined);
      setLinkedExistingPoskoId(undefined);
      setHasInteractedOnMap(true);
      setErrorMsg('');
    };

    marker.on('dragend', () => {
      const pos = marker.getLatLng();
      applyPickedPoint(pos.lat, pos.lng);
    });

    map.on('click', (ev: L.LeafletMouseEvent) => {
      applyPickedPoint(ev.latlng.lat, ev.latlng.lng);
    });

    setTimeout(() => {
      map.invalidateSize();
    }, 120);

    return () => {
      map.remove();
      mapInstanceRef.current = null;
      markerRef.current = null;
      circleRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Keep Leaflet marker + radius circle synchronized with lat/lng/radius inputs
  useEffect(() => {
    if (!validCoords || parsedLat === null || parsedLng === null) return;
    if (markerRef.current) {
      markerRef.current.setLatLng([parsedLat, parsedLng]);
    }
    if (circleRef.current) {
      circleRef.current.setLatLng([parsedLat, parsedLng]);
      circleRef.current.setRadius(Math.max(10, Math.min(10000, radiusMeters || 100)));
    }
  }, [validCoords, parsedLat, parsedLng, radiusMeters]);

  const panMapTo = (lat: number, lng: number, zoom = 14) => {
    if (mapInstanceRef.current) {
      mapInstanceRef.current.setView([lat, lng], zoom, {animate: true});
    }
  };

  const handlePasteCoordPair = () => {
    const parsed = parseCoordPairPaste(coordPasteInput);
    if (!parsed) {
      setErrorMsg('Format koordinat tidak dikenali. Contoh: -6.120000, 106.150300');
      return;
    }
    const la = Number(parsed.lat);
    const ln = Number(parsed.lng);
    if (!Number.isFinite(la) || la < -90 || la > 90 || !Number.isFinite(ln) || ln < -180 || ln > 180) {
      setErrorMsg('Nilai latitude (-90..90) atau longitude (-180..180) di luar jangkauan.');
      return;
    }
    setLatText(String(clampLat(la)));
    setLngText(String(clampLng(ln)));
    setCoordPasteInput('');
    setHasInteractedOnMap(true);
    setErrorMsg('');
    panMapTo(la, ln, 16);
  };

  const handleUseMyLocation = () => {
    if (!navigator.geolocation) {
      setErrorMsg('Browser tidak mendukung akses GPS perangkat.');
      return;
    }
    setLocatingGps(true);
    setErrorMsg('');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const la = clampLat(pos.coords.latitude);
        const ln = clampLng(pos.coords.longitude);
        setLatText(String(la));
        setLngText(String(ln));
        setHasInteractedOnMap(true);
        setLocatingGps(false);
        panMapTo(la, ln, 16);
      },
      () => {
        setLocatingGps(false);
        setErrorMsg('Gagal membaca lokasi GPS saat ini. Pastikan izin lokasi diaktifkan atau klik langsung di peta.');
      },
      {enableHighAccuracy: true, timeout: 8000}
    );
  };

  const handleSelectReference = (key: string) => {
    if (!key) return;
    const found = filteredReferenceOptions.find((o) => o.key === key);
    if (!found) return;
    setCode(found.code);
    setName(found.name);
    setType(found.type);
    setCorridor(found.corridor);
    setLatText(String(clampLat(found.lat)));
    setLngText(String(clampLng(found.lng)));
    setRadiusMeters(found.radiusMeters);
    setLinkedPresetCode(found.source === 'preset' ? found.code : undefined);
    setLinkedExistingPoskoId(found.source === 'existing' ? found.id : undefined);
    setHasInteractedOnMap(true);
    setErrorMsg('');
    panMapTo(found.lat, found.lng, 15);
  };

  const handleConfirm = () => {
    const cleanCode = sanitizeText(code.toUpperCase(), FIELD_LIMITS.codeMax);
    const cleanName = sanitizeText(name, FIELD_LIMITS.nameMax);
    const cleanCorridor = sanitizeText(corridor, FIELD_LIMITS.corridorMax);
    if (cleanCode.length < FIELD_LIMITS.codeMin) {
      setErrorMsg('Kode Pos minimal 2 karakter.');
      return;
    }
    if (cleanName.length < FIELD_LIMITS.nameMin) {
      setErrorMsg('Nama Pos minimal 2 karakter.');
      return;
    }
    if (cleanCorridor.length < FIELD_LIMITS.corridorMin) {
      setErrorMsg('Koridor / alamat lokasi minimal 2 karakter.');
      return;
    }
    if (!validCoords || parsedLat === null || parsedLng === null) {
      setErrorMsg('Koordinat Latitude dan Longitude belum valid.');
      return;
    }
    const cleanRadius = Math.max(
      FIELD_LIMITS.radiusMin,
      Math.min(FIELD_LIMITS.radiusMax, Math.round(Number(radiusMeters) || 100))
    );

    onConfirm({
      id: initialData.id,
      code: cleanCode,
      name: cleanName,
      type,
      corridor: cleanCorridor,
      lat: clampLat(parsedLat),
      lng: clampLng(parsedLng),
      radiusMeters: cleanRadius,
      linkedPresetCode,
      linkedExistingPoskoId,
    });
  };

  return (
    <div
      className="fixed inset-0 z-[60] bg-slate-950/70 backdrop-blur-xs flex items-center justify-center p-2 sm:p-5"
      role="dialog"
      aria-modal="true"
      aria-labelledby="posko-pin-picker-title"
    >
      <div className="bg-white dark:bg-[#1E1E24] border border-slate-200 dark:border-[#2E2E38] rounded-2xl shadow-2xl w-full max-w-5xl max-h-[92vh] flex flex-col overflow-hidden">
        {/* Header */}
        <div className="px-4 sm:px-5 py-3.5 border-b border-slate-200 dark:border-[#2E2E38] flex items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="text-[11px] font-bold uppercase tracking-wider text-[#C23B26] flex items-center gap-1.5">
              <MapPin className="w-3.5 h-3.5" />
              <span>Penitikan Koordinat Posko Baru</span>
            </div>
            <h3
              id="posko-pin-picker-title"
              className="text-sm sm:text-base font-bold text-slate-900 dark:text-stone-100 truncate mt-0.5"
            >
              {name || initialData.rawLocation || 'Lokasi Posko Baru'}
            </h3>
            {initialData.rawLocation && (
              <p className="text-[11px] text-slate-500 dark:text-stone-400 truncate">
                Teks lokasi di dokumen: <span className="font-semibold">{initialData.rawLocation}</span>
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-slate-700 dark:hover:text-stone-200 rounded-lg cursor-pointer shrink-0"
            aria-label="Tutup penitikan peta"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-5 grid grid-cols-1 lg:grid-cols-12 gap-4">
          {/* Left Form & Preset Linker */}
          <div className="lg:col-span-5 space-y-3">
            {errorMsg && (
              <div className="px-3 py-2 bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 rounded-lg text-xs text-rose-800 dark:text-rose-200">
                {errorMsg}
              </div>
            )}

            {/* Quick Link to Existing/Preset Posko */}
            <div className="bg-slate-50 dark:bg-[#18181D] border border-slate-200 dark:border-[#2E2E38] rounded-xl p-3 space-y-2">
              <label className="block text-[11px] font-bold text-slate-700 dark:text-stone-200">
                Cocokkan ke Titik Pos Banten / Tersimpan (Opsional)
              </label>
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={presetSearch}
                  onChange={(e) => setPresetSearch(e.target.value)}
                  placeholder="Filter preset atau posko tersimpan..."
                  className="w-full pl-8 pr-2.5 py-1.5 text-xs bg-white dark:bg-[#1E1E24] border border-slate-300 dark:border-[#3A3A47] rounded-lg"
                />
              </div>
              <select
                value=""
                onChange={(e) => handleSelectReference(e.target.value)}
                className="w-full px-2.5 py-1.5 text-xs bg-white dark:bg-[#1E1E24] border border-slate-300 dark:border-[#3A3A47] rounded-lg"
              >
                <option value="">
                  -- Pilih untuk snap ke titik yang sudah ada ({filteredReferenceOptions.length}) --
                </option>
                {filteredReferenceOptions.map((item) => (
                  <option key={item.key} value={item.key}>
                    {item.source === 'existing' ? '[Tersimpan] ' : '[Preset] '}
                    {item.code} — {item.name}
                  </option>
                ))}
              </select>
            </div>

            {/* Detail Posko Fields */}
            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="block text-[11px] font-semibold text-slate-700 dark:text-stone-300 mb-1">
                  Kode Pos <span className="text-rose-600">*</span>
                </label>
                <input
                  type="text"
                  value={code}
                  onChange={(e) => setCode(e.target.value)}
                  maxLength={FIELD_LIMITS.codeMax}
                  className="w-full px-2.5 py-1.5 text-xs bg-white dark:bg-[#1E1E24] border border-slate-300 dark:border-[#3A3A47] rounded-lg font-mono uppercase"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-700 dark:text-stone-300 mb-1">
                  Tipe Posko
                </label>
                <select
                  value={type}
                  onChange={(e) => setType(e.target.value as PoskoType)}
                  className="w-full px-2.5 py-1.5 text-xs bg-white dark:bg-[#1E1E24] border border-slate-300 dark:border-[#3A3A47] rounded-lg"
                >
                  {POSKO_TYPE_OPTIONS.map((opt) => (
                    <option key={opt} value={opt}>
                      {opt}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-slate-700 dark:text-stone-300 mb-1">
                Nama Posko <span className="text-rose-600">*</span>
              </label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                maxLength={FIELD_LIMITS.nameMax}
                className="w-full px-2.5 py-1.5 text-xs bg-white dark:bg-[#1E1E24] border border-slate-300 dark:border-[#3A3A47] rounded-lg"
              />
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-slate-700 dark:text-stone-300 mb-1">
                Koridor / Alamat Lokasi <span className="text-rose-600">*</span>
              </label>
              <input
                type="text"
                value={corridor}
                onChange={(e) => setCorridor(e.target.value)}
                maxLength={FIELD_LIMITS.corridorMax}
                className="w-full px-2.5 py-1.5 text-xs bg-white dark:bg-[#1E1E24] border border-slate-300 dark:border-[#3A3A47] rounded-lg"
              />
            </div>

            {/* Coordinates + Paste Google Maps Pair */}
            <div className="bg-[#FAF7F2] dark:bg-[#18181D] border border-slate-200 dark:border-[#2E2E38] rounded-xl p-3 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-bold text-slate-800 dark:text-stone-100 inline-flex items-center gap-1">
                  <Crosshair className="w-3.5 h-3.5 text-[#C23B26]" />
                  <span>Koordinat Titik Pos</span>
                </span>
                <button
                  type="button"
                  onClick={handleUseMyLocation}
                  disabled={locatingGps}
                  className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-semibold text-slate-700 dark:text-stone-200 bg-white dark:bg-[#23232C] border border-slate-300 dark:border-[#3A3A47] hover:bg-slate-100 rounded-md cursor-pointer"
                >
                  <LocateFixed className="w-3 h-3 text-[#C23B26]" />
                  <span>{locatingGps ? 'Mencari GPS...' : 'GPS Saya'}</span>
                </button>
              </div>

              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label className="block text-[10px] font-semibold text-slate-600 dark:text-stone-400 mb-0.5">
                    Latitude
                  </label>
                  <input
                    type="text"
                    value={latText}
                    onChange={(e) => {
                      setLatText(e.target.value);
                      setHasInteractedOnMap(true);
                    }}
                    onBlur={() => {
                      if (validCoords && parsedLat !== null && parsedLng !== null) {
                        panMapTo(parsedLat, parsedLng, 15);
                      }
                    }}
                    className="w-full px-2 py-1 text-xs bg-white dark:bg-[#1E1E24] border border-slate-300 dark:border-[#3A3A47] rounded font-mono tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-semibold text-slate-600 dark:text-stone-400 mb-0.5">
                    Longitude
                  </label>
                  <input
                    type="text"
                    value={lngText}
                    onChange={(e) => {
                      setLngText(e.target.value);
                      setHasInteractedOnMap(true);
                    }}
                    onBlur={() => {
                      if (validCoords && parsedLat !== null && parsedLng !== null) {
                        panMapTo(parsedLat, parsedLng, 15);
                      }
                    }}
                    className="w-full px-2 py-1 text-xs bg-white dark:bg-[#1E1E24] border border-slate-300 dark:border-[#3A3A47] rounded font-mono tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-semibold text-slate-600 dark:text-stone-400 mb-0.5">
                    Radius (m)
                  </label>
                  <input
                    type="number"
                    min={FIELD_LIMITS.radiusMin}
                    max={FIELD_LIMITS.radiusMax}
                    value={radiusMeters}
                    onChange={(e) => setRadiusMeters(Number(e.target.value) || 100)}
                    className="w-full px-2 py-1 text-xs bg-white dark:bg-[#1E1E24] border border-slate-300 dark:border-[#3A3A47] rounded tabular-nums"
                  />
                </div>
              </div>

              <div className="flex items-center gap-1.5">
                <input
                  type="text"
                  value={coordPasteInput}
                  onChange={(e) => setCoordPasteInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handlePasteCoordPair();
                    }
                  }}
                  placeholder="Tempel koordinat Google Maps: -6.120000, 106.150300"
                  className="flex-1 min-w-0 px-2.5 py-1 text-[11px] bg-white dark:bg-[#1E1E24] border border-slate-300 dark:border-[#3A3A47] rounded font-mono"
                />
                <button
                  type="button"
                  onClick={handlePasteCoordPair}
                  className="px-2.5 py-1 text-[11px] font-semibold text-slate-700 dark:text-stone-200 bg-white dark:bg-[#23232C] border border-slate-300 dark:border-[#3A3A47] hover:bg-slate-100 rounded cursor-pointer shrink-0"
                >
                  Pakai
                </button>
              </div>

              {boundsWarning && (
                <div className="flex items-start gap-1.5 text-[11px] text-amber-800 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 rounded p-2">
                  <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                  <span>{boundsWarning}</span>
                </div>
              )}
            </div>
          </div>

          {/* Right Interactive Leaflet Map */}
          <div className="lg:col-span-7 flex flex-col gap-2">
            <div className="flex flex-wrap items-center justify-between gap-1.5">
              <div className="text-[11px] font-semibold text-slate-600 dark:text-stone-300 inline-flex items-center gap-1">
                <Navigation className="w-3.5 h-3.5 text-[#C23B26]" />
                <span>Klik peta atau seret pin merah untuk menentukan titik lokasi Posko</span>
              </div>
              {!hasInteractedOnMap && (
                <span className="text-[10px] font-semibold text-amber-700 dark:text-amber-300 bg-amber-100 dark:bg-amber-900/40 px-2 py-0.5 rounded">
                  Posisi perkiraan wilayah — klik peta untuk presisi
                </span>
              )}
            </div>

            {/* Quick Area Focus Bar */}
            <div className="flex flex-wrap gap-1">
              {BANTEN_QUICK_AREAS.map((area) => (
                <button
                  key={area.label}
                  type="button"
                  onClick={() => panMapTo(area.lat, area.lng, area.zoom)}
                  className="px-2 py-1 text-[11px] font-medium text-slate-700 dark:text-stone-200 bg-slate-100 dark:bg-[#262630] hover:bg-slate-200 dark:hover:bg-[#32323E] rounded cursor-pointer transition-colors"
                >
                  {area.label}
                </button>
              ))}
            </div>

            <div className="relative flex-1 min-h-[300px] sm:min-h-[360px] rounded-xl overflow-hidden border border-slate-300 dark:border-[#3A3A47]">
              <div ref={mapContainerRef} className="w-full h-full min-h-[300px] sm:min-h-[360px]" />
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="px-4 sm:px-5 py-3 border-t border-slate-200 dark:border-[#2E2E38] bg-slate-50/70 dark:bg-[#18181D] flex flex-wrap items-center justify-between gap-3">
          <div className="text-xs text-slate-600 dark:text-stone-400 font-mono tabular-nums">
            {validCoords && parsedLat !== null && parsedLng !== null
              ? `Titik dipilih: ${parsedLat.toFixed(6)}, ${parsedLng.toFixed(6)} · Radius ${radiusMeters} m`
              : 'Koordinat belum valid'}
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-3.5 py-2 text-xs font-semibold text-slate-700 dark:text-stone-300 bg-white dark:bg-[#23232C] border border-slate-300 dark:border-[#3A3A47] rounded-lg cursor-pointer"
            >
              Batal
            </button>
            <button
              type="button"
              onClick={handleConfirm}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#C23B26] hover:bg-[#A6311E] rounded-lg cursor-pointer"
            >
              <Check className="w-4 h-4" />
              <span>Simpan Titik Posko</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
