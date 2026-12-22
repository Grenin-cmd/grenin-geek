const crypto = require("node:crypto");
const fs = require("node:fs");
const path = require("node:path");
const express = require("express");
const { Pool } = require("pg");

const PORT = process.env.PORT || 3000;
const cardConditions = new Set(["NM", "SP", "MP", "HP", "DMG"]);
const DATABASE_URL = process.env.SUPABASE_DB_URL || process.env.DATABASE_URL;
if (!DATABASE_URL) throw new Error("Defina SUPABASE_DB_URL ou DATABASE_URL com a conexão do Supabase.");

const database = new Pool({
  connectionString: DATABASE_URL,
  ssl: DATABASE_URL.includes("supabase") ? { rejectUnauthorized: false } : undefined
});

const products = [
  ["box-mega-luar-clefable", "Box Mega Luar Clefable", "pokemon-tcg", 125, "Caixa fechada, 8 pacotes.", "assets/produtos/box-clefable.jpg", 1],
  ["colecao-arco-iris-evolucoes-prismaticas", "Coleção Arco-Íris Evoluções Prismáticas", "pokemon-tcg", 210, "Caixa fechada, 10 pacotes.", "assets/produtos/box-eevee.jpg", 1],
  ["blister-triplo-escuridao-absoluta", "Blister Triplo Escuridão Absoluta", "pokemon-tcg", 42.5, "3 pacotes.", "assets/produtos/triple-escuridão.jpg", 2],
  ["blister-triplo-caos-ascendente", "Blister Triplo Caos Ascendente", "pokemon-tcg", 42.5, "3 pacotes.", "assets/produtos/triple-caos.jpg", 2],
  ["blister-unitario-equilibrio-perfeito", "Blister Unitário Equilíbrio Perfeito", "pokemon-tcg", 13, "Booster único.", "assets/produtos/buniequperf.jpg", 2],
  ["blister-unitario-escuridao-absoluta", "Blister Unitário Escuridão Absoluta", "pokemon-tcg", 13, "Booster único.", "assets/produtos/bunicoescabs.jpg", 1],
  ["bleach-remix-vol-2", "Bleach Remix Vol. 2", "mangas", 45, "Usado.", "assets/produtos/bleach2.jpg", 1],
  ["bleach-remix-vol-3", "Bleach Remix Vol. 3", "mangas", 45, "Usado.", "assets/produtos/bleach3.jpg", 1],
  ["bleach-remix-vol-4", "Bleach Remix Vol. 4", "mangas", 45, "Usado.", "assets/produtos/bleach4.jpg", 1],
  ["bleach-remix-vol-5", "Bleach Remix Vol. 5", "mangas", 45, "Usado.", "assets/produtos/bleach5.jpg", 1],
  ["radiant-vol-14", "Radiant Vol. 14", "mangas", 27, "Usado.", "assets/produtos/radiand14.jpg", 1],
  ["vagabond-vol-1", "Vagabond Vol. 1", "mangas", 36.5, "Novo.", "assets/produtos/vagabond1.jpg", 1],
  ["gantz-vol-3", "Gantz Vol. 3", "mangas", 27, "Novo.", "assets/produtos/gantz3.jpg", 1],
  ["gantz-vol-4", "Gantz Vol. 4", "mangas", 27, "Novo.", "assets/produtos/gantz4.jpg", 1],
  ["noragami-vol-23", "Noragami Vol. 23", "mangas", 22.99, "Usado.", "assets/produtos/noragami23.jpg", 1],
  ["sleeves-central-100un", "Sleeves Central (100un)", "acessorios", 23, "Tamanho padrão para cartas TCG.", "assets/produtos/sleevecentral.jpg", 16]
];

