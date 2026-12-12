// Deploy marker: keeps the Worker version synchronized with the static catalog assets.
const json = (data, status = 200) => new Response(JSON.stringify(data), { status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' } });
const cors = (response) => { const headers = new Headers(response.headers); headers.set('access-control-allow-origin', '*'); headers.set('access-control-allow-headers', 'content-type, authorization, x-admin-password, x-webhook-signature'); headers.set('access-control-allow-methods', 'GET, POST, PUT, DELETE, OPTIONS'); return new Response(response.body, { status: response.status, statusText: response.statusText, headers }); };
const safeId = () => `LFF-${Date.now()}-${crypto.randomUUID().slice(0, 8)}`;
const onlyDigits = (value) => String(value || '').replace(/\D/g, '');
const validEmail = (value) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/i.test(String(value || '').trim());
const validPhone = (value) => { const phone = onlyDigits(value); return (phone.length === 10 || phone.length === 11) && !/^([0-9])\1+$/.test(phone); };
const validCpfCnpj = (value) => {
  const digits = onlyDigits(value);
  if (![11, 14].includes(digits.length) || /^([0-9])\1+$/.test(digits)) return false;
  const checkCpf = (length) => { let sum = 0; for (let i = 0; i < length; i += 1) sum += Number(digits[i]) * (length + 1 - i); const remainder = (sum * 10) % 11; return (remainder === 10 ? 0 : remainder) === Number(digits[length]); };
  if (digits.length === 11) return checkCpf(9) && checkCpf(10);
  let sum = 0; for (let i = 0; i < 12; i += 1) sum += Number(digits[i]) * (i < 4 ? 5 - i : 13 - i); let remainder = sum % 11; let check = remainder < 2 ? 0 : 11 - remainder; if (check !== Number(digits[12])) return false;
  sum = 0; for (let i = 0; i < 13; i += 1) sum += Number(digits[i]) * (i < 5 ? 6 - i : 14 - i); remainder = sum % 11; check = remainder < 2 ? 0 : 11 - remainder; return check === Number(digits[13]);
};
const cleanVideoUrl = (value) => {
  const video = String(value || '').trim();
  if (!video) return '';
  try {
    const host = new URL(video).hostname.toLowerCase().replace(/^www\./, '');
    return ['youtube.com', 'm.youtube.com', 'youtu.be'].includes(host) ? video.slice(0, 500) : '';
  } catch { return ''; }
};
let productVideoColumnReady = false;
async function ensureProductVideoColumn(env) {
  if (productVideoColumnReady) return;
  const { results } = await env.DB.prepare('PRAGMA table_info(products)').all();
  if (!(results || []).some(column => column.name === 'video_url')) {
    try { await env.DB.prepare('ALTER TABLE products ADD COLUMN video_url TEXT').run(); } catch (error) {
      if (!String(error.message || error).toLowerCase().includes('duplicate column')) throw error;
    }
  }
  productVideoColumnReady = true;
}
const fallbackProducts = {
  '047': { id: '047', name: 'Vampiro Royale', price: 249.90, category: 'Full Evo', level: 72, skins: 86, description: 'Colecao lendaria com skins evolutivas e pacote exclusivo.', featured: 1 },
  '082': { id: '082', name: 'Aguia de Fogo', price: 179.90, category: 'Raras', level: 68, skins: 64, description: 'Conta com colecao de aguias, emotes e armas raras.', featured: 1 },
  '103': { id: '103', name: 'Neon Samurai', price: 319.90, category: 'Full Evo', level: 79, skins: 112, description: 'Inventario completo para quem busca presenca no lobby.', featured: 0 },
  '116': { id: '116', name: 'Legendario Classico', price: 129.90, category: 'Raras', level: 61, skins: 48, description: 'Itens classicos e raros em uma conta pronta para jogar.', featured: 1 },
  '128': { id: '128', name: 'Rush Economico', price: 79.90, category: 'Baratas', level: 53, skins: 31, description: 'Otimo custo-beneficio para comecar com estilo.', featured: 0 },
  '141': { id: '141', name: 'Crimson Street', price: 99.90, category: 'Baratas', level: 57, skins: 38, description: 'Visual urbano, emotes exclusivos e patente competitiva.', featured: 0 }
};
const fallbackTestimonials = [
  { id: 't1', name: 'Gabriel Souza', text: 'Comprei de manha e ja estava jogando no almoco. A conta veio exatamente como no anuncio.', rating: 5, verified: 1 },
  { id: 't2', name: 'Marina Alves', text: 'Atendimento muito rapido, explicaram tudo e me ajudaram ate eu conseguir entrar na conta.', rating: 5, verified: 1 },
  { id: 't3', name: 'Ruan Martins', text: 'Gostei da organizacao e da clareza do anuncio. Recebi exatamente o que estava descrito.', rating: 4, verified: 1 }
];

async function publicApi(request, env, url) {
  if (request.method !== 'GET') return json({ error: 'Metodo nao permitido.' }, 405);
  if (url.pathname === '/api/catalog') {
    const { results } = await env.DB.prepare("SELECT * FROM products WHERE status != 'sold' ORDER BY created_at DESC").all();
    return json({ products: results || [] });
  }
  if (url.pathname === '/api/testimonials') {
    const { results } = await env.DB.prepare('SELECT * FROM testimonials WHERE published = 1 ORDER BY created_at DESC').all();
    return json({ reviews: results || [] });
  }
  return json({ error: 'Rota publica nao encontrada.' }, 404);
}

async function createPix(request, env) {
  if (!env.NEXUS_API_KEY) return json({ error: 'Nexus ainda não foi configurado no Cloudflare Secrets.' }, 503);
  const body = await request.json().catch(() => null);
  if (!body?.productId || !body?.name || !body?.email || !body?.phone) return json({ error: 'Preencha nome, e-mail e WhatsApp.' }, 400);
  const product = await env.DB.prepare('SELECT * FROM products WHERE id = ? AND status = ?').bind(body.productId, 'available').first() || fallbackProducts[String(body.productId)];
  if (!product) return json({ error: 'Essa conta não está disponível.' }, 404);
  const orderId = safeId();
  const amount = Number(product.price);
  await env.DB.prepare('INSERT INTO orders (id, product_id, customer_name, customer_email, customer_phone, amount) VALUES (?, ?, ?, ?, ?, ?)').bind(orderId, product.id, body.name, body.email, body.phone, amount).run();
  const payload = { amount, description: `LUCAS FF - ${product.name}`, external_id: orderId, webhook_url: `${env.SITE_URL || new URL(request.url).origin}/api/webhooks/nexus`, expiration: 3600, customer: { name: body.name, email: body.email, phone: body.phone }, product: { name: product.name, quantity: 1 }, reuse_pending: true };
  const nexusResponse = await fetch(`${env.NEXUS_BASE_URL || 'https://nexuspag.com'}/api/pix/create`, { method: 'POST', headers: { 'content-type': 'application/json', 'x-api-key': env.NEXUS_API_KEY }, body: JSON.stringify(payload) });
  const nexusRaw = await nexusResponse.text();
  let gateway = {};
  try { gateway = nexusRaw ? JSON.parse(nexusRaw) : {}; } catch { gateway = {}; }
  if (!nexusResponse.ok) return json({ error: gateway.message || gateway.error || `Nexus respondeu com HTTP ${nexusResponse.status}.`, detail: nexusRaw.slice(0, 500) }, 502);
  if (!nexusRaw || !Object.keys(gateway).length) return json({ error: 'A Nexus respondeu vazia ou em formato inválido.', detail: `HTTP ${nexusResponse.status}` }, 502);
  const tx = gateway.transaction || gateway;
  await env.DB.prepare('UPDATE orders SET nexus_id = ?, nexus_txid = ? WHERE id = ?').bind(tx.id || null, tx.txid || null, orderId).run();
  return json({ orderId, transaction: tx });
}

async function createFlevoPix(request, env) {
  const apiKey = String(env.FLEVOPAY_API_KEY || '').trim();
  if (!apiKey) return json({ error: 'FlevoPay ainda não foi configurada no Cloudflare Secrets.' }, 503);
  const body = await request.json().catch(() => null);
  if (!body?.productId || !body?.name || !body?.email || !body?.phone || !body?.document) return json({ error: 'Preencha nome, e-mail, WhatsApp e CPF/CNPJ.' }, 400);
  const name = String(body.name).trim();
  const email = String(body.email).trim().toLowerCase();
  const phone = onlyDigits(body.phone);
  const document = onlyDigits(body.document);
  if (name.length < 3) return json({ error: 'Informe seu nome completo.' }, 422);
  if (!validEmail(email)) return json({ error: 'Confira o e-mail informado.' }, 422);
  if (!validPhone(phone)) return json({ error: 'Confira o WhatsApp com DDD (10 ou 11 dígitos).' }, 422);
  if (!validCpfCnpj(document)) return json({ error: 'Confira o CPF ou CNPJ informado.' }, 422);
  const product = await env.DB.prepare('SELECT * FROM products WHERE id = ? AND status = ?').bind(body.productId, 'available').first() || fallbackProducts[String(body.productId)];
  if (!product) return json({ error: 'Essa conta não está disponível.' }, 404);
  const orderId = safeId();
  const amountReais = Number(product.price);
  const amount = Math.round(amountReais * 100);
  await env.DB.prepare('INSERT INTO orders (id, product_id, customer_name, customer_email, customer_phone, amount) VALUES (?, ?, ?, ?, ?, ?)').bind(orderId, product.id, name, email, phone, amountReais).run();
  const base = String(env.FLEVOPAY_API_BASE_URL || 'https://pagamento-processador.org.ua').trim().replace(/\/$/, '');
  const payload = { amount, description: `LUCAS FF - ${product.name}`, reference: orderId, source: 'api_externa', postback_url: `${env.SITE_URL || new URL(request.url).origin}/api/webhooks/flevopay`, customer: { name, email, phone, document } };
  const response = await fetch(`${base}/api/v1/transaction`, { method: 'POST', headers: { 'content-type': 'application/json', accept: 'application/json', 'x-api-key': apiKey }, body: JSON.stringify(payload) });
  const raw = await response.text();
  let gateway = {}; try { gateway = raw ? JSON.parse(raw) : {}; } catch { gateway = {}; }
  if (!response.ok) {
    const gatewayMessage = gateway.message || gateway.error || gateway.detail || gateway.reason;
    const error = gatewayMessage || `FlevoPay respondeu com HTTP ${response.status}.`;
    return json({ error, detail: `HTTP ${response.status}` }, 502);
  }
  if (!raw || !Object.keys(gateway).length) return json({ error: 'A FlevoPay respondeu vazia ou em formato inválido.', detail: `HTTP ${response.status}` }, 502);
  const envelope = gateway.transaction || gateway.data || gateway;
  const tx = envelope.transaction || envelope;
  const qrBase64 = tx.qr_code_base64 || envelope.qr_code_base64 || gateway.qr_code_base64 || '';
  const pixCopyPaste = tx.qr_code || tx.pix_code || tx.pix_copia_cola || envelope.qr_code || gateway.qr_code || '';
  await env.DB.prepare('UPDATE orders SET nexus_id = ?, nexus_txid = ? WHERE id = ?').bind(tx.transaction_id || tx.id || null, tx.id || tx.transaction_id || null, orderId).run();
  return json({ orderId, transaction: { ...tx, qr_code_base64: qrBase64, pix_copia_cola: pixCopyPaste } });
}

async function validSignature(request, raw, secret) {
  if (!secret) return false;
  const header = request.headers.get('X-Webhook-Signature') || '';
  const match = header.match(/^t=(\\d+),v1=([a-f0-9]+)$/i);
  if (!match) return false;
  const timestamp = Number(match[1]);
  if (!Number.isFinite(timestamp) || Math.abs(Date.now() / 1000 - timestamp) > 300) return false;
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const sig = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(`${timestamp}.${raw}`));
  const expected = [...new Uint8Array(sig)].map(b => b.toString(16).padStart(2, '0')).join('');
  return expected === match[2].toLowerCase();
}

async function nexusWebhook(request, env) {
  const raw = await request.text();
  if (!(await validSignature(request, raw, env.NEXUS_WEBHOOK_SECRET))) return json({ error: 'Assinatura inválida.' }, 401);
  const event = JSON.parse(raw);
  const eventName = event.event || request.headers.get('X-Webhook-Event');
  if (eventName !== 'payment.confirmed') return json({ received: true });
  const orderId = event.external_id || event.externalId;
  if (orderId) await env.DB.prepare("UPDATE orders SET status = 'PAID', paid_at = COALESCE(?, CURRENT_TIMESTAMP), nexus_txid = COALESCE(?, nexus_txid) WHERE id = ?").bind(event.paid_at || null, event.txid || null, orderId).run();
  return json({ received: true });
}

async function flevoWebhook(request, env) {
  const event = await request.json().catch(() => null);
  if (!event) return json({ error: 'JSON inválido.' }, 400);
  const status = String(event.status || '').toLowerCase();
  const orderId = event.external_id || event.store_reference || event.reference || event.id;
  if (orderId) {
    const paid = status === 'approved';
    await env.DB.prepare(`UPDATE orders SET status = ?, paid_at = ${paid ? 'COALESCE(?, CURRENT_TIMESTAMP)' : 'paid_at'}, nexus_txid = COALESCE(?, nexus_txid) WHERE id = ?`).bind(paid ? 'PAID' : status.toUpperCase(), paid ? (event.timestamp || null) : null, event.transaction_id || event.id || null, orderId).run();
  }
  return json({ received: true });
}

function adminPassword(request, env) {
  const supplied = request.headers.get('X-Admin-Password') || '';
  return Boolean(env.ADMIN_PASSWORD && supplied && supplied === env.ADMIN_PASSWORD);
}

async function adminApi(request, env, url) {
  if (!adminPassword(request, env)) return json({ error: 'Acesso administrativo negado.' }, 401);
  const pathname = url.pathname.replace(/\/+$/, '') || '/';
  if (request.method === 'GET' && pathname === '/api/admin/products') {
    const { results } = await env.DB.prepare('SELECT * FROM products ORDER BY created_at DESC').all();
    return json({ products: results || [] });
  }
  if (request.method === 'GET' && pathname === '/api/admin/orders') {
    const { results } = await env.DB.prepare(`SELECT orders.*, products.name AS product_name FROM orders LEFT JOIN products ON products.id = orders.product_id ORDER BY orders.created_at DESC`).all();
    return json({ orders: results || [] });
  }
  if (request.method === 'GET' && pathname === '/api/admin/reviews') {
    const { results } = await env.DB.prepare('SELECT * FROM testimonials ORDER BY created_at DESC').all();
    return json({ reviews: results || [] });
  }
  if (request.method === 'POST' && pathname === '/api/admin/products') {
    const body = await request.json().catch(() => null);
    if (!body?.name || !Number.isFinite(Number(body.price))) return json({ error: 'Nome e preço são obrigatórios.' }, 400);
    const id = String(body.id || `A${Date.now()}`);
    await env.DB.prepare('INSERT INTO products (id,name,price,category,level,skins,description,images,video_url,featured,status) VALUES (?,?,?,?,?,?,?,?,?,?,?)')
      .bind(id, body.name, Number(body.price), body.category || 'Raras', Number(body.level || 0), Number(body.skins || 0), body.description || '', JSON.stringify(body.images || []), cleanVideoUrl(body.video_url), body.featured ? 1 : 0, body.status || 'available').run();
    return json({ ok: true, id });
  }
  if (request.method === 'PUT' && pathname.startsWith('/api/admin/products/')) {
    const id = decodeURIComponent(pathname.split('/').pop());
    const body = await request.json().catch(() => null);
    if (!body?.name || !Number.isFinite(Number(body.price))) return json({ error: 'Nome e preço são obrigatórios.' }, 400);
    await env.DB.prepare('UPDATE products SET name=?, price=?, category=?, level=?, skins=?, description=?, images=?, video_url=?, featured=?, status=? WHERE id=?')
      .bind(body.name, Number(body.price), body.category || 'Raras', Number(body.level || 0), Number(body.skins || 0), body.description || '', JSON.stringify(body.images || []), cleanVideoUrl(body.video_url), body.featured ? 1 : 0, body.status || 'available', id).run();
    return json({ ok: true });
  }
  if (request.method === 'POST' && pathname === '/api/admin/reviews') {
    const body = await request.json().catch(() => null);
    if (!body?.name || !body?.text) return json({ error: 'Nome e texto são obrigatórios.' }, 400);
    const id = String(body.id || `R${Date.now()}`);
    await env.DB.prepare('INSERT INTO testimonials (id,name,text,rating,verified,published) VALUES (?,?,?,?,?,?)')
      .bind(id, body.name, body.text, Math.min(5, Math.max(1, Number(body.rating || 5))), body.verified ? 1 : 0, body.published === false ? 0 : 1).run();
    return json({ ok: true, id });
  }
  if (request.method === 'PUT' && pathname.startsWith('/api/admin/reviews/')) {
    const id = decodeURIComponent(pathname.split('/').pop());
    const body = await request.json().catch(() => null);
    if (!body?.name || !body?.text) return json({ error: 'Nome e texto são obrigatórios.' }, 400);
    await env.DB.prepare('UPDATE testimonials SET name=?, text=?, rating=?, verified=?, published=? WHERE id=?')
      .bind(body.name, body.text, Math.min(5, Math.max(1, Number(body.rating || 5))), body.verified ? 1 : 0, body.published === false ? 0 : 1, id).run();
    return json({ ok: true });
  }
  if (request.method === 'DELETE' && pathname.startsWith('/api/admin/reviews/')) {
    const id = decodeURIComponent(pathname.split('/').pop());
    await env.DB.prepare('DELETE FROM testimonials WHERE id = ?').bind(id).run();
    return json({ ok: true });
  }
  if (request.method === 'DELETE' && pathname.startsWith('/api/admin/products/')) {
    const id = decodeURIComponent(pathname.split('/').pop());
    await env.DB.prepare('DELETE FROM products WHERE id = ?').bind(id).run();
    return json({ ok: true });
  }
  return json({ error: 'Rota administrativa não encontrada.' }, 404);
}

export default { async fetch(request, env) {
  if (request.method === 'OPTIONS') return cors(new Response(null, { status: 204 }));
  const url = new URL(request.url);
  try {
    if (url.pathname === '/api/catalog' || url.pathname.startsWith('/api/admin/products')) await ensureProductVideoColumn(env);
    let response;
    if ((url.pathname === '/admin' || url.pathname === '/admin/') && request.method === 'GET') {
      const assetUrl = new URL('/admin.html', request.url);
      response = await env.ASSETS.fetch(new Request(assetUrl.toString(), {
        method: 'GET',
        headers: new Headers(request.headers),
      }));
    }
    else if (url.pathname.startsWith('/api/admin/')) response = await adminApi(request, env, url);
    else if (url.pathname === '/api/catalog' || url.pathname === '/api/testimonials') response = await publicApi(request, env, url);
    else if (url.pathname === '/api/payments/nexus/create' && request.method === 'POST') response = await createPix(request, env);
    else if (url.pathname === '/api/webhooks/nexus' && request.method === 'POST') response = await nexusWebhook(request, env);
    else if (url.pathname === '/api/payments/flevopay/create' && request.method === 'POST') response = await createFlevoPix(request, env);
    else if (url.pathname === '/api/webhooks/flevopay' && request.method === 'POST') response = await flevoWebhook(request, env);
    else response = await env.ASSETS.fetch(new Request(request));
    return cors(response);
  } catch (error) { return cors(json({ error: 'Erro interno no servidor.', detail: error.message }, 500)); }
} };
// Deploy marker: keeps the Worker version synchronized with the static catalog assets.
const json = (data, status = 200) => new Response(JSON.stringify(data), { status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' } });
const cors = (response) => { const headers = new Headers(response.headers); headers.set('access-control-allow-origin', '*'); headers.set('access-control-allow-headers', 'content-type, authorization, x-admin-password, x-webhook-signature'); headers.set('access-control-allow-methods', 'GET, POST, PUT, DELETE, OPTIONS'); return new Response(response.body, { status: response.status, statusText: response.statusText, headers }); };
const safeId = () => `LFF-${Date.now()}-${crypto.randomUUID().slice(0, 8)}`;
const onlyDigits = (value) => String(value || '').replace(/\D/g, '');
const validEmail = (value) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/i.test(String(value || '').trim());
const validPhone = (value) => { const phone = onlyDigits(value); return (phone.length === 10 || phone.length === 11) && !/^([0-9])\1+$/.test(phone); };
const validCpfCnpj = (value) => {
  const digits = onlyDigits(value);
  if (![11, 14].includes(digits.length) || /^([0-9])\1+$/.test(digits)) return false;
  const checkCpf = (length) => { let sum = 0; for (let i = 0; i < length; i += 1) sum += Number(digits[i]) * (length + 1 - i); const remainder = (sum * 10) % 11; return (remainder === 10 ? 0 : remainder) === Number(digits[length]); };
  if (digits.length === 11) return checkCpf(9) && checkCpf(10);
  let sum = 0; for (let i = 0; i < 12; i += 1) sum += Number(digits[i]) * (i < 4 ? 5 - i : 13 - i); let remainder = sum % 11; let check = remainder < 2 ? 0 : 11 - remainder; if (check !== Number(digits[12])) return false;
  sum = 0; for (let i = 0; i < 13; i += 1) sum += Number(digits[i]) * (i < 5 ? 6 - i : 14 - i); remainder = sum % 11; check = remainder < 2 ? 0 : 11 - remainder; return check === Number(digits[13]);
};
const cleanVideoUrl = (value) => {
  const video = String(value || '').trim();
  if (!video) return '';
  try {
    const host = new URL(video).hostname.toLowerCase().replace(/^www\./, '');
    return ['youtube.com', 'm.youtube.com', 'youtu.be'].includes(host) ? video.slice(0, 500) : '';
  } catch { return ''; }
};
let productVideoColumnReady = false;
async function ensureProductVideoColumn(env) {
  if (productVideoColumnReady) return;
  const { results } = await env.DB.prepare('PRAGMA table_info(products)').all();
  if (!(results || []).some(column => column.name === 'video_url')) {
    try { await env.DB.prepare('ALTER TABLE products ADD COLUMN video_url TEXT').run(); } catch (error) {
      if (!String(error.message || error).toLowerCase().includes('duplicate column')) throw error;
    }
  }
  productVideoColumnReady = true;
}
const fallbackProducts = {
  '047': { id: '047', name: 'Vampiro Royale', price: 249.90, category: 'Full Evo', level: 72, skins: 86, description: 'Colecao lendaria com skins evolutivas e pacote exclusivo.', featured: 1 },
  '082': { id: '082', name: 'Aguia de Fogo', price: 179.90, category: 'Raras', level: 68, skins: 64, description: 'Conta com colecao de aguias, emotes e armas raras.', featured: 1 },
  '103': { id: '103', name: 'Neon Samurai', price: 319.90, category: 'Full Evo', level: 79, skins: 112, description: 'Inventario completo para quem busca presenca no lobby.', featured: 0 },
  '116': { id: '116', name: 'Legendario Classico', price: 129.90, category: 'Raras', level: 61, skins: 48, description: 'Itens classicos e raros em uma conta pronta para jogar.', featured: 1 },
  '128': { id: '128', name: 'Rush Economico', price: 79.90, category: 'Baratas', level: 53, skins: 31, description: 'Otimo custo-beneficio para comecar com estilo.', featured: 0 },
  '141': { id: '141', name: 'Crimson Street', price: 99.90, category: 'Baratas', level: 57, skins: 38, description: 'Visual urbano, emotes exclusivos e patente competitiva.', featured: 0 }
};
const fallbackTestimonials = [
  { id: 't1', name: 'Gabriel Souza', text: 'Comprei de manha e ja estava jogando no almoco. A conta veio exatamente como no anuncio.', rating: 5, verified: 1 },
  { id: 't2', name: 'Marina Alves', text: 'Atendimento muito rapido, explicaram tudo e me ajudaram ate eu conseguir entrar na conta.', rating: 5, verified: 1 },
  { id: 't3', name: 'Ruan Martins', text: 'Gostei da organizacao e da clareza do anuncio. Recebi exatamente o que estava descrito.', rating: 4, verified: 1 }
];

async function publicApi(request, env, url) {
  if (request.method !== 'GET') return json({ error: 'Metodo nao permitido.' }, 405);
  if (url.pathname === '/api/catalog') {
    const { results } = await env.DB.prepare("SELECT * FROM products WHERE status != 'sold' ORDER BY created_at DESC").all();
    return json({ products: results || [] });
  }
  if (url.pathname === '/api/testimonials') {
    const { results } = await env.DB.prepare('SELECT * FROM testimonials WHERE published = 1 ORDER BY created_at DESC').all();
    return json({ reviews: results || [] });
  }
  return json({ error: 'Rota publica nao encontrada.' }, 404);
}

async function createPix(request, env) {
  if (!env.NEXUS_API_KEY) return json({ error: 'Nexus ainda não foi configurado no Cloudflare Secrets.' }, 503);
  const body = await request.json().catch(() => null);
  if (!body?.productId || !body?.name || !body?.email || !body?.phone) return json({ error: 'Preencha nome, e-mail e WhatsApp.' }, 400);
  const product = await env.DB.prepare('SELECT * FROM products WHERE id = ? AND status = ?').bind(body.productId, 'available').first() || fallbackProducts[String(body.productId)];
  if (!product) return json({ error: 'Essa conta não está disponível.' }, 404);
  const orderId = safeId();
  const amount = Number(product.price);
  await env.DB.prepare('INSERT INTO orders (id, product_id, customer_name, customer_email, customer_phone, amount) VALUES (?, ?, ?, ?, ?, ?)').bind(orderId, product.id, body.name, body.email, body.phone, amount).run();
  const payload = { amount, description: `LUCAS FF - ${product.name}`, external_id: orderId, webhook_url: `${env.SITE_URL || new URL(request.url).origin}/api/webhooks/nexus`, expiration: 3600, customer: { name: body.name, email: body.email, phone: body.phone }, product: { name: product.name, quantity: 1 }, reuse_pending: true };
  const nexusResponse = await fetch(`${env.NEXUS_BASE_URL || 'https://nexuspag.com'}/api/pix/create`, { method: 'POST', headers: { 'content-type': 'application/json', 'x-api-key': env.NEXUS_API_KEY }, body: JSON.stringify(payload) });
  const nexusRaw = await nexusResponse.text();
  let gateway = {};
  try { gateway = nexusRaw ? JSON.parse(nexusRaw) : {}; } catch { gateway = {}; }
  if (!nexusResponse.ok) return json({ error: gateway.message || gateway.error || `Nexus respondeu com HTTP ${nexusResponse.status}.`, detail: nexusRaw.slice(0, 500) }, 502);
  if (!nexusRaw || !Object.keys(gateway).length) return json({ error: 'A Nexus respondeu vazia ou em formato inválido.', detail: `HTTP ${nexusResponse.status}` }, 502);
  const tx = gateway.transaction || gateway;
  await env.DB.prepare('UPDATE orders SET nexus_id = ?, nexus_txid = ? WHERE id = ?').bind(tx.id || null, tx.txid || null, orderId).run();
  return json({ orderId, transaction: tx });
}

async function createFlevoPix(request, env) {
  const apiKey = String(env.FLEVOPAY_API_KEY || '').trim();
  if (!apiKey) return json({ error: 'FlevoPay ainda não foi configurada no Cloudflare Secrets.' }, 503);
  const body = await request.json().catch(() => null);
  if (!body?.productId || !body?.name || !body?.email || !body?.phone || !body?.document) return json({ error: 'Preencha nome, e-mail, WhatsApp e CPF/CNPJ.' }, 400);
  const name = String(body.name).trim();
  const email = String(body.email).trim().toLowerCase();
  const phone = onlyDigits(body.phone);
  const document = onlyDigits(body.document);
  if (name.length < 3) return json({ error: 'Informe seu nome completo.' }, 422);
  if (!validEmail(email)) return json({ error: 'Confira o e-mail informado.' }, 422);
  if (!validPhone(phone)) return json({ error: 'Confira o WhatsApp com DDD (10 ou 11 dígitos).' }, 422);
  if (!validCpfCnpj(document)) return json({ error: 'Confira o CPF ou CNPJ informado.' }, 422);
  const product = await env.DB.prepare('SELECT * FROM products WHERE id = ? AND status = ?').bind(body.productId, 'available').first() || fallbackProducts[String(body.productId)];
  if (!product) return json({ error: 'Essa conta não está disponível.' }, 404);
  const orderId = safeId();
  const amountReais = Number(product.price);
  const amount = Math.round(amountReais * 100);
  await env.DB.prepare('INSERT INTO orders (id, product_id, customer_name, customer_email, customer_phone, amount) VALUES (?, ?, ?, ?, ?, ?)').bind(orderId, product.id, name, email, phone, amountReais).run();
  const base = String(env.FLEVOPAY_API_BASE_URL || 'https://pagamento-processador.org.ua').trim().replace(/\/$/, '');
  const payload = { amount, description: `LUCAS FF - ${product.name}`, reference: orderId, source: 'api_externa', postback_url: `${env.SITE_URL || new URL(request.url).origin}/api/webhooks/flevopay`, customer: { name, email, phone, document } };
  const response = await fetch(`${base}/api/v1/transaction`, { method: 'POST', headers: { 'content-type': 'application/json', accept: 'application/json', 'x-api-key': apiKey }, body: JSON.stringify(payload) });
  const raw = await response.text();
  let gateway = {}; try { gateway = raw ? JSON.parse(raw) : {}; } catch { gateway = {}; }
  if (!response.ok) {
    const gatewayMessage = gateway.message || gateway.error || gateway.detail || gateway.reason;
    const error = gatewayMessage || `FlevoPay respondeu com HTTP ${response.status}.`;
    return json({ error, detail: `HTTP ${response.status}` }, 502);
  }
  if (!raw || !Object.keys(gateway).length) return json({ error: 'A FlevoPay respondeu vazia ou em formato inválido.', detail: `HTTP ${response.status}` }, 502);
  const envelope = gateway.transaction || gateway.data || gateway;
  const tx = envelope.transaction || envelope;
  const qrBase64 = tx.qr_code_base64 || envelope.qr_code_base64 || gateway.qr_code_base64 || '';
  const pixCopyPaste = tx.qr_code || tx.pix_code || tx.pix_copia_cola || envelope.qr_code || gateway.qr_code || '';
  await env.DB.prepare('UPDATE orders SET nexus_id = ?, nexus_txid = ? WHERE id = ?').bind(tx.transaction_id || tx.id || null, tx.id || tx.transaction_id || null, orderId).run();
  return json({ orderId, transaction: { ...tx, qr_code_base64: qrBase64, pix_copia_cola: pixCopyPaste } });
}

async function validSignature(request, raw, secret) {
  if (!secret) return false;
  const header = request.headers.get('X-Webhook-Signature') || '';
  const match = header.match(/^t=(\\d+),v1=([a-f0-9]+)$/i);
  if (!match) return false;
  const timestamp = Number(match[1]);
  if (!Number.isFinite(timestamp) || Math.abs(Date.now() / 1000 - timestamp) > 300) return false;
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const sig = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(`${timestamp}.${raw}`));
  const expected = [...new Uint8Array(sig)].map(b => b.toString(16).padStart(2, '0')).join('');
  return expected === match[2].toLowerCase();
}

async function nexusWebhook(request, env) {
  const raw = await request.text();
  if (!(await validSignature(request, raw, env.NEXUS_WEBHOOK_SECRET))) return json({ error: 'Assinatura inválida.' }, 401);
  const event = JSON.parse(raw);
  const eventName = event.event || request.headers.get('X-Webhook-Event');
  if (eventName !== 'payment.confirmed') return json({ received: true });
  const orderId = event.external_id || event.externalId;
  if (orderId) await env.DB.prepare("UPDATE orders SET status = 'PAID', paid_at = COALESCE(?, CURRENT_TIMESTAMP), nexus_txid = COALESCE(?, nexus_txid) WHERE id = ?").bind(event.paid_at || null, event.txid || null, orderId).run();
  return json({ received: true });
}

async function flevoWebhook(request, env) {
  const event = await request.json().catch(() => null);
  if (!event) return json({ error: 'JSON inválido.' }, 400);
  const status = String(event.status || '').toLowerCase();
  const orderId = event.external_id || event.store_reference || event.reference || event.id;
  if (orderId) {
    const paid = status === 'approved';
    await env.DB.prepare(`UPDATE orders SET status = ?, paid_at = ${paid ? 'COALESCE(?, CURRENT_TIMESTAMP)' : 'paid_at'}, nexus_txid = COALESCE(?, nexus_txid) WHERE id = ?`).bind(paid ? 'PAID' : status.toUpperCase(), paid ? (event.timestamp || null) : null, event.transaction_id || event.id || null, orderId).run();
  }
  return json({ received: true });
}

function adminPassword(request, env) {
  const supplied = request.headers.get('X-Admin-Password') || '';
  return Boolean(env.ADMIN_PASSWORD && supplied && supplied === env.ADMIN_PASSWORD);
}

async function adminApi(request, env, url) {
  if (!adminPassword(request, env)) return json({ error: 'Acesso administrativo negado.' }, 401);
  const pathname = url.pathname.replace(/\/+$/, '') || '/';
  if (request.method === 'GET' && pathname === '/api/admin/products') {
    const { results } = await env.DB.prepare('SELECT * FROM products ORDER BY created_at DESC').all();
    return json({ products: results || [] });
  }
  if (request.method === 'GET' && pathname === '/api/admin/orders') {
    const { results } = await env.DB.prepare(`SELECT orders.*, products.name AS product_name FROM orders LEFT JOIN products ON products.id = orders.product_id ORDER BY orders.created_at DESC`).all();
    return json({ orders: results || [] });
  }
  if (request.method === 'GET' && pathname === '/api/admin/reviews') {
    const { results } = await env.DB.prepare('SELECT * FROM testimonials ORDER BY created_at DESC').all();
    return json({ reviews: results || [] });
  }
  if (request.method === 'POST' && pathname === '/api/admin/products') {
    const body = await request.json().catch(() => null);
    if (!body?.name || !Number.isFinite(Number(body.price))) return json({ error: 'Nome e preço são obrigatórios.' }, 400);
    const id = String(body.id || `A${Date.now()}`);
    await env.DB.prepare('INSERT INTO products (id,name,price,category,level,skins,description,images,video_url,featured,status) VALUES (?,?,?,?,?,?,?,?,?,?,?)')
      .bind(id, body.name, Number(body.price), body.category || 'Raras', Number(body.level || 0), Number(body.skins || 0), body.description || '', JSON.stringify(body.images || []), cleanVideoUrl(body.video_url), body.featured ? 1 : 0, body.status || 'available').run();
    return json({ ok: true, id });
  }
  if (request.method === 'PUT' && pathname.startsWith('/api/admin/products/')) {
    const id = decodeURIComponent(pathname.split('/').pop());
    const body = await request.json().catch(() => null);
    if (!body?.name || !Number.isFinite(Number(body.price))) return json({ error: 'Nome e preço são obrigatórios.' }, 400);
    await env.DB.prepare('UPDATE products SET name=?, price=?, category=?, level=?, skins=?, description=?, images=?, video_url=?, featured=?, status=? WHERE id=?')
      .bind(body.name, Number(body.price), body.category || 'Raras', Number(body.level || 0), Number(body.skins || 0), body.description || '', JSON.stringify(body.images || []), cleanVideoUrl(body.video_url), body.featured ? 1 : 0, body.status || 'available', id).run();
    return json({ ok: true });
  }
  if (request.method === 'POST' && pathname === '/api/admin/reviews') {
    const body = await request.json().catch(() => null);
    if (!body?.name || !body?.text) return json({ error: 'Nome e texto são obrigatórios.' }, 400);
    const id = String(body.id || `R${Date.now()}`);
    await env.DB.prepare('INSERT INTO testimonials (id,name,text,rating,verified,published) VALUES (?,?,?,?,?,?)')
      .bind(id, body.name, body.text, Math.min(5, Math.max(1, Number(body.rating || 5))), body.verified ? 1 : 0, body.published === false ? 0 : 1).run();
    return json({ ok: true, id });
  }
  if (request.method === 'PUT' && pathname.startsWith('/api/admin/reviews/')) {
    const id = decodeURIComponent(pathname.split('/').pop());
    const body = await request.json().catch(() => null);
    if (!body?.name || !body?.text) return json({ error: 'Nome e texto são obrigatórios.' }, 400);
    await env.DB.prepare('UPDATE testimonials SET name=?, text=?, rating=?, verified=?, published=? WHERE id=?')
      .bind(body.name, body.text, Math.min(5, Math.max(1, Number(body.rating || 5))), body.verified ? 1 : 0, body.published === false ? 0 : 1, id).run();
    return json({ ok: true });
  }
  if (request.method === 'DELETE' && pathname.startsWith('/api/admin/reviews/')) {
    const id = decodeURIComponent(pathname.split('/').pop());
    await env.DB.prepare('DELETE FROM testimonials WHERE id = ?').bind(id).run();
    return json({ ok: true });
  }
  if (request.method === 'DELETE' && pathname.startsWith('/api/admin/products/')) {
    const id = decodeURIComponent(pathname.split('/').pop());
    await env.DB.prepare('DELETE FROM products WHERE id = ?').bind(id).run();
    return json({ ok: true });
  }
  return json({ error: 'Rota administrativa não encontrada.' }, 404);
}

export default { async fetch(request, env) {
  if (request.method === 'OPTIONS') return cors(new Response(null, { status: 204 }));
  const url = new URL(request.url);
  try {
    if (url.pathname === '/api/catalog' || url.pathname.startsWith('/api/admin/products')) await ensureProductVideoColumn(env);
    let response;
    if ((url.pathname === '/admin' || url.pathname === '/admin/') && request.method === 'GET') {
      const assetUrl = new URL('/admin.html', request.url);
      response = await env.ASSETS.fetch(new Request(assetUrl.toString(), {
        method: 'GET',
        headers: new Headers(request.headers),
      }));
    }
    else if (url.pathname.startsWith('/api/admin/')) response = await adminApi(request, env, url);
    else if (url.pathname === '/api/catalog' || url.pathname === '/api/testimonials') response = await publicApi(request, env, url);
    else if (url.pathname === '/api/payments/nexus/create' && request.method === 'POST') response = await createPix(request, env);
    else if (url.pathname === '/api/webhooks/nexus' && request.method === 'POST') response = await nexusWebhook(request, env);
    else if (url.pathname === '/api/payments/flevopay/create' && request.method === 'POST') response = await createFlevoPix(request, env);
    else if (url.pathname === '/api/webhooks/flevopay' && request.method === 'POST') response = await flevoWebhook(request, env);
    else response = await env.ASSETS.fetch(new Request(request));
    return cors(response);
  } catch (error) { return cors(json({ error: 'Erro interno no servidor.', detail: error.message }, 500)); }
} };
// Deploy marker: keeps the Worker version synchronized with the static catalog assets.
const json = (data, status = 200) => new Response(JSON.stringify(data), { status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' } });
const cors = (response) => { const headers = new Headers(response.headers); headers.set('access-control-allow-origin', '*'); headers.set('access-control-allow-headers', 'content-type, authorization, x-admin-password, x-webhook-signature'); headers.set('access-control-allow-methods', 'GET, POST, PUT, DELETE, OPTIONS'); return new Response(response.body, { status: response.status, statusText: response.statusText, headers }); };
const safeId = () => `LFF-${Date.now()}-${crypto.randomUUID().slice(0, 8)}`;
const cleanVideoUrl = (value) => {
  const video = String(value || '').trim();
  if (!video) return '';
  try {
    const host = new URL(video).hostname.toLowerCase().replace(/^www\./, '');
    return ['youtube.com', 'm.youtube.com', 'youtu.be'].includes(host) ? video.slice(0, 500) : '';
  } catch { return ''; }
};
let productVideoColumnReady = false;
async function ensureProductVideoColumn(env) {
  if (productVideoColumnReady) return;
  const { results } = await env.DB.prepare('PRAGMA table_info(products)').all();
  if (!(results || []).some(column => column.name === 'video_url')) {
    try { await env.DB.prepare('ALTER TABLE products ADD COLUMN video_url TEXT').run(); } catch (error) {
      if (!String(error.message || error).toLowerCase().includes('duplicate column')) throw error;
    }
  }
  productVideoColumnReady = true;
}
const fallbackProducts = {
  '047': { id: '047', name: 'Vampiro Royale', price: 249.90, category: 'Full Evo', level: 72, skins: 86, description: 'Colecao lendaria com skins evolutivas e pacote exclusivo.', featured: 1 },
  '082': { id: '082', name: 'Aguia de Fogo', price: 179.90, category: 'Raras', level: 68, skins: 64, description: 'Conta com colecao de aguias, emotes e armas raras.', featured: 1 },
  '103': { id: '103', name: 'Neon Samurai', price: 319.90, category: 'Full Evo', level: 79, skins: 112, description: 'Inventario completo para quem busca presenca no lobby.', featured: 0 },
  '116': { id: '116', name: 'Legendario Classico', price: 129.90, category: 'Raras', level: 61, skins: 48, description: 'Itens classicos e raros em uma conta pronta para jogar.', featured: 1 },
  '128': { id: '128', name: 'Rush Economico', price: 79.90, category: 'Baratas', level: 53, skins: 31, description: 'Otimo custo-beneficio para comecar com estilo.', featured: 0 },
  '141': { id: '141', name: 'Crimson Street', price: 99.90, category: 'Baratas', level: 57, skins: 38, description: 'Visual urbano, emotes exclusivos e patente competitiva.', featured: 0 }
};
const fallbackTestimonials = [
  { id: 't1', name: 'Gabriel Souza', text: 'Comprei de manha e ja estava jogando no almoco. A conta veio exatamente como no anuncio.', rating: 5, verified: 1 },
  { id: 't2', name: 'Marina Alves', text: 'Atendimento muito rapido, explicaram tudo e me ajudaram ate eu conseguir entrar na conta.', rating: 5, verified: 1 },
  { id: 't3', name: 'Ruan Martins', text: 'Gostei da organizacao e da clareza do anuncio. Recebi exatamente o que estava descrito.', rating: 4, verified: 1 }
];

async function publicApi(request, env, url) {
  if (request.method !== 'GET') return json({ error: 'Metodo nao permitido.' }, 405);
  if (url.pathname === '/api/catalog') {
    const { results } = await env.DB.prepare("SELECT * FROM products WHERE status != 'sold' ORDER BY created_at DESC").all();
    return json({ products: results || [] });
  }
  if (url.pathname === '/api/testimonials') {
    const { results } = await env.DB.prepare('SELECT * FROM testimonials WHERE published = 1 ORDER BY created_at DESC').all();
    return json({ reviews: results || [] });
  }
  return json({ error: 'Rota publica nao encontrada.' }, 404);
}

async function createPix(request, env) {
  if (!env.NEXUS_API_KEY) return json({ error: 'Nexus ainda nÃ£o foi configurado no Cloudflare Secrets.' }, 503);
  const body = await request.json().catch(() => null);
  if (!body?.productId || !body?.name || !body?.email || !body?.phone) return json({ error: 'Preencha nome, e-mail e WhatsApp.' }, 400);
  const product = await env.DB.prepare('SELECT * FROM products WHERE id = ? AND status = ?').bind(body.productId, 'available').first() || fallbackProducts[String(body.productId)];
  if (!product) return json({ error: 'Essa conta nÃ£o estÃ¡ disponÃ­vel.' }, 404);
  const orderId = safeId();
  const amount = Number(product.price);
  await env.DB.prepare('INSERT INTO orders (id, product_id, customer_name, customer_email, customer_phone, amount) VALUES (?, ?, ?, ?, ?, ?)').bind(orderId, product.id, body.name, body.email, body.phone, amount).run();
  const payload = { amount, description: `LUCAS FF - ${product.name}`, external_id: orderId, webhook_url: `${env.SITE_URL || new URL(request.url).origin}/api/webhooks/nexus`, expiration: 3600, customer: { name: body.name, email: body.email, phone: body.phone }, product: { name: product.name, quantity: 1 }, reuse_pending: true };
  const nexusResponse = await fetch(`${env.NEXUS_BASE_URL || 'https://nexuspag.com'}/api/pix/create`, { method: 'POST', headers: { 'content-type': 'application/json', 'x-api-key': env.NEXUS_API_KEY }, body: JSON.stringify(payload) });
  const nexusRaw = await nexusResponse.text();
  let gateway = {};
  try { gateway = nexusRaw ? JSON.parse(nexusRaw) : {}; } catch { gateway = {}; }
  if (!nexusResponse.ok) return json({ error: gateway.message || gateway.error || `Nexus respondeu com HTTP ${nexusResponse.status}.`, detail: nexusRaw.slice(0, 500) }, 502);
  if (!nexusRaw || !Object.keys(gateway).length) return json({ error: 'A Nexus respondeu vazia ou em formato invÃ¡lido.', detail: `HTTP ${nexusResponse.status}` }, 502);
  const tx = gateway.transaction || gateway;
  await env.DB.prepare('UPDATE orders SET nexus_id = ?, nexus_txid = ? WHERE id = ?').bind(tx.id || null, tx.txid || null, orderId).run();
  return json({ orderId, transaction: tx });
}

async function createFlevoPix(request, env) {
  const apiKey = String(env.FLEVOPAY_API_KEY || '').trim();
  if (!apiKey) return json({ error: 'FlevoPay ainda nÃ£o foi configurada no Cloudflare Secrets.' }, 503);
  const body = await request.json().catch(() => null);
  if (!body?.productId || !body?.name || !body?.email || !body?.phone || !body?.document) return json({ error: 'Preencha nome, e-mail, WhatsApp e CPF/CNPJ.' }, 400);
  const product = await env.DB.prepare('SELECT * FROM products WHERE id = ? AND status = ?').bind(body.productId, 'available').first() || fallbackProducts[String(body.productId)];
  if (!product) return json({ error: 'Essa conta nÃ£o estÃ¡ disponÃ­vel.' }, 404);
  const orderId = safeId();
  const amountReais = Number(product.price);
  const amount = Math.round(amountReais * 100);
  await env.DB.prepare('INSERT INTO orders (id, product_id, customer_name, customer_email, customer_phone, amount) VALUES (?, ?, ?, ?, ?, ?)').bind(orderId, product.id, body.name, body.email, body.phone, amountReais).run();
  const base = String(env.FLEVOPAY_API_BASE_URL || 'https://pagamento-processador.org.ua').trim().replace(/\/$/, '');
  const payload = { amount, description: `LUCAS FF - ${product.name}`, reference: orderId, source: 'api_externa', postback_url: `${env.SITE_URL || new URL(request.url).origin}/api/webhooks/flevopay`, customer: { name: body.name, email: body.email, phone: String(body.phone).replace(/\D/g, ''), document: String(body.document).replace(/\D/g, '') } };
  const response = await fetch(`${base}/api/v1/transaction`, { method: 'POST', headers: { 'content-type': 'application/json', accept: 'application/json', 'x-api-key': apiKey, authorization: `Bearer ${apiKey}` }, body: JSON.stringify(payload) });
  const raw = await response.text();
  let gateway = {}; try { gateway = raw ? JSON.parse(raw) : {}; } catch { gateway = {}; }
  if (!response.ok) {
    const gatewayMessage = gateway.message || gateway.error || gateway.detail || gateway.reason;
    const error = gatewayMessage || `FlevoPay respondeu com HTTP ${response.status}.`;
    return json({ error, detail: `HTTP ${response.status}` }, 502);
  }
  if (!raw || !Object.keys(gateway).length) return json({ error: 'A FlevoPay respondeu vazia ou em formato invÃ¡lido.', detail: `HTTP ${response.status}` }, 502);
  const envelope = gateway.transaction || gateway.data || gateway;
  const tx = envelope.transaction || envelope;
  const qrBase64 = tx.qr_code_base64 || envelope.qr_code_base64 || gateway.qr_code_base64 || '';
  const pixCopyPaste = tx.qr_code || tx.pix_code || tx.pix_copia_cola || envelope.qr_code || gateway.qr_code || '';
  await env.DB.prepare('UPDATE orders SET nexus_id = ?, nexus_txid = ? WHERE id = ?').bind(tx.transaction_id || tx.id || null, tx.id || tx.transaction_id || null, orderId).run();
  return json({ orderId, transaction: { ...tx, qr_code_base64: qrBase64, pix_copia_cola: pixCopyPaste } });
}

async function validSignature(request, raw, secret) {
  if (!secret) return false;
  const header = request.headers.get('X-Webhook-Signature') || '';
  const match = header.match(/^t=(\\d+),v1=([a-f0-9]+)$/i);
  if (!match) return false;
  const timestamp = Number(match[1]);
  if (!Number.isFinite(timestamp) || Math.abs(Date.now() / 1000 - timestamp) > 300) return false;
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const sig = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(`${timestamp}.${raw}`));
  const expected = [...new Uint8Array(sig)].map(b => b.toString(16).padStart(2, '0')).join('');
  return expected === match[2].toLowerCase();
}

async function nexusWebhook(request, env) {
  const raw = await request.text();
  if (!(await validSignature(request, raw, env.NEXUS_WEBHOOK_SECRET))) return json({ error: 'Assinatura invÃ¡lida.' }, 401);
  const event = JSON.parse(raw);
  const eventName = event.event || request.headers.get('X-Webhook-Event');
  if (eventName !== 'payment.confirmed') return json({ received: true });
  const orderId = event.external_id || event.externalId;
  if (orderId) await env.DB.prepare("UPDATE orders SET status = 'PAID', paid_at = COALESCE(?, CURRENT_TIMESTAMP), nexus_txid = COALESCE(?, nexus_txid) WHERE id = ?").bind(event.paid_at || null, event.txid || null, orderId).run();
  return json({ received: true });
}

async function flevoWebhook(request, env) {
  const event = await request.json().catch(() => null);
  if (!event) return json({ error: 'JSON invÃ¡lido.' }, 400);
  const status = String(event.status || '').toLowerCase();
  const orderId = event.external_id || event.store_reference || event.reference || event.id;
  if (orderId) {
    const paid = status === 'approved';
    await env.DB.prepare(`UPDATE orders SET status = ?, paid_at = ${paid ? 'COALESCE(?, CURRENT_TIMESTAMP)' : 'paid_at'}, nexus_txid = COALESCE(?, nexus_txid) WHERE id = ?`).bind(paid ? 'PAID' : status.toUpperCase(), paid ? (event.timestamp || null) : null, event.transaction_id || event.id || null, orderId).run();
  }
  return json({ received: true });
}

function adminPassword(request, env) {
  const supplied = request.headers.get('X-Admin-Password') || '';
  return Boolean(env.ADMIN_PASSWORD && supplied && supplied === env.ADMIN_PASSWORD);
}

async function adminApi(request, env, url) {
  if (!adminPassword(request, env)) return json({ error: 'Acesso administrativo negado.' }, 401);
  const pathname = url.pathname.replace(/\/+$/, '') || '/';
  if (request.method === 'GET' && pathname === '/api/admin/products') {
    const { results } = await env.DB.prepare('SELECT * FROM products ORDER BY created_at DESC').all();
    return json({ products: results || [] });
  }
  if (request.method === 'GET' && pathname === '/api/admin/orders') {
    const { results } = await env.DB.prepare(`SELECT orders.*, products.name AS product_name FROM orders LEFT JOIN products ON products.id = orders.product_id ORDER BY orders.created_at DESC`).all();
    return json({ orders: results || [] });
  }
  if (request.method === 'GET' && pathname === '/api/admin/reviews') {
    const { results } = await env.DB.prepare('SELECT * FROM testimonials ORDER BY created_at DESC').all();
    return json({ reviews: results || [] });
  }
  if (request.method === 'POST' && pathname === '/api/admin/products') {
    const body = await request.json().catch(() => null);
    if (!body?.name || !Number.isFinite(Number(body.price))) return json({ error: 'Nome e preÃ§o sÃ£o obrigatÃ³rios.' }, 400);
    const id = String(body.id || `A${Date.now()}`);
    await env.DB.prepare('INSERT INTO products (id,name,price,category,level,skins,description,images,video_url,featured,status) VALUES (?,?,?,?,?,?,?,?,?,?,?)')
      .bind(id, body.name, Number(body.price), body.category || 'Raras', Number(body.level || 0), Number(body.skins || 0), body.description || '', JSON.stringify(body.images || []), cleanVideoUrl(body.video_url), body.featured ? 1 : 0, body.status || 'available').run();
    return json({ ok: true, id });
  }
  if (request.method === 'PUT' && pathname.startsWith('/api/admin/products/')) {
    const id = decodeURIComponent(pathname.split('/').pop());
    const body = await request.json().catch(() => null);
    if (!body?.name || !Number.isFinite(Number(body.price))) return json({ error: 'Nome e preÃ§o sÃ£o obrigatÃ³rios.' }, 400);
    await env.DB.prepare('UPDATE products SET name=?, price=?, category=?, level=?, skins=?, description=?, images=?, video_url=?, featured=?, status=? WHERE id=?')
      .bind(body.name, Number(body.price), body.category || 'Raras', Number(body.level || 0), Number(body.skins || 0), body.description || '', JSON.stringify(body.images || []), cleanVideoUrl(body.video_url), body.featured ? 1 : 0, body.status || 'available', id).run();
    return json({ ok: true });
  }
  if (request.method === 'POST' && pathname === '/api/admin/reviews') {
    const body = await request.json().catch(() => null);
    if (!body?.name || !body?.text) return json({ error: 'Nome e texto sÃ£o obrigatÃ³rios.' }, 400);
    const id = String(body.id || `R${Date.now()}`);
    await env.DB.prepare('INSERT INTO testimonials (id,name,text,rating,verified,published) VALUES (?,?,?,?,?,?)')
      .bind(id, body.name, body.text, Math.min(5, Math.max(1, Number(body.rating || 5))), body.verified ? 1 : 0, body.published === false ? 0 : 1).run();
    return json({ ok: true, id });
  }
  if (request.method === 'PUT' && pathname.startsWith('/api/admin/reviews/')) {
    const id = decodeURIComponent(pathname.split('/').pop());
    const body = await request.json().catch(() => null);
    if (!body?.name || !body?.text) return json({ error: 'Nome e texto sÃ£o obrigatÃ³rios.' }, 400);
    await env.DB.prepare('UPDATE testimonials SET name=?, text=?, rating=?, verified=?, published=? WHERE id=?')
      .bind(body.name, body.text, Math.min(5, Math.max(1, Number(body.rating || 5))), body.verified ? 1 : 0, body.published === false ? 0 : 1, id).run();
    return json({ ok: true });
  }
  if (request.method === 'DELETE' && pathname.startsWith('/api/admin/reviews/')) {
    const id = decodeURIComponent(pathname.split('/').pop());
    await env.DB.prepare('DELETE FROM testimonials WHERE id = ?').bind(id).run();
    return json({ ok: true });
  }
  if (request.method === 'DELETE' && pathname.startsWith('/api/admin/products/')) {
    const id = decodeURIComponent(pathname.split('/').pop());
    await env.DB.prepare('DELETE FROM products WHERE id = ?').bind(id).run();
    return json({ ok: true });
  }
  return json({ error: 'Rota administrativa nÃ£o encontrada.' }, 404);
}

export default { async fetch(request, env) {
  if (request.method === 'OPTIONS') return cors(new Response(null, { status: 204 }));
  const url = new URL(request.url);
  try {
    if (url.pathname === '/api/catalog' || url.pathname.startsWith('/api/admin/products')) await ensureProductVideoColumn(env);
    let response;
    if ((url.pathname === '/admin' || url.pathname === '/admin/') && request.method === 'GET') {
      const assetUrl = new URL('/admin.html', request.url);
      response = await env.ASSETS.fetch(new Request(assetUrl.toString(), {
        method: 'GET',
        headers: new Headers(request.headers),
      }));
    }
    else if (url.pathname.startsWith('/api/admin/')) response = await adminApi(request, env, url);
    else if (url.pathname === '/api/catalog' || url.pathname === '/api/testimonials') response = await publicApi(request, env, url);
    else if (url.pathname === '/api/payments/nexus/create' && request.method === 'POST') response = await createPix(request, env);
    else if (url.pathname === '/api/webhooks/nexus' && request.method === 'POST') response = await nexusWebhook(request, env);
    else if (url.pathname === '/api/payments/flevopay/create' && request.method === 'POST') response = await createFlevoPix(request, env);
    else if (url.pathname === '/api/webhooks/flevopay' && request.method === 'POST') response = await flevoWebhook(request, env);
    else response = await env.ASSETS.fetch(new Request(request));
    return cors(response);
  } catch (error) { return cors(json({ error: 'Erro interno no servidor.', detail: error.message }, 500)); }
} };

