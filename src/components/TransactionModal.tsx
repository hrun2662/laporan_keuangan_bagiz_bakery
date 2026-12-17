import { useEffect, useMemo, useState, type ChangeEvent, type FormEvent } from 'react';
import { ImagePlus, Info, Loader2, Trash2, X } from 'lucide-react';
import type {
  Category,
  PaymentMethod,
  Transaction,
  TransactionFormGroup,
  TransactionPayload,
  TransactionType,
  Wallet,
} from '../types/finance';
import {
  getRequiredWalletScope,
  PAYMENT_METHOD_LABELS,
  validateTransactionScope,
} from '../utils/finance';
import { formatRupiahInput, getJakartaToday, parseRupiahInput } from '../utils/format';
import { validateReceiptFile } from '../lib/supabase';

interface TransactionModalProps {
  open: boolean;
  wallets: Wallet[];
  categories: Category[];
  editingTransaction?: Transaction | null;
  defaultGroup?: TransactionFormGroup;
  onClose: () => void;
  onSave: (
    payload: TransactionPayload,
    receiptFile: File | null,
    removeExistingReceipt: boolean
  ) => Promise<void>;
  onGoToSettings: () => void;
}

const FORM_TABS: { id: TransactionFormGroup; label: string }[] = [
  { id: 'usaha_masuk', label: 'Uang Masuk Usaha' },
  { id: 'usaha_keluar', label: 'Pengeluaran Usaha' },
  { id: 'prive', label: 'Prive Pribadi' },
  { id: 'modal_masuk', label: 'Setoran Modal' },
  { id: 'pribadi', label: 'Buku Pribadi' },
];

function groupFromTransactionType(type: TransactionType): TransactionFormGroup {
  if (type === 'pribadi_masuk' || type === 'pribadi_keluar') return 'pribadi';
  return type;
}

