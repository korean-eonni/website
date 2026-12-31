import { checkboxEnabled } from './checkbox'
import { sql } from '@vercel/postgres'
import { randomUUID } from 'crypto'
import bcrypt from 'bcryptjs'
import { maxOrderable } from '@/lib/stock'

export type User = {
  id: string
  /** null — акаунт зареєстровано лише за номером телефону. */
  email: string | null
  password_hash: string
  first_name: string | null
  last_name: string | null
  phone: string | null
  /** Номер підтверджено SMS-кодом (акаунти до 10.12.2026 вважаються підтвердженими). */
  phone_verified?: boolean
  created_at: string
  updated_at: string
}

export type UserSession = {
  id: string
  user_id: string
  token: string
  expires_at: string
  created_at: string
}

export type WishlistItem = {
  id: string
  user_id: string
  product_id: string
  created_at: string
}

export type Order = {
  id: string
  user_id: string | null
  guest_email: string | null
  guest_phone: string | null
  status: 'pending' | 'confirmed' | 'processing' | 'shipped' | 'delivered' | 'cancelled'
  total_amount: number
  shipping_method: 'nova_poshta' | 'ukrposhta'
  shipping_city: string | null
  shipping_warehouse: string | null
  shipping_address: string | null
  payment_method: 'platon' | 'card' | 'cash_on_delivery' | 'bank_transfer'
  payment_status: 'pending' | 'paid' | 'failed' | 'refunded'
  first_name: string
  last_name: string
  phone: string
  email: string
  notes: string | null
  tracking_number: string | null
  np_destination?: string | null
  np_status?: string | null
  fiscal_code?: string | null
  created_at: string
  updated_at: string
  /** Коли товар із цього замовлення повернули на склад (null — ще не повертали).
   *  Не дає віддати той самий резерв двічі. */
  stock_released_at?: string | null
  /** Кошик, з якого зроблено замовлення: щоб callback Platon міг очистити саме
   *  його після підтвердженої оплати (гість не має user_id). */
  cart_session?: string | null
  /** JSON of the Google Ads click that led to this order (see adAttribution.ts). */
  ad_attribution?: string | null
  /** JSON: звідки покупець прийшов на сайт — будь-яке джерело (див. visitSource.ts). */
  visit_source?: string | null
  /** Коли покупець повернувся з Platon на сторінку «Дякуємо» (оплата карткою).
   *  Це ще НЕ підтвердження оплати (його дає лише callback Platon), але таке
   *  замовлення не скасовується автоматично й позначається в адмінці. */
  delivered_at?: string | null
  cancelled_at?: string | null
  refunded_at?: string | null
  payment_confirmed_at?: string | null
  payment_returned_at?: string | null
  /** Яка коробка пішла з посилкою (заповнює адмін на сторінці «Фото посилки»). */
  parcel_box?: 'small' | 'large' | null
  /** Що поклали в посилку в подарунок — довільний текст адміна. */
  parcel_note?: string | null
}

export type OrderItem = {
  discount_total?: number | null
  id: string
  order_id: string
  product_id: string
  product_name: string
  product_image: string | null
  quantity: number
  price: number
  created_at: string
  /** Snapshot at order time (null on rows saved before 03.12.2026 and not backfilled). */
  cost_price?: number | null
  original_price?: number | null
}

/** Order line + the product's CURRENT data, used as a fallback for old rows. */
export type OrderItemDetailed = OrderItem & {
  product_cost_now: number | null
  product_original_now: number | null
  product_sale_now: number | null
  product_image_now: string | null
}

export type ParcelPhoto = { id: string; order_id: string; url: string; created_at: string }
export type ParcelBox = 'small' | 'large'

export type CartItem = {
  id: string
  session_id: string
  user_id: string | null
  product_id: string
  quantity: number
  created_at: string
  updated_at: string
}

const usePostgres = !!process.env.POSTGRES_URL

// Schema initialization flag - only run once per cold start
let schemaInitialized = false

/** Створює таблиці користувачів/замовлень, якщо їх ще немає.
 *  Експортовано, щоб транзакція замовлення могла зробити це до BEGIN. */
