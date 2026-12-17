import { useMemo, useState } from 'react';
import { AlertCircle, Loader2, RefreshCw } from 'lucide-react';
import { useAuth } from './hooks/useAuth';
import { useBakeryData } from './hooks/useBakeryData';
import { useToast } from './hooks/useToast';
import { ToastContainer } from './components/ToastContainer';
import { AuthPage } from './components/AuthPage';
import { AppShell } from './components/AppShell';
import { TransactionModal } from './components/TransactionModal';
import { TransactionDetailModal } from './components/TransactionDetailModal';
import { ConfirmDialog } from './components/ConfirmDialog';
import { DashboardPage } from './pages/DashboardPage';
import { TransactionsPage } from './pages/TransactionsPage';
import { DebtsPage } from './pages/DebtsPage';
import { ReportsPage } from './pages/ReportsPage';
import { SettingsPage } from './pages/SettingsPage';
import type {
  AppPage,
  DebtReceivable,
  Transaction,
  TransactionFormGroup,
  TransactionPayload,
} from './types/finance';

export default function App() {
  const { user, loading: authLoading, signIn, signOut } = useAuth();
  const { toasts, showToast, dismissToast } = useToast();

  const bakery = useBakeryData(user?.id);

  const [activePage, setActivePage] = useState<AppPage>('dashboard');
  const [txModalOpen, setTxModalOpen] = useState(false);
  const [txDefaultGroup, setTxDefaultGroup] = useState<TransactionFormGroup>('usaha_masuk');
  const [editingTx, setEditingTx] = useState<Transaction | null>(null);
  const [detailTx, setDetailTx] = useState<Transaction | null>(null);
  const [deletingTx, setDeletingTx] = useState<Transaction | null>(null);
  const [deletingDebt, setDeletingDebt] = useState<DebtReceivable | null>(null);
  const [deletingBusy, setDeletingBusy] = useState(false);

  const walletMap = useMemo(
    () => new Map(bakery.wallets.map((w) => [w.id, w])),
    [bakery.wallets]
  );
  const categoryMap = useMemo(
    () => new Map(bakery.categories.map((c) => [c.id, c])),
    [bakery.categories]
  );

  function handleOpenNewTransaction(defaultGroup: TransactionFormGroup = 'usaha_masuk') {
    setEditingTx(null);
    setTxDefaultGroup(defaultGroup);
    setTxModalOpen(true);
  }

  function handleEditTransaction(tx: Transaction) {
    setEditingTx(tx);
    setTxModalOpen(true);
  }

  async function handleSaveTransaction(
    payload: TransactionPayload,
    receiptFile: File | null,
    removeExistingReceipt: boolean
  ) {
    if (editingTx) {
      await bakery.updateTransaction(
        editingTx.id,
        payload,
        editingTx.receipt_path,
        receiptFile,
        removeExistingReceipt
      );
      showToast('Transaksi berhasil diperbarui.', 'success');
    } else {
      await bakery.createTransaction(payload, receiptFile);
      showToast('Transaksi baru berhasil dicatat.', 'success');
    }
  }

  async function handleConfirmDeleteTransaction() {
    if (!deletingTx) return;
    setDeletingBusy(true);
    try {
      await bakery.deleteTransaction(deletingTx);
      showToast('Transaksi berhasil dihapus.', 'success');
      setDeletingTx(null);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal menghapus transaksi.', 'error');
    } finally {
      setDeletingBusy(false);
    }
  }

  async function handleConfirmDeleteDebt() {
    if (!deletingDebt) return;
    setDeletingBusy(true);
    try {
      await bakery.deleteDebt(deletingDebt.id);
      showToast('Catatan utang/piutang berhasil dihapus.', 'success');
      setDeletingDebt(null);
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Gagal menghapus catatan utang/piutang.',
        'error'
      );
    } finally {
      setDeletingBusy(false);
    }
  }

  async function handleSignOut() {
    try {
      await signOut();
      showToast('Anda telah keluar dari sesi.', 'info');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal keluar.', 'error');
    }
  }

  if (authLoading) {
    return (
      <div className="min-h-screen bg-stone-50 flex items-center justify-center p-6">
        <div className="flex items-center gap-3 text-sm font-medium text-stone-600">
          <Loader2 className="h-5 w-5 animate-spin text-amber-700" aria-hidden="true" />
          Memuat sesi Bagiz Bakery...
        </div>
      </div>
    );
  }

  if (!user) {
    return (
      <>
        <ToastContainer toasts={toasts} onDismiss={dismissToast} />
        <AuthPage
          onSignIn={async (email, password) => {
            await signIn(email, password);
            showToast('Selamat datang kembali di pembukuan Bagiz Bakery.', 'success');
          }}
        />
      </>
    );
  }

  return (
    <>
      <ToastContainer toasts={toasts} onDismiss={dismissToast} />

      <AppShell
        activePage={activePage}
        onNavigate={setActivePage}
        onOpenNewTransaction={() => handleOpenNewTransaction('usaha_masuk')}
        onSignOut={handleSignOut}
        profile={bakery.profile}
        userEmail={user.email ?? ''}
      >
        {bakery.error && (
          <div
            role="alert"
            className="no-print mb-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 rounded-2xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-900"
          >
            <div className="flex items-start gap-2.5">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-700" aria-hidden="true" />
              <div>
                <p className="font-semibold">Gagal mengambil data dari Supabase</p>
                <p className="text-xs text-rose-800">{bakery.error}</p>
              </div>
            </div>
            <button
              type="button"
              onClick={bakery.refetch}
              className="inline-flex min-h-[36px] shrink-0 items-center gap-1.5 rounded-xl bg-rose-700 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-rose-800"
            >
              <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
              Coba Lagi
            </button>
          </div>
        )}

        {activePage === 'dashboard' && (
          <DashboardPage
            wallets={bakery.wallets}
            categories={bakery.categories}
            transactions={bakery.transactions}
            loading={bakery.loading}
            onOpenNewTransaction={() => handleOpenNewTransaction('usaha_masuk')}
            onSelectTransaction={setDetailTx}
            onNavigate={setActivePage}
          />
        )}

        {activePage === 'transactions' && (
          <TransactionsPage
            wallets={bakery.wallets}
            categories={bakery.categories}
            transactions={bakery.transactions}
            loading={bakery.loading}
            onOpenNewTransaction={handleOpenNewTransaction}
            onSelectTransaction={setDetailTx}
            onEditTransaction={handleEditTransaction}
            onDeleteTransaction={setDeletingTx}
          />
        )}

        {activePage === 'debts' && (
          <DebtsPage
            debts={bakery.debts}
            wallets={bakery.wallets}
            categories={bakery.categories}
            loading={bakery.loading}
            onCreateDebt={async (payload) => {
              await bakery.createDebt(payload);
              showToast('Catatan utang/piutang berhasil ditambahkan.', 'success');
            }}
            onRecordPayment={async (payload) => {
              await bakery.recordDebtPayment(payload);
              showToast(
                'Pembayaran berhasil dicatat ke Buku Kas dan status tagihan diperbarui.',
                'success'
              );
            }}
            onDeleteDebt={setDeletingDebt}
          />
        )}

        {activePage === 'reports' && (
          <ReportsPage
            profile={bakery.profile}
            categories={bakery.categories}
            transactions={bakery.transactions}
            loading={bakery.loading}
          />
        )}

        {activePage === 'settings' && (
          <SettingsPage
            profile={bakery.profile}
            wallets={bakery.wallets}
            categories={bakery.categories}
            transactions={bakery.transactions}
            loading={bakery.loading}
            onUpdateProfile={async (ownerName, businessName) => {
              await bakery.updateProfile(ownerName, businessName);
              showToast('Profil usaha berhasil disimpan.', 'success');
            }}
            onCreateWallet={async (payload) => {
              await bakery.createWallet(payload);
              showToast('Dompet baru berhasil ditambahkan.', 'success');
            }}
            onUpdateWallet={async (id, payload) => {
              await bakery.updateWallet(id, payload);
              showToast('Data dompet berhasil diperbarui.', 'success');
            }}
            onToggleWalletActive={async (id, isActive) => {
              await bakery.toggleWalletActive(id, isActive);
              showToast(
                isActive ? 'Dompet diaktifkan kembali.' : 'Dompet dinonaktifkan.',
                'info'
              );
            }}
            onCreateCategory={async (payload) => {
              await bakery.createCategory(payload);
              showToast('Kategori baru berhasil ditambahkan.', 'success');
            }}
            onUpdateCategory={async (id, payload) => {
              await bakery.updateCategory(id, payload);
              showToast('Kategori berhasil diperbarui.', 'success');
            }}
            onToggleCategoryActive={async (id, isActive) => {
              await bakery.toggleCategoryActive(id, isActive);
              showToast(
                isActive ? 'Kategori diaktifkan kembali.' : 'Kategori dinonaktifkan.',
                'info'
              );
            }}
            onInitializeStandardCategories={async () => {
              await bakery.initializeStandardCategories();
              showToast('Kategori standar bakery berhasil dibuat.', 'success');
            }}
          />
        )}
      </AppShell>

      <TransactionModal
        open={txModalOpen}
        wallets={bakery.wallets}
        categories={bakery.categories}
        editingTransaction={editingTx}
        defaultGroup={txDefaultGroup}
        onClose={() => {
          setTxModalOpen(false);
          setEditingTx(null);
        }}
        onSave={handleSaveTransaction}
        onGoToSettings={() => setActivePage('settings')}
      />

      <TransactionDetailModal
        transaction={detailTx}
        wallet={detailTx ? walletMap.get(detailTx.wallet_id) : undefined}
        category={detailTx ? categoryMap.get(detailTx.category_id) : undefined}
        onClose={() => setDetailTx(null)}
        onEdit={handleEditTransaction}
        onRequestDelete={setDeletingTx}
      />

      <ConfirmDialog
        open={Boolean(deletingTx)}
        title="Hapus Transaksi Ini?"
        description={
          deletingTx
            ? `Transaksi "${deletingTx.title}" akan dihapus permanen dan saldo dompet akan disesuaikan otomatis.`
            : ''
        }
        confirmLabel="Ya, Hapus Transaksi"
        loading={deletingBusy}
        onConfirm={handleConfirmDeleteTransaction}
        onClose={() => setDeletingTx(null)}
      />

      <ConfirmDialog
        open={Boolean(deletingDebt)}
        title="Hapus Catatan Utang / Piutang?"
        description={
          deletingDebt
            ? `Catatan atas nama "${deletingDebt.counterparty_name}" akan dihapus. Transaksi kas yang sudah tercatat sebelumnya tidak ikut terhapus.`
            : ''
        }
        confirmLabel="Ya, Hapus Catatan"
        loading={deletingBusy}
        onConfirm={handleConfirmDeleteDebt}
        onClose={() => setDeletingDebt(null)}
      />
    </>
  );
}