export function TransactionModal({
  open,
  wallets,
  categories,
  editingTransaction,
  defaultGroup = 'usaha_masuk',
  onClose,
  onSave,
  onGoToSettings,
}: TransactionModalProps) {
  const [group, setGroup] = useState<TransactionFormGroup>(defaultGroup);
  const [personalDirection, setPersonalDirection] = useState<'pribadi_keluar' | 'pribadi_masuk'>(
    'pribadi_keluar'
  );
  const [walletId, setWalletId] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [amountText, setAmountText] = useState('');
  const [transactionDate, setTransactionDate] = useState(getJakartaToday());
  const [title, setTitle] = useState('');
  const [contactName, setContactName] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('tunai');
  const [notes, setNotes] = useState('');
  const [receiptFile, setReceiptFile] = useState<File | null>(null);
  const [receiptPreview, setReceiptPreview] = useState<string | null>(null);
  const [removeExistingReceipt, setRemoveExistingReceipt] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const effectiveType: TransactionType = useMemo(() => {
    if (group === 'pribadi') return personalDirection;
    return group;
  }, [group, personalDirection]);

  const requiredScope = getRequiredWalletScope(effectiveType);

  const availableWallets = useMemo(() => {
    return wallets.filter(
      (w) =>
        w.scope === requiredScope &&
        (w.is_active || w.id === editingTransaction?.wallet_id)
    );
  }, [wallets, requiredScope, editingTransaction?.wallet_id]);

  const availableCategories = useMemo(() => {
    return categories.filter(
      (c) =>
        c.type === effectiveType &&
        (c.is_active || c.id === editingTransaction?.category_id)
    );
  }, [categories, effectiveType, editingTransaction?.category_id]);

  // Reset form saat modal dibuka atau editingTransaction berubah
  useEffect(() => {
    if (!open) return;
    setErrorMsg(null);
    setReceiptFile(null);
    setReceiptPreview(null);
    setRemoveExistingReceipt(false);

    if (editingTransaction) {
      const nextGroup = groupFromTransactionType(editingTransaction.type);
      setGroup(nextGroup);
      if (
        editingTransaction.type === 'pribadi_masuk' ||
        editingTransaction.type === 'pribadi_keluar'
      ) {
        setPersonalDirection(editingTransaction.type);
      }
      setWalletId(editingTransaction.wallet_id);
      setCategoryId(editingTransaction.category_id);
      setAmountText(formatRupiahInput(String(Math.round(editingTransaction.amount))));
      setTransactionDate(editingTransaction.transaction_date);
      setTitle(editingTransaction.title);
      setContactName(editingTransaction.contact_name ?? '');
      setPaymentMethod(editingTransaction.payment_method);
      setNotes(editingTransaction.notes ?? '');
    } else {
      setGroup(defaultGroup);
      setPersonalDirection('pribadi_keluar');
      setAmountText('');
      setTransactionDate(getJakartaToday());
      setTitle('');
      setContactName('');
      setPaymentMethod('tunai');
      setNotes('');
    }
  }, [open, editingTransaction, defaultGroup]);

  // Sinkronkan default dompet & kategori setiap kali tipe transaksi berubah
  useEffect(() => {
    if (!open) return;
    if (!availableWallets.some((w) => w.id === walletId)) {
      setWalletId(availableWallets[0]?.id ?? '');
    }
  }, [open, availableWallets, walletId]);

  useEffect(() => {
    if (!open) return;
    if (!availableCategories.some((c) => c.id === categoryId)) {
      setCategoryId(availableCategories[0]?.id ?? '');
    }
  }, [open, availableCategories, categoryId]);

  useEffect(() => {
    return () => {
      if (receiptPreview) {
        URL.revokeObjectURL(receiptPreview);
      }
    };
  }, [receiptPreview]);

  if (!open) return null;

  function handleFileChange(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const validationErr = validateReceiptFile(file);
    if (validationErr) {
      setErrorMsg(validationErr);
      return;
    }
    setErrorMsg(null);
    if (receiptPreview) URL.revokeObjectURL(receiptPreview);
    setReceiptFile(file);
    setReceiptPreview(URL.createObjectURL(file));
    setRemoveExistingReceipt(false);
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setErrorMsg(null);

    const numericAmount = parseRupiahInput(amountText);
    if (numericAmount <= 0) {
      setErrorMsg('Nominal transaksi harus lebih dari Rp 0.');
      return;
    }

    if (!title.trim()) {
      setErrorMsg('Judul atau keterangan singkat transaksi wajib diisi.');
      return;
    }

    if (!transactionDate) {
      setErrorMsg('Tanggal transaksi wajib diisi.');
      return;
    }

    const selectedWallet = wallets.find((w) => w.id === walletId);
    const selectedCategory = categories.find((c) => c.id === categoryId);
    const scopeError = validateTransactionScope(effectiveType, selectedWallet, selectedCategory);
    if (scopeError) {
      setErrorMsg(scopeError);
      return;
    }

    setSubmitting(true);
    try {
      await onSave(
        {
          wallet_id: walletId,
          category_id: categoryId,
          type: effectiveType,
          amount: numericAmount,
          transaction_date: transactionDate,
          title: title.trim(),
          contact_name: contactName.trim() || null,
          payment_method: paymentMethod,
          notes: notes.trim() || null,
          receipt_path: editingTransaction?.receipt_path ?? null,
        },
        receiptFile,
        removeExistingReceipt
      );
      onClose();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal menyimpan transaksi.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div
      className="no-print fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-stone-950/50 sm:p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="tx-modal-title"
    >
      <div className="flex max-h-[92vh] w-full sm:max-w-2xl flex-col rounded-t-3xl sm:rounded-2xl border border-stone-200 bg-white shadow-xl">
        {/* Header Modal */}
        <div className="flex items-center justify-between border-b border-stone-200 px-5 py-4 sm:px-6">
          <h2 id="tx-modal-title" className="text-lg font-bold text-stone-900">
            {editingTransaction ? 'Ubah Transaksi' : 'Catat Transaksi Baru'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            disabled={submitting}
            className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl text-stone-500 hover:bg-stone-100 hover:text-stone-900"
            aria-label="Tutup form transaksi"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto px-5 py-5 sm:px-6 space-y-5">
          {/* Segmen Tipe Transaksi */}
          <div>
            <p className="mb-2 text-xs font-semibold text-stone-600">Pilih Jenis Pencatatan</p>
            <div className="flex flex-wrap gap-1.5 rounded-xl bg-stone-100 p-1.5">
              {FORM_TABS.map((tab) => {
                const active = group === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setGroup(tab.id)}
                    className={`min-h-[38px] flex-1 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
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
          </div>

          {group === 'pribadi' && (
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5">
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                <p className="text-xs font-medium text-slate-700">
                  Buku Keuangan Pribadi terisolasi penuh dari kas & laporan Bagiz Bakery.
                </p>
                <div className="grid grid-cols-2 gap-1 rounded-lg bg-slate-200/70 p-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => setPersonalDirection('pribadi_keluar')}
                    className={`rounded-md px-3 py-1.5 text-xs font-semibold whitespace-nowrap ${
                      personalDirection === 'pribadi_keluar'
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600'
                    }`}
                  >
                    Keluar Pribadi
                  </button>
                  <button
                    type="button"
                    onClick={() => setPersonalDirection('pribadi_masuk')}
                    className={`rounded-md px-3 py-1.5 text-xs font-semibold whitespace-nowrap ${
                      personalDirection === 'pribadi_masuk'
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600'
                    }`}
                  >
                    Masuk Pribadi
                  </button>
                </div>
              </div>
            </div>
          )}

          {group === 'prive' && (
            <div className="flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50 p-3.5 text-xs leading-relaxed text-amber-900">
              <Info className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" aria-hidden="true" />
              <span>
                Transaksi ini mengurangi Saldo Kas Usaha, tetapi tidak mengurangi Laba Bersih Usaha.
              </span>
            </div>
          )}

          {group === 'modal_masuk' && (
            <div className="flex items-start gap-2.5 rounded-xl border border-stone-200 bg-stone-50 p-3.5 text-xs leading-relaxed text-stone-700">
              <Info className="mt-0.5 h-4 w-4 shrink-0 text-stone-600" aria-hidden="true" />
              <span>
                Setoran modal pemilik menambah Saldo Kas Usaha, tetapi tidak dihitung sebagai Omzet Penjualan.
              </span>
            </div>
          )}

          {/* Peringatan jika dompet atau kategori kosong */}
          {(availableWallets.length === 0 || availableCategories.length === 0) && (
            <div className="rounded-xl border border-rose-200 bg-rose-50 p-3.5 text-xs text-rose-900 space-y-2">
              <p className="font-semibold">
                {availableWallets.length === 0
                  ? `Belum ada dompet ber-scope ${requiredScope === 'usaha' ? 'Usaha' : 'Pribadi'} yang aktif.`
                  : 'Belum ada kategori aktif untuk tipe transaksi ini.'}
              </p>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onGoToSettings();
                }}
                className="inline-flex items-center rounded-lg bg-rose-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-rose-800"
              >
                Buka Pengaturan Dompet & Kategori
              </button>
            </div>
          )}

          {errorMsg && (
            <div
              role="alert"
              className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-900"
            >
              {errorMsg}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="tx-amount" className="block text-sm font-medium text-stone-700">
                Nominal (Rp) <span className="text-rose-600">*</span>
              </label>
              <div className="relative mt-1.5">
                <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-sm font-semibold text-stone-500">
                  Rp
                </span>
                <input
                  id="tx-amount"
                  type="text"
                  inputMode="numeric"
                  required
                  value={amountText}
                  onChange={(e) => setAmountText(formatRupiahInput(e.target.value))}
                  placeholder="150.000"
                  className="w-full rounded-xl border border-stone-300 bg-white py-2.5 pl-10 pr-3.5 font-mono text-sm font-semibold text-stone-900 tabular-nums focus:border-amber-700 focus:outline-2 focus:outline-amber-700/20"
                />
              </div>
            </div>

            <div>
              <label htmlFor="tx-date" className="block text-sm font-medium text-stone-700">
                Tanggal (WIB) <span className="text-rose-600">*</span>
              </label>
              <input
                id="tx-date"
                type="date"
                required
                value={transactionDate}
                onChange={(e) => setTransactionDate(e.target.value)}
                className="mt-1.5 w-full rounded-xl border border-stone-300 bg-white px-3.5 py-2.5 text-sm text-stone-900 focus:border-amber-700 focus:outline-2 focus:outline-amber-700/20"
              />
            </div>

            <div>
              <label htmlFor="tx-wallet" className="block text-sm font-medium text-stone-700">
                Dompet ({requiredScope === 'usaha' ? 'Kas Usaha' : 'Kas Pribadi'}){' '}
                <span className="text-rose-600">*</span>
              </label>
              <select
                id="tx-wallet"
                required
                value={walletId}
                onChange={(e) => setWalletId(e.target.value)}
                className="mt-1.5 w-full rounded-xl border border-stone-300 bg-white px-3.5 py-2.5 text-sm text-stone-900 focus:border-amber-700 focus:outline-2 focus:outline-amber-700/20"
              >
                {availableWallets.length === 0 ? (
                  <option value="">-- Belum ada dompet tersedia --</option>
                ) : (
                  availableWallets.map((w) => (
                    <option key={w.id} value={w.id}>
                      {w.name}
                    </option>
                  ))
                )}
              </select>
            </div>

            <div>
              <label htmlFor="tx-category" className="block text-sm font-medium text-stone-700">
                Kategori <span className="text-rose-600">*</span>
              </label>
              <select
                id="tx-category"
                required
                value={categoryId}
                onChange={(e) => setCategoryId(e.target.value)}
                className="mt-1.5 w-full rounded-xl border border-stone-300 bg-white px-3.5 py-2.5 text-sm text-stone-900 focus:border-amber-700 focus:outline-2 focus:outline-amber-700/20"
              >
                {availableCategories.length === 0 ? (
                  <option value="">-- Belum ada kategori tersedia --</option>
                ) : (
                  availableCategories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))
                )}
              </select>
            </div>
          </div>

          <div>
            <label htmlFor="tx-title" className="block text-sm font-medium text-stone-700">
              Judul / Keterangan Transaksi <span className="text-rose-600">*</span>
            </label>
            <input
              id="tx-title"
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Contoh: Beli Tepung Cakra 10 Sak / Setoran Roti Warung"
              className="mt-1.5 w-full rounded-xl border border-stone-300 bg-white px-3.5 py-2.5 text-sm text-stone-900 placeholder:text-stone-400 focus:border-amber-700 focus:outline-2 focus:outline-amber-700/20"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="tx-method" className="block text-sm font-medium text-stone-700">
                Metode Pembayaran
              </label>
              <select
                id="tx-method"
                value={paymentMethod}
                onChange={(e) => setPaymentMethod(e.target.value as PaymentMethod)}
                className="mt-1.5 w-full rounded-xl border border-stone-300 bg-white px-3.5 py-2.5 text-sm text-stone-900 focus:border-amber-700 focus:outline-2 focus:outline-amber-700/20"
              >
                {(Object.keys(PAYMENT_METHOD_LABELS) as PaymentMethod[]).map((key) => (
                  <option key={key} value={key}>
                    {PAYMENT_METHOD_LABELS[key]}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="tx-contact" className="block text-sm font-medium text-stone-700">
                Nama Pembeli / Reseller / Supplier
              </label>
              <input
                id="tx-contact"
                type="text"
                value={contactName}
                onChange={(e) => setContactName(e.target.value)}
                placeholder="Opsional"
                className="mt-1.5 w-full rounded-xl border border-stone-300 bg-white px-3.5 py-2.5 text-sm text-stone-900 placeholder:text-stone-400 focus:border-amber-700 focus:outline-2 focus:outline-amber-700/20"
              />
            </div>
          </div>

          <div>
            <label htmlFor="tx-notes" className="block text-sm font-medium text-stone-700">
              Catatan Tambahan
            </label>
            <textarea
              id="tx-notes"
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Detail batch produksi, nomor nota, atau catatan lain (opsional)"
              className="mt-1.5 w-full rounded-xl border border-stone-300 bg-white px-3.5 py-2 text-sm text-stone-900 placeholder:text-stone-400 focus:border-amber-700 focus:outline-2 focus:outline-amber-700/20"
            />
          </div>

          {/* Upload Foto Nota */}
          <div>
            <span className="block text-sm font-medium text-stone-700">
              Foto Nota / Struk (JPG, PNG, WebP maks. 3 MB)
            </span>
            <div className="mt-1.5 flex flex-wrap items-center gap-3">
              <label
                htmlFor="tx-receipt"
                className="inline-flex min-h-[40px] cursor-pointer items-center gap-2 rounded-xl border border-stone-300 bg-stone-50 px-3.5 py-2 text-xs font-semibold text-stone-700 hover:bg-stone-100"
              >
                <ImagePlus className="h-4 w-4" aria-hidden="true" />
                {receiptFile ? 'Ganti Foto Nota' : 'Pilih Foto Nota'}
                <input
                  id="tx-receipt"
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={handleFileChange}
                  className="sr-only"
                />
              </label>

              {receiptFile && (
                <span className="text-xs text-stone-600">{receiptFile.name}</span>
              )}

              {!receiptFile && editingTransaction?.receipt_path && !removeExistingReceipt && (
                <div className="flex items-center gap-2 text-xs text-stone-600">
                  <span>Nota tersimpan di server</span>
                  <button
                    type="button"
                    onClick={() => setRemoveExistingReceipt(true)}
                    className="inline-flex items-center gap-1 font-semibold text-rose-700 hover:underline"
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    Hapus Nota
                  </button>
                </div>
              )}
            </div>

            {receiptPreview && (
              <div className="mt-3 relative inline-block">
                <img
                  src={receiptPreview}
                  alt="Pratinjau foto nota"
                  className="h-28 w-auto rounded-xl border border-stone-200 object-cover"
                />
                <button
                  type="button"
                  onClick={() => {
                    if (receiptPreview) URL.revokeObjectURL(receiptPreview);
                    setReceiptPreview(null);
                    setReceiptFile(null);
                  }}
                  className="mt-1 block text-xs font-medium text-rose-700 hover:underline"
                >
                  Batalkan lampiran ini
                </button>
              </div>
            )}
          </div>

          <div className="flex items-center justify-end gap-3 border-t border-stone-100 pt-4">
            <button
              type="button"
              onClick={onClose}
              disabled={submitting}
              className="min-h-[44px] rounded-xl border border-stone-200 bg-white px-4 py-2.5 text-sm font-medium text-stone-700 hover:bg-stone-50 disabled:opacity-50"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={submitting || availableWallets.length === 0 || availableCategories.length === 0}
              className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-amber-700 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-amber-800 disabled:opacity-60"
            >
              {submitting && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
              {editingTransaction ? 'Simpan Perubahan' : 'Simpan Transaksi'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