export async function ensureUserSchema() {
  if (!usePostgres) return
  if (schemaInitialized) return
  
  // Run all CREATE TABLE statements in parallel for faster initialization
  await Promise.all([
    // Users table
    sql`
      CREATE TABLE IF NOT EXISTS users (
        id TEXT PRIMARY KEY,
        email TEXT UNIQUE NOT NULL,
        password_hash TEXT NOT NULL,
        first_name TEXT,
        last_name TEXT,
        phone TEXT,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );
    `,
    // Sessions table
    sql`
      CREATE TABLE IF NOT EXISTS user_sessions (
        id TEXT PRIMARY KEY,
        user_id TEXT NOT NULL,
        token TEXT UNIQUE NOT NULL,
        expires_at TEXT NOT NULL,
        created_at TEXT NOT NULL
      );
    `,
    // Wishlist table
    sql`
      CREATE TABLE IF NOT EXISTS wishlist (
        id TEXT PRIMARY KEY,
        user_id TEXT NOT NULL,
        product_id TEXT NOT NULL,
        created_at TEXT NOT NULL,
        UNIQUE(user_id, product_id)
      );
    `,
    // Orders table
    sql`
      CREATE TABLE IF NOT EXISTS orders (
        id TEXT PRIMARY KEY,
        user_id TEXT,
        guest_email TEXT,
        guest_phone TEXT,
        status TEXT NOT NULL DEFAULT 'pending',
        total_amount DOUBLE PRECISION NOT NULL,
        shipping_method TEXT NOT NULL,
        shipping_city TEXT,
        shipping_warehouse TEXT,
        shipping_address TEXT,
        payment_method TEXT NOT NULL,
        payment_status TEXT NOT NULL DEFAULT 'pending',
        first_name TEXT NOT NULL,
        last_name TEXT NOT NULL,
        phone TEXT NOT NULL,
        email TEXT NOT NULL,
        notes TEXT,
        tracking_number TEXT,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );
    `,
    sql`CREATE TABLE IF NOT EXISTS eonni_receipts (
      order_id TEXT PRIMARY KEY, fiscal_code TEXT,
      attempts INTEGER NOT NULL DEFAULT 0, retry_at TIMESTAMPTZ NOT NULL DEFAULT now()
    )`,
    sql`CREATE TABLE IF NOT EXISTS receipt_contacts (
      order_id TEXT PRIMARY KEY, destination TEXT NOT NULL
    )`,
    sql`CREATE TABLE IF NOT EXISTS receipt_mail (
      order_id TEXT PRIMARY KEY, destination TEXT NOT NULL, state TEXT NOT NULL,
      attempts INTEGER NOT NULL DEFAULT 0, next_try TIMESTAMPTZ NOT NULL DEFAULT now(), sent_at TIMESTAMPTZ
    )`,
    sql`CREATE TABLE IF NOT EXISTS np_shipments (
      order_id TEXT PRIMARY KEY, ttn TEXT UNIQUE, state TEXT NOT NULL,
      checked_at TIMESTAMPTZ, accepted_at TIMESTAMPTZ, collected_at TIMESTAMPTZ,
      stopped BOOLEAN NOT NULL DEFAULT FALSE, started TIMESTAMPTZ NOT NULL DEFAULT now()
    )`,
    // Order items table
    sql`
      CREATE TABLE IF NOT EXISTS order_items (
        id TEXT PRIMARY KEY,
        order_id TEXT NOT NULL,
        product_id TEXT NOT NULL,
        product_name TEXT NOT NULL,
        product_image TEXT,
        quantity INTEGER NOT NULL,
        price DOUBLE PRECISION NOT NULL,
        created_at TEXT NOT NULL
      );
    `,
    // Cart table
    sql`
      CREATE TABLE IF NOT EXISTS cart_items (
        id TEXT PRIMARY KEY,
        session_id TEXT NOT NULL,
        user_id TEXT,
        product_id TEXT NOT NULL,
        quantity INTEGER NOT NULL DEFAULT 1,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );
    `,
  ])

  // Колонки, додані пізніше — на давно створеній таблиці їх ще немає.
  await Promise.all([
    sql`ALTER TABLE orders ADD COLUMN IF NOT EXISTS np_destination TEXT`,
    sql`ALTER TABLE orders ADD COLUMN IF NOT EXISTS np_status TEXT`,
    sql`ALTER TABLE orders ADD COLUMN IF NOT EXISTS stock_released_at TEXT;`,
    sql`ALTER TABLE orders ADD COLUMN IF NOT EXISTS cart_session TEXT;`,
    sql`ALTER TABLE orders ADD COLUMN IF NOT EXISTS ad_attribution TEXT;`,
    sql`ALTER TABLE orders ADD COLUMN IF NOT EXISTS visit_source TEXT;`,
    sql`CREATE TABLE IF NOT EXISTS paid_conversions (
      order_id TEXT NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
      channel TEXT NOT NULL CHECK (channel IN ('google','meta')),
      destination TEXT NOT NULL,
      agent TEXT,
      state TEXT NOT NULL DEFAULT 'waiting',
      attempts INTEGER NOT NULL DEFAULT 0,
      next_try TIMESTAMPTZ NOT NULL DEFAULT now(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
      PRIMARY KEY (order_id, channel)
    )`,
    sql`ALTER TABLE paid_conversions ADD COLUMN IF NOT EXISTS consent_receipt TEXT,
      ADD COLUMN IF NOT EXISTS withdrawal_hash TEXT`,
    sql`ALTER TABLE orders ADD COLUMN IF NOT EXISTS payment_confirmed_at TEXT,
      ADD COLUMN IF NOT EXISTS delivered_at TEXT,
      ADD COLUMN IF NOT EXISTS cancelled_at TEXT,
      ADD COLUMN IF NOT EXISTS refunded_at TEXT;`,
    sql`ALTER TABLE orders ADD COLUMN IF NOT EXISTS payment_returned_at TEXT;`,
    // Посилка: яка коробка пішла і що поклали в подарунок (для підрахунку витрат).
    sql`ALTER TABLE orders ADD COLUMN IF NOT EXISTS parcel_box TEXT;`,
    sql`ALTER TABLE orders ADD COLUMN IF NOT EXISTS parcel_note TEXT;`,
    // Знімок цін на момент замовлення: собівартість і закреслена «повна» ціна.
    sql`ALTER TABLE order_items ADD COLUMN IF NOT EXISTS cost_price DOUBLE PRECISION;`,
    sql`ALTER TABLE order_items ADD COLUMN IF NOT EXISTS original_price DOUBLE PRECISION;`,
    sql`ALTER TABLE orders ADD COLUMN IF NOT EXISTS metric_visit UUID`,
    sql`ALTER TABLE cart_items ADD COLUMN IF NOT EXISTS suggestion_visit UUID,
      ADD COLUMN IF NOT EXISTS mask_choices JSONB`,
    sql`ALTER TABLE order_items ADD COLUMN IF NOT EXISTS discount_total DOUBLE PRECISION,
      ADD COLUMN IF NOT EXISTS mask_reservations JSONB,
      ADD COLUMN IF NOT EXISTS suggestion_visit UUID`,
    sql`CREATE TABLE IF NOT EXISTS store_events (
      visit UUID NOT NULL, kind TEXT NOT NULL, product_id TEXT NOT NULL DEFAULT '',
      created_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),
      PRIMARY KEY (visit, kind, product_id)
    )`,
    sql`
      CREATE TABLE IF NOT EXISTS order_parcel_photos (
        id TEXT PRIMARY KEY,
        order_id TEXT NOT NULL,
        url TEXT NOT NULL,
        created_at TEXT NOT NULL
      );
    `,
    sql`
      CREATE TABLE IF NOT EXISTS admin_settings (
        key TEXT PRIMARY KEY,
        value TEXT
      );
    `,
    // Реєстрація лише за телефоном: пошта більше не обовʼязкова.
    sql`ALTER TABLE users ALTER COLUMN email DROP NOT NULL;`,
  ])
  // 10.12.2026: підтвердження номера SMS-кодом. Наявні акаунти — підтверджені (TRUE),
  // нові — ні, доки не введуть код.
  await sql`ALTER TABLE users ADD COLUMN IF NOT EXISTS phone_verified BOOLEAN NOT NULL DEFAULT TRUE`
  await sql`ALTER TABLE users ALTER COLUMN phone_verified SET DEFAULT FALSE`

  await sql`ALTER TABLE eonni_receipts ADD COLUMN IF NOT EXISTS refund_code TEXT,
    ADD COLUMN IF NOT EXISTS refund_attempts INTEGER NOT NULL DEFAULT 0,
    ADD COLUMN IF NOT EXISTS refund_retry TIMESTAMPTZ NOT NULL DEFAULT now(),
    ADD COLUMN IF NOT EXISTS historical BOOLEAN NOT NULL DEFAULT false`
  schemaInitialized = true
}

