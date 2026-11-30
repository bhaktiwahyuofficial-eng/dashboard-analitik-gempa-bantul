# Dashboard Analitik Kejadian Gempa Kabupaten Bantul

Dashboard berbasis web untuk menyajikan analisis data historis kejadian gempa Kabupaten Bantul serta informasi gempa terkini dari BMKG. Aplikasi memisahkan data historis yang diolah melalui backend dari feed gempa terkini yang diambil langsung oleh frontend.

## Gambaran umum

Aplikasi terdiri dari dua bagian utama:

- **Backend (FastAPI):** mengambil data indikator `9.24.0002` dari halaman detail Sedata Sebantul, mem-parsing tabel sumber, melakukan pemeriksaan konsistensi, dan menyediakan data historis melalui API.
- **Frontend (React + Vite):** menampilkan dashboard, grafik analitik, peta episenter, serta informasi gempa terkini dari BMKG.

## Fitur

- Visualisasi data historis kejadian gempa per bulan untuk tahun 2024, 2025, dan 2026.
- Pengelompokan rincian berdasarkan kategori magnitudo.
- Pemeriksaan konsistensi antara indikator utama, total bulanan, dan rincian magnitudo.
- Endpoint diagnostik untuk membantu memeriksa masalah pembacaan dan validasi sumber.
- Informasi gempa terkini dari feed BMKG, termasuk magnitudo, waktu, wilayah, koordinat, kedalaman, dan informasi lain yang tersedia pada respons sumber.
- Pembaruan feed gempa terkini secara berkala setiap 120 detik, dengan tombol refresh manual.
- Peta Leaflet yang berpusat di Kabupaten Bantul. Marker episenter hanya ditampilkan apabila teks wilayah pada laporan BMKG menyebut Bantul/DIY dan koordinatnya valid.

## Sumber data dan batasan

### Data historis

- **Sumber:** Sedata Sebantul, halaman detail indikator.
- **Kode indikator:** `9.24.0002`.
- **Periode yang diminta backend:** 2024–2026.
- **Halaman sumber:** <https://data.bantulkab.go.id/search/detail>

Backend mengambil halaman sumber secara langsung, kemudian membaca tabel HTML. Data pada endpoint dashboard hanya dikirim apabila pemeriksaan validasi backend berhasil. Jika sumber tidak dapat diakses atau data tidak lolos validasi, endpoint `/api/dashboard-data` mengembalikan HTTP 503; aplikasi tidak mengganti data sumber dengan data demo. Rincian yang tidak tersedia pada sumber tidak boleh dianggap sebagai angka nol atau angka perkiraan.

### Gempa terkini

- **Sumber:** BMKG – feed gempa terkini (TEWS).
- **Endpoint JSON:** <https://data.bmkg.go.id/DataMKG/TEWS/autogempa.json>
- **Direktori aset TEWS:** <https://data.bmkg.go.id/DataMKG/TEWS/>

Widget gempa terkini dan peta mengambil feed BMKG langsung dari browser. Karena feed tersebut berisi laporan gempa terkini berskala nasional, laporan yang tampil tidak selalu merupakan kejadian di Kabupaten Bantul. Peta tetap berpusat di Bantul dan hanya menambahkan marker apabila keterangan wilayah laporan menyebut Bantul atau wilayah DIY yang dikenali aplikasi serta koordinatnya valid. Peta ini bukan peta bahaya atau peta risiko dan tidak menyimpulkan bahwa suatu wilayah aman atau tidak aman.

### Peta dasar

Peta menggunakan Leaflet dengan tile OpenStreetMap. Atribusi OpenStreetMap ditampilkan di dalam peta.

## Teknologi

### Backend

- Python
- FastAPI
- Uvicorn
- HTTPX
- pandas
- python-dotenv

### Frontend

- React
- Vite
- Axios
- Recharts dan ApexCharts
- Leaflet
- Tailwind CSS
- Framer Motion
- Lucide React
- React Hot Toast

## Struktur direktori

```text
bantul-dashboard/
├── main.py
├── requirements.txt
├── .env.example
├── .gitignore
└── frontend-dashboard/
    ├── .env.example
    ├── package.json
    ├── package-lock.json
    ├── index.html
    ├── vite.config.js
    ├── public/
    └── src/
        ├── App.jsx
        ├── App.css
        ├── index.css
        ├── main.jsx
        ├── assets/
        └── components/
```

Folder virtual environment (`env`), `node_modules`, cache Python, dan hasil build (`dist`) tidak perlu disimpan di repositori.

