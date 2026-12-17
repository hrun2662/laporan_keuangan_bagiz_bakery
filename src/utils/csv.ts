import type { Category, Transaction, Wallet } from '../types/finance';
import { PAYMENT_METHOD_LABELS, TRANSACTION_TYPE_LABELS, type ProfitLossSummary } from './finance';
import { formatDateID } from './format';

function escapeCsvCell(value: string | number): string {
  const str = String(value);
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

function toCsvLines(rows: (string | number)[][]): string {
  // UTF-8 BOM agar Excel di Windows/Mac langsung membaca karakter dengan rapi
  return '\uFEFF' + rows.map((row) => row.map(escapeCsvCell).join(',')).join('\r\n');
}

export function generateProfitLossCsv(
  summary: ProfitLossSummary,
  periodLabel: string,
  businessName: string
): string {
  const rows: (string | number)[][] = [
    [businessName, 'Laporan Laba-Rugi Operasional'],
    ['Periode', periodLabel],
    [],
    ['Kelompok', 'Kategori', 'Jumlah Transaksi', 'Nominal (IDR)'],
    ['OMZET PENJUALAN', '', '', ''],
  ];

  for (const item of summary.omzetBreakdown) {
    rows.push(['Omzet Penjualan', item.categoryName, item.count, item.amount]);
  }
  rows.push(['Total Omzet Penjualan', '', '', summary.omzet]);
  rows.push([]);

  rows.push(['BIAYA BAHAN BAKU PRODUKSI (HPP)', '', '', '']);
  for (const item of summary.bahanBakuBreakdown) {
    rows.push(['Bahan Baku (HPP)', item.categoryName, item.count, item.amount]);
  }
  rows.push(['Total Biaya Bahan Baku', '', '', summary.biayaBahanBaku]);
  rows.push([]);

  rows.push(['BIAYA OPERASIONAL USAHA', '', '', '']);
  for (const item of summary.operasionalBreakdown) {
    rows.push(['Biaya Operasional', item.categoryName, item.count, item.amount]);
  }
  rows.push(['Total Biaya Operasional', '', '', summary.biayaOperasional]);
  rows.push([]);

  rows.push(['TOTAL PENGELUARAN USAHA', '', '', summary.totalPengeluaranUsaha]);
  rows.push(['LABA BERSIH OPERASIONAL', '', '', summary.labaBersihOperasional]);
  rows.push([]);

  rows.push(['MUTASI MODAL & PRIVE (TERPISAH DARI LABA)', '', '', '']);
  rows.push(['Setoran Modal Pemilik', 'Semua Setoran Modal', '', summary.totalModalMasuk]);
  rows.push(['Prive / Pengambilan Pribadi', 'Semua Prive', '', summary.totalPrive]);

  return toCsvLines(rows);
}

export function generateTransactionsCsv(
  transactions: Transaction[],
  wallets: Wallet[],
  categories: Category[]
): string {
  const walletMap = new Map(wallets.map((w) => [w.id, w.name]));
  const categoryMap = new Map(categories.map((c) => [c.id, c.name]));

  const rows: (string | number)[][] = [
    [
      'Tanggal',
      'Judul Transaksi',
      'Tipe',
      'Kategori',
      'Dompet',
      'Metode Pembayaran',
      'Kontak / Supplier / Pembeli',
      'Nominal (IDR)',
      'Sumber',
      'Catatan',
    ],
  ];

  for (const tx of transactions) {
    rows.push([
      formatDateID(tx.transaction_date),
      tx.title,
      TRANSACTION_TYPE_LABELS[tx.type],
      categoryMap.get(tx.category_id) ?? '-',
      walletMap.get(tx.wallet_id) ?? '-',
      PAYMENT_METHOD_LABELS[tx.payment_method],
      tx.contact_name ?? '-',
      tx.amount,
      tx.source === 'web_order' ? 'Web Order' : 'Manual',
      tx.notes ?? '',
    ]);
  }

  return toCsvLines(rows);
}

export function downloadCsvFile(filename: string, csvContent: string): void {
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  URL.revokeObjectURL(url);
}