// User functions
export async function createUser(email: string | null, password: string, firstName?: string, lastName?: string, phone?: string, phoneVerified = false): Promise<User> {
  await ensureUserSchema()
  const now = new Date().toISOString()
  const id = randomUUID()
  const passwordHash = await bcrypt.hash(password, 10)

  await sql`
    INSERT INTO users (id, email, password_hash, first_name, last_name, phone, phone_verified, created_at, updated_at)
    VALUES (${id}, ${email ? email.toLowerCase() : null}, ${passwordHash}, ${firstName || null}, ${lastName || null}, ${phone || null}, ${phoneVerified}, ${now}, ${now})
  `

  return {
    id,
    email: email ? email.toLowerCase() : null,
    password_hash: passwordHash,
    first_name: firstName || null,
    last_name: lastName || null,
    phone: phone || null,
    phone_verified: phoneVerified,
    created_at: now,
    updated_at: now,
  }
}

export async function getUserByEmail(email: string): Promise<User | null> {
  await ensureUserSchema()
  const { rows } = await sql<User>`SELECT * FROM users WHERE email = ${email.toLowerCase()}`
  return rows[0] || null
}

/**
 * Find an account by whatever the customer typed into the login box — their email
 * or their phone number. Phones are compared by digits only, on the last 9 (the
 * Ukrainian subscriber number), so "+380 73 273 73 30", "0732737330" and
 * "380732737330" all resolve to the same account no matter how it was saved.
 */
export async function getUserByEmailOrPhone(identifier: string): Promise<User | null> {
  await ensureUserSchema()
  const raw = (identifier || '').trim()
  if (!raw) return null

  if (raw.includes('@')) return getUserByEmail(raw)

  const digits = raw.replace(/\D/g, '')
  if (digits.length < 9) return null
  const subscriber = digits.slice(-9)
  const { rows } = await sql<User>`
    SELECT * FROM users
    WHERE regexp_replace(COALESCE(phone, ''), '\D', '', 'g') LIKE ${'%' + subscriber}
    ORDER BY created_at ASC
    LIMIT 1
  `
  if (rows[0]) return rows[0]

  // Accounts saved before 03.12.2026 by someone who typed «0XX…» after the fixed
  // +380: the old field kept the 0 and dropped the LAST digit (+380 0XX XXX XX X).
  // The field no longer accepts a leading 0, so match those on the first 8 digits.
  const legacy = await sql<User>`
    SELECT * FROM users
    WHERE regexp_replace(COALESCE(phone, ''), '\D', '', 'g') = ${'3800' + subscriber.slice(0, 8)}
    ORDER BY created_at ASC
    LIMIT 1
  `
  return legacy.rows[0] || null
}

export async function getUserById(id: string): Promise<User | null> {
  await ensureUserSchema()
  const { rows } = await sql<User>`SELECT * FROM users WHERE id = ${id}`
  return rows[0] || null
}