## Persyaratan

- Python yang kompatibel dengan versi paket pada `requirements.txt`.
- Node.js dan npm yang kompatibel dengan Vite pada `frontend-dashboard/package.json`.
- Koneksi internet untuk mengambil data Sedata Sebantul, feed BMKG, dan tile OpenStreetMap.

Periksa instalasi:

```powershell
python --version
node --version
npm --version
```

## Instalasi dan menjalankan aplikasi

### 1. Siapkan backend

Buka PowerShell pada direktori utama proyek:

```powershell
python -m venv env
.\env\Scripts\Activate.ps1
python -m pip install --upgrade pip
pip install -r requirements.txt
Copy-Item .env.example .env
```

Buka `.env` dan sesuaikan nilai konfigurasi jika diperlukan:

```dotenv
DEFAULT_INSTANSI_CD=20020
IZINKAN_RINCIAN_KOSONG=1
```

Keterangan:

- `DEFAULT_INSTANSI_CD`: kode instansi yang dikirim pada header permintaan ke Sedata Sebantul. Kode bawaan pada contoh adalah `20020`.
- `IZINKAN_RINCIAN_KOSONG`: pengaturan kebijakan untuk rincian magnitudo yang kosong. Nilai bawaan `1`; nilai `0` mengaktifkan perilaku validasi yang lebih ketat.

Jalankan backend:

```powershell
uvicorn main:app --reload
```

Backend berjalan secara default pada `http://127.0.0.1:8000`.

### 2. Siapkan frontend

Buka terminal PowerShell kedua, lalu masuk ke direktori frontend:

```powershell
Set-Location .\frontend-dashboard
npm install
Copy-Item .env.example .env
```

Isi `.env` frontend:

```dotenv
VITE_API_BASE_URL=http://127.0.0.1:8000
```

Jalankan frontend:

```powershell
npm run dev
```

Buka alamat yang ditampilkan Vite di terminal (umumnya `http://localhost:5173`). Biarkan backend dan frontend berjalan pada terminal masing-masing.

## Endpoint backend

| Method | Endpoint | Fungsi |
|---|---|---|
| `GET` | `/api/dashboard-data` | Mengambil data dashboard historis setelah validasi berhasil. Dapat mengembalikan HTTP 503 apabila sumber tidak tersedia atau validasi gagal. |
| `GET` | `/api/debug-validation` | Menampilkan informasi pembacaan sumber, diagnostik, dan hasil validasi untuk keperluan pemeriksaan. |

Contoh membuka endpoint secara lokal:

- <http://127.0.0.1:8000/api/dashboard-data>
- <http://127.0.0.1:8000/api/debug-validation>

## Pemeriksaan sebelum publikasi

Frontend dapat diuji dengan perintah berikut dari direktori `frontend-dashboard`:

```powershell
npm audit
npm run build
```

Build frontend yang telah diuji pada lingkungan pengembangan menghasilkan build produksi. Vite dapat menampilkan peringatan ukuran chunk JavaScript; peringatan tersebut bukan kegagalan build dan dapat menjadi pekerjaan optimasi berikutnya.

## Catatan keamanan dan penggunaan

- Jangan mengunggah `.env`, token, password, atau konfigurasi lokal yang bersifat rahasia.
- Gunakan `.env.example` sebagai contoh konfigurasi; jangan menyalin nilai rahasia ke dalamnya.
- Endpoint `/api/debug-validation` ditujukan untuk diagnostik. Pertimbangkan pembatasan akses atau penonaktifan pada deployment publik apabila detail diagnostik tidak perlu diekspos.
- Konfigurasi CORS backend saat ini mengizinkan semua origin untuk kebutuhan pengembangan. Sebelum deployment publik, batasi `allow_origins` ke domain frontend yang benar-benar digunakan dan tinjau kembali pengaturan kredensial.
- Feed BMKG diakses langsung oleh browser sehingga ketersediaan widget bergantung pada layanan sumber dan kebijakan akses browser dari sumber tersebut.
- Repositori ini belum menetapkan lisensi. Tambahkan file lisensi hanya setelah hak atas kode, aset, dan materi yang digunakan dipastikan.

## Status pengembangan

Proyek ini merupakan dashboard analitik dan pemantauan informasi gempa. Data historis bergantung pada ketersediaan serta kelengkapan sumber Sedata Sebantul, sedangkan data gempa terkini bergantung pada feed BMKG. Informasi pada dashboard tidak menggantikan informasi resmi kebencanaan atau penilaian teknis dari instansi berwenang.
