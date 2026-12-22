/* =========================================================
   CONFIGURAÇÃO RÁPIDA — edite só esta parte para atualizar
   o catálogo, sem mexer no resto do código.
   ========================================================= */

// Número de WhatsApp da loja (só números, com DDI 55 + DDD)
const WHATSAPP_NUMBER = "5537999449137";

// Categorias: cor e rótulo usados nas abas e nas bordas dos cards
const CATEGORIES = {
  "pokemon-tcg":   { label: "Pokémon TCG",  color: "var(--type-electric)" },
  "mangas":        { label: "Mangás",       color: "var(--type-psychic)"  },
  "colecionaveis": { label: "Colecionável", color: "var(--type-fighting)" },
  "acessorios":    { label: "Acessório",    color: "var(--type-colorless)"},
  "rpg":           { label: "RPG",          color: "var(--type-rpg)" },
  "cartas":        { label: "Cartas",       color: "var(--type-cards)" }
};
const CARD_CONDITIONS = {
  NM: "Near Mint",
  SP: "Slightly Played",
  MP: "Moderately Played",
  HP: "Heavily Played",
  DMG: "Danificada"
};

// Lista de produtos — troque nome, categoria, preço, descrição e imagem.
// O campo "image" é opcional: se não tiver, aparece um placeholder colorido no lugar da foto.
// O campo "stock" é a quantidade em estoque: quando chegar a 0, o produto
// aparece com o selo "Esgotado" e o botão de adicionar ao carrinho é desativado.
let PRODUCTS = [
  { name: "Box Mega Luar Clefable", category: "pokemon-tcg", price: 125, desc: "Caixa fechada, 8 pacotes.", image: "assets/produtos/box-clefable.jpg", stock: 0 },
  { name: "Coleção Arco-Íris Evoluções Prismáticas", category: "pokemon-tcg", price: 210, desc: "Caixa fechada, 10 pacotes.", image: "assets/produtos/box-eevee.jpg", stock: 0 },
  { name: "Blister Triplo Escuridão Absoluta", category: "pokemon-tcg", price: 42.50, desc: "3 pacotes.", image: "assets/produtos/triple-escuridão.jpg", stock: 0 },
  { name: "Blister Triplo Caos Ascendente", category: "pokemon-tcg", price: 42.50, desc: "3 pacotes.", image: "assets/produtos/triple-caos.jpg", stock: 0 },
  { name: "Blister Unitário Equilíbrio Perfeito", category: "pokemon-tcg", price: 13, desc: "Booster único.", image: "assets/produtos/buniequperf.jpg", stock: 1 },
  { name: "Blister Unitário Escuridão Absoluta", category: "pokemon-tcg", price: 13, desc: "Booster único.", image: "assets/produtos/bunicoescabs.jpg", stock: 0 },
  { name: "Bleach Remix Vol. 2", category: "mangas", price: 45, desc: "Usado.", image: "assets/produtos/bleach2.jpg", stock: 1 },
  { name: "Bleach Remix Vol. 3", category: "mangas", price: 45, desc: "Usado.", image: "assets/produtos/bleach3.jpg", stock: 1 },
  { name: "Bleach Remix Vol. 4", category: "mangas", price: 45, desc: "Usado.", image: "assets/produtos/bleach4.jpg", stock: 1 },
  { name: "Bleach Remix Vol. 5", category: "mangas", price: 45, desc: "Usado.", image: "assets/produtos/bleach5.jpg", stock: 1 },
  { name: "Radiant Vol. 14", category: "mangas", price: 27, desc: "Usado.", image: "assets/produtos/radiand14.jpg", stock: 1 },
  { name: "Vagabond Vol. 1", category: "mangas", price: 36.50, desc: "Novo.", image: "assets/produtos/vagabond1.jpg", stock: 1 },
  { name: "Gantz Vol. 3", category: "mangas", price: 27, desc: "Novo.", image: "assets/produtos/gantz3.jpg", stock: 1 },
  { name: "Gantz Vol. 4", category: "mangas", price: 27, desc: "Novo.", image: "assets/produtos/gantz4.jpg", stock: 1 },
  { name: "Noragami Vol. 23", category: "mangas", price: 22.99, desc: "Usado.", image: "assets/produtos/noragami23.jpg", stock: 1 },
  { name: "Sleeves Central (100un)", category: "acessorios", price: 23, desc: "Tamanho padrão para cartas TCG.", image: "assets/produtos/sleevecentral.jpg", stock: 16 }
];

/* =========================================================
   HELPERS — funções pequenas reutilizadas em vários lugares
   ========================================================= */

function formatBRL(value){
  return "R$ " + Number(value || 0).toFixed(2).replace(".", ",");
}

function escapeHTML(value){
  return String(value ?? "").replace(/[&<>"']/g, (character) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    "\"": "&quot;",
    "'": "&#39;"
  })[character]);
}

function renderCategoryOptions(selected){
  return Object.entries(CATEGORIES).map(([value, category]) =>
    `<option value="${value}" ${value === selected ? "selected" : ""}>${category.label}</option>`
  ).join("");
}

function renderConditionOptions(selected = ""){
  return `<option value="">Selecione...</option>${Object.entries(CARD_CONDITIONS).map(([value, label]) =>
    `<option value="${value}" ${value === selected ? "selected" : ""}>${value} · ${label}</option>`
  ).join("")}`;
}

// Mesmo formato de nome de arquivo usado por scripts/gerar-paginas-seo.mjs
function productPageId(id){
  return String(id).toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9-]+/g, "-").replace(/^-+|-+$/g, "");
}

function productPageUrl(id){
  return `produto/${encodeURIComponent(productPageId(id))}.html`;
}

function whatsappLink(message){
  return "https://wa.me/" + WHATSAPP_NUMBER + "?text=" + encodeURIComponent(message);
}

// Remove acentos e deixa em minúsculas, pra "colecao" encontrar "Coleção", por exemplo.
function normalize(str){
  return str.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
}

// Cada produto ganha um "id" fixo baseado no nome — diferente da posição
// na lista (que muda toda vez que um produto novo é inserido no meio),
// o nome não muda, então é seguro usar como identidade no carrinho.
PRODUCTS.forEach((p) => { p.id = normalize(p.name); });
let PRODUCTS_BY_ID = {};
PRODUCTS.forEach((p) => { PRODUCTS_BY_ID[p.id] = p; });

const configuredApiUrl = window.GRENIN_API_URL || "";
const API_BASE = configuredApiUrl
  ? configuredApiUrl.replace(/\/$/, "")
  : window.location.protocol === "file:" || window.location.port === "8000"
  ? "http://localhost:3000/api"
  : "/api";
const SESSION_TOKEN_KEY = "grenin-session-token";
// Só existe página própria (produto/<id>.html) para produtos vindos da API.
let productsFromApi = false;

async function loadProducts(){
  const response = await fetch(`${API_BASE}/products`);
  if(!response.ok) throw new Error("Não foi possível carregar os produtos.");
  PRODUCTS = await response.json();
  productsFromApi = true;
  PRODUCTS_BY_ID = {};
  PRODUCTS.forEach((product) => { PRODUCTS_BY_ID[product.id] = product; });
  cart = cart.filter((item) => PRODUCTS_BY_ID[item.id]);
  saveCart();
}

/* =========================================================
   CATÁLOGO
   ========================================================= */

const binder = document.getElementById("binder");
const tabs = document.getElementById("tabs");
const footerWhats = document.getElementById("footer-whats");
footerWhats.textContent = "+" + WHATSAPP_NUMBER.replace(/(\d{2})(\d{2})(\d{5})(\d{4})/, "$1 ($2) $3-$4");

function knowMoreLink(productName){
  return whatsappLink(
    `Olá!\n\nTenho interesse em saber mais sobre:\n${productName}\n\nPode me passar mais informações?`
  );
}

let currentFilter = "all";
let currentSort = "default";

// Retorna os produtos na ordem certa, mas sempre lembrando o índice
// original — é esse índice original que identifica o produto no
// carrinho, então a ordenação na tela nunca pode bagunçar isso.
function getSortedProducts(){
  const withIndex = PRODUCTS.map((p, originalIndex) => ({ p, originalIndex }));
  return withIndex.sort((a, b) => {
    const stockOrder = Number(a.p.stock === 0) - Number(b.p.stock === 0);
    if(stockOrder) return stockOrder;
    if(currentSort === "price-asc") return a.p.price - b.p.price || a.originalIndex - b.originalIndex;
    if(currentSort === "price-desc") return b.p.price - a.p.price || a.originalIndex - b.originalIndex;
    return a.originalIndex - b.originalIndex;
  });
}

function renderProducts(){
  binder.innerHTML = "";
  getSortedProducts().forEach(({ p }) => {
    const cat = CATEGORIES[p.category];
    const outOfStock = p.stock <= 0;
    const isPreorder = p.is_preorder === true;

    const card = document.createElement("article");
    card.className = "card" + (outOfStock ? " out-of-stock" : "") + (isPreorder ? " preorder" : "");
    card.dataset.category = p.category;
    card.dataset.name = normalize(p.name);
    card.style.setProperty("--cardcolor", cat.color);

    const imageHtml = p.image
      ? `<img src="${escapeHTML(p.image)}" alt="${escapeHTML(p.name)}" loading="lazy">`
      : "Imagem do produto";

    const cardImgClass = "card-img" + (p.image ? " has-photo" : "");

    let stockBadgeHtml = "";
    if (outOfStock) {
      stockBadgeHtml = `<span class="stock-badge">Esgotado</span>`;
    } else if (isPreorder) {
      stockBadgeHtml = `<span class="stock-badge preorder-badge">Pré-venda</span>`;
    }
    const conditionBadgeHtml = p.category === "cartas" && p.condition
      ? `<span class="condition-badge" title="Conservação: ${escapeHTML(p.condition)}" aria-label="Conservação da carta: ${escapeHTML(p.condition)}">${escapeHTML(p.condition)}</span>`
      : "";

    let cartButtonHtml;
    if (outOfStock) {
      cartButtonHtml = `<button type="button" class="btn-notify" data-notify-id="${p.id}">Avise-me quando chegar</button>`;
    } else if (isPreorder) {
      cartButtonHtml = `<button type="button" class="btn-cart preorder-btn" data-id="${p.id}">📅 Pré-encomendar</button>`;
    } else {
      cartButtonHtml = `<button type="button" class="btn-cart" data-id="${p.id}">🛒 Adicionar ao Carrinho</button>`;
    }

    card.innerHTML = `
      <div class="card-top">
        <span class="type-label"><span class="dot"></span>${cat.label}</span>
      </div>
      <div class="${cardImgClass}">${imageHtml}${stockBadgeHtml}${conditionBadgeHtml}</div>
      <h3>${productsFromApi ? `<a href="${productPageUrl(p.id)}">${escapeHTML(p.name)}</a>` : escapeHTML(p.name)}</h3>
      <p class="desc">${escapeHTML(p.desc)}</p>
      <div class="card-stats">
        <span class="price"><small>R$</small> ${p.price.toFixed(2).replace(".", ",")}</span>
      </div>
      <div class="product-buttons">
        ${cartButtonHtml}
        ${productsFromApi
          ? `<a class="btn-more" href="${productPageUrl(p.id)}">Ver detalhes</a>`
          : `<a class="btn-more" href="${knowMoreLink(p.name)}" target="_blank" rel="noopener">Saber Mais</a>`}
      </div>
    `;
    binder.appendChild(card);
  });

  initImageSkeletons();
  applyFilters();
}

// Assim que cada foto termina de carregar (ou dá erro), tira o efeito
// de "brilho passando" e mostra a imagem de verdade.
function initImageSkeletons(){
  document.querySelectorAll(".card-img.has-photo img").forEach((img) => {
    const wrapper = img.closest(".card-img");
    const markLoaded = () => wrapper.classList.add("is-loaded");

    if(img.complete && img.naturalWidth > 0){
      markLoaded();
    } else {
      img.addEventListener("load", markLoaded, { once: true });
      img.addEventListener("error", markLoaded, { once: true });
    }
  });
}

let currentSearch = "";
const noResultsEl = document.getElementById("noResults");

function applyFilters(){
  let visibleCount = 0;

  document.querySelectorAll(".card").forEach((card) => {
    const matchesCategory = currentFilter === "all" || card.dataset.category === currentFilter;
    const matchesSearch = !currentSearch || card.dataset.name.includes(currentSearch);
    const show = matchesCategory && matchesSearch;
    card.classList.toggle("is-hidden", !show);
    if(show) visibleCount++;
  });

  noResultsEl.style.display = visibleCount === 0 ? "block" : "none";
}

tabs.addEventListener("click", (e) => {
  const btn = e.target.closest(".tab");
  if(!btn) return;
  tabs.querySelectorAll(".tab").forEach((t) => t.classList.remove("active"));
  btn.classList.add("active");
  currentFilter = btn.dataset.filter;
  applyFilters();
});

