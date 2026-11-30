import React from 'react';
import {
  Activity,
  ArrowUpRight,
  BookOpen,
  Database,
  ShieldCheck,
  UserRound,
} from 'lucide-react';

const sourceLinks = [
  {
    label: 'Sedata Sebantul',
    description: 'Data historis kejadian gempa',
    href: 'https://data.bantulkab.go.id/search/detail?data_id=9.24.0002&ryear=2024+-+2026',
  },
  {
    label: 'BMKG',
    description: 'Feed informasi gempa terkini',
    href: 'https://data.bmkg.go.id/DataMKG/TEWS/autogempa.json',
  },
  {
    label: 'OpenStreetMap',
    description: 'Peta dasar dan data geografis',
    href: 'https://www.openstreetmap.org/copyright',
  },
];

const FooterLink = ({ href, children }) => (
  <a
    href={href}
    target="_blank"
    rel="noreferrer"
    className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#D8E5EC] transition-colors hover:text-[#F5D77A] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F5D77A] focus-visible:ring-offset-2 focus-visible:ring-offset-[#19384C]"
  >
    {children}
    <ArrowUpRight className="h-3.5 w-3.5 shrink-0 opacity-70" aria-hidden="true" />
  </a>
);

export default function DashboardFooter() {
  const currentYear = new Date().getFullYear();

  return (
    <footer className="relative mt-8 w-full overflow-hidden border-t-4 border-[#D7C66F] bg-[#19384C] text-[#E5EDF2]">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -right-24 -top-28 h-72 w-72 rounded-full bg-[#4282AA]/15 blur-3xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-32 -left-20 h-64 w-64 rounded-full bg-[#D7A928]/10 blur-3xl"
      />

      <div className="relative mx-auto w-full max-w-[1440px] px-4 py-8 sm:px-6 sm:py-10 xl:px-8">
        <div className="grid gap-8 sm:grid-cols-2 xl:grid-cols-[1.25fr_1fr_1fr_1.15fr] xl:gap-10">
          <section aria-labelledby="footer-project-title" className="min-w-0">
            <div className="flex items-center gap-3">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#F5D77A]/40 bg-[#F5D77A] text-[#19384C] shadow-sm">
                <Activity className="h-5 w-5" aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <p className="text-[10px] font-extrabold uppercase tracking-[0.18em] text-[#F5D77A]">
                  Dashboard Analitik
                </p>
                <h2 id="footer-project-title" className="text-base font-extrabold leading-tight text-white">
                  Gempa Kabupaten Bantul
                </h2>
              </div>
            </div>
            <p className="mt-4 max-w-sm text-sm leading-relaxed text-[#C5D4DE]">
              Platform visualisasi, analisis data historis, dan pemantauan informasi gempa
              dengan mengacu pada data dari sumber resmi.
            </p>
          </section>

          <section aria-labelledby="footer-sources-title">
            <h3 id="footer-sources-title" className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-[0.15em] text-[#F5D77A]">
              <Database className="h-4 w-4" aria-hidden="true" />
              Sumber Data
            </h3>
            <ul className="mt-4 space-y-3">
              {sourceLinks.map((source) => (
                <li key={source.label} className="space-y-0.5">
                  <FooterLink href={source.href}>{source.label}</FooterLink>
                  <p className="text-xs leading-relaxed text-[#AFC2CE]">{source.description}</p>
                </li>
              ))}
            </ul>
          </section>

          <section aria-labelledby="footer-method-title">
            <h3 id="footer-method-title" className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-[0.15em] text-[#F5D77A]">
              <BookOpen className="h-4 w-4" aria-hidden="true" />
              Metodologi
            </h3>
            <p className="mt-4 text-sm leading-relaxed text-[#C5D4DE]">
              Data historis diproses melalui backend, kemudian diperiksa konsistensi
              total kejadian dan rincian magnitudo sebelum disajikan pada dashboard.
            </p>
            <a
              href="https://dashboard-analitik-gempa-bantul.vercel.app/docs"
              target="_blank"
              rel="noreferrer"
              className="mt-3 inline-flex items-center gap-1.5 text-sm font-semibold text-[#D8E5EC] transition-colors hover:text-[#F5D77A] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F5D77A]"
            >
              Dokumentasi API
              <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
            </a>
          </section>

          <section aria-labelledby="footer-developer-title">
            <h3 id="footer-developer-title" className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-[0.15em] text-[#F5D77A]">
              <UserRound className="h-4 w-4" aria-hidden="true" />
              Pengembang
            </h3>
            <p className="mt-4 text-base font-bold text-white">Wahyu Bhakti Suryonoto</p>
            <p className="mt-1 text-sm text-[#C5D4DE]">Program Studi Sistem Informasi</p>
            <p className="text-sm text-[#C5D4DE]">Universitas Alma Ata</p>
          </section>
        </div>

        <div className="mt-8 rounded-xl border border-white/10 bg-white/[0.045] p-4 sm:p-5">
          <div className="flex items-start gap-3">
            <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-[#F5D77A]" aria-hidden="true" />
            <div>
              <h3 className="text-xs font-extrabold uppercase tracking-[0.13em] text-[#F5D77A]">
                Catatan dan Disclaimer
              </h3>
              <p className="mt-1.5 text-xs leading-relaxed text-[#C5D4DE]">
                Dashboard ini dikembangkan untuk keperluan visualisasi, analisis, dan
                pemantauan informasi gempa. Informasi mengikuti ketersediaan dan
                pemutakhiran sumber masing-masing. Dashboard ini bukan sistem peringatan
                dini dan tidak menggantikan informasi resmi dari BMKG atau instansi
                berwenang.
              </p>
            </div>
          </div>
        </div>

        <div className="mt-6 flex flex-col gap-2 border-t border-white/15 pt-5 text-xs text-[#AFC2CE] sm:flex-row sm:items-center sm:justify-between">
          <p>© {currentYear} Dashboard Analitik Kejadian Gempa Kabupaten Bantul.</p>
          <p className="leading-relaxed">
            Dikembangkan untuk tujuan edukasi, analisis, dan informasi publik.
          </p>
        </div>
      </div>
    </footer>
  );
}
