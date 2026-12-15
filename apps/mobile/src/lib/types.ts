export type Role = 'owner' | 'recep' | 'barber';

export interface Membership {
  memberId: string;
  tenantId: string;
  tenantName: string;
  kind: 'barberia' | 'peluqueria' | string;
  role: Role;
  barberId: string | null;
  subscription: { state: 'trial' | 'active' | 'due'; daysLeft: number };
}

export interface Session {
  token: string;
  user: { id: string; email: string; name: string; isPlatformAdmin: boolean };
  memberships: Membership[];
}

export interface Tenant {
  id: string;
  name: string;
  kind: string;
  city: string;
  ownerName: string;
  color: string;
  plan: 'basico' | 'pro';
  status: string;
  bcvRate: number;
  bcvAt: string | null;
}

export interface TenantInfo {
  tenant: Tenant;
  plan: { key: string; name: string; priceUsd: number; maxBarbers: number; tv: boolean };
  subscription: { state: 'trial' | 'active' | 'due'; daysLeft: number };
}

export interface Barber { id: string; name: string; sortOrder: number; paused: boolean }
export interface Service { id: string; name: string; minutes: number; priceUsd: number }

export interface Ticket {
  id: string;
  number: number;
  name: string;
  phone: string;
  clientId: string | null;
  serviceId: string | null;
  preferredBarberId: string | null;
  status: 'wait' | 'chair' | 'done' | 'noshow';
  barberId: string | null;
  joinedAt: string;
  calledAt: string | null;
  position: number | null;
  etaMin: number | null;
  etaBarberId: string | null;
  client: { id: string; vip: boolean; notes: string; visits: number } | null;
}

export interface QueueData {
  day: string;
  serverTime: number;
  newEtaMin: number | null;
  barbers: (Barber & { ticket: Ticket | null })[];
  tickets: Ticket[];
}

export interface Client {
  id: string;
  name: string;
  phone: string;
  notes: string;
  vip: boolean;
  birthday: string;
  visits: number;
  spentUsd: number;
  lastVisitAt: string | null;
  favBarberId: string | null;
  noShows: number;
  createdAt: string;
}

export interface Visit {
  id: string;
  clientName: string;
  barberId: string | null;
  serviceName: string;
  priceUsd: number;
  tipUsd: number;
  method: string;
  ref: string;
  at: string;
}

export interface StaffMember { memberId: string; role: Role; barberId: string | null; name: string; email?: string }

export interface Message {
  id: string;
  fromMemberId: string;
  toMemberId: string | null;
  kind: 'text' | 'aviso' | 'pago';
  text: string;
  amountUsd: number | null;
  method: string | null;
  ref: string | null;
  clientName: string | null;
  status: 'pendiente' | 'confirmado' | null;
  bcvRate: number | null;
  createdAt: string;
}

export interface Cash {
  day: string;
  bcvRate: number;
  revenueUsd: number;
  tipsUsd: number;
  totalBs: number;
  services: number;
  avgWaitMin: number;
  noShows: number;
  byMethod: Record<string, number>;
  pagoMovil: { count: number; withRef: number };
  byBarber: { barberId: string; name: string; services: number; revenueUsd: number; avgDurMin: number | null }[];
  byHour: Record<string, number>;
  last: Visit[];
  reportedPayments: { count: number; amountUsd: number; pending: number };
}
