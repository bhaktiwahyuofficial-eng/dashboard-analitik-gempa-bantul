import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  Clock,
  MapPin,
  Waves,
  Radio,
  RefreshCw,
  AlertTriangle,
  Compass,
  Eye,
  CheckCircle2,
  ShieldAlert,
  Activity,
} from 'lucide-react';

const BMKG_LATEST_URL = 'https://data.bmkg.go.id/DataMKG/TEWS/autogempa.json';
const BMKG_BASE_URL = 'https://data.bmkg.go.id/DataMKG/TEWS/';

/**
 * Mengurai format Dirasakan BMKG yang umumnya berupa teks seperti:
 * "II-III Leuwiliang, III Bogor, II Jakarta".
 * Jika formatnya tidak dikenali, UI tetap menampilkan teks asli BMKG.
 */
function parseFeltReports(value) {
  if (!value || typeof value !== 'string') return [];

  const text = value.trim();
  if (!text || /^(tidak dirasakan|tidak ada laporan|nihil|-)$/i.test(text)) {
    return [];
  }

  const roman = '(?:VIII|VII|VI|IV|V|III|II|IX|X|I)';
  const pattern = new RegExp(`^(${roman}(?:\\s*[-–]\\s*${roman})?)\\s+(.+)$`, 'i');

  return text
    .split(',')
    .map((part) => part.trim())
    .filter(Boolean)
    .map((part) => {
      const match = part.match(pattern);
      if (!match) return null;
      return {
        mmi: match[1].replace(/\s+/g, '').replace(/–/g, '-').toUpperCase(),
        region: match[2].trim(),
      };
    })
    .filter(Boolean);
}

function getMagnitudeBadge(magnitudeValue) {
  const magnitude = Number.parseFloat(magnitudeValue);
  if (!Number.isFinite(magnitude)) {
    return {
      bg: 'bg-[#f4f7f7]',
      text: 'text-white',
      ring: 'ring-slate-300',
      label: 'Magnitudo tidak tersedia',
    };
  }

  // Ini hanya kelompok magnitudo, bukan penilaian risiko wilayah.
  if (magnitude >= 6) {
    return {
      bg: 'bg-red-600',
      text: 'text-white',
      ring: 'ring-red-300',
      label: 'Magnitudo ≥ 6.0',
    };
  }
  if (magnitude >= 5) {
    return {
      bg: 'bg-orange-500',
      text: 'text-white',
      ring: 'ring-orange-300',
      label: 'Magnitudo 5.0–5.9',
    };
  }
  if (magnitude >= 4) {
    return {
      bg: 'bg-[#c6a335]',
      text: 'text-white',
      ring: 'ring-amber-200',
      label: 'Magnitudo 4.0–4.9',
    };
  }
  return {
    bg: 'bg-[#4282aa]',
    text: 'text-white',
    ring: 'ring-[#bed5e1]',
    label: 'Magnitudo < 4.0',
  };
}

function getTsunamiStatus(potensiValue) {
  const text = String(potensiValue ?? '').trim();
  if (!text) {
    return {
      label: 'Informasi potensi tsunami tidak tersedia dari respons ini.',
      isPotential: false,
      isUnknown: true,
    };
  }

  const lower = text.toLowerCase();
  const explicitlyNoPotential = /tidak\s+berpotensi\s+tsunami|tidak\s+ada\s+potensi\s+tsunami|tidak\s+berpeluang\s+tsunami/.test(lower);
  const explicitlyPotential = /(?:berpotensi|berpeluang|peringatan)\s+(?:terjadi\s+)?tsunami/.test(lower);

  if (explicitlyNoPotential) {
    return { label: text, isPotential: false, isUnknown: false };
  }
  if (explicitlyPotential) {
    return { label: text, isPotential: true, isUnknown: false };
  }

  // Jangan menampilkan status hijau/merah jika teks sumber tidak benar-benar
  // menyatakan ada atau tidak ada potensi tsunami.
  return {
    label: text,
    isPotential: false,
    isUnknown: true,
  };
}

