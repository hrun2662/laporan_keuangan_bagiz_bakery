# Bagiz Bakery — Pencatatan Keuangan Pabrik Roti Bonnita

Aplikasi web pembukuan produksi UMKM **Bagiz Bakery (Pabrik Roti Bonnita)** yang dibangun dengan **React (Vite) + TypeScript + Tailwind CSS + Supabase (PostgreSQL, Auth, Realtime & Private Storage)**.

## Fitur Utama
- **Pemisahan Tegas Arus Kas:** Kas Usaha, Prive (Pengambilan Pribadi), Setoran Modal Pemilik, dan Buku Keuangan Pribadi terisolasi penuh.
- **Akuntansi Akurat:** Prive mengurangi saldo kas usaha tanpa mengurangi Laba Bersih Operasional; Setoran Modal menambah kas usaha tanpa dihitung sebagai omzet; Transaksi Pribadi tidak menyentuh laporan usaha.
- **Buku Utang & Piutang:** Pencatatan piutang warung/reseller dan utang supplier beserta pembayaran cicilan/lunas atomik via RPC PostgreSQL.
- **Laporan Laba-Rugi & Ekspor:** Perhitungan HPP Bahan Baku vs Biaya Operasional, ekspor CSV (UTF-8 BOM untuk Excel), serta cetak PDF berkop Bagiz Bakery.
- **Lampiran Nota Aman:** Upload foto nota (JPG/PNG/WebP maks. 3 MB) ke bucket privat Supabase Storage dengan Signed URL.

## Langkah Menghubungkan Supabase (Lokal)
1. Buat proyek baru di [Supabase Dashboard](https://supabase.com/dashboard).
2. Buka **SQL Editor** → **New query**, tempel seluruh isi file `supabase/schema.sql`, lalu klik **Run**.
   - Skrip otomatis membuat tabel (`profiles`, `wallets`, `categories`, `transactions`, `debts_receivables`), trigger validasi scope dompet, RPC `record_debt_payment`, RLS ketat berbasis `auth.uid()`, serta bucket privat `receipts`.
3. Buka **Project Settings → API**, salin **Project URL** dan **anon public key**.
4. Salin `.env.example` menjadi `.env`:
   ```bash
   cp .env.example .env
   ```
   Isi `VITE_SUPABASE_URL` dan `VITE_SUPABASE_ANON_KEY` (jangan pernah menaruh `service_role` key di frontend).
5. Jalankan aplikasi secara lokal:
   ```bash
   npm install
   npm run dev
   ```

## Langkah Deploy ke Vercel
1. Push repositori proyek ke GitHub.
2. Buka [Vercel](https://vercel.com), pilih **Add New Project**, lalu import repositori tersebut.
3. Pada bagian **Environment Variables**, tambahkan:
   - `VITE_SUPABASE_URL`
   - `VITE_SUPABASE_ANON_KEY`
4. Biarkan build command `npm run build` dan output directory `dist`, lalu klik **Deploy**.
5. Di Supabase Dashboard → **Authentication → URL Configuration**, tambahkan URL domain Vercel Anda ke **Site URL** dan **Redirect URLs**.
