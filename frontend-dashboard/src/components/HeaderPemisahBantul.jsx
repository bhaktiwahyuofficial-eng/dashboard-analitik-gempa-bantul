import React from 'react';
import { MapPin, Database, ArrowUpRight } from 'lucide-react';

const SOURCE_URL =
  'https://data.bantulkab.go.id/search/detail?data_id=9.24.0002&ryear=2024%20-%202026';

export default function HeaderPemisahBantul() {
  return (
    <section className="my-8 space-y-3" aria-labelledby="historical-data-heading">
      <div className="relative flex items-center justify-center">
        <div className="absolute inset-0 flex items-center" aria-hidden="true">
          <div className="w-full border-t border-dashed border-[#4282aa]/60" />
        </div>

        <div className="relative inline-flex items-center gap-2 rounded-full border border-[#E6D597] bg-[#244f68] px-4 py-1.5 text-[10px] font-extrabold uppercase tracking-[0.16em] text-white shadow-sm sm:text-[11px]">
          <MapPin className="h-3.5 w-3.5 text-[#ffeda3]" aria-hidden="true" />
          <span>Cakupan analisis wilayah</span>
        </div>
      </div>

      <div className="relative overflow-hidden rounded-2xl border border-[#E6D597]/30 bg-gradient-to-r from-[#19384c] via-[#244f68] to-[#19384c] p-5 text-white shadow-sm sm:p-6">
        <div
          className="pointer-events-none absolute -right-10 -top-16 h-48 w-48 rounded-full bg-[#ffeda3]/[0.12] blur-3xl"
          aria-hidden="true"
        />

        <div className="relative flex flex-col gap-5 md:flex-row md:items-center md:justify-between">
          <div className="flex min-w-0 items-start gap-3 sm:gap-4">
            <div className="shrink-0 rounded-xl border border-[#ffeda3]/30 bg-[#ffeda3]/[0.12] p-3 text-[#ffeda3]">
              <Database className="h-6 w-6" aria-hidden="true" />
            </div>

            <div className="min-w-0">
              <div className="mb-2 flex flex-wrap items-center gap-2">
                <span className="rounded-md border border-[#ffeda3]/30 bg-[#ffeda3]/[0.12] px-2 py-1 text-[10px] font-bold uppercase tracking-wider text-[#ffeda3]">
                  Kabupaten Bantul
                </span>
                <span className="text-[11px] font-medium text-[#e3edf2]">
                  Sumber indikator: Sedata Sebantul
                </span>
              </div>


<h2
  id="historical-data-heading"
  className="text-lg sm:text-xl lg:text-2xl font-extrabold leading-tight tracking-tight text-white"
>
  Jumlah Kejadian Gempa menurut Bulan dan Magnitudo
</h2>

<p className="mt-1.5 text-xs sm:text-sm font-semibold leading-relaxed text-[#FFEDA3]">
  Badan Meteorologi Klimatologi dan Geofisika Stasiun Geofisika DIY
</p>

<p className="mt-2 max-w-3xl text-[11px] sm:text-xs leading-relaxed text-[#E3EDF2]">
  Grafik dan tabel berikut menyajikan jumlah kejadian gempa berdasarkan
  bulan, tahun, dan kategori magnitudo di Kabupaten Bantul.
  Kategori magnitudo merupakan ringkasan statistik dan bukan
  penilaian risiko atau pernyataan tingkat keamanan wilayah.
</p>

            </div>
          </div>

          <a
            href={SOURCE_URL}
            target="_blank"
            rel="noreferrer"
            className="inline-flex shrink-0 items-center justify-center gap-2 self-start rounded-xl border border-[#ffeda3]/30 bg-[#244f68]/50 px-3.5 py-2.5 text-xs font-semibold text-[#fff6ce] transition-colors hover:border-[#ffeda3]/55 hover:bg-[#4282aa]/65 focus:outline-none focus:ring-2 focus:ring-[#ffeda3] focus:ring-offset-2 focus:ring-offset-[#244f68] md:self-center"
          >
            <Database className="h-4 w-4" aria-hidden="true" />
            <span>Lihat sumber data</span>
            <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
          </a>
        </div>
      </div>
    </section>
  );
}
