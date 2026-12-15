import {
  boolean,
  doublePrecision,
  index,
  integer,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from 'drizzle-orm/pg-core';

/**
 * Every business table carries tenant_id. Services always scope queries by the
 * tenant resolved from the caller's membership (see TenantGuard).
 */

export const tenants = pgTable('tenants', {
  id: uuid('id').primaryKey().defaultRandom(),
  name: text('name').notNull(),
  kind: text('kind').notNull().default('barberia'), // barberia | peluqueria
  city: text('city').notNull().default(''),
  ownerName: text('owner_name').notNull().default(''),
  color: text('color').notNull().default('#0a7c82'),
  timezone: text('timezone').notNull().default('America/Caracas'),
  plan: text('plan').notNull().default('pro'), // basico | pro
  status: text('status').notNull().default('trial'), // trial | active
  trialEndsAt: timestamp('trial_ends_at', { withTimezone: true }),
  paidUntil: timestamp('paid_until', { withTimezone: true }),
  bcvRate: doublePrecision('bcv_rate').notNull().default(0),
  bcvAt: timestamp('bcv_at', { withTimezone: true }),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
});

export const users = pgTable(
  'users',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    email: text('email').notNull(),
    name: text('name').notNull(),
    passwordHash: text('password_hash').notNull(),
    isPlatformAdmin: boolean('is_platform_admin').notNull().default(false),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => ({ emailIdx: uniqueIndex('users_email_uq').on(t.email) }),
);

export const barbers = pgTable(
  'barbers',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    tenantId: uuid('tenant_id').notNull().references(() => tenants.id, { onDelete: 'cascade' }),
    name: text('name').notNull(),
    sortOrder: integer('sort_order').notNull().default(0),
    paused: boolean('paused').notNull().default(false),
    active: boolean('active').notNull().default(true),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => ({ tenantIdx: index('barbers_tenant_idx').on(t.tenantId) }),
);

export const memberships = pgTable(
  'memberships',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    tenantId: uuid('tenant_id').notNull().references(() => tenants.id, { onDelete: 'cascade' }),
    userId: uuid('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
    role: text('role').notNull(), // owner | recep | barber
    barberId: uuid('barber_id').references(() => barbers.id, { onDelete: 'set null' }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => ({ uq: uniqueIndex('memberships_tenant_user_uq').on(t.tenantId, t.userId) }),
);

export const services = pgTable(
  'services',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    tenantId: uuid('tenant_id').notNull().references(() => tenants.id, { onDelete: 'cascade' }),
    name: text('name').notNull(),
    minutes: integer('minutes').notNull().default(30),
    priceUsd: doublePrecision('price_usd').notNull().default(0),
    active: boolean('active').notNull().default(true),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => ({ tenantIdx: index('services_tenant_idx').on(t.tenantId) }),
);

export const clients = pgTable(
  'clients',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    tenantId: uuid('tenant_id').notNull().references(() => tenants.id, { onDelete: 'cascade' }),
    name: text('name').notNull(),
    phone: text('phone').notNull().default(''),
    phoneNorm: text('phone_norm').notNull().default(''),
    notes: text('notes').notNull().default(''),
    vip: boolean('vip').notNull().default(false),
    birthday: text('birthday').notNull().default(''), // YYYY-MM-DD or ''
    visits: integer('visits').notNull().default(0),
    spentUsd: doublePrecision('spent_usd').notNull().default(0),
    lastVisitAt: timestamp('last_visit_at', { withTimezone: true }),
    favBarberId: uuid('fav_barber_id'),
    noShows: integer('no_shows').notNull().default(0),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => ({
    tenantIdx: index('clients_tenant_idx').on(t.tenantId),
    phoneIdx: index('clients_tenant_phone_idx').on(t.tenantId, t.phoneNorm),
  }),
);

export const tickets = pgTable(
  'tickets',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    tenantId: uuid('tenant_id').notNull().references(() => tenants.id, { onDelete: 'cascade' }),
    day: text('day').notNull(), // YYYY-MM-DD in the tenant's timezone
    number: integer('number').notNull(),
    clientId: uuid('client_id').references(() => clients.id, { onDelete: 'set null' }),
    name: text('name').notNull(),
    phone: text('phone').notNull().default(''),
    serviceId: uuid('service_id').references(() => services.id, { onDelete: 'set null' }),
    preferredBarberId: uuid('preferred_barber_id'),
    status: text('status').notNull().default('wait'), // wait | chair | done | noshow
    barberId: uuid('barber_id'),
    joinedAt: timestamp('joined_at', { withTimezone: true }).notNull().defaultNow(),
    calledAt: timestamp('called_at', { withTimezone: true }),
    doneAt: timestamp('done_at', { withTimezone: true }),
  },
  (t) => ({
    dayNumberUq: uniqueIndex('tickets_tenant_day_number_uq').on(t.tenantId, t.day, t.number),
    dayIdx: index('tickets_tenant_day_idx').on(t.tenantId, t.day),
  }),
);

export const visits = pgTable(
  'visits',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    tenantId: uuid('tenant_id').notNull().references(() => tenants.id, { onDelete: 'cascade' }),
    ticketId: uuid('ticket_id'),
    clientId: uuid('client_id'),
    clientName: text('client_name').notNull(),
    barberId: uuid('barber_id'),
    serviceId: uuid('service_id'),
    serviceName: text('service_name').notNull(),
    priceUsd: doublePrecision('price_usd').notNull().default(0),
    tipUsd: doublePrecision('tip_usd').notNull().default(0),
    method: text('method').notNull(),
    ref: text('ref').notNull().default(''),
    bcvRate: doublePrecision('bcv_rate').notNull().default(0),
    waitMin: integer('wait_min').notNull().default(0),
    durMin: integer('dur_min').notNull().default(0),
    day: text('day').notNull(),
    at: timestamp('at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => ({
    dayIdx: index('visits_tenant_day_idx').on(t.tenantId, t.day),
    clientIdx: index('visits_tenant_client_idx').on(t.tenantId, t.clientId),
  }),
);

export const messages = pgTable(
  'messages',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    tenantId: uuid('tenant_id').notNull().references(() => tenants.id, { onDelete: 'cascade' }),
    fromMemberId: uuid('from_member_id').notNull(),
    toMemberId: uuid('to_member_id'), // null = whole team
    kind: text('kind').notNull().default('text'), // text | aviso | pago
    text: text('text').notNull().default(''),
    amountUsd: doublePrecision('amount_usd'),
    method: text('method'),
    ref: text('ref'),
    clientName: text('client_name'),
    status: text('status'), // pendiente | confirmado (pago only)
    bcvRate: doublePrecision('bcv_rate'),
    confirmedAt: timestamp('confirmed_at', { withTimezone: true }),
    confirmedBy: uuid('confirmed_by'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => ({ tenantIdx: index('messages_tenant_created_idx').on(t.tenantId, t.createdAt) }),
);

export const subscriptionPayments = pgTable('subscription_payments', {
  id: uuid('id').primaryKey().defaultRandom(),
  tenantId: uuid('tenant_id').notNull().references(() => tenants.id, { onDelete: 'cascade' }),
  amountUsd: doublePrecision('amount_usd').notNull().default(0),
  method: text('method').notNull().default(''),
  ref: text('ref').notNull().default(''),
  months: integer('months').notNull().default(1),
  createdBy: uuid('created_by'),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
});