async function initializeDatabase() {
  await database.query(`
    CREATE TABLE IF NOT EXISTS users (
      id BIGSERIAL PRIMARY KEY, name TEXT NOT NULL, cpf TEXT NOT NULL UNIQUE,
      cep TEXT NOT NULL, street TEXT NOT NULL, neighborhood TEXT NOT NULL,
      number TEXT NOT NULL, complement TEXT NOT NULL DEFAULT '', password_hash TEXT NOT NULL,
      role TEXT NOT NULL DEFAULT 'customer', created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
    CREATE TABLE IF NOT EXISTS products (
      id TEXT PRIMARY KEY, name TEXT NOT NULL, category TEXT NOT NULL,
      price NUMERIC(10, 2) NOT NULL CHECK (price >= 0), description TEXT NOT NULL DEFAULT '',
      image TEXT, stock INTEGER NOT NULL DEFAULT 0 CHECK (stock >= 0),
      is_preorder BOOLEAN NOT NULL DEFAULT FALSE, card_condition TEXT, active BOOLEAN NOT NULL DEFAULT TRUE
    );
    ALTER TABLE products ADD COLUMN IF NOT EXISTS is_preorder BOOLEAN NOT NULL DEFAULT FALSE;
    ALTER TABLE products ADD COLUMN IF NOT EXISTS card_condition TEXT;
    CREATE TABLE IF NOT EXISTS orders (
      id BIGSERIAL PRIMARY KEY, user_id BIGINT NOT NULL REFERENCES users(id),
      delivery TEXT NOT NULL CHECK (delivery IN ('pickup', 'shipping')),
      total NUMERIC(10, 2) NOT NULL, coupon_code TEXT, discount_amount NUMERIC(10, 2) NOT NULL DEFAULT 0,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
    ALTER TABLE orders ADD COLUMN IF NOT EXISTS coupon_code TEXT;
    ALTER TABLE orders ADD COLUMN IF NOT EXISTS discount_amount NUMERIC(10, 2) NOT NULL DEFAULT 0;
    ALTER TABLE orders ALTER COLUMN user_id DROP NOT NULL;
    ALTER TABLE users ADD COLUMN IF NOT EXISTS must_change_password BOOLEAN NOT NULL DEFAULT FALSE;
    ALTER TABLE users ADD COLUMN IF NOT EXISTS password_reset_at TIMESTAMPTZ;
    ALTER TABLE orders ADD COLUMN IF NOT EXISTS guest_name TEXT;
    ALTER TABLE orders ADD COLUMN IF NOT EXISTS guest_phone TEXT;
    ALTER TABLE orders ADD COLUMN IF NOT EXISTS status TEXT NOT NULL DEFAULT 'novo';
    ALTER TABLE orders ADD COLUMN IF NOT EXISTS status_updated_at TIMESTAMPTZ;
    CREATE TABLE IF NOT EXISTS order_items (
      id BIGSERIAL PRIMARY KEY, order_id BIGINT NOT NULL REFERENCES orders(id),
      product_id TEXT NOT NULL, product_name TEXT NOT NULL, quantity INTEGER NOT NULL, unit_price NUMERIC(10, 2) NOT NULL
    );
    CREATE TABLE IF NOT EXISTS sessions (
      token_hash TEXT PRIMARY KEY, user_id BIGINT NOT NULL REFERENCES users(id), expires_at TIMESTAMPTZ NOT NULL
    );
    CREATE TABLE IF NOT EXISTS coupons (
      code TEXT PRIMARY KEY, percent_off NUMERIC(5, 4) NOT NULL CHECK (percent_off > 0 AND percent_off <= 1),
      description TEXT NOT NULL DEFAULT '', single_use BOOLEAN NOT NULL DEFAULT FALSE, active BOOLEAN NOT NULL DEFAULT TRUE,
      starts_at TIMESTAMPTZ NOT NULL, expires_at TIMESTAMPTZ
    );
    ALTER TABLE coupons ADD COLUMN IF NOT EXISTS description TEXT NOT NULL DEFAULT '';
    ALTER TABLE coupons ADD COLUMN IF NOT EXISTS single_use BOOLEAN NOT NULL DEFAULT FALSE;
    ALTER TABLE coupons ADD COLUMN IF NOT EXISTS active BOOLEAN NOT NULL DEFAULT TRUE;
    ALTER TABLE coupons ALTER COLUMN expires_at DROP NOT NULL;
    CREATE TABLE IF NOT EXISTS coupon_redemptions (
      coupon_code TEXT NOT NULL REFERENCES coupons(code), user_id BIGINT NOT NULL REFERENCES users(id),
      order_id BIGINT NOT NULL UNIQUE REFERENCES orders(id), redeemed_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      PRIMARY KEY (coupon_code, user_id)
    );
    CREATE TABLE IF NOT EXISTS stock_alerts (
      id BIGSERIAL PRIMARY KEY, product_id TEXT NOT NULL REFERENCES products(id) ON DELETE CASCADE,
      name TEXT NOT NULL, phone TEXT NOT NULL, created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(), notified_at TIMESTAMPTZ
    );
    CREATE UNIQUE INDEX IF NOT EXISTS stock_alerts_pending_unique ON stock_alerts (product_id, phone) WHERE notified_at IS NULL;
  `);
  await database.query("ALTER TABLE products ADD COLUMN IF NOT EXISTS is_preorder BOOLEAN NOT NULL DEFAULT FALSE");
  await database.query("UPDATE coupons SET percent_off = 0.10, description = '10% de desconto, uso único por conta, sem data de validade.', single_use = TRUE, starts_at = NOW(), expires_at = NULL WHERE code = 'SUSTO10'");
  await database.query("INSERT INTO coupons (code, percent_off, description, single_use, starts_at, expires_at) VALUES ('SUSTO10', 0.10, '10% de desconto, uso único por conta, sem data de validade.', TRUE, NOW(), NULL) ON CONFLICT (code) DO NOTHING");
  await database.query(`INSERT INTO coupons (code, percent_off, description, single_use, starts_at, expires_at) VALUES
    ('GRENIN10', 0.10, '10% de desconto.', FALSE, NOW(), NULL),
    ('BEMVINDO5', 0.05, '5% de desconto de boas-vindas.', FALSE, NOW(), NULL),
    ('MESTREDASEMANA', 0.15, '15% de desconto.', FALSE, NOW(), NULL),
    ('TREINADOR10', 0.10, '10% de desconto.', FALSE, NOW(), NULL)
    ON CONFLICT (code) DO NOTHING`);
  if (process.env.ADMIN_CPF) await database.query("UPDATE users SET role = 'admin' WHERE cpf = $1", [process.env.ADMIN_CPF.replace(/\D/g, "")]);
  for (const product of products) {
    await database.query(`INSERT INTO products (id, name, category, price, description, image, stock)
      VALUES ($1, $2, $3, $4, $5, $6, $7) ON CONFLICT (id) DO NOTHING`, product);
  }
}