export async function verifyPassword(user: User, password: string): Promise<boolean> {
  return bcrypt.compare(password, user.password_hash)
}

export async function updateUser(id: string, updates: Partial<Pick<User, 'first_name' | 'last_name' | 'phone'>>): Promise<User | null> {
  await ensureUserSchema()
  const now = new Date().toISOString()
  
  await sql`
    UPDATE users 
    SET first_name = COALESCE(${updates.first_name}, first_name),
        last_name = COALESCE(${updates.last_name}, last_name),
        phone = COALESCE(${updates.phone}, phone),
        -- змінили номер — він більше не підтверджений (замовлення за номером не показуємо)
        phone_verified = CASE
          WHEN ${updates.phone ?? null}::text IS NOT NULL
           AND right(regexp_replace(${updates.phone ?? ''}, '\D', '', 'g'), 9) <> right(regexp_replace(COALESCE(phone, ''), '\D', '', 'g'), 9)
          THEN FALSE ELSE phone_verified END,
        updated_at = ${now}
    WHERE id = ${id}
  `
  
  return getUserById(id)
}

// Admin edit — updates the account profile, email included (login uses email,
// so this is intentionally separate from the self-service updateUser above).
export async function updateUserProfile(
  id: string,
  updates: Partial<Pick<User, 'first_name' | 'last_name' | 'phone' | 'email'>>
): Promise<User | null> {
  await ensureUserSchema()
  const now = new Date().toISOString()
  await sql`
    UPDATE users
    SET first_name = COALESCE(${updates.first_name ?? null}, first_name),
        last_name = COALESCE(${updates.last_name ?? null}, last_name),
        phone = COALESCE(${updates.phone ?? null}, phone),
        email = COALESCE(${updates.email ?? null}, email),
        updated_at = ${now}
    WHERE id = ${id}
  `
  return getUserById(id)
}

// Admin edit — overwrites the customer details stored on a single order.
export async function updateOrderCustomer(
  id: string,
  data: { first_name: string; last_name: string; phone: string; email: string }
): Promise<void> {
  await ensureUserSchema()
  const now = new Date().toISOString()
  await sql`
    UPDATE orders
    SET first_name = ${data.first_name},
        last_name = ${data.last_name},
        phone = ${data.phone},
        email = ${data.email},
        updated_at = ${now}
    WHERE id = ${id}
  `
}

// Admin — permanently remove one order and its items (no FK cascade in schema).
export async function deleteOrderCascade(id: string): Promise<void> {
  await ensureUserSchema()
  await sql`DELETE FROM order_items WHERE order_id = ${id}`
  await sql`DELETE FROM order_parcel_photos WHERE order_id = ${id}`
  await sql`DELETE FROM orders WHERE id = ${id}`
}

// Admin — permanently remove an account and everything tied to it.
export async function deleteUserAccount(id: string): Promise<void> {
  await ensureUserSchema()
  await sql`DELETE FROM user_sessions WHERE user_id = ${id}`
  await sql`DELETE FROM wishlist WHERE user_id = ${id}`
  await sql`DELETE FROM cart_items WHERE user_id = ${id}`
  await sql`DELETE FROM users WHERE id = ${id}`
}

export async function updatePassword(id: string, newPassword: string): Promise<void> {
  await ensureUserSchema()
  const now = new Date().toISOString()
  const passwordHash = await bcrypt.hash(newPassword, 10)
  
  await sql`UPDATE users SET password_hash = ${passwordHash}, updated_at = ${now} WHERE id = ${id}`
}

// Session functions
/**
 * How long a session stays valid. It is pushed forward again on activity (see
 * `touchSession`), so someone who keeps using the site stays signed in until they
 * log out themselves; the window only matters for accounts left untouched.
 */
export const SESSION_TTL_MS = 30 * 24 * 60 * 60 * 1000

export async function createSession(userId: string): Promise<UserSession> {
  await ensureUserSchema()
  const now = new Date().toISOString()
  const id = randomUUID()
  const token = randomUUID() + '-' + randomUUID()
  const expiresAt = new Date(Date.now() + SESSION_TTL_MS).toISOString()

  await sql`
    INSERT INTO user_sessions (id, user_id, token, expires_at, created_at)
    VALUES (${id}, ${userId}, ${token}, ${expiresAt}, ${now})
  `

  return { id, user_id: userId, token, expires_at: expiresAt, created_at: now }
}

export async function getSessionByToken(token: string): Promise<UserSession | null> {
  await ensureUserSchema()
  const { rows } = await sql<UserSession>`
    SELECT * FROM user_sessions 
    WHERE token = ${token} AND expires_at > ${new Date().toISOString()}
  `
  return rows[0] || null
}

/**
 * Push a session's expiry back out to the full TTL. Called while the customer is
 * active so the login keeps renewing itself instead of running out on a fixed
 * date. Returns the new expiry (to re-stamp the cookie), or null if the token is
 * unknown — e.g. already logged out.
 */
export async function touchSession(token: string): Promise<string | null> {
  await ensureUserSchema()
  const expiresAt = new Date(Date.now() + SESSION_TTL_MS).toISOString()
  const result = await sql`
    UPDATE user_sessions SET expires_at = ${expiresAt} WHERE token = ${token}
  `
  return result.rowCount ? expiresAt : null
}

