import { useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  CheckCircle2,
  Edit3,
  Loader2,
  Plus,
  Power,
  Sparkles,
  Wallet as WalletIcon,
  X,
} from 'lucide-react';
import type {
  Category,
  CategoryPayload,
  ExpenseGroup,
  Profile,
  Transaction,
  TransactionType,
  Wallet,
  WalletPayload,
  WalletScope,
} from '../types/finance';
import {
  calculateWalletBalances,
  EXPENSE_GROUP_LABELS,
  TRANSACTION_TYPE_LABELS,
} from '../utils/finance';
import { formatRupiah, formatRupiahInput, parseRupiahInput } from '../utils/format';

interface SettingsPageProps {
  profile: Profile | null;
  wallets: Wallet[];
  categories: Category[];
  transactions: Transaction[];
  loading: boolean;
  onUpdateProfile: (ownerName: string, businessName: string) => Promise<void>;
  onCreateWallet: (payload: WalletPayload) => Promise<void>;
  onUpdateWallet: (id: string, payload: WalletPayload) => Promise<void>;
  onToggleWalletActive: (id: string, isActive: boolean) => Promise<void>;
  onCreateCategory: (payload: CategoryPayload) => Promise<void>;
  onUpdateCategory: (id: string, payload: CategoryPayload) => Promise<void>;
  onToggleCategoryActive: (id: string, isActive: boolean) => Promise<void>;
  onInitializeStandardCategories: () => Promise<void>;
}