const app = express();
app.use((request, response, next) => {
  const origin = request.get("origin");
  const allowedOrigins = ["http://localhost:8000", "http://127.0.0.1:8000", process.env.FRONTEND_ORIGIN].filter(Boolean);
  if (allowedOrigins.includes(origin)) {
    response.setHeader("Access-Control-Allow-Origin", origin);
    response.setHeader("Access-Control-Allow-Headers", "Content-Type, Authorization");
    response.setHeader("Access-Control-Allow-Methods", "GET, POST, PATCH, DELETE, OPTIONS");
  }
  if (request.method === "OPTIONS") return response.sendStatus(204);
  next();
});
// Fotos do painel chegam em base64 e precisam de um limite maior que o resto da API.
const smallJson = express.json({ limit: "100kb" });
const imageJson = express.json({ limit: "5mb" });
app.use((request, response, next) => (request.path === "/api/admin/images" ? imageJson : smallJson)(request, response, next));
app.use(express.static(__dirname, { setHeaders: (response) => response.setHeader("Cache-Control", "no-store") }));

function normalizeCpf(value) { return String(value || "").replace(/\D/g, ""); }
function hashPassword(password, salt = crypto.randomBytes(16).toString("hex")) {
  return new Promise((resolve, reject) => crypto.scrypt(password, salt, 64, (error, key) => error ? reject(error) : resolve(`${salt}:${key.toString("hex")}`)));
}
function verifyPassword(password, stored) {
  const [salt, key] = stored.split(":");
  return new Promise((resolve, reject) => crypto.scrypt(password, salt, 64, (error, derivedKey) => {
    if (error) return reject(error);
    resolve(crypto.timingSafeEqual(Buffer.from(key, "hex"), derivedKey));
  }));
}
function publicUser(user) {
  return { id: user.id, name: user.name, cpf: user.cpf, cep: user.cep, street: user.street, neighborhood: user.neighborhood, number: user.number, complement: user.complement, isAdmin: user.role === "admin", mustChangePassword: user.must_change_password === true };
}
// Recuperação de senha (mesmas regras da Edge Function): senha temporária válida por 24 horas.
const TEMP_PASSWORD_HOURS = 24;
function temporaryPassword() {
  const alphabet = "abcdefghjkmnpqrstuvwxyz23456789";
  const chars = Array.from(crypto.randomBytes(8), (byte) => alphabet[byte % alphabet.length]).join("");
  return `${chars.slice(0, 4)}-${chars.slice(4)}`;
}
function temporaryPasswordExpired(user) {
  if (user.must_change_password !== true || !user.password_reset_at) return false;
  return Date.now() - new Date(user.password_reset_at).getTime() > TEMP_PASSWORD_HOURS * 3600000;
}
async function createSession(userId) {
  const token = crypto.randomBytes(32).toString("hex");
  const tokenHash = crypto.createHash("sha256").update(token).digest("hex");
  await database.query("INSERT INTO sessions (token_hash, user_id, expires_at) VALUES ($1, $2, NOW() + INTERVAL '30 days')", [tokenHash, userId]);
  return token;
}
async function auth(request, response, next) {
  try {
    const token = request.get("authorization")?.replace(/^Bearer\s+/i, "");
    if (!token) return response.status(401).json({ error: "Faça login para continuar." });
    const tokenHash = crypto.createHash("sha256").update(token).digest("hex");
    const result = await database.query("SELECT u.* FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.token_hash = $1 AND s.expires_at > NOW()", [tokenHash]);
    if (!result.rows[0]) return response.status(401).json({ error: "Sessão expirada. Faça login novamente." });
    request.user = result.rows[0];
    next();
  } catch (error) { next(error); }
}
function optionalAuth(request, response, next) {
  if (!request.get("authorization")) return next();
  return auth(request, response, next);
}
function adminAuth(request, response, next) {
  auth(request, response, () => request.user.role === "admin" ? next() : response.status(403).json({ error: "Acesso restrito ao administrador." }));
}
function validateCustomer(body) {
  return ["name", "cpf", "cep", "street", "neighborhood", "number"].every((field) => String(body[field] || "").trim()) && normalizeCpf(body.cpf).length === 11;
}