export async function deleteSession(token: string): Promise<void> {
  await ensureUserSchema()
  await sql`DELETE FROM user_sessions WHERE token = ${token}`
}

export async function deleteUserSessions(userId: string): Promise<void> {
  await ensureUserSchema()
  await sql`DELETE FROM user_sessions WHERE user_id = ${userId}`
}

// Wishlist functions
export async function addToWishlist(userId: string, productId: string): Promise<WishlistItem> {
  await ensureUserSchema()
  const now = new Date().toISOString()
  const id = randomUUID()

  await sql`
    INSERT INTO wishlist (id, user_id, product_id, created_at)
    VALUES (${id}, ${userId}, ${productId}, ${now})
    ON CONFLICT (user_id, product_id) DO NOTHING
  `

  return { id, user_id: userId, product_id: productId, created_at: now }
}

export async function removeFromWishlist(userId: string, productId: string): Promise<void> {
  await ensureUserSchema()
  await sql`DELETE FROM wishlist WHERE user_id = ${userId} AND product_id = ${productId}`
}

export async function getWishlist(userId: string): Promise<WishlistItem[]> {
  await ensureUserSchema()
  const { rows } = await sql<WishlistItem>`
    SELECT * FROM wishlist WHERE user_id = ${userId} ORDER BY created_at DESC
  `
  return rows
}

export async function isInWishlist(userId: string, productId: string): Promise<boolean> {
  await ensureUserSchema()
  const { rows } = await sql`SELECT 1 FROM wishlist WHERE user_id = ${userId} AND product_id = ${productId}`
  return rows.length > 0
}

// Order functions
export async function createOrder(order: Omit<Order, 'id' | 'created_at' | 'updated_at'>): Promise<Order> {
  await ensureUserSchema()
  const now = new Date().toISOString()
  const id = 'ORD-' + Date.now().toString(36).toUpperCase() + '-' + randomUUID().slice(0, 4).toUpperCase()

  await sql`
    INSERT INTO orders (
      id, user_id, guest_email, guest_phone, status, total_amount,
      shipping_method, shipping_city, shipping_warehouse, shipping_address,
      payment_method, payment_status, first_name, last_name, phone, email,
      notes, tracking_number, created_at, updated_at
    ) VALUES (
      ${id}, ${order.user_id}, ${order.guest_email}, ${order.guest_phone}, ${order.status}, ${order.total_amount},
      ${order.shipping_method}, ${order.shipping_city}, ${order.shipping_warehouse}, ${order.shipping_address},
      ${order.payment_method}, ${order.payment_status}, ${order.first_name}, ${order.last_name}, ${order.phone}, ${order.email},
      ${order.notes}, ${order.tracking_number}, ${now}, ${now}
    )
  `

  return { ...order, id, created_at: now, updated_at: now }
}

export async function addOrderItem(item: Omit<OrderItem, 'id' | 'created_at'>): Promise<OrderItem> {
  await ensureUserSchema()
  const now = new Date().toISOString()
  const id = randomUUID()

  await sql`
    INSERT INTO order_items (id, order_id, product_id, product_name, product_image, quantity, price, created_at)
    VALUES (${id}, ${item.order_id}, ${item.product_id}, ${item.product_name}, ${item.product_image}, ${item.quantity}, ${item.price}, ${now})
  `

  return { ...item, id, created_at: now }
}

export async function getOrderById(id: string): Promise<Order | null> {
  await ensureUserSchema()
  const { rows } = await sql<Order>`SELECT * FROM orders WHERE id = ${id}`
  return rows[0] || null
}

export async function getOrderItems(orderId: string): Promise<OrderItem[]> {
  await ensureUserSchema()
  const { rows } = await sql<OrderItem>`SELECT * FROM order_items WHERE order_id = ${orderId}`
  return rows
}

export async function getOrderItemsDetailed(orderId: string): Promise<OrderItemDetailed[]> {
  await ensureUserSchema()
  const { rows } = await sql<OrderItemDetailed>`
    SELECT oi.*,
           p.cost_price     AS product_cost_now,
           p.original_price AS product_original_now,
           p.sale_price     AS product_sale_now,
           p.image_url      AS product_image_now
    FROM order_items oi
    LEFT JOIN products p ON p.id = oi.product_id
    WHERE oi.order_id = ${orderId}
    ORDER BY oi.price DESC, oi.created_at ASC
  `
  return rows
}

// ---- Посилка (фото, коробка) -------------------------------------------------

export async function getParcelPhotos(orderId: string): Promise<ParcelPhoto[]> {
  await ensureUserSchema()
  const { rows } = await sql<ParcelPhoto>`
    SELECT * FROM order_parcel_photos WHERE order_id = ${orderId} ORDER BY created_at ASC
  `
  return rows
}

export async function addParcelPhoto(orderId: string, url: string): Promise<void> {
  await ensureUserSchema()
  await sql`
    INSERT INTO order_parcel_photos (id, order_id, url, created_at)
    VALUES (${randomUUID()}, ${orderId}, ${url}, ${new Date().toISOString()})
  `
}

/** Removes the row and returns its URL (so the file can be deleted from storage). */
export async function removeParcelPhoto(photoId: string, orderId: string): Promise<string | null> {
  await ensureUserSchema()
  const { rows } = await sql<{ url: string }>`
    DELETE FROM order_parcel_photos WHERE id = ${photoId} AND order_id = ${orderId} RETURNING url
  `
  return rows[0]?.url ?? null
}

