export function formatMoney(value: number): string {
  return new Intl.NumberFormat("es-CO", {
    style: "currency",
    currency: "COP",
    maximumFractionDigits: 0,
  }).format(value);
}

export function formatDate(date: string | Date): string {
  return new Date(date).toLocaleDateString("es-CO", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  });
}

export function formatDateTime(date: string | Date): string {
  return new Date(date).toLocaleString("es-CO", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  });
}

/** Construye un rango [desde, hasta] a partir de strings YYYY-MM-DD (hasta inclusivo). */
export function dateRange(desde?: string | null, hasta?: string | null) {
  const range: { gte?: Date; lte?: Date } = {};
  if (desde) range.gte = new Date(`${desde}T00:00:00`);
  if (hasta) range.lte = new Date(`${hasta}T23:59:59.999`);
  return Object.keys(range).length ? range : undefined;
}
