export function formatDateKey(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function parseDateKey(dateKey: string): Date {
  const [y, m, d] = dateKey.split('-').map(Number);
  return new Date(y, m - 1, d, 12, 0, 0, 0);
}

export function addDays(dateKey: string, days: number): string {
  const date = parseDateKey(dateKey);
  date.setDate(date.getDate() + days);
  return formatDateKey(date);
}

export function getMondayOfWeek(date: Date): string {
  const day = date.getDay(); // 0 = Chủ nhật, 1 = Thứ 2, ..., 6 = Thứ 7
  const diffToMonday = day === 0 ? -6 : 1 - day;
  const monday = new Date(date.getFullYear(), date.getMonth(), date.getDate() + diffToMonday, 12, 0, 0, 0);
  return formatDateKey(monday);
}

export function getNextMonday(date: Date): string {
  const day = date.getDay();
  if (day === 0) {
    // Chủ nhật: Thứ 2 kế tiếp chính là ngày mai
    return addDays(formatDateKey(date), 1);
  }
  const currentMonday = getMondayOfWeek(date);
  return addDays(currentMonday, 7);
}

export function getWeekEndSunday(mondayKey: string): string {
  return addDays(mondayKey, 6);
}

export function isSunday(date: Date): boolean {
  return date.getDay() === 0;
}

export function formatShortDateVi(dateKey: string): string {
  const [, m, d] = dateKey.split('-');
  return `${d}/${m}`;
}

export function formatWeekRangeVi(mondayKey: string): string {
  const sundayKey = getWeekEndSunday(mondayKey);
  const [y1, m1, d1] = mondayKey.split('-');
  const [y2, m2, d2] = sundayKey.split('-');
  if (y1 === y2) {
    return `${d1}/${m1} – ${d2}/${m2}/${y2}`;
  }
  return `${d1}/${m1}/${y1} – ${d2}/${m2}/${y2}`;
}

export function formatDateVi(timestamp: number): string {
  const d = new Date(timestamp);
  const day = String(d.getDate()).padStart(2, '0');
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const year = d.getFullYear();
  return `${day}/${month}/${year}`;
}

export function formatTimeVi(timestamp: number): string {
  const d = new Date(timestamp);
  const hours = String(d.getHours()).padStart(2, '0');
  const minutes = String(d.getMinutes()).padStart(2, '0');
  return `${hours}:${minutes}`;
}

export function formatDateTimeVi(timestamp: number): string {
  const d = new Date(timestamp);
  const day = String(d.getDate()).padStart(2, '0');
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const hours = String(d.getHours()).padStart(2, '0');
  const minutes = String(d.getMinutes()).padStart(2, '0');
  return `${day}/${month} · ${hours}:${minutes}`;
}

export function getWeekdayNameVi(date: Date): string {
  const names = [
    'Chủ nhật',
    'Thứ 2',
    'Thứ 3',
    'Thứ 4',
    'Thứ 5',
    'Thứ 6',
    'Thứ 7',
  ];
  return names[date.getDay()];
}
