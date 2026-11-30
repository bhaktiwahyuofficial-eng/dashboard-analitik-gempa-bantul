# Dashboard Analitik Kejadian Gempa Kabupaten Bantul

Dashboard berbasis web untuk menyajikan data historis kejadian gempa Kabupaten Bantul dan informasi gempa terkini. Aplikasi menggabungkan data historis dari **Sedata Sebantul** dengan feed informasi gempa dari **BMKG**, kemudian menyajikannya melalui antarmuka analitik yang responsif.

<p align="center">
  <img src="docs/images/dashboard-preview.png" alt="Tampilan Dashboard Analitik Kejadian Gempa Kabupaten Bantul" width="100%">
</p>

<p align="center">
  <a href="https://dashboard-analitik-gempa-bantul-bdj.vercel.app">Buka Dashboard</a>
  ·
  <a href="https://dashboard-analitik-gempa-bantul.vercel.app/docs">Dokumentasi API</a>
</p>

## Ringkasan Proyek

| Informasi | Keterangan |
|---|---|
| Nama proyek | Dashboard Analitik Kejadian Gempa Kabupaten Bantul |
| Jenis | Aplikasi web analitik dan pemantauan informasi gempa |
| Frontend | React 19, Vite |
| Backend | Python, FastAPI |
| Visualisasi | Recharts, ApexCharts |
| Peta | Leaflet dan OpenStreetMap |
| Sumber data historis | Sedata Sebantul — indikator `9.24.0002` |
| Sumber informasi gempa terkini | BMKG — feed informasi gempa |
| Deployment | Vercel |
| Status | Telah dipublikasikan |

## Fitur Utama

- **Ringkasan data historis** — menampilkan informasi kejadian gempa berdasarkan periode dan kategori magnitudo.
- **Visualisasi analitik** — menyajikan tren dan distribusi data gempa dalam bentuk grafik.
- **Filter data** — membantu pengguna meninjau data berdasarkan tahun dan kategori yang tersedia pada dashboard.
- **Validasi data** — backend memeriksa konsistensi total data dan rincian magnitudo sebelum data disajikan.
- **Peta pemantauan episenter** — menampilkan informasi lokasi gempa yang memenuhi penyaringan wilayah Bantul/DIY dan koordinat yang valid.
- **Informasi gempa terkini** — mengambil feed gempa dari BMKG dan menyediakan pembaruan informasi.
- **API terdokumentasi** — endpoint backend dapat diperiksa melalui Swagger UI.

## Sumber Data

### 1. Sedata Sebantul

Data historis diambil dari portal data Kabupaten Bantul, pada indikator **Jumlah kejadian gempa menurut bulan dan magnitudo** dengan kode indikator `9.24.0002`.

