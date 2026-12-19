# Portal Unduh Sertifikat Siswa — SD National Global School

Platform web ringan berbasis **HTML + Google Apps Script** yang membaca data langsung dari Google Sheets **A. Directory & Ops - SD National Global School** (`Absen Siswa Sesi 1`, `Absen Siswa Sesi 2`, dan `Absen Siswa Sesi 3`).

## Fitur Utama

- **Filter Rombel:** Pilihan cepat `Semua`, `Sesi 1`, `Sesi 2`, dan `Sesi 3` lengkap dengan jumlah siswa per rombel.
- **Pencarian + Dropdown (Combobox):** Bisa langsung mengetik nama siswa (nama lengkap, nama panggilan, atau kelas) maupun membuka daftar dropdown dan memilih dengan klik atau keyboard.
- **Pratinjau & Unduh Langsung:** Tautan Google Drive yang diisi di kolom `I` (`Link Certificate`) otomatis dikonversi menjadi pratinjau embedded dan tombol **Unduh Sertifikat** (`uc?export=download&id=...`).
- **Dual Mode:** Satu file `index.html` bisa dijalankan langsung sebagai Web App Google Apps Script **atau** di-host di GitHub Pages (mengambil data JSON dari endpoint `?action=api` Apps Script).

## Struktur File

- `Code.gs` — Backend Google Apps Script (membaca 3 tab rombel + cache 2 menit + konversi link Google Drive).
- `index.html` — Antarmuka web responsif (mobile & desktop).
- `appsscript.json` — Manifest standar Apps Script (timezone `Asia/Jakarta`, runtime V8).

## Cara Deploy di Google Apps Script (Paling Cepat)

1. Buka Google Sheets **A. Directory & Ops - SD National Global School**.
2. Klik menu **Extensions → Apps Script**.
3. Ganti seluruh isi `Code.gs` dengan isi file [`Code.gs`](./Code.gs).
4. Klik tombol **`+` → HTML**, beri nama persis `index` (tanpa `.html`), lalu tempel seluruh isi [`index.html`](./index.html).
5. Simpan (`Cmd+S` / `Ctrl+S`), lalu klik **Deploy → New deployment**:
   - Type: **Web app**
   - Execute as: **Me**
   - Who has access: **Anyone**
6. Klik **Deploy**, berikan izin akses Spreadsheet, lalu salin URL Web App (`https://script.google.com/macros/s/.../exec`).

## Cara Hosting Frontend di GitHub Pages (Opsional)

1. Selesaikan langkah Deploy Apps Script di atas dan salin URL Web App-nya.
2. Buka `index.html`, lalu isi konstanta:
   ```js
   const APPS_SCRIPT_API_URL = 'https://script.google.com/macros/s/ISI_URL_ANDA/exec';
   ```
3. Commit & push ke GitHub, lalu aktifkan **Settings → Pages → Branch `main` / root**.

## Catatan Link Sertifikat

Pastikan file sertifikat di Google Drive sudah diatur aksesnya menjadi **Anyone with the link (Viewer)** agar siswa dan orang tua bisa melihat pratinjau dan mengunduh tanpa kendala izin.
