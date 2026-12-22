#!/usr/bin/env node
/* =========================================================
   Gera páginas estáticas para o Google (SEO):
   - produto/<id>.html   → uma página por produto, com preço e estoque
   - categoria/<id>.html → uma página por categoria com produtos
   - sitemap.xml         → lista de todas as páginas
   - bloco de categorias no rodapé do index.html

   Roda sozinho todo dia pelo GitHub Actions (.github/workflows/seo-pages.yml).
   Para rodar manualmente:  node scripts/gerar-paginas-seo.mjs
   Para testar com um arquivo local:  PRODUCTS_JSON=produtos.json node scripts/gerar-paginas-seo.mjs
   ========================================================= */

import { readFile, writeFile, mkdir, rm } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const SITE_URL = (process.env.SITE_URL || "https://grenin-cmd.github.io/grenin-geek/").replace(/\/?$/, "/");
const STORE = {
  name: "Grenin Geek Store",
  city: "Cláudio/MG",
  street: "Rua Argentina, 54 - Novo Mundo",
  whatsapp: "5537999449137",
  instagram: "https://instagram.com/greningeekstore"
};

const CATEGORIES = {
  "pokemon-tcg": {
    label: "Pokémon TCG",
    title: "Pokémon TCG em Cláudio/MG: boosters, blisters e boxes",
    intro: "Boosters, blisters e boxes de Pokémon Estampas Ilustradas (Pokémon TCG) para abrir, colecionar e montar seu deck. Retire na loja em Cláudio/MG ou peça pelo WhatsApp para envio."
  },
  mangas: {
    label: "Mangás",
    title: "Mangás novos e usados em Cláudio/MG",
    intro: "Volumes de mangá novos e usados para começar ou completar sua coleção. O estado de cada volume aparece na descrição do produto."
  },
  colecionaveis: {
    label: "Colecionáveis",
    title: "Colecionáveis geek em Cláudio/MG",
    intro: "Itens colecionáveis de animes, games e cultura geek, selecionados para quem gosta de montar a estante."
  },
  acessorios: {
    label: "Acessórios",
    title: "Acessórios para card games: sleeves e proteção de cartas",
    intro: "Sleeves e acessórios para proteger suas cartas de Pokémon TCG e outros card games."
  },
  rpg: {
    label: "RPG",
    title: "RPG de mesa em Cláudio/MG",
    intro: "Produtos para RPG de mesa: livros, dados e acessórios para suas sessões."
  },
  cartas: {
    label: "Cartas avulsas",
    title: "Cartas avulsas de Pokémon TCG com conservação informada",
    intro: "Cartas avulsas para completar seu deck ou sua coleção. Cada carta tem a conservação informada: NM (Near Mint), SP (Slightly Played), MP (Moderately Played), HP (Heavily Played) ou DMG (Danificada)."
  }
};
const CONDITIONS = { NM: "Near Mint", SP: "Slightly Played", MP: "Moderately Played", HP: "Heavily Played", DMG: "Danificada" };

/* ---------- helpers ---------- */
const esc = (value) => String(value ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const jsonLd = (data) => `<script type="application/ld+json">${JSON.stringify(data).replace(/</g, "\\u003c")}</script>`;
const brl = (value) => "R$ " + Number(value).toFixed(2).replace(".", ",");
const safeId = (id) => String(id).toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9-]+/g, "-").replace(/^-+|-+$/g, "");
const isRemote = (src) => /^https?:\/\//i.test(src);
const imageSrc = (image, prefix) => !image ? "" : isRemote(image) ? image : prefix + encodeURI(image);
const imageAbs = (image) => !image ? SITE_URL + "assets/og-image.jpg" : isRemote(image) ? image : SITE_URL + encodeURI(image);
const whatsapp = (text) => `https://wa.me/${STORE.whatsapp}?text=${encodeURIComponent(text)}`;
const truncate = (text, max) => text.length <= max ? text : text.slice(0, max - 1).replace(/\s+\S*$/, "") + "…";

