import { useMemo, useState } from 'react';
import { Download, Printer } from 'lucide-react';
import type { Category, Profile, Transaction } from '../types/finance';
import { calculateProfitLoss } from '../utils/finance';
import {
  formatDateID,
  formatDateTimeWIB,
  formatMonthYearID,
  formatRupiah,
  getJakartaCurrentMonth,
  getJakartaToday,
  getMonthDateRange,
} from '../utils/format';
import { downloadCsvFile, generateProfitLossCsv } from '../utils/csv';

interface ReportsPageProps {
  profile: Profile | null;
  categories: Category[];
  transactions: Transaction[];
  loading: boolean;
}

export function ReportsPage({ profile, categories, transactions, loading }: ReportsPageProps) {
  const today = getJakartaToday();
  const [mode, setMode] = useState<'month' | 'custom'>('month');
  const [selectedMonth, setSelectedMonth] = useState(getJakartaCurrentMonth());
  const [customStart, setCustomStart] = useState(`${today.slice(0, 7)}-01`);
  const [customEnd, setCustomEnd] = useState(today);

  const range = useMemo(() => {
    if (mode === 'month') {
      const { startDate, endDate } = getMonthDateRange(selectedMonth);
      return {
        startDate,
        endDate,
        label: formatMonthYearID(selectedMonth),
      };
    }
    const orderedStart = customStart <= customEnd ? customStart : customEnd;
    const orderedEnd = customStart <= customEnd ? customEnd : customStart;
    return {
      startDate: orderedStart,
      endDate: orderedEnd,
      label: `${formatDateID(orderedStart)} – ${formatDateID(orderedEnd)}`,
    };
  }, [mode, selectedMonth, customStart, customEnd]);

  const summary = useMemo(
    () => calculateProfitLoss(transactions, categories, range.startDate, range.endDate),
    [transactions, categories, range.startDate, range.endDate]
  );

  const businessName = profile?.business_name || 'Bagiz Bakery — Pabrik Roti Bonnita';

  function handleExportCsv() {
    const csv = generateProfitLossCsv(summary, range.label, businessName);
    const filenameDate = mode === 'month' ? selectedMonth : `${range.startDate}_${range.endDate}`;
    downloadCsvFile(`laporan-laba-rugi-bagiz-bakery-${filenameDate}.csv`, csv);
  }

  function handlePrint() {
    window.print();
  }

  if (loading) {
    return (
      <div className="space-y-4" aria-busy="true" aria-label="Memuat laporan laba rugi">
        <div className="h-14 animate-pulse rounded-xl bg-stone-200" />
        <div className="h-96 animate-pulse rounded-2xl border border-stone-200 bg-white" />
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {/* Toolbar Kontrol Laporan (disembunyikan saat print) */}
      <section className="no-print rounded-2xl border border-stone-200 bg-white p-4 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex rounded-xl bg-stone-100 p-1">
            <button
              type="button"
              onClick={() => setMode('month')}
              className={`min-h-[36px] rounded-lg px-3 py-1.5 text-xs font-semibold ${
                mode === 'month' ? 'bg-white text-stone-900 shadow-xs' : 'text-stone-600'
              }`}
            >
              Per Bulan
            </button>
            <button
              type="button"
              onClick={() => setMode('custom')}
              className={`min-h-[36px] rounded-lg px-3 py-1.5 text-xs font-semibold ${
                mode === 'custom' ? 'bg-white text-stone-900 shadow-xs' : 'text-stone-600'
              }`}
            >
              Rentang Tanggal
            </button>
          </div>

          {mode === 'month' ? (
            <input
              type="month"
              aria-label="Pilih bulan laporan"
              value={selectedMonth}
              onChange={(e) => setSelectedMonth(e.target.value)}
              className="rounded-xl border border-stone-300 bg-white px-3 py-2 text-sm text-stone-900"
            />
          ) : (
            <div className="flex flex-wrap items-center gap-2">
              <input
                type="date"
                aria-label="Tanggal mulai laporan"
                value={customStart}
                onChange={(e) => setCustomStart(e.target.value)}
                className="rounded-xl border border-stone-300 bg-white px-3 py-2 text-xs text-stone-900"
              />
              <span className="text-xs text-stone-500">s/d</span>
              <input
                type="date"
                aria-label="Tanggal akhir laporan"
                value={customEnd}
                onChange={(e) => setCustomEnd(e.target.value)}
                className="rounded-xl border border-stone-300 bg-white px-3 py-2 text-xs text-stone-900"
              />
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleExportCsv}
            className="inline-flex min-h-[40px] items-center gap-2 rounded-xl border border-stone-200 bg-white px-4 py-2 text-xs font-semibold text-stone-700 hover:bg-stone-50 whitespace-nowrap"
          >
            <Download className="h-4 w-4" aria-hidden="true" />
            Ekspor CSV (Excel)
          </button>
          <button
            type="button"
            onClick={handlePrint}
            className="inline-flex min-h-[40px] items-center gap-2 rounded-xl bg-amber-700 px-4 py-2 text-xs font-semibold text-white hover:bg-amber-800 whitespace-nowrap"
          >
            <Printer className="h-4 w-4" aria-hidden="true" />
            Cetak / Simpan PDF
          </button>
        </div>
      </section>

      {/* Lembar Laporan Laba-Rugi Berkop Bagiz Bakery */}
      <article className="rounded-2xl border border-stone-200 bg-white p-6 sm:p-8 space-y-8 print:border-0 print:p-0 print:shadow-none">
        {/* Kop Resmi Laporan */}
        <header className="border-b-2 border-stone-900 pb-5 flex flex-col sm:flex-row sm:items-end sm:justify-between gap-3">
          <div>
            <p className="text-xs font-semibold tracking-wide text-amber-800">
              LAPORAN LABA-RUGI OPERASIONAL
            </p>
            <h2 className="mt-1 text-xl sm:text-2xl font-bold text-stone-900">
              Bagiz Bakery — Pabrik Roti Bonnita
            </h2>
            {profile?.owner_name && (
              <p className="mt-0.5 text-xs text-stone-600">Pemilik: {profile.owner_name}</p>
            )}
          </div>
          <div className="sm:text-right text-xs text-stone-600">
            <p className="font-semibold text-stone-900">Periode: {range.label}</p>
            <p className="mt-0.5">Dicetak: {formatDateTimeWIB(new Date().toISOString())}</p>
          </div>
        </header>

        {/* 1. Omzet Penjualan */}
        <section className="print-break-inside-avoid">
          <h3 className="text-sm font-bold text-stone-900 border-b border-stone-200 pb-2">
            1. Pendapatan / Omzet Penjualan Usaha
          </h3>
          {summary.omzetBreakdown.length === 0 ? (
            <p className="py-3 text-xs text-stone-500">
              Belum ada pemasukan penjualan usaha pada periode ini.
            </p>
          ) : (
            <table className="w-full text-sm mt-2">
              <tbody className="divide-y divide-stone-100">
                {summary.omzetBreakdown.map((item) => (
                  <tr key={item.categoryId}>
                    <td className="py-2 text-stone-700">
                      {item.categoryName}{' '}
                      <span className="text-xs text-stone-400">({item.count}x)</span>
                    </td>
                    <td className="py-2 text-right font-mono font-medium text-stone-900 tabular-nums">
                      {formatRupiah(item.amount)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
          <div className="mt-2 flex items-center justify-between border-t border-stone-200 pt-2.5 text-sm font-bold">
            <span className="text-stone-900">Total Omzet Penjualan</span>
            <span className="font-mono text-emerald-700 tabular-nums">
              {formatRupiah(summary.omzet)}
            </span>
          </div>
        </section>

        {/* 2. Biaya Bahan Baku (HPP) */}
        <section className="print-break-inside-avoid">
          <h3 className="text-sm font-bold text-stone-900 border-b border-stone-200 pb-2">
            2. Biaya Bahan Baku Produksi (HPP)
          </h3>
          {summary.bahanBakuBreakdown.length === 0 ? (
            <p className="py-3 text-xs text-stone-500">
              Belum ada catatan pembelian bahan baku pada periode ini.
            </p>
          ) : (
            <table className="w-full text-sm mt-2">
              <tbody className="divide-y divide-stone-100">
                {summary.bahanBakuBreakdown.map((item) => (
                  <tr key={item.categoryId}>
                    <td className="py-2 text-stone-700">
                      {item.categoryName}{' '}
                      <span className="text-xs text-stone-400">({item.count}x)</span>
                    </td>
                    <td className="py-2 text-right font-mono font-medium text-stone-900 tabular-nums">
                      {formatRupiah(item.amount)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
          <div className="mt-2 flex items-center justify-between border-t border-stone-200 pt-2.5 text-sm font-bold">
            <span className="text-stone-900">Subtotal Biaya Bahan Baku</span>
            <span className="font-mono text-rose-700 tabular-nums">
              {formatRupiah(summary.biayaBahanBaku)}
            </span>
          </div>
        </section>

        {/* 3. Biaya Operasional */}
        <section className="print-break-inside-avoid">
          <h3 className="text-sm font-bold text-stone-900 border-b border-stone-200 pb-2">
            3. Biaya Operasional Usaha
          </h3>
          {summary.operasionalBreakdown.length === 0 ? (
            <p className="py-3 text-xs text-stone-500">
              Belum ada catatan biaya operasional pada periode ini.
            </p>
          ) : (
            <table className="w-full text-sm mt-2">
              <tbody className="divide-y divide-stone-100">
                {summary.operasionalBreakdown.map((item) => (
                  <tr key={item.categoryId}>
                    <td className="py-2 text-stone-700">
                      {item.categoryName}{' '}
                      <span className="text-xs text-stone-400">({item.count}x)</span>
                    </td>
                    <td className="py-2 text-right font-mono font-medium text-stone-900 tabular-nums">
                      {formatRupiah(item.amount)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
          <div className="mt-2 flex items-center justify-between border-t border-stone-200 pt-2.5 text-sm font-bold">
            <span className="text-stone-900">Subtotal Biaya Operasional</span>
            <span className="font-mono text-rose-700 tabular-nums">
              {formatRupiah(summary.biayaOperasional)}
            </span>
          </div>
        </section>

        {/* 4. Rekap Laba Bersih Operasional */}
        <section className="print-break-inside-avoid rounded-xl border border-stone-300 bg-stone-50 p-4 space-y-2">
          <div className="flex items-center justify-between text-xs text-stone-600">
            <span>Total Pengeluaran Usaha (Bahan Baku + Operasional)</span>
            <span className="font-mono font-semibold text-rose-700 tabular-nums">
              {formatRupiah(summary.totalPengeluaranUsaha)}
            </span>
          </div>
          <div className="flex items-center justify-between border-t border-stone-200 pt-2.5 text-base font-bold">
            <span className="text-stone-900">Laba Bersih Operasional</span>
            <span
              className={`font-mono text-lg tabular-nums ${
                summary.labaBersihOperasional >= 0 ? 'text-emerald-700' : 'text-rose-700'
              }`}
            >
              {formatRupiah(summary.labaBersihOperasional)}
            </span>
          </div>
          <p className="text-[11px] text-stone-500">
            Laba bersih murni dihitung dari Omzet Penjualan dikurangi Pengeluaran Usaha. Setoran
            modal, prive pemilik, dan transaksi pribadi tidak dicampurkan ke dalam laba.
          </p>
        </section>

        {/* 5. Ringkasan Mutasi Modal & Prive (Terpisah) */}
        <section className="print-break-inside-avoid rounded-xl border border-amber-200 bg-amber-50/50 p-4">
          <h3 className="text-sm font-bold text-amber-950">
            Ringkasan Mutasi Modal & Prive Pemilik (Di Luar Laba-Rugi)
          </h3>
          <p className="mt-0.5 text-xs text-amber-900/80">
            Bagian ini memengaruhi Saldo Kas Usaha, namun terpisah dari perhitungan laba operasional.
          </p>
          <div className="mt-3 space-y-2 text-sm">
            <div className="flex items-center justify-between">
              <span className="text-stone-700">Setoran Modal Pemilik</span>
              <span className="font-mono font-semibold text-stone-900 tabular-nums">
                + {formatRupiah(summary.totalModalMasuk)}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-stone-700">Prive / Pengambilan Pribadi</span>
              <span className="font-mono font-semibold text-amber-900 tabular-nums">
                - {formatRupiah(summary.totalPrive)}
              </span>
            </div>
          </div>
        </section>
      </article>
    </div>
  );
}
