export function formatCOP(value?: number): string {
  if (value === undefined || value === null || isNaN(value)) return '$ 0';
  return new Intl.NumberFormat('es-CO', {
    style: 'currency',
    currency: 'COP',
    maximumFractionDigits: 0,
  }).format(value);
}

export function formatDateTimeCO(timestamp: number): string {
  if (!timestamp || isNaN(timestamp)) return '';
  return new Intl.DateTimeFormat('es-CO', {
    timeZone: 'America/Bogota',
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date(timestamp));
}

export function isTodayInColombia(timestamp: number): boolean {
  if (!timestamp || isNaN(timestamp)) return false;
  const fmt = new Intl.DateTimeFormat('es-CO', {
    timeZone: 'America/Bogota',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  });
  return fmt.format(new Date(timestamp)) === fmt.format(new Date());
}