function availability(product) {
  if (product.stock <= 0) return { label: "Esgotado", schema: "https://schema.org/OutOfStock", className: "is-out" };
  if (product.is_preorder) return { label: "Pré-venda", schema: "https://schema.org/PreOrder", className: "is-preorder" };
  return { label: product.stock === 1 ? "Última unidade" : "Em estoque", schema: "https://schema.org/InStock", className: "is-in" };
}
function itemCondition(product) {
  const used = /usad/i.test(product.desc || "") || (product.category === "cartas" && product.condition && product.condition !== "NM");
  return used ? "https://schema.org/UsedCondition" : "https://schema.org/NewCondition";
}
function productDescription(product) {
  const category = CATEGORIES[product.category]?.label || "Produto";
  const desc = String(product.desc || "").trim().replace(/\.?$/, ".");
  const condition = product.condition ? ` Conservação: ${product.condition} (${CONDITIONS[product.condition] || product.condition}).` : "";
  return `${product.name} por ${brl(product.price)} na ${STORE.name}. ${category}.${desc !== "." ? " " + desc : ""}${condition} Retire na loja em ${STORE.city} ou receba em casa.`;
}

async function readApiUrl() {
  const html = await readFile(path.join(ROOT, "index.html"), "utf8");
  const apiUrl = process.env.API_URL || html.match(/window\.GRENIN_API_URL\s*=\s*"([^"]+)"/)?.[1];
  if (!apiUrl) throw new Error("Não encontrei window.GRENIN_API_URL no index.html.");
  return apiUrl.replace(/\/$/, "");
}

async function loadProducts() {
  if (process.env.PRODUCTS_JSON) return JSON.parse(await readFile(process.env.PRODUCTS_JSON, "utf8"));
  const apiUrl = await readApiUrl();
  // Tenta até 4 vezes: falhas passageiras de rede/DNS no GitHub Actions acontecem.
  for (let attempt = 1; ; attempt++) {
    try {
      const response = await fetch(apiUrl.replace(/\/$/, "") + "/products");
      if (!response.ok) throw new Error(`A API respondeu ${response.status}.`);
      return await response.json();
    } catch (error) {
      if (attempt >= 4) throw new Error(`Não foi possível ler os produtos da API depois de ${attempt} tentativas: ${error.cause?.code || error.message}`);
      console.warn(`Tentativa ${attempt} falhou (${error.cause?.code || error.message}). Tentando de novo em ${attempt * 15}s...`);
      await new Promise((resolve) => setTimeout(resolve, attempt * 15000));
    }
  }
}

/* ---------- partes comuns das páginas ---------- */
function head({ title, description, canonical, image, type = "website", extra = "" }) {
  return `<!DOCTYPE html>
<html lang="pt-BR">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>${esc(title)}</title>
<meta name="description" content="${esc(description)}">
<link rel="canonical" href="${esc(canonical)}">
<meta name="theme-color" content="#131024">
<meta property="og:site_name" content="${STORE.name}">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(description)}">
<meta property="og:type" content="${type}">
<meta property="og:url" content="${esc(canonical)}">
<meta property="og:image" content="${esc(image)}">
<meta property="og:locale" content="pt_BR">
<meta name="twitter:card" content="summary_large_image">
${extra}<link rel="icon" type="image/png" sizes="32x32" href="../assets/favicon-32.png">
<link rel="icon" type="image/png" sizes="192x192" href="../assets/favicon-192.png">
<link rel="apple-touch-icon" href="../assets/apple-touch-icon.png">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Kanit:wght@600;700;800&family=IBM+Plex+Sans:wght@400;500;600&family=Space+Mono:wght@400;700&display=swap" rel="stylesheet">
<link rel="stylesheet" href="../css/style.css">
<link rel="stylesheet" href="../css/pages.css">
</head>
<body>
<header>
  <div class="header-inner">
    <a class="logo" href="../">
      <span class="logo-mark"><img src="../assets/grenin-logo.webp" alt="" width="36" height="36"></span>
      <span>${STORE.name}<span class="small">TCG &amp; Cultura Geek</span></span>
    </a>
    <div class="header-actions">
      <a class="btn-ghost page-header-link" href="../#catalogo">Ver catálogo</a>
      <a class="header-cta" href="https://wa.me/${STORE.whatsapp}" target="_blank" rel="noopener" aria-label="Fale conosco pelo WhatsApp">
        <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M20.5 11.5a8.5 8.5 0 0 1-12.6 7.4L3 20l1.2-4.7A8.5 8.5 0 1 1 20.5 11.5Z"></path></svg>
        <span>WhatsApp</span>
      </a>
    </div>
  </div>
</header>
<main class="page-main">
`;
}

