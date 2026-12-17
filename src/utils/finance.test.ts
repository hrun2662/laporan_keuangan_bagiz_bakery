import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildDailyTrendData,
  buildExpenseCategoryChart,
  calculateProfitLoss,
  calculateScopeBalances,
  calculateWalletBalances,
  computeDebtSummary,
  computeNextDebtStatus,
  filterTransactions,
  validateTransactionScope,
} from './finance';
import {
  formatRupiah,
  formatRupiahInput,
  getPeriodDateRange,
  isOverdue,
  parseRupiahInput,
} from './format';
import { generateProfitLossCsv } from './csv';
import type { Category, DebtReceivable, Transaction, Wallet } from '../types/finance';

const baseWallets: Wallet[] = [
  {
    id: 'w-usaha-1',
    user_id: 'u1',
    name: 'Kas Laci Bakery',
    scope: 'usaha',
    opening_balance: 1_000_000,
    is_active: true,
    created_at: '2026-12-01T00:00:00Z',
    updated_at: '2026-12-01T00:00:00Z',
  },
  {
    id: 'w-usaha-2',
    user_id: 'u1',
    name: 'BCA Usaha',
    scope: 'usaha',
    opening_balance: 5_000_000,
    is_active: true,
    created_at: '2026-12-01T00:00:00Z',
    updated_at: '2026-12-01T00:00:00Z',
  },
  {
    id: 'w-pribadi-1',
    user_id: 'u1',
    name: 'Dompet Pribadi Owner',
    scope: 'pribadi',
    opening_balance: 750_000,
    is_active: true,
    created_at: '2026-12-01T00:00:00Z',
    updated_at: '2026-12-01T00:00:00Z',
  },
];

const baseCategories: Category[] = [
  {
    id: 'c-omzet',
    user_id: 'u1',
    name: 'Penjualan Roti Eceran',
    type: 'usaha_masuk',
    expense_group: null,
    is_active: true,
    created_at: '2026-12-01T00:00:00Z',
  },
  {
    id: 'c-hpp',
    user_id: 'u1',
    name: 'Tepung & Bahan Baku',
    type: 'usaha_keluar',
    expense_group: 'bahan_baku',
    is_active: true,
    created_at: '2026-12-01T00:00:00Z',
  },
  {
    id: 'c-ops',
    user_id: 'u1',
    name: 'Gas, Listrik & Air',
    type: 'usaha_keluar',
    expense_group: 'operasional',
    is_active: true,
    created_at: '2026-12-01T00:00:00Z',
  },
  {
    id: 'c-prive',
    user_id: 'u1',
    name: 'Prive Pemilik',
    type: 'prive',
    expense_group: null,
    is_active: true,
    created_at: '2026-12-01T00:00:00Z',
  },
  {
    id: 'c-modal',
    user_id: 'u1',
    name: 'Modal Tambahan',
    type: 'modal_masuk',
    expense_group: null,
    is_active: true,
    created_at: '2026-12-01T00:00:00Z',
  },
  {
    id: 'c-pribadi-in',
    user_id: 'u1',
    name: 'Gaji / Pemasukan Pribadi',
    type: 'pribadi_masuk',
    expense_group: null,
    is_active: true,
    created_at: '2026-12-01T00:00:00Z',
  },
  {
    id: 'c-pribadi-out',
    user_id: 'u1',
    name: 'Belanja Keluarga',
    type: 'pribadi_keluar',
    expense_group: null,
    is_active: true,
    created_at: '2026-12-01T00:00:00Z',
  },
];

