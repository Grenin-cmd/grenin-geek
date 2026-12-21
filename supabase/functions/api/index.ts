import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const supabase = createClient(
  Deno.env.get("SUPABASE_URL")!,
  Deno.env.get("STORE_SERVICE_ROLE_KEY")!
);
const cardConditions = new Set(["NM", "SP", "MP", "HP", "DMG"]);
// Defina ALLOWED_ORIGINS nos segredos da função (ex: "https://grenin-cmd.github.io,http://localhost:3000")
// para aceitar chamadas só do site da loja. Sem a variável, qualquer origem é aceita.
const allowedOrigins = (Deno.env.get("ALLOWED_ORIGINS") || "").split(",").map((origin) => origin.trim()).filter(Boolean);
const MIN_PASSWORD_LENGTH = 8;
const MAX_LOGIN_FAILURES = 5;
const LOGIN_LOCK_MINUTES = 15;
const TEMP_PASSWORD_HOURS = 24;
let corsHeaders: Record<string, string> = {};
function setCors(request: Request) {
  const origin = request.headers.get("Origin") || "";
  const allowOrigin = !allowedOrigins.length ? "*" : allowedOrigins.includes(origin) ? origin : allowedOrigins[0];
  corsHeaders = {
    "Access-Control-Allow-Origin": allowOrigin,
    "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
    "Access-Control-Allow-Methods": "GET, POST, PATCH, DELETE, OPTIONS",
    "Vary": "Origin"
  };
}

function json(data: unknown, status = 200) {
  return new Response(JSON.stringify(data), { status, headers: { ...corsHeaders, "Content-Type": "application/json" } });
}
function safeEqual(a: string, b: string) {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let index = 0; index < a.length; index++) diff |= a.charCodeAt(index) ^ b.charCodeAt(index);
  return diff === 0;
}
function normalizeCpf(value: unknown) { return String(value || "").replace(/\D/g, ""); }
function bytesToBase64(bytes: Uint8Array) { return btoa(String.fromCharCode(...bytes)); }
function base64ToBytes(value: string) { return Uint8Array.from(atob(value), (char) => char.charCodeAt(0)); }
async function passwordHash(password: string, salt = crypto.getRandomValues(new Uint8Array(16))) {
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(password), "PBKDF2", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits({ name: "PBKDF2", salt, iterations: 100000, hash: "SHA-256" }, key, 256);
  return `pbkdf2:100000:${bytesToBase64(salt)}:${bytesToBase64(new Uint8Array(bits))}`;
}
async function verifyPassword(password: string, stored: string) {
  const [, iterations, salt, expected] = stored.split(":");
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(password), "PBKDF2", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits({ name: "PBKDF2", salt: base64ToBytes(salt), iterations: Number(iterations), hash: "SHA-256" }, key, 256);
  return safeEqual(bytesToBase64(new Uint8Array(bits)), expected);
}
async function tokenHash(token: string) {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(token));
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, "0")).join("");
}
function publicUser(user: Record<string, unknown>) {
  return { id: user.id, name: user.name, cpf: user.cpf, cep: user.cep, street: user.street, neighborhood: user.neighborhood, number: user.number, complement: user.complement, isAdmin: user.role === "admin", mustChangePassword: user.must_change_password === true };
}
// Senha temporária fácil de ditar: sem letras/números parecidos (l, 1, o, 0).
function temporaryPassword() {
  const alphabet = "abcdefghjkmnpqrstuvwxyz23456789";
  const bytes = crypto.getRandomValues(new Uint8Array(8));
  const chars = Array.from(bytes, (byte) => alphabet[byte % alphabet.length]).join("");
  return `${chars.slice(0, 4)}-${chars.slice(4)}`;
}
function temporaryPasswordExpired(user: Record<string, unknown>) {
  if (user.must_change_password !== true || !user.password_reset_at) return false;
  return Date.now() - new Date(String(user.password_reset_at)).getTime() > TEMP_PASSWORD_HOURS * 3600000;
}
async function createSession(userId: number) {
  const token = crypto.randomUUID() + crypto.randomUUID();
  const { error } = await supabase.from("sessions").insert({ token_hash: await tokenHash(token), user_id: userId, expires_at: new Date(Date.now() + 30 * 86400000).toISOString() });
  if (error) throw error;
  return token;
}
async function authenticate(request: Request) {
  const token = request.headers.get("Authorization")?.replace(/^Bearer\s+/i, "");
  if (!token) return null;
  const { data } = await supabase.from("sessions").select("user_id, users(*)").eq("token_hash", await tokenHash(token)).gt("expires_at", new Date().toISOString()).maybeSingle();
  return data?.users || null;
}
function route(request: Request) {
  return new URL(request.url).pathname
    .replace(/^\/functions\/v1\/api\/?/, "")
    .replace(/^\/api\/?/, "")
    .replace(/^\/?/, "");
}

