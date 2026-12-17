import { useMemo, useState } from 'react';
import {
  Download,
  Edit3,
  Eye,
  Paperclip,
  Plus,
  Search,
  Trash2,
  Wallet as WalletIcon,
} from 'lucide-react';
import type {
  BookTab,
  Category,
  PaymentMethod,
  Transaction,
  TransactionFormGroup,
  Wallet,
} from '../types/finance';
import {
  calculateScopeBalances,
  calculateWalletBalances,
  filterTransactions,
  PAYMENT_METHOD_LABELS,
  TRANSACTION_TYPE_LABELS,
} from '../utils/finance';
import { formatDateID, formatRupiah } from '../utils/format';
import { downloadCsvFile, generateTransactionsCsv } from '../utils/csv';

interface TransactionsPageProps {
  wallets: Wallet[];
  categories: Category[];
  transactions: Transaction[];
  loading: boolean;
  onOpenNewTransaction: (defaultGroup?: TransactionFormGroup) => void;
  onSelectTransaction: (tx: Transaction) => void;
  onEditTransaction: (tx: Transaction) => void;
  onDeleteTransaction: (tx: Transaction) => void;
}

const BOOK_TABS: { id: BookTab; label: string }[] = [
  { id: 'usaha', label: 'Keuangan Usaha' },
  { id: 'prive_modal', label: 'Prive & Modal' },
  { id: 'pribadi', label: 'Keuangan Pribadi (Terpisah)' },
];

