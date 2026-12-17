import { useMemo, useState } from 'react';
import {
  ArrowDownRight,
  ArrowUpRight,
  BookOpen,
  Coins,
  Plus,
  TrendingUp,
  Wallet as WalletIcon,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type {
  AppPage,
  Category,
  PeriodPreset,
  Transaction,
  Wallet,
} from '../types/finance';
import {
  buildDailyTrendData,
  buildExpenseCategoryChart,
  calculateProfitLoss,
  calculateScopeBalances,
  calculateWalletBalances,
  TRANSACTION_TYPE_LABELS,
} from '../utils/finance';
import { formatDateID, formatRupiah, getJakartaToday, getPeriodDateRange } from '../utils/format';

interface DashboardPageProps {
  wallets: Wallet[];
  categories: Category[];
  transactions: Transaction[];
  loading: boolean;
  onOpenNewTransaction: () => void;
  onSelectTransaction: (tx: Transaction) => void;
  onNavigate: (page: AppPage) => void;
}

const PERIOD_OPTIONS: { id: PeriodPreset; label: string }[] = [
  { id: 'today', label: 'Hari Ini' },
  { id: '7days', label: '7 Hari Terakhir' },
  { id: 'month', label: 'Bulan Ini' },
  { id: 'custom', label: 'Rentang Kustom' },
];

export function DashboardPage({
  wallets,
  categories,
  transactions,
  loading,
  onOpenNewTransaction,
  onSelectTransaction,
  onNavigate,
}: DashboardPageProps) {
  const today = getJakartaToday();
  const [preset, setPreset] = useState<PeriodPreset>('month');
  const [customStart, setCustomStart] = useState(`${today.slice(0, 7)}-01`);
  const [customEnd, setCustomEnd] = useState(today);

  const range = useMemo(
    () => getPeriodDateRange(preset, customStart, customEnd),
    [preset, customStart, customEnd]
  );

  const walletsWithBalance = useMemo(
    () => calculateWalletBalances(wallets, transactions),
    [wallets, transactions]
  );

  const { businessBalance } = useMemo(
    () => calculateScopeBalances(walletsWithBalance),
    [walletsWithBalance]
  );

  const businessWallets = useMemo(
    () => walletsWithBalance.filter((w) => w.scope === 'usaha' && w.is_active),
    [walletsWithBalance]
  );

  const profitLoss = useMemo(
    () => calculateProfitLoss(transactions, categories, range.startDate, range.endDate),
    [transactions, categories, range.startDate, range.endDate]
  );

  const trendData = useMemo(
    () => buildDailyTrendData(transactions, range.startDate, range.endDate),
    [transactions, range.startDate, range.endDate]
  );

  const hasChartActivity = useMemo(
    () => trendData.some((d) => d.omzet > 0 || d.pengeluaran > 0),
    [trendData]
  );

  const expenseBreakdown = useMemo(
    () => buildExpenseCategoryChart(transactions, categories, range.startDate, range.endDate),
    [transactions, categories, range.startDate, range.endDate]
  );

  const recentBusinessTransactions = useMemo(() => {
    return transactions
      .filter((tx) => tx.type === 'usaha_masuk' || tx.type === 'usaha_keluar')
      .slice(0, 5);
  }, [transactions]);

  const walletMap = useMemo(() => new Map(wallets.map((w) => [w.id, w])), [wallets]);
  const categoryMap = useMemo(() => new Map(categories.map((c) => [c.id, c])), [categories]);

  const needsSetup = !loading && (wallets.length === 0 || categories.length === 0);

  if (loading) {
    return (
      <div className="space-y-6" aria-busy="true" aria-label="Memuat ringkasan usaha">
        <div className="h-10 w-72 animate-pulse rounded-xl bg-stone-200" />
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          {[0, 1, 2, 3].map((idx) => (
            <div key={idx} className="h-32 animate-pulse rounded-2xl border border-stone-200 bg-white p-5" />
          ))}
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          <div className="lg:col-span-2 h-80 animate-pulse rounded-2xl border border-stone-200 bg-white" />
          <div className="h-80 animate-pulse rounded-2xl border border-stone-200 bg-white" />
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Banner Setup Awal jika dompet / kategori masih kosong */}
      {needsSetup && (
        <section className="rounded-2xl border border-amber-200 bg-amber-50 p-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h2 className="text-base font-bold text-amber-950">
              Siapkan Dompet & Kategori Bagiz Bakery
            </h2>
            <p className="mt-1 text-sm text-amber-900">
              Tambahkan dompet kas usaha (mis. Kas Laci Bakery, Rekening BCA Usaha) dan buat
              kategori standar bakery sebelum mencatat transaksi pertama.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('settings')}
            className="inline-flex min-h-[44px] shrink-0 items-center justify-center rounded-xl bg-amber-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-amber-800 whitespace-nowrap"
          >
            Atur Dompet & Kategori
          </button>
        </section>
      )}

      {/* Filter Periode */}
      <section className="flex flex-col md:flex-row md:items-center md:justify-between gap-3">
        <div>
          <p className="text-xs font-medium text-stone-500">Periode Laporan · Zona WIB</p>
          <p className="text-sm font-semibold text-stone-900">{range.label}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex flex-wrap items-center gap-1 rounded-xl bg-stone-200/70 p-1">
            {PERIOD_OPTIONS.map((opt) => {
              const active = preset === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setPreset(opt.id)}
                  className={`min-h-[36px] rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                    active
                      ? 'bg-white text-stone-900 shadow-xs'
                      : 'text-stone-600 hover:text-stone-900'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>

          {preset === 'custom' && (
            <div className="flex items-center gap-2">
              <input
                type="date"
                aria-label="Tanggal mulai"
                value={customStart}
                onChange={(e) => setCustomStart(e.target.value)}
                className="rounded-xl border border-stone-300 bg-white px-3 py-1.5 text-xs text-stone-900"
              />
              <span className="text-xs text-stone-500">s/d</span>
              <input
                type="date"
                aria-label="Tanggal selesai"
                value={customEnd}
                onChange={(e) => setCustomEnd(e.target.value)}
                className="rounded-xl border border-stone-300 bg-white px-3 py-1.5 text-xs text-stone-900"
              />
            </div>
          )}
        </div>
      </section>

      {/* Kartu KPI Utama Usaha */}
      <section className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4" aria-label="Ringkasan KPI Usaha">
        <div className="rounded-2xl border border-stone-200 bg-white p-5">
          <div className="flex items-center justify-between text-stone-500">
            <span className="text-xs font-semibold">Saldo Kas Usaha</span>
            <WalletIcon className="h-4 w-4 text-amber-700" aria-hidden="true" />
          </div>
          <p className="mt-3 font-mono text-2xl font-bold text-stone-900 tabular-nums">
            {formatRupiah(businessBalance)}
          </p>
          <p className="mt-1.5 text-xs text-stone-500">
            {businessWallets.length > 0
              ? `${businessWallets.length} dompet usaha aktif · terisolasi dari kas pribadi`
              : 'Belum ada dompet usaha aktif'}
          </p>
        </div>

        <div className="rounded-2xl border border-stone-200 bg-white p-5">
          <div className="flex items-center justify-between text-stone-500">
            <span className="text-xs font-semibold">Omzet Penjualan</span>
            <ArrowUpRight className="h-4 w-4 text-emerald-700" aria-hidden="true" />
          </div>
          <p className="mt-3 font-mono text-2xl font-bold text-emerald-700 tabular-nums">
            {formatRupiah(profitLoss.omzet)}
          </p>
          <p className="mt-1.5 text-xs text-stone-500">
            Hanya uang masuk penjualan usaha
          </p>
        </div>

        <div className="rounded-2xl border border-stone-200 bg-white p-5">
          <div className="flex items-center justify-between text-stone-500">
            <span className="text-xs font-semibold">Pengeluaran Usaha</span>
            <ArrowDownRight className="h-4 w-4 text-rose-700" aria-hidden="true" />
          </div>
          <p className="mt-3 font-mono text-2xl font-bold text-rose-700 tabular-nums">
            {formatRupiah(profitLoss.totalPengeluaranUsaha)}
          </p>
          <p className="mt-1.5 text-xs text-stone-500 tabular-nums">
            HPP {formatRupiah(profitLoss.biayaBahanBaku)} · Ops {formatRupiah(profitLoss.biayaOperasional)}
          </p>
        </div>

        <div className="rounded-2xl border border-stone-200 bg-white p-5">
          <div className="flex items-center justify-between text-stone-500">
            <span className="text-xs font-semibold">Laba Bersih Operasional</span>
            <TrendingUp
              className={`h-4 w-4 ${
                profitLoss.labaBersihOperasional >= 0 ? 'text-emerald-700' : 'text-rose-700'
              }`}
              aria-hidden="true"
            />
          </div>
          <p
            className={`mt-3 font-mono text-2xl font-bold tabular-nums ${
              profitLoss.labaBersihOperasional >= 0 ? 'text-stone-900' : 'text-rose-700'
            }`}
          >
            {formatRupiah(profitLoss.labaBersihOperasional)}
          </p>
          <p className="mt-1.5 text-xs text-stone-500">
            Omzet dikurangi biaya usaha (tanpa prive/modal)
          </p>
        </div>
      </section>

      {/* Kartu Terpisah Prive Pribadi & Mutasi Modal */}
      <section className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="rounded-2xl border border-amber-200 bg-amber-50/70 p-5 flex items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 text-amber-900">
              <Coins className="h-4 w-4 text-amber-700 shrink-0" aria-hidden="true" />
              <span className="text-xs font-semibold">Total Prive Pribadi (Terpisah)</span>
            </div>
            <p className="mt-2 font-mono text-xl font-bold text-amber-950 tabular-nums">
              {formatRupiah(profitLoss.totalPrive)}
            </p>
            <p className="mt-1 text-xs text-amber-900/80">
              Pengambilan pribadi dari kas usaha. Tidak mengurangi Laba Bersih Usaha.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('transactions')}
            className="shrink-0 rounded-xl border border-amber-300 bg-white px-3 py-2 text-xs font-semibold text-amber-900 hover:bg-amber-50 whitespace-nowrap"
          >
            Lihat Mutasi
          </button>
        </div>

        <div className="rounded-2xl border border-stone-200 bg-white p-5 flex items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 text-stone-700">
              <BookOpen className="h-4 w-4 text-stone-600 shrink-0" aria-hidden="true" />
              <span className="text-xs font-semibold">Setoran Modal Pemilik</span>
            </div>
            <p className="mt-2 font-mono text-xl font-bold text-stone-900 tabular-nums">
              {formatRupiah(profitLoss.totalModalMasuk)}
            </p>
            <p className="mt-1 text-xs text-stone-500">
              Menambah saldo kas usaha pada periode terpilih. Tidak dihitung sebagai omzet.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('reports')}
            className="shrink-0 rounded-xl border border-stone-200 bg-stone-50 px-3 py-2 text-xs font-semibold text-stone-700 hover:bg-stone-100 whitespace-nowrap"
          >
            Laporan Laba-Rugi
          </button>
        </div>
      </section>

      {/* Grafik Tren & Komposisi Pengeluaran */}
      <section className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <div className="lg:col-span-2 rounded-2xl border border-stone-200 bg-white p-5">
          <div className="flex items-center justify-between gap-4 mb-4">
            <div>
              <h2 className="text-base font-bold text-stone-900">
                Tren Omzet vs Pengeluaran Usaha
              </h2>
              <p className="text-xs text-stone-500">
                Perbandingan arus masuk penjualan dan belanja produksi/operasional
              </p>
            </div>
          </div>

          {!hasChartActivity ? (
            <div className="flex h-64 flex-col items-center justify-center rounded-xl border border-dashed border-stone-200 bg-stone-50/70 px-4 text-center">
              <p className="text-sm font-semibold text-stone-700">
                Belum ada data omzet atau pengeluaran usaha pada periode ini
              </p>
              <p className="mt-1 max-w-sm text-xs text-stone-500">
                Grafik akan terbentuk otomatis segera setelah transaksi usaha tercatat.
              </p>
            </div>
          ) : (
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={trendData} margin={{ top: 8, right: 8, left: 4, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e7e5e4" vertical={false} />
                  <XAxis
                    dataKey="label"
                    tick={{ fontSize: 11, fill: '#78716c' }}
                    tickLine={false}
                    axisLine={{ stroke: '#e7e5e4' }}
                  />
                  <YAxis
                    tick={{ fontSize: 11, fill: '#78716c' }}
                    tickLine={false}
                    axisLine={false}
                    tickFormatter={(val: number) =>
                      val >= 1_000_000
                        ? `${Math.round(val / 100_000) / 10}jt`
                        : val >= 1000
                          ? `${Math.round(val / 1000)}rb`
                          : String(val)
                    }
                  />
                  <Tooltip
                    formatter={(value: unknown, name: unknown) => [
                      formatRupiah(Number(value) || 0),
                      name === 'omzet' ? 'Omzet Penjualan' : 'Pengeluaran Usaha',
                    ]}
                    contentStyle={{
                      borderRadius: '12px',
                      borderColor: '#e7e5e4',
                      fontSize: '12px',
                    }}
                  />
                  <Bar dataKey="omzet" name="omzet" fill="#047857" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="pengeluaran" name="pengeluaran" fill="#be123c" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        {/* Komposisi Kategori Pengeluaran Usaha */}
        <div className="rounded-2xl border border-stone-200 bg-white p-5 flex flex-col">
          <h2 className="text-base font-bold text-stone-900">Komposisi Pengeluaran</h2>
          <p className="text-xs text-stone-500">Rincian kategori belanja usaha periode terpilih</p>

          {expenseBreakdown.length === 0 ? (
            <div className="mt-4 flex flex-1 flex-col items-center justify-center rounded-xl border border-dashed border-stone-200 bg-stone-50/70 px-4 py-8 text-center">
              <p className="text-sm font-semibold text-stone-700">Belum ada pengeluaran usaha</p>
              <p className="mt-1 text-xs text-stone-500">
                Catat pembelian tepung, kemasan, gas, atau gaji karyawan untuk melihat porsi biaya.
              </p>
            </div>
          ) : (
            <ul className="mt-4 space-y-3.5 flex-1">
              {expenseBreakdown.slice(0, 6).map((item) => (
                <li key={item.name}>
                  <div className="flex items-baseline justify-between gap-2 text-xs">
                    <span className="truncate font-semibold text-stone-800">{item.name}</span>
                    <span className="shrink-0 font-mono font-semibold text-stone-900 tabular-nums">
                      {formatRupiah(item.value)}
                    </span>
                  </div>
                  <div className="mt-1 flex items-center justify-between text-[11px] text-stone-500">
                    <span>{item.group}</span>
                    <span className="tabular-nums">{item.percentage}%</span>
                  </div>
                  <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-stone-100">
                    <div
                      className="h-full rounded-full bg-rose-600"
                      style={{ width: `${Math.min(100, Math.max(4, item.percentage))}%` }}
                    />
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>

      {/* 5 Transaksi Usaha Terbaru */}
      <section className="rounded-2xl border border-stone-200 bg-white overflow-hidden">
        <div className="flex items-center justify-between border-b border-stone-200 px-5 py-4">
          <div>
            <h2 className="text-base font-bold text-stone-900">5 Transaksi Usaha Terbaru</h2>
            <p className="text-xs text-stone-500">Catatan arus kas operasional Bagiz Bakery terkini</p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('transactions')}
            className="text-xs font-semibold text-amber-700 hover:text-amber-800 whitespace-nowrap"
          >
            Lihat Semua
          </button>
        </div>

        {recentBusinessTransactions.length === 0 ? (
          <div className="flex flex-col items-center justify-center px-6 py-12 text-center">
            <p className="text-sm font-semibold text-stone-800">
              Belum ada transaksi tercatat
            </p>
            <p className="mt-1 max-w-md text-xs text-stone-500">
              Mulai dengan menambah dompet dan mencatat transaksi pertama untuk memantau kas
              Bagiz Bakery secara real-time.
            </p>
            <button
              type="button"
              onClick={onOpenNewTransaction}
              className="mt-4 inline-flex min-h-[40px] items-center gap-2 rounded-xl bg-amber-700 px-4 py-2 text-xs font-semibold text-white hover:bg-amber-800"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              Catat Transaksi Pertama
            </button>
          </div>
        ) : (
          <ul className="divide-y divide-stone-100">
            {recentBusinessTransactions.map((tx) => {
              const cat = categoryMap.get(tx.category_id);
              const wallet = walletMap.get(tx.wallet_id);
              const isIn = tx.type === 'usaha_masuk';

              return (
                <li key={tx.id}>
                  <button
                    type="button"
                    onClick={() => onSelectTransaction(tx)}
                    className="flex w-full items-center justify-between gap-4 px-5 py-3.5 text-left transition-colors hover:bg-stone-50"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-stone-900">{tx.title}</p>
                      <p className="mt-0.5 truncate text-xs text-stone-500">
                        {formatDateID(tx.transaction_date)} · {cat?.name ?? TRANSACTION_TYPE_LABELS[tx.type]} ·{' '}
                        {wallet?.name ?? '-'}
                      </p>
                    </div>
                    <span
                      className={`shrink-0 font-mono text-sm font-bold tabular-nums ${
                        isIn ? 'text-emerald-700' : 'text-rose-700'
                      }`}
                    >
                      {isIn ? '+' : '-'} {formatRupiah(tx.amount)}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}
