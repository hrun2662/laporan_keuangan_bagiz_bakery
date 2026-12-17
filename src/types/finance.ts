export type WalletScope = 'usaha' | 'pribadi';

export type TransactionType =
  | 'usaha_masuk'
  | 'usaha_keluar'
  | 'prive'
  | 'modal_masuk'
  | 'pribadi_masuk'
  | 'pribadi_keluar';

export type ExpenseGroup = 'bahan_baku' | 'operasional' | 'lainnya';

export type PaymentMethod = 'tunai' | 'transfer' | 'qris' | 'lainnya';

export type TransactionSource = 'manual' | 'web_order';

export type DebtRecordType = 'piutang' | 'utang';

export type DebtStatus = 'belum_lunas' | 'sebagian' | 'lunas';

export interface Profile {
  id: string;
  business_name: string;
  owner_name: string | null;
  created_at: string;
  updated_at: string;
}

export interface Wallet {
  id: string;
  user_id: string;
  name: string;
  scope: WalletScope;
  opening_balance: number;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface WalletWithBalance extends Wallet {
  current_balance: number;
}

export interface Category {
  id: string;
  user_id: string;
  name: string;
  type: TransactionType;
  expense_group: ExpenseGroup | null;
  is_active: boolean;
  created_at: string;
}

export interface Transaction {
  id: string;
  user_id: string;
  wallet_id: string;
  category_id: string;
  type: TransactionType;
  amount: number;
  transaction_date: string; // YYYY-MM-DD
  title: string;
  contact_name: string | null;
  payment_method: PaymentMethod;
  notes: string | null;
  receipt_path: string | null;
  source: TransactionSource;
  external_order_id: string | null;
  created_at: string;
  updated_at: string;
}

export interface DebtReceivable {
  id: string;
  user_id: string;
  record_type: DebtRecordType;
  counterparty_name: string;
  description: string;
  total_amount: number;
  paid_amount: number;
  due_date: string | null;
  status: DebtStatus;
  created_at: string;
  updated_at: string;
}

export type PeriodPreset = 'today' | '7days' | 'month' | 'custom';

export type BookTab = 'usaha' | 'prive_modal' | 'pribadi';

export type AppPage = 'dashboard' | 'transactions' | 'debts' | 'reports' | 'settings';

export type TransactionFormGroup =
  | 'usaha_masuk'
  | 'usaha_keluar'
  | 'prive'
  | 'modal_masuk'
  | 'pribadi';

export interface TransactionPayload {
  wallet_id: string;
  category_id: string;
  type: TransactionType;
  amount: number;
  transaction_date: string;
  title: string;
  contact_name: string | null;
  payment_method: PaymentMethod;
  notes: string | null;
  receipt_path: string | null;
}

export interface WalletPayload {
  name: string;
  scope: WalletScope;
  opening_balance: number;
  is_active: boolean;
}

export interface CategoryPayload {
  name: string;
  type: TransactionType;
  expense_group: ExpenseGroup | null;
  is_active: boolean;
}

export interface DebtPayload {
  record_type: DebtRecordType;
  counterparty_name: string;
  description: string;
  total_amount: number;
  due_date: string | null;
}

export interface DebtPaymentPayload {
  debt_id: string;
  wallet_id: string;
  category_id: string;
  amount: number;
  payment_date: string;
  payment_method: PaymentMethod;
  notes: string | null;
}