const searchInput = document.getElementById("searchInput");
searchInput.addEventListener("input", () => {
  currentSearch = normalize(searchInput.value.trim());
  applyFilters();
});

const sortSelect = document.getElementById("sortSelect");
sortSelect.addEventListener("change", () => {
  currentSort = sortSelect.value;
  renderProducts();
});

// Um único listener no container cuida de todos os botões "Adicionar ao Carrinho",
// mesmo que os cards sejam recriados — evita precisar de onclick="" inline.
binder.addEventListener("click", (e) => {
  const notifyBtn = e.target.closest("[data-notify-id]");
  if(notifyBtn){
    const product = PRODUCTS_BY_ID[notifyBtn.dataset.notifyId];
    if(product) openStockAlert(product);
    return;
  }
  const btn = e.target.closest(".btn-cart");
  if(!btn) return;
  addToCart(btn.dataset.id, btn);
});

/* =========================================================
   CARRINHO
   ========================================================= */

const CART_STORAGE_KEY = "grenin-cart";
let cart = JSON.parse(localStorage.getItem(CART_STORAGE_KEY)) || [];

// Descarta qualquer item de carrinho salvo antes dessa correção (o sistema
// antigo guardava a posição do produto na lista, não o nome — se a lista
// mudar de ordem, essa posição vira referência de outro produto).
cart = cart.filter((item) => item && typeof item.id === "string" && PRODUCTS_BY_ID[item.id]);

const cartButton = document.getElementById("cartButton");
const cartSidebar = document.getElementById("cartSidebar");
const cartOverlay = document.getElementById("cartOverlay");
const closeCartBtn = document.getElementById("closeCart");
const cartItemsEl = document.getElementById("cartItems");
const cartSubtotalEl = document.getElementById("cartSubtotal");
const cartDiscountRow = document.getElementById("cartDiscountRow");
const cartDiscountLabelEl = document.getElementById("cartDiscountLabel");
const cartDiscountValueEl = document.getElementById("cartDiscountValue");
const cartTotalEl = document.getElementById("cartTotal");
const cartCountEl = document.getElementById("cartCount");
const finishOrderBtn = document.getElementById("finishOrder");
const questionOrderBtn = document.getElementById("questionOrder");
const couponInput = document.getElementById("couponInput");
const applyCouponBtn = document.getElementById("applyCoupon");
const couponMessageEl = document.getElementById("couponMessage");

let appliedCoupon = null; // { code, percent } ou null se nenhum cupom aplicado

const accountButton = document.getElementById("accountButton");
const accountLabel = document.getElementById("accountLabel");
const accountModal = document.getElementById("accountModal");
const checkoutModal = document.getElementById("checkoutModal");
const authView = document.getElementById("authView");
const accountView = document.getElementById("accountView");
const loginForm = document.getElementById("loginForm");
const registerForm = document.getElementById("registerForm");
const loginMessage = document.getElementById("loginMessage");
const registerMessage = document.getElementById("registerMessage");
const accountSummary = document.getElementById("accountSummary");
const orderHistory = document.getElementById("orderHistory");
const checkoutForm = document.getElementById("checkoutForm");
const checkoutTotal = document.getElementById("checkoutTotal");
const checkoutMessage = document.getElementById("checkoutMessage");
const adminPanel = document.getElementById("adminPanel");
const adminProducts = document.getElementById("adminProducts");
const adminProductsView = document.getElementById("adminProductsView");
const adminCouponsView = document.getElementById("adminCouponsView");
const adminCoupons = document.getElementById("adminCoupons");
const adminInventoryValue = document.getElementById("adminInventoryValue");
const newCouponForm = document.getElementById("newCouponForm");
const adminMessage = document.getElementById("adminMessage");
const newProductForm = document.getElementById("newProductForm");
const forgotForm = document.getElementById("forgotForm");
const forgotMessage = document.getElementById("forgotMessage");
const passwordForm = document.getElementById("passwordForm");
const passwordMessage = document.getElementById("passwordMessage");
const accountMain = document.getElementById("accountMain");
const accountMessage = document.getElementById("accountMessage");
const customerSearchForm = document.getElementById("customerSearchForm");
const customerResult = document.getElementById("customerResult");

let sessionToken = localStorage.getItem(SESSION_TOKEN_KEY) || "";
let sessionUser = null;
// Senha usada no último login (só em memória), para não pedir de novo na troca obrigatória.
let lastLoginPassword = "";

async function apiRequest(endpoint, options = {}){
  const headers = { "Content-Type": "application/json", ...(options.headers || {}) };
  if(sessionToken) headers.Authorization = `Bearer ${sessionToken}`;
  let response;
  try {
    response = await fetch(`${API_BASE}${endpoint}`, { ...options, headers });
  } catch(error) {
    throw new Error("Estamos com instabilidade no momento. Tente novamente em instantes ou fale com a gente pelo WhatsApp.");
  }
  const data = await response.json().catch(() => ({}));
  if(!response.ok) throw new Error(data.error || data.message || "Não foi possível concluir a operação.");
  return data;
}

function normalizeCpf(cpf){
  return cpf.replace(/\D/g, "");
}

function currentUser(){
  return sessionUser;
}

function setMessage(element, message, type){
  element.textContent = message;
  element.className = "form-message" + (type ? " " + type : "");
}

function openModal(modal){
  modal.classList.add("active");
  modal.setAttribute("aria-hidden", "false");
  document.body.style.overflow = "hidden";
}

function closeModal(modal){
  modal.classList.remove("active");
  modal.setAttribute("aria-hidden", "true");
  if(!document.querySelector(".modal-backdrop.active")) document.body.style.overflow = "";
}

async function renderAccount(){
  const user = currentUser();
  accountLabel.textContent = user ? user.name.split(" ")[0] : "Entrar";
  authView.classList.toggle("is-hidden", Boolean(user));
  accountView.classList.toggle("is-hidden", !user);

  if(!user) return;
  if(user.mustChangePassword){
    showPasswordForm(true);
    return;
  }
  if(!passwordForm.classList.contains("is-hidden") && passwordForm.dataset.mode === "forced") hidePasswordForm();
  accountSummary.innerHTML = `<strong>${escapeHTML(user.name)}</strong><span>CPF ${escapeHTML(user.cpf)}</span><small>${escapeHTML(user.street)}, ${escapeHTML(user.number)} · ${escapeHTML(user.neighborhood)} · CEP ${escapeHTML(user.cep)}</small>`;
  let orders = [];
  try {
    orders = await apiRequest("/orders");
  } catch(error) {
    orderHistory.innerHTML = `<p class="empty-history">Não foi possível carregar seu histórico agora.</p>`;
    return;
  }
  orderHistory.innerHTML = orders.length ? orders.slice().reverse().map((order) => `
    <article class="order-card"><div><strong>Pedido #${order.id} ${orderStatusBadge(order.status, order.delivery)}</strong><small>${order.date} · ${order.delivery === "shipping" ? "Envio" : "Retirada"}</small></div><b>${formatBRL(order.total)}</b><p>${order.items.map((item) => `${item.quantity}x ${escapeHTML(item.name)}`).join(" · ")}</p></article>
  `).join("") : `<p class="empty-history">Você ainda não fez nenhuma compra.</p>`;
  renderCustomerExtras(orders);
  adminPanel.classList.toggle("is-hidden", !user.isAdmin);
  if(user.isAdmin){
    await renderAdminView(currentAdminView);
    refreshAdminBadges();
    startAdminRefresh();
  }
}

async function renderAdminProducts(){
  try {
    const products = await apiRequest("/admin/products");
    adminProducts.innerHTML = products.map((product) => `
      <article class="admin-product ${product.active ? "" : "is-inactive"}" data-admin-product="${product.id}">
        <div class="admin-product-info">
          <span class="admin-status ${product.active ? "" : "is-inactive"}">${product.active ? "Ativo" : "Desativado"}</span>
          <strong>${escapeHTML(product.name)}</strong><small>ID: ${escapeHTML(product.id)}</small>
        </div>
        <label>Preço<input data-admin-price type="number" min="0" step="0.01" value="${product.price}"></label>
        <label>Estoque<input data-admin-stock type="number" min="0" step="1" value="${product.stock}"></label>
        <label class="preorder-toggle">
          <input type="checkbox" data-admin-preorder ${product.is_preorder ? "checked" : ""}>
          <span>Ativar pré-venda</span>
        </label>
        <details class="admin-edit-details">
          <summary>Editar dados do produto</summary>
          <div class="admin-edit-fields">
            <label>Nome<input data-admin-name required value="${escapeHTML(product.name)}"></label>
            <label>Categoria<select data-admin-category>${renderCategoryOptions(product.category)}</select></label>
            <div class="admin-image-field" data-image-field>
              <span class="admin-image-label">Foto</span>
              <input data-admin-image value="${escapeHTML(product.image || "")}" placeholder="Envie pelo botão ou cole um link">
              <label class="admin-upload-button">📷 Trocar foto<input type="file" accept="image/*" data-image-upload hidden></label>
              <img class="admin-image-preview ${product.image ? "" : "is-hidden"}" src="${escapeHTML(product.image || "")}" alt="">
              <small class="admin-upload-status" aria-live="polite"></small>
            </div>
            <label class="field-wide">Descrição<textarea data-admin-desc rows="3">${escapeHTML(product.desc || "")}</textarea></label>
            <label class="admin-active-toggle"><input data-admin-active type="checkbox" ${product.active ? "checked" : ""}> Disponível no site</label>
            <label data-admin-condition-field class="admin-condition-field ${product.category === "cartas" ? "" : "is-hidden"}">
              Conservação da carta
              <select data-admin-condition ${product.category === "cartas" ? "required" : ""}>${renderConditionOptions(product.condition || "")}</select>
            </label>
          </div>
        </details>
        <button type="button" data-admin-save>Salvar</button>
        ${product.active ? `<button type="button" class="admin-delete" data-admin-delete>Desativar</button>` : ""}
      </article>
    `).join("");
  } catch(error) {
    setMessage(adminMessage, error.message, "error");
  }
}

  let adminCouponRows = [];
  let adminCouponFilter = "all";
  let adminInventoryTimer = null;

  function renderAdminCouponList(){
    const coupons = adminCouponRows.filter((coupon) =>
      adminCouponFilter === "all" || (adminCouponFilter === "active" ? coupon.active : !coupon.active)
    );
    adminCoupons.innerHTML = coupons.length ? coupons.map((coupon) => `
      <article class="admin-coupon ${coupon.active ? "" : "is-inactive"}" data-admin-coupon="${escapeHTML(coupon.code)}">
        <div class="admin-coupon-info">
          <span class="admin-coupon-status ${coupon.active ? "is-active" : ""}">${coupon.active ? "Ativo" : "Desativado"}</span>
          <strong>${escapeHTML(coupon.code)}</strong>
          <p>${escapeHTML(coupon.description || "Sem descrição")} · ${Math.round(Number(coupon.percent) * 100)}% de desconto · ${coupon.single_use ? "uso único por conta" : "reutilizável"}</p>
          <small>${coupon.expires_at ? `Válido até ${new Date(coupon.expires_at).toLocaleString("pt-BR")}` : "Sem data de validade"}${coupon.single_use ? ` · ${Number(coupon.redemption_count || 0)} contas resgataram` : ""}</small>
        </div>
        <button type="button" data-coupon-toggle="${coupon.active ? "false" : "true"}">${coupon.active ? "Desativar" : "Reativar"}</button>
        <button type="button" class="admin-delete" data-coupon-delete>Remover</button>
      </article>
    `).join("") : `<p class="empty-history">Nenhum cupom neste filtro.</p>`;
  }

  async function refreshAdminInventory(){
    const summary = await apiRequest("/admin/inventory-value");
    adminInventoryValue.textContent = formatBRL(Number(summary.inventoryValue));
  }

  async function renderAdminCoupons(){
    try {
      const [coupons, summary] = await Promise.all([
        apiRequest("/admin/coupons"),
        apiRequest("/admin/inventory-value")
      ]);
      adminCouponRows = coupons;
      adminInventoryValue.textContent = formatBRL(Number(summary.inventoryValue));
      renderAdminCouponList();
    } catch(error) {
      setMessage(adminMessage, error.message, "error");
    }
  }

  adminPanel.addEventListener("click", async (event) => {
    const tab = event.target.closest("[data-admin-tab]");
    if(tab){
      document.querySelectorAll("[data-admin-tab]").forEach((button) => {
        const selected = button === tab;
        button.classList.toggle("active", selected);
        button.setAttribute("aria-selected", String(selected));
      });
      const selectedView = tab.dataset.adminTab;
      currentAdminView = selectedView;
      adminPanel.querySelectorAll("[data-admin-view]").forEach((view) => {
        view.classList.toggle("is-hidden", view.dataset.adminView !== selectedView);
      });
      setMessage(adminMessage, "", "");
      if(selectedView === "customers") customerSearchForm.querySelector("input").focus();
      if(selectedView !== "coupons") await renderAdminView(selectedView);
      if(selectedView === "coupons"){
        await renderAdminCoupons();
        if(!adminInventoryTimer){
          adminInventoryTimer = window.setInterval(() => {
            if(currentUser()?.isAdmin && !adminCouponsView.classList.contains("is-hidden")){
              refreshAdminInventory().catch(() => {});
            }
          }, 30000);
        }
      }
      return;
    }

    const filter = event.target.closest("[data-coupon-filter]");
    if(filter){
      adminCouponFilter = filter.dataset.couponFilter;
      document.querySelectorAll("[data-coupon-filter]").forEach((button) => button.classList.toggle("active", button === filter));
      renderAdminCouponList();
    }
  });

  newCouponForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    const data = new FormData(newCouponForm);
    try {
      await apiRequest("/admin/coupons", {
        method: "POST",
        body: JSON.stringify({
          code: String(data.get("code") || "").trim().toUpperCase(),
          percent: Number(data.get("percent")),
          description: String(data.get("description") || "").trim(),
          singleUse: data.get("singleUse") === "on",
          expiresAt: data.get("expiresAt") || ""
        })
      });
      newCouponForm.reset();
      setMessage(adminMessage, "Cupom criado.", "success");
      await renderAdminCoupons();
    } catch(error) {
      setMessage(adminMessage, error.message, "error");
    }
  });

  adminCoupons.addEventListener("click", async (event) => {
    const couponCard = event.target.closest("[data-admin-coupon]");
    if(!couponCard) return;
    const code = couponCard.dataset.adminCoupon;
    try {
      if(event.target.closest("[data-coupon-toggle]")){
        const active = event.target.closest("[data-coupon-toggle]").dataset.couponToggle === "true";
        await apiRequest(`/admin/coupons/${encodeURIComponent(code)}`, { method: "PATCH", body: JSON.stringify({ active }) });
        setMessage(adminMessage, active ? "Cupom reativado." : "Cupom desativado.", "success");
        await renderAdminCoupons();
      }
      if(event.target.closest("[data-coupon-delete]") && confirm(`Remover o cupom ${code}?`)){
        await apiRequest(`/admin/coupons/${encodeURIComponent(code)}`, { method: "DELETE" });
        setMessage(adminMessage, "Cupom removido.", "success");
        await renderAdminCoupons();
      }
    } catch(error) {
      setMessage(adminMessage, error.message, "error");
    }
  });

