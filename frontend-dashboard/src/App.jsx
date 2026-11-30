import Header from './components/Header';
import React, { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import axios from 'axios';
import ReactApexChart from 'react-apexcharts';
import toast, { Toaster } from 'react-hot-toast';
import IndikatorSkalaGempa from './components/IndikatorSkalaGempa';
import WidgetGempaTerkini from './components/WidgetGempaTerkini';
import PetaEpisenterGempa from './components/PetaEpisenterGempa';
import HeaderPemisahBantul from './components/HeaderPemisahBantul';
import DashboardFooter from './components/DashboardFooter';
import { motion, AnimatePresence, useReducedMotion } from 'framer-motion';
import {
  BarChart3,
  PieChart,
  TrendingUp,
  Table as TableIcon,
  CheckCircle2,
  Layers,
  ShieldAlert,
  Database,
  Filter,
  FileSpreadsheet,
  Info,
  AlertTriangle,
  RefreshCw,
  CalendarDays,
  Gauge,
  Activity,
  ArrowUpRight
} from 'lucide-react';

// Varian Animasi Framer Motion
const fadeInUp = {
  hidden: { opacity: 0, y: 20 },
  visible: { opacity: 1, y: 0, transition: { duration: 0.4, ease: 'easeOut' } }
};

const staggerContainer = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: { staggerChildren: 0.1 }
  }
};

// Menggambarkan kategori magnitudo tertinggi yang tercatat, bukan status risiko resmi.
const klasifikasiMagnitudo = (magnitudes, totalKejadian = 0) => {
  if (Number(magnitudes.m_atas_5) > 0) return 'M > 5,0';
  if (Number(magnitudes.m_4_5) > 0) return 'M 4,1–5,0';
  if (Number(magnitudes.m_3_4) > 0) return 'M 3,1–4,0';
  if (Number(magnitudes.m_2_3) > 0) return 'M 2,1–3,0';
  if (Number(magnitudes.m_bawah_2) > 0) return 'M ≤ 2,0';
  if (Number(totalKejadian) > 0) return 'Kategori magnitudo belum tersedia';
  return 'Tidak ada kejadian tercatat';
};

const deskripsiKategoriMagnitudo = (kategori) => {
  switch (kategori) {
    case 'M > 5,0': return 'Kategori magnitudo tertinggi yang ditemukan pada bulan ini: lebih dari 5,0.';
    case 'M 4,1–5,0': return 'Kategori magnitudo tertinggi yang ditemukan pada bulan ini berada pada rentang 4,1–5,0.';
    case 'M 3,1–4,0': return 'Kategori magnitudo tertinggi yang ditemukan pada bulan ini berada pada rentang 3,1–4,0.';
    case 'M 2,1–3,0': return 'Kategori magnitudo tertinggi yang ditemukan pada bulan ini berada pada rentang 2,1–3,0.';
    case 'M ≤ 2,0': return 'Kategori magnitudo tertinggi yang ditemukan pada bulan ini adalah 2,0 atau lebih kecil.';
    case 'Kategori magnitudo belum tersedia': return 'Total kejadian tersedia, tetapi nilai kategori magnitudo tidak ditemukan. Periksa kelengkapan data sumber.';
    default: return 'Tidak ada kejadian gempa yang tercatat pada data untuk bulan dan tahun terpilih.';
  }
};

// True hanya jika sumber benar-benar mengirimkan kolom total untuk tahun tersebut.
const hasYearData = (rows, year) =>
  Array.isArray(rows) && rows.some(row =>
    Object.prototype.hasOwnProperty.call(row, `total_${year}`)
  );

const chartDescriptions = {
  twin: 'Bandingkan jumlah kejadian per bulan untuk dua tahun yang tersedia.',
  stacked: 'Lihat kontribusi tiap rentang magnitudo pada setiap bulan.',
  donut: 'Lihat proporsi total kejadian menurut kelompok magnitudo untuk tahun terpilih.',
};

const MAGNITUDE_FILTERS = [
  'Semua',
  'M > 5,0',
  'M 4,1–5,0',
  'M 3,1–4,0',
  'M 2,1–3,0',
  'M ≤ 2,0',
  'Kategori magnitudo belum tersedia',
  'Tidak ada kejadian tercatat',
];

