import React from 'react';
import { Activity, Info } from 'lucide-react';

export default function IndikatorSkalaGempa() {
  const dataSkala = [
    { mmi: 'I', shaking: 'Not felt', shakingIndo: 'Tidak dirasakan', damage: 'none', damageIndo: 'Tidak ada', pga: '<0.05', pgv: '<0.02', colorBg: 'bg-[#FFF6CF] text-[#244F68] font-black' },
    { mmi: 'II-III', shaking: 'Weak', shakingIndo: 'Lemah', damage: 'none', damageIndo: 'Tidak ada', pga: '0.3', pgv: '0.1', colorBg: 'bg-[#c6d8ff] text-slate-900 font-black' },
    { mmi: 'IV', shaking: 'Light', shakingIndo: 'Ringan', damage: 'none', damageIndo: 'Tidak ada', pga: '2.8', pgv: '1.4', colorBg: 'bg-[#9bffff] text-slate-900 font-black' },
    { mmi: 'V', shaking: 'Moderate', shakingIndo: 'Sedang', damage: 'Very light', damageIndo: 'Sangat ringan', pga: '6.2', pgv: '4.7', colorBg: 'bg-[#9bff9b] text-slate-900 font-black' },
    { mmi: 'VI', shaking: 'Strong', shakingIndo: 'Kuat', damage: 'Light', damageIndo: 'Ringan', pga: '12', pgv: '9.6', colorBg: 'bg-[#ffff9b] text-slate-900 font-black' },
    { mmi: 'VII', shaking: 'Very strong', shakingIndo: 'Sangat kuat', damage: 'Moderate', damageIndo: 'Sedang', pga: '22', pgv: '20', colorBg: 'bg-[#ffc677] text-slate-900 font-black' },
    { mmi: 'VIII', shaking: 'Severe', shakingIndo: 'Hebat', damage: 'Mod./Heavy', damageIndo: 'Sedang/Berat', pga: '40', pgv: '41', colorBg: 'bg-[#ff9b53] text-slate-900 font-black' },
    { mmi: 'IX', shaking: 'Violent', shakingIndo: 'Sangat hebat', damage: 'Heavy', damageIndo: 'Berat', pga: '75', pgv: '86', colorBg: 'bg-[#ff5353] text-white font-black' },
    { mmi: 'X+', shaking: 'Extreme', shakingIndo: 'Ekstrem', damage: 'Very Heavy', damageIndo: 'Sangat berat', pga: '>139', pgv: '>178', colorBg: 'bg-[#c60000] text-white font-black' },
  ];

  return (
    <section className="space-y-4 rounded-2xl border border-[#E6D597] border-t-4 border-t-[#244F68] bg-[#FFF6CF] p-4 shadow-sm sm:p-6">
      <div className="flex flex-col gap-2 border-b border-[#E6D597] pb-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-2.5">
          <div className="rounded-xl border border-[#E6D597] bg-[#FBEFB8] p-2 text-[#244F68]">
            <Activity className="h-5 w-5" />
          </div>
          <div>
            <h4 className="text-sm font-bold uppercase tracking-wide text-[#244F68] sm:text-base">
              Indikator Skala Intensitas Gempa (BMKG / USGS)
            </h4>
            <p className="text-xs font-medium text-[#42677A]">
              Referensi tingkat guncangan tanah dan potensi kerusakan
            </p>
          </div>
        </div>
        <span className="self-start rounded-md border border-[#E6D597] bg-[#FBEFB8] px-2.5 py-1 text-[10px] italic text-[#42677A] sm:self-auto">
          Scale based upon Worden et al. (2011)
        </span>
      </div>

      <div className="overflow-x-auto rounded-xl border border-[#244F68] shadow-sm">
        <table className="w-full min-w-[720px] border-collapse text-center text-xs">
          <tbody>
            <tr className="border-b border-[#244F68]/40 bg-[#FBEFB8] divide-x divide-[#244F68]/40">
              <td className="w-36 bg-[#F1E1A0] p-2.5 text-[10px] font-extrabold uppercase tracking-wider text-[#244F68]">Perceived Shaking</td>
              {dataSkala.map((item) => (
                <td key={`shake-${item.mmi}`} className="p-2 font-semibold text-[#244F68]">
                  <div>{item.shaking}</div>
                  <div className="text-[10px] font-normal text-[#42677A]">({item.shakingIndo})</div>
                </td>
              ))}
            </tr>
            <tr className="border-b border-[#244F68]/40 bg-[#FFF6CF] divide-x divide-[#244F68]/40">
              <td className="bg-[#F1E1A0] p-2.5 text-[10px] font-extrabold uppercase tracking-wider text-[#244F68]">Potential Damage</td>
              {dataSkala.map((item) => (
                <td key={`damage-${item.mmi}`} className="p-2 font-semibold text-[#244F68]">
                  <div>{item.damage}</div>
                  <div className="text-[10px] font-normal text-[#42677A]">({item.damageIndo})</div>
                </td>
              ))}
            </tr>
            <tr className="border-b border-[#244F68]/40 bg-[#FBEFB8] divide-x divide-[#244F68]/40">
              <td className="bg-[#F1E1A0] p-2.5 text-[10px] font-extrabold uppercase tracking-wider text-[#244F68]">Peak Acc. (%g)</td>
              {dataSkala.map((item) => <td key={`pga-${item.mmi}`} className="p-2 font-mono font-semibold text-[#244F68]">{item.pga}</td>)}
            </tr>
            <tr className="border-b border-[#244F68]/40 bg-[#FFF6CF] divide-x divide-[#244F68]/40">
              <td className="bg-[#F1E1A0] p-2.5 text-[10px] font-extrabold uppercase tracking-wider text-[#244F68]">Peak Vel. (cm/s)</td>
              {dataSkala.map((item) => <td key={`pgv-${item.mmi}`} className="p-2 font-mono font-bold italic text-[#244F68]">{item.pgv}</td>)}
            </tr>
            <tr className="divide-x divide-[#244F68]/40 border-t border-[#244F68]/60 font-bold">
              <td className="bg-[#E6D597] p-3 text-[10px] font-black uppercase tracking-wider text-[#244F68]">Instrumental Intensity</td>
              {dataSkala.map((item) => <td key={`mmi-${item.mmi}`} className={`p-3 text-sm sm:text-base ${item.colorBg}`}>{item.mmi}</td>)}
            </tr>
          </tbody>
        </table>
      </div>

      <div className="flex flex-wrap items-center gap-2 border-t border-[#E6D597] pt-3 text-[11px]">
        <span className="mr-1 flex items-center gap-1 font-bold text-[#244F68]">
          <Info className="h-3.5 w-3.5 text-[#4282AA]" /> Keterangan:
        </span>
        <div className="rounded-lg border border-[#E6D597] bg-[#FBEFB8] px-2.5 py-1 font-medium text-[#315F78]">
          <span className="font-extrabold text-[#244F68]">PGA (%g):</span> Percepatan tanah puncak
        </div>
        <div className="rounded-lg border border-[#E6D597] bg-[#FBEFB8] px-2.5 py-1 font-medium text-[#315F78]">
          <span className="font-extrabold text-[#244F68]">PGV (cm/s):</span> Kecepatan tanah puncak
        </div>
        <div className="rounded-lg border border-[#E6D597] bg-[#FBEFB8] px-2.5 py-1 font-medium text-[#315F78]">
          <span className="font-extrabold text-[#244F68]">MMI:</span> Skala Intensitas Mercalli Termodifikasi
        </div>
        <div className="rounded-lg border border-[#E6D597] bg-[#FBEFB8] px-2.5 py-1 font-medium text-[#315F78]">
          <span className="font-extrabold text-[#244F68]">Shakemap:</span> Peta guncangan instrumen
        </div>
      </div>
    </section>
  );
}
