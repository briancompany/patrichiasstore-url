// Rebuild SEO output against the latest live school and product assignments on each production deployment.
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";

const SITE = "https://patrichiasstore-url.vercel.app";
const clientConfig = await readFile(path.resolve("src/integrations/supabase/client.ts"), "utf8");
const urlFromClient = clientConfig.match(/const FALLBACK_SUPABASE_URL\s*=\s*"([^"]+)"/);
const keyFromClient = clientConfig.match(/const FALLBACK_SUPABASE_PUBLISHABLE_KEY\s*=\s*"([^"]+)"/);
const DB = urlFromClient?.[1] || process.env.VITE_SUPABASE_URL;
const KEY = process.env.VITE_SUPABASE_PUBLISHABLE_KEY || keyFromClient?.[1];
if (!KEY) throw new Error("SEO prerender could not locate the public Supabase key.");
const DIST = path.resolve("dist");

const esc = (v) => String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const slug = (v) => v.toLowerCase().trim().replace(/[^\w\s-]/g, "").replace(/\s+/g, "-").replace(/-+/g, "-");
const productSlug = (p) => slug(String(p.type || "uniform") + "-" + String(p.name || "product")) + "-" + String(p.id).slice(0, 8);
const sizes = (v) => { if (Array.isArray(v)) return v; try { const x = JSON.parse(v || "[]"); return Array.isArray(x) ? x : []; } catch { return []; } };
const cash = (v) => Number(v).toLocaleString("en-KE");

