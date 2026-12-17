import { useMemo, useState, type FormEvent } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Loader2,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import type {
  Category,
  DebtPayload,
  DebtPaymentPayload,
  DebtReceivable,
  DebtRecordType,
  PaymentMethod,
  Wallet,
} from '../types/finance';
import { computeDebtSummary, PAYMENT_METHOD_LABELS } from '../utils/finance';
import {
  formatDateID,
  formatRupiah,
  formatRupiahInput,
  getJakartaToday,
  isOverdue,
  parseRupiahInput,
} from '../utils/format';

interface DebtsPageProps {
  debts: DebtReceivable[];
  wallets: Wallet[];
  categories: Category[];
  loading: boolean;
  onCreateDebt: (payload: DebtPayload) => Promise<void>;
  onRecordPayment: (payload: DebtPaymentPayload) => Promise<void>;
  onDeleteDebt: (debt: DebtReceivable) => void;
}

export function DebtsPage({
  debts,
  wallets,
  categories,
  loading,
  onCreateDebt,
  onRecordPayment,
  onDeleteDebt,
}: DebtsPageProps) {
  const [filterType, setFilterType] = useState<'all' | DebtRecordType>('all');
  const [showAddModal, setShowAddModal] = useState(false);
  const [payingDebt, setPayingDebt] = useState<DebtReceivable | null>(null);

  // State modal tambah utang/piutang
  const [recordType, setRecordType] = useState<DebtRecordType>('piutang');
  const [counterpartyName, setCounterpartyName] = useState('');
  const [description, setDescription] = useState('');
  const [totalAmountText, setTotalAmountText] = useState('');
  const [dueDate, setDueDate] = useState('');
  const [addError, setAddError] = useState<string | null>(null);
  const [submittingAdd, setSubmittingAdd] = useState(false);

  // State modal pembayaran cicilan/lunas
  const [payAmountText, setPayAmountText] = useState('');
  const [payWalletId, setPayWalletId] = useState('');
  const [payCategoryId, setPayCategoryId] = useState('');
  const [payDate, setPayDate] = useState(getJakartaToday());
  const [payMethod, setPayMethod] = useState<PaymentMethod>('tunai');
  const [payNotes, setPayNotes] = useState('');
  const [payError, setPayError] = useState<string | null>(null);
  const [submittingPay, setSubmittingPay] = useState(false);

  const summary = useMemo(() => computeDebtSummary(debts), [debts]);

  const filteredDebts = useMemo(() => {
    return debts.filter((d) => filterType === 'all' || d.record_type === filterType);
  }, [debts, filterType]);

  const activeBusinessWallets = useMemo(
    () => wallets.filter((w) => w.scope === 'usaha' && w.is_active),
    [wallets]
  );

  const paymentCategories = useMemo(() => {
    if (!payingDebt) return [];
    const neededType = payingDebt.record_type === 'piutang' ? 'usaha_masuk' : 'usaha_keluar';
    return categories.filter((c) => c.type === neededType && c.is_active);
  }, [categories, payingDebt]);

  function openAddModal() {
    setRecordType('piutang');
    setCounterpartyName('');
    setDescription('');
    setTotalAmountText('');
    setDueDate('');
    setAddError(null);
    setShowAddModal(true);
  }

  function openPayModal(debt: DebtReceivable) {
    const remaining = Math.max(0, debt.total_amount - debt.paid_amount);
    const neededType = debt.record_type === 'piutang' ? 'usaha_masuk' : 'usaha_keluar';
    const matchingCats = categories.filter((c) => c.type === neededType && c.is_active);
    const preferredCat =
      matchingCats.find((c) =>
        debt.record_type === 'piutang'
          ? c.name.toLowerCase().includes('piutang')
          : c.name.toLowerCase().includes('utang')
      ) ?? matchingCats[0];

    setPayingDebt(debt);
    setPayAmountText(formatRupiahInput(String(Math.round(remaining))));
    setPayWalletId(activeBusinessWallets[0]?.id ?? '');
    setPayCategoryId(preferredCat?.id ?? '');
    setPayDate(getJakartaToday());
    setPayMethod('tunai');
    setPayNotes('');
    setPayError(null);
  }

  async function handleAddSubmit(e: FormEvent) {
    e.preventDefault();
    setAddError(null);
    const total = parseRupiahInput(totalAmountText);

    if (!counterpartyName.trim()) {
      setAddError('Nama warung/reseller atau supplier wajib diisi.');
      return;
    }
    if (!description.trim()) {
      setAddError('Keterangan barang atau nota wajib diisi.');
      return;
    }
    if (total <= 0) {
      setAddError('Nominal total harus lebih dari Rp 0.');
      return;
    }

    setSubmittingAdd(true);
    try {
      await onCreateDebt({
        record_type: recordType,
        counterparty_name: counterpartyName.trim(),
        description: description.trim(),
        total_amount: total,
        due_date: dueDate || null,
      });
      setShowAddModal(false);
    } catch (err) {
      setAddError(err instanceof Error ? err.message : 'Gagal menyimpan catatan.');
    } finally {
      setSubmittingAdd(false);
    }
  }

  async function handlePaySubmit(e: FormEvent) {
    e.preventDefault();
    if (!payingDebt) return;
    setPayError(null);

    const amount = parseRupiahInput(payAmountText);
    const remaining = Math.max(0, payingDebt.total_amount - payingDebt.paid_amount);

    if (amount <= 0) {
      setPayError('Nominal pembayaran harus lebih dari Rp 0.');
      return;
    }
    if (amount > remaining) {
      setPayError(`Nominal melebihi sisa tagihan (${formatRupiah(remaining)}).`);
      return;
    }
    if (!payWalletId) {
      setPayError('Pilih dompet usaha terlebih dahulu.');
      return;
    }
    if (!payCategoryId) {
      setPayError('Pilih kategori transaksi terlebih dahulu.');
      return;
    }

    setSubmittingPay(true);
    try {
      await onRecordPayment({
        debt_id: payingDebt.id,
        wallet_id: payWalletId,
        category_id: payCategoryId,
        amount,
        payment_date: payDate,
        payment_method: payMethod,
        notes: payNotes.trim() || null,
      });
      setPayingDebt(null);
    } catch (err) {
      setPayError(err instanceof Error ? err.message : 'Gagal mencatat pembayaran.');
    } finally {
      setSubmittingPay(false);
    }
  }

  if (loading) {
    return (
      <div className="space-y-4" aria-busy="true" aria-label="Memuat buku utang piutang">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="h-28 animate-pulse rounded-2xl border border-stone-200 bg-white" />
          <div className="h-28 animate-pulse rounded-2xl border border-stone-200 bg-white" />
        </div>
        <div className="h-64 animate-pulse rounded-2xl border border-stone-200 bg-white" />
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {/* Ringkasan Piutang & Utang */}
      <section className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="rounded-2xl border border-stone-200 bg-white p-5">
          <p className="text-xs font-semibold text-stone-500">
            Total Sisa Piutang (Tagihan ke Warung / Reseller)
          </p>
          <p className="mt-2 font-mono text-2xl font-bold text-emerald-700 tabular-nums">
            {formatRupiah(summary.outstandingPiutang)}
          </p>
          <p className="mt-1 text-xs text-stone-500">
            {summary.activePiutangCount} nota piutang belum lunas
          </p>
        </div>

        <div className="rounded-2xl border border-stone-200 bg-white p-5">
          <p className="text-xs font-semibold text-stone-500">
            Total Sisa Utang (Kewajiban ke Supplier)
          </p>
          <p className="mt-2 font-mono text-2xl font-bold text-rose-700 tabular-nums">
            {formatRupiah(summary.outstandingUtang)}
          </p>
          <p className="mt-1 text-xs text-stone-500">
            {summary.activeUtangCount} nota utang belum lunas
          </p>
        </div>
      </section>

      {/* Toolbar Filter & Tambah */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div className="flex flex-wrap gap-1 rounded-xl bg-stone-200/70 p-1" role="tablist">
          {(
            [
              { id: 'all', label: 'Semua' },
              { id: 'piutang', label: 'Piutang Warung / Reseller' },
              { id: 'utang', label: 'Utang Supplier' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={filterType === tab.id}
              onClick={() => setFilterType(tab.id)}
              className={`min-h-[38px] rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                filterType === tab.id
                  ? 'bg-white text-stone-900 shadow-xs'
                  : 'text-stone-600 hover:text-stone-900'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={openAddModal}
          className="inline-flex min-h-[42px] items-center justify-center gap-2 rounded-xl bg-amber-700 px-4 py-2 text-xs font-semibold text-white hover:bg-amber-800 whitespace-nowrap"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          Catat Utang / Piutang
        </button>
      </div>

      {/* Daftar Utang & Piutang */}
      {filteredDebts.length === 0 ? (
        <div className="rounded-2xl border border-stone-200 bg-white px-6 py-14 text-center">
          <p className="text-sm font-semibold text-stone-800">
            Belum ada catatan utang maupun piutang
          </p>
          <p className="mt-1 max-w-md mx-auto text-xs text-stone-500">
            Catat pengambilan roti tempo oleh warung/reseller atau pembelian bahan baku tempo ke
            supplier untuk memantau jatuh tempo dan pelunasan.
          </p>
          <button
            type="button"
            onClick={openAddModal}
            className="mt-4 inline-flex min-h-[40px] items-center gap-2 rounded-xl bg-amber-700 px-4 py-2 text-xs font-semibold text-white hover:bg-amber-800"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            Tambah Catatan Pertama
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filteredDebts.map((item) => {
            const remaining = Math.max(0, item.total_amount - item.paid_amount);
            const pct =
              item.total_amount > 0
                ? Math.min(100, Math.round((item.paid_amount / item.total_amount) * 100))
                : 0;
            const overdue = isOverdue(item.due_date, item.status);

            return (
              <div
                key={item.id}
                className="rounded-2xl border border-stone-200 bg-white p-5 flex flex-col justify-between gap-4"
              >
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="text-xs font-semibold text-stone-500">
                        {item.record_type === 'piutang'
                          ? 'Piutang Reseller / Warung'
                          : 'Utang Supplier'}
                        {item.due_date && ` · Tempo ${formatDateID(item.due_date)}`}
                      </p>
                      <h3 className="mt-1 text-base font-bold text-stone-900">
                        {item.counterparty_name}
                      </h3>
                      <p className="mt-0.5 text-xs text-stone-600">{item.description}</p>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      {item.status === 'lunas' ? (
                        <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700">
                          <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                          Lunas
                        </span>
                      ) : overdue ? (
                        <span className="inline-flex items-center gap-1 text-xs font-semibold text-rose-700">
                          <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
                          Jatuh Tempo
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-xs font-semibold text-amber-700">
                          <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                          {item.status === 'sebagian' ? 'Cicilan Sebagian' : 'Belum Lunas'}
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="mt-4 grid grid-cols-3 gap-2 rounded-xl bg-stone-50 p-3 text-xs">
                    <div>
                      <p className="text-stone-500">Total</p>
                      <p className="mt-0.5 font-mono font-semibold text-stone-900 tabular-nums">
                        {formatRupiah(item.total_amount)}
                      </p>
                    </div>
                    <div>
                      <p className="text-stone-500">Dibayar</p>
                      <p className="mt-0.5 font-mono font-semibold text-emerald-700 tabular-nums">
                        {formatRupiah(item.paid_amount)}
                      </p>
                    </div>
                    <div>
                      <p className="text-stone-500">Sisa</p>
                      <p className="mt-0.5 font-mono font-bold text-stone-900 tabular-nums">
                        {formatRupiah(remaining)}
                      </p>
                    </div>
                  </div>

                  <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-stone-100">
                    <div
                      className={`h-full rounded-full ${
                        item.status === 'lunas' ? 'bg-emerald-600' : 'bg-amber-600'
                      }`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>

                <div className="flex items-center justify-between gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => onDeleteDebt(item)}
                    className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-stone-200 px-3 py-1.5 text-xs font-medium text-stone-600 hover:border-rose-200 hover:bg-rose-50 hover:text-rose-700"
                    aria-label={`Hapus catatan ${item.counterparty_name}`}
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    Hapus
                  </button>

                  {item.status !== 'lunas' && (
                    <button
                      type="button"
                      onClick={() => openPayModal(item)}
                      className="inline-flex min-h-[38px] items-center justify-center rounded-xl bg-amber-700 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-amber-800 whitespace-nowrap"
                    >
                      Catat Pembayaran Cicilan/Lunas
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Modal Tambah Utang/Piutang */}
      {showAddModal && (
        <div
          className="no-print fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-stone-950/50 sm:p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-labelledby="add-debt-title"
        >
          <div className="w-full sm:max-w-lg rounded-t-3xl sm:rounded-2xl border border-stone-200 bg-white p-6 shadow-xl">
            <div className="flex items-center justify-between border-b border-stone-100 pb-4">
              <h2 id="add-debt-title" className="text-base font-bold text-stone-900">
                Catat Utang / Piutang Baru
              </h2>
              <button
                type="button"
                onClick={() => setShowAddModal(false)}
                className="rounded-lg p-1.5 text-stone-500 hover:bg-stone-100"
                aria-label="Tutup form"
              >
                <X className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>

            <form onSubmit={handleAddSubmit} className="mt-4 space-y-4">
              <div className="grid grid-cols-2 gap-1.5 rounded-xl bg-stone-100 p-1">
                <button
                  type="button"
                  onClick={() => setRecordType('piutang')}
                  className={`min-h-[38px] rounded-lg px-3 py-1.5 text-xs font-semibold ${
                    recordType === 'piutang'
                      ? 'bg-white text-stone-900 shadow-xs'
                      : 'text-stone-600'
                  }`}
                >
                  Piutang (Uang Kita di Luar)
                </button>
                <button
                  type="button"
                  onClick={() => setRecordType('utang')}
                  className={`min-h-[38px] rounded-lg px-3 py-1.5 text-xs font-semibold ${
                    recordType === 'utang'
                      ? 'bg-white text-stone-900 shadow-xs'
                      : 'text-stone-600'
                  }`}
                >
                  Utang (Kewajiban ke Supplier)
                </button>
              </div>

              {addError && (
                <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-900">
                  {addError}
                </p>
              )}

              <div>
                <label htmlFor="debt-party" className="block text-sm font-medium text-stone-700">
                  {recordType === 'piutang' ? 'Nama Warung / Reseller' : 'Nama Supplier'}
                </label>
                <input
                  id="debt-party"
                  type="text"
                  required
                  value={counterpartyName}
                  onChange={(e) => setCounterpartyName(e.target.value)}
                  placeholder={
                    recordType === 'piutang'
                      ? 'Contoh: Warung Mbak Sari'
                      : 'Contoh: Toko Bahan Kue Sumber Rejeki'
                  }
                  className="mt-1.5 w-full rounded-xl border border-stone-300 px-3.5 py-2.5 text-sm"
                />
              </div>

              <div>
                <label htmlFor="debt-desc" className="block text-sm font-medium text-stone-700">
                  Keterangan Tagihan
                </label>
                <input
                  id="debt-desc"
                  type="text"
                  required
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Contoh: 40 bungkus Roti Tawar Bonnita"
                  className="mt-1.5 w-full rounded-xl border border-stone-300 px-3.5 py-2.5 text-sm"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="debt-amount" className="block text-sm font-medium text-stone-700">
                    Total Nominal (Rp)
                  </label>
                  <div className="relative mt-1.5">
                    <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-xs font-semibold text-stone-500">
                      Rp
                    </span>
                    <input
                      id="debt-amount"
                      type="text"
                      inputMode="numeric"
                      required
                      value={totalAmountText}
                      onChange={(e) => setTotalAmountText(formatRupiahInput(e.target.value))}
                      placeholder="500.000"
                      className="w-full rounded-xl border border-stone-300 py-2.5 pl-9 pr-3 font-mono text-sm font-semibold tabular-nums"
                    />
                  </div>
                </div>

                <div>
                  <label htmlFor="debt-due" className="block text-sm font-medium text-stone-700">
                    Jatuh Tempo (Opsional)
                  </label>
                  <input
                    id="debt-due"
                    type="date"
                    value={dueDate}
                    onChange={(e) => setDueDate(e.target.value)}
                    className="mt-1.5 w-full rounded-xl border border-stone-300 px-3 py-2.5 text-sm"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  className="min-h-[40px] rounded-xl border border-stone-200 px-4 py-2 text-sm font-medium text-stone-700"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={submittingAdd}
                  className="inline-flex min-h-[40px] items-center gap-2 rounded-xl bg-amber-700 px-4 py-2 text-sm font-semibold text-white hover:bg-amber-800 disabled:opacity-60"
                >
                  {submittingAdd && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
                  Simpan Catatan
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Pembayaran Cicilan/Lunas Atomik */}
      {payingDebt && (
        <div
          className="no-print fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-stone-950/50 sm:p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-labelledby="pay-debt-title"
        >
          <div className="w-full sm:max-w-lg rounded-t-3xl sm:rounded-2xl border border-stone-200 bg-white p-6 shadow-xl">
            <div className="flex items-center justify-between border-b border-stone-100 pb-4">
              <div>
                <h2 id="pay-debt-title" className="text-base font-bold text-stone-900">
                  {payingDebt.record_type === 'piutang'
                    ? 'Catat Penerimaan Piutang'
                    : 'Catat Pembayaran Utang'}
                </h2>
                <p className="text-xs text-stone-500">
                  {payingDebt.counterparty_name} · Sisa{' '}
                  {formatRupiah(payingDebt.total_amount - payingDebt.paid_amount)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPayingDebt(null)}
                className="rounded-lg p-1.5 text-stone-500 hover:bg-stone-100"
                aria-label="Tutup modal pembayaran"
              >
                <X className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>

            <form onSubmit={handlePaySubmit} className="mt-4 space-y-4">
              <p className="rounded-xl border border-stone-200 bg-stone-50 p-3 text-xs text-stone-700">
                Pembayaran ini otomatis membuat transaksi{' '}
                <strong>
                  {payingDebt.record_type === 'piutang' ? 'Uang Masuk Usaha' : 'Pengeluaran Usaha'}
                </strong>{' '}
                di Buku Kas dan memperbarui status tagihan secara bersamaan.
              </p>

              {payError && (
                <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-900">
                  {payError}
                </p>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="pay-amount" className="block text-sm font-medium text-stone-700">
                    Nominal Bayar (Rp)
                  </label>
                  <div className="relative mt-1.5">
                    <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-xs font-semibold text-stone-500">
                      Rp
                    </span>
                    <input
                      id="pay-amount"
                      type="text"
                      inputMode="numeric"
                      required
                      value={payAmountText}
                      onChange={(e) => setPayAmountText(formatRupiahInput(e.target.value))}
                      className="w-full rounded-xl border border-stone-300 py-2.5 pl-9 pr-3 font-mono text-sm font-semibold tabular-nums"
                    />
                  </div>
                </div>

                <div>
                  <label htmlFor="pay-date" className="block text-sm font-medium text-stone-700">
                    Tanggal Bayar (WIB)
                  </label>
                  <input
                    id="pay-date"
                    type="date"
                    required
                    value={payDate}
                    onChange={(e) => setPayDate(e.target.value)}
                    className="mt-1.5 w-full rounded-xl border border-stone-300 px-3 py-2.5 text-sm"
                  />
                </div>

                <div>
                  <label htmlFor="pay-wallet" className="block text-sm font-medium text-stone-700">
                    Dompet Usaha
                  </label>
                  <select
                    id="pay-wallet"
                    required
                    value={payWalletId}
                    onChange={(e) => setPayWalletId(e.target.value)}
                    className="mt-1.5 w-full rounded-xl border border-stone-300 px-3 py-2.5 text-sm"
                  >
                    {activeBusinessWallets.length === 0 ? (
                      <option value="">-- Belum ada dompet usaha --</option>
                    ) : (
                      activeBusinessWallets.map((w) => (
                        <option key={w.id} value={w.id}>
                          {w.name}
                        </option>
                      ))
                    )}
                  </select>
                </div>

                <div>
                  <label htmlFor="pay-category" className="block text-sm font-medium text-stone-700">
                    Kategori Transaksi
                  </label>
                  <select
                    id="pay-category"
                    required
                    value={payCategoryId}
                    onChange={(e) => setPayCategoryId(e.target.value)}
                    className="mt-1.5 w-full rounded-xl border border-stone-300 px-3 py-2.5 text-sm"
                  >
                    {paymentCategories.length === 0 ? (
                      <option value="">-- Belum ada kategori --</option>
                    ) : (
                      paymentCategories.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name}
                        </option>
                      ))
                    )}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="pay-method" className="block text-sm font-medium text-stone-700">
                    Metode Pembayaran
                  </label>
                  <select
                    id="pay-method"
                    value={payMethod}
                    onChange={(e) => setPayMethod(e.target.value as PaymentMethod)}
                    className="mt-1.5 w-full rounded-xl border border-stone-300 px-3 py-2.5 text-sm"
                  >
                    {(Object.keys(PAYMENT_METHOD_LABELS) as PaymentMethod[]).map((m) => (
                      <option key={m} value={m}>
                        {PAYMENT_METHOD_LABELS[m]}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label htmlFor="pay-notes" className="block text-sm font-medium text-stone-700">
                    Catatan (Opsional)
                  </label>
                  <input
                    id="pay-notes"
                    type="text"
                    value={payNotes}
                    onChange={(e) => setPayNotes(e.target.value)}
                    placeholder="Mis. Cicilan tahap 1"
                    className="mt-1.5 w-full rounded-xl border border-stone-300 px-3 py-2.5 text-sm"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setPayingDebt(null)}
                  className="min-h-[40px] rounded-xl border border-stone-200 px-4 py-2 text-sm font-medium text-stone-700"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={submittingPay || !payWalletId || !payCategoryId}
                  className="inline-flex min-h-[40px] items-center gap-2 rounded-xl bg-amber-700 px-4 py-2 text-sm font-semibold text-white hover:bg-amber-800 disabled:opacity-60"
                >
                  {submittingPay && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
                  Simpan Pembayaran
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