const newProductCategory = newProductForm.querySelector('[name="category"]');
const newProductConditionField = document.getElementById("newCardConditionField");
const newProductCondition = newProductForm.querySelector('[name="condition"]');
function syncNewProductCondition(){
  const isCard = newProductCategory.value === "cartas";
  newProductConditionField.classList.toggle("is-hidden", !isCard);
  newProductCondition.required = isCard;
  if(!isCard) newProductCondition.value = "";
}
newProductCategory.addEventListener("change", syncNewProductCondition);
syncNewProductCondition();

newProductForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  const data = new FormData(newProductForm);
  try {
    const product = Object.fromEntries(data);
    product.is_preorder = data.get("is_preorder") === "on";
    product.condition = product.category === "cartas" ? data.get("condition") : null;
    await apiRequest("/admin/products", { method: "POST", body: JSON.stringify(product) });
    newProductForm.reset();
    newProductForm.querySelector(".admin-image-preview").classList.add("is-hidden");
    newProductForm.querySelector(".admin-upload-status").textContent = "";
    syncNewProductCondition();
    setMessage(adminMessage, "Produto adicionado.", "success");
    await loadProducts();
    renderProducts();
    await renderAdminProducts();
  } catch(error) {
    setMessage(adminMessage, error.message, "error");
  }
});

adminProducts.addEventListener("click", async (event) => {
  const productCard = event.target.closest("[data-admin-product]");
  if(!productCard) return;
  const id = productCard.dataset.adminProduct;
  try {
    if(event.target.closest("[data-admin-save]")){
      const category = productCard.querySelector("[data-admin-category]").value;
      const updateData = {
        name: productCard.querySelector("[data-admin-name]").value.trim(),
        category,
        image: productCard.querySelector("[data-admin-image]").value.trim(),
        desc: productCard.querySelector("[data-admin-desc]").value.trim(),
        active: productCard.querySelector("[data-admin-active]").checked,
        price: Number(productCard.querySelector("[data-admin-price]").value),
        stock: Number(productCard.querySelector("[data-admin-stock]").value),
        is_preorder: productCard.querySelector("[data-admin-preorder]")?.checked || false,
        condition: category === "cartas" ? productCard.querySelector("[data-admin-condition]").value : null
      };
      if(!updateData.name){
        setMessage(adminMessage, "Informe o nome do produto.", "error");
        return;
      }
      if(category === "cartas" && !updateData.condition){
        setMessage(adminMessage, "Selecione a conservação da carta.", "error");
        return;
      }
      await apiRequest(`/admin/products/${id}`, { method: "PATCH", body: JSON.stringify(updateData) });
      setMessage(adminMessage, "Produto atualizado.", "success");
      await loadProducts();
      renderProducts();
      await renderAdminProducts();
    }
    if(event.target.closest("[data-admin-delete]") && confirm("Desativar este produto do catálogo?")){
      await apiRequest(`/admin/products/${id}`, { method: "DELETE" });
      setMessage(adminMessage, "Produto desativado.", "success");
      await loadProducts();
      renderProducts();
      await renderAdminProducts();
    }
  } catch(error) {
    setMessage(adminMessage, error.message, "error");
  }
});

adminProducts.addEventListener("change", (event) => {
  const categorySelect = event.target.closest("[data-admin-category]");
  if(!categorySelect) return;
  const productCard = categorySelect.closest("[data-admin-product]");
  const conditionField = productCard.querySelector("[data-admin-condition-field]");
  const conditionSelect = productCard.querySelector("[data-admin-condition]");
  const isCard = categorySelect.value === "cartas";
  conditionField.classList.toggle("is-hidden", !isCard);
  conditionSelect.required = isCard;
  if(!isCard) conditionSelect.value = "";
});

function openAccount(){
  renderAccount();
  openModal(accountModal);
}

accountButton.addEventListener("click", openAccount);
document.querySelectorAll("[data-close-modal]").forEach((button) => {
  button.addEventListener("click", () => closeModal(document.getElementById(button.dataset.closeModal)));
});
document.querySelectorAll(".modal-backdrop").forEach((modal) => {
  modal.addEventListener("click", (event) => { if(event.target === modal) closeModal(modal); });
});
document.querySelectorAll("[data-auth-view]").forEach((button) => {
  button.addEventListener("click", () => {
    document.querySelectorAll(".auth-tab").forEach((tab) => tab.classList.toggle("active", tab === button));
    loginForm.classList.toggle("is-hidden", button.dataset.authView !== "login");
    registerForm.classList.toggle("is-hidden", button.dataset.authView !== "register");
    forgotForm.classList.add("is-hidden");
    setMessage(loginMessage, "", "");
    setMessage(registerMessage, "", "");
  });
});

loginForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  const data = new FormData(loginForm);
  try {
    const result = await apiRequest("/auth/login", { method: "POST", body: JSON.stringify({ cpf: data.get("cpf"), password: data.get("password") }) });
    sessionToken = result.token;
    sessionUser = result.user;
    lastLoginPassword = result.user.mustChangePassword ? String(data.get("password") || "") : "";
    localStorage.setItem(SESSION_TOKEN_KEY, sessionToken);
    loginForm.reset();
    await renderAccount();
    setMessage(loginMessage, "", "");
    resumeCheckoutIfNeeded();
  } catch(error) {
    setMessage(loginMessage, error.message, "error");
  }
});

// Preenche rua e bairro automaticamente pelo CEP (API pública ViaCEP).
const cepInput = registerForm.querySelector('[name="cep"]');
const cepStatus = document.getElementById("cepStatus");
let lastCepLookup = "";
cepInput.addEventListener("input", async () => {
  const digits = cepInput.value.replace(/\D/g, "").slice(0, 8);
  cepInput.value = digits.length > 5 ? `${digits.slice(0, 5)}-${digits.slice(5)}` : digits;
  if(digits.length !== 8 || digits === lastCepLookup) return;
  lastCepLookup = digits;
  cepStatus.textContent = "Buscando endereço...";
  try {
    const response = await fetch(`https://viacep.com.br/ws/${digits}/json/`);
    const address = await response.json();
    if(!response.ok || address.erro) throw new Error("CEP não encontrado");
    const street = registerForm.querySelector('[name="street"]');
    const neighborhood = registerForm.querySelector('[name="neighborhood"]');
    if(address.logradouro) street.value = address.logradouro;
    if(address.bairro) neighborhood.value = address.bairro;
    cepStatus.textContent = address.localidade ? `${address.localidade}/${address.uf}` : "";
    registerForm.querySelector('[name="number"]').focus();
  } catch(error) {
    cepStatus.textContent = "CEP não encontrado";
  }
});

registerForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  const data = new FormData(registerForm);
  const cpf = normalizeCpf(data.get("cpf"));
  if(cpf.length !== 11){
    setMessage(registerMessage, "Digite um CPF válido com 11 números.", "error");
    return;
  }
  if(String(data.get("password") || "").length < 8){
    setMessage(registerMessage, "A senha precisa ter pelo menos 8 caracteres.", "error");
    return;
  }
  try {
    const result = await apiRequest("/auth/register", { method: "POST", body: JSON.stringify({ name: data.get("name"), cpf, cep: data.get("cep"), street: data.get("street"), neighborhood: data.get("neighborhood"), number: data.get("number"), complement: data.get("complement"), password: data.get("password") }) });
    sessionToken = result.token;
    sessionUser = result.user;
    localStorage.setItem(SESSION_TOKEN_KEY, sessionToken);
    registerForm.reset();
    await renderAccount();
    resumeCheckoutIfNeeded();
  } catch(error) {
    setMessage(registerMessage, error.message || "Não foi possível criar a conta.", "error");
  }
});

document.getElementById("logoutButton").addEventListener("click", () => {
  sessionToken = "";
  sessionUser = null;
  lastLoginPassword = "";
  localStorage.removeItem(SESSION_TOKEN_KEY);
  hidePasswordForm();
  userHasOrders = null;
  renderAccount();
  renderCartExtras();
});

// ---------- Status do pedido ----------
const ORDER_STATUS = {
  novo: { label: "Recebido", className: "is-new" },
  separando: { label: "Separando", className: "is-progress" },
  pronto: { label: "Pronto para retirar", className: "is-ready" },
  enviado: { label: "Enviado", className: "is-ready" },
  entregue: { label: "Entregue", className: "is-done" },
  cancelado: { label: "Cancelado", className: "is-cancelled" }
};
function orderStatusLabel(status, delivery){
  if(status === "pronto" && delivery === "shipping") return "Pronto para envio";
  return (ORDER_STATUS[status] || ORDER_STATUS.novo).label;
}
function orderStatusBadge(status, delivery){
  const info = ORDER_STATUS[status] || ORDER_STATUS.novo;
  return `<span class="order-status ${info.className}">${escapeHTML(orderStatusLabel(status || "novo", delivery))}</span>`;
}
function whatsappTo(phone, message){
  const digits = String(phone || "").replace(/\D/g, "");
  const full = digits.length <= 11 ? "55" + digits : digits;
  return "https://wa.me/" + full + "?text=" + encodeURIComponent(message);
}

let currentAdminView = "orders";
let adminOrderFilter = "open";
let adminRefreshTimer = null;

async function renderAdminView(view){
  if(view === "orders") return renderAdminOrders();
  if(view === "products") return renderAdminProducts();
  if(view === "coupons") return renderAdminCoupons();
  if(view === "alerts") return Promise.all([renderAdminAlerts(), renderCardRequests()]);
  if(view === "site") return renderAdminSite();
  if(view === "report") return renderAdminReport();
}

function setTabBadge(element, count){
  element.textContent = count > 0 ? String(count) : "";
  element.classList.toggle("is-hidden", !(count > 0));
}

// Atualiza os números nas abas (pedidos novos e avisos prontos para mandar).
async function refreshAdminBadges(){
  if(!currentUser()?.isAdmin) return;
  try {
    const [orders, alerts, testimonials] = await Promise.all([apiRequest("/admin/orders?status=novo"), apiRequest("/admin/stock-alerts"), apiRequest("/admin/testimonials")]);
    setTabBadge(document.getElementById("ordersBadge"), orders.newCount);
    setTabBadge(document.getElementById("siteBadge"), testimonials.filter((item) => !item.active && item.user_id).length);
    setTabBadge(document.getElementById("alertsBadge"), alerts.filter((alert) => Number(alert.products?.stock) > 0).length);
  } catch(error) { /* sem conexão: tenta de novo no próximo ciclo */ }
}