async function rows(table, select, order) {
  const all = [];
  for (let offset = 0; ; offset += 1000) {
    const url = new URL(DB + "/rest/v1/" + table);
    url.searchParams.set("select", select);
    url.searchParams.set("order", order);
    url.searchParams.set("limit", "1000");
    url.searchParams.set("offset", String(offset));
    const res = await fetch(url, { headers: { apikey: KEY, Authorization: "Bearer " + KEY } });
    if (!res.ok) throw new Error("SEO prerender could not read " + table + ": HTTP " + res.status);
    const page = await res.json();
    all.push(...page);
    if (page.length < 1000) return all;
  }
}
function meta(html, key, value, property = false) {
  const attr = property ? "property" : "name";
  const pattern = new RegExp('<meta[^>]*' + attr + '="' + key + '"[^>]*>', "i");
  const tag = '<meta ' + attr + '="' + key + '" content="' + esc(value) + '" />';
  return pattern.test(html) ? html.replace(pattern, tag) : html.replace("</head>", tag + "\n</head>");
}
function render(template, data) {
  let html = template.replace(/<title>[^<]*<\/title>/i, "<title>" + esc(data.title) + "</title>");
  html = html.replace(/<script type="application\/ld\+json">[\s\S]*?<\/script>/gi, "");
  html = meta(html, "description", data.description);
  html = meta(html, "robots", data.robots || "index, follow, max-image-preview:large");
  html = meta(html, "og:title", data.title, true);
  html = meta(html, "og:description", data.description, true);
  html = meta(html, "og:url", data.canonicalUrl || data.url, true);
  html = meta(html, "og:type", data.type || "website", true);
  html = meta(html, "og:image", data.image || SITE + "/og-image.jpg", true);
  html = meta(html, "twitter:title", data.title);
  html = meta(html, "twitter:description", data.description);
  html = html.replace(/<link\s+rel=["']canonical["'][^>]*>/gi, "");
  html = html.replace(/<link\s+rel=["']alternate["'][^>]*>/gi, "");
  const schema = data.canonicalUrl && data.schema ? { ...data.schema, url: data.canonicalUrl, ...(data.schema.offers ? { offers: { ...data.schema.offers, url: data.canonicalUrl } } : {}) } : data.schema;
  html = html.replace("</head>", '<link rel="canonical" href="' + esc(data.canonicalUrl || data.url) + '" />\n' +
    '<link rel="alternate" hreflang="en-KE" href="' + esc(data.canonicalUrl || data.url) + '" />\n' +
    '<link rel="alternate" hreflang="x-default" href="' + esc(data.canonicalUrl || data.url) + '" />\n' +
    '<script type="application/ld+json">' + JSON.stringify(schema).replace(/</g, "\\u003c") +
    "</script>\n</head>");
  return html.replace('<div id="root"></div>', '<div id="root">' + data.body + "</div>");
}
async function writePage(route, html) {
  const file = path.join(DIST, route, "index.html");
  await mkdir(path.dirname(file), { recursive: true });
  await writeFile(file, html, "utf8");
}
function storeInfo(productName = "") {
  const message = productName
    ? "Hi Patrichia Kavingo Store, I am interested in " + productName + ". Please confirm the available sizes, prices and stock."
    : "Hi Patrichia Kavingo Store, I would like help with school uniforms, sizes and availability.";
  const whatsapp = "https://wa.me/254726075180?text=" + encodeURIComponent(message);
  return '<section><h2>Visit Patrichia Kavingo Uniform Store</h2><p>Uhuru Market, Store F47, Jogoo Road, Nairobi. Open Monday to Saturday, 8am–6pm.</p><p>For sizing, availability, pickup and countrywide delivery:</p><p><a href="tel:+254726075180">Call +254 726 075 180</a> · <a href="' + esc(whatsapp) + '" rel="noopener noreferrer">Chat with us on WhatsApp</a></p></section>';
}
function card(p, schoolName) {
  const prices = sizes(p.sizes).map((x) => Number(x.price)).filter(Number.isFinite);
  const price = prices.length ? "<p>From KES " + cash(Math.min(...prices)) + "</p>" : "";
  return '<article><a href="/shop/product/' + encodeURIComponent(p.id) + '">' +
    (p.image_url ? '<img src="' + esc(p.image_url) + '" alt="' + esc(p.name) + '" width="320" height="320" loading="lazy" />' : "") +
    "<h2>" + esc((schoolName ? schoolName + " " : "") + p.name) + "</h2></a><p>" + esc(p.type || "School uniform") +
    "</p>" + price + "<p>" + (p.in_stock ? "Listed as in stock" : "Currently out of stock — contact us to confirm availability") + "</p></article>";
}

// School and product associations are read at build time; redeploy after changing them in Supabase.
const template = await readFile(path.join(DIST, "index.html"), "utf8");
const [allSchools, products, schoolProducts] = await Promise.all([
  rows("schools", "id,name,logo_url,updated_at", "name.asc"),
  rows("products", "id,school_id,name,type,description,image_url,sizes,in_stock,updated_at", "id.asc"),
  rows("school_products", "school_id,product_id", "school_id.asc"),
]);
const schools = allSchools.filter((s) => {
  const name = String(s.name || "").trim();
  return Boolean(name) && !/^(?:#+|\*+|\d+\.)\s*/.test(name);
});
const schoolById = new Map(schools.map((s) => [s.id, s]));
const productById = new Map(products.map((p) => [p.id, p]));
const bySchool = new Map();
const addSchoolProduct = (schoolId, product) => {
  if (!schoolById.has(schoolId) || !product) return;
  const current = bySchool.get(schoolId) || [];
  if (!current.some((item) => item.id === product.id)) current.push(product);
  bySchool.set(schoolId, current);
};
// Preferred many-to-many associations.
for (const link of schoolProducts) addSchoolProduct(link.school_id, productById.get(link.product_id));
// Keep legacy links visible until all existing application paths are migrated.
for (const p of products) if (p.school_id) addSchoolProduct(p.school_id, p);
const urls = new Map();
const validPrices = (p) => sizes(p.sizes).filter((x) => x && String(x.size || "").trim() && Number.isFinite(Number(x.price)) && Number(x.price) > 0);
const richProduct = (p) => Boolean(String(p.name || "").trim() && String(p.type || "").trim() &&
  (String(p.description || "").trim().length >= 60 || validPrices(p).length >= 2));
const schoolIsIndexable = (items) => {
  const rich = items.filter(richProduct);
  return items.length >= 3 && rich.length >= 2 &&
    new Set(rich.map((p) => String(p.name || "").trim().toLowerCase())).size >= 2;
};
const productFingerprint = (p) => JSON.stringify({
  school_id: p.school_id || null,
  name: String(p.name || "").trim().toLowerCase().replace(/\s+/g, " "),
  type: String(p.type || "").trim().toLowerCase(),
  description: String(p.description || "").trim().toLowerCase().replace(/\s+/g, " "),
  image_url: String(p.image_url || "").trim(),
  sizes: validPrices(p).map((x) => [String(x.size).trim().toLowerCase(), Number(x.price)]).sort((a, b) => String(a[0]).localeCompare(String(b[0]))),
});
const addUrl = (url, updated) => urls.set(url, updated || urls.get(url) || null);
const primaryProductByFingerprint = new Map();
for (const p of products) {
  const fingerprint = productFingerprint(p);
  if (!primaryProductByFingerprint.has(fingerprint)) primaryProductByFingerprint.set(fingerprint, p.id);
}
let indexableProductCount = 0;
let duplicateProductCount = 0;


[ "/", "/shop", "/uniform-shop", "/about", "/contact" ].forEach((p) => addUrl(SITE + p));

const schoolLinks = [];
const seen = new Set();
for (const s of schools) {
  const slugValue = slug(s.name);
  if (!slugValue || seen.has(slugValue)) {
    console.warn("SEO prerender skipped duplicate school slug: " + s.name);
    continue;
  }
  seen.add(slugValue);
  const url = SITE + "/uniform-shop/school/" + slugValue;
  const related = bySchool.get(s.id) || [];
  const title = s.name + " School Uniforms in Nairobi | Patrichia Kavingo Store";
  const description = "Find " + s.name + " school uniforms at Patrichia Kavingo Store, Uhuru Market Store F47, Jogoo Road, Nairobi. Check listed items, sizes and prices or contact us for help.";
  const productList = related.length ? related.map((p) => card(p, s.name)).join("") :
    "<p>Looking for " + esc(s.name) + " uniforms? Contact our store for help checking available items, sizes and current prices.</p>";
  const body = '<main><nav><a href="/">Home</a> / <a href="/uniform-shop">School uniforms</a></nav><h1>' + esc(s.name) +
    ' School Uniforms</h1><p>Browse listed uniform items for ' + esc(s.name) +
    ' or contact our Nairobi store for help with school uniform requirements, sizes and current prices.</p>' +
    (s.logo_url ? '<img src="' + esc(s.logo_url) + '" alt="' + esc(s.name) + ' school logo" width="120" height="120" />' : "") +
    "<section><h2>Uniform items for " + esc(s.name) + "</h2>" + productList + "</section>" + storeInfo() +
    '<p><a href="/uniform-shop">Find another school</a> · <a href="/shop">Browse all products</a></p></main>';
  const schema = { "@context": "https://schema.org", "@type": "WebPage", name: title, description, url,
    about: { "@type": "EducationalOrganization", name: s.name },
    breadcrumb: { "@type": "BreadcrumbList", itemListElement: [
      { "@type": "ListItem", position: 1, name: "Home", item: SITE + "/" },
      { "@type": "ListItem", position: 2, name: "School Uniforms", item: SITE + "/uniform-shop" },
      { "@type": "ListItem", position: 3, name: s.name + " Uniforms", item: url }
    ] } };
  const indexable = schoolIsIndexable(related);
  await writePage("uniform-shop/school/" + slugValue, render(template, { title, description, url, body, schema, image: s.logo_url, robots: indexable ? "index, follow, max-image-preview:large" : "noindex, follow" }));
  schoolLinks.push('<li><a href="/uniform-shop/school/' + slugValue + '">' + esc(s.name) + ' uniforms</a></li>');
  if (indexable) addUrl(url, s.updated_at);
}

for (const p of products) {
  const school = p.school_id ? schoolById.get(p.school_id) : null;
  const schoolName = school ? school.name : "";
  const prices = sizes(p.sizes).map((x) => Number(x.price)).filter(Number.isFinite);
  const lowest = prices.length ? Math.min(...prices) : null;
  const title = (schoolName ? schoolName + " " : "") + p.name + " | School Uniform | Patrichia Kavingo Store";
  const description = "Buy " + (schoolName ? schoolName + " " : "") + p.name + " in Nairobi from Patrichia Kavingo Store, Uhuru Market Store F47, Jogoo Road." +
    (lowest !== null ? " From KES " + cash(lowest) + "." : "") + " Call +254 726 075 180 for sizes and availability.";
  const url = SITE + "/shop/product/" + productSlug(p);
  const sizeList = sizes(p.sizes);
  const sizeMarkup = sizeList.length ? "<h2>Available sizes and prices</h2><ul>" +
    sizeList.map((x) => "<li>" + esc(x.size) + " — KES " + cash(x.price) + "</li>").join("") + "</ul>" : "";
  const body = '<main><nav><a href="/">Home</a> / <a href="/shop">Shop</a>' +
    (school ? ' / <a href="/uniform-shop/school/' + slug(school.name) + '">' + esc(school.name) + ' uniforms</a>' : "") +
    "</nav><h1>" + esc((schoolName ? schoolName + " " : "") + p.name) + "</h1>" +
    (p.image_url ? '<img src="' + esc(p.image_url) + '" alt="' + esc(p.name) + '" width="640" height="640" />' : "") +
    "<p>" + esc(p.description || (p.name + " school uniform available from Patrichia Kavingo Store in Nairobi.")) + "</p>" +
    "<p>Category: " + esc(p.type || "Uniform") + "</p>" +
    (lowest !== null ? "<p>From KES " + cash(lowest) + "</p>" : "<p>Contact the store for current pricing.</p>") +
    sizeMarkup + "<p>" + (p.in_stock ? "Listed as in stock." : "Currently listed as out of stock. Contact us to confirm availability.") +
    "</p>" + storeInfo(p.name) + '<p><a href="/shop">Browse more uniforms</a></p></main>';
  const schema = { "@context": "https://schema.org", "@type": "Product", name: (schoolName ? schoolName + " " : "") + p.name,
    description: p.description || description, sku: p.id, ...(p.image_url ? { image: [p.image_url] } : {}),
    ...(schoolName ? { brand: { "@type": "Brand", name: schoolName } } : {}),
    offers: { "@type": "Offer", url, priceCurrency: "KES", ...(lowest !== null ? { price: lowest } : {}),
      availability: p.in_stock ? "https://schema.org/InStock" : "https://schema.org/OutOfStock",
      seller: { "@type": "ClothingStore", name: "Patrichia Kavingo Uniform Store", url: SITE } } };
  const fingerprint = productFingerprint(p);
  const primaryId = primaryProductByFingerprint.get(fingerprint);
  const isExactDuplicate = primaryId !== p.id;
  const indexable = richProduct(p) && !isExactDuplicate;
  const canonicalUrl = isExactDuplicate ? SITE + "/shop/product/" + encodeURIComponent(primaryId) : url;
  const productHtml = render(template, {
    title, description, url, canonicalUrl, body, schema, image: p.image_url, type: "product",
    robots: indexable || isExactDuplicate ? "index, follow, max-image-preview:large" : "noindex, follow"
  });
  await writePage("shop/product/" + productSlug(p), productHtml);
  // Keep existing UUID URLs available while the readable URL becomes canonical.
  await writePage("shop/product/" + p.id, productHtml);
  if (isExactDuplicate) duplicateProductCount++;
  if (indexable) {
    indexableProductCount++;
    addUrl(url, p.updated_at);
  }
}

const schoolBody = '<main><h1>School Uniforms in Nairobi and Kenya</h1><p>Browse school uniform pages by school name. Patrichia Kavingo Uniform Store is at Uhuru Market, Store F47, Jogoo Road, Nairobi.</p><ul>' +
  schoolLinks.join("") + "</ul>" + storeInfo() + "</main>";
const productBody = '<main><h1>Shop School Uniforms</h1><p>Browse school uniforms, tracksuits, shirts, trousers, skirts and accessories.</p><ul>' +
  products.map((p) => '<li><a href="/shop/product/' + encodeURIComponent(p.id) + '">' + esc(p.name) +
    (p.school_id && schoolById.has(p.school_id) ? " — " + esc(schoolById.get(p.school_id).name) : "") + "</a></li>").join("") +
  "</ul>" + storeInfo() + "</main>";
await writePage("uniform-shop", render(template, { title: "School Uniforms for Kenyan Schools | Patrichia Kavingo Store",
  description: "Browse school uniform pages and find uniforms for schools across Kenya at Patrichia Kavingo Store, Uhuru Market Store F47, Nairobi.",
  url: SITE + "/uniform-shop", body: schoolBody, schema: { "@context": "https://schema.org", "@type": "CollectionPage", name: "School Uniforms", url: SITE + "/uniform-shop" } }));
await writePage("shop", render(template, { title: "Shop School Uniforms and Tracksuits in Nairobi | Patrichia Kavingo Store",
  description: "Browse school uniforms, tracksuits, shirts, trousers, skirts and accessories at Patrichia Kavingo Store, Uhuru Market, Nairobi.",
  url: SITE + "/shop", body: productBody, schema: { "@context": "https://schema.org", "@type": "CollectionPage", name: "School Uniform Shop", url: SITE + "/shop" } }));

const xml = '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' +
  [...urls].map(([url, updated]) => "  <url><loc>" + esc(url) + "</loc>" +
    (updated ? "<lastmod>" + esc(String(updated).slice(0, 10)) + "</lastmod>" : "") + "</url>").join("\n") +
  "\n</urlset>\n";
await writeFile(path.join(DIST, "sitemap.xml"), xml, "utf8");
const indexableSchoolCount = schools.filter((s) => schoolIsIndexable(bySchool.get(s.id) || [])).length;
const eligibleCount = indexableSchoolCount + indexableProductCount;
const candidateCount = schools.length + products.length;
const eligiblePercent = candidateCount ? Math.round((eligibleCount / candidateCount) * 100) : 0;
console.log("SEO prerender complete: " + schools.length + " schools (" + indexableSchoolCount + " indexable), " +
  products.length + " products (" + indexableProductCount + " indexable, " + duplicateProductCount + " exact duplicates excluded), " +
  eligiblePercent + "% of candidate pages pass quality gates; " + urls.size + " sitemap URLs.");
if (eligiblePercent < 50) console.warn("SEO quality gate: fewer than 50% of candidate school/product pages currently qualify. Improve real product data before indexing more pages.");

// Build refresh marker: regenerate school and product SEO pages from the latest database assignments.

// Sitemap refresh deployment marker: keep generated URLs aligned with the live school and product data.
