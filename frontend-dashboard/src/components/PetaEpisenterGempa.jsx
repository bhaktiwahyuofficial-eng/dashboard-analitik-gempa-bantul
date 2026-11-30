import React, { useCallback, useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import {
  Map as MapIcon,
  RefreshCw,
  Info,
  AlertTriangle,
  Radio,
  MapPin,
  Clock,
  Waves,
} from 'lucide-react';

// Pusat peta tetap berada di Kabupaten Bantul.
// Peta bukan peta risiko dan tidak menyimpulkan wilayah aman/tidak aman.
const BANTUL_CENTER = [-7.8856, 110.3296];
const BMKG_URL = 'https://data.bmkg.go.id/DataMKG/TEWS/autogempa.json';
const BMKG_BASE_URL = 'https://data.bmkg.go.id/DataMKG/TEWS/';

function isDiyOrBantulMentioned(wilayah = '') {
  const text = String(wilayah).toLowerCase();
  return [
    /\bbantul\b/,
    /\byogyakarta\b/,
    /\bd\.?\s*i\.?\s*y\.?\b/,
    /\bsleman\b/,
    /kulon\s*progo/,
    /gunungkidul/,
    /\bgk\b/,
  ].some((pattern) => pattern.test(text));
}

function parseCoordinates(value) {
  if (typeof value !== 'string') return null;
  const parts = value.split(',').map((part) => Number(part.trim()));
  if (parts.length < 2) return null;

  const [lat, lng] = parts;
  if (
    !Number.isFinite(lat) ||
    !Number.isFinite(lng) ||
    lat < -90 ||
    lat > 90 ||
    lng < -180 ||
    lng > 180
  ) {
    return null;
  }

  return [lat, lng];
}

function getTsunamiMessage(value) {
  const sourceText = String(value ?? '').trim();
  const normalized = sourceText.toLowerCase();

  if (normalized.includes('tsunami')) {
    if (normalized.includes('tidak berpotensi')) {
      return {
        type: 'neutral',
        title: 'Informasi potensi tsunami BMKG',
        message: sourceText,
      };
    }

    if (normalized.includes('berpotensi tsunami')) {
      return {
        type: 'warning',
        title: 'Keterangan potensi tsunami BMKG',
        message: sourceText,
      };
    }

    return {
      type: 'neutral',
      title: 'Keterangan terkait tsunami dari BMKG',
      message: sourceText,
    };
  }

  return {
    type: 'neutral',
    title: 'Keterangan BMKG',
    message: sourceText
      ? `${sourceText} — feed ini tidak memuat pernyataan potensi tsunami secara eksplisit.`
      : 'Feed gempa terkini ini tidak menyediakan keterangan potensi tsunami secara eksplisit.',
  };
}

function formatWibTime(date = new Date()) {
  return new Intl.DateTimeFormat('id-ID', {
    timeZone: 'Asia/Jakarta',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  }).format(date);
}

export default function PetaEpisenterGempa() {
  const mapRef = useRef(null);
  const mapInstanceRef = useRef(null);
  const layerGroupRef = useRef(null);

  const [gempa, setGempa] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [lastUpdated, setLastUpdated] = useState('');

  const fetchGempaBantul = useCallback(async () => {
    setLoading(true);
    setError('');

    try {
      const response = await fetch(BMKG_URL, {
        headers: { Accept: 'application/json' },
      });

      if (!response.ok) {
        throw new Error(`BMKG merespons dengan status ${response.status}`);
      }

      const data = await response.json();
      const latest = data?.Infogempa?.gempa;

      if (!latest || !latest.Wilayah) {
        throw new Error('Data gempa terkini tidak ditemukan pada respons BMKG.');
      }

      setGempa(latest);
      setLastUpdated(formatWibTime());
    } catch (err) {
      console.error('Gagal mengambil data gempa BMKG:', err);
      setError(
        'Data gempa terkini BMKG gagal diperbarui. Informasi sebelumnya, jika ada, tetap ditampilkan dan tidak dianggap sebagai data terbaru.'
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchGempaBantul();

    const intervalId = window.setInterval(() => {
      fetchGempaBantul();
    }, 120000);

    return () => window.clearInterval(intervalId);
  }, [fetchGempaBantul]);

  // Inisialisasi dan pembersihan peta Leaflet.
  useEffect(() => {
    if (!mapRef.current || mapInstanceRef.current) return undefined;

    const map = L.map(mapRef.current, {
      center: BANTUL_CENTER,
      zoom: 11,
      zoomControl: false,
    });

    L.control.zoom({ position: 'topright' }).addTo(map);

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
      maxZoom: 18,
    }).addTo(map);

    mapInstanceRef.current = map;
    layerGroupRef.current = L.layerGroup().addTo(map);

    // Leaflet terkadang menghitung ukuran terlalu dini saat berada dalam layout responsif.
    const resizeTimer = window.setTimeout(() => map.invalidateSize(), 100);

    return () => {
      window.clearTimeout(resizeTimer);
      map.remove();
      mapInstanceRef.current = null;
      layerGroupRef.current = null;
    };
  }, []);

  const localMention = isDiyOrBantulMentioned(gempa?.Wilayah ?? '');
  const tsunamiInfo = getTsunamiMessage(gempa?.Potensi);

  // Marker hanya ditambahkan bila teks wilayah pada laporan menyebut DIY/Bantul
  // dan koordinat yang diberikan BMKG valid. Ini bukan klasifikasi dampak/risiko.
  useEffect(() => {
    const map = mapInstanceRef.current;
    const layerGroup = layerGroupRef.current;
    if (!map || !layerGroup) return;

    layerGroup.clearLayers();

    if (!gempa) {
      map.setView(BANTUL_CENTER, 11);
      return;
    }

    if (!localMention) {
      map.flyTo(BANTUL_CENTER, 11, { duration: 0.8 });
      return;
    }

    const coords = parseCoordinates(gempa.Coordinates);
    if (!coords) {
      map.flyTo(BANTUL_CENTER, 11, { duration: 0.8 });
      return;
    }

    const modernIcon = L.divIcon({
      className: 'custom-modern-epicenter',
      html: `
        <div style="position:relative;width:36px;height:36px;display:flex;align-items:center;justify-content:center;">
          <svg width="36" height="36" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" style="filter:drop-shadow(0 4px 6px rgba(0,0,0,0.3));">
            <path d="M12 2C8.13 2 5 5.13 5 9C5 14.25 12 22 12 22C12 22 19 14.25 19 9C19 5.13 15.87 2 12 2Z" fill="#f97316" stroke="#ffffff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
            <circle cx="12" cy="9" r="3.2" fill="#ffffff" />
          </svg>
        </div>
      `,
      iconSize: [36, 36],
      iconAnchor: [18, 36],
      popupAnchor: [0, -34],
    });

    const marker = L.marker(coords, { icon: modernIcon });

    // Gunakan elemen DOM dan textContent untuk menampilkan teks sumber dengan aman.
    const popup = document.createElement('div');
    const title = document.createElement('strong');
    title.textContent = 'Laporan gempa BMKG yang menyebut DIY/Bantul';
    const detail = document.createElement('div');
    detail.textContent = `M ${gempa.Magnitude ?? '—'} — ${gempa.Wilayah}`;
    popup.append(title, detail);

    marker.bindPopup(popup);
    layerGroup.addLayer(marker);
    map.flyTo(coords, 11, { duration: 1.0 });
  }, [gempa, localMention]);

  const shakemapPath = String(gempa?.Shakemap ?? '').trim();
  const shakemapUrl = !shakemapPath
    ? null
    : /^https?:\/\//i.test(shakemapPath)
      ? shakemapPath
      : /^\/?DataMKG\//i.test(shakemapPath)
        ? `https://data.bmkg.go.id/${shakemapPath.replace(/^\/+/, '')}`
        : new URL(shakemapPath.replace(/^\/+/, ''), BMKG_BASE_URL).toString();

  const hasTsunamiWarning = tsunamiInfo.type === 'warning';

  return (
    <section className="space-y-4 rounded-2xl border border-[#E6D597] bg-[#FFF6CF] p-4 shadow-sm sm:p-6">
      <div className="flex flex-col gap-3 border-b border-[#E6D597] pb-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex min-w-0 items-start gap-3">
          <div className="shrink-0 rounded-xl border border-[#E6D597] bg-[#F6E9AE] p-2.5 text-[#4282aa]">
            <MapIcon className="h-5 w-5" aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <h3 className="text-sm font-extrabold tracking-tight text-slate-900 sm:text-base">
              Peta Pemantauan Episenter Gempa
            </h3>
            <p className="mt-1 text-xs leading-relaxed text-slate-500">
              Peta berpusat di Kabupaten Bantul. Penanda muncul jika teks wilayah
              dan koordinat pada laporan gempa terkini BMKG menunjukkan area DIY/Bantul.
            </p>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-2 self-start sm:self-center">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-[#E6D597] bg-[#FBEFB8] px-2.5 py-1.5 text-[10px] font-semibold text-slate-600">
            <Radio className="h-3.5 w-3.5 text-emerald-600" aria-hidden="true" />
            BMKG TEWS
          </span>
          <button
            type="button"
            onClick={fetchGempaBantul}
            disabled={loading}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#E6D597] px-3 py-2 text-xs font-semibold text-slate-600 transition-colors hover:border-[#D7C66F] hover:bg-[#F6E9AE] hover:text-[#356d8d] disabled:cursor-not-allowed disabled:opacity-60"
          >
            <RefreshCw
              className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`}
              aria-hidden="true"
            />
            {loading ? 'Memuat…' : 'Perbarui peta'}
          </button>
        </div>
      </div>

      {error && (
        <div
          role="status"
          className="flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs leading-relaxed text-amber-900"
        >
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" aria-hidden="true" />
          <span>{error}</span>
        </div>
      )}

      <div className="relative z-0 h-[340px] w-full overflow-hidden rounded-2xl border border-[#E6D597] bg-[#F1E1A0] shadow-inner sm:h-[400px]">
        <div ref={mapRef} className="h-full w-full" aria-label="Peta yang berpusat di Kabupaten Bantul" />

        {!gempa && !loading && (
          <div className="absolute inset-x-4 bottom-4 z-[1000] rounded-xl border border-[#E6D597] bg-[#FFF6CF]/95 p-3 text-xs text-slate-700 shadow-lg backdrop-blur">
            Data gempa terkini belum tersedia. Peta tetap menunjukkan area pemantauan Kabupaten Bantul tanpa menyimpulkan kondisi aman atau berbahaya.
          </div>
        )}

        {gempa && (
          <div className="absolute bottom-3 left-3 right-3 z-[1000] space-y-2 sm:bottom-4 sm:left-4 sm:right-auto sm:max-w-md">
            <div className="rounded-xl border border-[#365f78]/80 bg-[#17384e]/95 p-3.5 text-white shadow-xl backdrop-blur-md">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span
                  className={`inline-flex items-center gap-1.5 text-[10px] font-extrabold uppercase tracking-wider ${
                    localMention ? 'text-amber-300' : 'text-[#ffeda3]'
                  }`}
                >
                  {localMention ? (
                    <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
                  ) : (
                    <Info className="h-3.5 w-3.5" aria-hidden="true" />
                  )}
                  {localMention
                    ? 'Laporan menyebut DIY/Bantul'
                    : 'Gempa nasional terkini'}
                </span>
                <span className="rounded-md bg-[#315f78] px-2 py-1 font-mono text-[10px] text-slate-300">
                  {lastUpdated ? `Diambil ${lastUpdated} WIB` : 'Data BMKG'}
                </span>
              </div>

              <p className="mt-2 text-xs font-medium leading-relaxed text-slate-100">
                {`M ${gempa.Magnitude ?? '—'} — ${gempa.Wilayah}`}
              </p>

              <p className="mt-2 text-[11px] leading-relaxed text-slate-300">
  {localMention
    ? 'Lokasi gempa teridentifikasi di wilayah DIY/Bantul berdasarkan informasi wilayah pada laporan BMKG. Informasi ini merupakan penanda lokasi, bukan penilaian risiko wilayah.'
    : 'Gempa terbaru tercatat di luar wilayah DIY/Bantul. Informasi ini merupakan pembaruan nasional dan tidak secara langsung menggambarkan kondisi gempa di Kabupaten Bantul.'}
</p>
            </div>
          </div>
        )}
      </div>

      {gempa && (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div className="rounded-xl border border-[#E6D597] bg-[#FBEFB8] p-3">
            <div className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-wider text-slate-500">
              <Clock className="h-3.5 w-3.5 text-[#4282aa]" aria-hidden="true" />
              Waktu kejadian menurut BMKG
            </div>
            <p className="mt-1 text-sm font-semibold text-slate-800">
              {[gempa.Tanggal, gempa.Jam].filter(Boolean).join(' — ') || 'Tidak tersedia'}
            </p>
          </div>

          <div
            className={`rounded-xl border p-3 ${
              hasTsunamiWarning
                ? 'border-amber-200 bg-amber-50'
                : 'border-[#E6D597] bg-[#FBEFB8]'
            }`}
          >
            <div className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-wider text-slate-500">
              <Waves
                className={`h-3.5 w-3.5 ${hasTsunamiWarning ? 'text-amber-600' : 'text-slate-500'}`}
                aria-hidden="true"
              />
              {tsunamiInfo.title}
            </div>
            <p className="mt-1 text-xs leading-relaxed text-slate-700">
              {tsunamiInfo.message}
            </p>
          </div>
        </div>
      )}

      <div className="flex flex-col gap-1 border-t border-[#E6D597] pt-3 text-[10px] leading-relaxed text-slate-500 sm:flex-row sm:items-center sm:justify-between">
        <span>Sumber kejadian: BMKG TEWS. Peta dasar © OpenStreetMap contributors.</span>
        <span>Waktu pengambilan data: {lastUpdated ? `${lastUpdated} WIB` : 'belum tersedia'}</span>
      </div>
    </section>
  );
}
