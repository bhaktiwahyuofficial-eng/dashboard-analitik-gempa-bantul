import React, { useState } from 'react';
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  Line, Area, ComposedChart, Legend, Cell, PieChart, Pie
} from 'recharts';
import {
  TrendingUp, BarChart2, PieChart as PieIcon, Calendar,
  Activity, ShieldAlert, Award, ArrowUpRight
} from 'lucide-react';

export default function GrafikTrenKebencanaan() {
  const [activeTab, setActiveTab] = useState('tren'); // 'tren' | 'distribusi'

  // Data Historis Bencana & Gempa DIY / Bantul
  const dataTrenBulanan = [
    { bulan: 'Jan', jumlahKejadian: 12, maxMagnitudo: 3.4, dirasakan: 2 },
    { bulan: 'Feb', jumlahKejadian: 18, maxMagnitudo: 4.1, dirasakan: 5 },
    { bulan: 'Mar', jumlahKejadian: 15, maxMagnitudo: 3.8, dirasakan: 3 },
    { bulan: 'Apr', jumlahKejadian: 22, maxMagnitudo: 5.2, dirasakan: 8 },
    { bulan: 'Mei', jumlahKejadian: 14, maxMagnitudo: 3.6, dirasakan: 2 },
    { bulan: 'Jun', jumlahKejadian: 28, maxMagnitudo: 4.8, dirasakan: 7 },
    { bulan: 'Jul', jumlahKejadian: 35, maxMagnitudo: 5.6, dirasakan: 12 },
    { bulan: 'Agu', jumlahKejadian: 24, maxMagnitudo: 4.2, dirasakan: 6 },
    { bulan: 'Sep', jumlahKejadian: 30, maxMagnitudo: 4.5, dirasakan: 9 },
    { bulan: 'Okt', jumlahKejadian: 19, maxMagnitudo: 3.9, dirasakan: 4 },
  ];

  const dataDistribusiMagnitudo = [
    { name: 'M < 3.0 (Sangat Kecil)', value: 112, color: '#10b981' },
    { name: 'M 3.0 - 3.9 (Kecil)', value: 68, color: '#0EA5E9' },
    { name: 'M 4.0 - 4.9 (Ringan)', value: 32, color: '#f59e0b' },
    { name: 'M 5.0 - 5.9 (Sedang)', value: 5, color: '#f97316' },
    { name: 'M ≥ 6.0 (Kuat)', value: 0, color: '#dc2626' },
  ];

  const totalKejadian = dataTrenBulanan.reduce((acc, curr) => acc + curr.jumlahKejadian, 0);

  return (
    <div className="bg-white p-6 rounded-2xl border border-slate-200/80 shadow-sm border-t-4 border-t-purple-600 space-y-6">
      {/* HEADER GRAFIK */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-4">
        <div className="flex items-center gap-2.5">
          <div className="p-2 bg-purple-50 text-purple-600 rounded-xl border border-purple-100">
            <TrendingUp className="w-5 h-5" />
          </div>
          <div>
            <h3 className="font-bold text-slate-900 text-sm sm:text-base tracking-wide uppercase">
              Grafik Analisis Tren Kebencanaan & Gempa
            </h3>
            <p className="text-xs text-slate-500 font-medium">
              Akumulasi frekuensi kejadian & variasi magnitudo wilayah Bantul & DIY
            </p>
          </div>
        </div>

        {/* TAB SWITCHER */}
        <div className="flex items-center bg-slate-100 p-1 rounded-xl border border-slate-200/80 self-start sm:self-auto">
          <button
            onClick={() => setActiveTab('tren')}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
              activeTab === 'tren'
                ? 'bg-white text-purple-700 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <BarChart2 className="w-3.5 h-3.5" />
            <span>Tren Bulanan</span>
          </button>
          <button
            onClick={() => setActiveTab('distribusi')}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
              activeTab === 'distribusi'
                ? 'bg-white text-purple-700 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <PieIcon className="w-3.5 h-3.5" />
            <span>Distribusi Magnitudo</span>
          </button>
        </div>
      </div>

      {/* KPI METRICS BADGES */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="p-3.5 bg-purple-50/60 rounded-xl border border-purple-100 flex items-center gap-3">
          <div className="p-2 bg-purple-600 text-white rounded-lg shrink-0">
            <Activity className="w-4 h-4" />
          </div>
          <div>
            <span className="text-[10px] font-bold text-purple-600 uppercase tracking-wider block">Total Kejadian</span>
            <span className="text-lg font-black text-slate-900">{totalKejadian} <span className="text-xs font-normal text-slate-500">kali</span></span>
          </div>
        </div>

        <div className="p-3.5 bg-blue-50/60 rounded-xl border border-blue-100 flex items-center gap-3">
          <div className="p-2 bg-blue-600 text-white rounded-lg shrink-0">
            <ArrowUpRight className="w-4 h-4" />
          </div>
          <div>
            <span className="text-[10px] font-bold text-blue-600 uppercase tracking-wider block">M Maksimum</span>
            <span className="text-lg font-black text-slate-900">M 5.6 <span className="text-xs font-normal text-slate-500">(Juli)</span></span>
          </div>
        </div>

        <div className="p-3.5 bg-amber-50/60 rounded-xl border border-amber-100 flex items-center gap-3">
          <div className="p-2 bg-amber-500 text-white rounded-lg shrink-0">
            <ShieldAlert className="w-4 h-4" />
          </div>
          <div>
            <span className="text-[10px] font-bold text-amber-600 uppercase tracking-wider block">Gempa Dirasakan</span>
            <span className="text-lg font-black text-slate-900">58 <span className="text-xs font-normal text-slate-500">kali</span></span>
          </div>
        </div>

        <div className="p-3.5 bg-emerald-50/60 rounded-xl border border-emerald-100 flex items-center gap-3">
          <div className="p-2 bg-emerald-600 text-white rounded-lg shrink-0">
            <Award className="w-4 h-4" />
          </div>
          <div>
            <span className="text-[10px] font-bold text-emerald-600 uppercase tracking-wider block">Status Seismik</span>
            <span className="text-xs font-black text-emerald-800 bg-emerald-200/80 px-2 py-0.5 rounded-md inline-block">Normal Aktif</span>
          </div>
        </div>
      </div>

      {/* VISUALISASI GRAFIK */}
      <div className="h-[320px] w-full pt-2">
        <ResponsiveContainer width="100%" height="100%">
          {activeTab === 'tren' ? (
            <ComposedChart data={dataTrenBulanan} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
              <defs>
                <linearGradient id="barColor" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#8b5cf6" stopOpacity={0.9}/>
                  <stop offset="100%" stopColor="#c084fc" stopOpacity={0.4}/>
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
              <XAxis dataKey="bulan" tickLine={false} axisLine={false} tick={{ fill: '#64748b', fontSize: 11, fontWeight: 600 }} />
              <YAxis yAxisId="left" tickLine={false} axisLine={false} tick={{ fill: '#64748b', fontSize: 11 }} />
              <YAxis yAxisId="right" orientation="right" domain={[0, 7]} tickLine={false} axisLine={false} tick={{ fill: '#ef4444', fontSize: 11 }} />
              <Tooltip
                contentStyle={{ backgroundColor: '#0f172a', borderRadius: '12px', color: '#fff', border: 'none', boxShadow: '0 10px 15px -3px rgba(0,0,0,0.3)' }}
                labelStyle={{ fontWeight: 'bold', color: '#cbd5e1' }}
              />
              <Legend wrapperStyle={{ fontSize: '11px', paddingTop: '10px' }} />
              <Bar yAxisId="left" dataKey="jumlahKejadian" name="Jumlah Kejadian Gempa" fill="url(#barColor)" radius={[6, 6, 0, 0]} />
              <Line yAxisId="left" type="monotone" dataKey="dirasakan" name="Guncangan Dirasakan" stroke="#f59e0b" strokeWidth={2.5} dot={{ r: 4 }} />
              <Line yAxisId="right" type="monotone" dataKey="maxMagnitudo" name="Magnitudo Maks (M)" stroke="#ef4444" strokeWidth={2} strokeDasharray="4 4" dot={{ r: 3 }} />
            </ComposedChart>
          ) : (
            <PieChart>
              <Tooltip
                contentStyle={{ backgroundColor: '#0f172a', borderRadius: '12px', color: '#fff', border: 'none' }}
              />
              <Legend wrapperStyle={{ fontSize: '11px' }} />
              <Pie
                data={dataDistribusiMagnitudo}
                cx="50%"
                cy="50%"
                innerRadius={60}
                outerRadius={100}
                paddingAngle={4}
                dataKey="value"
                nameKey="name"
                label={({ name, percent }) => `${(percent * 100).toFixed(0)}%`}
              >
                {dataDistribusiMagnitudo.map((entry, index) => (
                  <Cell key={`cell-${index}`} fill={entry.color} />
                ))}
              </Pie>
            </PieChart>
          )}
        </ResponsiveContainer>
      </div>
    </div>
  );
}