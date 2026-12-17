import { useEffect, useState } from 'react';
import { Edit3, FileText, Loader2, Trash2, X } from 'lucide-react';
import type { Category, Transaction, Wallet } from '../types/finance';
import { PAYMENT_METHOD_LABELS, TRANSACTION_TYPE_LABELS } from '../utils/finance';
import { formatDateID, formatDateTimeWIB, formatRupiah } from '../utils/format';
import { getReceiptSignedUrl } from '../lib/supabase';

interface TransactionDetailModalProps {
  transaction: Transaction | null;
  wallet?: Wallet;
  category?: Category;
  onClose: () => void;
  onEdit: (tx: Transaction) => void;
  onRequestDelete: (tx: Transaction) => void;
}

export function TransactionDetailModal({
  transaction,
  wallet,
  category,
  onClose,
  onEdit,
  onRequestDelete,
}: TransactionDetailModalProps) {
  const [signedUrl, setSignedUrl] = useState<string | null>(null);
  const [loadingReceipt, setLoadingReceipt] = useState(false);
  const [receiptError, setReceiptError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    setSignedUrl(null);
    setReceiptError(null);

    if (!transaction?.receipt_path) {
      setLoadingReceipt(false);
      return;
    }

    setLoadingReceipt(true);
    getReceiptSignedUrl(transaction.receipt_path)
      .then((url) => {
        if (active) setSignedUrl(url);
      })
      .catch((err) => {
        if (active) {
          setReceiptError(err instanceof Error ? err.message : 'Gagal memuat foto nota.');
        }
      })
      .finally(() => {
        if (active) setLoadingReceipt(false);
      });

    return () => {
      active = false;
    };
  }, [transaction?.id, transaction?.receipt_path]);

  if (!transaction) return null;

  const isInflow =
    transaction.type === 'usaha_masuk' ||
    transaction.type === 'modal_masuk' ||
    transaction.type === 'pribadi_masuk';

  return (
    <div
      className="no-print fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-stone-950/50 sm:p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="tx-detail-title"
    >
      <div className="flex max-h-[90vh] w-full sm:max-w-lg flex-col rounded-t-3xl sm:rounded-2xl border border-stone-200 bg-white shadow-xl">
        <div className="flex items-center justify-between border-b border-stone-200 px-5 py-4">
          <h2 id="tx-detail-title" className="text-base font-bold text-stone-900">
            Detail Transaksi
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl text-stone-500 hover:bg-stone-100"
            aria-label="Tutup detail transaksi"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-5 py-5 space-y-5">
          <div>
            <p className="text-xs font-medium text-stone-500">
              {TRANSACTION_TYPE_LABELS[transaction.type]} · {formatDateID(transaction.transaction_date)}
            </p>
            <h3 className="mt-1 text-lg font-bold text-stone-900">{transaction.title}</h3>
            <p
              className={`mt-2 font-mono text-2xl font-bold tabular-nums ${
                isInflow ? 'text-emerald-700' : 'text-rose-700'
              }`}
            >
              {isInflow ? '+' : '-'} {formatRupiah(transaction.amount)}
            </p>
          </div>

          <dl className="grid grid-cols-2 gap-4 rounded-xl border border-stone-200 bg-stone-50 p-4 text-sm">
            <div>
              <dt className="text-xs text-stone-500">Dompet</dt>
              <dd className="mt-0.5 font-semibold text-stone-900">{wallet?.name ?? '-'}</dd>
            </div>
            <div>
              <dt className="text-xs text-stone-500">Kategori</dt>
              <dd className="mt-0.5 font-semibold text-stone-900">{category?.name ?? '-'}</dd>
            </div>
            <div>
              <dt className="text-xs text-stone-500">Metode Pembayaran</dt>
              <dd className="mt-0.5 font-medium text-stone-900">
                {PAYMENT_METHOD_LABELS[transaction.payment_method]}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-stone-500">Kontak / Pihak Terkait</dt>
              <dd className="mt-0.5 font-medium text-stone-900">
                {transaction.contact_name || '-'}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-stone-500">Sumber Pencatatan</dt>
              <dd className="mt-0.5 font-medium text-stone-900">
                {transaction.source === 'web_order'
                  ? `Web Order (${transaction.external_order_id ?? '-'})`
                  : 'Input Manual'}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-stone-500">Dicatat Pada</dt>
              <dd className="mt-0.5 font-medium text-stone-900">
                {formatDateTimeWIB(transaction.created_at)}
              </dd>
            </div>
          </dl>

          {transaction.notes && (
            <div>
              <p className="text-xs font-semibold text-stone-600">Catatan</p>
              <p className="mt-1 rounded-xl border border-stone-200 bg-white p-3 text-sm text-stone-700">
                {transaction.notes}
              </p>
            </div>
          )}

          {transaction.receipt_path && (
            <div>
              <p className="text-xs font-semibold text-stone-600">Foto Nota / Struk</p>
              <div className="mt-2 rounded-xl border border-stone-200 bg-stone-50 p-3">
                {loadingReceipt ? (
                  <div className="flex items-center gap-2 py-6 justify-center text-xs text-stone-500">
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                    Memuat pratinjau nota aman...
                  </div>
                ) : receiptError ? (
                  <p className="text-xs text-rose-700">{receiptError}</p>
                ) : signedUrl ? (
                  <img
                    src={signedUrl}
                    alt={`Foto nota ${transaction.title}`}
                    referrerPolicy="no-referrer"
                    className="max-h-72 w-full rounded-lg object-contain bg-white"
                  />
                ) : (
                  <div className="flex items-center gap-2 text-xs text-stone-500">
                    <FileText className="h-4 w-4" aria-hidden="true" />
                    Foto nota tidak tersedia.
                  </div>
                )}
              </div>
            </div>
          )}
        </div>

        <div className="flex items-center justify-between gap-3 border-t border-stone-200 px-5 py-4">
          <button
            type="button"
            onClick={() => {
              onClose();
              onRequestDelete(transaction);
            }}
            className="inline-flex min-h-[40px] items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-2 text-sm font-semibold text-rose-700 hover:bg-rose-100"
          >
            <Trash2 className="h-4 w-4" aria-hidden="true" />
            Hapus
          </button>

          <button
            type="button"
            onClick={() => {
              onClose();
              onEdit(transaction);
            }}
            className="inline-flex min-h-[40px] items-center gap-2 rounded-xl bg-amber-700 px-4 py-2 text-sm font-semibold text-white hover:bg-amber-800"
          >
            <Edit3 className="h-4 w-4" aria-hidden="true" />
            Ubah Transaksi
          </button>
        </div>
      </div>
    </div>
  );
}
