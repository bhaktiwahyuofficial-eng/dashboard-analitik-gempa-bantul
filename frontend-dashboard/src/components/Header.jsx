import React, { useEffect, useState } from 'react';
import {
  Activity,
  CalendarDays,
  Clock3,
  Menu,
  Wifi,
  WifiOff,
  RefreshCw,
} from 'lucide-react';

const STATUS_CONFIG = {
  loading: {
    label: 'Memuat data resmi',
    mobileLabel: 'Memuat',
    tone: 'border-amber-300/20 bg-amber-300/[0.08] text-amber-100',
    dot: 'bg-amber-300',
    Icon: RefreshCw,
  },
  live: {
    label: 'Data live tervalidasi',
    mobileLabel: 'Live',
    tone: 'border-[#ffeda3]/35 bg-[#ffeda3]/[0.12] text-[#fff6ce]',
    dot: 'bg-[#ffeda3]',
    Icon: Wifi,
  },
  error: {
    label: 'Data resmi tidak tersedia',
    mobileLabel: 'Error',
    tone: 'border-rose-300/20 bg-rose-300/[0.09] text-rose-100',
    dot: 'bg-rose-300',
    Icon: WifiOff,
  },
};

function getTimeParts(date) {
  const options = { timeZone: 'Asia/Jakarta' };
  const dateLabel = new Intl.DateTimeFormat('id-ID', {
    ...options,
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(date);
  const timeLabel = new Intl.DateTimeFormat('id-ID', {
    ...options,
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  }).format(date);

  return { dateLabel, timeLabel };
}

export default function Header({
  isSidebarOpen,
  setIsSidebarOpen,
  dataStatus = 'loading',
}) {
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  const status = STATUS_CONFIG[dataStatus] || STATUS_CONFIG.loading;
  const StatusIcon = status.Icon;
  const { dateLabel, timeLabel } = getTimeParts(now);

  return (
    <header className="sticky top-0 z-40 isolate border-b border-[#ffeda3]/25 bg-gradient-to-r from-[#19384c] via-[#244f68] to-[#19384c] text-white shadow-[0_14px_34px_-24px_rgba(25,56,76,0.95)] backdrop-blur-2xl motion-reduce:transition-none">
      {/* Subtle ambient lighting keeps the header premium without competing with content. */}
      <div className="pointer-events-none absolute inset-0 -z-10 overflow-hidden" aria-hidden="true">
        <div className="absolute -right-20 -top-24 h-44 w-72 rounded-full bg-[#ffeda3]/[0.15] blur-3xl" />
        <div className="absolute left-[38%] -top-28 h-40 w-64 rounded-full bg-[#4282aa]/[0.24] blur-3xl" />
      </div>
      <div className="absolute inset-x-0 top-0 h-[2px] bg-gradient-to-r from-[#ffeda3] via-[#4282aa] to-[#ffeda3]" aria-hidden="true" />

      <div className="mx-auto flex min-h-[72px] max-w-[1600px] items-center justify-between gap-3 px-3 py-2.5 sm:min-h-[78px] sm:px-5 lg:px-7">
        {/* Brand and navigation */}
        <div className="flex min-w-0 items-center gap-2.5 sm:gap-3.5">
          <button
            type="button"
            onClick={() => setIsSidebarOpen(!isSidebarOpen)}
            className="group flex h-10 w-10 shrink-0 items-center justify-center rounded-[14px] border border-[#ffeda3]/25 bg-white/[0.09] text-[#e6eef2] shadow-inner shadow-white/[0.025] transition duration-200 hover:border-[#ffeda3]/60 hover:bg-[#ffeda3]/[0.12] hover:text-white active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#ffeda3]/70 sm:h-11 sm:w-11"
            title={isSidebarOpen ? 'Tutup navigasi' : 'Buka navigasi'}
            aria-label={isSidebarOpen ? 'Tutup navigasi' : 'Buka navigasi'}
            aria-expanded={isSidebarOpen}
            aria-controls="dashboard-navigation"
          >
            <Menu className="h-[19px] w-[19px] transition-transform duration-200 group-hover:scale-105" strokeWidth={1.9} />
          </button>

          <div className="relative flex h-10 w-10 shrink-0 items-center justify-center rounded-[14px] border border-[#ffeda3]/35 bg-gradient-to-br from-[#ffeda3]/[0.22] via-[#4282aa]/[0.18] to-white/[0.08] shadow-[inset_0_1px_0_rgba(255,255,255,0.09),0_6px_18px_-12px_rgba(16,185,129,0.6)] sm:h-11 sm:w-11">
            <Activity className="h-5 w-5 text-[#ffeda3]" strokeWidth={2.1} />

          </div>

          <div className="min-w-0">
            <div className="mb-1 flex flex-wrap items-center gap-1.5 sm:gap-2">
              <span className="inline-flex items-center rounded-md border border-[#ffeda3]/35 bg-[#ffeda3]/[0.12] px-1.5 py-[3px] text-[8px] font-extrabold uppercase tracking-[0.12em] text-[#ffeda3] sm:px-2 sm:text-[9px]">
                Diskominfo Bantul
              </span>
              <span className="hidden text-[9px] font-semibold uppercase tracking-[0.15em] text-[#b9cdd9] xl:inline">
                Pusat Data & Analitik
              </span>
            </div>
            <h1 className="max-w-[48vw] truncate text-[13px] font-extrabold leading-tight tracking-[-0.025em] text-white sm:max-w-none sm:text-[17px] lg:text-[18px]">
              Dashboard Analitik Kejadian Gempa
            </h1>
            <p className="mt-0.5 hidden text-[10px] font-medium tracking-wide text-[#d0dce4] sm:block">
              Pemantauan dan analisis wilayah Kabupaten Bantul
            </p>
          </div>
        </div>

        {/* Date and live clock */}
        <div className="hidden shrink-0 items-center gap-3 rounded-2xl border border-white/[0.09] bg-white/[0.035] px-4 py-2.5 shadow-inner shadow-white/[0.025] lg:flex">
          <div className="flex h-8 w-8 items-center justify-center rounded-xl border border-white/[0.07] bg-white/[0.045]">
            <CalendarDays className="h-4 w-4 text-[#d0dce4]" strokeWidth={1.8} />
          </div>
          <div className="min-w-[82px]">
            <p className="text-[9px] font-bold uppercase tracking-[0.13em] text-[#b9cdd9]">Tanggal</p>
            <p className="mt-0.5 text-[11px] font-semibold text-[#f4f7f8]">{dateLabel}</p>
          </div>
          <span className="h-7 w-px bg-white/[0.09]" aria-hidden="true" />
          <div className="flex h-8 w-8 items-center justify-center rounded-xl border border-[#ffeda3]/15 bg-[#ffeda3]/[0.09]">
            <Clock3 className="h-4 w-4 text-[#ffeda3]" strokeWidth={1.8} />
          </div>
          <div className="min-w-[89px]">
            <p className="text-[9px] font-bold uppercase tracking-[0.13em] text-[#b9cdd9]">Waktu WIB</p>
            <p className="mt-0.5 font-mono text-[11px] font-semibold tabular-nums text-white">{timeLabel}</p>
          </div>
        </div>

        {/* Data-source status */}
        <div className="flex shrink-0 items-center">
          <div
            className={`inline-flex max-w-[150px] items-center gap-1.5 rounded-full border px-2.5 py-2 text-[10px] font-bold shadow-[inset_0_1px_0_rgba(255,255,255,0.035)] sm:max-w-none sm:gap-2 sm:px-3.5 sm:text-[11px] ${status.tone}`}
            role="status"
            aria-live="polite"
            aria-label={status.label}
            title="Status pengambilan dan validasi data Sedata Sebantul"
          >
            <span className={`h-1.5 w-1.5 shrink-0 rounded-full ${status.dot} ${dataStatus === 'loading' ? 'animate-pulse' : ''}`} aria-hidden="true" />
            <StatusIcon className={`h-3.5 w-3.5 shrink-0 ${dataStatus === 'loading' ? 'animate-spin' : ''}`} strokeWidth={2} />
            <span className="hidden sm:inline">{status.label}</span>
            <span className="sm:hidden">{status.mobileLabel}</span>
          </div>
        </div>
      </div>
    </header>
  );
}