function startAdminRefresh(){
  if(adminRefreshTimer) return;
  adminRefreshTimer = window.setInterval(() => {
    if(!currentUser()?.isAdmin || !accountModal.classList.contains("active")) return;
    refreshAdminBadges();
    if(currentAdminView === "orders") renderAdminOrders().catch(() => {});
  }, 60000);
}

const adminOrders = document.getElementById("adminOrders");
async function renderAdminOrders(){
  try {
    const result = await apiRequest(adminOrderFilter === "open" ? "/admin/orders?status=open" : "/admin/orders");
    setTabBadge(document.getElementById("ordersBadge"), result.newCount);
    if(!result.orders.length){
      adminOrders.innerHTML = `<p class="empty-history">${adminOrderFilter === "open" ? "Nenhum pedido em aberto. 🎉" : "Nenhum pedido ainda."}</p>`;
      return;
    }
    adminOrders.innerHTML = result.orders.map((order) => {
      const customer = order.users;
      const isGuest = !customer;
      const name = isGuest ? order.guest_name : customer.name;
      const when = new Date(order.created_at).toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });
      const contact = isGuest
        ? `<small>Sem cadastro · WhatsApp ${escapeHTML(formatPhone(order.guest_phone || ""))}</small>`
        : `<small>CPF ${escapeHTML(formatCpf(customer.cpf))}</small>`;
      const address = order.delivery === "shipping" && customer
        ? `<small class="admin-order-address">📦 Envio: ${escapeHTML(customer.street)}, ${escapeHTML(customer.number)}${customer.complement ? " (" + escapeHTML(customer.complement) + ")" : ""} · ${escapeHTML(customer.neighborhood)} · CEP ${escapeHTML(customer.cep)}</small>`
        : `<small class="admin-order-address">🏪 Retirada na loja</small>`;
      const items = (order.order_items || []).map((item) => `<li>${item.quantity}x ${escapeHTML(item.name)}</li>`).join("");
      const coupon = order.coupon_code ? ` · cupom ${escapeHTML(order.coupon_code)} (−${formatBRL(order.discount_amount)})` : "";
      const cancelled = order.status === "cancelado";
      const options = Object.keys(ORDER_STATUS).map((key) => `<option value="${key}" ${key === order.status ? "selected" : ""}>${escapeHTML(orderStatusLabel(key, order.delivery))}</option>`).join("");
      const firstName = String(name || "").split(" ")[0];
      const whatsButton = isGuest && order.guest_phone
        ? `<a class="admin-order-whats" href="${whatsappTo(order.guest_phone, `Olá, ${firstName}! Aqui é da Grenin Geek Store sobre o seu pedido #${order.id}.`)}" target="_blank" rel="noopener">WhatsApp</a>`
        : "";
      return `<article class="admin-order ${order.status === "novo" ? "is-new" : ""} ${cancelled ? "is-cancelled" : ""}" data-admin-order="${order.id}" data-status="${order.status}">
          <div class="admin-order-head"><strong>Pedido #${order.id}</strong>${orderStatusBadge(order.status, order.delivery)}<small>${escapeHTML(when)}</small></div>
          <div class="admin-order-customer"><strong>${escapeHTML(name || "-")}</strong>${contact}${address}</div>
          <ul class="admin-order-items">${items}</ul>
          <div class="admin-order-foot">
            <b>${formatBRL(order.total)}</b><small>${coupon}</small>
            ${whatsButton}
            ${cancelled ? "" : `<label class="admin-order-status">Status<select data-order-status>${options}</select></label>`}
          </div>
        </article>`;
    }).join("");
  } catch(error) {
    setMessage(adminMessage, error.message, "error");
  }
}

adminOrders.addEventListener("change", async (event) => {
  const select = event.target.closest("[data-order-status]");
  if(!select) return;
  const card = select.closest("[data-admin-order]");
  const status = select.value;
  if(status === "cancelado" && !confirm(`Cancelar o pedido #${card.dataset.adminOrder}?\n\nOs produtos voltam para o estoque e isso não pode ser desfeito.`)){
    select.value = card.dataset.status;
    return;
  }
  select.disabled = true;
  try {
    await apiRequest(`/admin/orders/${card.dataset.adminOrder}`, { method: "PATCH", body: JSON.stringify({ status }) });
    setMessage(adminMessage, `Pedido #${card.dataset.adminOrder}: ${orderStatusLabel(status)}.`, "success");
    await renderAdminOrders();
    if(status === "cancelado") loadProducts().then(renderProducts).catch(() => {});
  } catch(error) {
    select.value = card.dataset.status;
    select.disabled = false;
    setMessage(adminMessage, error.message, "error");
  }
});
document.querySelectorAll("[data-order-filter]").forEach((button) => {
  button.addEventListener("click", () => {
    adminOrderFilter = button.dataset.orderFilter;
    document.querySelectorAll("[data-order-filter]").forEach((item) => item.classList.toggle("active", item === button));
    renderAdminOrders();
  });
});

// ---------- Me avise quando chegar ----------
const alertModal = document.getElementById("alertModal");
const alertForm = document.getElementById("alertForm");
const alertMessage = document.getElementById("alertMessage");
let alertProduct = null;

function openStockAlert(product){
  if(!productsFromApi){
    window.open(whatsappLink(`Olá! Gostaria de ser avisado(a) quando o produto ${product.name} estiver disponível novamente.`), "_blank", "noopener");
    return;
  }
  alertProduct = product;
  document.getElementById("alertProductName").textContent = product.name;
  setMessage(alertMessage, "", "");
  alertForm.querySelector("button[type=submit]").disabled = false;
  const nameInput = alertForm.querySelector('[name="name"]');
  const phoneInput = alertForm.querySelector('[name="phone"]');
  const saved = readGuest();
  if(!nameInput.value) nameInput.value = currentUser()?.name || saved.name || "";
  if(!phoneInput.value && saved.phone) phoneInput.value = formatPhone(saved.phone);
  openModal(alertModal);
  (nameInput.value ? phoneInput : nameInput).focus();
}

alertForm.querySelector('[name="phone"]').addEventListener("input", (event) => {
  event.target.value = formatPhone(event.target.value);
});
alertForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  if(!alertProduct) return;
  const name = alertForm.querySelector('[name="name"]').value.trim();
  const phone = alertForm.querySelector('[name="phone"]').value.replace(/\D/g, "");
  if(phone.length < 10 || phone.length > 11){
    setMessage(alertMessage, "Digite um WhatsApp com DDD, só números.", "error");
    return;
  }
  const button = alertForm.querySelector("button[type=submit]");
  button.disabled = true;
  try {
    await apiRequest("/stock-alerts", { method: "POST", body: JSON.stringify({ productId: alertProduct.id, name, phone }) });
    saveGuest({ ...readGuest(), name, phone });
    setMessage(alertMessage, "Pronto! Você vai receber uma mensagem no WhatsApp quando chegar. 🙌", "success");
  } catch(error) {
    button.disabled = false;
    setMessage(alertMessage, error.message, "error");
  }
});