export async function updateParcelInfo(
  orderId: string,
  box: ParcelBox | null,
  note: string | null,
): Promise<void> {
  await ensureUserSchema()
  await sql`
    UPDATE orders SET parcel_box = ${box}, parcel_note = ${note}, updated_at = ${new Date().toISOString()}
    WHERE id = ${orderId}
  `
}

export type BoxPrices = { small: number | null; large: number | null }

export async function getBoxPrices(): Promise<BoxPrices> {
  await ensureUserSchema()
  const { rows } = await sql<{ key: string; value: string | null }>`
    SELECT key, value FROM admin_settings WHERE key IN ('box_small_cost', 'box_large_cost')
  `
  const get = (k: string) => {
    const v = rows.find((r) => r.key === k)?.value
    const n = v === null || v === undefined || v === '' ? NaN : Number(v)
    return Number.isFinite(n) ? n : null
  }
  return { small: get('box_small_cost'), large: get('box_large_cost') }
}

export async function setBoxPrices(prices: BoxPrices): Promise<void> {
  await ensureUserSchema()
  for (const [key, value] of [
    ['box_small_cost', prices.small],
    ['box_large_cost', prices.large],
  ] as const) {
    const v = value === null ? null : String(value)
    await sql`
      INSERT INTO admin_settings (key, value) VALUES (${key}, ${v})
      ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value
    `
  }
}

export async function getAllOrders(limit = 100): Promise<Order[]> {
  await ensureUserSchema()
  const { rows } = await sql<Order>`SELECT o.*, r.fiscal_code FROM orders o LEFT JOIN eonni_receipts r ON o.id=r.order_id ORDER BY o.created_at DESC LIMIT ${limit}`
  return rows
}

/** Orders that came from a Google Ads click (have ad_attribution), newest first. */
export async function getGoogleAdsOrders(limit = 500): Promise<Order[]> {
  await ensureUserSchema()
  const { rows } = await sql<Order>`
    SELECT * FROM orders WHERE ad_attribution IS NOT NULL ORDER BY created_at DESC LIMIT ${limit}
  `
  return rows
}

export async function getAllUsers(): Promise<User[]> {
  await ensureUserSchema()
  const { rows } = await sql<User>`SELECT * FROM users ORDER BY created_at DESC`
  return rows
}

/**
 * Чи робив цей клієнт хоч одне замовлення. Знижка після входу діє лише на ПЕРШЕ
 * замовлення, тож це єдине джерело правди і для сервера, і для того, що
 * бачить клієнт на сторінках кошика й оформлення.
 */
/**
 * Чи має клієнт замовлення, які «використали» знижку на перше замовлення.
 *
 * Скасовані та невдало оплачені замовлення не рахуються: покинута оплата не
 * повинна позбавляти клієнта знижки на перше справжнє замовлення.
 */
export async function userHasOrders(userId: string): Promise<boolean> {
  await ensureUserSchema()
  const { rows } = await sql`
    SELECT 1 FROM orders
    WHERE user_id = ${userId}
      AND status <> 'cancelled'
      AND payment_status <> 'failed'
      -- неоплачене замовлення карткою (покупець не завершив оплату) теж не рахується:
      -- при наступному оформленні його все одно буде скасовано
      AND NOT (payment_method = 'platon' AND payment_status = 'pending')
    LIMIT 1
  `
  return rows.length > 0
}

export async function getUserOrders(userId: string): Promise<Order[]> {
  await ensureUserSchema()
  const { rows } = await sql<Order>`SELECT * FROM orders WHERE user_id = ${userId} ORDER BY created_at DESC`
  return rows
}

export async function getOrdersByPhone(phone: string): Promise<Order[]> {
  await ensureUserSchema()
  // Normalize phone number - remove spaces, dashes, and ensure consistent format
  const normalizedPhone = phone.replace(/[\s\-\(\)]/g, '')
  const { rows } = await sql<Order>`
    SELECT * FROM orders 
    WHERE REPLACE(REPLACE(REPLACE(REPLACE(phone, ' ', ''), '-', ''), '(', ''), ')', '') = ${normalizedPhone}
    ORDER BY created_at DESC
  `
  return rows
}

/** Гостьові замовлення (без акаунта) на цей номер — для кабінету покупця. */
export async function getGuestOrdersByPhone(phone: string): Promise<Order[]> {
  await ensureUserSchema()
  const last9 = phone.replace(/\D/g, '').slice(-9)
  if (last9.length < 9) return []
  const { rows } = await sql<Order>`
    SELECT * FROM orders
    WHERE user_id IS NULL
      AND RIGHT(REGEXP_REPLACE(COALESCE(phone, ''), '[^0-9]', '', 'g'), 9) = ${last9}
    ORDER BY created_at DESC
  `
  return rows
}

export async function getOrdersByEmail(email: string): Promise<Order[]> {
  await ensureUserSchema()
  const { rows } = await sql<Order>`SELECT * FROM orders WHERE LOWER(email) = ${email.toLowerCase()} ORDER BY created_at DESC`
  return rows
}