export default function WidgetGempaTerkini() {
  const [gempa, setGempa] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [lastFetchedAt, setLastFetchedAt] = useState('');

  const fetchGempaData = useCallback(async () => {
    setLoading(true);
    setError(null);

    try {
      const response = await fetch(BMKG_LATEST_URL, {
        headers: { Accept: 'application/json' },
        cache: 'no-store',
      });
      if (!response.ok) throw new Error(`BMKG merespons HTTP ${response.status}`);

      const data = await response.json();
      const infoGempa = data?.Infogempa?.gempa;
      if (!infoGempa || typeof infoGempa !== 'object') {
        throw new Error('Format respons gempa BMKG tidak dikenali');
      }

      setGempa(infoGempa);
      setLastFetchedAt(
        new Date().toLocaleTimeString('id-ID', {
          hour: '2-digit',
          minute: '2-digit',
          second: '2-digit',
          timeZone: 'Asia/Jakarta',
        })
      );
    } catch (err) {
      console.error('Error fetching BMKG data:', err);
      setError(
        'Gagal memuat data terbaru dari BMKG. Jika data lama masih terlihat, data tersebut belum tentu merupakan pembaruan terbaru.'
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchGempaData();
    const interval = setInterval(fetchGempaData, 120000);
    return () => clearInterval(interval);
  }, [fetchGempaData]);

  const badgeStyle = useMemo(
    () => (gempa ? getMagnitudeBadge(gempa.Magnitude) : null),
    [gempa]
  );
  const feltReports = useMemo(
    () => parseFeltReports(gempa?.Dirasakan),
    [gempa?.Dirasakan]
  );
  const tsunamiStatus = useMemo(
    () => getTsunamiStatus(gempa?.Potensi),
    [gempa?.Potensi]
  );
  const shakemapPath = String(gempa?.Shakemap ?? '').trim();
  const shakemapUrl = shakemapPath && shakemapPath !== '-'
    ? `${BMKG_BASE_URL}${shakemapPath.replace(/^\/+/, '')}`
    : null;

  if (loading && !gempa) {
    return (
      <div className="bg-[#fff6cf] p-6 rounded-2xl border border-[#e6d597] shadow-[0_12px_30px_rgba(36,79,104,0.08)] animate-pulse space-y-4">
        <div className="flex justify-between items-center border-b border-[#e6d597] pb-3">
          <div className="h-6 bg-[#f0df9a] rounded w-1/3" />
          <div className="h-5 bg-[#f0df9a] rounded w-1/6" />
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="md:col-span-2 space-y-4">
            <div className="h-24 bg-[#f0df9a] rounded-xl" />
            <div className="grid grid-cols-2 gap-3">
              <div className="h-16 bg-[#f4e8b5] rounded-xl" />
              <div className="h-16 bg-[#f4e8b5] rounded-xl" />
            </div>
          </div>
          <div className="h-48 bg-[#f0df9a] rounded-xl" />
        </div>
      </div>
    );
  }

  return (
    <div className="bg-[#fff6cf] p-6 rounded-2xl border border-[#e6d597] shadow-[0_12px_30px_rgba(36,79,104,0.08)] border-t-4 border-t-[#4282aa] space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[#e6d597] pb-3">
        <div className="flex items-center gap-2.5">
          <div className="relative">
            <div className="p-2 bg-[#fbe8a1] text-[#244f68] rounded-xl border border-[#e6d597]">
              <Radio className="w-5 h-5 animate-pulse" />
            </div>
            <span className="absolute -top-1 -right-1 flex h-3 w-3">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[#d7b94d] opacity-65" />
              <span className="relative inline-flex rounded-full h-3 w-3 bg-[#4282aa]" />
            </span>
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h3 className="font-bold text-[#19384c] text-sm sm:text-base tracking-wide uppercase">
                Guncangan Gempa Bumi Nasional (BMKG)
              </h3>

            </div>
            <p className="text-xs text-[#60798a] font-medium">
              Sumber: BMKG — data kejadian gempa terkini
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 self-start sm:self-auto">
          <span className="text-xs text-[#6f8494] font-medium hidden sm:inline">
            Diakses: <span className="text-[#19384c] font-bold">{lastFetchedAt || '—'} WIB</span>
          </span>
          <button
            onClick={fetchGempaData}
            disabled={loading}
            title="Ambil ulang data dari BMKG"
            className="p-2 text-[#244f68] hover:text-[#19384c] hover:bg-[#ffeda3] rounded-xl border border-[#e6d597] hover:border-[#d5b94f] transition-all flex items-center gap-1.5 text-xs font-semibold disabled:opacity-60"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin text-[#4282aa]' : ''}`} />
            <span className="hidden sm:inline">Refresh</span>
          </button>
        </div>
      </div>

      {error && (
        <div className="p-3 bg-[#fbe9a6] border border-[#dec56f] rounded-xl text-[#5d4e20] text-xs flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 text-[#7b6320] shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {gempa && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
          <div className="lg:col-span-7 flex flex-col justify-between space-y-4">
            <div className="flex flex-wrap sm:flex-nowrap items-center gap-4 sm:gap-5 p-4 sm:p-5 bg-gradient-to-br from-[#19384c] via-[#285b76] to-[#244f68] rounded-2xl text-white shadow-[0_12px_28px_rgba(25,56,76,0.18)] relative overflow-hidden">
              <div aria-hidden="true" className="absolute -top-10 right-4 h-40 w-40 rounded-full bg-[#ffeda3]/[0.07] blur-3xl" />
              {/* Metrik magnitudo terintegrasi dengan panel, bukan badge tempelan */}
              <div className="relative shrink-0 w-full sm:w-auto sm:min-w-[136px] sm:pr-5 sm:border-r sm:border-[#ffeda3]/25 border-b border-white/10 pb-3 sm:pb-0 sm:border-b-0">
                <div className="flex items-center gap-2 text-[10px] uppercase font-extrabold tracking-[0.18em] text-[#d8e7ed]">
                  <span className="inline-block h-1.5 w-1.5 rounded-full bg-[#ffeda3]" />
                  Magnitudo
                </div>
                <div className="mt-1.5 flex items-baseline gap-1.5 leading-none">
                  <span className="text-base font-bold text-[#ffeda3]">M</span>
                  <span className="text-5xl sm:text-[3.4rem] font-black tracking-[-0.055em] text-[#ffeda3] drop-shadow-sm">
                    {gempa.Magnitude ?? '—'}
                  </span>
                </div>
                <div className="mt-2 inline-flex max-w-full items-center rounded-full border border-white/15 bg-white/10 px-2.5 py-1 text-[10px] font-semibold tracking-wide text-white/90">
                  {badgeStyle.label}
                </div>
              </div>

              <div className="space-y-1.5 z-10">
                <div className="flex items-center gap-2 text-[#8cc4df] text-xs font-bold">
                  <Clock className="w-3.5 h-3.5" />
                  <span>{gempa.Tanggal ?? 'Tanggal tidak tersedia'} - {gempa.Jam ?? 'Jam tidak tersedia'}</span>
                </div>
                <h4 className="font-extrabold text-base sm:text-lg text-slate-100 leading-snug">
                  {gempa.Wilayah ?? 'Wilayah tidak tersedia'}
                </h4>
                <div className="flex items-center gap-1.5 text-xs text-slate-300">
                  <Compass className="w-3.5 h-3.5 text-[#8cc4df]" />
                  <span>
                    Koordinat: <strong className="text-white font-mono">{gempa.Coordinates ?? '—'}</strong>
                    {' '}({gempa.Lintang ?? '—'}, {gempa.Bujur ?? '—'})
                  </span>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              <div className="p-3 bg-[#fff0ba] rounded-xl border border-[#e6d597]">
                <span className="text-[11px] font-bold text-[#6f8494] uppercase tracking-wider block">Kedalaman</span>
                <span className="text-sm sm:text-base font-black text-[#19384c] flex items-center gap-1.5 mt-0.5">
                  <Waves className="w-4 h-4 text-[#4282aa]" />
                  {gempa.Kedalaman ?? '—'}
                </span>
              </div>

              <div className="p-3 bg-[#fff0ba] rounded-xl border border-[#e6d597] col-span-2 sm:col-span-2">
                <span className="text-[11px] font-bold text-[#6f8494] uppercase tracking-wider block">
                  Intensitas yang dilaporkan (MMI)
                </span>
                {feltReports.length > 0 ? (
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {feltReports.map((report, index) => (
                      <span
                        key={`${report.mmi}-${report.region}-${index}`}
                        className="group inline-flex max-w-full items-center gap-2 rounded-full border border-[#244f68]/15 bg-[#ffeda3] py-1 pl-1 pr-3 text-xs text-[#244f68] shadow-[0_1px_2px_rgba(36,79,104,0.04)] transition-colors hover:border-[#4282aa]/45 hover:bg-[#ffe27a]"
                        title={`Intensitas MMI ${report.mmi} di ${report.region}`}
                      >
                        <span className="inline-flex shrink-0 items-center rounded-full bg-[#244f68] px-2.5 py-1 font-extrabold tracking-wide text-[#ffeda3]">
                          MMI {report.mmi}
                        </span>
                        <span className="min-w-0 truncate font-semibold">{report.region}</span>
                      </span>
                    ))}
                  </div>
                ) : (
  <span className="inline-flex items-center mt-1.5 rounded-full border border-[#e6d597] bg-[#fff6cf] px-3 py-1.5 text-xs sm:text-sm font-bold text-[#244f68] gap-1.5">
    <Eye className="w-4 h-4 text-[#4282aa] shrink-0" />
    {gempa.Dirasakan &&
    !['-', '—', '–', 'n/a', 'null'].includes(
      String(gempa.Dirasakan).trim().toLowerCase()
    )
      ? gempa.Dirasakan
      : 'Belum Terverifikasi'}
  </span>
)}
                <p className="mt-2 text-[10px] leading-relaxed text-[#60798a]">
                  MMI di atas adalah laporan wilayah yang merasakan kejadian gempa terkini, bukan skor risiko historis bulanan.
                </p>
              </div>
            </div>

            <div className={`p-3.5 rounded-xl border flex items-center gap-3 ${
              tsunamiStatus.isPotential
                ? 'bg-[#ffe1d9] border-[#eeb3a4] text-[#7e3025]'
                : tsunamiStatus.isUnknown
                  ? 'bg-[#fff0ba] border-[#e6d597] text-[#19384c]'
                  : 'bg-[#e7f0cb] border-[#c7d8a0] text-[#315c43]'
            }`}>
              {tsunamiStatus.isPotential ? (
                <ShieldAlert className="w-5 h-5 text-red-600 shrink-0" />
              ) : tsunamiStatus.isUnknown ? (
                <AlertTriangle className="w-5 h-5 text-[#80671f] shrink-0" />
              ) : (
                <CheckCircle2 className="w-5 h-5 text-[#376d4c] shrink-0" />
              )}
              <div>
                <span className="text-xs font-black uppercase tracking-wider block">Informasi Potensi Tsunami BMKG</span>
                <span className="text-xs font-bold">{tsunamiStatus.label}</span>
              </div>
            </div>
          </div>

          <div className="lg:col-span-5 flex flex-col justify-between bg-[#244f68] rounded-2xl p-3 text-white border border-[#426f86] shadow-[0_12px_28px_rgba(25,56,76,0.14)]">
            <div className="flex justify-between items-center mb-2 px-1">
              <span className="text-xs font-bold tracking-wide uppercase text-[#fff0bd] flex items-center gap-1.5">
                <MapPin className="w-3.5 h-3.5 text-red-400" /> Peta Intensitas Guncangan (Shakemap)
              </span>
              <span className="text-[10px] text-[#c5d8df]">BMKG</span>
            </div>

            <div className="relative group overflow-hidden rounded-xl bg-[#19384c] flex items-center justify-center min-h-[200px]">
              {shakemapUrl ? (
                <img
                  src={shakemapUrl}
                  alt={`Shakemap gempa ${gempa.Wilayah ?? ''}`}
                  className="w-full h-auto object-contain max-h-[240px] rounded-lg group-hover:scale-105 transition-transform duration-300"
                  onError={(event) => {
                    event.currentTarget.onerror = null;
                    event.currentTarget.src = 'https://placehold.co/400x300/1e293b/ffffff?text=Peta+Shakemap+BMKG+Belum+Tersedia';
                  }}
                />
              ) : (
                <div className="flex flex-col items-center gap-2 text-[#d4e1e5] text-xs py-8">
                  <Activity className="w-6 h-6" />
                  Peta Shakemap tidak tersedia untuk kejadian ini.
                </div>
              )}
            </div>

            <div className="mt-2 text-[10px] text-[#d0e0e5] text-center font-medium">
              Peta menunjukkan informasi guncangan untuk kejadian terkini, jika tersedia dari BMKG.
            </div>
          </div>
        </div>
      )}

      <div className="border-t border-[#e6d597] pt-3 text-[10px] text-[#60798a]">
        Sumber: BMKG TEWS, endpoint data gempa terkini. Data MMI ditampilkan sesuai laporan `Dirasakan` yang diterima dari BMKG.
      </div>
    </div>
  );
}