Deno.serve(async (request) => {
  setCors(request);
  if (request.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  try {
    const path = route(request);
    const body = request.method === "GET" ? {} : await request.json().catch(() => ({}));

    if (request.method === "GET" && path === "products") {
      const { data, error } = await supabase.from("products").select("id,name,category,price,desc:description,image,stock,is_preorder,condition:card_condition").eq("active", true).order("id");
      if (error) throw error;
      return json(data?.map((product) => ({ ...product, price: Number(product.price) })) || []);
    }

    if (path === "auth/register" && request.method === "POST") {
      const cpf = normalizeCpf(body.cpf);
      if (!body.name || cpf.length !== 11 || !body.cep || !body.street || !body.neighborhood || !body.number || String(body.password || "").length < MIN_PASSWORD_LENGTH) return json({ error: `Preencha os dados obrigatórios e uma senha de pelo menos ${MIN_PASSWORD_LENGTH} caracteres.` }, 400);
      const { data: user, error } = await supabase.from("users").insert({ name: body.name.trim(), cpf, cep: body.cep.trim(), street: body.street.trim(), neighborhood: body.neighborhood.trim(), number: body.number.trim(), complement: String(body.complement || "").trim(), password_hash: await passwordHash(body.password), role: "customer" }).select().single();
      if (error) {
        console.error("REGISTER_ERROR", error);
        return json({ error: error.code === "23505" ? "Este CPF já possui uma conta." : "Não foi possível criar a conta." }, error.code === "23505" ? 409 : 500);
      }
      return json({ user: publicUser(user), token: await createSession(user.id) }, 201);
    }

    if (path === "auth/login" && request.method === "POST") {
      const cpf = normalizeCpf(body.cpf);
      const since = new Date(Date.now() - LOGIN_LOCK_MINUTES * 60000).toISOString();
      const { count: failures, error: attemptsError } = await supabase.from("login_attempts").select("id", { count: "exact", head: true }).eq("cpf", cpf).gt("attempted_at", since);
      // Se a tabela login_attempts ainda não existir (migration 008 não executada), o login segue funcionando sem o bloqueio.
      if (attemptsError) console.error("LOGIN_ATTEMPTS_ERROR", attemptsError);
      if (!attemptsError && (failures || 0) >= MAX_LOGIN_FAILURES) return json({ error: `Muitas tentativas erradas. Aguarde ${LOGIN_LOCK_MINUTES} minutos e tente novamente.` }, 429);
      const { data: user } = await supabase.from("users").select().eq("cpf", cpf).maybeSingle();
      if (!user || !(await verifyPassword(String(body.password || ""), user.password_hash))) {
        await supabase.from("login_attempts").insert({ cpf });
        return json({ error: "CPF ou senha não encontrados." }, 401);
      }
      await supabase.from("login_attempts").delete().eq("cpf", cpf);
      if (temporaryPasswordExpired(user)) return json({ error: "Sua senha temporária expirou. Peça uma nova pelo WhatsApp da loja." }, 401);
      return json({ user: publicUser(user), token: await createSession(user.id) });
    }

    // Compra sem cadastro: só retirada na loja, com nome e WhatsApp. As regras ficam na função do banco.
    if (path === "orders/guest" && request.method === "POST") {
      const items = Array.isArray(body.items) ? body.items.slice(0, 50).map((item: { id?: unknown; quantity?: unknown }) => ({ id: String(item?.id || ""), quantity: Number(item?.quantity) })) : [];
      if (!items.length) return json({ error: "Seu carrinho está vazio." }, 400);
      const { data: orderId, error } = await supabase.rpc("create_store_order", {
        p_user_id: null,
        p_delivery: "pickup",
        p_items: items,
        p_coupon_code: typeof body.couponCode === "string" ? body.couponCode.trim().toUpperCase() || null : null,
        p_guest_name: String(body.name || "").trim().slice(0, 80),
        p_guest_phone: String(body.phone || "").replace(/\D/g, "").slice(0, 13)
      });
      if (error) return json({ error: error.message }, 400);
      return json({ orderId }, 201);
    }

    const user = await authenticate(request);
    if (["me", "orders"].some((item) => path === item || path.startsWith(`${item}/`)) && !user || path.startsWith("admin/") && !user) return json({ error: "Faça login para continuar." }, 401);
    if (path.startsWith("admin/") && user.role !== "admin") return json({ error: "Acesso restrito ao administrador." }, 403);

    if (path === "me" && request.method === "GET") return json({ user: publicUser(user) });
    if (path === "me/password" && request.method === "POST") {
      const currentPassword = String(body.currentPassword || "");
      const newPassword = String(body.newPassword || "");
      if (!(await verifyPassword(currentPassword, user.password_hash))) return json({ error: "A senha atual não confere." }, 400);
      if (newPassword.length < MIN_PASSWORD_LENGTH) return json({ error: `A nova senha precisa ter pelo menos ${MIN_PASSWORD_LENGTH} caracteres.` }, 400);
      if (newPassword === currentPassword) return json({ error: "A nova senha precisa ser diferente da atual." }, 400);
      const { data: updated, error } = await supabase.from("users").update({ password_hash: await passwordHash(newPassword), must_change_password: false, password_reset_at: null }).eq("id", user.id).select().single();
      if (error) throw error;
      // Encerra as outras sessões; a sessão atual continua.
      const currentToken = request.headers.get("Authorization")?.replace(/^Bearer\s+/i, "") || "";
      await supabase.from("sessions").delete().eq("user_id", user.id).neq("token_hash", await tokenHash(currentToken));
      return json({ user: publicUser(updated) });
    }

    if (path === "admin/users" && request.method === "GET") {
      const cpf = normalizeCpf(new URL(request.url).searchParams.get("cpf"));
      if (cpf.length !== 11) return json({ error: "Digite o CPF com 11 números." }, 400);
      const { data: customer, error } = await supabase.from("users").select("id,name,cpf,cep,street,number,neighborhood,complement,role,created_at,must_change_password,password_reset_at").eq("cpf", cpf).maybeSingle();
      if (error) throw error;
      if (!customer) return json({ error: "Nenhuma conta encontrada com esse CPF." }, 404);
      return json(customer);
    }
    const resetUserId = path.match(/^admin\/users\/(\d+)\/reset-password$/)?.[1];
    if (resetUserId && request.method === "POST") {
      const { data: customer, error } = await supabase.from("users").select("id,name,cpf,role").eq("id", Number(resetUserId)).maybeSingle();
      if (error) throw error;
      if (!customer) return json({ error: "Conta não encontrada." }, 404);
      if (customer.role === "admin") return json({ error: "A senha de um administrador não pode ser redefinida pelo painel." }, 403);
      const password = temporaryPassword();
      const { error: updateError } = await supabase.from("users").update({ password_hash: await passwordHash(password), must_change_password: true, password_reset_at: new Date().toISOString() }).eq("id", customer.id);
      if (updateError) throw updateError;
      await supabase.from("sessions").delete().eq("user_id", customer.id);
      await supabase.from("login_attempts").delete().eq("cpf", customer.cpf);
      return json({ temporaryPassword: password, name: customer.name, expiresInHours: TEMP_PASSWORD_HOURS });
    }
    const couponCode = path.match(/^coupons\/([^/]+)$/)?.[1];
    if (couponCode && request.method === "GET") {
      const normalizedCode = decodeURIComponent(couponCode).trim().toUpperCase();
      const { data: coupon, error } = await supabase.from("coupons").select("code,percent_off,description,single_use,active,starts_at,expires_at").eq("code", normalizedCode).maybeSingle();
      if (error) throw error;
      if (!coupon) return json({ error: "Cupom inválido." }, 404);
      const now = Date.now();
      if (!coupon.active || new Date(coupon.starts_at).getTime() > now || (coupon.expires_at && new Date(coupon.expires_at).getTime() <= now)) return json({ error: "Este cupom expirou ou ainda não está disponível." }, 400);
      if (coupon.single_use && user) {
        const { data: redemption, error: redemptionError } = await supabase.from("coupon_redemptions").select("coupon_code").eq("coupon_code", coupon.code).eq("user_id", user.id).maybeSingle();
        if (redemptionError) throw redemptionError;
        if (redemption) return json({ error: "Este cupom já foi utilizado nesta conta." }, 409);
      }
      return json({ code: coupon.code, percent: Number(coupon.percent_off), description: coupon.description, singleUse: coupon.single_use });
    }
    if (path === "orders" && request.method === "GET") {
      const { data: orders, error } = await supabase.from("orders").select("id,delivery,total,created_at,order_items(name:product_name,quantity)").eq("user_id", user.id).order("id", { ascending: false });
      if (error) throw error;
      return json(orders?.map((order) => ({ ...order, total: Number(order.total), date: new Date(order.created_at).toLocaleDateString("pt-BR"), items: order.order_items })) || []);
    }
    if (path === "orders" && request.method === "POST") {
      const { data: orderId, error } = await supabase.rpc("create_store_order", {
        p_user_id: user.id,
        p_delivery: body.delivery,
        p_items: body.items,
        p_coupon_code: typeof body.couponCode === "string" ? body.couponCode.trim().toUpperCase() || null : null
      });
      if (error) return json({ error: error.message }, 400);
      return json({ orderId }, 201);
    }

    if (path === "admin/coupons" && request.method === "GET") {
      const [{ data: coupons, error: couponError }, { data: redemptions, error: redemptionError }] = await Promise.all([
        supabase.from("coupons").select("code,percent_off,description,single_use,active,starts_at,expires_at").order("code"),
        supabase.from("coupon_redemptions").select("coupon_code")
      ]);
      if (couponError) throw couponError;
      if (redemptionError) throw redemptionError;
      const redemptionCounts = (redemptions || []).reduce<Record<string, number>>((counts: Record<string, number>, redemption: { coupon_code: string }) => {
        counts[redemption.coupon_code] = (counts[redemption.coupon_code] || 0) + 1;
        return counts;
      }, {} as Record<string, number>);
      return json((coupons || []).map((coupon: { code: string; percent_off: number; description: string; single_use: boolean; active: boolean; starts_at: string; expires_at: string | null }) => ({ ...coupon, percent: Number(coupon.percent_off), redemption_count: redemptionCounts[coupon.code] || 0 })));
    }
    if (path === "admin/inventory-value" && request.method === "GET") {
      const { data, error } = await supabase.from("products").select("price,stock");
      if (error) throw error;
      const inventoryValue = (data || []).reduce<number>((total: number, product: { price: number; stock: number }) => total + Number(product.price) * Number(product.stock), 0);
      return json({ inventoryValue });
    }
    if (path === "admin/coupons" && request.method === "POST") {
      const code = String(body.code || "").trim().toUpperCase();
      const percent = Number(body.percent);
      const description = String(body.description || "").trim();
      const expiryInput = String(body.expiresAt || "").trim();
      const expiryTime = expiryInput ? new Date(expiryInput).getTime() : null;
      if (!/^[A-Z0-9_-]{3,32}$/.test(code) || !Number.isFinite(percent) || percent <= 0 || percent > 100 || !description || (expiryInput && (expiryTime === null || !Number.isFinite(expiryTime) || expiryTime <= Date.now()))) return json({ error: "Informe código, desconto, benefício e uma validade futura válida." }, 400);
      const { error } = await supabase.from("coupons").insert({ code, percent_off: percent / 100, description, single_use: body.singleUse === true, starts_at: new Date().toISOString(), expires_at: expiryTime === null ? null : new Date(expiryTime).toISOString(), active: true });
      if (error) return json({ error: error.code === "23505" ? "Já existe um cupom com esse código." : "Não foi possível criar o cupom." }, 400);
      return json({ success: true }, 201);
    }
    const adminCouponCode = path.match(/^admin\/coupons\/([^/]+)$/)?.[1];
    if (adminCouponCode && request.method === "PATCH") {
      if (typeof body.active !== "boolean") return json({ error: "Estado do cupom inválido." }, 400);
      const { data, error } = await supabase.from("coupons").update({ active: body.active }).eq("code", decodeURIComponent(adminCouponCode).toUpperCase()).select("code").maybeSingle();
      if (error || !data) return json({ error: "Cupom não encontrado." }, 404);
      return json({ success: true });
    }
    if (adminCouponCode && request.method === "DELETE") {
      const { data, error } = await supabase.from("coupons").delete().eq("code", decodeURIComponent(adminCouponCode).toUpperCase()).select("code").maybeSingle();
      if (error?.code === "23503") return json({ error: "Este cupom já foi utilizado e não pode ser removido. Desative-o para impedir novos usos." }, 409);
      if (error || !data) return json({ error: "Cupom não encontrado." }, 404);
      return json({ success: true });
    }

    if (path === "admin/products" && request.method === "GET") {
      const { data, error } = await supabase.from("products").select("id,name,category,price,desc:description,image,stock,is_preorder,active,condition:card_condition").order("id");
      if (error) throw error;
      return json(data?.map((product) => ({ ...product, price: Number(product.price) })) || []);
    }
    const productId = path.match(/^admin\/products\/(.+)$/)?.[1];
    if (productId && request.method === "PATCH") {
      const name = String(body.name || "").trim();
      const category = String(body.category || "");
      const cardCondition = String(body.condition || "");
      if (!name || !Number.isFinite(Number(body.price)) || Number(body.price) < 0 || !Number.isInteger(Number(body.stock)) || Number(body.stock) < 0 || (category === "cartas" && !cardConditions.has(cardCondition))) return json({ error: "Revise os dados do produto e a conservação da carta." }, 400);
      const { data, error } = await supabase.from("products").update({ name, category, price: Number(body.price), stock: Number(body.stock), description: String(body.desc || "").trim(), image: String(body.image || "").trim() || null, active: body.active === true, is_preorder: body.is_preorder === true, card_condition: category === "cartas" ? cardCondition : null }).eq("id", productId).select().maybeSingle();
      if (error || !data) return json({ error: "Produto não encontrado ou dados inválidos." }, 400);
      return json({ success: true });
    }
    if (productId && request.method === "DELETE") {
      const { error } = await supabase.from("products").update({ active: false }).eq("id", productId);
      if (error) throw error;
      return json({ success: true });
    }
    if (path === "admin/products" && request.method === "POST") {
      const category = String(body.category || "");
      const cardCondition = String(body.condition || "");
      if (!body.id || !String(body.name || "").trim() || !Number.isFinite(Number(body.price)) || Number(body.price) < 0 || !Number.isInteger(Number(body.stock)) || Number(body.stock) < 0 || (category === "cartas" && !cardConditions.has(cardCondition))) return json({ error: "Revise os dados do produto e a conservação da carta." }, 400);
      const { error } = await supabase.from("products").insert({ id: body.id, name: String(body.name).trim(), category, price: Number(body.price), description: String(body.desc || "").trim(), image: String(body.image || "").trim() || null, stock: Number(body.stock), is_preorder: body.is_preorder === true, active: body.active !== false, card_condition: category === "cartas" ? cardCondition : null });
      if (error) return json({ error: error.code === "23505" ? "Já existe um produto com esse ID." : "Não foi possível adicionar o produto." }, 400);
      return json({ success: true }, 201);
    }
    return json({ error: "Rota não encontrada." }, 404);
  } catch (error) {
    console.error(error);
    return json({ error: "Erro interno do servidor." }, 500);
  }
});