app.get("/api/products", async (request, response, next) => {
  try { response.json((await database.query("SELECT id, name, category, price::float8 AS price, description AS desc, image, stock, is_preorder, card_condition AS condition FROM products WHERE active = TRUE ORDER BY id")).rows); } catch (error) { next(error); }
});
app.get("/api/admin/products", adminAuth, async (request, response, next) => {
  try { response.json((await database.query("SELECT id, name, category, price::float8 AS price, description AS desc, image, stock, is_preorder, active, card_condition AS condition FROM products ORDER BY id")).rows); } catch (error) { next(error); }
});
app.patch("/api/admin/products/:id", adminAuth, async (request, response, next) => {
  const { name, category, price, stock, desc, image, is_preorder, active, condition } = request.body;
  if (!Number.isFinite(Number(price)) || Number(price) < 0 || !Number.isInteger(Number(stock)) || Number(stock) < 0) return response.status(400).json({ error: "Preço ou estoque inválido." });
  if (!String(name || "").trim() || !category || (category === "cartas" && !cardConditions.has(condition))) return response.status(400).json({ error: "Revise o nome, a categoria e a conservação da carta." });
  try {
    const result = await database.query("UPDATE products SET name = $1, category = $2, price = $3, stock = $4, description = $5, image = $6, is_preorder = $7, active = $8, card_condition = $9 WHERE id = $10", [String(name).trim(), category, Number(price), Number(stock), String(desc || "").trim(), String(image || "").trim() || null, is_preorder === true, active === true, category === "cartas" ? condition : null, request.params.id]);
    if (!result.rowCount) return response.status(404).json({ error: "Produto não encontrado." });
    response.json({ success: true });
  } catch (error) { next(error); }
});
app.post("/api/admin/products", adminAuth, async (request, response, next) => {
  const { id, name, category, price, desc, image, stock, is_preorder, condition } = request.body;
  if (!id || !name || !category || !Number.isFinite(Number(price)) || Number(price) < 0 || !Number.isInteger(Number(stock)) || Number(stock) < 0) return response.status(400).json({ error: "Preencha os dados do produto corretamente." });
  if (category === "cartas" && !cardConditions.has(condition)) return response.status(400).json({ error: "Selecione a conservação da carta." });
  try {
    await database.query("INSERT INTO products (id, name, category, price, description, image, stock, is_preorder, active, card_condition) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, TRUE, $9)", [id, name.trim(), category, Number(price), String(desc || "").trim(), String(image || "").trim() || null, Number(stock), is_preorder === true, category === "cartas" ? condition : null]);
    response.status(201).json({ success: true });
  } catch (error) { response.status(error.code === "23505" ? 409 : 400).json({ error: error.code === "23505" ? "Já existe um produto com esse ID." : "Não foi possível adicionar o produto." }); }
});
app.delete("/api/admin/products/:id", adminAuth, async (request, response, next) => {
  try {
    const result = await database.query("UPDATE products SET active = FALSE WHERE id = $1", [request.params.id]);
    if (!result.rowCount) return response.status(404).json({ error: "Produto não encontrado." });
    response.json({ success: true });
  } catch (error) { next(error); }
});
app.get("/api/admin/coupons", adminAuth, async (request, response, next) => {
  try {
    const result = await database.query(`SELECT c.code, c.percent_off::float8 AS percent, c.description, c.single_use, c.active, c.starts_at, c.expires_at,
      (SELECT COUNT(*)::integer FROM coupon_redemptions r WHERE r.coupon_code = c.code) AS redemption_count
      FROM coupons c ORDER BY c.code`);
    response.json(result.rows);
  } catch (error) { next(error); }
});
app.get("/api/admin/inventory-value", adminAuth, async (request, response, next) => {
  try {
    const result = await database.query("SELECT COALESCE(SUM(price * stock), 0)::float8 AS inventory_value FROM products");
    response.json({ inventoryValue: Number(result.rows[0].inventory_value) });
  } catch (error) { next(error); }
});
app.post("/api/admin/coupons", adminAuth, async (request, response) => {
  const code = String(request.body.code || "").trim().toUpperCase();
  const percent = Number(request.body.percent);
  const description = String(request.body.description || "").trim();
  const expiryInput = String(request.body.expiresAt || "").trim();
  const expiryTime = expiryInput ? new Date(expiryInput).getTime() : null;
  if (!/^[A-Z0-9_-]{3,32}$/.test(code) || !Number.isFinite(percent) || percent <= 0 || percent > 100 || !description || (expiryInput && (!Number.isFinite(expiryTime) || expiryTime <= Date.now()))) return response.status(400).json({ error: "Informe código, desconto, benefício e uma validade futura válida." });
  try {
    await database.query("INSERT INTO coupons (code, percent_off, description, single_use, starts_at, expires_at, active) VALUES ($1, $2, $3, $4, NOW(), $5, TRUE)", [code, percent / 100, description, request.body.singleUse === true, expiryTime === null ? null : new Date(expiryTime).toISOString()]);
    response.status(201).json({ success: true });
  } catch (error) {
    response.status(error.code === "23505" ? 409 : 400).json({ error: error.code === "23505" ? "Já existe um cupom com esse código." : "Não foi possível criar o cupom." });
  }
});
app.patch("/api/admin/coupons/:code", adminAuth, async (request, response, next) => {
  if (typeof request.body.active !== "boolean") return response.status(400).json({ error: "Estado do cupom inválido." });
  try {
    const result = await database.query("UPDATE coupons SET active = $1 WHERE code = $2", [request.body.active, request.params.code.toUpperCase()]);
    if (!result.rowCount) return response.status(404).json({ error: "Cupom não encontrado." });
    response.json({ success: true });
  } catch (error) { next(error); }
});
app.delete("/api/admin/coupons/:code", adminAuth, async (request, response, next) => {
  try {
    const result = await database.query("DELETE FROM coupons WHERE code = $1", [request.params.code.toUpperCase()]);
    if (!result.rowCount) return response.status(404).json({ error: "Cupom não encontrado." });
    response.json({ success: true });
  } catch (error) {
    if (error.code === "23503") return response.status(409).json({ error: "Este cupom já foi utilizado e não pode ser removido. Desative-o para impedir novos usos." });
    next(error);
  }
});