// Contador de visitas: uma vez por visita (sessão), só a origem e o tipo de página.
function visitScript(page) {
  return `<script>(function(){try{if(sessionStorage.getItem("grenin-visit"))return;sessionStorage.setItem("grenin-visit","1")}catch(e){return}var q=new URLSearchParams(location.search),u=(q.get("utm_source")||"").toLowerCase(),h="";try{h=document.referrer?new URL(document.referrer).hostname:""}catch(e){}var t=u||h,s="outros";if(!t||(h===location.hostname&&!u))s="direto";else if(/google\\./.test(t)||t==="google")s="google";else if(/instagram/.test(t))s="instagram";else if(/facebook|fb\\.|^fb$/.test(t))s="facebook";else if(/whatsapp|wa\\.me/.test(t))s="whatsapp";fetch(${JSON.stringify(API_URL + "/visit")},{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({source:s,page:${JSON.stringify(page)}}),keepalive:true}).catch(function(){})})();</script>`;
}

function footer(categoriesWithProducts, page) {
  return `</main>
<footer>
  <div class="wrap">
    <div class="footer-inner">
      <div>
        <strong style="color:var(--text)">${STORE.name}</strong><br>
        ${esc(STORE.street)} - ${esc(STORE.city)}<br>
        Segunda a Sexta (08:00 - 19:00)
      </div>
      <nav aria-label="Categorias">
        <strong style="color:var(--text)">Categorias</strong><br>
        ${categoriesWithProducts.map((id) => `<a href="../categoria/${id}.html">${esc(CATEGORIES[id].label)}</a>`).join("<br>\n        ")}
      </nav>
      <div>
        <a href="https://wa.me/${STORE.whatsapp}" target="_blank" rel="noopener">WhatsApp: (37) 99944-9137</a><br>
        <a href="${STORE.instagram}" target="_blank" rel="noopener">Instagram: @greningeekstore</a>
      </div>
    </div>
    <p class="footer-legal">Preços e estoque atualizados diariamente e podem variar. Confirme o pedido pelo WhatsApp. Produtos e imagens de terceiros pertencem aos seus respectivos detentores.</p>
  </div>
</footer>
${visitScript(page)}
</body>
</html>
`;
}

function breadcrumb(items) {
  const html = `<nav class="breadcrumb" aria-label="Você está em"><ol>${items.map((item, index) =>
    index === items.length - 1 ? `<li aria-current="page">${esc(item.name)}</li>` : `<li><a href="${esc(item.href)}">${esc(item.name)}</a></li>`
  ).join("")}</ol></nav>`;
  const schema = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map((item, index) => ({ "@type": "ListItem", position: index + 1, name: item.name, item: item.url }))
  };
  return { html, schema };
}

function miniCard(product, prefix) {
  const status = availability(product);
  const color = `var(--cat-${product.category}, var(--type-electric))`;
  return `<a class="mini-card" href="${prefix}produto/${safeId(product.id)}.html" style="--cardcolor:${color}">
      <span class="mini-card-img">${product.image ? `<img src="${esc(imageSrc(product.image, "../"))}" alt="${esc(product.name)}" loading="lazy">` : ""}</span>
      <span class="mini-card-name">${esc(product.name)}</span>
      <span class="mini-card-price">${brl(product.price)}</span>
      <span class="stock-pill ${status.className}">${status.label}</span>
    </a>`;
}

