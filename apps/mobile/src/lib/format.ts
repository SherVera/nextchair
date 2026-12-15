const DIAS = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'];
const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
const MES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];

export const money = (n: number | null | undefined) => {
  const v = Math.round((Number(n) || 0) * 100) / 100;
  return '$' + (Number.isInteger(v) ? String(v) : v.toFixed(2));
};

/** Bolívares with Venezuelan formatting (1.234,56). */
export const bs = (usd: number, rate?: number | null) => {
  if (!rate) return '';
  const v = Math.round((Number(usd) || 0) * rate * 100) / 100;
  const [int, dec] = v.toFixed(2).split('.');
  return 'Bs ' + int.replace(/\B(?=(\d{3})+(?!\d))/g, '.') + ',' + dec;
};

export const pad2 = (n: number) => String(n).padStart(2, '0');
export const todayLabel = (d = new Date()) => `${DIAS[d.getDay()]} ${d.getDate()} de ${MESES[d.getMonth()]}`;
export const shortDate = (iso: string | Date) => {
  const d = new Date(iso);
  return `${d.getDate()} ${MES[d.getMonth()]}`;
};
export const hhmm = (iso: string | Date) => {
  const d = new Date(iso);
  let h = d.getHours();
  const ap = h >= 12 ? 'pm' : 'am';
  h = h % 12 || 12;
  return `${h}:${pad2(d.getMinutes())} ${ap}`;
};
export const minsSince = (iso?: string | null, now = Date.now()) => (iso ? Math.max(0, Math.round((now - new Date(iso).getTime()) / 60000)) : 0);
export const ago = (iso?: string | null) => {
  if (!iso) return 'sin visitas';
  const d = Math.floor((Date.now() - new Date(iso).getTime()) / 86400000);
  return d <= 0 ? 'hoy' : d === 1 ? 'ayer' : `hace ${d} días`;
};
export const first = (n: string) => String(n || '').trim().split(/\s+/)[0];
export const short = (n: string) => {
  const p = String(n || '').trim().split(/\s+/);
  return p[0] + (p[1] ? ` ${p[1][0]}.` : '');
};
export const initials = (n: string) => String(n || '?').trim().split(/\s+/).slice(0, 2).map((w) => w[0]?.toUpperCase() || '').join('');
export const plural = (n: number, w: string) => `${n} ${w}${n === 1 ? '' : 's'}`;
export const num2 = (n: number) => pad2(n);

export const waPhone = (p?: string | null) => {
  let d = String(p || '').replace(/\D/g, '');
  if (d.length < 10) return '';
  if (d.startsWith('0')) d = '58' + d.slice(1);
  else if (d.length === 10) d = '58' + d;
  return d;
};
export const waLink = (p: string | null | undefined, msg: string) => {
  const n = waPhone(p);
  return n ? `https://wa.me/${n}?text=${encodeURIComponent(msg)}` : '';
};