// Bloqueia o CPF por alguns minutos depois de várias senhas erradas seguidas.
const MIN_PASSWORD_LENGTH = 8;
const MAX_LOGIN_FAILURES = 5;
const LOGIN_LOCK_MS = 15 * 60 * 1000;
const loginFailures = new Map();
function recentFailures(cpf) {
  const now = Date.now();
  const failures = (loginFailures.get(cpf) || []).filter((time) => now - time < LOGIN_LOCK_MS);
  if (failures.length) loginFailures.set(cpf, failures); else loginFailures.delete(cpf);
  return failures;
}
app.post("/api/auth/register", async (request, response) => {
  if (!validateCustomer(request.body) || String(request.body.password || "").length < MIN_PASSWORD_LENGTH) return response.status(400).json({ error: `Preencha os dados obrigatórios e uma senha de pelo menos ${MIN_PASSWORD_LENGTH} caracteres.` });
  const data = request.body;
  try {
    const passwordHash = await hashPassword(data.password);
    const result = await database.query(`INSERT INTO users (name, cpf, cep, street, neighborhood, number, complement, password_hash)
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8) RETURNING *`, [data.name.trim(), normalizeCpf(data.cpf), data.cep.trim(), data.street.trim(), data.neighborhood.trim(), data.number.trim(), String(data.complement || "").trim(), passwordHash]);
    response.status(201).json({ user: publicUser(result.rows[0]), token: await createSession(result.rows[0].id) });
  } catch (error) { response.status(error.code === "23505" ? 409 : 500).json({ error: error.code === "23505" ? "Este CPF já possui uma conta." : "Não foi possível criar a conta." }); }
});
app.post("/api/auth/login", async (request, response) => {
  try {
    const cpf = normalizeCpf(request.body.cpf);
    if (recentFailures(cpf).length >= MAX_LOGIN_FAILURES) return response.status(429).json({ error: "Muitas tentativas erradas. Aguarde 15 minutos e tente novamente." });
    const result = await database.query("SELECT * FROM users WHERE cpf = $1", [cpf]);
    const user = result.rows[0];
    if (!user || !(await verifyPassword(String(request.body.password || ""), user.password_hash))) {
      loginFailures.set(cpf, [...recentFailures(cpf), Date.now()]);
      return response.status(401).json({ error: "CPF ou senha não encontrados." });
    }
    loginFailures.delete(cpf);
    if (temporaryPasswordExpired(user)) return response.status(401).json({ error: "Sua senha temporária expirou. Peça uma nova pelo WhatsApp da loja." });
    response.json({ user: publicUser(user), token: await createSession(user.id) });
  } catch (error) { response.status(500).json({ error: "Não foi possível fazer login." }); }
});
app.get("/api/me", auth, (request, response) => response.json({ user: publicUser(request.user) }));
app.post("/api/me/password", auth, async (request, response, next) => {
  try {
    const currentPassword = String(request.body.currentPassword || "");
    const newPassword = String(request.body.newPassword || "");
    if (!(await verifyPassword(currentPassword, request.user.password_hash))) return response.status(400).json({ error: "A senha atual não confere." });
    if (newPassword.length < MIN_PASSWORD_LENGTH) return response.status(400).json({ error: `A nova senha precisa ter pelo menos ${MIN_PASSWORD_LENGTH} caracteres.` });
    if (newPassword === currentPassword) return response.status(400).json({ error: "A nova senha precisa ser diferente da atual." });
    const updated = await database.query("UPDATE users SET password_hash = $1, must_change_password = FALSE, password_reset_at = NULL WHERE id = $2 RETURNING *", [await hashPassword(newPassword), request.user.id]);
    const currentToken = request.get("authorization")?.replace(/^Bearer\s+/i, "") || "";
    await database.query("DELETE FROM sessions WHERE user_id = $1 AND token_hash <> $2", [request.user.id, crypto.createHash("sha256").update(currentToken).digest("hex")]);
    response.json({ user: publicUser(updated.rows[0]) });
  } catch (error) { next(error); }
});
app.get("/api/admin/users", adminAuth, async (request, response, next) => {
  try {
    const cpf = normalizeCpf(request.query.cpf);
    if (cpf.length !== 11) return response.status(400).json({ error: "Digite o CPF com 11 números." });
    const result = await database.query("SELECT id, name, cpf, cep, street, number, neighborhood, complement, role, created_at, must_change_password, password_reset_at FROM users WHERE cpf = $1", [cpf]);
    if (!result.rows[0]) return response.status(404).json({ error: "Nenhuma conta encontrada com esse CPF." });
    response.json(result.rows[0]);
  } catch (error) { next(error); }
});
app.post("/api/admin/users/:id/reset-password", adminAuth, async (request, response, next) => {
  try {
    const result = await database.query("SELECT id, name, cpf, role FROM users WHERE id = $1", [Number(request.params.id) || 0]);
    const customer = result.rows[0];
    if (!customer) return response.status(404).json({ error: "Conta não encontrada." });
    if (customer.role === "admin") return response.status(403).json({ error: "A senha de um administrador não pode ser redefinida pelo painel." });
    const password = temporaryPassword();
    await database.query("UPDATE users SET password_hash = $1, must_change_password = TRUE, password_reset_at = NOW() WHERE id = $2", [await hashPassword(password), customer.id]);
    await database.query("DELETE FROM sessions WHERE user_id = $1", [customer.id]);
    loginFailures.delete(customer.cpf);
    response.json({ temporaryPassword: password, name: customer.name, expiresInHours: TEMP_PASSWORD_HOURS });
  } catch (error) { next(error); }
});
app.get("/api/orders", auth, async (request, response, next) => {
  try {
    const orders = (await database.query("SELECT id, delivery, total, status, TO_CHAR(created_at AT TIME ZONE 'America/Sao_Paulo', 'DD/MM/YYYY') AS date FROM orders WHERE user_id = $1 ORDER BY id DESC", [request.user.id])).rows;
    const items = orders.length ? (await database.query("SELECT order_id, product_name AS name, quantity FROM order_items WHERE order_id = ANY($1::bigint[])", [orders.map((order) => order.id)])).rows : [];
    response.json(orders.map((order) => ({ ...order, total: Number(order.total), items: items.filter((item) => String(item.order_id) === String(order.id)) })));
  } catch (error) { next(error); }
});
app.get("/api/coupons/:code", optionalAuth, async (request, response, next) => {
  try {
    const result = await database.query(`
      SELECT c.code, c.percent_off, c.description, c.single_use, c.starts_at <= NOW() AS started, c.active,
        (c.expires_at IS NULL OR c.expires_at > NOW()) AS unexpired
      FROM coupons c WHERE c.code = $1
    `, [request.params.code.trim().toUpperCase()]);
    const coupon = result.rows[0];
    if (!coupon) return response.status(404).json({ error: "Cupom inválido." });
    if (!coupon.started || !coupon.active || !coupon.unexpired) return response.status(400).json({ error: "Este cupom expirou ou ainda não está disponível." });
    if (coupon.single_use && request.user) {
      const redemption = await database.query("SELECT 1 FROM coupon_redemptions WHERE coupon_code = $1 AND user_id = $2", [coupon.code, request.user.id]);
      if (redemption.rowCount) return response.status(409).json({ error: "Este cupom já foi utilizado nesta conta." });
    }
    response.json({ code: coupon.code, percent: Number(coupon.percent_off), description: coupon.description, singleUse: coupon.single_use });
  } catch (error) { next(error); }
});
// Cria o pedido para um cliente com conta (user) ou sem cadastro (guest: { name, phone }, só retirada).
// Mesmas regras de supabase/migrations/009_guest_checkout.sql.
async function placeOrder(request, response, user, guest) {
  const { delivery, items } = request.body;
  const couponCode = typeof request.body.couponCode === "string" ? request.body.couponCode.trim().toUpperCase() : "";
  if (!["pickup", "shipping"].includes(delivery) || !Array.isArray(items) || items.length === 0) return response.status(400).json({ error: "Pedido inválido." });
  const client = await database.connect();
  try {
    await client.query("BEGIN");
    if (guest) {
      if (guest.name.length < 3 || guest.name.length > 80) throw new Error("Informe seu nome.");
      if (guest.phone.length < 10 || guest.phone.length > 13) throw new Error("Informe um WhatsApp válido com DDD.");
      if (delivery !== "pickup") throw new Error("Para envio, entre ou crie sua conta para informarmos o endereço.");
      const recent = await client.query("SELECT COUNT(*)::int AS total FROM orders WHERE user_id IS NULL AND guest_phone = $1 AND created_at > NOW() - INTERVAL '1 day'", [guest.phone]);
      if (recent.rows[0].total >= 3) throw new Error("Você já fez 3 pedidos sem cadastro hoje. Fale com a gente pelo WhatsApp.");
    }
    const normalizedItems = [];
    let total = 0;
    for (const item of items) {
      const result = await client.query("SELECT id, name, price, stock, is_preorder FROM products WHERE id = $1 AND active = TRUE FOR UPDATE", [item.id]);
      const product = result.rows[0];
      const quantity = Number(item.quantity);
      if (!product || !Number.isInteger(quantity) || quantity < 1) throw new Error("Produto sem estoque ou quantidade inválida.");
      if (quantity > product.stock) throw new Error("Produto sem estoque ou quantidade inválida.");
      normalizedItems.push({ ...product, quantity });
      total += Number(product.price) * quantity;
    }
    let discount = 0;
    let couponSingleUse = false;
    if (couponCode) {
      const result = await client.query(`
        SELECT percent_off, single_use, starts_at <= NOW() AS started, active,
          (expires_at IS NULL OR expires_at > NOW()) AS unexpired
        FROM coupons WHERE code = $1 FOR UPDATE
      `, [couponCode]);
      const coupon = result.rows[0];
      if (!coupon) throw new Error("Cupom inválido.");
      if (!coupon.started || !coupon.active || !coupon.unexpired) throw new Error("Este cupom expirou ou ainda não está disponível.");
      couponSingleUse = coupon.single_use;
      if (coupon.single_use && !user) throw new Error("Este cupom é de uso único por conta. Entre ou crie sua conta para usá-lo.");
      if (coupon.single_use) {
        const redemption = await client.query("SELECT 1 FROM coupon_redemptions WHERE coupon_code = $1 AND user_id = $2", [couponCode, user.id]);
        if (redemption.rowCount) throw new Error("Este cupom já foi utilizado nesta conta.");
      }
      const discountResult = await client.query("SELECT ROUND($1::numeric * $2::numeric, 2)::float8 AS discount", [total, coupon.percent_off]);
      discount = discountResult.rows[0].discount;
    }
    const order = await client.query(
      "INSERT INTO orders (user_id, delivery, total, coupon_code, discount_amount, guest_name, guest_phone) VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING id",
      [user ? user.id : null, delivery, total - discount, couponCode || null, discount, guest ? guest.name : null, guest ? guest.phone : null]
    );
    if (couponCode && couponSingleUse) {
      await client.query("INSERT INTO coupon_redemptions (coupon_code, user_id, order_id) VALUES ($1, $2, $3)", [couponCode, user.id, order.rows[0].id]);
    }
    for (const item of normalizedItems) {
      await client.query("INSERT INTO order_items (order_id, product_id, product_name, quantity, unit_price) VALUES ($1, $2, $3, $4, $5)", [order.rows[0].id, item.id, item.name, item.quantity, item.price]);
      await client.query("UPDATE products SET stock = stock - $1 WHERE id = $2", [item.quantity, item.id]);
    }
    await client.query("COMMIT");
    response.status(201).json({ orderId: order.rows[0].id });
  } catch (error) {
    await client.query("ROLLBACK");
    response.status(400).json({ error: error.message });
  } finally { client.release(); }
}
// ---------- Status do pedido ----------
const ORDER_STATUSES = ["novo", "separando", "pronto", "enviado", "entregue", "cancelado"];
app.get("/api/admin/orders", adminAuth, async (request, response, next) => {
  try {
    const status = String(request.query.status || "");
    const where = status === "open" ? "WHERE o.status IN ('novo', 'separando', 'pronto')" : ORDER_STATUSES.includes(status) ? "WHERE o.status = $1" : "";
    const params = ORDER_STATUSES.includes(status) ? [status] : [];
    const orders = (await database.query(`SELECT o.id, o.delivery, o.total, o.status, o.coupon_code, o.discount_amount, o.created_at, o.guest_name, o.guest_phone,
        CASE WHEN u.id IS NULL THEN NULL ELSE json_build_object('name', u.name, 'cpf', u.cpf, 'cep', u.cep, 'street', u.street, 'number', u.number, 'neighborhood', u.neighborhood, 'complement', u.complement) END AS users
      FROM orders o LEFT JOIN users u ON u.id = o.user_id ${where} ORDER BY o.id DESC LIMIT 100`, params)).rows;
    const items = orders.length ? (await database.query("SELECT order_id, product_name AS name, quantity, unit_price FROM order_items WHERE order_id = ANY($1::bigint[])", [orders.map((order) => order.id)])).rows : [];
    const newCount = Number((await database.query("SELECT COUNT(*) FROM orders WHERE status = 'novo'")).rows[0].count);
    response.json({ newCount, orders: orders.map((order) => ({ ...order, total: Number(order.total), discount_amount: Number(order.discount_amount || 0), order_items: items.filter((item) => String(item.order_id) === String(order.id)).map((item) => ({ name: item.name, quantity: item.quantity, unit_price: Number(item.unit_price) })) })) });
  } catch (error) { next(error); }
});
app.patch("/api/admin/orders/:id", adminAuth, async (request, response, next) => {
  const status = String(request.body.status || "");
  if (!ORDER_STATUSES.includes(status)) return response.status(400).json({ error: "Status inválido." });
  const client = await database.connect();
  try {
    await client.query("BEGIN");
    const current = (await client.query("SELECT status FROM orders WHERE id = $1 FOR UPDATE", [Number(request.params.id) || 0])).rows[0];
    if (!current) throw new Error("Pedido não encontrado.");
    if (current.status === "cancelado") throw new Error("Este pedido já foi cancelado e não pode mudar de status.");
    if (current.status !== status) {
      if (status === "cancelado") {
        await client.query("UPDATE products p SET stock = p.stock + i.quantity FROM (SELECT product_id, SUM(quantity) AS quantity FROM order_items WHERE order_id = $1 GROUP BY product_id) i WHERE p.id = i.product_id", [request.params.id]);
        await client.query("DELETE FROM coupon_redemptions WHERE order_id = $1", [request.params.id]);
      }
      await client.query("UPDATE orders SET status = $1, status_updated_at = NOW() WHERE id = $2", [status, request.params.id]);
    }
    await client.query("COMMIT");
    response.json({ status });
  } catch (error) {
    await client.query("ROLLBACK");
    response.status(400).json({ error: error.message });
  } finally { client.release(); }
});