const adminAlerts = document.getElementById("adminAlerts");
async function renderAdminAlerts(){
  try {
    const alerts = await apiRequest("/admin/stock-alerts");
    setTabBadge(document.getElementById("alertsBadge"), alerts.filter((alert) => Number(alert.products?.stock) > 0).length);
    if(!alerts.length){
      adminAlerts.innerHTML = `<p class="empty-history">Nenhum pedido de aviso pendente.</p>`;
      return;
    }
    const groups = new Map();
    alerts.forEach((alert) => {
      if(!groups.has(alert.product_id)) groups.set(alert.product_id, { product: alert.products || {}, people: [] });
      groups.get(alert.product_id).people.push(alert);
    });
    const sorted = [...groups.values()].sort((a, b) => (Number(b.product.stock) > 0) - (Number(a.product.stock) > 0) || b.people.length - a.people.length);
    adminAlerts.innerHTML = sorted.map(({ product, people }) => {
      const available = Number(product.stock) > 0;
      return `<article class="admin-alert-group ${available ? "is-available" : ""}">
          <div class="admin-alert-head">
            <strong>${escapeHTML(product.name || "Produto")}</strong>
            <span class="order-status ${available ? "is-ready" : "is-cancelled"}">${available ? `Chegou! ${product.stock} em estoque` : "Ainda esgotado"}</span>
            <small>${people.length} ${people.length === 1 ? "pessoa esperando" : "pessoas esperando"}</small>
          </div>
          <ul>${people.map((alert) => {
            const firstName = String(alert.name).split(" ")[0];
            const text = `Olá, ${firstName}! Aqui é da Grenin Geek Store. O produto ${product.name} que você pediu para ser avisado(a) chegou! Garanta o seu: https://grenin-cmd.github.io/grenin-geek/produto/${productPageId(alert.product_id)}.html`;
            return `<li data-stock-alert="${alert.id}">
                <span><strong>${escapeHTML(alert.name)}</strong><small>${escapeHTML(formatPhone(alert.phone))} · pediu em ${new Date(alert.created_at).toLocaleDateString("pt-BR")}</small></span>
                ${available ? `<a class="admin-order-whats" href="${whatsappTo(alert.phone, text)}" target="_blank" rel="noopener" data-alert-notify>Avisar no WhatsApp</a>` : ""}
                <button type="button" class="admin-alert-remove" data-alert-remove aria-label="Remover pedido de aviso de ${escapeHTML(alert.name)}">Remover</button>
              </li>`;
          }).join("")}</ul>
        </article>`;
    }).join("");
  } catch(error) {
    setMessage(adminMessage, error.message, "error");
  }
}

adminAlerts.addEventListener("click", async (event) => {
  const row = event.target.closest("[data-stock-alert]");
  if(!row) return;
  const id = row.dataset.stockAlert;
  if(event.target.closest("[data-alert-notify]")){
    // O link abre o WhatsApp normalmente; aqui só marcamos como avisado.
    apiRequest(`/admin/stock-alerts/${id}/notified`, { method: "POST", body: "{}" })
      .then(() => { row.classList.add("is-done"); window.setTimeout(renderAdminAlerts, 1500); })
      .catch((error) => setMessage(adminMessage, error.message, "error"));
    return;
  }
  if(event.target.closest("[data-alert-remove]")){
    if(!confirm("Remover este pedido de aviso?")) return;
    try {
      await apiRequest(`/admin/stock-alerts/${id}`, { method: "DELETE" });
      await renderAdminAlerts();
    } catch(error) {
      setMessage(adminMessage, error.message, "error");
    }
  }
});

// ---------- Foto pelo painel: reduz no navegador e envia ----------
function readAsDataURL(blob){
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(new Error("Não foi possível ler a foto."));
    reader.readAsDataURL(blob);
  });
}

async function shrinkImage(file, maxSize = 1200){
  const url = URL.createObjectURL(file);
  try {
    const image = await new Promise((resolve, reject) => {
      const element = new Image();
      element.onload = () => resolve(element);
      element.onerror = () => reject(new Error("Esse arquivo não parece ser uma foto."));
      element.src = url;
    });
    const scale = Math.min(1, maxSize / Math.max(image.naturalWidth, image.naturalHeight));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(image.naturalWidth * scale);
    canvas.height = Math.round(image.naturalHeight * scale);
    const context = canvas.getContext("2d");
    context.fillStyle = "#ffffff";
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.drawImage(image, 0, 0, canvas.width, canvas.height);
    const toBlob = (type) => new Promise((resolve) => canvas.toBlob(resolve, type, 0.85));
    let blob = await toBlob("image/webp");
    if(!blob || blob.type !== "image/webp") blob = await toBlob("image/jpeg");
    if(!blob) throw new Error("Não foi possível preparar a foto.");
    return blob;
  } finally {
    URL.revokeObjectURL(url);
  }
}

adminPanel.addEventListener("change", async (event) => {
  const fileInput = event.target.closest("[data-image-upload]");
  if(!fileInput || !fileInput.files[0]) return;
  const field = fileInput.closest("[data-image-field]");
  const textInput = field.querySelector('input:not([type="file"])');
  const preview = field.querySelector(".admin-image-preview");
  const status = field.querySelector(".admin-upload-status");
  status.textContent = "Enviando foto...";
  status.className = "admin-upload-status";
  try {
    const blob = await shrinkImage(fileInput.files[0]);
    const dataUrl = await readAsDataURL(blob);
    const result = await apiRequest("/admin/images", { method: "POST", body: JSON.stringify({ contentType: blob.type, data: dataUrl.split(",")[1] }) });
    textInput.value = result.url;
    preview.src = result.url;
    preview.classList.remove("is-hidden");
    status.textContent = field.closest("[data-admin-product]") ? "Foto enviada! Clique em Salvar para trocar." : "Foto enviada!";
    status.className = "admin-upload-status is-ok";
  } catch(error) {
    status.textContent = error.message;
    status.className = "admin-upload-status is-error";
  } finally {
    fileInput.value = "";
  }
});

// ---------- Contador de visitas (sem dados pessoais: só origem e tipo de página) ----------
function visitSource(){
  const params = new URLSearchParams(window.location.search);
  const utm = (params.get("utm_source") || "").toLowerCase();
  let host = "";
  try { host = document.referrer ? new URL(document.referrer).hostname : ""; } catch(error) { host = ""; }
  const text = utm || host;
  if(!text || host === window.location.hostname && !utm) return "direto";
  if(/google\./.test(text) || text === "google") return "google";
  if(/instagram/.test(text)) return "instagram";
  if(/facebook|fb\.|^fb$/.test(text)) return "facebook";
  if(/whatsapp|wa\.me/.test(text)) return "whatsapp";
  return "outros";
}
function trackVisit(page){
  try {
    if(sessionStorage.getItem("grenin-visit")) return;
    sessionStorage.setItem("grenin-visit", "1");
  } catch(error) { return; }
  fetch(`${API_BASE}/visit`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ source: visitSource(), page }), keepalive: true }).catch(() => {});
}

// ---------- Página inicial: eventos e depoimentos ----------
function formatEventDate(value){
  const date = new Date(value);
  const day = date.toLocaleDateString("pt-BR", { weekday: "long", day: "2-digit", month: "long" });
  const time = date.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });
  return { day: day.charAt(0).toUpperCase() + day.slice(1), time, short: date.toLocaleDateString("pt-BR", { day: "2-digit", month: "short" }).replace(".", "") };
}
async function loadHomeContent(){
  let content;
  try { content = await apiRequest("/content"); } catch(error) { return; }
  const eventsSection = document.getElementById("eventos");
  const events = content.events || [];
  eventsSection.classList.toggle("is-hidden", events.length === 0);
  document.getElementById("eventsList").innerHTML = events.map((event) => {
    const when = formatEventDate(event.starts_at);
    const price = event.price === null || event.price === 0 ? "Entrada gratuita" : `Inscrição ${formatBRL(event.price)}`;
    const message = `Olá! Quero participar do evento "${event.title}" (${when.day}, ${when.time}).`;
    return `<article class="event-card">
        <div class="event-date"><strong>${escapeHTML(when.short.split(" ")[0])}</strong><span>${escapeHTML(when.short.split(" ").slice(1).join(" "))}</span></div>
        <div class="event-info">
          <h3>${escapeHTML(event.title)}</h3>
          <p class="event-meta">${escapeHTML(when.day)} · ${escapeHTML(when.time)} · ${escapeHTML(price)}${event.spots ? ` · ${event.spots} vagas` : ""}</p>
          ${event.description ? `<p>${escapeHTML(event.description)}</p>` : ""}
          <a class="btn-primary event-cta" href="${whatsappLink(message)}" target="_blank" rel="noopener">Quero participar</a>
        </div>
      </article>`;
  }).join("");
  document.getElementById("eventsJsonLd")?.remove();
  if(events.length){
    const script = document.createElement("script");
    script.type = "application/ld+json";
    script.id = "eventsJsonLd";
    script.textContent = JSON.stringify(events.map((event) => ({
      "@context": "https://schema.org",
      "@type": "Event",
      name: event.title,
      startDate: event.starts_at,
      description: event.description || event.title,
      eventStatus: "https://schema.org/EventScheduled",
      eventAttendanceMode: "https://schema.org/OfflineEventAttendanceMode",
      location: { "@type": "Place", name: "Grenin Geek Store", address: { "@type": "PostalAddress", streetAddress: "Rua Argentina, 54 - Novo Mundo", addressLocality: "Cláudio", addressRegion: "MG", addressCountry: "BR" } },
      organizer: { "@type": "Organization", name: "Grenin Geek Store", url: "https://grenin-cmd.github.io/grenin-geek/" },
      offers: { "@type": "Offer", price: event.price || 0, priceCurrency: "BRL", availability: "https://schema.org/InStock", url: "https://grenin-cmd.github.io/grenin-geek/#eventos" }
    }))).replace(/</g, "\\u003c");
    document.head.appendChild(script);
  }
  const testimonials = content.testimonials || [];
  document.getElementById("depoimentos").classList.toggle("is-hidden", testimonials.length === 0);
  document.getElementById("testimonialsList").innerHTML = testimonials.map((item) => `
      <figure class="testimonial-card">
        <div class="testimonial-stars" aria-label="Nota ${item.rating} de 5">${"★".repeat(item.rating)}<span>${"★".repeat(5 - item.rating)}</span></div>
        <blockquote>“${escapeHTML(item.text)}”</blockquote>
        <figcaption>${escapeHTML(item.name)}</figcaption>
      </figure>`).join("");
}

// ---------- Procuro uma carta ----------
const cardRequestModal = document.getElementById("cardRequestModal");
const cardRequestForm = document.getElementById("cardRequestForm");
const cardRequestMessage = document.getElementById("cardRequestMessage");
function openCardRequest(){
  if(!productsFromApi){
    window.open(whatsappLink("Olá! Estou procurando uma carta/produto que não encontrei no site."), "_blank", "noopener");
    return;
  }
  setMessage(cardRequestMessage, "", "");
  cardRequestForm.querySelector("button[type=submit]").disabled = false;
  const saved = readGuest();
  const nameInput = cardRequestForm.querySelector('[name="name"]');
  const phoneInput = cardRequestForm.querySelector('[name="phone"]');
  if(!nameInput.value) nameInput.value = currentUser()?.name || saved.name || "";
  if(!phoneInput.value && saved.phone) phoneInput.value = formatPhone(saved.phone);
  openModal(cardRequestModal);
  cardRequestForm.querySelector('[name="card"]').focus();
}
document.getElementById("openCardRequest").addEventListener("click", openCardRequest);
cardRequestForm.querySelector('[name="phone"]').addEventListener("input", (event) => { event.target.value = formatPhone(event.target.value); });
cardRequestForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  const data = new FormData(cardRequestForm);
  const phone = String(data.get("phone") || "").replace(/\D/g, "");
  if(phone.length < 10 || phone.length > 11){
    setMessage(cardRequestMessage, "Digite um WhatsApp com DDD, só números.", "error");
    return;
  }
  const button = cardRequestForm.querySelector("button[type=submit]");
  button.disabled = true;
  try {
    const name = String(data.get("name") || "").trim();
    await apiRequest("/card-requests", { method: "POST", body: JSON.stringify({ name, phone, card: data.get("card"), details: data.get("details") }) });
    saveGuest({ ...readGuest(), name, phone });
    cardRequestForm.querySelector('[name="card"]').value = "";
    cardRequestForm.querySelector('[name="details"]').value = "";
    setMessage(cardRequestMessage, "Pedido enviado! Vamos procurar e te chamamos no WhatsApp. 🔎", "success");
  } catch(error) {
    setMessage(cardRequestMessage, error.message, "error");
  } finally {
    button.disabled = false;
  }
});

// ---------- Carrinho: sugestões e dica de cupom ----------
let userHasOrders = null;
const cartSuggestions = document.getElementById("cartSuggestions");
const couponHint = document.getElementById("couponHint");
function cartSuggestionList(){
  const inCart = new Set(cart.map((item) => item.id));
  const cartCategories = new Set(cart.map((item) => PRODUCTS_BY_ID[item.id]?.category).filter(Boolean));
  const tcg = cartCategories.has("pokemon-tcg") || cartCategories.has("cartas");
  return PRODUCTS
    .filter((product) => !inCart.has(product.id) && product.stock > 0)
    .map((product) => {
      let score = 0;
      if(cartCategories.has(product.category)) score += 2;
      if(tcg && product.category === "acessorios") score += 3;
      return { product, score };
    })
    .filter((item) => item.score > 0)
    .sort((a, b) => b.score - a.score || a.product.price - b.product.price)
    .slice(0, 3)
    .map((item) => item.product);
}
function renderCartExtras(){
  const suggestions = cart.length && productsFromApi ? cartSuggestionList() : [];
  cartSuggestions.classList.toggle("is-hidden", suggestions.length === 0);
  cartSuggestions.innerHTML = suggestions.length ? `<h3>Você também pode gostar</h3>` + suggestions.map((product) => `
      <div class="cart-suggestion">
        ${product.image ? `<img src="${escapeHTML(product.image)}" alt="" loading="lazy">` : `<span class="cart-suggestion-img"></span>`}
        <span><strong>${escapeHTML(product.name)}</strong><small>${formatBRL(product.price)}</small></span>
        <button type="button" data-suggest-id="${escapeHTML(product.id)}" aria-label="Adicionar ${escapeHTML(product.name)} ao carrinho">+ Adicionar</button>
      </div>`).join("") : "";
  let hint = "";
  if(productsFromApi && cart.length && !appliedCoupon){
    if(!currentUser()) hint = "🎁 Crie sua conta e ganhe 5% na primeira compra com o cupom <strong>PRIMEIRACOMPRA</strong>.";
    else if(userHasOrders === false) hint = "🎁 Primeira compra? Use o cupom <strong>PRIMEIRACOMPRA</strong> e ganhe 5%.";
  }
  couponHint.innerHTML = hint;
  couponHint.classList.toggle("is-hidden", !hint);
}
cartSuggestions.addEventListener("click", (event) => {
  const button = event.target.closest("[data-suggest-id]");
  if(button) addToCart(button.dataset.suggestId);
});

// ---------- Conta do cliente: primeira compra, pontos e depoimento ----------
const TESTIMONIAL_SENT_KEY = "grenin-testimonial-sent";
function renderCustomerExtras(orders){
  const valid = orders.filter((order) => order.status !== "cancelado");
  userHasOrders = valid.length > 0;
  document.getElementById("firstOrderBanner").classList.toggle("is-hidden", userHasOrders);
  let sent = false;
  try { sent = localStorage.getItem(TESTIMONIAL_SENT_KEY) === String(currentUser()?.id); } catch(error) { sent = false; }
  document.getElementById("testimonialBox").classList.toggle("is-hidden", sent || !orders.some((order) => order.status === "entregue"));
  renderCartExtras();
  renderPoints();
}

async function renderPoints(){
  const box = document.getElementById("pointsBox");
  let data;
  try { data = await apiRequest("/me/points"); } catch(error) { box.classList.add("is-hidden"); return; }
  box.classList.remove("is-hidden");
  const progress = Math.min(100, Math.round((data.points / data.cost) * 100));
  document.getElementById("pointsValue").textContent = `${data.points} pts`;
  document.getElementById("pointsBarFill").style.width = progress + "%";
  box.querySelector(".points-bar").setAttribute("aria-valuenow", String(Math.min(data.points, data.cost)));
  document.getElementById("pointsHint").textContent = data.points >= data.cost
    ? "Você já pode trocar seus pontos por um cupom de 10% (até R$ 10)!"
    : `Cada R$ 1 em pedidos entregues vale 1 ponto. Faltam ${data.cost - data.points} pontos para um cupom de 10% (até R$ 10).`;
  document.getElementById("redeemPointsButton").disabled = data.points < data.cost;
  document.getElementById("pointsCoupons").innerHTML = data.coupons.map((coupon) => `
      <div class="points-coupon"><span><strong>${escapeHTML(coupon.code)}</strong><small>${escapeHTML(coupon.description)}${coupon.expires_at ? ` · vale até ${new Date(coupon.expires_at).toLocaleDateString("pt-BR")}` : ""}</small></span>
      <button type="button" data-use-coupon="${escapeHTML(coupon.code)}">Usar no carrinho</button></div>`).join("");
}
document.getElementById("redeemPointsButton").addEventListener("click", async (event) => {
  const button = event.currentTarget;
  if(!confirm("Trocar 200 pontos por um cupom de 10% de desconto (até R$ 10)?")) return;
  button.disabled = true;
  const message = document.getElementById("pointsMessage");
  try {
    const result = await apiRequest("/me/points/redeem", { method: "POST", body: "{}" });
    setMessage(message, `Seu cupom ${result.code} está pronto! Ele vale por 90 dias.`, "success");
    await renderPoints();
  } catch(error) {
    setMessage(message, error.message, "error");
    button.disabled = false;
  }
});
document.getElementById("pointsCoupons").addEventListener("click", (event) => {
  const button = event.target.closest("[data-use-coupon]");
  if(!button) return;
  couponInput.value = button.dataset.useCoupon;
  closeModal(accountModal);
  openCart();
  applyCouponBtn.click();
});

const testimonialForm = document.getElementById("testimonialForm");
testimonialForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  const data = new FormData(testimonialForm);
  const message = document.getElementById("testimonialMessage");
  try {
    await apiRequest("/me/testimonial", { method: "POST", body: JSON.stringify({ text: data.get("text"), rating: Number(data.get("rating") || 5) }) });
    try { localStorage.setItem(TESTIMONIAL_SENT_KEY, String(currentUser()?.id)); } catch(error) { /* sem armazenamento */ }
    testimonialForm.reset();
    setMessage(message, "Obrigado! Seu depoimento vai aparecer no site depois que a loja aprovar. 💛", "success");
  } catch(error) {
    setMessage(message, error.message, "error");
  }
});

// ---------- Painel: "Procuram uma carta" ----------
let cardRequestFilter = "aberto";
const adminCardRequests = document.getElementById("adminCardRequests");
const CARD_REQUEST_LABELS = { aberto: "Em aberto", encontrado: "Encontrada", arquivado: "Arquivada" };
async function renderCardRequests(){
  try {
    const requests = await apiRequest(`/admin/card-requests?status=${cardRequestFilter}`);
    adminCardRequests.innerHTML = requests.length ? requests.map((request) => {
      const firstName = String(request.name).split(" ")[0];
      const text = `Olá, ${firstName}! Aqui é da Grenin Geek Store sobre a sua procura por: ${request.card}.`;
      const options = Object.entries(CARD_REQUEST_LABELS).map(([key, label]) => `<option value="${key}" ${key === request.status ? "selected" : ""}>${label}</option>`).join("");
      return `<article class="admin-alert-group" data-card-request="${request.id}">
          <div class="admin-alert-head"><strong>${escapeHTML(request.card)}</strong><small>pedido em ${new Date(request.created_at).toLocaleDateString("pt-BR")}</small></div>
          ${request.details ? `<p class="admin-help">${escapeHTML(request.details)}</p>` : ""}
          <ul><li>
            <span><strong>${escapeHTML(request.name)}</strong><small>${escapeHTML(formatPhone(request.phone))}${request.user_id ? " · tem conta" : ""}</small></span>
            <a class="admin-order-whats" href="${whatsappTo(request.phone, text)}" target="_blank" rel="noopener">WhatsApp</a>
            <label class="admin-order-status">Status<select data-request-status>${options}</select></label>
          </li></ul>
        </article>`;
    }).join("") : `<p class="empty-history">Nenhum pedido ${cardRequestFilter === "aberto" ? "em aberto" : CARD_REQUEST_LABELS[cardRequestFilter].toLowerCase()}.</p>`;
  } catch(error) {
    setMessage(adminMessage, error.message, "error");
  }
}
document.querySelectorAll("[data-request-filter]").forEach((button) => {
  button.addEventListener("click", () => {
    cardRequestFilter = button.dataset.requestFilter;
    document.querySelectorAll("[data-request-filter]").forEach((item) => item.classList.toggle("active", item === button));
    renderCardRequests();
  });
});
adminCardRequests.addEventListener("change", async (event) => {
  const select = event.target.closest("[data-request-status]");
  if(!select) return;
  const id = select.closest("[data-card-request]").dataset.cardRequest;
  try {
    await apiRequest(`/admin/card-requests/${id}`, { method: "PATCH", body: JSON.stringify({ status: select.value }) });
    setMessage(adminMessage, `Encomenda marcada como "${CARD_REQUEST_LABELS[select.value]}".`, "success");
    await renderCardRequests();
  } catch(error) {
    setMessage(adminMessage, error.message, "error");
  }
});

// ---------- Painel: depoimentos e eventos ----------
const adminTestimonials = document.getElementById("adminTestimonials");
const adminEvents = document.getElementById("adminEvents");
async function renderAdminSite(){
  try {
    const [testimonials, events] = await Promise.all([apiRequest("/admin/testimonials"), apiRequest("/admin/events")]);
    setTabBadge(document.getElementById("siteBadge"), testimonials.filter((item) => !item.active && item.user_id).length);
    adminTestimonials.innerHTML = testimonials.length ? testimonials.map((item) => {
      const pending = !item.active && item.user_id;
      return `<article class="admin-alert-group ${pending ? "is-available" : ""}" data-testimonial="${item.id}">
          <div class="admin-alert-head"><strong>${escapeHTML(item.name)}</strong><span class="testimonial-stars">${"★".repeat(item.rating)}</span>
            <span class="order-status ${item.active ? "is-ready" : pending ? "is-new" : "is-cancelled"}">${item.active ? "No site" : pending ? "Aguardando aprovação" : "Escondido"}</span></div>
          <p class="admin-help">“${escapeHTML(item.text)}”</p>
          <div class="admin-row-actions">
            <button type="button" class="admin-order-whats" data-testimonial-toggle="${item.active ? "false" : "true"}">${item.active ? "Esconder" : "Mostrar no site"}</button>
            <button type="button" class="admin-alert-remove" data-testimonial-delete>Apagar</button>
          </div>
        </article>`;
    }).join("") : `<p class="empty-history">Nenhum depoimento ainda.</p>`;
    adminEvents.innerHTML = events.length ? events.map((event) => {
      const when = formatEventDate(event.starts_at);
      const past = new Date(event.starts_at).getTime() < Date.now() - 6 * 3600000;
      return `<article class="admin-alert-group" data-event="${event.id}">
          <div class="admin-alert-head"><strong>${escapeHTML(event.title)}</strong>
            <span class="order-status ${past ? "is-done" : event.active ? "is-ready" : "is-cancelled"}">${past ? "Já aconteceu" : event.active ? "No site" : "Escondido"}</span>
            <small>${escapeHTML(when.day)} · ${escapeHTML(when.time)} · ${event.price ? formatBRL(event.price) : "grátis"}${event.spots ? ` · ${event.spots} vagas` : ""}</small></div>
          ${event.description ? `<p class="admin-help">${escapeHTML(event.description)}</p>` : ""}
          <div class="admin-row-actions">
            ${past ? "" : `<button type="button" class="admin-order-whats" data-event-toggle="${event.active ? "false" : "true"}">${event.active ? "Esconder" : "Mostrar no site"}</button>`}
            <button type="button" class="admin-alert-remove" data-event-delete>Apagar</button>
          </div>
        </article>`;
    }).join("") : `<p class="empty-history">Nenhum evento cadastrado.</p>`;
  } catch(error) {
    setMessage(adminMessage, error.message, "error");
  }
}
document.getElementById("newTestimonialForm").addEventListener("submit", async (event) => {
  event.preventDefault();
  const form = event.currentTarget;
  try {
    await apiRequest("/admin/testimonials", { method: "POST", body: JSON.stringify(Object.fromEntries(new FormData(form))) });
    form.reset();
    setMessage(adminMessage, "Depoimento adicionado ao site.", "success");
    await renderAdminSite();
    loadHomeContent();
  } catch(error) {
    setMessage(adminMessage, error.message, "error");
  }
});
document.getElementById("newEventForm").addEventListener("submit", async (event) => {
  event.preventDefault();
  const form = event.currentTarget;
  const data = Object.fromEntries(new FormData(form));
  data.startsAt = data.startsAt ? new Date(data.startsAt).toISOString() : "";
  try {
    await apiRequest("/admin/events", { method: "POST", body: JSON.stringify(data) });
    form.reset();
    setMessage(adminMessage, "Evento adicionado ao site.", "success");
    await renderAdminSite();
    loadHomeContent();
  } catch(error) {
    setMessage(adminMessage, error.message, "error");
  }
});
document.getElementById("adminSiteView").addEventListener("click", async (event) => {
  const testimonial = event.target.closest("[data-testimonial]");
  const eventCard = event.target.closest("[data-event]");
  try {
    if(testimonial && event.target.closest("[data-testimonial-toggle]")){
      await apiRequest(`/admin/testimonials/${testimonial.dataset.testimonial}`, { method: "PATCH", body: JSON.stringify({ active: event.target.closest("[data-testimonial-toggle]").dataset.testimonialToggle === "true" }) });
    } else if(testimonial && event.target.closest("[data-testimonial-delete]")){
      if(!confirm("Apagar este depoimento?")) return;
      await apiRequest(`/admin/testimonials/${testimonial.dataset.testimonial}`, { method: "DELETE" });
    } else if(eventCard && event.target.closest("[data-event-toggle]")){
      await apiRequest(`/admin/events/${eventCard.dataset.event}`, { method: "PATCH", body: JSON.stringify({ active: event.target.closest("[data-event-toggle]").dataset.eventToggle === "true" }) });
    } else if(eventCard && event.target.closest("[data-event-delete]")){
      if(!confirm("Apagar este evento?")) return;
      await apiRequest(`/admin/events/${eventCard.dataset.event}`, { method: "DELETE" });
    } else {
      return;
    }
    await renderAdminSite();
    loadHomeContent();
  } catch(error) {
    setMessage(adminMessage, error.message, "error");
  }
});

// ---------- Painel: relatório do mês ----------
const reportMonth = document.getElementById("reportMonth");
const adminReport = document.getElementById("adminReport");
const SOURCE_LABELS = { google: "Google", instagram: "Instagram", facebook: "Facebook", whatsapp: "WhatsApp", direto: "Direto / favoritos", outros: "Outros sites" };
function currentMonthValue(){
  const parts = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo", year: "numeric", month: "2-digit" }).formatToParts(new Date());
  return `${parts.find((part) => part.type === "year").value}-${parts.find((part) => part.type === "month").value}`;
}
async function renderAdminReport(){
  if(!reportMonth.value) reportMonth.value = currentMonthValue();
  reportMonth.max = currentMonthValue();
  adminReport.innerHTML = `<p class="empty-history">Carregando...</p>`;
  try {
    const report = await apiRequest(`/admin/report?month=${reportMonth.value}`);
    const conversion = report.visits ? `${((report.orders / report.visits) * 100).toFixed(1).replace(".", ",")}% das visitas viraram pedido` : "Sem visitas registradas ainda";
    const sources = Object.entries(report.visitsBySource).sort((a, b) => b[1] - a[1]);
    adminReport.innerHTML = `
      <div class="report-tiles">
        <div class="report-tile"><span>Faturamento</span><strong>${formatBRL(report.revenue)}</strong><small>${report.discounts ? `${formatBRL(report.discounts)} em descontos` : "sem descontos"}</small></div>
        <div class="report-tile"><span>Pedidos</span><strong>${report.orders}</strong><small>${report.cancelled} cancelado${report.cancelled === 1 ? "" : "s"} · ${report.shippingOrders} com envio</small></div>
        <div class="report-tile"><span>Ticket médio</span><strong>${formatBRL(report.averageTicket)}</strong><small>valor médio por pedido</small></div>
        <div class="report-tile"><span>Visitas</span><strong>${report.visits}</strong><small>${conversion}</small></div>
      </div>
      <div class="report-columns">
        <section><h5>Mais vendidos</h5>${report.topProducts.length ? `<table class="report-table"><thead><tr><th>Produto</th><th>Qtd.</th><th>Total</th></tr></thead><tbody>${report.topProducts.map((item) => `<tr><td>${escapeHTML(item.name)}</td><td>${item.quantity}</td><td>${formatBRL(item.revenue)}</td></tr>`).join("")}</tbody></table>` : `<p class="empty-history">Nenhuma venda neste mês.</p>`}</section>
        <section><h5>Clientes que mais compraram</h5>${report.topCustomers.length ? `<table class="report-table"><thead><tr><th>Cliente</th><th>Pedidos</th><th>Total</th></tr></thead><tbody>${report.topCustomers.map((item) => `<tr><td>${escapeHTML(item.name)}${item.guest ? " <small>(sem cadastro)</small>" : ""}</td><td>${item.orders}</td><td>${formatBRL(item.total)}</td></tr>`).join("")}</tbody></table>` : `<p class="empty-history">Nenhum cliente neste mês.</p>`}</section>
        <section><h5>De onde vieram as visitas</h5>${sources.length ? `<table class="report-table"><thead><tr><th>Origem</th><th>Visitas</th><th>%</th></tr></thead><tbody>${sources.map(([source, count]) => `<tr><td>${SOURCE_LABELS[source] || source}</td><td>${count}</td><td>${Math.round((count / report.visits) * 100)}%</td></tr>`).join("")}</tbody></table>` : `<p class="empty-history">O contador começa a registrar depois da publicação.</p>`}</section>
      </div>`;
  } catch(error) {
    adminReport.innerHTML = "";
    setMessage(adminMessage, error.message, "error");
  }
}
reportMonth.addEventListener("change", renderAdminReport);

// ---------- Recuperar e alterar senha ----------
function formatCpf(value){
  const digits = String(value || "").replace(/\D/g, "").slice(0, 11);
  return digits.replace(/(\d{3})(\d{3})(\d{3})(\d{0,2})/, (all, a, b, c, d) => `${a}.${b}.${c}${d ? "-" + d : ""}`);
}

function showForgotForm(show){
  loginForm.classList.toggle("is-hidden", show);
  forgotForm.classList.toggle("is-hidden", !show);
  setMessage(forgotMessage, "", "");
  setMessage(loginMessage, "", "");
  if(show){
    const typedCpf = loginForm.querySelector('[name="cpf"]').value;
    if(typedCpf) forgotForm.querySelector('[name="cpf"]').value = typedCpf;
    forgotForm.querySelector('[name="cpf"]').focus();
  }
}

document.getElementById("forgotPasswordButton").addEventListener("click", () => showForgotForm(true));
document.getElementById("forgotBackButton").addEventListener("click", () => showForgotForm(false));
forgotForm.addEventListener("submit", (event) => {
  event.preventDefault();
  const cpf = normalizeCpf(forgotForm.querySelector('[name="cpf"]').value);
  if(cpf.length !== 11){
    setMessage(forgotMessage, "Digite o CPF da sua conta com 11 números.", "error");
    return;
  }
  const message = `Olá! Esqueci a senha da minha conta na Grenin Geek Store. Meu CPF é ${formatCpf(cpf)}. Pode me enviar uma senha temporária?`;
  window.open(whatsappLink(message), "_blank", "noopener");
  setMessage(forgotMessage, "Pronto! Envie a mensagem no WhatsApp e aguarde a senha temporária. Depois volte aqui e entre com ela.", "success");
});

function showPasswordForm(forced){
  passwordForm.dataset.mode = forced ? "forced" : "voluntary";
  passwordForm.reset();
  setMessage(passwordMessage, "", "");
  document.getElementById("passwordFormTitle").textContent = forced ? "Crie uma senha nova" : "Alterar senha";
  document.getElementById("passwordFormHint").textContent = forced
    ? "Você entrou com uma senha temporária. Para continuar, escolha uma senha nova com pelo menos 8 caracteres."
    : "Escolha uma senha nova com pelo menos 8 caracteres. Por segurança, suas outras sessões abertas serão encerradas.";
  const askCurrent = !(forced && lastLoginPassword);
  document.getElementById("currentPasswordField").classList.toggle("is-hidden", !askCurrent);
  passwordForm.querySelector('[name="currentPassword"]').required = askCurrent;
  document.getElementById("passwordCancelButton").classList.toggle("is-hidden", forced);
  passwordForm.classList.remove("is-hidden");
  accountMain.classList.add("is-hidden");
  passwordForm.querySelector(askCurrent ? '[name="currentPassword"]' : '[name="newPassword"]').focus();
}

function hidePasswordForm(){
  passwordForm.classList.add("is-hidden");
  passwordForm.dataset.mode = "";
  passwordForm.reset();
  accountMain.classList.remove("is-hidden");
}

document.getElementById("changePasswordButton").addEventListener("click", () => {
  setMessage(accountMessage, "", "");
  showPasswordForm(false);
});
document.getElementById("passwordCancelButton").addEventListener("click", hidePasswordForm);
passwordForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  const data = new FormData(passwordForm);
  const forced = passwordForm.dataset.mode === "forced";
  const currentPassword = forced && lastLoginPassword ? lastLoginPassword : String(data.get("currentPassword") || "");
  const newPassword = String(data.get("newPassword") || "");
  if(newPassword.length < 8){
    setMessage(passwordMessage, "A nova senha precisa ter pelo menos 8 caracteres.", "error");
    return;
  }
  if(newPassword !== data.get("confirmPassword")){
    setMessage(passwordMessage, "As duas senhas novas não são iguais.", "error");
    return;
  }
  try {
    const result = await apiRequest("/me/password", { method: "POST", body: JSON.stringify({ currentPassword, newPassword }) });
    sessionUser = result.user;
    lastLoginPassword = "";
    hidePasswordForm();
    await renderAccount();
    setMessage(accountMessage, "Senha alterada com sucesso!", "success");
    resumeCheckoutIfNeeded();
  } catch(error) {
    setMessage(passwordMessage, error.message, "error");
  }
});

// Painel admin: buscar cliente pelo CPF e gerar senha temporária.
let adminCustomer = null;
function renderCustomerResult(temporary){
  const customer = adminCustomer;
  if(!customer){
    customerResult.innerHTML = "";
    return;
  }
  const isAdminAccount = customer.role === "admin";
  const created = customer.created_at ? new Date(customer.created_at).toLocaleDateString("pt-BR") : "-";
  const pending = customer.must_change_password ? `<span class="admin-status is-inactive">Senha temporária pendente</span>` : "";
  let tempBox = "";
  if(temporary){
    const firstName = String(temporary.name || "").split(" ")[0];
    const text = `Olá, ${firstName}! Sua senha temporária da Grenin Geek Store é: ${temporary.temporaryPassword}\nEla vale por ${temporary.expiresInHours} horas. Entre no site, use seu CPF e essa senha, e crie uma senha nova.`;
    tempBox = `<div class="temp-password-box">
        <span>Senha temporária</span>
        <strong data-temp-password>${escapeHTML(temporary.temporaryPassword)}</strong>
        <textarea readonly rows="3" data-temp-message>${escapeHTML(text)}</textarea>
        <button class="modal-primary" type="button" data-copy-temp>Copiar mensagem para o WhatsApp</button>
      </div>`;
  }
  customerResult.innerHTML = `<article class="customer-card">
      <div class="customer-card-head"><strong>${escapeHTML(customer.name)}</strong>${pending}</div>
      <small>CPF ${escapeHTML(formatCpf(customer.cpf))} · cliente desde ${escapeHTML(created)}</small>
      <small>${escapeHTML(customer.street)}, ${escapeHTML(customer.number)} · ${escapeHTML(customer.neighborhood)} · CEP ${escapeHTML(customer.cep)}</small>
      ${isAdminAccount
        ? `<p class="admin-help">Esta é uma conta de administrador. A senha dela não pode ser trocada pelo painel.</p>`
        : `<button class="modal-secondary" type="button" data-reset-password>Gerar senha temporária</button>`}
      ${tempBox}
    </article>`;
}

customerSearchForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  const cpf = normalizeCpf(customerSearchForm.querySelector("input").value);
  adminCustomer = null;
  renderCustomerResult();
  if(cpf.length !== 11){
    setMessage(adminMessage, "Digite o CPF com 11 números.", "error");
    return;
  }
  try {
    adminCustomer = await apiRequest(`/admin/users?cpf=${cpf}`);
    setMessage(adminMessage, "", "");
    renderCustomerResult();
  } catch(error) {
    setMessage(adminMessage, error.message, "error");
  }
});

customerResult.addEventListener("click", async (event) => {
  if(event.target.closest("[data-reset-password]") && adminCustomer){
    const ok = confirm(`Gerar uma senha temporária para ${adminCustomer.name}?\n\nA senha atual dele deixa de funcionar e ele sai da conta em todos os aparelhos.`);
    if(!ok) return;
    try {
      const result = await apiRequest(`/admin/users/${adminCustomer.id}/reset-password`, { method: "POST", body: "{}" });
      adminCustomer.must_change_password = true;
      renderCustomerResult(result);
      setMessage(adminMessage, "Senha temporária gerada. Copie a mensagem e envie para o cliente.", "success");
    } catch(error) {
      setMessage(adminMessage, error.message, "error");
    }
    return;
  }
  const copyButton = event.target.closest("[data-copy-temp]");
  if(copyButton){
    const textarea = customerResult.querySelector("[data-temp-message]");
    try {
      await navigator.clipboard.writeText(textarea.value);
    } catch(error) {
      textarea.select();
      document.execCommand("copy");
    }
    copyButton.textContent = "Mensagem copiada!";
  }
});

function saveCart(){
  localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(cart));
}

function openCart(){
  cartSidebar.classList.add("active");
  cartOverlay.classList.add("active");
}

function closeCart(){
  cartSidebar.classList.remove("active");
  cartOverlay.classList.remove("active");
}

cartButton.addEventListener("click", openCart);
closeCartBtn.addEventListener("click", closeCart);
cartOverlay.addEventListener("click", closeCart);

function bumpCartButton(){
  cartButton.classList.remove("bump");
  void cartButton.offsetWidth; // reinicia a animação mesmo em cliques seguidos
  cartButton.classList.add("bump");
}

function getCartQuantity(id){
  const item = cart.find((i) => i.id === id);
  return item ? item.quantity : 0;
}

function addToCart(id, btnEl){
  const product = PRODUCTS_BY_ID[id];
  const currentQty = getCartQuantity(id);

  if(currentQty >= product.stock){
    if(btnEl){
      const original = btnEl.textContent;
      btnEl.classList.add("limit");
      btnEl.textContent = "Limite em estoque!";
      setTimeout(() => {
        btnEl.classList.remove("limit");
        btnEl.textContent = original;
      }, 1200);
    }
    return;
  }

  const existing = cart.find((item) => item.id === id);

  if(existing){
    existing.quantity += 1;
  } else {
    cart.push({ id: id, quantity: 1 });
  }

  saveCart();
  updateCart();
  bumpCartButton();
  openCart();

  // Mostrar mensagem de pré-venda se aplicável
  if(product.is_preorder){
    showPreorderMessage(product.name);
  }

  if(btnEl){
    const original = btnEl.textContent;
    btnEl.classList.add("added");
    btnEl.textContent = product.is_preorder ? "✓ Pré-encomendado" : "✓ Adicionado";
    setTimeout(() => {
      btnEl.classList.remove("added");
      btnEl.textContent = original;
    }, 900);
  }
}

// Função para mostrar mensagem de pré-venda
function showPreorderMessage(productName){
  const message = document.createElement("div");
  message.className = "preorder-alert";
  message.innerHTML = `
    <div class="preorder-alert-content">
      <h4>📅 Produto em Pré-venda</h4>
      <p><strong>"${escapeHTML(productName)}"</strong> está em pré-venda!</p>
      <p>O prazo para entrega ou busca deve ser consultado em nosso <strong>Instagram</strong> ou <strong>WhatsApp</strong>.</p>
      <p>Garantir na pré-venda apenas te garante o produto antes de todo mundo e <strong>não a pronta entrega</strong>.</p>
      <button type="button" class="alert-close">Entendi</button>
    </div>
  `;
  document.body.appendChild(message);
  
  // Auto-remover após 8 segundos
  const timeout = setTimeout(() => message.remove(), 8000);
  
  // Remover ao clicar no botão
  message.querySelector(".alert-close").addEventListener("click", () => {
    clearTimeout(timeout);
    message.remove();
  });
}

function changeQuantity(id, delta){
  const item = cart.find((i) => i.id === id);
  if(!item) return;

  const product = PRODUCTS_BY_ID[item.id];

  if(delta > 0 && item.quantity >= product.stock){
    return;
  }

  item.quantity += delta;
  if(item.quantity <= 0){
    cart = cart.filter((i) => i.id !== id);
  }

  saveCart();
  updateCart();
}

function removeFromCart(id){
  cart = cart.filter((i) => i.id !== id);
  saveCart();
  updateCart();
}

// Delegação de eventos: um listener só, cuida de +, − e remover em qualquer item
cartItemsEl.addEventListener("click", (e) => {
  const btn = e.target.closest("button[data-action]");
  if(!btn) return;
  const id = btn.dataset.id;
  const action = btn.dataset.action;
  if(action === "inc") changeQuantity(id, 1);
  if(action === "dec") changeQuantity(id, -1);
  if(action === "remove") removeFromCart(id);
});

function cartSubtotal(){
  return cart.reduce((sum, item) => sum + PRODUCTS_BY_ID[item.id].price * item.quantity, 0);
}

function updateCart(){
  if(cart.length === 0){
    cartItemsEl.innerHTML = `<p class="cart-empty">Seu carrinho está vazio.<br>Adicione produtos do catálogo para começar.</p>`;
    cartSubtotalEl.textContent = formatBRL(0);
    cartDiscountRow.classList.remove("show");
    cartTotalEl.textContent = formatBRL(0);
    cartCountEl.textContent = "0";
    renderCartExtras();
    return;
  }

  let count = 0;

  cartItemsEl.innerHTML = cart.map((item) => {
    const product = PRODUCTS_BY_ID[item.id];
    const subtotal = product.price * item.quantity;
    count += item.quantity;

    const imageHtml = product.image
      ? `<img src="${escapeHTML(product.image)}" alt="${escapeHTML(product.name)}">`
      : "";

    const atLimit = item.quantity >= product.stock;
    const limitMessage = atLimit ? `<p class="cart-item-limit">Limite em estoque atingido</p>` : "";

    return `
      <div class="cart-item">
        ${imageHtml}
        <div class="cart-info">
          <h4>${escapeHTML(product.name)}</h4>
          <p>${formatBRL(product.price)} cada</p>
          <div class="cart-controls">
            <button type="button" data-action="dec" data-id="${item.id}" aria-label="Diminuir quantidade">−</button>
            <span>${item.quantity}</span>
            <button type="button" data-action="inc" data-id="${item.id}" aria-label="Aumentar quantidade" ${atLimit ? "disabled" : ""}>+</button>
            <button type="button" data-action="remove" data-id="${item.id}" aria-label="Remover item">🗑️</button>
          </div>
          ${limitMessage}
        </div>
      </div>
    `;
  }).join("");

  const subtotal = cartSubtotal();
  const discount = couponDiscount(subtotal);
  const total = subtotal - discount;

  cartSubtotalEl.textContent = formatBRL(subtotal);
  cartCountEl.textContent = String(count);

  if(appliedCoupon){
    cartDiscountRow.classList.add("show");
    cartDiscountLabelEl.textContent = appliedCoupon.code;
    cartDiscountValueEl.textContent = "- " + formatBRL(discount);
  } else {
    cartDiscountRow.classList.remove("show");
  }

  cartTotalEl.textContent = formatBRL(total);
  renderCartExtras();
}

applyCouponBtn.addEventListener("click", async () => {
  const code = couponInput.value.trim().toUpperCase();

  if(!code){
    couponMessageEl.textContent = "Digite um código de cupom.";
    couponMessageEl.className = "coupon-message error";
    return;
  }

  applyCouponBtn.disabled = true;
  try {
    const coupon = await apiRequest(`/coupons/${encodeURIComponent(code)}`);
    if(coupon.singleUse && !currentUser()){
      appliedCoupon = null;
      openAccount();
      setMessage(loginMessage, "Entre ou crie sua conta para usar este cupom.", "error");
      couponMessageEl.textContent = "Este cupom exige login e só pode ser usado uma vez por conta.";
      couponMessageEl.className = "coupon-message error";
    } else {
      appliedCoupon = { code: coupon.code, percent: coupon.percent, singleUse: coupon.singleUse, maxDiscount: coupon.maxDiscount ?? null };
      couponMessageEl.textContent = `Cupom aplicado! ${Math.round(coupon.percent * 100)}% de desconto${coupon.maxDiscount ? ` (até ${formatBRL(coupon.maxDiscount)})` : ""}.`;
      couponMessageEl.className = "coupon-message success";
    }
  } catch(error) {
    appliedCoupon = null;
    couponMessageEl.textContent = error.message;
    couponMessageEl.className = "coupon-message error";
  } finally {
    applyCouponBtn.disabled = false;
  }

  updateCart();
});

// Desconto do cupom, respeitando o limite em reais (cupons de pontos).
function couponDiscount(subtotal){
  if(!appliedCoupon) return 0;
  let discount = Math.round((subtotal * appliedCoupon.percent + Number.EPSILON) * 100) / 100;
  if(appliedCoupon.maxDiscount) discount = Math.min(discount, appliedCoupon.maxDiscount);
  return discount;
}

function orderTotals(delivery = "pickup"){
  const subtotal = cartSubtotal();
  const discount = couponDiscount(subtotal);
  return { subtotal, discount, shipping: 0, total: subtotal - discount };
}

/* ---------- Compra sem cadastro (só retirada na loja) ---------- */
const GUEST_STORAGE_KEY = "grenin-guest";
const guestFields = document.getElementById("guestFields");
const guestNameInput = checkoutForm.querySelector('[name="guestName"]');
const guestPhoneInput = checkoutForm.querySelector('[name="guestPhone"]');
const shippingOption = document.getElementById("shippingOption");
const shippingHint = document.getElementById("shippingHint");
let resumeCheckoutAfterLogin = false;

function readGuest(){
  try { return JSON.parse(localStorage.getItem(GUEST_STORAGE_KEY)) || {}; } catch(error) { return {}; }
}
function saveGuest(guest){
  try { localStorage.setItem(GUEST_STORAGE_KEY, JSON.stringify(guest)); } catch(error) { /* navegador sem armazenamento */ }
}
function formatPhone(value){
  const digits = value.replace(/\D/g, "").slice(0, 11);
  if(digits.length <= 2) return digits;
  if(digits.length <= 6) return `(${digits.slice(0, 2)}) ${digits.slice(2)}`;
  if(digits.length <= 10) return `(${digits.slice(0, 2)}) ${digits.slice(2, 6)}-${digits.slice(6)}`;
  return `(${digits.slice(0, 2)}) ${digits.slice(2, 7)}-${digits.slice(7)}`;
}
guestPhoneInput.addEventListener("input", () => { guestPhoneInput.value = formatPhone(guestPhoneInput.value); });

// Leva o cliente para entrar/criar conta e, depois do login, volta para o checkout.
function loginToCheckout(message){
  resumeCheckoutAfterLogin = true;
  closeModal(checkoutModal);
  openAccount();
  setMessage(loginMessage, message, "error");
}
document.getElementById("checkoutLogin").addEventListener("click", () => loginToCheckout("Entre na sua conta para finalizar a compra."));
shippingOption.addEventListener("click", (event) => {
  if(currentUser()) return;
  event.preventDefault();
  loginToCheckout("Para receber em casa, entre ou crie sua conta com o endereço de entrega.");
});

function openCheckout(){
  if(cart.length === 0){
    alert("Seu carrinho está vazio!");
    return;
  }
  if(currentUser()?.mustChangePassword){
    resumeCheckoutAfterLogin = true;
    closeCart();
    openAccount();
    return;
  }
  const isGuest = !currentUser();
  guestFields.classList.toggle("is-hidden", !isGuest);
  guestNameInput.required = isGuest;
  guestPhoneInput.required = isGuest;
  shippingOption.classList.toggle("is-locked", isGuest);
  shippingHint.textContent = isGuest ? "Para envio, entre ou crie sua conta." : "A taxa de envio poderá ser cobrada.";
  if(isGuest){
    checkoutForm.querySelector('input[name="delivery"][value="pickup"]').checked = true;
    const saved = readGuest();
    if(saved.name && !guestNameInput.value) guestNameInput.value = saved.name;
    if(saved.phone && !guestPhoneInput.value) guestPhoneInput.value = formatPhone(saved.phone);
  }
  checkoutMessage.textContent = "";
  checkoutTotal.textContent = formatBRL(orderTotals().total);
  openModal(checkoutModal);
}

// Depois de entrar ou criar conta a partir do checkout, reabre o checkout.
function resumeCheckoutIfNeeded(){
  if(!resumeCheckoutAfterLogin || !currentUser() || currentUser().mustChangePassword || cart.length === 0) return;
  resumeCheckoutAfterLogin = false;
  closeModal(accountModal);
  openCheckout();
}

finishOrderBtn.addEventListener("click", openCheckout);
document.querySelectorAll("input[name=delivery]").forEach((input) => {
  input.addEventListener("change", () => {
    checkoutTotal.textContent = formatBRL(orderTotals(input.value).total);
  });
});

checkoutForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  const user = currentUser();
  const guest = user ? null : {
    name: guestNameInput.value.trim(),
    phone: guestPhoneInput.value.replace(/\D/g, "")
  };
  if(guest && guest.name.length < 3){
    setMessage(checkoutMessage, "Informe seu nome.", "error");
    guestNameInput.focus();
    return;
  }
  if(guest && (guest.phone.length < 10 || guest.phone.length > 11)){
    setMessage(checkoutMessage, "Informe um WhatsApp válido com DDD.", "error");
    guestPhoneInput.focus();
    return;
  }
  const delivery = guest ? "pickup" : new FormData(checkoutForm).get("delivery");
  const totals = orderTotals(delivery);
  const items = cart.map((item) => ({ id: item.id, quantity: item.quantity }));
  const coupon = appliedCoupon ? { couponCode: appliedCoupon.code } : {};
  const submitButton = checkoutForm.querySelector('button[type="submit"]');
  submitButton.disabled = true;
  try {
    if(guest){
      await apiRequest("/orders/guest", { method: "POST", body: JSON.stringify({ ...guest, items, ...coupon }) });
      saveGuest(guest);
    } else {
      await apiRequest("/orders", { method: "POST", body: JSON.stringify({ delivery, items, ...coupon }) });
    }
  } catch(error) {
    setMessage(checkoutMessage, error.message, "error");
    return;
  } finally {
    submitButton.disabled = false;
  }
  const lines = cart.map((item) => {
    const product = PRODUCTS_BY_ID[item.id];
    return `${item.quantity}x ${product.name} - ${formatBRL(product.price * item.quantity)}`;
  }).join("\n");
  let message = `Olá! Gostaria de fazer um pedido na Grenin Geek Store:\n\n${lines}\n\nSubtotal: ${formatBRL(totals.subtotal)}`;
  if(appliedCoupon) message += `\nCupom ${appliedCoupon.code}: - ${formatBRL(totals.discount)}`;
  message += delivery === "shipping" ? "\nForma de recebimento: Envio\nA taxa de envio poderá ser cobrada." : "\nForma de recebimento: Retirada na loja";
  message += `\nTotal: ${formatBRL(totals.total)}\n\n`;
  message += guest
    ? `Cliente: ${guest.name}\nWhatsApp: ${formatPhone(guest.phone)}\n(Compra sem cadastro)`
    : `Cliente: ${user.name}\nCPF: ${user.cpf}\nEndereço: ${user.street}, ${user.number}, ${user.neighborhood}, CEP ${user.cep}. ${user.complement}`;

  cart = [];
  saveCart();
  updateCart();
  closeModal(checkoutModal);
  closeCart();
  if(user) renderAccount();
  // Atualiza o estoque mostrado no catálogo depois do pedido.
  loadProducts().then(renderProducts).catch(() => {});
  window.open(whatsappLink(message), "_blank", "noopener");
});

questionOrderBtn.addEventListener("click", () => {
  if(cart.length === 0){
    alert("Seu carrinho está vazio! Adicione produtos para tirar dúvidas sobre eles.");
    return;
  }

  const lines = cart.map((item) => "- " + PRODUCTS_BY_ID[item.id].name).join("\n");
  const message =
    `Olá! Tenho dúvidas sobre os seguintes produtos:\n${lines}`;

  window.open(whatsappLink(message), "_blank", "noopener");
});

/* =========================================================
   ZOOM NA IMAGEM (LIGHTBOX)
   ========================================================= */

const lightbox = document.getElementById("lightbox");
const lightboxImg = document.getElementById("lightboxImg");
const lightboxClose = document.getElementById("lightboxClose");

function openLightbox(src, alt){
  lightboxImg.src = src;
  lightboxImg.alt = alt;
  lightbox.classList.add("active");
  document.body.style.overflow = "hidden";
}

function closeLightbox(){
  lightbox.classList.remove("active");
  document.body.style.overflow = "";
}

// Clique em qualquer foto de produto dentro do catálogo abre o zoom
binder.addEventListener("click", (e) => {
  const img = e.target.closest(".card-img img");
  if(!img) return;
  openLightbox(img.src, img.alt);
});

lightboxClose.addEventListener("click", closeLightbox);
lightbox.addEventListener("click", (e) => {
  if(e.target === lightbox) closeLightbox();
});
// Esc fecha o que estiver aberto por cima: zoom, janela (conta/checkout) ou carrinho.
document.addEventListener("keydown", (e) => {
  if(e.key !== "Escape") return;
  if(lightbox.classList.contains("active")) return closeLightbox();
  const openModals = document.querySelectorAll(".modal-backdrop.active");
  if(openModals.length) return closeModal(openModals[openModals.length - 1]);
  if(cartSidebar.classList.contains("active")) closeCart();
});

/* =========================================================
   INICIALIZAÇÃO
   ========================================================= */

async function initializeStore(){
  try {
    await loadProducts();
  } catch(error) {
    console.error(error);
  }
  if(sessionToken){
    try {
      const result = await apiRequest("/me");
      sessionUser = result.user;
    } catch(error) {
      sessionToken = "";
      localStorage.removeItem(SESSION_TOKEN_KEY);
    }
  }
  renderProducts();
  updateCart();
  addProductFromUrl();
  openStockAlertFromUrl();
  if(productsFromApi){
    loadHomeContent();
    trackVisit("inicio");
  }
  await renderAccount();
}

// Páginas de produto mandam para "?add=<id>": coloca o item no carrinho e limpa o endereço.
function addProductFromUrl(){
  const params = new URLSearchParams(window.location.search);
  const id = params.get("add");
  if(!id) return;
  params.delete("add");
  const query = params.toString();
  history.replaceState(null, "", window.location.pathname + (query ? "?" + query : "") + window.location.hash);
  const product = PRODUCTS_BY_ID[id];
  if(!product || product.stock <= 0) return;
  if(getCartQuantity(id) === 0) addToCart(id);
  else openCart();
}

// Página de produto esgotado manda para "?avise=<id>": abre o pedido de aviso.
function openStockAlertFromUrl(){
  const params = new URLSearchParams(window.location.search);
  const id = params.get("avise");
  if(!id) return;
  params.delete("avise");
  const query = params.toString();
  history.replaceState(null, "", window.location.pathname + (query ? "?" + query : "") + window.location.hash);
  const product = PRODUCTS_BY_ID[id];
  if(product && product.stock <= 0) openStockAlert(product);
}

initializeStore();
