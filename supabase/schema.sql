-- ============================================================================
-- BAGIZ BAKERY (PABRIK ROTI BONNITA) - SUPABASE DATABASE SCHEMA
-- Jalankan seluruh skrip ini di Supabase SQL Editor.
-- ============================================================================

-- Ekstensi UUID
CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- ----------------------------------------------------------------------------
-- 1. FUNGSI TRIGGER UPDATED_AT
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

-- ----------------------------------------------------------------------------
-- 2. TABEL PROFILES
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  business_name TEXT NOT NULL DEFAULT 'Bagiz Bakery - Pabrik Roti Bonnita',
  owner_name TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

DROP TRIGGER IF EXISTS trg_profiles_updated_at ON public.profiles;
CREATE TRIGGER trg_profiles_updated_at
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

-- Trigger otomatis membuat profil saat user baru mendaftar di auth.users
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.profiles (id, owner_name, business_name)
  VALUES (
    NEW.id,
    NULLIF(TRIM(COALESCE(NEW.raw_user_meta_data->>'owner_name', '')), ''),
    COALESCE(
      NULLIF(TRIM(NEW.raw_user_meta_data->>'business_name'), ''),
      'Bagiz Bakery - Pabrik Roti Bonnita'
    )
  )
  ON CONFLICT (id) DO NOTHING;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_new_user();