// ---------- Me avise quando chegar ----------
app.post("/api/stock-alerts", async (request, response, next) => {
  try {
    const productId = String(request.body.productId || "").slice(0, 80);
    const name = String(request.body.name || "").trim().replace(/\s+/g, " ").slice(0, 80);
    const phone = String(request.body.phone || "").replace(/\D/g, "").slice(0, 13);
    if (name.length < 2) return response.status(400).json({ error: "Digite seu nome." });
    if (phone.length < 10) return response.status(400).json({ error: "Digite um WhatsApp com DDD." });
    const product = (await database.query("SELECT stock, active FROM products WHERE id = $1", [productId])).rows[0];
    if (!product || !product.active) return response.status(404).json({ error: "Produto não encontrado." });
    if (Number(product.stock) > 0) return response.status(400).json({ error: "Este produto já está disponível. É só adicionar ao carrinho!" });
    const counts = (await database.query("SELECT COUNT(*) FILTER (WHERE phone = $1 AND created_at > NOW() - INTERVAL '1 day') AS phone_count, COUNT(*) FILTER (WHERE created_at > NOW() - INTERVAL '1 hour') AS hour_count FROM stock_alerts", [phone])).rows[0];
    if (Number(counts.phone_count) >= 10 || Number(counts.hour_count) >= 60) return response.status(429).json({ error: "Muitos pedidos de aviso agora. Tente de novo mais tarde ou fale com a gente pelo WhatsApp." });
    await database.query("INSERT INTO stock_alerts (product_id, name, phone) VALUES ($1, $2, $3) ON CONFLICT DO NOTHING", [productId, name, phone]);
    response.status(201).json({ success: true });
  } catch (error) { next(error); }
});
app.get("/api/admin/stock-alerts", adminAuth, async (request, response, next) => {
  try {
    const rows = (await database.query("SELECT a.id, a.name, a.phone, a.created_at, a.product_id, json_build_object('name', p.name, 'stock', p.stock) AS products FROM stock_alerts a JOIN products p ON p.id = a.product_id WHERE a.notified_at IS NULL ORDER BY a.created_at")).rows;
    response.json(rows);
  } catch (error) { next(error); }
});
app.post("/api/admin/stock-alerts/:id/notified", adminAuth, async (request, response, next) => {
  try { await database.query("UPDATE stock_alerts SET notified_at = NOW() WHERE id = $1", [Number(request.params.id) || 0]); response.json({ success: true }); } catch (error) { next(error); }
});
app.delete("/api/admin/stock-alerts/:id", adminAuth, async (request, response, next) => {
  try { await database.query("DELETE FROM stock_alerts WHERE id = $1", [Number(request.params.id) || 0]); response.json({ success: true }); } catch (error) { next(error); }
});

