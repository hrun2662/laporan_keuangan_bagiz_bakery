import type {
  BookTab,
  Category,
  CategoryPayload,
  DebtReceivable,
  DebtStatus,
  PaymentMethod,
  Transaction,
  TransactionType,
  Wallet,
  WalletScope,
  WalletWithBalance,
} from '../types/finance';
import { formatDateID, shiftIsoDate } from './format';

export const TRANSACTION_TYPE_LABELS: Record<TransactionType, string> = {
  usaha_masuk: 'Uang Masuk Usaha',
  usaha_keluar: 'Pengeluaran Usaha',
  prive: 'Prive Pribadi',
  modal_masuk: 'Setoran Modal',
  pribadi_masuk: 'Pemasukan Pribadi',
  pribadi_keluar: 'Pengeluaran Pribadi',
};

export const PAYMENT_METHOD_LABELS: Record<PaymentMethod, string> = {
  tunai: 'Tunai',
  transfer: 'Transfer Bank',
  qris: 'QRIS',
  lainnya: 'Lainnya',
};

export const EXPENSE_GROUP_LABELS = {
  bahan_baku: 'Bahan Baku Produksi (HPP)',
  operasional: 'Biaya Operasional',
  lainnya: 'Biaya Usaha Lainnya',
} as const;

export const DEFAULT_BAKERY_CATEGORIES: CategoryPayload[] = [
  { name: 'Penjualan Roti Eceran', type: 'usaha_masuk', expense_group: null, is_active: true },
  { name: 'Penjualan Reseller / Agen', type: 'usaha_masuk', expense_group: null, is_active: true },
  { name: 'Pesanan Web / Pre-Order', type: 'usaha_masuk', expense_group: null, is_active: true },
  { name: 'Pelunasan Piutang Warung', type: 'usaha_masuk', expense_group: null, is_active: true },
  { name: 'Tepung & Bahan Baku', type: 'usaha_keluar', expense_group: 'bahan_baku', is_active: true },
  { name: 'Mentega, Telur & Gula', type: 'usaha_keluar', expense_group: 'bahan_baku', is_active: true },
  { name: 'Kemasan & Plastik Roti', type: 'usaha_keluar', expense_group: 'bahan_baku', is_active: true },
  { name: 'Gas, Listrik & Air', type: 'usaha_keluar', expense_group: 'operasional', is_active: true },
  { name: 'Gaji Karyawan', type: 'usaha_keluar', expense_group: 'operasional', is_active: true },
  { name: 'Transportasi & Distribusi', type: 'usaha_keluar', expense_group: 'operasional', is_active: true },
  { name: 'Perawatan Mesin & Oven', type: 'usaha_keluar', expense_group: 'operasional', is_active: true },
  { name: 'Pembayaran Utang Supplier', type: 'usaha_keluar', expense_group: 'lainnya', is_active: true },
  { name: 'Prive Pemilik', type: 'prive', expense_group: null, is_active: true },
  { name: 'Modal Tambahan Pemilik', type: 'modal_masuk', expense_group: null, is_active: true },
  { name: 'Pemasukan Pribadi / Gaji Prive', type: 'pribadi_masuk', expense_group: null, is_active: true },
  { name: 'Kebutuhan Rumah Tangga', type: 'pribadi_keluar', expense_group: null, is_active: true },
];

/**
 * Mengembalikan scope dompet yang diwajibkan untuk setiap tipe transaksi.
 */
export function getRequiredWalletScope(type: TransactionType): WalletScope {
  if (type === 'pribadi_masuk' || type === 'pribadi_keluar') {
    return 'pribadi';
  }
  return 'usaha';
}

export function isBusinessTransactionType(type: TransactionType): boolean {
  return getRequiredWalletScope(type) === 'usaha';
}

/**
 * Memvalidasi isolasi dompet usaha vs pribadi dan kesesuaian kategori di sisi aplikasi.
 */
export function validateTransactionScope(
  type: TransactionType,
  wallet: Wallet | undefined,
  category: Category | undefined
): string | null {
  if (!wallet) return 'Silakan pilih dompet terlebih dahulu.';
  if (!category) return 'Silakan pilih kategori terlebih dahulu.';

  const requiredScope = getRequiredWalletScope(type);
  if (wallet.scope !== requiredScope) {
    if (requiredScope === 'pribadi') {
      return 'Transaksi pribadi hanya boleh memakai dompet ber-scope Pribadi.';
    }
    return 'Transaksi usaha, prive, atau modal hanya boleh memakai dompet ber-scope Usaha.';
  }

  if (category.type !== type) {
    return `Kategori "${category.name}" tidak sesuai untuk tipe transaksi ${TRANSACTION_TYPE_LABELS[type]}.`;
  }

  return null;
}