/* ---------- página de produto ---------- */
function productPage(product, all, categoriesWithProducts) {
  const category = CATEGORIES[product.category] || { label: "Produtos" };
  const id = safeId(product.id);
  const url = `${SITE_URL}produto/${id}.html`;
  const status = availability(product);
  const description = productDescription(product);
  const crumbs = breadcrumb([
    { name: "Início", href: "../", url: SITE_URL },
    ...(CATEGORIES[product.category] ? [{ name: category.label, href: `../categoria/${product.category}.html`, url: `${SITE_URL}categoria/${product.category}.html` }] : []),
    { name: product.name, url }
  ]);
  const productSchema = {
    "@context": "https://schema.org",
    "@type": "Product",
    name: product.name,
    description,
    sku: product.id,
    image: [imageAbs(product.image)],
    category: category.label,
    offers: {
      "@type": "Offer",
      url,
      price: Number(product.price).toFixed(2),
      priceCurrency: "BRL",
      availability: status.schema,
      itemCondition: itemCondition(product),
      seller: { "@type": "Store", name: STORE.name }
    }
  };
  // "Você também pode gostar": primeiro a mesma categoria (com estoque antes), depois completa
  // com acessórios para quem joga TCG e outros produtos em estoque.
  const isTcg = ["pokemon-tcg", "cartas"].includes(product.category);
  const score = (p) => (p.category === product.category ? 4 : 0) + (isTcg && p.category === "acessorios" ? 3 : 0) + (p.stock > 0 ? 2 : 0);
  const related = all.filter((p) => p.id !== product.id && (p.category === product.category || p.stock > 0))
    .sort((a, b) => score(b) - score(a) || a.name.localeCompare(b.name, "pt-BR")).slice(0, 4);

  let mainAction;
  if (product.stock <= 0) {
    mainAction = `<a class="btn-primary" href="../?avise=${encodeURIComponent(product.id)}#catalogo">Avise-me quando chegar</a>`;
  } else {
    mainAction = `<a class="btn-primary" href="../?add=${encodeURIComponent(product.id)}#catalogo">${product.is_preorder ? "Pré-encomendar" : "Adicionar ao carrinho"}</a>`;
  }

  const title = truncate(`${product.name} | ${category.label} em ${STORE.city}`, 65);
  return head({
    title,
    description: truncate(description, 158),
    canonical: url,
    image: imageAbs(product.image),
    type: "product",
    extra: `<meta property="product:price:amount" content="${Number(product.price).toFixed(2)}">\n<meta property="product:price:currency" content="BRL">\n`
  }) + `<div class="wrap">
  ${crumbs.html}
  <article class="product-detail" style="--cardcolor: var(--cat-${esc(product.category)}, var(--type-electric))">
    <div class="product-photo">${product.image ? `<img src="${esc(imageSrc(product.image, "../"))}" alt="${esc(product.name)}" width="600" height="600">` : `<span>${esc(category.label)}</span>`}</div>
    <div class="product-info">
      <span class="product-category">${esc(category.label)}</span>
      <h1>${esc(product.name)}</h1>
      <p class="product-price">${brl(product.price)}</p>
      <p class="stock-pill ${status.className}">${status.label}${product.stock > 1 && !product.is_preorder ? ` · ${product.stock} unidades` : ""}</p>
      ${product.desc ? `<p class="product-desc">${esc(product.desc)}</p>` : ""}
      ${product.condition ? `<p class="product-condition"><strong>Conservação:</strong> ${esc(product.condition)} · ${esc(CONDITIONS[product.condition] || "")}</p>` : ""}
      ${product.is_preorder && product.stock > 0 ? `<p class="product-note">Produto em pré-venda: garante o seu antes de todo mundo. O prazo de entrega é informado no WhatsApp e no Instagram.</p>` : ""}
      <div class="product-actions">
        ${mainAction}
        <a class="btn-ghost" href="${whatsapp(`Olá! Tenho interesse no produto ${product.name} (${brl(product.price)}). Pode me passar mais informações?`)}" target="_blank" rel="noopener">Perguntar no WhatsApp</a>
      </div>
      <ul class="product-perks">
        <li>Retirada grátis na loja em ${STORE.city}</li>
        <li>Envio para seu endereço (taxa pode ser cobrada)</li>
        <li>Pedido confirmado pelo WhatsApp</li>
      </ul>
    </div>
  </article>
  ${related.length ? `<section class="related">
    <h2>Você também pode gostar</h2>
    <div class="mini-grid">
    ${related.map((p) => miniCard(p, "../")).join("\n    ")}
    </div>
  </section>` : ""}
</div>
${jsonLd(productSchema)}
${jsonLd(crumbs.schema)}
` + footer(categoriesWithProducts, "produto");
}