export function TransactionsPage({
  wallets,
  categories,
  transactions,
  loading,
  onOpenNewTransaction,
  onSelectTransaction,
  onEditTransaction,
  onDeleteTransaction,
}: TransactionsPageProps) {
  const [activeTab, setActiveTab] = useState<BookTab>('usaha');
  const [searchQuery, setSearchQuery] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [walletFilter, setWalletFilter] = useState('all');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [methodFilter, setMethodFilter] = useState<PaymentMethod | 'all'>('all');

  const walletsWithBalance = useMemo(
    () => calculateWalletBalances(wallets, transactions),
    [wallets, transactions]
  );

  const { personalBalance } = useMemo(
    () => calculateScopeBalances(walletsWithBalance),
    [walletsWithBalance]
  );

  const personalWallets = useMemo(
    () => walletsWithBalance.filter((w) => w.scope === 'pribadi'),
    [walletsWithBalance]
  );

  const walletMap = useMemo(() => new Map(wallets.map((w) => [w.id, w])), [wallets]);
  const categoryMap = useMemo(() => new Map(categories.map((c) => [c.id, c])), [categories]);

  const scopedWalletsForFilter = useMemo(() => {
    const targetScope = activeTab === 'pribadi' ? 'pribadi' : 'usaha';
    return wallets.filter((w) => w.scope === targetScope);
  }, [wallets, activeTab]);

  const scopedCategoriesForFilter = useMemo(() => {
    return categories.filter((c) => {
      if (activeTab === 'usaha') return c.type === 'usaha_masuk' || c.type === 'usaha_keluar';
      if (activeTab === 'prive_modal') return c.type === 'prive' || c.type === 'modal_masuk';
      return c.type === 'pribadi_masuk' || c.type === 'pribadi_keluar';
    });
  }, [categories, activeTab]);

  const filtered = useMemo(
    () =>
      filterTransactions(transactions, {
        bookTab: activeTab,
        searchQuery,
        startDate: startDate || undefined,
        endDate: endDate || undefined,
        walletId: walletFilter,
        categoryId: categoryFilter,
        paymentMethod: methodFilter,
      }),
    [transactions, activeTab, searchQuery, startDate, endDate, walletFilter, categoryFilter, methodFilter]
  );

  function handleTabChange(nextTab: BookTab) {
    setActiveTab(nextTab);
    setWalletFilter('all');
    setCategoryFilter('all');
  }

  function handleExportCsv() {
    const csv = generateTransactionsCsv(filtered, wallets, categories);
    const suffix = activeTab === 'usaha' ? 'usaha' : activeTab === 'prive_modal' ? 'prive-modal' : 'pribadi';
    downloadCsvFile(`bagiz-bakery-transaksi-${suffix}.csv`, csv);
  }

  const defaultModalGroup: TransactionFormGroup =
    activeTab === 'pribadi' ? 'pribadi' : activeTab === 'prive_modal' ? 'prive' : 'usaha_masuk';

  if (loading) {
    return (
      <div className="space-y-4" aria-busy="true" aria-label="Memuat daftar transaksi">
        <div className="h-12 w-full animate-pulse rounded-xl bg-stone-200" />
        <div className="h-64 w-full animate-pulse rounded-2xl border border-stone-200 bg-white" />
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {/* 3 Tab Tegas */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div className="flex flex-wrap gap-1 rounded-xl bg-stone-200/70 p-1" role="tablist">
          {BOOK_TABS.map((tab) => {
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => handleTabChange(tab.id)}
                className={`min-h-[40px] rounded-lg px-3.5 py-2 text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-white text-stone-900 shadow-xs'
                    : 'text-stone-600 hover:text-stone-900'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={handleExportCsv}
            disabled={filtered.length === 0}
            className="inline-flex min-h-[40px] items-center gap-2 rounded-xl border border-stone-200 bg-white px-3.5 py-2 text-xs font-semibold text-stone-700 hover:bg-stone-50 disabled:opacity-50 whitespace-nowrap"
          >
            <Download className="h-4 w-4" aria-hidden="true" />
            Ekspor CSV
          </button>
          <button
            type="button"
            onClick={() => onOpenNewTransaction(defaultModalGroup)}
            className="inline-flex min-h-[40px] items-center gap-2 rounded-xl bg-amber-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-amber-800 whitespace-nowrap"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            Tambah
          </button>
        </div>
      </div>

      {/* Ringkasan Dompet Pribadi saat tab Keuangan Pribadi aktif */}
      {activeTab === 'pribadi' && (
        <section className="rounded-2xl border border-slate-200 bg-slate-50 p-5">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div>
              <div className="flex items-center gap-2 text-slate-700">
                <WalletIcon className="h-4 w-4" aria-hidden="true" />
                <span className="text-xs font-semibold">
                  Saldo Dompet Pribadi Aktual (Terisolasi dari Bagiz Bakery)
                </span>
              </div>
              <p className="mt-2 font-mono text-2xl font-bold text-slate-900 tabular-nums">
                {formatRupiah(personalBalance)}
              </p>
            </div>
            {personalWallets.length > 0 && (
              <div className="flex flex-wrap gap-4 text-xs text-slate-600">
                {personalWallets.map((w) => (
                  <div key={w.id}>
                    <p className="font-medium text-slate-500">{w.name}</p>
                    <p className="font-mono font-semibold text-slate-900 tabular-nums">
                      {formatRupiah(w.current_balance)}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>
      )}

      {/* Filter Bar */}
      <section className="rounded-2xl border border-stone-200 bg-white p-4 space-y-3">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          <div className="lg:col-span-2 relative">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-stone-400"
              aria-hidden="true"
            />
            <input
              type="search"
              aria-label="Cari transaksi"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Cari judul, supplier/pembeli, atau catatan..."
              className="w-full rounded-xl border border-stone-300 bg-white py-2 pl-9 pr-3 text-sm text-stone-900 placeholder:text-stone-400 focus:border-amber-700 focus:outline-2 focus:outline-amber-700/20"
            />
          </div>

          <select
            aria-label="Filter dompet"
            value={walletFilter}
            onChange={(e) => setWalletFilter(e.target.value)}
            className="rounded-xl border border-stone-300 bg-white px-3 py-2 text-sm text-stone-900"
          >
            <option value="all">Semua Dompet</option>
            {scopedWalletsForFilter.map((w) => (
              <option key={w.id} value={w.id}>
                {w.name}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter kategori"
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="rounded-xl border border-stone-300 bg-white px-3 py-2 text-sm text-stone-900"
          >
            <option value="all">Semua Kategori</option>
            {scopedCategoriesForFilter.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter metode pembayaran"
            value={methodFilter}
            onChange={(e) => setMethodFilter(e.target.value as PaymentMethod | 'all')}
            className="rounded-xl border border-stone-300 bg-white px-3 py-2 text-sm text-stone-900"
          >
            <option value="all">Semua Metode</option>
            {(Object.keys(PAYMENT_METHOD_LABELS) as PaymentMethod[]).map((m) => (
              <option key={m} value={m}>
                {PAYMENT_METHOD_LABELS[m]}
              </option>
            ))}
          </select>
        </div>

        <div className="flex flex-wrap items-center gap-3 text-xs">
          <div className="flex items-center gap-2">
            <label htmlFor="filter-start" className="font-medium text-stone-600">
              Dari:
            </label>
            <input
              id="filter-start"
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="rounded-lg border border-stone-300 bg-white px-2.5 py-1.5 text-xs text-stone-900"
            />
          </div>
          <div className="flex items-center gap-2">
            <label htmlFor="filter-end" className="font-medium text-stone-600">
              Sampai:
            </label>
            <input
              id="filter-end"
              type="date"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              className="rounded-lg border border-stone-300 bg-white px-2.5 py-1.5 text-xs text-stone-900"
            />
          </div>
          {(searchQuery || startDate || endDate || walletFilter !== 'all' || categoryFilter !== 'all' || methodFilter !== 'all') && (
            <button
              type="button"
              onClick={() => {
                setSearchQuery('');
                setStartDate('');
                setEndDate('');
                setWalletFilter('all');
                setCategoryFilter('all');
                setMethodFilter('all');
              }}
              className="font-semibold text-amber-700 hover:underline"
            >
              Reset Filter
            </button>
          )}
          <span className="ml-auto text-stone-500 tabular-nums">
            {filtered.length} transaksi ditampilkan
          </span>
        </div>
      </section>

      {/* Daftar Transaksi */}
      {filtered.length === 0 ? (
        <div className="rounded-2xl border border-stone-200 bg-white px-6 py-14 text-center">
          <p className="text-sm font-semibold text-stone-800">
            Belum ada transaksi pada buku ini
          </p>
          <p className="mt-1 text-xs text-stone-500">
            Tambahkan transaksi baru atau ubah kata kunci dan filter pencarian di atas.
          </p>
          <button
            type="button"
            onClick={() => onOpenNewTransaction(defaultModalGroup)}
            className="mt-4 inline-flex min-h-[40px] items-center gap-2 rounded-xl bg-amber-700 px-4 py-2 text-xs font-semibold text-white hover:bg-amber-800"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            Catat Transaksi
          </button>
        </div>
      ) : (
        <div className="rounded-2xl border border-stone-200 bg-white overflow-hidden">
          {/* Tabel Desktop */}
          <div className="hidden md:block overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-stone-200 bg-stone-50 text-xs font-semibold text-stone-600">
                <tr>
                  <th className="px-4 py-3">Tanggal</th>
                  <th className="px-4 py-3">Keterangan</th>
                  <th className="px-4 py-3">Kategori & Tipe</th>
                  <th className="px-4 py-3">Dompet & Metode</th>
                  <th className="px-4 py-3 text-right">Nominal</th>
                  <th className="px-4 py-3 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100">
                {filtered.map((tx) => {
                  const cat = categoryMap.get(tx.category_id);
                  const wallet = walletMap.get(tx.wallet_id);
                  const isIn =
                    tx.type === 'usaha_masuk' ||
                    tx.type === 'modal_masuk' ||
                    tx.type === 'pribadi_masuk';

                  return (
                    <tr key={tx.id} className="hover:bg-stone-50/80 transition-colors">
                      <td className="px-4 py-3 text-xs text-stone-600 whitespace-nowrap">
                        {formatDateID(tx.transaction_date)}
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2">
                          <span className="font-semibold text-stone-900">{tx.title}</span>
                          {tx.receipt_path && (
                            <Paperclip
                              className="h-3.5 w-3.5 text-amber-700 shrink-0"
                              aria-label="Ada lampiran nota"
                            />
                          )}
                        </div>
                        {tx.contact_name && (
                          <p className="text-xs text-stone-500">{tx.contact_name}</p>
                        )}
                      </td>
                      <td className="px-4 py-3 text-xs text-stone-600">
                        <p className="font-medium text-stone-800">{cat?.name ?? '-'}</p>
                        <p className="text-stone-500">{TRANSACTION_TYPE_LABELS[tx.type]}</p>
                      </td>
                      <td className="px-4 py-3 text-xs text-stone-600">
                        <p className="font-medium text-stone-800">{wallet?.name ?? '-'}</p>
                        <p className="text-stone-500">{PAYMENT_METHOD_LABELS[tx.payment_method]}</p>
                      </td>
                      <td
                        className={`px-4 py-3 text-right font-mono font-bold tabular-nums whitespace-nowrap ${
                          isIn ? 'text-emerald-700' : 'text-rose-700'
                        }`}
                      >
                        {isIn ? '+' : '-'} {formatRupiah(tx.amount)}
                      </td>
                      <td className="px-4 py-3 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => onSelectTransaction(tx)}
                            className="rounded-lg p-2 text-stone-500 hover:bg-stone-100 hover:text-stone-900"
                            aria-label={`Lihat detail ${tx.title}`}
                          >
                            <Eye className="h-4 w-4" aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onEditTransaction(tx)}
                            className="rounded-lg p-2 text-stone-500 hover:bg-stone-100 hover:text-amber-700"
                            aria-label={`Ubah ${tx.title}`}
                          >
                            <Edit3 className="h-4 w-4" aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onDeleteTransaction(tx)}
                            className="rounded-lg p-2 text-stone-500 hover:bg-rose-50 hover:text-rose-700"
                            aria-label={`Hapus ${tx.title}`}
                          >
                            <Trash2 className="h-4 w-4" aria-hidden="true" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Kartu Mobile */}
          <ul className="divide-y divide-stone-100 md:hidden">
            {filtered.map((tx) => {
              const cat = categoryMap.get(tx.category_id);
              const wallet = walletMap.get(tx.wallet_id);
              const isIn =
                tx.type === 'usaha_masuk' ||
                tx.type === 'modal_masuk' ||
                tx.type === 'pribadi_masuk';

              return (
                <li key={tx.id}>
                  <button
                    type="button"
                    onClick={() => onSelectTransaction(tx)}
                    className="flex w-full items-start justify-between gap-3 px-4 py-3.5 text-left hover:bg-stone-50"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <p className="truncate text-sm font-semibold text-stone-900">{tx.title}</p>
                        {tx.receipt_path && (
                          <Paperclip className="h-3.5 w-3.5 text-amber-700 shrink-0" aria-hidden="true" />
                        )}
                      </div>
                      <p className="mt-0.5 text-xs text-stone-500">
                        {formatDateID(tx.transaction_date)} · {cat?.name ?? '-'}
                      </p>
                      <p className="mt-0.5 text-xs text-stone-500">
                        {wallet?.name ?? '-'} · {PAYMENT_METHOD_LABELS[tx.payment_method]}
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
        </div>
      )}
    </div>
  );
}