const sampleTxs: Transaction[] = [
  {
    id: 't1',
    user_id: 'u1',
    wallet_id: 'w-usaha-1',
    category_id: 'c-omzet',
    type: 'usaha_masuk',
    amount: 2_500_000,
    transaction_date: '2026-12-10',
    title: 'Penjualan Roti Harian',
    contact_name: null,
    payment_method: 'tunai',
    notes: null,
    receipt_path: null,
    source: 'manual',
    external_order_id: null,
    created_at: '2026-12-10T08:00:00Z',
    updated_at: '2026-12-10T08:00:00Z',
  },
  {
    id: 't2',
    user_id: 'u1',
    wallet_id: 'w-usaha-2',
    category_id: 'c-hpp',
    type: 'usaha_keluar',
    amount: 900_000,
    transaction_date: '2026-12-10',
    title: 'Beli Tepung Cakra 10 Sak',
    contact_name: 'Toko Bahan Kue Jaya',
    payment_method: 'transfer',
    notes: null,
    receipt_path: null,
    source: 'manual',
    external_order_id: null,
    created_at: '2026-12-10T09:00:00Z',
    updated_at: '2026-12-10T09:00:00Z',
  },
  {
    id: 't3',
    user_id: 'u1',
    wallet_id: 'w-usaha-1',
    category_id: 'c-ops',
    type: 'usaha_keluar',
    amount: 300_000,
    transaction_date: '2026-12-11',
    title: 'Isi Ulang Gas Oven',
    contact_name: null,
    payment_method: 'tunai',
    notes: null,
    receipt_path: null,
    source: 'manual',
    external_order_id: null,
    created_at: '2026-12-11T10:00:00Z',
    updated_at: '2026-12-11T10:00:00Z',
  },
  {
    id: 't4',
    user_id: 'u1',
    wallet_id: 'w-usaha-1',
    category_id: 'c-prive',
    type: 'prive',
    amount: 500_000,
    transaction_date: '2026-12-12',
    title: 'Ambil Uang Keperluan Pribadi',
    contact_name: null,
    payment_method: 'tunai',
    notes: null,
    receipt_path: null,
    source: 'manual',
    external_order_id: null,
    created_at: '2026-12-12T10:00:00Z',
    updated_at: '2026-12-12T10:00:00Z',
  },
  {
    id: 't5',
    user_id: 'u1',
    wallet_id: 'w-usaha-2',
    category_id: 'c-modal',
    type: 'modal_masuk',
    amount: 2_000_000,
    transaction_date: '2026-12-12',
    title: 'Setor Modal Beli Mixer Baru',
    contact_name: null,
    payment_method: 'transfer',
    notes: null,
    receipt_path: null,
    source: 'manual',
    external_order_id: null,
    created_at: '2026-12-12T11:00:00Z',
    updated_at: '2026-12-12T11:00:00Z',
  },
  {
    id: 't6',
    user_id: 'u1',
    wallet_id: 'w-pribadi-1',
    category_id: 'c-pribadi-in',
    type: 'pribadi_masuk',
    amount: 4_000_000,
    transaction_date: '2026-12-12',
    title: 'Transfer Gaji Pasangan',
    contact_name: null,
    payment_method: 'transfer',
    notes: null,
    receipt_path: null,
    source: 'manual',
    external_order_id: null,
    created_at: '2026-12-12T12:00:00Z',
    updated_at: '2026-12-12T12:00:00Z',
  },
  {
    id: 't7',
    user_id: 'u1',
    wallet_id: 'w-pribadi-1',
    category_id: 'c-pribadi-out',
    type: 'pribadi_keluar',
    amount: 250_000,
    transaction_date: '2026-12-13',
    title: 'Belanja Dapur Rumah',
    contact_name: null,
    payment_method: 'tunai',
    notes: null,
    receipt_path: null,
    source: 'manual',
    external_order_id: null,
    created_at: '2026-12-13T12:00:00Z',
    updated_at: '2026-12-13T12:00:00Z',
  },
];

test('Rupiah format and input parser handle Indonesian currency without decimals', () => {
  assert.equal(formatRupiah(150000), 'Rp 150.000');
  assert.equal(formatRupiah(0), 'Rp 0');
  assert.equal(formatRupiah(-50000), '-Rp 50.000');
  assert.equal(formatRupiah(Number.NaN), 'Rp 0');
  assert.equal(formatRupiahInput('150000'), '150.000');
  assert.equal(parseRupiahInput('150.000'), 150000);
});

test('Wallet balance calculation strictly isolates usaha vs pribadi and includes prive & modal', () => {
  const balances = calculateWalletBalances(baseWallets, sampleTxs);
  const kasLaci = balances.find((w) => w.id === 'w-usaha-1');
  const bcaUsaha = balances.find((w) => w.id === 'w-usaha-2');
  const dompetPribadi = balances.find((w) => w.id === 'w-pribadi-1');

  // Kas Laci: 1.000.000 + 2.500.000 (usaha_masuk) - 300.000 (usaha_keluar) - 500.000 (prive) = 2.700.000
  assert.equal(kasLaci?.current_balance, 2_700_000);
  // BCA Usaha: 5.000.000 - 900.000 (usaha_keluar) + 2.000.000 (modal_masuk) = 6.100.000
  assert.equal(bcaUsaha?.current_balance, 6_100_000);
  // Dompet Pribadi: 750.000 + 4.000.000 - 250.000 = 4.500.000
  assert.equal(dompetPribadi?.current_balance, 4_500_000);

  const scopes = calculateScopeBalances(balances);
  assert.equal(scopes.businessBalance, 8_800_000);
  assert.equal(scopes.personalBalance, 4_500_000);
});

test('Profit & Loss calculation excludes prive, modal_masuk, and pribadi transactions', () => {
  const pl = calculateProfitLoss(sampleTxs, baseCategories, '2026-12-01', '2026-12-31');

  assert.equal(pl.omzet, 2_500_000); // NOT 4.500.000 (modal excluded) or 6.500.000 (pribadi excluded)
  assert.equal(pl.biayaBahanBaku, 900_000);
  assert.equal(pl.biayaOperasional, 300_000);
  assert.equal(pl.totalPengeluaranUsaha, 1_200_000); // NOT 1.700.000 (prive excluded)
  assert.equal(pl.labaBersihOperasional, 1_300_000);
  assert.equal(pl.totalPrive, 500_000);
  assert.equal(pl.totalModalMasuk, 2_000_000);
});