- Portal: [Sedata Sebantul – Detail Indikator](https://data.bantulkab.go.id/search/detail?data_id=9.24.0002&ryear=2024+-+2026)
- Periode yang dikonfigurasi pada aplikasi: 2024–2026.
- Data diproses oleh backend FastAPI dan melewati pemeriksaan validasi sebelum dikirim ke frontend.

### 2. BMKG

Informasi gempa terkini diambil dari feed BMKG:

- Feed: [Data gempa terkini BMKG](https://data.bmkg.go.id/DataMKG/TEWS/autogempa.json)
- Widget frontend memperbarui feed secara berkala dan menyediakan pembaruan manual.
- Peta menerapkan penyaringan wilayah Bantul/DIY serta pemeriksaan koordinat sebelum menampilkan penanda.

> **Catatan:** Feed gempa BMKG merupakan feed nasional. Peta pada aplikasi menyaring informasi berdasarkan teks wilayah dan koordinat yang tersedia; karena itu, peta bukan representasi seluruh kejadian gempa nasional.

## Arsitektur Aplikasi

```text
Pengguna
   |
   v
Frontend React + Vite (Vercel)
   |                         \
   | HTTPS API                \ Feed BMKG
   v                           v
Backend FastAPI (Vercel)      BMKG
   |
   v
Portal data Sedata Sebantul
```

Frontend dan backend dideploy sebagai dua proyek Vercel yang terpisah:

- **Frontend:** [dashboard-analitik-gempa-bantul-bdj.vercel.app](https://dashboard-analitik-gempa-bantul-bdj.vercel.app)
- **Backend API:** [dashboard-analitik-gempa-bantul.vercel.app](https://dashboard-analitik-gempa-bantul.vercel.app)
- **Swagger UI:** [Dokumentasi API](https://dashboard-analitik-gempa-bantul.vercel.app/docs)

## Teknologi

| Bagian | Teknologi |
|---|---|
| Bahasa backend | Python |
| Backend API | FastAPI |
| Pengambilan HTTP | HTTPX |
| Pengolahan data | Pandas |
| Konfigurasi environment | python-dotenv |
| Bahasa frontend | JavaScript |
| UI frontend | React 19 |
| Build tool | Vite |
| Grafik | Recharts, ApexCharts |
| Peta | Leaflet, OpenStreetMap |
| Animasi dan notifikasi | Framer Motion, React Hot Toast |
| Hosting | Vercel |
| Version control | Git dan GitHub |

## Menjalankan Proyek Secara Lokal

### Prasyarat

- Python sesuai versi yang kompatibel dengan dependensi proyek.
- Node.js dan npm.
- Git.

### 1. Clone repository

```bash
git clone https://github.com/bhaktiwahyuofficial-eng/dashboard-analitik-gempa-bantul.git
cd dashboard-analitik-gempa-bantul
```

### 2. Menyiapkan backend

Buat dan aktifkan virtual environment (contoh Windows PowerShell):

```powershell
python -m venv env
.\env\Scripts\Activate.ps1
```

Pasang dependensi:

```powershell
pip install -r requirements.txt
```

Salin `.env.example` menjadi `.env`, lalu sesuaikan konfigurasi jika diperlukan:

```env
DEFAULT_INSTANSI_CD=20020
IZINKAN_RINCIAN_KOSONG=1
```

Jalankan backend:

```powershell
uvicorn main:app --reload
```

Backend lokal berjalan pada `http://127.0.0.1:8000`.

Dokumentasi API lokal: `http://127.0.0.1:8000/docs`.

### 3. Menyiapkan frontend

Buka terminal baru:

```powershell
cd frontend-dashboard
npm ci
```

Salin `frontend-dashboard/.env.example` menjadi `frontend-dashboard/.env`, lalu isi alamat backend:

```env
VITE_API_BASE_URL=http://127.0.0.1:8000
```

Jalankan frontend:

```powershell
npm run dev
```

Vite akan menampilkan alamat lokal frontend pada terminal.

Untuk membuat build produksi lokal:

```powershell
npm run build
```

## Endpoint API

| Method | Endpoint | Kegunaan |
|---|---|---|
| GET | `/api/dashboard-data` | Mengambil data dashboard |
| GET | `/api/debug-validation` | Memeriksa hasil validasi data |

Dokumentasi interaktif tersedia di `/docs` pada alamat backend.

## Konfigurasi Deployment

### Backend — Vercel

Environment variables yang digunakan:

| Key | Contoh nilai |
|---|---|
| `DEFAULT_INSTANSI_CD` | `20020` |
| `IZINKAN_RINCIAN_KOSONG` | `1` |

### Frontend — Vercel

Atur Root Directory ke `frontend-dashboard`, kemudian tambahkan:

| Key | Contoh nilai |
|---|---|
| `VITE_API_BASE_URL` | `https://dashboard-analitik-gempa-bantul.vercel.app` |

Jangan mengunggah file `.env` yang berisi konfigurasi lokal atau rahasia ke repository. Gunakan `.env.example` sebagai contoh konfigurasi.

## Struktur Repository

```text
dashboard-analitik-gempa-bantul/
├── main.py
├── requirements.txt
├── .env.example
├── README.md
└── frontend-dashboard/
    ├── package.json
    ├── package-lock.json
    ├── .env.example
    ├── index.html
    └── src/
        ├── App.jsx
        ├── App.css
        ├── index.css
        └── components/
            ├── GrafikTrenKebencanaan.jsx
            ├── Header.jsx
            ├── HeaderPemisahBantul.jsx
            ├── IndikatorSkalaGempa.jsx
            ├── PetaEpisenterGempa.jsx
            └── WidgetGempaTerkini.jsx
```

## Batasan dan Catatan

- Ketersediaan dashboard bergantung pada akses ke portal Sedata Sebantul dan layanan BMKG.
- Isi dan waktu pemutakhiran data mengikuti sumber masing-masing; waktu pengambilan oleh dashboard tidak selalu sama dengan waktu pemutakhiran portal sumber.
- Informasi yang ditampilkan merupakan sarana pemantauan dan analisis data, bukan sistem peringatan dini resmi.
- Paket hosting dan batas penggunaan mengikuti ketentuan layanan Vercel yang berlaku.

## Lisensi

Belum ada lisensi open-source yang ditetapkan pada repository ini. Penggunaan ulang kode harus mendapat izin pemilik repository sampai lisensi ditambahkan.
