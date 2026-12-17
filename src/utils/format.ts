import type { PeriodPreset } from '../types/finance';

const JAKARTA_TIMEZONE = 'Asia/Jakarta';

const rupiahFormatter = new Intl.NumberFormat('id-ID', {
  minimumFractionDigits: 0,
  maximumFractionDigits: 0,
});

/**
 * Format angka menjadi Rupiah Indonesia tanpa desimal ,00.
 * Contoh: 150000 -> "Rp 150.000", -50000 -> "-Rp 50.000"
 */
export function formatRupiah(amount: number): string {
  if (!Number.isFinite(amount)) return 'Rp 0';
  const rounded = Math.round(amount);
  const absFormatted = rupiahFormatter.format(Math.abs(rounded));
  return rounded < 0 ? `-Rp ${absFormatted}` : `Rp ${absFormatted}`;
}

/**
 * Format input string angka dengan pemisah ribuan titik untuk form input nominal.
 */
export function formatRupiahInput(raw: string): string {
  const digits = raw.replace(/\D/g, '');
  if (!digits) return '';
  const num = Number(digits);
  if (!Number.isFinite(num)) return '';
  return rupiahFormatter.format(num);
}

/**
 * Mengubah string nominal terformat ("150.000") menjadi angka murni (150000).
 */
export function parseRupiahInput(formatted: string): number {
  const digits = formatted.replace(/\D/g, '');
  if (!digits) return 0;
  const parsed = Number(digits);
  return Number.isFinite(parsed) ? parsed : 0;
}

/**
 * Mendapatkan tanggal hari ini dalam zona waktu Asia/Jakarta (WIB) format YYYY-MM-DD.
 */
export function getJakartaToday(now: Date = new Date()): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: JAKARTA_TIMEZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(now);

  const year = parts.find((p) => p.type === 'year')?.value ?? '2026';
  const month = parts.find((p) => p.type === 'month')?.value ?? '01';
  const day = parts.find((p) => p.type === 'day')?.value ?? '01';
  return `${year}-${month}-${day}`;
}

/**
 * Mendapatkan bulan berjalan (YYYY-MM) di zona waktu Asia/Jakarta (WIB).
 */
export function getJakartaCurrentMonth(now: Date = new Date()): string {
  return getJakartaToday(now).slice(0, 7);
}

/**
 * Menggeser tanggal YYYY-MM-DD sebanyak deltaDays hari secara aman tanpa bergantung timezone lokal mesin.
 */
export function shiftIsoDate(dateStr: string, deltaDays: number): string {
  const [y, m, d] = dateStr.split('-').map(Number);
  const utcDate = new Date(Date.UTC(y, m - 1, d + deltaDays));
  const year = utcDate.getUTCFullYear();
  const month = String(utcDate.getUTCMonth() + 1).padStart(2, '0');
  const day = String(utcDate.getUTCDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/**
 * Mendapatkan rentang tanggal [startDate, endDate] berdasarkan preset filter periode WIB.
 */
export function getPeriodDateRange(
  preset: PeriodPreset,
  customStart?: string,
  customEnd?: string,
  now: Date = new Date()
): { startDate: string; endDate: string; label: string } {
  const today = getJakartaToday(now);

  if (preset === 'today') {
    return { startDate: today, endDate: today, label: `Hari Ini (${formatDateID(today)})` };
  }

  if (preset === '7days') {
    const start = shiftIsoDate(today, -6);
    return {
      startDate: start,
      endDate: today,
      label: `${formatDateID(start)} – ${formatDateID(today)}`,
    };
  }

  if (preset === 'month') {
    const start = `${today.slice(0, 7)}-01`;
    return {
      startDate: start,
      endDate: today,
      label: formatMonthYearID(today.slice(0, 7)),
    };
  }

  const start = customStart && /^\d{4}-\d{2}-\d{2}$/.test(customStart) ? customStart : `${today.slice(0, 7)}-01`;
  const end = customEnd && /^\d{4}-\d{2}-\d{2}$/.test(customEnd) ? customEnd : today;
  const orderedStart = start <= end ? start : end;
  const orderedEnd = start <= end ? end : start;

  return {
    startDate: orderedStart,
    endDate: orderedEnd,
    label: `${formatDateID(orderedStart)} – ${formatDateID(orderedEnd)}`,
  };
}

/**
 * Mendapatkan tanggal awal dan akhir untuk bulan YYYY-MM.
 */
export function getMonthDateRange(monthStr: string): { startDate: string; endDate: string } {
  const [y, m] = monthStr.split('-').map(Number);
  const lastDay = new Date(Date.UTC(y, m, 0)).getUTCDate();
  return {
    startDate: `${monthStr}-01`,
    endDate: `${monthStr}-${String(lastDay).padStart(2, '0')}`,
  };
}

/**
 * Format tanggal YYYY-MM-DD ke format Indonesia singkat (mis. 17 Des 2026).
 */
export function formatDateID(dateStr: string): string {
  if (!dateStr || !/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) return dateStr || '-';
  const [y, m, d] = dateStr.split('-').map(Number);
  const date = new Date(Date.UTC(y, m - 1, d, 12, 0, 0));
  return new Intl.DateTimeFormat('id-ID', {
    timeZone: JAKARTA_TIMEZONE,
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(date);
}

/**
 * Format bulan YYYY-MM ke Bahasa Indonesia (mis. Desember 2026).
 */
export function formatMonthYearID(monthStr: string): string {
  if (!monthStr || !/^\d{4}-\d{2}$/.test(monthStr)) return monthStr || '-';
  const [y, m] = monthStr.split('-').map(Number);
  const date = new Date(Date.UTC(y, m - 1, 15, 12, 0, 0));
  return new Intl.DateTimeFormat('id-ID', {
    timeZone: JAKARTA_TIMEZONE,
    month: 'long',
    year: 'numeric',
  }).format(date);
}

/**
 * Format timestamp ISO menjadi tanggal + jam WIB.
 */
export function formatDateTimeWIB(isoStr: string): string {
  if (!isoStr) return '-';
  const date = new Date(isoStr);
  if (Number.isNaN(date.getTime())) return '-';
  const formatted = new Intl.DateTimeFormat('id-ID', {
    timeZone: JAKARTA_TIMEZONE,
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date);
  return `${formatted} WIB`;
}

/**
 * Mengecek apakah utang/piutang sudah melewati jatuh tempo WIB.
 */
export function isOverdue(dueDate: string | null, status: string, todayWib: string = getJakartaToday()): boolean {
  if (!dueDate || status === 'lunas') return false;
  return dueDate < todayWib;
}