export async function updateOrderStatus(id: string, status: Order['status'], trackingNumber?: string): Promise<void> {
  await ensureUserSchema()
  const now = new Date().toISOString()
  
  await sql`UPDATE orders SET status = ${status},
    tracking_number = coalesce(${trackingNumber || null},tracking_number),
    delivered_at = CASE WHEN ${status}::text = 'delivered' THEN coalesce(delivered_at,${now}) ELSE delivered_at END,
    cancelled_at = CASE WHEN ${status}::text = 'cancelled' THEN coalesce(cancelled_at,${now}) ELSE cancelled_at END,
    updated_at = ${now} WHERE id = ${id}`
}

/** Покупець повернувся з Platon на «Дякуємо»: записуємо час (лише перший раз). */
export async function markPaymentReturned(id: string): Promise<void> {
  await ensureUserSchema()
  const now = new Date().toISOString()
  await sql`
    UPDATE orders SET payment_returned_at = ${now}, updated_at = ${now}
    WHERE id = ${id} AND payment_returned_at IS NULL
  `
}

export async function updatePaymentStatus(id: string, paymentStatus: Order['payment_status']): Promise<void> {
  await ensureUserSchema()
  const now = new Date().toISOString()
  await sql`WITH changed AS (UPDATE orders SET payment_status = ${paymentStatus},
    refunded_at = CASE WHEN ${paymentStatus}::text = 'refunded' THEN coalesce(refunded_at,${now}) ELSE refunded_at END,
    payment_confirmed_at = CASE WHEN ${paymentStatus}::text = 'paid' AND payment_status <> 'paid'
      THEN COALESCE(payment_confirmed_at, ${now}) ELSE payment_confirmed_at END, updated_at = ${now} WHERE id = ${id} AND payment_status <> 'refunded'
      RETURNING *) INSERT INTO eonni_receipts(order_id) SELECT id FROM changed
      WHERE payment_status='paid' AND status<>'cancelled' ON CONFLICT DO NOTHING`
}

/**
 * Позначає неоплачене замовлення оплаченим ЛИШЕ якщо його ніхто не встиг скасувати
 * (одночасне скасування й оплата). Повертає true, якщо замовлення справді оновлено.
 */
export async function markPendingOrderPaid(id: string): Promise<boolean> {
  await ensureUserSchema()
  const now = new Date().toISOString()
  const { rows } = await sql`
    WITH paid AS (UPDATE orders SET payment_status = 'paid', payment_confirmed_at = COALESCE(payment_confirmed_at, ${now}), updated_at = ${now}
    WHERE id = ${id} AND payment_status = 'pending' AND status <> 'cancelled' AND stock_released_at IS NULL
    RETURNING id, payment_method
    ), queued AS (
      INSERT INTO eonni_receipts(order_id)
      SELECT id FROM paid WHERE payment_method='platon' AND ${checkboxEnabled()}
      ON CONFLICT DO NOTHING
    ) SELECT id FROM paid
  `
  return rows.length > 0
}

/**
 * Рятує замовлення, яке таймер уже встиг авто-скасувати, коли підтверджена
 * оплата приходить пізніше: позначає його оплаченим і повертає в роботу
 * (status = 'pending'), додаючи помітну примітку — бо товар уже міг повернутись
 * на склад, тож продавцю треба звіритися із залишком. Жодна оплата не губиться.
 */
export async function markPaidAfterAutoCancel(id: string, note: string): Promise<void> {
  await ensureUserSchema()
  const now = new Date().toISOString()
  await sql`
    WITH paid AS (UPDATE orders
    SET payment_status = 'paid', payment_confirmed_at = COALESCE(payment_confirmed_at, ${now}),
        status = 'pending',
        notes = COALESCE(notes, '') || ${' | ' + note},
        updated_at = ${now}
    WHERE id = ${id} AND payment_status NOT IN ('paid','refunded')
    RETURNING id, payment_method
    ), queued AS (
      INSERT INTO eonni_receipts(order_id)
      SELECT id FROM paid WHERE payment_method='platon' AND ${checkboxEnabled()}
      ON CONFLICT DO NOTHING
    ) SELECT id FROM paid
  `
}

// ── Restock ("Повідомити, коли з'явиться") requests ─────────────────────────
export type RestockRequest = {
  id: string
  product_id: string | null
  product_name: string | null
  contact: string
  notified: number
  created_at: string
}

async function ensureRestockSchema() {
  await sql`
    CREATE TABLE IF NOT EXISTS restock_requests (
      id TEXT PRIMARY KEY,
      product_id TEXT,
      product_name TEXT,
      contact TEXT NOT NULL,
      notified INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL
    )
  `
}

export async function createRestockRequest(input: {
  product_id: string | null
  product_name: string | null
  contact: string
}): Promise<RestockRequest> {
  await ensureRestockSchema()
  const now = new Date().toISOString()
  const id = randomUUID()
  await sql`
    INSERT INTO restock_requests (id, product_id, product_name, contact, notified, created_at)
    VALUES (${id}, ${input.product_id}, ${input.product_name}, ${input.contact}, 0, ${now})
  `
  return { id, ...input, notified: 0, created_at: now }
}

export async function getRestockRequests(limit = 300): Promise<RestockRequest[]> {
  await ensureRestockSchema()
  const { rows } = await sql<RestockRequest>`
    SELECT * FROM restock_requests ORDER BY created_at DESC LIMIT ${limit}
  `
  return rows
}