test('Empty database returns clean zeros with zero NaN values', () => {
  const balances = calculateWalletBalances([], []);
  assert.deepEqual(calculateScopeBalances(balances), { businessBalance: 0, personalBalance: 0 });

  const pl = calculateProfitLoss([], [], '2026-12-01', '2026-12-31');
  assert.equal(pl.omzet, 0);
  assert.equal(pl.totalPengeluaranUsaha, 0);
  assert.equal(pl.labaBersihOperasional, 0);
  assert.equal(pl.totalPrive, 0);

  const trend = buildDailyTrendData([], '2026-12-01', '2026-12-03');
  assert.equal(trend.length, 3);
  assert.equal(trend[0].omzet, 0);
  assert.equal(trend[0].pengeluaran, 0);

  const slices = buildExpenseCategoryChart([], [], '2026-12-01', '2026-12-31');
  assert.deepEqual(slices, []);
});

test('Scope validation rejects mismatched wallet scopes and category types', () => {
  const usahaWallet = baseWallets[0];
  const pribadiWallet = baseWallets[2];
  const omzetCat = baseCategories[0];
  const pribadiCat = baseCategories[6];

  assert.equal(validateTransactionScope('usaha_masuk', usahaWallet, omzetCat), null);
  assert.match(
    validateTransactionScope('pribadi_keluar', usahaWallet, pribadiCat) ?? '',
    /scope Pribadi/
  );
  assert.match(
    validateTransactionScope('prive', pribadiWallet, baseCategories[3]) ?? '',
    /scope Usaha/
  );
  assert.match(
    validateTransactionScope('usaha_keluar', usahaWallet, omzetCat) ?? '',
    /tidak sesuai/
  );
});

test('Transaction tab filtering isolates Usaha, Prive & Modal, and Keuangan Pribadi', () => {
  const usahaList = filterTransactions(sampleTxs, { bookTab: 'usaha' });
  assert.deepEqual(
    usahaList.map((t) => t.id),
    ['t3', 't2', 't1']
  );

  const priveModalList = filterTransactions(sampleTxs, { bookTab: 'prive_modal' });
  assert.deepEqual(
    priveModalList.map((t) => t.id),
    ['t5', 't4']
  );

  const pribadiList = filterTransactions(sampleTxs, { bookTab: 'pribadi' });
  assert.deepEqual(
    pribadiList.map((t) => t.id),
    ['t7', 't6']
  );
});

test('Debt status transitions and overdue detection work accurately', () => {
  assert.equal(computeNextDebtStatus(1_000_000, 0), 'belum_lunas');
  assert.equal(computeNextDebtStatus(1_000_000, 400_000), 'sebagian');
  assert.equal(computeNextDebtStatus(1_000_000, 1_000_000), 'lunas');

  const debts: DebtReceivable[] = [
    {
      id: 'd1',
      user_id: 'u1',
      record_type: 'piutang',
      counterparty_name: 'Warung Mbak Sri',
      description: 'Roti Tawar 30 pack',
      total_amount: 600_000,
      paid_amount: 200_000,
      due_date: '2026-12-10',
      status: 'sebagian',
      created_at: '2026-12-01T00:00:00Z',
      updated_at: '2026-12-01T00:00:00Z',
    },
    {
      id: 'd2',
      user_id: 'u1',
      record_type: 'utang',
      counterparty_name: 'Supplier Tepung',
      description: 'Tepung 20 sak',
      total_amount: 2_000_000,
      paid_amount: 2_000_000,
      due_date: '2026-12-05',
      status: 'lunas',
      created_at: '2026-12-01T00:00:00Z',
      updated_at: '2026-12-01T00:00:00Z',
    },
  ];

  const summary = computeDebtSummary(debts);
  assert.equal(summary.outstandingPiutang, 400_000);
  assert.equal(summary.outstandingUtang, 0);
  assert.equal(isOverdue('2026-12-10', 'sebagian', '2026-12-17'), true);
  assert.equal(isOverdue('2026-12-05', 'lunas', '2026-12-17'), false);
});

test('WIB period date ranges and CSV export BOM work properly', () => {
  const fixedNow = new Date('2026-12-17T08:00:00+07:00');
  const todayRange = getPeriodDateRange('today', undefined, undefined, fixedNow);
  assert.equal(todayRange.startDate, '2026-12-17');
  assert.equal(todayRange.endDate, '2026-12-17');

  const sevenRange = getPeriodDateRange('7days', undefined, undefined, fixedNow);
  assert.equal(sevenRange.startDate, '2026-12-11');
  assert.equal(sevenRange.endDate, '2026-12-17');

  const pl = calculateProfitLoss(sampleTxs, baseCategories, '2026-12-01', '2026-12-31');
  const csv = generateProfitLossCsv(pl, 'Desember 2026', 'Bagiz Bakery - Pabrik Roti Bonnita');
  assert.equal(csv.startsWith('\uFEFF'), true);
  assert.match(csv, /LABA BERSIH OPERASIONAL/);
  assert.match(csv, /1300000/);
});