-- ----------------------------------------------------------------------------
-- 3. TABEL WALLETS (DOMPET KAS USAHA VS PRIBADI)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.wallets (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  name TEXT NOT NULL CHECK (char_length(trim(name)) > 0),
  scope TEXT NOT NULL CHECK (scope IN ('usaha', 'pribadi')),
  opening_balance NUMERIC(15,2) NOT NULL DEFAULT 0 CHECK (opening_balance >= 0),
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_wallets_user_scope ON public.wallets(user_id, scope);

DROP TRIGGER IF EXISTS trg_wallets_updated_at ON public.wallets;
CREATE TRIGGER trg_wallets_updated_at
  BEFORE UPDATE ON public.wallets
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

-- ----------------------------------------------------------------------------
-- 4. TABEL CATEGORIES
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.categories (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  name TEXT NOT NULL CHECK (char_length(trim(name)) > 0),
  type TEXT NOT NULL CHECK (type IN (
    'usaha_masuk',
    'usaha_keluar',
    'prive',
    'modal_masuk',
    'pribadi_masuk',
    'pribadi_keluar'
  )),
  expense_group TEXT CHECK (expense_group IN ('bahan_baku', 'operasional', 'lainnya')),
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT chk_categories_expense_group CHECK (
    (type = 'usaha_keluar' AND expense_group IS NOT NULL)
    OR (type <> 'usaha_keluar' AND expense_group IS NULL)
  )
);

CREATE INDEX IF NOT EXISTS idx_categories_user_type ON public.categories(user_id, type);

-- ----------------------------------------------------------------------------
-- 5. TABEL TRANSACTIONS
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.transactions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  wallet_id UUID NOT NULL REFERENCES public.wallets(id) ON DELETE RESTRICT,
  category_id UUID NOT NULL REFERENCES public.categories(id) ON DELETE RESTRICT,
  type TEXT NOT NULL CHECK (type IN (
    'usaha_masuk',
    'usaha_keluar',
    'prive',
    'modal_masuk',
    'pribadi_masuk',
    'pribadi_keluar'
  )),
  amount NUMERIC(15,2) NOT NULL CHECK (amount > 0),
  transaction_date DATE NOT NULL,
  title TEXT NOT NULL CHECK (char_length(trim(title)) > 0),
  contact_name TEXT,
  payment_method TEXT NOT NULL CHECK (payment_method IN ('tunai', 'transfer', 'qris', 'lainnya')),
  notes TEXT,
  receipt_path TEXT,
  source TEXT NOT NULL DEFAULT 'manual' CHECK (source IN ('manual', 'web_order')),
  external_order_id TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_transactions_user_date ON public.transactions(user_id, transaction_date DESC, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_transactions_user_type ON public.transactions(user_id, type);
CREATE INDEX IF NOT EXISTS idx_transactions_wallet ON public.transactions(user_id, wallet_id);
CREATE INDEX IF NOT EXISTS idx_transactions_category ON public.transactions(user_id, category_id);

DROP TRIGGER IF EXISTS trg_transactions_updated_at ON public.transactions;
CREATE TRIGGER trg_transactions_updated_at
  BEFORE UPDATE ON public.transactions
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

-- Trigger validasi isolasi dompet usaha vs pribadi & kesesuaian kategori
CREATE OR REPLACE FUNCTION public.validate_transaction_integrity()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
DECLARE
  v_wallet_scope TEXT;
  v_wallet_user UUID;
  v_cat_type TEXT;
  v_cat_user UUID;
BEGIN
  SELECT scope, user_id INTO v_wallet_scope, v_wallet_user
  FROM public.wallets
  WHERE id = NEW.wallet_id;

  IF NOT FOUND OR v_wallet_user <> NEW.user_id THEN
    RAISE EXCEPTION 'Dompet tidak ditemukan atau bukan milik pengguna.';
  END IF;

  SELECT type, user_id INTO v_cat_type, v_cat_user
  FROM public.categories
  WHERE id = NEW.category_id;

  IF NOT FOUND OR v_cat_user <> NEW.user_id THEN
    RAISE EXCEPTION 'Kategori tidak ditemukan atau bukan milik pengguna.';
  END IF;

  IF v_cat_type <> NEW.type THEN
    RAISE EXCEPTION 'Tipe kategori (%) tidak sesuai dengan tipe transaksi (%).', v_cat_type, NEW.type;
  END IF;

  IF NEW.type IN ('pribadi_masuk', 'pribadi_keluar') AND v_wallet_scope <> 'pribadi' THEN
    RAISE EXCEPTION 'Transaksi pribadi wajib menggunakan dompet dengan scope pribadi.';
  END IF;

  IF NEW.type IN ('usaha_masuk', 'usaha_keluar', 'prive', 'modal_masuk') AND v_wallet_scope <> 'usaha' THEN
    RAISE EXCEPTION 'Transaksi usaha, prive, atau modal wajib menggunakan dompet dengan scope usaha.';
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_validate_transaction_integrity ON public.transactions;
CREATE TRIGGER trg_validate_transaction_integrity
  BEFORE INSERT OR UPDATE ON public.transactions
  FOR EACH ROW
  EXECUTE FUNCTION public.validate_transaction_integrity();

-- ----------------------------------------------------------------------------
-- 6. TABEL DEBTS_RECEIVABLES (BUKU UTANG & PIUTANG)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.debts_receivables (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  record_type TEXT NOT NULL CHECK (record_type IN ('piutang', 'utang')),
  counterparty_name TEXT NOT NULL CHECK (char_length(trim(counterparty_name)) > 0),
  description TEXT NOT NULL CHECK (char_length(trim(description)) > 0),
  total_amount NUMERIC(15,2) NOT NULL CHECK (total_amount > 0),
  paid_amount NUMERIC(15,2) NOT NULL DEFAULT 0 CHECK (paid_amount >= 0 AND paid_amount <= total_amount),
  due_date DATE,
  status TEXT NOT NULL CHECK (status IN ('belum_lunas', 'sebagian', 'lunas')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_debts_user_status ON public.debts_receivables(user_id, record_type, status, due_date);

DROP TRIGGER IF EXISTS trg_debts_updated_at ON public.debts_receivables;
CREATE TRIGGER trg_debts_updated_at
  BEFORE UPDATE ON public.debts_receivables
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

-- ----------------------------------------------------------------------------
-- 7. FUNGSI RPC ATOMIK PEMBAYARAN CICILAN / PELUNASAN UTANG & PIUTANG
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.record_debt_payment(
  p_debt_id UUID,
  p_wallet_id UUID,
  p_category_id UUID,
  p_amount NUMERIC,
  p_payment_date DATE,
  p_payment_method TEXT,
  p_notes TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY INVOKER
AS $$
DECLARE
  v_user_id UUID := auth.uid();
  v_debt public.debts_receivables%ROWTYPE;
  v_tx_type TEXT;
  v_tx_title TEXT;
  v_new_paid NUMERIC(15,2);
  v_new_status TEXT;
  v_tx_id UUID;
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Pengguna belum terautentikasi.';
  END IF;

  IF p_amount IS NULL OR p_amount <= 0 THEN
    RAISE EXCEPTION 'Nominal pembayaran harus lebih dari Rp 0.';
  END IF;

  SELECT * INTO v_debt
  FROM public.debts_receivables
  WHERE id = p_debt_id AND user_id = v_user_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Catatan utang/piutang tidak ditemukan.';
  END IF;

  IF v_debt.status = 'lunas' THEN
    RAISE EXCEPTION 'Catatan ini sudah berstatus lunas.';
  END IF;

  v_new_paid := v_debt.paid_amount + p_amount;
  IF v_new_paid > v_debt.total_amount THEN
    RAISE EXCEPTION 'Pembayaran melebihi sisa tagihan.';
  END IF;

  IF v_new_paid >= v_debt.total_amount THEN
    v_new_status := 'lunas';
  ELSE
    v_new_status := 'sebagian';
  END IF;

  IF v_debt.record_type = 'piutang' THEN
    v_tx_type := 'usaha_masuk';
    v_tx_title := 'Pelunasan Piutang: ' || v_debt.counterparty_name;
  ELSE
    v_tx_type := 'usaha_keluar';
    v_tx_title := 'Pembayaran Utang: ' || v_debt.counterparty_name;
  END IF;

  INSERT INTO public.transactions (
    user_id,
    wallet_id,
    category_id,
    type,
    amount,
    transaction_date,
    title,
    contact_name,
    payment_method,
    notes,
    source
  ) VALUES (
    v_user_id,
    p_wallet_id,
    p_category_id,
    v_tx_type,
    p_amount,
    p_payment_date,
    v_tx_title,
    v_debt.counterparty_name,
    p_payment_method,
    COALESCE(NULLIF(TRIM(p_notes), ''), v_debt.description),
    'manual'
  )
  RETURNING id INTO v_tx_id;

  UPDATE public.debts_receivables
  SET paid_amount = v_new_paid,
      status = v_new_status
  WHERE id = v_debt.id;

  RETURN jsonb_build_object(
    'transaction_id', v_tx_id,
    'debt_id', v_debt.id,
    'paid_amount', v_new_paid,
    'status', v_new_status
  );
END;
$$;

-- ----------------------------------------------------------------------------
-- 8. VIEW RINGKASAN SALDO DOMPET REAL-TIME (SECURITY INVOKER)
-- ----------------------------------------------------------------------------
CREATE OR REPLACE VIEW public.wallet_balances
WITH (security_invoker = true) AS
SELECT
  w.id,
  w.user_id,
  w.name,
  w.scope,
  w.opening_balance,
  w.is_active,
  w.opening_balance + COALESCE(
    SUM(
      CASE
        WHEN t.type IN ('usaha_masuk', 'modal_masuk', 'pribadi_masuk') THEN t.amount
        WHEN t.type IN ('usaha_keluar', 'prive', 'pribadi_keluar') THEN -t.amount
        ELSE 0
      END
    ),
    0
  ) AS current_balance
FROM public.wallets w
LEFT JOIN public.transactions t ON t.wallet_id = w.id AND t.user_id = w.user_id
GROUP BY w.id, w.user_id, w.name, w.scope, w.opening_balance, w.is_active;

-- ----------------------------------------------------------------------------
-- 9. ROW LEVEL SECURITY (RLS) KETAT BERBASIS auth.uid()
-- ----------------------------------------------------------------------------
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.wallets ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.transactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.debts_receivables ENABLE ROW LEVEL SECURITY;

-- Profiles policies
DROP POLICY IF EXISTS "profiles_select_own" ON public.profiles;
CREATE POLICY "profiles_select_own" ON public.profiles
  FOR SELECT USING (auth.uid() = id);

DROP POLICY IF EXISTS "profiles_insert_own" ON public.profiles;
CREATE POLICY "profiles_insert_own" ON public.profiles
  FOR INSERT WITH CHECK (auth.uid() = id);

DROP POLICY IF EXISTS "profiles_update_own" ON public.profiles;
CREATE POLICY "profiles_update_own" ON public.profiles
  FOR UPDATE USING (auth.uid() = id) WITH CHECK (auth.uid() = id);

-- Wallets policies
DROP POLICY IF EXISTS "wallets_select_own" ON public.wallets;
CREATE POLICY "wallets_select_own" ON public.wallets
  FOR SELECT USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "wallets_insert_own" ON public.wallets;
CREATE POLICY "wallets_insert_own" ON public.wallets
  FOR INSERT WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "wallets_update_own" ON public.wallets;
CREATE POLICY "wallets_update_own" ON public.wallets
  FOR UPDATE USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "wallets_delete_own" ON public.wallets;
CREATE POLICY "wallets_delete_own" ON public.wallets
  FOR DELETE USING (auth.uid() = user_id);

-- Categories policies
DROP POLICY IF EXISTS "categories_select_own" ON public.categories;
CREATE POLICY "categories_select_own" ON public.categories
  FOR SELECT USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "categories_insert_own" ON public.categories;
CREATE POLICY "categories_insert_own" ON public.categories
  FOR INSERT WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "categories_update_own" ON public.categories;
CREATE POLICY "categories_update_own" ON public.categories
  FOR UPDATE USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "categories_delete_own" ON public.categories;
CREATE POLICY "categories_delete_own" ON public.categories
  FOR DELETE USING (auth.uid() = user_id);

-- Transactions policies
DROP POLICY IF EXISTS "transactions_select_own" ON public.transactions;
CREATE POLICY "transactions_select_own" ON public.transactions
  FOR SELECT USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "transactions_insert_own" ON public.transactions;
CREATE POLICY "transactions_insert_own" ON public.transactions
  FOR INSERT WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "transactions_update_own" ON public.transactions;
CREATE POLICY "transactions_update_own" ON public.transactions
  FOR UPDATE USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "transactions_delete_own" ON public.transactions;
CREATE POLICY "transactions_delete_own" ON public.transactions
  FOR DELETE USING (auth.uid() = user_id);

-- Debts & receivables policies
DROP POLICY IF EXISTS "debts_select_own" ON public.debts_receivables;
CREATE POLICY "debts_select_own" ON public.debts_receivables
  FOR SELECT USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "debts_insert_own" ON public.debts_receivables;
CREATE POLICY "debts_insert_own" ON public.debts_receivables
  FOR INSERT WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "debts_update_own" ON public.debts_receivables;
CREATE POLICY "debts_update_own" ON public.debts_receivables
  FOR UPDATE USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "debts_delete_own" ON public.debts_receivables;
CREATE POLICY "debts_delete_own" ON public.debts_receivables
  FOR DELETE USING (auth.uid() = user_id);

-- ----------------------------------------------------------------------------
-- 10. STORAGE BUCKET PRIVAT UNTUK FOTO NOTA / STRUK ('receipts')
-- ----------------------------------------------------------------------------
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'receipts',
  'receipts',
  false,
  3145728, -- Maksimal 3 MB
  ARRAY['image/jpeg', 'image/png', 'image/webp']
)
ON CONFLICT (id) DO UPDATE
SET public = false,
    file_size_limit = 3145728,
    allowed_mime_types = ARRAY['image/jpeg', 'image/png', 'image/webp'];

DROP POLICY IF EXISTS "receipts_select_own" ON storage.objects;
CREATE POLICY "receipts_select_own" ON storage.objects
  FOR SELECT
  TO authenticated
  USING (
    bucket_id = 'receipts'
    AND (storage.foldername(name))[1] = auth.uid()::text
  );

DROP POLICY IF EXISTS "receipts_insert_own" ON storage.objects;
CREATE POLICY "receipts_insert_own" ON storage.objects
  FOR INSERT
  TO authenticated
  WITH CHECK (
    bucket_id = 'receipts'
    AND (storage.foldername(name))[1] = auth.uid()::text
  );

DROP POLICY IF EXISTS "receipts_update_own" ON storage.objects;
CREATE POLICY "receipts_update_own" ON storage.objects
  FOR UPDATE
  TO authenticated
  USING (
    bucket_id = 'receipts'
    AND (storage.foldername(name))[1] = auth.uid()::text
  )
  WITH CHECK (
    bucket_id = 'receipts'
    AND (storage.foldername(name))[1] = auth.uid()::text
  );

DROP POLICY IF EXISTS "receipts_delete_own" ON storage.objects;
CREATE POLICY "receipts_delete_own" ON storage.objects
  FOR DELETE
  TO authenticated
  USING (
    bucket_id = 'receipts'
    AND (storage.foldername(name))[1] = auth.uid()::text
  );
