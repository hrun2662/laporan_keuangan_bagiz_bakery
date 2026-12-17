import { type ReactNode } from 'react';
import {
  BookOpen,
  Croissant,
  FileSpreadsheet,
  HandCoins,
  LayoutDashboard,
  LogOut,
  Plus,
  Settings,
} from 'lucide-react';
import type { AppPage, Profile } from '../types/finance';

interface AppShellProps {
  activePage: AppPage;
  onNavigate: (page: AppPage) => void;
  onOpenNewTransaction: () => void;
  onSignOut: () => void;
  profile: Profile | null;
  userEmail: string;
  children: ReactNode;
}

const NAV_ITEMS: { id: AppPage; label: string; shortLabel: string; icon: typeof LayoutDashboard }[] = [
  { id: 'dashboard', label: 'Ringkasan Usaha', shortLabel: 'Ringkasan', icon: LayoutDashboard },
  { id: 'transactions', label: 'Buku Kas & Transaksi', shortLabel: 'Buku Kas', icon: BookOpen },
  { id: 'debts', label: 'Utang & Piutang', shortLabel: 'Utang/Piutang', icon: HandCoins },
  { id: 'reports', label: 'Laporan Laba-Rugi', shortLabel: 'Laporan', icon: FileSpreadsheet },
  { id: 'settings', label: 'Dompet & Kategori', shortLabel: 'Pengaturan', icon: Settings },
];

export function AppShell({
  activePage,
  onNavigate,
  onOpenNewTransaction,
  onSignOut,
  profile,
  userEmail,
  children,
}: AppShellProps) {
  const currentTitle = NAV_ITEMS.find((n) => n.id === activePage)?.label ?? 'Ringkasan Usaha';
  const businessName = profile?.business_name || 'Bagiz Bakery — Pabrik Roti Bonnita';
  const ownerDisplay = profile?.owner_name || userEmail;

  return (
    <div className="min-h-screen bg-stone-50 text-stone-900 flex flex-col lg:flex-row">
      {/* Sidebar Desktop */}
      <aside className="no-print hidden lg:flex lg:w-64 lg:flex-col lg:fixed lg:inset-y-0 border-r border-stone-200 bg-white">
        <div className="flex items-center gap-3 border-b border-stone-100 px-5 py-5">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-700 text-white">
            <Croissant className="h-5 w-5" aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <p className="truncate text-sm font-bold text-stone-900">Bagiz Bakery</p>
            <p className="truncate text-xs text-stone-500">Pabrik Roti Bonnita</p>
          </div>
        </div>

        <div className="px-4 pt-4 pb-2">
          <button
            type="button"
            onClick={onOpenNewTransaction}
            className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-amber-700 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-amber-800 whitespace-nowrap"
          >
            <Plus className="h-4 w-4 shrink-0" aria-hidden="true" />
            Catat Transaksi
          </button>
        </div>

        <nav className="flex-1 space-y-1 px-3 py-3" aria-label="Navigasi utama">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activePage === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onNavigate(item.id)}
                aria-current={active ? 'page' : undefined}
                className={`flex min-h-[44px] w-full items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-amber-50 text-amber-900 font-semibold'
                    : 'text-stone-600 hover:bg-stone-100 hover:text-stone-900'
                }`}
              >
                <Icon
                  className={`h-4 w-4 shrink-0 ${active ? 'text-amber-700' : 'text-stone-500'}`}
                  aria-hidden="true"
                />
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="border-t border-stone-200 p-4">
          <div className="min-w-0">
            <p className="truncate text-xs font-semibold text-stone-900">{ownerDisplay}</p>
            <p className="truncate text-xs text-stone-500">{businessName}</p>
          </div>
          <button
            type="button"
            onClick={onSignOut}
            className="mt-3 flex min-h-[40px] w-full items-center justify-center gap-2 rounded-xl border border-stone-200 bg-white px-3 py-2 text-xs font-semibold text-stone-700 transition-colors hover:bg-stone-50"
          >
            <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
            Keluar
          </button>
        </div>
      </aside>

      {/* Konten Utama */}
      <div className="flex-1 lg:pl-64 flex flex-col min-w-0">
        {/* Top Bar Compact (Mobile <= 52px, Desktop 64px) */}
        <header className="no-print sticky top-0 z-30 flex h-13 lg:h-16 items-center justify-between gap-4 border-b border-stone-200 bg-white/95 px-4 sm:px-6 lg:px-8 backdrop-blur-md">
          <div className="flex items-center gap-3 min-w-0">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-amber-700 text-white lg:hidden">
              <Croissant className="h-4 w-4" aria-hidden="true" />
            </div>
            <h1 className="truncate text-base lg:text-lg font-bold text-stone-900">
              {currentTitle}
            </h1>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={onOpenNewTransaction}
              className="hidden sm:inline-flex min-h-[40px] items-center gap-2 rounded-xl bg-amber-700 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-amber-800 whitespace-nowrap"
            >
              <Plus className="h-4 w-4 shrink-0" aria-hidden="true" />
              Catat Transaksi
            </button>
            <button
              type="button"
              onClick={onSignOut}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-stone-200 bg-white px-3 py-2 text-xs font-semibold text-stone-700 hover:bg-stone-50 lg:hidden whitespace-nowrap"
              aria-label="Keluar dari akun"
            >
              <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
              Keluar
            </button>
          </div>
        </header>

        <main className="flex-1 px-4 py-5 pb-24 sm:px-6 lg:px-8 lg:py-7 lg:pb-10">
          <div className="mx-auto max-w-6xl">{children}</div>
        </main>
      </div>

      {/* Floating Action Button Mobile */}
      <button
        type="button"
        onClick={onOpenNewTransaction}
        className="no-print fixed right-4 bottom-18 z-40 flex h-13 w-13 items-center justify-center rounded-2xl bg-amber-700 text-white shadow-lg shadow-amber-900/20 transition-transform active:scale-95 sm:hidden"
        aria-label="Catat Transaksi Baru"
      >
        <Plus className="h-6 w-6" aria-hidden="true" />
      </button>

      {/* Bottom Navigation Bar Mobile (<= 56px agar total sticky <= 15% tinggi layar) */}
      <nav
        className="no-print fixed inset-x-0 bottom-0 z-40 grid h-14 grid-cols-5 border-t border-stone-200 bg-white/95 backdrop-blur-md lg:hidden"
        aria-label="Navigasi seluler"
      >
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = activePage === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onNavigate(item.id)}
              aria-current={active ? 'page' : undefined}
              className={`flex flex-col items-center justify-center gap-0.5 px-1 text-[10px] font-medium transition-colors ${
                active ? 'text-amber-700 font-semibold' : 'text-stone-500 hover:text-stone-800'
              }`}
            >
              <Icon className="h-4.5 w-4.5 shrink-0" aria-hidden="true" />
              <span className="truncate max-w-full">{item.shortLabel}</span>
            </button>
          );
        })}
      </nav>
    </div>
  );
}