/* ---------- página de categoria ---------- */
function categoryPage(categoryId, products, categoriesWithProducts) {
  const category = CATEGORIES[categoryId];
  const url = `${SITE_URL}categoria/${categoryId}.html`;
  const sorted = products.slice().sort((a, b) => Number(b.stock > 0) - Number(a.stock > 0) || a.name.localeCompare(b.name, "pt-BR"));
  const crumbs = breadcrumb([
    { name: "Início", href: "../", url: SITE_URL },
    { name: category.label, url }
  ]);
  const listSchema = {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    name: category.title,
    description: category.intro,
    url,
    mainEntity: {
      "@type": "ItemList",
      itemListElement: sorted.map((product, index) => ({ "@type": "ListItem", position: index + 1, url: `${SITE_URL}produto/${safeId(product.id)}.html`, name: product.name }))
    }
  };
  const inStock = sorted.filter((p) => p.stock > 0).length;
  return head({
    title: `${category.title} | ${STORE.name}`.length <= 65 ? `${category.title} | ${STORE.name}` : category.title,
    description: truncate(`${category.intro} ${inStock} ${inStock === 1 ? "produto disponível" : "produtos disponíveis"}.`, 158),
    canonical: url,
    image: imageAbs(sorted.find((p) => p.image)?.image)
  }) + `<div class="wrap">
  ${crumbs.html}
  <section class="category-hero" style="--cardcolor: var(--cat-${categoryId}, var(--type-electric))">
    <h1>${esc(category.title)}</h1>
    <p>${esc(category.intro)}</p>
  </section>
  <div class="mini-grid">
    ${sorted.map((p) => miniCard(p, "../")).join("\n    ")}
  </div>
  <p class="category-more"><a class="btn-ghost" href="../#catalogo">Ver o catálogo completo</a></p>
</div>
${jsonLd(listSchema)}
${jsonLd(crumbs.schema)}
` + footer(categoriesWithProducts, "categoria");
}

/* ---------- execução ---------- */
const API_URL = await readApiUrl();
const raw = await loadProducts();
if (!Array.isArray(raw) || !raw.length) throw new Error("Nenhum produto recebido; nada foi alterado.");
const products = raw.map((p) => ({ ...p, price: Number(p.price), stock: Number(p.stock) || 0 })).filter((p) => p.id && p.name);
const categoriesWithProducts = Object.keys(CATEGORIES).filter((id) => products.some((p) => p.category === id));

// As pastas são recriadas do zero para remover páginas de produtos desativados.
for (const dir of ["produto", "categoria"]) {
  await rm(path.join(ROOT, dir), { recursive: true, force: true });
  await mkdir(path.join(ROOT, dir), { recursive: true });
}
for (const product of products) {
  await writeFile(path.join(ROOT, "produto", `${safeId(product.id)}.html`), productPage(product, products, categoriesWithProducts));
}
for (const id of categoriesWithProducts) {
  await writeFile(path.join(ROOT, "categoria", `${id}.html`), categoryPage(id, products.filter((p) => p.category === id), categoriesWithProducts));
}

const urls = [
  { loc: SITE_URL, priority: "1.0", changefreq: "daily" },
  ...categoriesWithProducts.map((id) => ({ loc: `${SITE_URL}categoria/${id}.html`, priority: "0.8", changefreq: "daily" })),
  ...products.map((p) => ({ loc: `${SITE_URL}produto/${safeId(p.id)}.html`, priority: p.stock > 0 ? "0.7" : "0.4", changefreq: "weekly" }))
];
await writeFile(path.join(ROOT, "sitemap.xml"), `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.map((u) => `  <url>\n    <loc>${esc(u.loc)}</loc>\n    <changefreq>${u.changefreq}</changefreq>\n    <priority>${u.priority}</priority>\n  </url>`).join("\n")}
</urlset>
`);

// Atualiza os links de categoria no index.html (entre os marcadores seo-categorias).
const indexPath = path.join(ROOT, "index.html");
const indexHtml = await readFile(indexPath, "utf8");
const block = categoriesWithProducts.map((id) => `<a href="categoria/${id}.html">${esc(CATEGORIES[id].label)}</a>`).join("\n          ");
const updated = indexHtml.replace(/(<!-- seo-categorias:inicio -->)[\s\S]*?(<!-- seo-categorias:fim -->)/, `$1\n          ${block}\n          $2`);
if (updated !== indexHtml) await writeFile(indexPath, updated);

console.log(`Geradas ${products.length} páginas de produto, ${categoriesWithProducts.length} de categoria e o sitemap com ${urls.length} endereços.`);