// ---------- Foto pelo painel (local: salva em uploads/produtos) ----------
const IMAGE_TYPES = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" };
app.post("/api/admin/images", adminAuth, async (request, response, next) => {
  try {
    const extension = IMAGE_TYPES[String(request.body.contentType || "")];
    if (!extension || typeof request.body.data !== "string") return response.status(400).json({ error: "Envie uma foto JPG, PNG ou WEBP." });
    const bytes = Buffer.from(request.body.data, "base64");
    if (!bytes.length) return response.status(400).json({ error: "Arquivo de imagem inválido." });
    if (bytes.length > 3 * 1024 * 1024) return response.status(400).json({ error: "A foto ficou grande demais (máximo 3 MB)." });
    const folder = path.join(__dirname, "uploads", "produtos");
    await fs.promises.mkdir(folder, { recursive: true });
    const fileName = `${Date.now()}-${crypto.randomBytes(4).toString("hex")}.${extension}`;
    await fs.promises.writeFile(path.join(folder, fileName), bytes);
    response.status(201).json({ url: `uploads/produtos/${fileName}` });
  } catch (error) { next(error); }
});

app.post("/api/orders", auth, (request, response) => placeOrder(request, response, request.user, null));
app.post("/api/orders/guest", (request, response) => {
  request.body.delivery = "pickup";
  const guest = { name: String(request.body.name || "").trim().slice(0, 80), phone: String(request.body.phone || "").replace(/\D/g, "").slice(0, 13) };
  return placeOrder(request, response, null, guest);
});

app.use((error, request, response, next) => { console.error(error); response.status(500).json({ error: "Erro interno do servidor." }); });
initializeDatabase().then(() => app.listen(PORT, () => console.log(`Grenin Geek Store: http://localhost:${PORT}`))).catch((error) => { console.error("Não foi possível conectar ao Supabase:", error.message); process.exit(1); });
