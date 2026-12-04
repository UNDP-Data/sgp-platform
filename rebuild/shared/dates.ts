/** Moves every ISO date and timestamp found in a value by a number of days. Used to keep the sample data current. */
const ISO = /\b(\d{4})-(\d{2})-(\d{2})(?=$|[^\d])/g;
export const daysBetween = (from: string, to: string) => Math.round((Date.parse(`${to.slice(0, 10)}T00:00:00Z`) - Date.parse(`${from.slice(0, 10)}T00:00:00Z`)) / 86400000);
export function shiftDate(date: string, days: number) { const d = new Date(`${date.slice(0, 10)}T00:00:00Z`); if (Number.isNaN(d.getTime())) return date; d.setUTCDate(d.getUTCDate() + days); return d.toISOString().slice(0, 10) + date.slice(10); }
const shiftText = (text: string, days: number) => text.replace(ISO, (match, y, m, d) => { const month = Number(m), day = Number(d); return month >= 1 && month <= 12 && day >= 1 && day <= 31 && Number(y) >= 1990 ? shiftDate(match, days) : match; });
/** Identifiers keep their value so that references between records still resolve. */
const isReference = (key: string) => key === 'id' || /Ids?$/.test(key) || key === 'version' || key === 'sha256';
export function shiftDates<T>(value: T, days: number, key = ''): T {
  if (!days) return value;
  if (typeof value === 'string') return (isReference(key) ? value : shiftText(value, days)) as T;
  if (Array.isArray(value)) return value.map(item => shiftDates(item, days, key)) as T;
  if (value && typeof value === 'object' && !(value instanceof Uint8Array)) return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, shiftDates(v, days, k)])) as T;
  return value;
}