// Cart functions
export async function getCartItems(sessionId: string, userId?: string): Promise<CartItem[]> {
  // Schema is ensured once per cold start - skip check for performance
  if (userId) {
    const { rows } = await sql<CartItem>`
      SELECT * FROM cart_items WHERE user_id = ${userId} ORDER BY created_at DESC
    `
    return rows
  }
  
  const { rows } = await sql<CartItem>`
    SELECT * FROM cart_items WHERE session_id = ${sessionId} AND user_id IS NULL ORDER BY created_at DESC
  `
  return rows
}

export async function addToCart(sessionId: string, productId: string, quantity: number = 1, userId?: string, suggestionVisit: string | null = null): Promise<CartItem> {
  // Note: Schema is ensured once per cold start via schemaInitialized flag
  // Skip ensureUserSchema() here for performance - it runs on first request anyway
  const now = new Date().toISOString()
  const id = randomUUID()
  
  // Try to update existing item first (more common case when adding same product again)
  // This is a single query that returns the number of rows affected
  const updateResult = userId
    ? await sql`UPDATE cart_items SET quantity = quantity + ${quantity}, updated_at = ${now} WHERE user_id = ${userId} AND product_id = ${productId}`
    : await sql`UPDATE cart_items SET quantity = quantity + ${quantity}, updated_at = ${now} WHERE session_id = ${sessionId} AND user_id IS NULL AND product_id = ${productId}`
  
  // If no rows were updated, insert a new item
  if (updateResult.rowCount === 0) {
    await sql`
      INSERT INTO cart_items (id, session_id, user_id, product_id, quantity, created_at, updated_at, suggestion_visit)
      VALUES (${id}, ${sessionId}, ${userId || null}, ${productId}, ${quantity}, ${now}, ${now}, ${suggestionVisit})
    `
  }
  
  return { id, session_id: sessionId, user_id: userId || null, product_id: productId, quantity, created_at: now, updated_at: now }
}

export async function updateCartItemQuantity(itemId: string, quantity: number): Promise<void> {
  await ensureUserSchema()
  const now = new Date().toISOString()
  
  if (quantity <= 0) {
    await sql`DELETE FROM cart_items WHERE id = ${itemId}`
  } else {
    await sql`UPDATE cart_items SET quantity = ${quantity}, updated_at = ${now} WHERE id = ${itemId}`
  }
}

export async function removeFromCart(itemId: string): Promise<void> {
  await ensureUserSchema()
  await sql`DELETE FROM cart_items WHERE id = ${itemId}`
}

export async function clearCart(sessionId: string, userId?: string): Promise<void> {
  await ensureUserSchema()
  
  if (userId) {
    await sql`DELETE FROM cart_items WHERE user_id = ${userId}`
  } else {
    await sql`DELETE FROM cart_items WHERE session_id = ${sessionId} AND user_id IS NULL`
  }
}

/**
 * Переносить кошик гостя в його профіль після входу або реєстрації.
 *
 * Переносяться лише товари, які покупець справді може замовити: неактивні,
 * позначені «Скоро в наявності» та розпродані позиції просто зникають, а
 * кількість ніде не перевищує фактичний залишок. Якщо той самий товар уже
 * лежить у кошику профілю, кількості додаються — але теж у межах залишку.
 */
export async function mergeGuestCartToUser(sessionId: string, userId: string): Promise<void> {
  await ensureUserSchema()
  const now = new Date().toISOString()

  // Наявність беремо тим самим запитом, щоб не робити по запиту на товар.
  const { rows: guestItems } = await sql`
    SELECT ci.id, ci.product_id, ci.quantity, ci.mask_choices,
           p.stock_quantity, p.is_active, p.coming_soon
    FROM cart_items ci
    LEFT JOIN products p ON p.id = ci.product_id
    WHERE ci.session_id = ${sessionId} AND ci.user_id IS NULL
  `

  for (const item of guestItems) {
    // 0 — товару немає, він неактивний або позначений «Скоро в наявності».
    const limit = maxOrderable({
      stock_quantity: item.stock_quantity,
      coming_soon: item.coming_soon,
      is_active: item.is_active,
    })

    if (limit < 1) {
      // Переносити нічого — інакше покупець побачив би в профілі товар,
      // який неможливо замовити.
      await sql`DELETE FROM cart_items WHERE id = ${item.id}`
      continue
    }

    const { rows: existing } = await sql<CartItem>`
      SELECT * FROM cart_items WHERE user_id = ${userId} AND product_id = ${item.product_id}
    `

    if (existing.length > 0) {
      const merged = Math.min(limit, Number(existing[0].quantity) + Number(item.quantity))
      await sql`
        UPDATE cart_items
        SET quantity = ${merged}, updated_at = ${now},
            mask_choices = COALESCE(${item.mask_choices ? JSON.stringify(item.mask_choices) : null}::jsonb, mask_choices)
        WHERE id = ${existing[0].id}
      `
      await sql`DELETE FROM cart_items WHERE id = ${item.id}`
    } else {
      const quantity = Math.min(limit, Number(item.quantity))
      await sql`
        UPDATE cart_items
        SET user_id = ${userId}, quantity = ${quantity}, updated_at = ${now}
        WHERE id = ${item.id}
      `
    }
  }
}
