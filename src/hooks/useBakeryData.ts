import { useCallback, useEffect, useState } from 'react';
import {
  deleteReceiptFile,
  supabase,
  uploadReceiptFile,
} from '../lib/supabase';
import type {
  Category,
  CategoryPayload,
  DebtPayload,
  DebtPaymentPayload,
  DebtReceivable,
  Profile,
  Transaction,
  TransactionPayload,
  Wallet,
  WalletPayload,
} from '../types/finance';
import { DEFAULT_BAKERY_CATEGORIES, validateTransactionScope } from '../utils/finance';

interface BakeryDataState {
  profile: Profile | null;
  wallets: Wallet[];
  categories: Category[];
  transactions: Transaction[];
  debts: DebtReceivable[];
}

const EMPTY_STATE: BakeryDataState = {
  profile: null,
  wallets: [],
  categories: [],
  transactions: [],
  debts: [],
};

export function useBakeryData(userId: string | undefined) {
  const [data, setData] = useState<BakeryDataState>(EMPTY_STATE);
  const [loading, setLoading] = useState<boolean>(Boolean(userId));
  const [error, setError] = useState<string | null>(null);

  const fetchAll = useCallback(
    async (silent = false) => {
      if (!supabase || !userId) {
        setData(EMPTY_STATE);
        setLoading(false);
        return;
      }

      if (!silent) {
        setLoading(true);
      }
      setError(null);

      try {
        const [profileRes, walletsRes, categoriesRes, txRes, debtsRes] = await Promise.all([
          supabase.from('profiles').select('*').eq('id', userId).maybeSingle(),
          supabase
            .from('wallets')
            .select('*')
            .eq('user_id', userId)
            .order('scope', { ascending: true })
            .order('created_at', { ascending: true }),
          supabase
            .from('categories')
            .select('*')
            .eq('user_id', userId)
            .order('type', { ascending: true })
            .order('name', { ascending: true }),
          supabase
            .from('transactions')
            .select('*')
            .eq('user_id', userId)
            .order('transaction_date', { ascending: false })
            .order('created_at', { ascending: false }),
          supabase
            .from('debts_receivables')
            .select('*')
            .eq('user_id', userId)
            .order('status', { ascending: true })
            .order('due_date', { ascending: true, nullsFirst: false })
            .order('created_at', { ascending: false }),
        ]);

        const firstError =
          profileRes.error ||
          walletsRes.error ||
          categoriesRes.error ||
          txRes.error ||
          debtsRes.error;

        if (firstError) {
          throw new Error(firstError.message);
        }

        setData({
          profile: (profileRes.data as Profile | null) ?? null,
          wallets: ((walletsRes.data as Wallet[]) ?? []).map((w) => ({
            ...w,
            opening_balance: Number(w.opening_balance),
          })),
          categories: (categoriesRes.data as Category[]) ?? [],
          transactions: ((txRes.data as Transaction[]) ?? []).map((t) => ({
            ...t,
            amount: Number(t.amount),
          })),
          debts: ((debtsRes.data as DebtReceivable[]) ?? []).map((d) => ({
            ...d,
            total_amount: Number(d.total_amount),
            paid_amount: Number(d.paid_amount),
          })),
        });
      } catch (err) {
        const message =
          err instanceof Error ? err.message : 'Gagal memuat data keuangan dari Supabase.';
        setError(message);
      } finally {
        setLoading(false);
      }
    },
    [userId]
  );

  useEffect(() => {
    fetchAll(false);
  }, [fetchAll]);

  useEffect(() => {
    if (!supabase || !userId) return;

    const channel = supabase
      .channel(`bakery-realtime-${userId}`)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'transactions', filter: `user_id=eq.${userId}` },
        () => fetchAll(true)
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'wallets', filter: `user_id=eq.${userId}` },
        () => fetchAll(true)
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'categories', filter: `user_id=eq.${userId}` },
        () => fetchAll(true)
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'debts_receivables', filter: `user_id=eq.${userId}` },
        () => fetchAll(true)
      )
      .subscribe();

    return () => {
      supabase?.removeChannel(channel);
    };
  }, [userId, fetchAll]);

  const updateProfile = useCallback(
    async (ownerName: string, businessName: string) => {
      if (!supabase || !userId) throw new Error('Sesi pengguna tidak valid.');
      const { error: upsertErr } = await supabase.from('profiles').upsert({
        id: userId,
        owner_name: ownerName.trim() || null,
        business_name: businessName.trim() || 'Bagiz Bakery - Pabrik Roti Bonnita',
      });
      if (upsertErr) throw new Error(upsertErr.message);
      await fetchAll(true);
    },
    [userId, fetchAll]
  );

  const createTransaction = useCallback(
    async (payload: TransactionPayload, receiptFile?: File | null) => {
      if (!supabase || !userId) throw new Error('Sesi pengguna tidak valid.');

      const wallet = data.wallets.find((w) => w.id === payload.wallet_id);
      const category = data.categories.find((c) => c.id === payload.category_id);
      const scopeErr = validateTransactionScope(payload.type, wallet, category);
      if (scopeErr) throw new Error(scopeErr);

      let uploadedPath = payload.receipt_path;
      if (receiptFile) {
        uploadedPath = await uploadReceiptFile(userId, receiptFile);
      }

      const { error: insertErr } = await supabase.from('transactions').insert({
        user_id: userId,
        wallet_id: payload.wallet_id,
        category_id: payload.category_id,
        type: payload.type,
        amount: payload.amount,
        transaction_date: payload.transaction_date,
        title: payload.title.trim(),
        contact_name: payload.contact_name?.trim() || null,
        payment_method: payload.payment_method,
        notes: payload.notes?.trim() || null,
        receipt_path: uploadedPath,
        source: 'manual',
      });

      if (insertErr) {
        if (receiptFile && uploadedPath) {
          await deleteReceiptFile(uploadedPath);
        }
        throw new Error(insertErr.message);
      }

      await fetchAll(true);
    },
    [userId, data.wallets, data.categories, fetchAll]
  );

  const updateTransaction = useCallback(
    async (
      txId: string,
      payload: TransactionPayload,
      existingReceiptPath: string | null,
      receiptFile?: File | null,
      removeExistingReceipt = false
    ) => {
      if (!supabase || !userId) throw new Error('Sesi pengguna tidak valid.');

      const wallet = data.wallets.find((w) => w.id === payload.wallet_id);
      const category = data.categories.find((c) => c.id === payload.category_id);
      const scopeErr = validateTransactionScope(payload.type, wallet, category);
      if (scopeErr) throw new Error(scopeErr);

      let nextReceiptPath = removeExistingReceipt ? null : existingReceiptPath;
      if (receiptFile) {
        nextReceiptPath = await uploadReceiptFile(userId, receiptFile);
      }

      const { error: updateErr } = await supabase
        .from('transactions')
        .update({
          wallet_id: payload.wallet_id,
          category_id: payload.category_id,
          type: payload.type,
          amount: payload.amount,
          transaction_date: payload.transaction_date,
          title: payload.title.trim(),
          contact_name: payload.contact_name?.trim() || null,
          payment_method: payload.payment_method,
          notes: payload.notes?.trim() || null,
          receipt_path: nextReceiptPath,
        })
        .eq('id', txId)
        .eq('user_id', userId);

      if (updateErr) {
        if (receiptFile && nextReceiptPath) {
          await deleteReceiptFile(nextReceiptPath);
        }
        throw new Error(updateErr.message);
      }

      if ((receiptFile || removeExistingReceipt) && existingReceiptPath && existingReceiptPath !== nextReceiptPath) {
        await deleteReceiptFile(existingReceiptPath);
      }

      await fetchAll(true);
    },
    [userId, data.wallets, data.categories, fetchAll]
  );

  const deleteTransaction = useCallback(
    async (tx: Transaction) => {
      if (!supabase || !userId) throw new Error('Sesi pengguna tidak valid.');
      const { error: deleteErr } = await supabase
        .from('transactions')
        .delete()
        .eq('id', tx.id)
        .eq('user_id', userId);
      if (deleteErr) throw new Error(deleteErr.message);
      if (tx.receipt_path) {
        await deleteReceiptFile(tx.receipt_path);
      }
      await fetchAll(true);
    },
    [userId, fetchAll]
  );

  const createWallet = useCallback(
    async (payload: WalletPayload) => {
      if (!supabase || !userId) throw new Error('Sesi pengguna tidak valid.');
      const { error: insertErr } = await supabase.from('wallets').insert({
        user_id: userId,
        name: payload.name.trim(),
        scope: payload.scope,
        opening_balance: payload.opening_balance,
        is_active: payload.is_active,
      });
      if (insertErr) throw new Error(insertErr.message);
      await fetchAll(true);
    },
    [userId, fetchAll]
  );

  const updateWallet = useCallback(
    async (walletId: string, payload: WalletPayload) => {
      if (!supabase || !userId) throw new Error('Sesi pengguna tidak valid.');
      const { error: updateErr } = await supabase
        .from('wallets')
        .update({
          name: payload.name.trim(),
          scope: payload.scope,
          opening_balance: payload.opening_balance,
          is_active: payload.is_active,
        })
        .eq('id', walletId)
        .eq('user_id', userId);
      if (updateErr) throw new Error(updateErr.message);
      await fetchAll(true);
    },
    [userId, fetchAll]
  );

  const toggleWalletActive = useCallback(
    async (walletId: string, isActive: boolean) => {
      if (!supabase || !userId) throw new Error('Sesi pengguna tidak valid.');
      const { error: updateErr } = await supabase
        .from('wallets')
        .update({ is_active: isActive })
        .eq('id', walletId)
        .eq('user_id', userId);
      if (updateErr) throw new Error(updateErr.message);
      await fetchAll(true);
    },
    [userId, fetchAll]
  );

  const createCategory = useCallback(
    async (payload: CategoryPayload) => {
      if (!supabase || !userId) throw new Error('Sesi pengguna tidak valid.');
      const { error: insertErr } = await supabase.from('categories').insert({
        user_id: userId,
        name: payload.name.trim(),
        type: payload.type,
        expense_group: payload.type === 'usaha_keluar' ? payload.expense_group ?? 'operasional' : null,
        is_active: payload.is_active,
      });
      if (insertErr) throw new Error(insertErr.message);
      await fetchAll(true);
    },
    [userId, fetchAll]
  );

  const updateCategory = useCallback(
    async (categoryId: string, payload: CategoryPayload) => {
      if (!supabase || !userId) throw new Error('Sesi pengguna tidak valid.');
      const { error: updateErr } = await supabase
        .from('categories')
        .update({
          name: payload.name.trim(),
          type: payload.type,
          expense_group: payload.type === 'usaha_keluar' ? payload.expense_group ?? 'operasional' : null,
          is_active: payload.is_active,
        })
        .eq('id', categoryId)
        .eq('user_id', userId);
      if (updateErr) throw new Error(updateErr.message);
      await fetchAll(true);
    },
    [userId, fetchAll]
  );

  const toggleCategoryActive = useCallback(
    async (categoryId: string, isActive: boolean) => {
      if (!supabase || !userId) throw new Error('Sesi pengguna tidak valid.');
      const { error: updateErr } = await supabase
        .from('categories')
        .update({ is_active: isActive })
        .eq('id', categoryId)
        .eq('user_id', userId);
      if (updateErr) throw new Error(updateErr.message);
      await fetchAll(true);
    },
    [userId, fetchAll]
  );

  const initializeStandardCategories = useCallback(async () => {
    if (!supabase || !userId) throw new Error('Sesi pengguna tidak valid.');
    if (data.categories.length > 0) {
      throw new Error('Kategori standar hanya dapat diinisialisasi saat daftar kategori masih kosong.');
    }

    const rows = DEFAULT_BAKERY_CATEGORIES.map((cat) => ({
      user_id: userId,
      name: cat.name,
      type: cat.type,
      expense_group: cat.expense_group,
      is_active: true,
    }));

    const { error: insertErr } = await supabase.from('categories').insert(rows);
    if (insertErr) throw new Error(insertErr.message);
    await fetchAll(true);
  }, [userId, data.categories.length, fetchAll]);

  const createDebt = useCallback(
    async (payload: DebtPayload) => {
      if (!supabase || !userId) throw new Error('Sesi pengguna tidak valid.');
      const { error: insertErr } = await supabase.from('debts_receivables').insert({
        user_id: userId,
        record_type: payload.record_type,
        counterparty_name: payload.counterparty_name.trim(),
        description: payload.description.trim(),
        total_amount: payload.total_amount,
        paid_amount: 0,
        due_date: payload.due_date || null,
        status: 'belum_lunas',
      });
      if (insertErr) throw new Error(insertErr.message);
      await fetchAll(true);
    },
    [userId, fetchAll]
  );

  const recordDebtPayment = useCallback(
    async (payload: DebtPaymentPayload) => {
      if (!supabase || !userId) throw new Error('Sesi pengguna tidak valid.');
      const { error: rpcErr } = await supabase.rpc('record_debt_payment', {
        p_debt_id: payload.debt_id,
        p_wallet_id: payload.wallet_id,
        p_category_id: payload.category_id,
        p_amount: payload.amount,
        p_payment_date: payload.payment_date,
        p_payment_method: payload.payment_method,
        p_notes: payload.notes?.trim() || null,
      });
      if (rpcErr) throw new Error(rpcErr.message);
      await fetchAll(true);
    },
    [userId, fetchAll]
  );

  const deleteDebt = useCallback(
    async (debtId: string) => {
      if (!supabase || !userId) throw new Error('Sesi pengguna tidak valid.');
      const { error: deleteErr } = await supabase
        .from('debts_receivables')
        .delete()
        .eq('id', debtId)
        .eq('user_id', userId);
      if (deleteErr) throw new Error(deleteErr.message);
      await fetchAll(true);
    },
    [userId, fetchAll]
  );

  return {
    ...data,
    loading,
    error,
    refetch: () => fetchAll(false),
    updateProfile,
    createTransaction,
    updateTransaction,
    deleteTransaction,
    createWallet,
    updateWallet,
    toggleWalletActive,
    createCategory,
    updateCategory,
    toggleCategoryActive,
    initializeStandardCategories,
    createDebt,
    recordDebtPayment,
    deleteDebt,
  };
}