function ChartEmptyState({ title, description }) {
  return (
    <div
      role="status"
      className="flex h-full min-h-[240px] flex-col items-center justify-center px-6 py-8 text-center"
    >
      <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl border border-[#E6D597] bg-[#FFF6CF] text-slate-400 shadow-sm">
        <Database className="h-5 w-5" aria-hidden="true" />
      </div>
      <h3 className="text-sm font-bold text-slate-800">{title}</h3>
      <p className="mt-1.5 max-w-md text-xs leading-relaxed text-slate-500">{description}</p>
    </div>
  );
}

function App() {
  const prefersReducedMotion = useReducedMotion();
  const fadeInMotion = prefersReducedMotion
    ? { hidden: { opacity: 1, y: 0 }, visible: { opacity: 1, y: 0, transition: { duration: 0 } } }
    : fadeInUp;
  const staggerMotion = prefersReducedMotion
    ? { hidden: { opacity: 1 }, visible: { opacity: 1, transition: { duration: 0 } } }
    : staggerContainer;

  const [dashboardData, setDashboardData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');

  // STATE INTERAKTIF & GRAFIK
  const [activeChart, setActiveChart] = useState('twin');
  const [filterKategoriMagnitudo, setFilterKategoriMagnitudo] = useState('Semua');
  const [activeMenu, setActiveMenu] = useState('analytics');
  const [selectedYear, setSelectedYear] = useState(2026);

  // STATE SIDEBAR
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);

  // REFS UNTUK NAVIGASI SIDEBAR
  const overviewRef = useRef(null);
  const analyticsRef = useRef(null);
  const tablesRef = useRef(null);

  const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:8000';

  const fetchData = useCallback(async () => {
    setLoading(true);
    setLoadError('');
    setDashboardData(null);

    try {
      const response = await axios.get(`${API_BASE_URL}/api/dashboard-data`);
      const data = response.data;

      if (data?.is_live !== true) {
        throw new Error('Sumber resmi tidak memberikan data Live yang valid.');
      }

      if (data?.validasi_data?.passed !== true) {
        const warnings = data?.validasi_data?.warnings?.filter(Boolean).join(' ');
        throw new Error(
          warnings
            ? `Validasi data sumber tidak lolos. ${warnings}`
            : 'Validasi data sumber tidak lolos.'
        );
      }

      if (!Array.isArray(data?.data_tabel) || data.data_tabel.length !== 12) {
        throw new Error('Data bulanan dari sumber resmi tidak lengkap. Dashboard analitik tidak ditampilkan.');
      }

      setDashboardData(data);
    } catch (requestError) {
      console.error('Gagal memuat data resmi Sedata Sebantul:', requestError);
      setDashboardData(null);

      const apiDetail = requestError?.response?.data?.detail;
      const message =
        (typeof apiDetail === 'string' && apiDetail.trim()) ||
        requestError?.message ||
        'Tidak dapat menghubungi sumber data resmi Sedata Sebantul.';

      setLoadError(message);
      toast.error('Data resmi tidak tersedia. Data demo tidak digunakan.', {
        style: { borderRadius: '12px', background: '#7f1d1d', color: '#fff' }
      });
    } finally {
      setLoading(false);
    }
  }, [API_BASE_URL]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const handleMenuClick = (menuKey, refTarget) => {
    setActiveMenu(menuKey);
    refTarget.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    if (typeof window !== 'undefined' && window.innerWidth < 768) {
      setIsSidebarOpen(false);
    }
  };

  useEffect(() => {
    if (!isSidebarOpen) return undefined;
    const closeOnEscape = (event) => {
      if (event.key === 'Escape') setIsSidebarOpen(false);
    };
    window.addEventListener('keydown', closeOnEscape);
    return () => window.removeEventListener('keydown', closeOnEscape);
  }, [isSidebarOpen]);

  // EXPORT CSV sesuai tahun yang dipilih
  const handleExportCSV = () => {
    if (!dashboardData?.data_tabel) return;

    const escapeCsv = (value) => `"${String(value ?? '').replace(/"/g, '""')}"`;
    const previousYear = selectedYear - 1;
    const previousYearAvailable = hasYearData(dashboardData.data_tabel, previousYear);
    const magnitudeFields = [
      { key: 'm_bawah_2', label: 'M <= 2.0' },
      { key: 'm_2_3', label: 'M 2.1 - 3.0' },
      { key: 'm_3_4', label: 'M 3.1 - 4.0' },
      { key: 'm_4_5', label: 'M 4.1 - 5.0' },
      { key: 'm_atas_5', label: 'M > 5.0' },
    ];

    const headers = [
      'Bulan',
      previousYearAvailable ? `Total ${previousYear}` : `Pembanding ${previousYear} (tidak tersedia)`,
      `Total ${selectedYear}`,
      ...magnitudeFields.map(field => `${field.label} (${selectedYear})`),
      `Kategori magnitudo tertinggi (${selectedYear})`,
    ];

    const rows = dashboardData.data_tabel.map(row => {
      const magnitudeValues = magnitudeFields.map(field =>
        Number(row[`${field.key}_${selectedYear}`] ?? 0)
      );
      const magnitudes = Object.fromEntries(
        magnitudeFields.map((field, index) => [field.key, magnitudeValues[index]])
      );
      const totalKejadian = Number(row[`total_${selectedYear}`] ?? 0);
      const kategori = klasifikasiMagnitudo(magnitudes, totalKejadian);

      return [
        escapeCsv(row.bulan),
        previousYearAvailable ? Number(row[`total_${previousYear}`] ?? 0) : '',
        totalKejadian,
        ...magnitudeValues,
        escapeCsv(kategori),
      ];
    });

    const csvContent = [headers.map(escapeCsv).join(','), ...rows.map(row => row.join(','))].join('\n');
    const blob = new Blob(['\uFEFF', csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `Data_Gempa_Bantul_SedataSebantul_${selectedYear}.csv`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);

    toast.success(`Data CSV tahun ${selectedYear} berhasil diunduh!`, {
      icon: '📥',
      style: { borderRadius: '12px', background: '#356d8d', color: '#fff' }
    });
  };

  const getBadgeColor = (kategori) => {
    switch (kategori) {
      case 'M > 5,0': return 'bg-red-50 text-red-700 border-red-200';
      case 'M 4,1–5,0': return 'bg-orange-50 text-orange-700 border-orange-200';
      case 'M 3,1–4,0': return 'bg-[#FBEFB8] text-[#7b6829] border-[#eed982]';
      case 'M 2,1–3,0': return 'bg-sky-50 text-sky-700 border-sky-200';
      case 'M ≤ 2,0': return 'bg-[#F6E9AE] text-[#356d8d] border-[#D7C66F]';
      default: return 'bg-[#FBEFB8] text-slate-600 border-[#E6D597]';
    }
  };

  // 1. Tabel dan kategori magnitudo mengikuti tahun yang dipilih
  const filteredTableData = useMemo(() => {
    const rows = dashboardData?.data_tabel ?? [];
    const previousYear = selectedYear - 1;

    const mappedData = rows.map(row => {
      const magnitudes = {
        m_bawah_2: Number(row[`m_bawah_2_${selectedYear}`] ?? 0),
        m_2_3: Number(row[`m_2_3_${selectedYear}`] ?? 0),
        m_3_4: Number(row[`m_3_4_${selectedYear}`] ?? 0),
        m_4_5: Number(row[`m_4_5_${selectedYear}`] ?? 0),
        m_atas_5: Number(row[`m_atas_5_${selectedYear}`] ?? 0),
      };

      const displayTotal = Number(row[`total_${selectedYear}`] ?? 0);
      const kategoriMagnitudo = klasifikasiMagnitudo(magnitudes, displayTotal);

      return {
        ...row,
        previousTotal: hasYearData(rows, previousYear)
          ? Number(row[`total_${previousYear}`] ?? 0)
          : null,
        displayTotal,
        ...magnitudes,
        kategoriMagnitudo,
        deskripsiKategori: deskripsiKategoriMagnitudo(kategoriMagnitudo),
      };
    });

    if (filterKategoriMagnitudo === 'Semua') return mappedData;
    return mappedData.filter(row => row.kategoriMagnitudo === filterKategoriMagnitudo);
  }, [dashboardData, filterKategoriMagnitudo, selectedYear]);

  const tableSubtotal = useMemo(() => {
    const rows = filteredTableData;
    const previousYear = selectedYear - 1;
    const previousYearAvailable = hasYearData(dashboardData?.data_tabel ?? [], previousYear);
    const sumField = (field) => rows.reduce((sum, row) => sum + Number(row[field] ?? 0), 0);

    return {
      previousTotal: previousYearAvailable ? sumField('previousTotal') : null,
      displayTotal: sumField('displayTotal'),
      m_bawah_2: sumField('m_bawah_2'),
      m_2_3: sumField('m_2_3'),
      m_3_4: sumField('m_3_4'),
      m_4_5: sumField('m_4_5'),
      m_atas_5: sumField('m_atas_5'),
    };
  }, [filteredTableData, dashboardData, selectedYear]);

  // Sebaran magnitudo hanya menggunakan kolom tahun terpilih dari data Live tervalidasi.
  const magnitudeData = useMemo(() => {
    const rows = dashboardData?.data_tabel ?? [];
    const fields = ['m_bawah_2', 'm_2_3', 'm_3_4', 'm_4_5', 'm_atas_5'];

    return Object.fromEntries(
      fields.map((field, index) => [
        `mag_${index + 1}`,
        rows.map(row => Number(row[`${field}_${selectedYear}`] ?? 0))
      ])
    );
  }, [dashboardData, selectedYear]);

  // 3. Total setiap kategori untuk donut chart
  const donutData = useMemo(() => [
    magnitudeData.mag_1.reduce((a, b) => a + b, 0),
    magnitudeData.mag_2.reduce((a, b) => a + b, 0),
    magnitudeData.mag_3.reduce((a, b) => a + b, 0),
    magnitudeData.mag_4.reduce((a, b) => a + b, 0),
    magnitudeData.mag_5.reduce((a, b) => a + b, 0),
  ], [magnitudeData]);

  const selectedMagnitudeTotal = useMemo(
    () => donutData.reduce((sum, value) => sum + Number(value || 0), 0),
    [donutData]
  );

  const formatNumber = (value) =>
    new Intl.NumberFormat('id-ID', { maximumFractionDigits: 0 }).format(Number(value) || 0);

  // Ringkasan analitik mengikuti tahun terpilih dan tidak menyimpulkan tingkat risiko.
  const analyticsSummary = useMemo(() => {
    const rows = dashboardData?.data_tabel ?? [];
    const totalSelected = rows.reduce(
      (sum, row) => sum + Number(row[`total_${selectedYear}`] ?? 0),
      0
    );
    const previousYearAvailable = hasYearData(rows, selectedYear - 1);
    const totalPrevious = previousYearAvailable
      ? rows.reduce(
          (sum, row) => sum + Number(row[`total_${selectedYear - 1}`] ?? 0),
          0
        )
      : null;
    const peakMonthCandidate = rows.reduce((best, row) => {
      const count = Number(row[`total_${selectedYear}`] ?? 0);
      return !best || count > best.count ? { name: row.bulan, count } : best;
    }, null);
    const peakMonth = peakMonthCandidate?.count > 0 ? peakMonthCandidate : null;
    const magnitudoDiAtasTiga = rows.reduce((sum, row) => sum +
      Number(row[`m_3_4_${selectedYear}`] ?? 0) +
      Number(row[`m_4_5_${selectedYear}`] ?? 0) +
      Number(row[`m_atas_5_${selectedYear}`] ?? 0), 0);

    return {
      totalSelected,
      totalPrevious,
      previousYearAvailable,
      peakMonth,
      magnitudoDiAtasTiga,
      isCurrentYear: selectedYear === new Date().getFullYear(),
    };
  }, [dashboardData, selectedYear]);

  return (
    <div className="relative isolate flex min-h-screen overflow-x-hidden bg-[#FFEDA3] font-sans text-[#244f68] selection:bg-[#244f68] selection:text-white">
      <div aria-hidden="true" className="pointer-events-none fixed inset-0 -z-10 overflow-hidden">
        <div className="absolute -right-32 -top-28 h-80 w-80 rounded-full bg-[#4282aa]/[0.13] blur-3xl" />
        <div className="absolute -left-40 top-[42%] h-96 w-96 rounded-full bg-[#d7a928]/[0.16] blur-3xl" />
      </div>

      {/* NOTIFIKASI TOAST */}
      <Toaster position="bottom-right" reverseOrder={false} />

      {/* NAVIGASI RESPONSIF: drawer di ponsel, sidebar di desktop */}
      <AnimatePresence initial={false}>
        {isSidebarOpen && (
          <>
            <motion.button
              type="button"
              aria-label="Tutup navigasi"
              onClick={() => setIsSidebarOpen(false)}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: prefersReducedMotion ? 0 : 0.18 }}
              className="fixed inset-0 z-40 cursor-default bg-[#18384d]/45 backdrop-blur-[2px] md:hidden"
            />
            <motion.aside
              id="dashboard-navigation"
              initial={{ x: -18, opacity: 0 }}
              animate={{ x: 0, opacity: 1 }}
              exit={{ x: -18, opacity: 0 }}
              transition={{ duration: prefersReducedMotion ? 0 : 0.22, ease: 'easeOut' }}
              className="fixed inset-y-0 left-0 z-50 flex h-screen w-72 max-w-[86vw] flex-col justify-between overflow-hidden border-r border-[#365f78] bg-[#244f68] text-slate-300 shadow-2xl md:sticky md:top-0 md:z-30 md:h-screen md:w-64 md:max-w-none md:shrink-0 md:shadow-none"
            >
            <div className="w-72 max-w-[86vw] md:w-64 md:max-w-none">
              <div className="p-6 flex items-center gap-3 border-b border-[#365f78]/80">
                <div className="w-9 h-9 bg-gradient-to-tr from-[#4282aa] to-[#ffeda3] rounded-xl flex items-center justify-center text-slate-950 shadow-md shadow-[#4282aa]/20">
                  <ShieldAlert className="w-5 h-5 text-slate-950" />
                </div>
                <div>
                  <h2 className="font-bold text-white text-base tracking-tight">Sedata Sebantul</h2>
                  <p className="text-[11px] text-slate-400 font-medium">Diskominfo Bantul</p>
                </div>
              </div>

              <div className="p-4 space-y-1.5">
                <p className="px-3 text-[10px] font-extrabold uppercase tracking-widest text-[#A8C2D0] mb-2">Navigasi Utama</p>

                <button
                  onClick={() => handleMenuClick('overview', overviewRef)}
                  className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-semibold transition-all ${activeMenu === 'overview' ? 'bg-[#244f68] text-white shadow-lg shadow-[#4282aa]/20' : 'hover:bg-[#19384c] text-slate-400 hover:text-white'}`}
                >
                  <BarChart3 className="w-4 h-4" /> Ringkasan Eksekutif
                </button>
                <button
                  onClick={() => handleMenuClick('analytics', analyticsRef)}
                  className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-semibold transition-all ${activeMenu === 'analytics' ? 'bg-[#244f68] text-white shadow-lg shadow-[#4282aa]/20' : 'hover:bg-[#19384c] text-slate-400 hover:text-white'}`}
                >
                  <TrendingUp className="w-4 h-4" /> Analisis Kebencanaan
                </button>
                <button
                  onClick={() => handleMenuClick('tables', tablesRef)}
                  className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-semibold transition-all ${activeMenu === 'tables' ? 'bg-[#244f68] text-white shadow-lg shadow-[#4282aa]/20' : 'hover:bg-[#19384c] text-slate-400 hover:text-white'}`}
                >
                  <TableIcon className="w-4 h-4" /> Tabel Rincian Gempa
                </button>
              </div>
            </div>

            <div className="w-72 max-w-[86vw] border-t border-[#365f78]/80 p-4 md:w-64 md:max-w-none">
              <div className="bg-[#315f78]/50 p-3.5 rounded-xl border border-[#446b81]/50">
                <p className="text-xs font-bold text-slate-200 flex items-center gap-2">
                  <Database className="w-3.5 h-3.5 text-slate-400" /> Status Sumber Data
                </p>
                <p className={`text-[11px] mt-1 flex items-center gap-1.5 font-medium ${
                  loading ? 'text-amber-300' : loadError ? 'text-red-300' : 'text-[#6ba4c2]'
                }`}>
                  <span className={`w-2 h-2 rounded-full ${
                    loading ? 'bg-amber-400 animate-pulse' : loadError ? 'bg-red-400' : 'bg-[#4282aa] animate-pulse'
                  }`}></span>
                  {loading ? 'Mengambil data resmi...' : loadError ? 'Data tidak tersedia' : 'Sumber tervalidasi'}
                </p>
              </div>
            </div>
            </motion.aside>
          </>
        )}
      </AnimatePresence>

      {/* KONTEN UTAMA */}
      <div className="flex-1 flex flex-col min-w-0 transition-all duration-300">

        {/* TOPBAR */}
        <Header
          isSidebarOpen={isSidebarOpen}
          setIsSidebarOpen={setIsSidebarOpen}
          dataStatus={loading ? 'loading' : loadError ? 'error' : dashboardData ? 'live' : 'error'}
        />

        {/* MAIN BODY DENGAN STAGGER ANIMASI */}
        <motion.main
          variants={staggerMotion}
          initial="hidden"
          animate="visible"
          className="px-4 py-5 sm:px-6 sm:py-7 xl:px-8 max-w-[1440px] w-full mx-auto space-y-6 sm:space-y-7"
        >

          {/* STATUS PENGAMBILAN DATA RESMI — LAYOUT RINGKAS DAN TERSTRUKTUR */}
          <motion.div variants={fadeInMotion}>
            {loading && !dashboardData && (
              <div className="overflow-hidden rounded-2xl border border-[#E6D597] bg-[#FFF6CF] shadow-sm">
                <div className="h-1 bg-gradient-to-r from-[#4282aa] via-[#ffeda3] to-[#FBEFB8]" />
                <div className="flex items-start gap-3 p-4 sm:p-5">
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-[#f4e5a7] bg-[#FBEFB8] text-amber-600">
                    <RefreshCw className="h-5 w-5 animate-spin motion-reduce:animate-none" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-[10px] font-extrabold uppercase tracking-[0.16em] text-[#7b6829]">Status sumber data</span>
                      <span className="rounded-full border border-[#eed982] bg-[#FBEFB8] px-2 py-0.5 text-[10px] font-bold text-[#7b6829]">Menghubungkan</span>
                    </div>
                    <p className="mt-1 text-sm font-bold text-slate-900 sm:text-base">Mengambil data resmi Sedata Sebantul</p>
                    <p className="mt-1 text-xs leading-relaxed text-slate-500">Grafik dan tabel akan ditampilkan setelah data diterima dan pemeriksaan validasi selesai.</p>
                    <div className="mt-3 h-1.5 max-w-sm overflow-hidden rounded-full bg-[#F1E1A0]">
                      <div className="h-full w-2/3 animate-pulse rounded-full bg-amber-400 motion-reduce:animate-none" />
                    </div>
                  </div>
                </div>
              </div>
            )}

            {loadError && !loading && !dashboardData && (
              <div role="alert" className="overflow-hidden rounded-2xl border border-red-200 bg-[#FFF6CF] shadow-sm">
                <div className="h-1 bg-red-500" />
                <div className="flex flex-col gap-4 p-4 sm:flex-row sm:items-start sm:p-5">
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-red-100 bg-red-50 text-red-600">
                    <AlertTriangle className="h-5 w-5" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-[10px] font-extrabold uppercase tracking-[0.16em] text-red-700">Status sumber data</span>
                      <span className="rounded-full border border-red-200 bg-red-50 px-2 py-0.5 text-[10px] font-bold text-red-700">Tidak tersedia</span>
                    </div>
                    <p className="mt-1 text-sm font-bold text-slate-900 sm:text-base">Data resmi Sedata Sebantul belum dapat dimuat</p>
                    <p className="mt-1 text-xs leading-relaxed text-slate-600">{loadError}</p>
                    <p className="mt-2 text-xs leading-relaxed text-slate-500">Data demo tidak digunakan. Analitik akan muncul kembali setelah sumber berhasil diakses dan validasi lolos.</p>
                  </div>
                  <button
                    type="button"
                    onClick={fetchData}
                    disabled={loading}
                    className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl bg-[#244f68] px-4 py-2.5 text-xs font-bold text-white shadow-sm transition hover:bg-[#19384c] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-400 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60 motion-reduce:transition-none"
                  >
                    <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
                    Coba lagi
                  </button>
                </div>
              </div>
            )}

            {dashboardData?.is_live && dashboardData?.validasi_data?.passed && (
              <div className="relative overflow-hidden rounded-2xl border border-[#E6D597] bg-[#FFF6CF] shadow-[0_10px_32px_-26px_rgba(15,23,42,0.5)]">
                <div className="h-1 bg-gradient-to-r from-[#4282aa] via-[#6fa8c5] to-[#ffeda3]" />
                <div className="grid gap-4 p-4 sm:p-5 lg:grid-cols-[minmax(0,1fr)_250px] lg:gap-5">
                  <div className="min-w-0 space-y-4">
                    <div className="flex items-start gap-3">
                      <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-[#E6D597] bg-[#F6E9AE] text-[#356d8d]">
                        <CheckCircle2 className="h-5 w-5" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-[10px] font-extrabold uppercase tracking-[0.16em] text-[#356d8d]">Status sumber data</span>
                          <span className="inline-flex items-center gap-1.5 rounded-full border border-[#D7C66F] bg-[#F6E9AE] px-2.5 py-1 text-[10px] font-bold text-[#2d5d78]">
                            <span className="h-1.5 w-1.5 rounded-full bg-[#4282aa]" /> Terhubung
                          </span>
                        </div>
                        <h2 className="mt-1 text-sm font-bold tracking-tight text-slate-900 sm:text-base">Data resmi berhasil diambil dan lolos validasi</h2>
                        <p className="mt-1 max-w-2xl text-xs leading-relaxed text-slate-500">Data historis siap digunakan untuk analisis. Waktu pengambilan dibedakan dari waktu pemutakhiran yang dilaporkan oleh portal sumber.</p>
                      </div>
                    </div>

                    <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
                      <div className="flex min-w-0 items-start gap-2.5 rounded-xl border border-[#E6D597] bg-[#FBEFB8]/80 p-3">
                        <Database className="mt-0.5 h-4 w-4 shrink-0 text-slate-500" />
                        <div className="min-w-0">
                          <p className="text-[9px] font-extrabold uppercase tracking-[0.13em] text-slate-400">Sumber data</p>
                          <p className="mt-1 break-words text-xs font-semibold leading-relaxed text-slate-700">{dashboardData?.sumber?.nama || 'Sedata Sebantul'}</p>
                          {dashboardData?.sumber?.url && (
                            <a href={dashboardData.sumber.url} target="_blank" rel="noreferrer" className="mt-1 inline-flex items-center gap-1 text-[11px] font-bold text-[#356d8d] underline decoration-emerald-300 underline-offset-2 hover:text-[#244f68] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4282aa]">
                              Buka portal resmi <ArrowUpRight className="h-3 w-3" />
                            </a>
                          )}
                        </div>
                      </div>

                      <div className="flex min-w-0 items-start gap-2.5 rounded-xl border border-[#E6D597] bg-[#FBEFB8]/80 p-3">
                        <CalendarDays className="mt-0.5 h-4 w-4 shrink-0 text-slate-500" />
                        <div className="min-w-0">
                          <p className="text-[9px] font-extrabold uppercase tracking-[0.13em] text-slate-400">Diambil oleh dashboard</p>
                          <p className="mt-1 text-xs font-semibold leading-relaxed text-slate-700">
                            {dashboardData?.diambil_pada
                              ? `${new Date(dashboardData.diambil_pada).toLocaleString('id-ID', { timeZone: 'Asia/Jakarta', dateStyle: 'medium', timeStyle: 'short' })} WIB`
                              : 'Waktu tidak tersedia'}
                          </p>
                        </div>
                      </div>

                      <div className="flex min-w-0 items-start gap-2.5 rounded-xl border border-[#E6D597] bg-[#F6E9AE]/60 p-3 sm:col-span-2 xl:col-span-1">
                        <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#356d8d]" />
                        <div className="min-w-0">
                          <p className="text-[9px] font-extrabold uppercase tracking-[0.13em] text-[#356d8d]">Pemeriksaan data</p>
                          <p className="mt-1 text-xs font-bold leading-relaxed text-[#244f68]">Validasi total dan magnitudo lolos</p>
                        </div>
                      </div>
                    </div>
                  </div>

                  <aside className="flex flex-col justify-between gap-3 rounded-xl border border-[#E6D597]/80 bg-[#FBEFB8] p-3.5 sm:flex-row sm:items-center lg:flex-col lg:items-stretch">
                    <div className="min-w-0">
                      <p className="text-[9px] font-extrabold uppercase tracking-[0.13em] text-slate-400">Pemutakhiran menurut portal</p>
                      <p className="mt-1 text-sm font-bold text-slate-800">{dashboardData?.pemutakhiran || 'Tidak tersedia'}</p>
                      <p className="mt-1 text-[11px] leading-relaxed text-slate-500">Informasi ini berasal dari metadata sumber, bukan waktu pengambilan dashboard.</p>
                    </div>
                    <button
                      type="button"
                      onClick={fetchData}
                      disabled={loading}
                      className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl bg-[#244f68] px-4 py-2.5 text-xs font-bold text-white shadow-sm transition hover:-translate-y-0.5 hover:bg-[#19384c] hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4282aa] focus-visible:ring-offset-2 disabled:translate-y-0 disabled:cursor-not-allowed disabled:opacity-60 motion-reduce:transform-none motion-reduce:transition-none"
                      title="Ambil ulang data dari Sedata Sebantul"
                    >
                      <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
                      Perbarui data
                    </button>
                  </aside>
                </div>
              </div>
            )}
          </motion.div>

          <PetaEpisenterGempa />
          <WidgetGempaTerkini />
          <IndikatorSkalaGempa />
          <HeaderPemisahBantul />

          {dashboardData?.is_live && dashboardData?.validasi_data?.passed && (
            <>
          {/* --- SECTION ANALISIS KOMPARASI KEBENCANAN DINAMIS --- */}
          <motion.div ref={analyticsRef} variants={fadeInMotion} className="scroll-mt-24 rounded-3xl border border-[#E6D597]/75 bg-[#FFF6CF]/95 p-4 shadow-[0_8px_30px_-24px_rgba(15,23,42,0.35)] transition-shadow duration-300 hover:shadow-md motion-reduce:transition-none sm:p-6 lg:p-7">
            <div className="flex flex-col xl:flex-row justify-between items-start xl:items-center mb-5 sm:mb-6 gap-4">
              <div>
                <div className="flex flex-wrap items-center gap-2.5">
                  <h2 className="text-lg sm:text-xl font-bold text-slate-900 flex items-center gap-2">
                    <TrendingUp className="w-5 h-5 text-[#4282aa]" /> Analisis Komparasi Kebencanaan Kab. Bantul
                  </h2>

                  {/* Dropdown Filter Tahun Dinamis */}
                  <div className="relative">
                    <select
                      aria-label="Pilih tahun analisis"
                      value={selectedYear}
                      onChange={(e) => setSelectedYear(Number(e.target.value))}
                      className="px-3 py-2 text-xs font-bold bg-[#F6E9AE] text-[#356d8d] rounded-xl border border-[#D7C66F] focus:outline-none focus:ring-2 focus:ring-[#4282aa] cursor-pointer"
                    >
                      <option value={2026}>Tahun 2026 (Aktif)</option>
                      <option value={2025}>Tahun 2025</option>
                      <option value={2024}>Tahun 2024</option>
                    </select>
                  </div>
                </div>
                <p className="text-xs text-slate-500 mt-0.5">
                  Analisis historis berdasarkan data yang tersedia pada sumber Sedata Sebantul; waktu pemutakhiran mengikuti metadata sumber.
                </p>
              </div>

              {/* Switch Mode Grafik */}
              <div className="grid w-full grid-cols-3 gap-1 rounded-xl border border-[#E6D597]/60 bg-[#F1E1A0] p-1 sm:flex sm:w-auto sm:flex-wrap sm:gap-0.5">
                <button
                  onClick={() => setActiveChart('twin')}
                  aria-pressed={activeChart === 'twin'}
                  className={`flex min-w-0 items-center justify-center gap-1 px-2 py-2 text-[11px] font-bold rounded-lg transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4282aa] sm:gap-1.5 sm:px-3.5 sm:text-xs ${activeChart === 'twin' ? 'bg-[#FFEDA3] text-[#244F68] shadow-sm ring-1 ring-[#D7C66F]' : 'text-slate-500 hover:text-slate-800'}`}
                >
                  <TrendingUp className="h-3.5 w-3.5 shrink-0" /><span className="sm:hidden">Tren</span><span className="hidden sm:inline">Tren Komparasi</span>
                </button>
                <button
                  onClick={() => setActiveChart('stacked')}
                  aria-pressed={activeChart === 'stacked'}
                  className={`flex min-w-0 items-center justify-center gap-1 px-2 py-2 text-[11px] font-bold rounded-lg transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4282aa] sm:gap-1.5 sm:px-3.5 sm:text-xs ${activeChart === 'stacked' ? 'bg-[#FFEDA3] text-[#244F68] shadow-sm ring-1 ring-[#D7C66F]' : 'text-slate-500 hover:text-slate-800'}`}
                >
                  <Layers className="h-3.5 w-3.5 shrink-0" /><span className="sm:hidden">Magnitudo</span><span className="hidden sm:inline">Variasi Magnitudo</span>
                </button>
                <button
                  onClick={() => setActiveChart('donut')}
                  aria-pressed={activeChart === 'donut'}
                  className={`flex min-w-0 items-center justify-center gap-1 px-2 py-2 text-[11px] font-bold rounded-lg transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4282aa] sm:gap-1.5 sm:px-3.5 sm:text-xs ${activeChart === 'donut' ? 'bg-[#FFEDA3] text-[#244F68] shadow-sm ring-1 ring-[#D7C66F]' : 'text-slate-500 hover:text-slate-800'}`}
                >
                  <PieChart className="h-3.5 w-3.5 shrink-0" /><span>Proporsi</span>
                </button>
              </div>
            </div>

            {/* Ringkasan cepat: informasi faktual, bukan skor risiko */}
            <div ref={overviewRef} className="scroll-mt-24 grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-3 mb-5 sm:mb-6">
              <div className="group relative overflow-hidden rounded-2xl border border-[#E6D597] bg-gradient-to-br from-[#FFF6CF] via-[#FFF6CF] to-[#F6E9AE] p-4 sm:p-5 transition-shadow hover:shadow-md">
                <div className="absolute right-0 top-0 h-24 w-24 translate-x-5 -translate-y-5 rounded-full bg-[#F4E7AC]/60 blur-2xl" />
                <div className="relative flex items-start justify-between gap-3">
                  <div>
                    <p className="text-xs font-semibold text-slate-500">Total kejadian tercatat</p>
                    <p className="mt-1 text-2xl sm:text-3xl font-black tracking-tight text-slate-900">{formatNumber(analyticsSummary.totalSelected)}</p>
                    <p className="mt-1 text-xs text-slate-500">Tahun {selectedYear} · berdasarkan tabel sumber</p>
                    {analyticsSummary.previousYearAvailable ? (
                      <p className="mt-1 text-[11px] font-medium text-[#356d8d]">
                        Pembanding {selectedYear - 1}: {formatNumber(analyticsSummary.totalPrevious)} kejadian
                      </p>
                    ) : (
                      <p className="mt-1 text-[11px] font-medium text-slate-400">
                        Data pembanding tahun {selectedYear - 1} tidak tersedia dari sumber.
                      </p>
                    )}
                  </div>
                  <span className="rounded-xl bg-[#F4E7AC] p-2.5 text-[#356d8d] ring-1 ring-[#bed5e1]/70">
                    <Activity className="h-5 w-5" />
                  </span>
                </div>
                {analyticsSummary.isCurrentYear && (
                  <div className="relative mt-3 inline-flex items-center gap-1.5 rounded-full bg-[#FBEFB8] px-2.5 py-1 text-[11px] font-semibold text-[#6c5b27] ring-1 ring-[#f2df91]">
                    <CalendarDays className="h-3.5 w-3.5" /> Tahun berjalan · ikuti kelengkapan sumber
                  </div>
                )}
              </div>

              <div className="group relative overflow-hidden rounded-2xl border border-[#E6D597] bg-gradient-to-br from-[#FFF6CF] via-[#FFF6CF] to-[#F1E1A0]/80 p-4 sm:p-5 transition-shadow hover:shadow-md">
                <div className="relative flex items-start justify-between gap-3">
                  <div>
                    <p className="text-xs font-semibold text-slate-500">Bulan dengan kejadian terbanyak</p>
                    <p className="mt-1 text-2xl sm:text-3xl font-black tracking-tight text-slate-900">{analyticsSummary.peakMonth?.name || '—'}</p>
                    <p className="mt-1 text-xs text-slate-500">{formatNumber(analyticsSummary.peakMonth?.count || 0)} kejadian pada {selectedYear}</p>
                  </div>
                  <span className="rounded-xl bg-[#F4E7AC] p-2.5 text-[#356d8d] ring-1 ring-[#bed9e7]/70">
                    <ArrowUpRight className="h-5 w-5" />
                  </span>
                </div>
                <p className="mt-3 text-[11px] text-slate-500">Bulan dengan total tertinggi pada data yang tersedia.</p>
              </div>

              <div className="group relative overflow-hidden rounded-2xl border border-orange-100 bg-gradient-to-br from-[#FFF6CF] via-[#FFF6CF] to-[#FBEFB8]/90 p-4 sm:p-5 transition-shadow hover:shadow-md sm:col-span-2 xl:col-span-1">
                <div className="relative flex items-start justify-between gap-3">
                  <div>
                    <p className="text-xs font-semibold text-slate-500">Kejadian pada kelompok M ≥ 3,1</p>
                    <p className="mt-1 text-2xl sm:text-3xl font-black tracking-tight text-slate-900">{formatNumber(analyticsSummary.magnitudoDiAtasTiga)}</p>
                    <p className="mt-1 text-xs text-slate-500">Akumulasi kategori 3,1–4,0, 4,1–5,0, dan &gt; 5,0</p>
                  </div>
                  <span className="rounded-xl bg-orange-100 p-2.5 text-orange-700 ring-1 ring-orange-200/70">
                    <Gauge className="h-5 w-5" />
                  </span>
                </div>
                <p className="mt-3 text-[11px] text-slate-500">Ringkasan kelompok magnitudo, bukan tingkat risiko wilayah.</p>
              </div>
            </div>

            <div className="mb-3 flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
              <p className="text-sm font-bold text-slate-800">
                {activeChart === 'twin' ? 'Tren kejadian bulanan' : activeChart === 'stacked' ? 'Distribusi magnitudo per bulan' : 'Proporsi kategori magnitudo'}
              </p>
              <p className="text-xs text-slate-500">
                {activeChart === 'twin' && !analyticsSummary.previousYearAvailable
                  ? `Data tahun ${selectedYear - 1} tidak tersedia dari sumber; grafik hanya menampilkan tahun ${selectedYear}.`
                  : chartDescriptions[activeChart]}
              </p>
            </div>
            <div className="w-full h-[300px] xs:h-[320px] sm:h-[360px] lg:h-[420px] rounded-2xl border border-[#E6D597] bg-gradient-to-b from-[#FFF6CF] to-[#F6E9AE]/90 p-1.5 sm:p-3">
              {/* 1. TREN KOMPARASI TAHUNAN */}
              {activeChart === 'twin' && (
                <ReactApexChart
                  type="area"
                  height="100%"
                  series={analyticsSummary.previousYearAvailable ? [
                    {
                      name: `Total Gempa ${selectedYear - 1}`,
                      data: dashboardData?.data_tabel?.map(row => Number(row[`total_${selectedYear - 1}`] ?? 0)) || []
                    },
                    {
                      name: `Total Gempa ${selectedYear}`,
                      data: dashboardData?.data_tabel?.map(row => Number(row[`total_${selectedYear}`] ?? 0)) || []
                    }
                  ] : [
                    {
                      name: `Total Gempa ${selectedYear}`,
                      data: dashboardData?.data_tabel?.map(row => Number(row[`total_${selectedYear}`] ?? 0)) || []
                    }
                  ]}
                  options={{
                    chart: { type: 'area', toolbar: { show: false }, zoom: { enabled: false }, animations: { enabled: true, easing: 'easeinout', speed: 450 } },
                    dataLabels: { enabled: false },
                    stroke: { width: analyticsSummary.previousYearAvailable ? [2, 3] : [3], curve: 'smooth' },
                    markers: { size: 0, hover: { size: 5 } },
                    colors: analyticsSummary.previousYearAvailable ? ['#9ebed0', '#4282aa'] : ['#4282aa'],
                    fill: { type: 'gradient', gradient: { shadeIntensity: 1, opacityFrom: 0.3, opacityTo: 0.05 } },
                    xaxis: {
                      categories: dashboardData?.analitik?.kategori || ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'],
                      labels: { style: { colors: '#64748b', fontSize: '11px', fontWeight: 600 } }
                    },
                    yaxis: {
                      min: 0,
                      forceNiceScale: true,
                      labels: { formatter: (value) => formatNumber(Math.round(value)) },
                      title: { text: 'Jumlah kejadian', style: { color: '#64748b', fontSize: '12px', fontWeight: 600 } }
                    },
                    legend: { position: 'top', horizontalAlign: 'center', fontSize: '12px', markers: { radius: 12 }, itemMargin: { horizontal: 12, vertical: 4 } },
                    grid: { borderColor: '#e8edf4', strokeDashArray: 4, padding: { left: 8, right: 12 } },
                    tooltip: { theme: 'light', shared: true, y: { formatter: (val) => `${val} Kejadian` } },
                    responsive: [{ breakpoint: 640, options: { legend: { position: 'bottom', fontSize: '10px', horizontalAlign: 'left', itemMargin: { horizontal: 6, vertical: 2 } }, xaxis: { labels: { rotate: -25, rotateAlways: false, style: { fontSize: '9px' } } }, yaxis: { labels: { style: { fontSize: '10px' } } } } }]
                  }}
                />
              )}

              {/* 2. SEBARAN MAGNITUDO */}
              {activeChart === 'stacked' && (
                selectedMagnitudeTotal <= 0 ? (
                  <ChartEmptyState
                    title="Data magnitudo belum tersedia"
                    description={`Sumber tidak menyediakan nilai kategori magnitudo yang dapat divisualisasikan untuk tahun ${selectedYear}. Grafik sengaja tidak menampilkan lingkaran atau batang kosong agar tidak menyesatkan.`}
                  />
                ) : (
                  <ReactApexChart
                    type="bar"
                    height="100%"
                    series={[
                      { name: 'M ≤ 2,0', data: magnitudeData.mag_1 },
                      { name: 'M 2,1–3,0', data: magnitudeData.mag_2 },
                      { name: 'M 3,1–4,0', data: magnitudeData.mag_3 },
                      { name: 'M 4,1–5,0', data: magnitudeData.mag_4 },
                      { name: 'M > 5,0', data: magnitudeData.mag_5 }
                    ]}
                    options={{
                      chart: { type: 'bar', stacked: true, toolbar: { show: false }, zoom: { enabled: false }, animations: { enabled: !prefersReducedMotion, speed: 400 } },
                      plotOptions: { bar: { horizontal: false, columnWidth: '48%', borderRadius: 4, borderRadiusApplication: 'end' } },
                      dataLabels: { enabled: false },
                      colors: ['#4282aa', '#82b0c8', '#d9b64f', '#e99b52', '#b95050'],
                      xaxis: {
                        categories: dashboardData?.analitik?.kategori || [],
                        labels: { style: { colors: '#64748b', fontSize: '11px', fontWeight: 600 } }
                      },
                      yaxis: { min: 0, forceNiceScale: true, labels: { formatter: (value) => formatNumber(Math.round(value)) }, title: { text: 'Jumlah kejadian', style: { color: '#64748b', fontSize: '11px', fontWeight: 600 } } },
                      legend: { position: 'top', fontSize: '11px', itemMargin: { horizontal: 9, vertical: 4 }, markers: { radius: 4 } },
                      grid: { borderColor: '#e8edf4', strokeDashArray: 4, padding: { left: 6, right: 8 } },
                      tooltip: { theme: 'light', y: { formatter: (value) => `${formatNumber(value)} kejadian` } },
                      responsive: [{ breakpoint: 640, options: { legend: { position: 'bottom', fontSize: '9px', horizontalAlign: 'left', itemMargin: { horizontal: 5, vertical: 2 } }, plotOptions: { bar: { columnWidth: '58%' } }, xaxis: { labels: { rotate: -25, rotateAlways: false, style: { fontSize: '9px' } } }, yaxis: { labels: { style: { fontSize: '10px' } } } } }]
                    }}
                  />
                )
              )}

              {/* 3. DONUT CHART */}
              {activeChart === 'donut' && (
                selectedMagnitudeTotal <= 0 ? (
                  <ChartEmptyState
                    title="Proporsi belum dapat dihitung"
                    description={`Belum ada nilai magnitudo yang valid untuk tahun ${selectedYear}. Silakan periksa respons data sumber sebelum menafsirkan proporsi kategori.`}
                  />
                ) : (
                  <ReactApexChart
                    type="donut"
                    height="100%"
                    series={donutData}
                    options={{
                      chart: { toolbar: { show: false }, animations: { enabled: !prefersReducedMotion, easing: 'easeinout', speed: 400 } },
                      labels: ['M ≤ 2,0', 'M 2,1–3,0', 'M 3,1–4,0', 'M 4,1–5,0', 'M > 5,0'],
                      colors: ['#4282aa', '#82b0c8', '#d9b64f', '#e99b52', '#b95050'],
                      legend: { position: 'bottom', fontSize: '11px', itemMargin: { horizontal: 9, vertical: 4 }, markers: { radius: 4 } },
                      dataLabels: {
                        enabled: true,
                        formatter: (percent) => percent >= 4 ? `${percent.toFixed(1)}%` : '',
                        dropShadow: { enabled: false },
                        style: { fontSize: '11px', fontWeight: 700 }
                      },
                      tooltip: { y: { formatter: (value) => `${formatNumber(value)} kejadian` } },
                      responsive: [{ breakpoint: 640, options: { legend: { position: 'bottom', fontSize: '10px', itemMargin: { horizontal: 6, vertical: 3 } }, chart: { height: 280 }, dataLabels: { style: { fontSize: '9px' } } } }],
                      plotOptions: {
                        pie: {
                          expandOnClick: false,
                          donut: {
                            size: '64%',
                            labels: {
                              show: true,
                              name: { show: true, color: '#64748b', fontSize: '11px' },
                              value: { show: true, color: '#0f172a', fontSize: '20px', fontWeight: 800, formatter: (value) => formatNumber(value) },
                              total: {
                                show: true,
                                showAlways: true,
                                label: `Total ${selectedYear}`,
                                color: '#64748b',
                                fontSize: '11px',
                                fontWeight: 600,
                                formatter: (w) => formatNumber(w.globals.seriesTotals.reduce((a, b) => a + b, 0))
                              }
                            }
                          }
                        }
                      }
                    }}
                  />
                )
              )}
            </div>
          </motion.div>

          {/* --- SECTION 3: TABEL RINCIAN GEMPA & KATEGORI MAGNITUDO --- */}
          <motion.div ref={tablesRef} variants={fadeInMotion} className="scroll-mt-24 overflow-hidden rounded-3xl border border-[#E6D597]/75 bg-[#FFF6CF]/95 shadow-[0_8px_30px_-24px_rgba(15,23,42,0.35)] transition-shadow duration-300 hover:shadow-md motion-reduce:transition-none">
            <div className="flex flex-col items-stretch gap-4 border-b border-[#E6D597] p-4 sm:items-start sm:p-6 xl:flex-row xl:items-center xl:justify-between">
              <div>
                <h2 className="text-lg sm:text-xl font-bold text-slate-900 flex items-center gap-2">
                  <TableIcon className="w-5 h-5 text-[#4282aa]" /> Tabel Rincian Gempa & Kategori Magnitudo
                </h2>
                <p className="mt-2 w-full max-w-none text-xs leading-relaxed text-slate-500 whitespace-normal xl:whitespace-nowrap">
  Kolom kategori menunjukkan <strong>rentang magnitudo tertinggi yang tercatat</strong> pada bulan dan tahun terpilih. Ini adalah ringkasan data, bukan penilaian risiko resmi.
</p>
                <div className="mt-3 hidden flex-wrap items-center gap-2 sm:flex">
                  <span className="mr-1 flex items-center gap-1 text-xs font-semibold text-slate-400">
                    <Filter className="h-3.5 w-3.5" /> Filter kategori:
                  </span>
                  {MAGNITUDE_FILTERS.map(filter => (
                    <button
                      key={filter}
                      onClick={() => setFilterKategoriMagnitudo(filter)}
                      aria-pressed={filterKategoriMagnitudo === filter}
                      className={`rounded-lg border px-3 py-1.5 text-xs font-bold transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4282aa] motion-reduce:transition-none ${
                        filterKategoriMagnitudo === filter
                          ? 'bg-[#244f68] text-white border-[#244f68] shadow-sm'
                          : 'bg-[#FFF6CF] text-slate-500 border-[#E6D597] hover:bg-[#FBEFB8]'
                      }`}
                    >
                      {filter}
                    </button>
                  ))}
                </div>
                <div className="mt-3 sm:hidden">
                  <label htmlFor="mobile-magnitude-filter" className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-slate-500">
                    <Filter className="h-3.5 w-3.5" /> Filter kategori magnitudo
                  </label>
                  <select
                    id="mobile-magnitude-filter"
                    aria-label="Filter kategori magnitudo"
                    value={filterKategoriMagnitudo}
                    onChange={(event) => setFilterKategoriMagnitudo(event.target.value)}
                    className="w-full rounded-xl border border-[#E6D597] bg-[#FFF6CF] px-3 py-2.5 text-sm font-semibold text-slate-700 shadow-sm outline-none focus:border-[#4282aa] focus:ring-2 focus:ring-[#d3e4eb]"
                  >
                    {MAGNITUDE_FILTERS.map(filter => <option key={filter} value={filter}>{filter}</option>)}
                  </select>
                </div>

              </div>

              <button
                onClick={handleExportCSV}
                className="flex w-full items-center justify-center gap-2 rounded-xl border border-[#D7C66F] bg-[#F6E9AE] px-4 py-3 text-xs font-bold text-[#2d5d78] shadow-sm transition-all hover:-translate-y-0.5 hover:bg-[#F4E7AC] hover:shadow active:translate-y-0 active:scale-[0.99] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4282aa] focus-visible:ring-offset-2 motion-reduce:transform-none motion-reduce:transition-none sm:w-auto sm:py-2.5 whitespace-nowrap"
              >
                <FileSpreadsheet className="w-4 h-4" />
                Unduh Data CSV
              </button>
            </div>

            <div className="flex flex-col gap-1.5 border-b border-[#E6D597] bg-[#FBEFB8]/60 px-4 py-3 sm:flex-row sm:items-center sm:justify-between sm:px-5">
              <p className="text-xs text-slate-500">Menampilkan <strong className="text-slate-800">{filteredTableData.length}</strong> dari {dashboardData?.data_tabel?.length ?? 0} bulan.</p>
              <p className="text-xs text-slate-500">Subtotal mengikuti baris yang sedang ditampilkan.</p>
            </div>
            {/* Tampilan kartu untuk ponsel; tabel penuh digunakan mulai tablet/desktop. */}
            <div className="grid grid-cols-1 gap-3 p-3 sm:grid-cols-2 md:hidden">
              {filteredTableData.length === 0 ? (
                <div className="col-span-full flex flex-col items-center rounded-2xl border border-dashed border-[#c8d9e1] bg-[#FBEFB8]/80 px-5 py-9 text-center">
                  <span className="mb-3 flex h-11 w-11 items-center justify-center rounded-xl border border-[#E6D597] bg-[#FFF6CF] text-slate-400 shadow-sm">
                    <Filter className="h-5 w-5" aria-hidden="true" />
                  </span>
                  <p className="text-sm font-bold text-slate-800">Tidak ada baris yang cocok</p>
                  <p className="mt-1 max-w-sm text-xs leading-relaxed text-slate-500">Tidak ditemukan bulan dengan kategori “{filterKategoriMagnitudo}” pada tahun {selectedYear}. Pilih kategori lain untuk melihat data.</p>
                  <button type="button" onClick={() => setFilterKategoriMagnitudo('Semua')} className="mt-3 rounded-xl border border-[#D7C66F] bg-[#FFF6CF] px-3.5 py-2 text-xs font-bold text-[#2d5d78] shadow-sm transition hover:bg-[#F6E9AE] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4282aa] focus-visible:ring-offset-2 motion-reduce:transition-none">Tampilkan semua bulan</button>
                </div>
              ) : filteredTableData.map((row) => (
                <article key={`mobile-${row.bulan}`} className="rounded-2xl border border-[#E6D597] bg-[#FFF6CF] p-4 shadow-sm">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-[10px] font-bold uppercase tracking-widest text-slate-400">Bulan</p>
                      <h3 className="mt-0.5 text-lg font-extrabold text-slate-900">{row.bulan}</h3>
                    </div>
                    <span className={`max-w-[58%] rounded-lg border px-2.5 py-1.5 text-right text-[11px] font-bold leading-snug ${getBadgeColor(row.kategoriMagnitudo)}`} title={row.deskripsiKategori}>
                      {row.kategoriMagnitudo}
                    </span>
                  </div>
                  <div className="mt-3 grid grid-cols-2 gap-2">
                    <div className="rounded-xl border border-[#E6D597] bg-[#F6E9AE]/80 p-3">
                      <p className="text-[10px] font-bold uppercase tracking-wide text-[#4282aa]">Total {selectedYear}</p>
                      <p className="mt-0.5 text-xl font-black tabular-nums text-[#2a5975]">{formatNumber(row.displayTotal)}</p>
                    </div>
                    <div className="rounded-xl border border-[#E6D597] bg-[#FBEFB8] p-3">
                      <p className="text-[10px] font-bold uppercase tracking-wide text-slate-400">Total {selectedYear - 1}</p>
                      <p className="mt-0.5 text-xl font-black tabular-nums text-slate-700">{row.previousTotal === null ? '—' : formatNumber(row.previousTotal)}</p>
                    </div>
                  </div>
                  <div className="mt-3 grid grid-cols-2 gap-2">
                    {[
                      { label: 'M ≤ 2,0', value: row.m_bawah_2 },
                      { label: 'M 2,1–3,0', value: row.m_2_3 },
                      { label: 'M 3,1–4,0', value: row.m_3_4 },
                      { label: 'M 4,1–5,0', value: row.m_4_5 },
                      { label: 'M > 5,0', value: row.m_atas_5 },
                    ].map((item) => (
                      <div key={item.label} className="flex items-center justify-between gap-2 rounded-lg bg-[#FBEFB8] px-3 py-2">
                        <span className="text-xs text-slate-500">{item.label}</span>
                        <span className="text-sm font-bold tabular-nums text-slate-800">{formatNumber(item.value)}</span>
                      </div>
                    ))}
                  </div>
                  <p className="mt-3 text-[11px] leading-relaxed text-slate-500">{row.deskripsiKategori}</p>
                </article>
              ))}
              {filteredTableData.length > 0 && (
                <div className="col-span-full rounded-xl border border-[#E6D597] bg-[#F1E1A0]/80 p-3">
                  <div className="flex items-center justify-between gap-3">
                    <span className="text-xs font-bold text-slate-600">Subtotal baris ditampilkan</span>
                    <span className="text-sm font-black tabular-nums text-[#356d8d]">{formatNumber(tableSubtotal.displayTotal)}</span>
                  </div>
                  <p className="mt-1 text-[11px] text-slate-500">{filteredTableData.length} bulan ditampilkan · subtotal mengikuti filter aktif.</p>
                </div>
              )}
            </div>

            <div className="hidden overflow-x-auto md:block">
              <table className="w-full min-w-[1050px] text-left border-collapse">
                <thead>
                  <tr className="bg-[#FAF0C6]/95 border-b border-[#E6D597] text-[11px]">
                    <th className="py-3.5 px-4 font-bold text-slate-500 uppercase tracking-wider">Bulan</th>
                    <th className="py-3 px-4 font-bold text-slate-500 uppercase tracking-wider text-right" title={analyticsSummary.previousYearAvailable ? `Total tahun ${selectedYear - 1}` : `Data tahun ${selectedYear - 1} tidak tersedia dari sumber`}>
                      {analyticsSummary.previousYearAvailable ? `Total ${selectedYear - 1}` : 'Pembanding'}
                    </th>
                    <th className="py-3 px-4 font-bold text-[#356d8d] uppercase tracking-wider text-right bg-[#F6E9AE]/60">
                      Total {selectedYear}
                    </th>
                    <th className="py-3 px-4 font-bold text-slate-400 uppercase tracking-wider text-center border-l border-[#E6D597]">M {'<='} 2.0</th>
                    <th className="py-3 px-4 font-bold text-slate-400 uppercase tracking-wider text-center">M 2.1-3</th>
                    <th className="py-3 px-4 font-bold text-slate-400 uppercase tracking-wider text-center">M 3.1-4</th>
                    <th className="py-3 px-4 font-bold text-slate-400 uppercase tracking-wider text-center">M 4.1-5</th>
                    <th className="py-3 px-4 font-bold text-slate-400 uppercase tracking-wider text-center">M {'>'} 5.0</th>
                    <th className="py-3 px-4 font-bold text-slate-500 uppercase tracking-wider text-center border-l border-[#E6D597]">Kategori Magnitudo Tertinggi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm">
                  {filteredTableData.length === 0 ? (
                    <tr>
                      <td colSpan="9" className="px-6 py-12">
                        <div className="mx-auto flex max-w-md flex-col items-center text-center">
                          <span className="mb-3 flex h-11 w-11 items-center justify-center rounded-xl border border-[#E6D597] bg-[#FBEFB8] text-slate-400">
                            <Filter className="h-5 w-5" aria-hidden="true" />
                          </span>
                          <p className="text-sm font-bold text-slate-800">Tidak ada baris yang cocok</p>
                          <p className="mt-1 text-xs leading-relaxed text-slate-500">Tidak ditemukan bulan dengan kategori “{filterKategoriMagnitudo}” pada tahun {selectedYear}.</p>
                          <button type="button" onClick={() => setFilterKategoriMagnitudo('Semua')} className="mt-3 rounded-xl border border-[#D7C66F] bg-[#FFF6CF] px-3.5 py-2 text-xs font-bold text-[#2d5d78] shadow-sm transition hover:bg-[#F6E9AE] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4282aa] focus-visible:ring-offset-2 motion-reduce:transition-none">Tampilkan semua bulan</button>
                        </div>
                      </td>
                    </tr>
                  ) : (
                    filteredTableData.map((row, index) => (
                      <tr key={row.bulan} className="group odd:bg-[#FFF6CF] even:bg-[#F5E8B0]/35 hover:bg-[#F6E9AE]/45 transition-colors">
                        <td className="py-3.5 px-4 font-bold text-slate-800 whitespace-nowrap group-hover:text-[#2d5d78]">{row.bulan}</td>
                        <td className="py-3.5 px-4 text-right font-medium text-slate-600 tabular-nums">{row.previousTotal === null ? <span className="text-slate-300" title={`Data tahun ${selectedYear - 1} tidak tersedia`}>—</span> : formatNumber(row.previousTotal)}</td>
                        <td className="py-3.5 px-4 text-right font-black text-[#356d8d] bg-[#F6E9AE]/30 tabular-nums">{formatNumber(row.displayTotal)}</td>
                        <td className="py-3.5 px-4 text-center text-slate-600 border-l border-[#E6D597] tabular-nums">{formatNumber(row.m_bawah_2)}</td>
                        <td className="py-3.5 px-4 text-center text-slate-600 tabular-nums">{formatNumber(row.m_2_3)}</td>
                        <td className="py-3.5 px-4 text-center text-slate-600 tabular-nums">{formatNumber(row.m_3_4)}</td>
                        <td className="py-3.5 px-4 text-center text-orange-600 font-semibold tabular-nums">{formatNumber(row.m_4_5)}</td>
                        <td className="py-3.5 px-4 text-center text-red-700 font-bold tabular-nums">{formatNumber(row.m_atas_5)}</td>

                        <td className="py-3.5 px-4 text-center border-l border-[#E6D597]">
                          <span
                            title={row.deskripsiKategori}
                            aria-label={row.deskripsiKategori}
                            className={`px-3 py-1 rounded-lg text-xs font-bold border whitespace-nowrap ${getBadgeColor(row.kategoriMagnitudo)}`}
                          >
                            {row.kategoriMagnitudo}
                          </span>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
                <tfoot>
                  <tr className="border-t-2 border-[#E6D597] bg-[#F1E1A0]/80 text-sm font-extrabold">
                    <td className="px-4 py-3.5 text-slate-800 whitespace-nowrap">Subtotal baris ditampilkan</td>
                    <td className="px-4 py-3.5 text-right text-slate-500 tabular-nums">{tableSubtotal.previousTotal === null ? '—' : formatNumber(tableSubtotal.previousTotal)}</td>
                    <td className="px-4 py-3.5 text-right text-[#356d8d] bg-[#4282aa]/[0.08] tabular-nums">{formatNumber(tableSubtotal.displayTotal)}</td>
                    <td className="px-4 py-3.5 text-center text-slate-700 tabular-nums border-l border-[#E6D597]">{formatNumber(tableSubtotal.m_bawah_2)}</td>
                    <td className="px-4 py-3.5 text-center text-slate-700 tabular-nums">{formatNumber(tableSubtotal.m_2_3)}</td>
                    <td className="px-4 py-3.5 text-center text-slate-700 tabular-nums">{formatNumber(tableSubtotal.m_3_4)}</td>
                    <td className="px-4 py-3.5 text-center text-orange-700 tabular-nums">{formatNumber(tableSubtotal.m_4_5)}</td>
                    <td className="px-4 py-3.5 text-center text-red-700 tabular-nums">{formatNumber(tableSubtotal.m_atas_5)}</td>
                    <td className="px-4 py-3.5 text-center text-slate-500 font-semibold">{filteredTableData.length} bulan</td>
                  </tr>
                </tfoot>
              </table>
            </div>
          </motion.div>
            </>
          )}

        </motion.main>

        {/* FOOTER IDENTITAS, SUMBER DATA, DAN TRANSPARANSI */}
        <DashboardFooter />
      </div>

    </div>
  );
}

export default App;