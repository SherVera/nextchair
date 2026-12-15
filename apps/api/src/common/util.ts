/** YYYY-MM-DD for "now" (or a date) in an IANA timezone. */
export function dayIn(tz: string, d: Date = new Date()): string {
  try {
    return new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit' }).format(d);
  } catch {
    return d.toISOString().slice(0, 10);
  }
}

/** Normalizes a Venezuelan phone to 58XXXXXXXXXX (digits only); '' if too short. */
export function normPhone(p?: string | null): string {
  let d = String(p || '').replace(/\D/g, '');
  if (d.length < 10) return '';
  if (d.startsWith('0')) d = '58' + d.slice(1);
  else if (d.length === 10) d = '58' + d;
  return d;
}

export const PLANS = {
  basico: { name: 'Básico', priceUsd: 15, maxBarbers: 2, tv: false },
  pro: { name: 'Pro', priceUsd: 29, maxBarbers: 99, tv: true },
} as const;
export type PlanKey = keyof typeof PLANS;

export const PAYMENT_METHODS = ['Pago Móvil', 'Efectivo $', 'Zelle', 'Punto de venta', 'Efectivo Bs', 'Binance'] as const;

export const KIND_DEFAULTS: Record<string, { services: [string, number, number][] }> = {
  barberia: { services: [['Corte clásico', 30, 6], ['Degradado', 40, 8], ['Barba', 20, 4], ['Corte y barba', 50, 10], ['Perfilado', 10, 2]] },
  peluqueria: { services: [['Corte dama', 45, 12], ['Corte caballero', 30, 7], ['Blower', 40, 10], ['Tinte', 90, 30], ['Manicure', 40, 8]] },
};

export function subscriptionState(t: { status: string; trialEndsAt: Date | null; paidUntil: Date | null }) {
  const now = Date.now();
  if (t.status === 'trial') {
    const ends = t.trialEndsAt ? t.trialEndsAt.getTime() : 0;
    return now < ends ? { state: 'trial', daysLeft: Math.ceil((ends - now) / 86400000) } : { state: 'due', daysLeft: 0 };
  }
  const until = t.paidUntil ? t.paidUntil.getTime() : 0;
  return now < until ? { state: 'active', daysLeft: Math.ceil((until - now) / 86400000) } : { state: 'due', daysLeft: 0 };
}

export const round2 = (n: number) => Math.round((Number(n) || 0) * 100) / 100;