/**
 * Menghitung saldo aktual masing-masing dompet secara real-time:
 * Dompet Usaha: opening_balance + SUM(usaha_masuk) + SUM(modal_masuk) - SUM(usaha_keluar) - SUM(prive)
 * Dompet Pribadi: opening_balance + SUM(pribadi_masuk) - SUM(pribadi_keluar)
 */
export function calculateWalletBalances(
  wallets: Wallet[],
  transactions: Transaction[]
): WalletWithBalance[] {
  const deltaByWallet = new Map<string, number>();

  for (const tx of transactions) {
    const amount = Number(tx.amount) || 0;
    const prev = deltaByWallet.get(tx.wallet_id) ?? 0;

    if (tx.type === 'usaha_masuk' || tx.type === 'modal_masuk' || tx.type === 'pribadi_masuk') {
      deltaByWallet.set(tx.wallet_id, prev + amount);
    } else if (tx.type === 'usaha_keluar' || tx.type === 'prive' || tx.type === 'pribadi_keluar') {
      deltaByWallet.set(tx.wallet_id, prev - amount);
    }
  }

  return wallets.map((wallet) => {
    const opening = Number(wallet.opening_balance) || 0;
    const delta = deltaByWallet.get(wallet.id) ?? 0;
    return {
      ...wallet,
      opening_balance: opening,
      current_balance: opening + delta,
    };
  });
}

/**
 * Menghitung total Saldo Dompet Usaha Aktual dan Saldo Dompet Pribadi Aktual secara terpisah.
 */
export function calculateScopeBalances(walletsWithBalance: WalletWithBalance[]): {
  businessBalance: number;
  personalBalance: number;
} {
  let businessBalance = 0;
  let personalBalance = 0;

  for (const w of walletsWithBalance) {
    if (w.scope === 'usaha') {
      businessBalance += w.current_balance;
    } else {
      personalBalance += w.current_balance;
    }
  }

  return { businessBalance, personalBalance };
}

export interface CategoryBreakdownItem {
  categoryId: string;
  categoryName: string;
  amount: number;
  count: number;
}

export interface ProfitLossSummary {
  omzet: number;
  biayaBahanBaku: number;
  biayaOperasional: number;
  totalPengeluaranUsaha: number;
  labaBersihOperasional: number;
  totalPrive: number;
  totalModalMasuk: number;
  omzetBreakdown: CategoryBreakdownItem[];
  bahanBakuBreakdown: CategoryBreakdownItem[];
  operasionalBreakdown: CategoryBreakdownItem[];
  priveBreakdown: CategoryBreakdownItem[];
  modalBreakdown: CategoryBreakdownItem[];
}

function addToBreakdown(
  map: Map<string, CategoryBreakdownItem>,
  categoryId: string,
  categoryName: string,
  amount: number
) {
  const existing = map.get(categoryId);
  if (existing) {
    existing.amount += amount;
    existing.count += 1;
  } else {
    map.set(categoryId, {
      categoryId,
      categoryName,
      amount,
      count: 1,
    });
  }
}

function sortBreakdownDesc(map: Map<string, CategoryBreakdownItem>): CategoryBreakdownItem[] {
  return Array.from(map.values()).sort((a, b) => b.amount - a.amount);
}

/**
 * Menghitung Laba-Rugi Operasional Bagiz Bakery sesuai rumus akuntansi wajib:
 * - Omzet Penjualan = SUM(usaha_masuk)
 * - Biaya Bahan Baku (HPP) = SUM(usaha_keluar dgn expense_group = 'bahan_baku')
 * - Biaya Operasional = SUM(usaha_keluar dgn expense_group = 'operasional' | 'lainnya')
 * - Total Pengeluaran Usaha = Biaya Bahan Baku + Biaya Operasional
 * - Laba Bersih Operasional = Omzet Penjualan - Total Pengeluaran Usaha (TANPA modal_masuk, prive, maupun pribadi)
 * - Total Prive & Modal Masuk dihitung terpisah.
 */