export function SettingsPage({
  profile,
  wallets,
  categories,
  transactions,
  loading,
  onUpdateProfile,
  onCreateWallet,
  onUpdateWallet,
  onToggleWalletActive,
  onCreateCategory,
  onUpdateCategory,
  onToggleCategoryActive,
  onInitializeStandardCategories,
}: SettingsPageProps) {
  // Profil state
  const [ownerName, setOwnerName] = useState(profile?.owner_name ?? '');
  const [businessName, setBusinessName] = useState(
    profile?.business_name ?? 'Bagiz Bakery - Pabrik Roti Bonnita'
  );
  const [savingProfile, setSavingProfile] = useState(false);

  // Modal Dompet
  const [walletModalOpen, setWalletModalOpen] = useState(false);
  const [editingWallet, setEditingWallet] = useState<Wallet | null>(null);
  const [walletName, setWalletName] = useState('');
  const [walletScope, setWalletScope] = useState<WalletScope>('usaha');
  const [walletOpeningText, setWalletOpeningText] = useState('0');
  const [walletError, setWalletError] = useState<string | null>(null);
  const [savingWallet, setSavingWallet] = useState(false);

  // Modal Kategori
  const [categoryModalOpen, setCategoryModalOpen] = useState(false);
  const [editingCategory, setEditingCategory] = useState<Category | null>(null);
  const [catName, setCatName] = useState('');
  const [catType, setCatType] = useState<TransactionType>('usaha_masuk');
  const [catExpenseGroup, setCatExpenseGroup] = useState<ExpenseGroup>('bahan_baku');
  const [catError, setCatError] = useState<string | null>(null);
  const [savingCategory, setSavingCategory] = useState(false);
  const [initializingCats, setInitializingCats] = useState(false);

  useEffect(() => {
    setOwnerName(profile?.owner_name ?? '');
    setBusinessName(profile?.business_name ?? 'Bagiz Bakery - Pabrik Roti Bonnita');
  }, [profile]);

  const walletsWithBalance = useMemo(
    () => calculateWalletBalances(wallets, transactions),
    [wallets, transactions]
  );

  const businessWallets = useMemo(
    () => walletsWithBalance.filter((w) => w.scope === 'usaha'),
    [walletsWithBalance]
  );
  const personalWallets = useMemo(
    () => walletsWithBalance.filter((w) => w.scope === 'pribadi'),
    [walletsWithBalance]
  );

  async function handleProfileSubmit(e: FormEvent) {
    e.preventDefault();
    setSavingProfile(true);
    try {
      await onUpdateProfile(ownerName, businessName);
    } finally {
      setSavingProfile(false);
    }
  }

  function openNewWallet(scope: WalletScope) {
    setEditingWallet(null);
    setWalletName('');
    setWalletScope(scope);
    setWalletOpeningText('0');
    setWalletError(null);
    setWalletModalOpen(true);
  }

  function openEditWallet(wallet: Wallet) {
    setEditingWallet(wallet);
    setWalletName(wallet.name);
    setWalletScope(wallet.scope);
    setWalletOpeningText(
      wallet.opening_balance > 0
        ? formatRupiahInput(String(Math.round(wallet.opening_balance)))
        : '0'
    );
    setWalletError(null);
    setWalletModalOpen(true);
  }

  async function handleWalletSubmit(e: FormEvent) {
    e.preventDefault();
    setWalletError(null);

    if (!walletName.trim()) {
      setWalletError('Nama dompet wajib diisi.');
      return;
    }

    const openingBalance = parseRupiahInput(walletOpeningText);
    setSavingWallet(true);
    try {
      const payload: WalletPayload = {
        name: walletName.trim(),
        scope: walletScope,
        opening_balance: openingBalance,
        is_active: editingWallet ? editingWallet.is_active : true,
      };
      if (editingWallet) {
        await onUpdateWallet(editingWallet.id, payload);
      } else {
        await onCreateWallet(payload);
      }
      setWalletModalOpen(false);
    } catch (err) {
      setWalletError(err instanceof Error ? err.message : 'Gagal menyimpan dompet.');
    } finally {
      setSavingWallet(false);
    }
  }

  function openNewCategory() {
    setEditingCategory(null);
    setCatName('');
    setCatType('usaha_masuk');
    setCatExpenseGroup('bahan_baku');
    setCatError(null);
    setCategoryModalOpen(true);
  }

  function openEditCategory(cat: Category) {
    setEditingCategory(cat);
    setCatName(cat.name);
    setCatType(cat.type);
    setCatExpenseGroup(cat.expense_group ?? 'operasional');
    setCatError(null);
    setCategoryModalOpen(true);
  }

  async function handleCategorySubmit(e: FormEvent) {
    e.preventDefault();
    setCatError(null);
    if (!catName.trim()) {
      setCatError('Nama kategori wajib diisi.');
      return;
    }

    setSavingCategory(true);
    try {
      const payload: CategoryPayload = {
        name: catName.trim(),
        type: catType,
        expense_group: catType === 'usaha_keluar' ? catExpenseGroup : null,
        is_active: editingCategory ? editingCategory.is_active : true,
      };
      if (editingCategory) {
        await onUpdateCategory(editingCategory.id, payload);
      } else {
        await onCreateCategory(payload);
      }
      setCategoryModalOpen(false);
    } catch (err) {
      setCatError(err instanceof Error ? err.message : 'Gagal menyimpan kategori.');
    } finally {
      setSavingCategory(false);
    }
  }

  async function handleInitStandardCategories() {
    setInitializingCats(true);
    try {
      await onInitializeStandardCategories();
    } finally {
      setInitializingCats(false);
    }
  }

  if (loading) {
    return (
      <div className="space-y-5" aria-busy="true" aria-label="Memuat pengaturan dompet dan kategori">
        <div className="h-40 animate-pulse rounded-2xl border border-stone-200 bg-white" />
        <div className="h-64 animate-pulse rounded-2xl border border-stone-200 bg-white" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* 1. Profil Usaha */}
      <section className="rounded-2xl border border-stone-200 bg-white p-5 sm:p-6">
        <h2 className="text-base font-bold text-stone-900">Profil Usaha & Pemilik</h2>
        <p className="mt-1 text-xs text-stone-500">
          Nama usaha tampil pada kop laporan PDF Laba-Rugi Bagiz Bakery.
        </p>

        <form onSubmit={handleProfileSubmit} className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label htmlFor="profile-owner" className="block text-sm font-medium text-stone-700">
              Nama Pemilik / Penanggung Jawab
            </label>
            <input
              id="profile-owner"
              type="text"
              value={ownerName}
              onChange={(e) => setOwnerName(e.target.value)}
              placeholder="Contoh: Ibu Bonnita"
              className="mt-1.5 w-full rounded-xl border border-stone-300 px-3.5 py-2.5 text-sm"
            />
          </div>
          <div>
            <label htmlFor="profile-business" className="block text-sm font-medium text-stone-700">
              Nama Usaha
            </label>
            <input
              id="profile-business"
              type="text"
              value={businessName}
              onChange={(e) => setBusinessName(e.target.value)}
              className="mt-1.5 w-full rounded-xl border border-stone-300 px-3.5 py-2.5 text-sm"
            />
          </div>
          <div className="sm:col-span-2 flex justify-end">
            <button
              type="submit"
              disabled={savingProfile}
              className="inline-flex min-h-[40px] items-center gap-2 rounded-xl bg-stone-900 px-4 py-2 text-xs font-semibold text-white hover:bg-stone-800 disabled:opacity-60"
            >
              {savingProfile && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
              Simpan Profil
            </button>
          </div>
        </form>
      </section>

      {/* 2. Dompet Kas Usaha & Pribadi */}
      <section className="rounded-2xl border border-stone-200 bg-white p-5 sm:p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-stone-900">Dompet & Rekening (Usaha vs Pribadi)</h2>
            <p className="mt-1 text-xs text-stone-500">
              Pisahkan kas laci toko/rekening usaha dengan dompet pribadi agar saldo tidak tercampur.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => openNewWallet('usaha')}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-amber-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-amber-800 whitespace-nowrap"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              Tambah Dompet Usaha
            </button>
            <button
              type="button"
              onClick={() => openNewWallet('pribadi')}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-stone-300 bg-white px-3.5 py-2 text-xs font-semibold text-stone-700 hover:bg-stone-50 whitespace-nowrap"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              Tambah Dompet Pribadi
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {/* Kolom Dompet Usaha */}
          <div className="rounded-xl border border-stone-200 bg-stone-50/70 p-4 space-y-3">
            <div className="flex items-center gap-2">
              <WalletIcon className="h-4 w-4 text-amber-700" aria-hidden="true" />
              <h3 className="text-sm font-bold text-stone-900">Dompet Kas Usaha</h3>
            </div>
            {businessWallets.length === 0 ? (
              <p className="text-xs text-stone-500 py-4">
                Belum ada dompet usaha. Tambahkan misalnya "Kas Laci Bakery" atau "BCA Usaha".
              </p>
            ) : (
              <ul className="space-y-2.5">
                {businessWallets.map((w) => (
                  <li
                    key={w.id}
                    className={`rounded-xl border bg-white p-3.5 flex items-center justify-between gap-3 ${
                      w.is_active ? 'border-stone-200' : 'border-stone-200 opacity-60'
                    }`}
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-stone-900">{w.name}</p>
                      <p className="mt-0.5 text-xs text-stone-500 tabular-nums">
                        Saldo Awal: {formatRupiah(w.opening_balance)} ·{' '}
                        {w.is_active ? 'Aktif' : 'Nonaktif'}
                      </p>
                      <p className="mt-1 font-mono text-sm font-bold text-amber-800 tabular-nums">
                        Saldo Aktual: {formatRupiah(w.current_balance)}
                      </p>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => openEditWallet(w)}
                        className="rounded-lg p-2 text-stone-500 hover:bg-stone-100 hover:text-stone-900"
                        aria-label={`Ubah dompet ${w.name}`}
                      >
                        <Edit3 className="h-4 w-4" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onToggleWalletActive(w.id, !w.is_active)}
                        className="rounded-lg p-2 text-stone-500 hover:bg-stone-100 hover:text-stone-900"
                        aria-label={`${w.is_active ? 'Nonaktifkan' : 'Aktifkan'} dompet ${w.name}`}
                      >
                        <Power className="h-4 w-4" aria-hidden="true" />
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>

          {/* Kolom Dompet Pribadi */}
          <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 space-y-3">
            <div className="flex items-center gap-2">
              <WalletIcon className="h-4 w-4 text-slate-700" aria-hidden="true" />
              <h3 className="text-sm font-bold text-slate-900">Dompet Keuangan Pribadi</h3>
            </div>
            {personalWallets.length === 0 ? (
              <p className="text-xs text-slate-500 py-4">
                Belum ada dompet pribadi. Tambahkan bila ingin mencatat keuangan rumah tangga secara terpisah.
              </p>
            ) : (
              <ul className="space-y-2.5">
                {personalWallets.map((w) => (
                  <li
                    key={w.id}
                    className={`rounded-xl border bg-white p-3.5 flex items-center justify-between gap-3 ${
                      w.is_active ? 'border-slate-200' : 'border-slate-200 opacity-60'
                    }`}
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-slate-900">{w.name}</p>
                      <p className="mt-0.5 text-xs text-slate-500 tabular-nums">
                        Saldo Awal: {formatRupiah(w.opening_balance)} ·{' '}
                        {w.is_active ? 'Aktif' : 'Nonaktif'}
                      </p>
                      <p className="mt-1 font-mono text-sm font-bold text-slate-800 tabular-nums">
                        Saldo Aktual: {formatRupiah(w.current_balance)}
                      </p>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => openEditWallet(w)}
                        className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 hover:text-slate-900"
                        aria-label={`Ubah dompet ${w.name}`}
                      >
                        <Edit3 className="h-4 w-4" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onToggleWalletActive(w.id, !w.is_active)}
                        className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 hover:text-slate-900"
                        aria-label={`${w.is_active ? 'Nonaktifkan' : 'Aktifkan'} dompet ${w.name}`}
                      >
                        <Power className="h-4 w-4" aria-hidden="true" />
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </section>

      {/* 3. Kategori Pencatatan */}
      <section className="rounded-2xl border border-stone-200 bg-white p-5 sm:p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-stone-900">Kategori Pencatatan</h2>
            <p className="mt-1 text-xs text-stone-500">
              Nonaktifkan kategori yang tidak dipakai agar riwayat transaksi lama tetap aman.
            </p>
          </div>
          <button
            type="button"
            onClick={openNewCategory}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-amber-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-amber-800 whitespace-nowrap"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            Tambah Kategori
          </button>
        </div>

        {categories.length === 0 ? (
          <div className="rounded-xl border border-amber-200 bg-amber-50 p-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div>
              <h3 className="text-sm font-bold text-amber-950">
                Belum Ada Kategori Terdaftar
              </h3>
              <p className="mt-1 text-xs text-amber-900">
                Gunakan tombol di samping untuk mengisi daftar kategori standar Bagiz Bakery
                (Penjualan Roti, Tepung & Bahan Baku, Kemasan, Gas/Listrik, Gaji, Prive, Modal)
                tanpa nominal atau transaksi fiktif apa pun.
              </p>
            </div>
            <button
              type="button"
              onClick={handleInitStandardCategories}
              disabled={initializingCats}
              className="inline-flex min-h-[42px] shrink-0 items-center gap-2 rounded-xl bg-amber-700 px-4 py-2 text-xs font-semibold text-white hover:bg-amber-800 disabled:opacity-60 whitespace-nowrap"
            >
              {initializingCats ? (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              ) : (
                <Sparkles className="h-4 w-4" aria-hidden="true" />
              )}
              Inisialisasi Kategori Standar Bakery
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-stone-200 bg-stone-50 text-xs font-semibold text-stone-600">
                <tr>
                  <th className="px-4 py-2.5">Nama Kategori</th>
                  <th className="px-4 py-2.5">Tipe</th>
                  <th className="px-4 py-2.5">Kelompok Biaya</th>
                  <th className="px-4 py-2.5">Status</th>
                  <th className="px-4 py-2.5 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100">
                {categories.map((cat) => (
                  <tr key={cat.id} className={cat.is_active ? '' : 'opacity-55'}>
                    <td className="px-4 py-2.5 font-medium text-stone-900">{cat.name}</td>
                    <td className="px-4 py-2.5 text-xs text-stone-600">
                      {TRANSACTION_TYPE_LABELS[cat.type]}
                    </td>
                    <td className="px-4 py-2.5 text-xs text-stone-600">
                      {cat.expense_group ? EXPENSE_GROUP_LABELS[cat.expense_group] : '-'}
                    </td>
                    <td className="px-4 py-2.5 text-xs font-semibold">
                      {cat.is_active ? (
                        <span className="inline-flex items-center gap-1 text-emerald-700">
                          <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                          Aktif
                        </span>
                      ) : (
                        <span className="text-stone-500">Nonaktif</span>
                      )}
                    </td>
                    <td className="px-4 py-2.5 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => openEditCategory(cat)}
                        className="rounded-lg p-1.5 text-stone-500 hover:bg-stone-100 hover:text-stone-900"
                        aria-label={`Ubah kategori ${cat.name}`}
                      >
                        <Edit3 className="h-4 w-4" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onToggleCategoryActive(cat.id, !cat.is_active)}
                        className="ml-1 rounded-lg p-1.5 text-stone-500 hover:bg-stone-100 hover:text-stone-900"
                        aria-label={`${cat.is_active ? 'Nonaktifkan' : 'Aktifkan'} kategori ${cat.name}`}
                      >
                        <Power className="h-4 w-4" aria-hidden="true" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Modal Tambah / Edit Dompet */}
      {walletModalOpen && (
        <div
          className="no-print fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-stone-950/50 sm:p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-labelledby="wallet-modal-title"
        >
          <div className="w-full sm:max-w-md rounded-t-3xl sm:rounded-2xl border border-stone-200 bg-white p-6 shadow-xl">
            <div className="flex items-center justify-between border-b border-stone-100 pb-4">
              <h2 id="wallet-modal-title" className="text-base font-bold text-stone-900">
                {editingWallet ? 'Ubah Dompet' : 'Tambah Dompet Baru'}
              </h2>
              <button
                type="button"
                onClick={() => setWalletModalOpen(false)}
                className="rounded-lg p-1.5 text-stone-500 hover:bg-stone-100"
                aria-label="Tutup modal dompet"
              >
                <X className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>

            <form onSubmit={handleWalletSubmit} className="mt-4 space-y-4">
              {walletError && (
                <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-900">
                  {walletError}
                </p>
              )}

              <div>
                <label htmlFor="wallet-name" className="block text-sm font-medium text-stone-700">
                  Nama Dompet / Rekening
                </label>
                <input
                  id="wallet-name"
                  type="text"
                  required
                  value={walletName}
                  onChange={(e) => setWalletName(e.target.value)}
                  placeholder="Contoh: Kas Laci Bakery / BCA Usaha / Dompet Pribadi"
                  className="mt-1.5 w-full rounded-xl border border-stone-300 px-3.5 py-2.5 text-sm"
                />
              </div>

              <div>
                <label htmlFor="wallet-scope" className="block text-sm font-medium text-stone-700">
                  Pemisahan Buku (Scope)
                </label>
                <select
                  id="wallet-scope"
                  value={walletScope}
                  onChange={(e) => setWalletScope(e.target.value as WalletScope)}
                  className="mt-1.5 w-full rounded-xl border border-stone-300 px-3.5 py-2.5 text-sm"
                >
                  <option value="usaha">Kas Usaha (Bagiz Bakery)</option>
                  <option value="pribadi">Kas Pribadi (Terpisah)</option>
                </select>
              </div>

              <div>
                <label htmlFor="wallet-opening" className="block text-sm font-medium text-stone-700">
                  Saldo Awal (Rp)
                </label>
                <div className="relative mt-1.5">
                  <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-xs font-semibold text-stone-500">
                    Rp
                  </span>
                  <input
                    id="wallet-opening"
                    type="text"
                    inputMode="numeric"
                    value={walletOpeningText}
                    onChange={(e) => setWalletOpeningText(formatRupiahInput(e.target.value) || '0')}
                    className="w-full rounded-xl border border-stone-300 py-2.5 pl-9 pr-3 font-mono text-sm font-semibold tabular-nums"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setWalletModalOpen(false)}
                  className="min-h-[40px] rounded-xl border border-stone-200 px-4 py-2 text-sm font-medium text-stone-700"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={savingWallet}
                  className="inline-flex min-h-[40px] items-center gap-2 rounded-xl bg-amber-700 px-4 py-2 text-sm font-semibold text-white hover:bg-amber-800 disabled:opacity-60"
                >
                  {savingWallet && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
                  Simpan Dompet
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Tambah / Edit Kategori */}
      {categoryModalOpen && (
        <div
          className="no-print fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-stone-950/50 sm:p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-labelledby="cat-modal-title"
        >
          <div className="w-full sm:max-w-md rounded-t-3xl sm:rounded-2xl border border-stone-200 bg-white p-6 shadow-xl">
            <div className="flex items-center justify-between border-b border-stone-100 pb-4">
              <h2 id="cat-modal-title" className="text-base font-bold text-stone-900">
                {editingCategory ? 'Ubah Kategori' : 'Tambah Kategori Baru'}
              </h2>
              <button
                type="button"
                onClick={() => setCategoryModalOpen(false)}
                className="rounded-lg p-1.5 text-stone-500 hover:bg-stone-100"
                aria-label="Tutup modal kategori"
              >
                <X className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>

            <form onSubmit={handleCategorySubmit} className="mt-4 space-y-4">
              {catError && (
                <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-900">
                  {catError}
                </p>
              )}

              <div>
                <label htmlFor="cat-name" className="block text-sm font-medium text-stone-700">
                  Nama Kategori
                </label>
                <input
                  id="cat-name"
                  type="text"
                  required
                  value={catName}
                  onChange={(e) => setCatName(e.target.value)}
                  placeholder="Contoh: Penjualan Roti Manis / Tepung Terigu"
                  className="mt-1.5 w-full rounded-xl border border-stone-300 px-3.5 py-2.5 text-sm"
                />
              </div>

              <div>
                <label htmlFor="cat-type" className="block text-sm font-medium text-stone-700">
                  Tipe Pencatatan
                </label>
                <select
                  id="cat-type"
                  value={catType}
                  onChange={(e) => setCatType(e.target.value as TransactionType)}
                  className="mt-1.5 w-full rounded-xl border border-stone-300 px-3.5 py-2.5 text-sm"
                >
                  {(Object.keys(TRANSACTION_TYPE_LABELS) as TransactionType[]).map((t) => (
                    <option key={t} value={t}>
                      {TRANSACTION_TYPE_LABELS[t]}
                    </option>
                  ))}
                </select>
              </div>

              {catType === 'usaha_keluar' && (
                <div>
                  <label htmlFor="cat-group" className="block text-sm font-medium text-stone-700">
                    Kelompok Pengeluaran (Untuk Laba-Rugi)
                  </label>
                  <select
                    id="cat-group"
                    value={catExpenseGroup}
                    onChange={(e) => setCatExpenseGroup(e.target.value as ExpenseGroup)}
                    className="mt-1.5 w-full rounded-xl border border-stone-300 px-3.5 py-2.5 text-sm"
                  >
                    <option value="bahan_baku">Bahan Baku Produksi (HPP)</option>
                    <option value="operasional">Biaya Operasional</option>
                    <option value="lainnya">Biaya Usaha Lainnya</option>
                  </select>
                </div>
              )}

              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setCategoryModalOpen(false)}
                  className="min-h-[40px] rounded-xl border border-stone-200 px-4 py-2 text-sm font-medium text-stone-700"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={savingCategory}
                  className="inline-flex min-h-[40px] items-center gap-2 rounded-xl bg-amber-700 px-4 py-2 text-sm font-semibold text-white hover:bg-amber-800 disabled:opacity-60"
                >
                  {savingCategory && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
                  Simpan Kategori
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