export function calculateProfitLoss(
  transactions: Transaction[],
  categories: Category[],
  startDate?: string,
  endDate?: string
): ProfitLossSummary {
  const categoryMap = new Map(categories.map((c) => [c.id, c]));

  let omzet = 0;
  let biayaBahanBaku = 0;
  let biayaOperasional = 0;
  let totalPrive = 0;
  let totalModalMasuk = 0;

  const omzetMap = new Map<string, CategoryBreakdownItem>();
  const bahanBakuMap = new Map<string, CategoryBreakdownItem>();
  const operasionalMap = new Map<string, CategoryBreakdownItem>();
  const priveMap = new Map<string, CategoryBreakdownItem>();
  const modalMap = new Map<string, CategoryBreakdownItem>();

  for (const tx of transactions) {
    if (startDate && tx.transaction_date < startDate) continue;
    if (endDate && tx.transaction_date > endDate) continue;

    const amount = Number(tx.amount) || 0;
    const cat = categoryMap.get(tx.category_id);
    const catName = cat?.name ?? 'Tanpa Kategori';

    if (tx.type === 'usaha_masuk') {
      omzet += amount;
      addToBreakdown(omzetMap, tx.category_id, catName, amount);
    } else if (tx.type === 'usaha_keluar') {
      if (cat?.expense_group === 'bahan_baku') {
        biayaBahanBaku += amount;
        addToBreakdown(bahanBakuMap, tx.category_id, catName, amount);
      } else {
        biayaOperasional += amount;
        addToBreakdown(operasionalMap, tx.category_id, catName, amount);
      }
    } else if (tx.type === 'prive') {
      totalPrive += amount;
      addToBreakdown(priveMap, tx.category_id, catName, amount);
    } else if (tx.type === 'modal_masuk') {
      totalModalMasuk += amount;
      addToBreakdown(modalMap, tx.category_id, catName, amount);
    }
    // pribadi_masuk & pribadi_keluar diabaikan sepenuhnya dari laporan usaha
  }

  const totalPengeluaranUsaha = biayaBahanBaku + biayaOperasional;
  const labaBersihOperasional = omzet - totalPengeluaranUsaha;

  return {
    omzet,
    biayaBahanBaku,
    biayaOperasional,
    totalPengeluaranUsaha,
    labaBersihOperasional,
    totalPrive,
    totalModalMasuk,
    omzetBreakdown: sortBreakdownDesc(omzetMap),
    bahanBakuBreakdown: sortBreakdownDesc(bahanBakuMap),
    operasionalBreakdown: sortBreakdownDesc(operasionalMap),
    priveBreakdown: sortBreakdownDesc(priveMap),
    modalBreakdown: sortBreakdownDesc(modalMap),
  };
}

export interface DailyTrendPoint {
  date: string;
  label: string;
  omzet: number;
  pengeluaran: number;
}

/**
 * Membangun data grafik tren harian Omzet vs Pengeluaran Usaha untuk rentang tanggal tertentu.
 */
export function buildDailyTrendData(
  transactions: Transaction[],
  startDate: string,
  endDate: string
): DailyTrendPoint[] {
  const byDate = new Map<string, { omzet: number; pengeluaran: number }>();

  for (const tx of transactions) {
    if (tx.transaction_date < startDate || tx.transaction_date > endDate) continue;
    if (tx.type !== 'usaha_masuk' && tx.type !== 'usaha_keluar') continue;

    const existing = byDate.get(tx.transaction_date) ?? { omzet: 0, pengeluaran: 0 };
    const amount = Number(tx.amount) || 0;
    if (tx.type === 'usaha_masuk') {
      existing.omzet += amount;
    } else {
      existing.pengeluaran += amount;
    }
    byDate.set(tx.transaction_date, existing);
  }

  const points: DailyTrendPoint[] = [];
  let cursor = startDate;
  let guard = 0;

  while (cursor <= endDate && guard < 366) {
    const val = byDate.get(cursor) ?? { omzet: 0, pengeluaran: 0 };
    points.push({
      date: cursor,
      label: formatDateID(cursor).replace(/\s+\d{4}$/, ''),
      omzet: val.omzet,
      pengeluaran: val.pengeluaran,
    });
    cursor = shiftIsoDate(cursor, 1);
    guard += 1;
  }

  return points;
}

export interface ExpenseSlice {
  name: string;
  value: number;
  group: string;
  percentage: number;
}

/**
 * Membangun komposisi kategori pengeluaran usaha pada periode terpilih.
 */
export function buildExpenseCategoryChart(
  transactions: Transaction[],
  categories: Category[],
  startDate: string,
  endDate: string
): ExpenseSlice[] {
  const categoryMap = new Map(categories.map((c) => [c.id, c]));
  const totals = new Map<string, { name: string; value: number; group: string }>();
  let grandTotal = 0;

  for (const tx of transactions) {
    if (tx.transaction_date < startDate || tx.transaction_date > endDate) continue;
    if (tx.type !== 'usaha_keluar') continue;

    const amount = Number(tx.amount) || 0;
    grandTotal += amount;
    const cat = categoryMap.get(tx.category_id);
    const name = cat?.name ?? 'Lainnya';
    const group =
      cat?.expense_group === 'bahan_baku'
        ? 'Bahan Baku'
        : cat?.expense_group === 'operasional'
          ? 'Operasional'
          : 'Lainnya';

    const existing = totals.get(tx.category_id);
    if (existing) {
      existing.value += amount;
    } else {
      totals.set(tx.category_id, { name, value: amount, group });
    }
  }

  return Array.from(totals.values())
    .sort((a, b) => b.value - a.value)
    .map((item) => ({
      ...item,
      percentage: grandTotal > 0 ? Math.round((item.value / grandTotal) * 100) : 0,
    }));
}

export interface TransactionFilterOptions {
  bookTab: BookTab;
  searchQuery?: string;
  startDate?: string;
  endDate?: string;
  walletId?: string;
  categoryId?: string;
  paymentMethod?: PaymentMethod | 'all';
}

export function matchesBookTab(type: TransactionType, tab: BookTab): boolean {
  if (tab === 'usaha') return type === 'usaha_masuk' || type === 'usaha_keluar';
  if (tab === 'prive_modal') return type === 'prive' || type === 'modal_masuk';
  return type === 'pribadi_masuk' || type === 'pribadi_keluar';
}

export function filterTransactions(
  transactions: Transaction[],
  options: TransactionFilterOptions
): Transaction[] {
  const query = options.searchQuery?.trim().toLowerCase() ?? '';

  return transactions
    .filter((tx) => {
      if (!matchesBookTab(tx.type, options.bookTab)) return false;
      if (options.startDate && tx.transaction_date < options.startDate) return false;
      if (options.endDate && tx.transaction_date > options.endDate) return false;
      if (options.walletId && options.walletId !== 'all' && tx.wallet_id !== options.walletId) return false;
      if (options.categoryId && options.categoryId !== 'all' && tx.category_id !== options.categoryId) return false;
      if (options.paymentMethod && options.paymentMethod !== 'all' && tx.payment_method !== options.paymentMethod) {
        return false;
      }

      if (query) {
        const hay = [tx.title, tx.contact_name ?? '', tx.notes ?? ''].join(' ').toLowerCase();
        if (!hay.includes(query)) return false;
      }

      return true;
    })
    .sort((a, b) => {
      if (b.transaction_date !== a.transaction_date) {
        return b.transaction_date.localeCompare(a.transaction_date);
      }
      return b.created_at.localeCompare(a.created_at);
    });
}

export function computeNextDebtStatus(totalAmount: number, newPaidAmount: number): DebtStatus {
  if (newPaidAmount <= 0) return 'belum_lunas';
  if (newPaidAmount >= totalAmount) return 'lunas';
  return 'sebagian';
}

export function computeDebtSummary(debts: DebtReceivable[]): {
  outstandingPiutang: number;
  outstandingUtang: number;
  activePiutangCount: number;
  activeUtangCount: number;
} {
  let outstandingPiutang = 0;
  let outstandingUtang = 0;
  let activePiutangCount = 0;
  let activeUtangCount = 0;

  for (const item of debts) {
    const remaining = Math.max(0, (Number(item.total_amount) || 0) - (Number(item.paid_amount) || 0));
    if (item.status !== 'lunas' && remaining > 0) {
      if (item.record_type === 'piutang') {
        outstandingPiutang += remaining;
        activePiutangCount += 1;
      } else {
        outstandingUtang += remaining;
        activeUtangCount += 1;
      }
    }
  }

  return {
    outstandingPiutang,
    outstandingUtang,
    activePiutangCount,
    activeUtangCount,
  };
}
