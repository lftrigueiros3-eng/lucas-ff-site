const json = (data, status = 200) => new Response(JSON.stringify(data), { status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' } });const cors = (response) => { const headers = new Headers(response.headers); headers.set('access-control-allow-origin', '*'); headers.set('access-control-allow-headers', 'content-type, authorization, x-admin-password, x-webhook-signature'); headers.set('access-control-allow-methods', 'GET, POST, PUT, DELETE, OPTIONS'); return new Response(response.body, { status: response.status, statusText: response.statusText, headers }); };const safeId = () => `LFF-${Date.now()}-${crypto.randomUUID().slice(0, 8)}`;const fallbackProducts = {  '047': { id: '047', name: 'Vampiro Royale', price: 249.90, category: 'Full Evo', level: 72, skins: 86, description: 'Colecao lendaria com skins evolutivas e pacote exclusivo.', featured: 1 },  '082': { id: '082', name: 'Aguia de Fogo', price: 179.90, category: 'Raras', level: 68, skins: 64, description: 'Conta com colecao de aguias, emotes e armas raras.', featured: 1 },  '103': { id: '103', name: 'Neon Samurai', price: 319.90, category: 'Full Evo', level: 79, skins: 112, description: 'Inventario completo para quem busca presenca no lobby.', featured: 0 },  '116': { id: '116', name: 'Legendario Classico', price: 129.90, category: 'Raras', level: 61, skins: 48, description: 'Itens classicos e raros em uma conta pronta para jogar.', featured: 1 },  '128': { id: '128', name: 'Rush Economico', price: 79.90, category: 'Baratas', level: 53, skins: 31, description: 'Otimo custo-beneficio para comecar com estilo.', featured: 0 },  '141': { id: '141', name: 'Crimson Street', price: 99.90, category: 'Baratas', level: 57, skins: 38, description: 'Visual urbano, emotes exclusivos e patente competitiva.', featured: 0 }};const fallbackTestimonials = [  { id: 't1', name: 'Gabriel Souza', text: 'Comprei de manha e ja estava jogando no almoco. A conta veio exatamente como no anuncio.', rating: 5, verified: 1 },  { id: 't2', name: 'Marina Alves', text: 'Atendimento muito rapido, explicaram tudo e me ajudaram ate eu conseguir entrar na conta.', rating: 5, verified: 1 },  { id: 't3', name: 'Ruan Martins', text: 'Gostei da organizacao e da clareza do anuncio. Recebi exatamente o que estava descrito.', rating: 4, verified: 1 }];async function publicApi(request, env, url) {  if (request.method !== 'GET') return json({ error: 'Metodo nao permitido.' }, 405);  if (url.pathname === '/api/catalog') {    let { results } = await env.DB.prepare("SELECT * FROM products WHERE status != 'sold' ORDER BY created_at DESC").all();    if (!results?.length) {      for (const product of Object.values(fallbackProducts)) {        await env.DB.prepare('INSERT OR IGNORE INTO products (id,name,price,category,level,skins,description,images,featured,status) VALUES (?,?,?,?,?,?,?,?,?,?)')          .bind(product.id, product.name, product.price, product.category, product.level, product.skins, product.description || '', '[]', product.featured || 0, 'available').run();      }      results = Object.values(fallbackProducts);    }    return json({ products: results });  }  if (url.pathname === '/api/testimonials') {    let { results } = await env.DB.prepare('SELECT * FROM testimonials WHERE published = 1 ORDER BY created_at DESC').all();    if (!results?.length) {      for (const review of fallbackTestimonials) {        await env.DB.prepare('INSERT OR IGNORE INTO testimonials (id,name,text,rating,verified,published) VALUES (?,?,?,?,?,1)')          .bind(review.id, review.name, review.text, review.rating, review.verified).run();
// deploy-fix: immutable response headers handled safely
const json = (data, status = 200) => new Response(JSON.stringify(data), { status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' } });
const cors = (response) => { const headers = new Headers(response.headers); headers.set('access-control-allow-origin', '*'); headers.set('access-control-allow-headers', 'content-type, authorization, x-admin-password, x-webhook-signature'); headers.set('access-control-allow-methods', 'GET, POST, PUT, DELETE, OPTIONS'); return new Response(response.body, { status: response.status, statusText: response.statusText, headers }); };
const safeId = () => `LFF-${Date.now()}-${crypto.randomUUID().slice(0, 8)}`;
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
    let { results } = await env.DB.prepare("SELECT * FROM products WHERE status != 'sold' ORDER BY created_at DESC").all();
    if (!results?.length) {
      for (const product of Object.values(fallbackProducts)) {
        await env.DB.prepare('INSERT OR IGNORE INTO products (id,name,price,category,level,skins,description,images,featured,status) VALUES (?,?,?,?,?,?,?,?,?,?)')
          .bind(product.id, product.name, product.price, product.category, product.level, product.skins, product.description || '', '[]', product.featured || 0, 'available').run();
      }
      results = Object.values(fallbackProducts);
    }
    return json({ products: results });
  }
  if (url.pathname === '/api/testimonials') {
    let { results } = await env.DB.prepare('SELECT * FROM testimonials WHERE published = 1 ORDER BY created_at DESC').all();
    if (!results?.length) {
      for (const review of fallbackTestimonials) {
        await env.DB.prepare('INSERT OR IGNORE INTO testimonials (id,name,text,rating,verified,published) VALUES (?,?,?,?,?,1)')
          .bind(review.id, review.name, review.text, review.rating, review.verified).run();
      }
      results = fallbackTestimonials;
    }
    return json({ reviews: results });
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

function adminPassword(request, env) {
  const supplied = request.headers.get('X-Admin-Password') || '';
  return Boolean(env.ADMIN_PASSWORD && supplied && supplied === env.ADMIN_PASSWORD);
}

async function adminApi(request, env, url) {
  if (!adminPassword(request, env)) return json({ error: 'Acesso administrativo negado.' }, 401);
  if (request.method === 'GET' && url.pathname === '/api/admin/products') {
    const { results } = await env.DB.prepare('SELECT * FROM products ORDER BY created_at DESC').all();
    return json({ products: results || [] });
  }
  if (request.method === 'GET' && url.pathname === '/api/admin/orders') {
    const { results } = await env.DB.prepare(`SELECT orders.*, products.name AS product_name FROM orders LEFT JOIN products ON products.id = orders.product_id ORDER BY orders.created_at DESC`).all();
    return json({ orders: results || [] });
  }
  if (request.method === 'GET' && url.pathname === '/api/admin/reviews') {
    const { results } = await env.DB.prepare('SELECT * FROM testimonials ORDER BY created_at DESC').all();
    return json({ reviews: results || [] });
  }
  if (request.method === 'POST' && url.pathname === '/api/admin/products') {
    const body = await request.json().catch(() => null);
    if (!body?.name || !Number.isFinite(Number(body.price))) return json({ error: 'Nome e preÃ§o sÃ£o obrigatÃ³rios.' }, 400);
    const id = String(body.id || `A${Date.now()}`);
    await env.DB.prepare('INSERT INTO products (id,name,price,category,level,skins,description,images,featured,status) VALUES (?,?,?,?,?,?,?,?,?,?)')
      .bind(id, body.name, Number(body.price), body.category || 'Raras', Number(body.level || 0), Number(body.skins || 0), body.description || '', JSON.stringify(body.images || []), body.featured ? 1 : 0, body.status || 'available').run();
    return json({ ok: true, id });
  }
  if (request.method === 'PUT' && url.pathname.startsWith('/api/admin/products/')) {
    const id = decodeURIComponent(url.pathname.split('/').pop());
    const body = await request.json().catch(() => null);
    if (!body?.name || !Number.isFinite(Number(body.price))) return json({ error: 'Nome e preÃ§o sÃ£o obrigatÃ³rios.' }, 400);
    await env.DB.prepare('UPDATE products SET name=?, price=?, category=?, level=?, skins=?, description=?, images=?, featured=?, status=? WHERE id=?')
      .bind(body.name, Number(body.price), body.category || 'Raras', Number(body.level || 0), Number(body.skins || 0), body.description || '', JSON.stringify(body.images || []), body.featured ? 1 : 0, body.status || 'available', id).run();
    return json({ ok: true });
  }
  if (request.method === 'POST' && url.pathname === '/api/admin/reviews') {
    const body = await request.json().catch(() => null);
    if (!body?.name || !body?.text) return json({ error: 'Nome e texto sÃ£o obrigatÃ³rios.' }, 400);
    const id = String(body.id || `R${Date.now()}`);
    await env.DB.prepare('INSERT INTO testimonials (id,name,text,rating,verified,published) VALUES (?,?,?,?,?,?)')
      .bind(id, body.name, body.text, Math.min(5, Math.max(1, Number(body.rating || 5))), body.verified ? 1 : 0, body.published === false ? 0 : 1).run();
    return json({ ok: true, id });
  }
  if (request.method === 'PUT' && url.pathname.startsWith('/api/admin/reviews/')) {
    const id = decodeURIComponent(url.pathname.split('/').pop());
    const body = await request.json().catch(() => null);
    if (!body?.name || !body?.text) return json({ error: 'Nome e texto sÃ£o obrigatÃ³rios.' }, 400);
    await env.DB.prepare('UPDATE testimonials SET name=?, text=?, rating=?, verified=?, published=? WHERE id=?')
      .bind(body.name, body.text, Math.min(5, Math.max(1, Number(body.rating || 5))), body.verified ? 1 : 0, body.published === false ? 0 : 1, id).run();
    return json({ ok: true });
  }
  if (request.method === 'DELETE' && url.pathname.startsWith('/api/admin/reviews/')) {
    const id = decodeURIComponent(url.pathname.split('/').pop());
    await env.DB.prepare('DELETE FROM testimonials WHERE id = ?').bind(id).run();
    return json({ ok: true });
  }
  if (request.method === 'DELETE' && url.pathname.startsWith('/api/admin/products/')) {
    const id = decodeURIComponent(url.pathname.split('/').pop());
    await env.DB.prepare('DELETE FROM products WHERE id = ?').bind(id).run();
    return json({ ok: true });
  }
  return json({ error: 'Rota administrativa nÃ£o encontrada.' }, 404);
}

export default { async fetch(request, env) {
  if (request.method === 'OPTIONS') return cors(new Response(null, { status: 204 }));
  const url = new URL(request.url);
  try {
    let response;
    if ((url.pathname === '/admin' || url.pathname === '/admin/') && request.method === 'GET') response = await env.ASSETS.fetch(new Request(new URL('/admin.html', request.url), request));
    else if (url.pathname.startsWith('/api/admin/')) response = await adminApi(request, env, url);
    else if (url.pathname === '/api/catalog' || url.pathname === '/api/testimonials') response = await publicApi(request, env, url);
    else if (url.pathname === '/api/payments/nexus/create' && request.method === 'POST') response = await createPix(request, env);
    else if (url.pathname === '/api/webhooks/nexus' && request.method === 'POST') response = await nexusWebhook(request, env);
    else response = await env.ASSETS.fetch(request);
    return cors(response);
  } catch (error) { return cors(json({ error: 'Erro interno no servidor.', detail: error.message }, 500)); }
} };Exit code: 0
Wall time: 1.1 seconds
Output:
const json = (data, status = 200) => new Response(JSON.stringify(data), { status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' } });
const cors = (response) => { const headers = new Headers(response.headers); headers.set('access-control-allow-origin', '*'); headers.set('access-control-allow-headers', 'content-type, authorization, x-admin-password, x-webhook-signature'); headers.set('access-control-allow-methods', 'GET, POST, PUT, DELETE, OPTIONS'); return new Response(response.body, { status: response.status, statusText: response.statusText, headers }); };
const safeId = () => `LFF-${Date.now()}-${crypto.randomUUID().slice(0, 8)}`;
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
    let { results } = await env.DB.prepare("SELECT * FROM products WHERE status != 'sold' ORDER BY created_at DESC").all();
    if (!results?.length) {
      for (const product of Object.values(fallbackProducts)) {
        await env.DB.prepare('INSERT OR IGNORE INTO products (id,name,price,category,level,skins,description,images,featured,status) VALUES (?,?,?,?,?,?,?,?,?,?)')
          .bind(product.id, product.name, product.price, product.category, product.level, product.skins, product.description || '', '[]', product.featured || 0, 'available').run();
      }
      results = Object.values(fallbackProducts);
    }
    return json({ products: results });
  }
  if (url.pathname === '/api/testimonials') {
    let { results } = await env.DB.prepare('SELECT * FROM testimonials WHERE published = 1 ORDER BY created_at DESC').all();
    if (!results?.length) {
      for (const review of fallbackTestimonials) {
        await env.DB.prepare('INSERT OR IGNORE INTO testimonials (id,name,text,rating,verified,published) VALUES (?,?,?,?,?,1)')
          .bind(review.id, review.name, review.text, review.rating, review.verified).run();
      }
      results = fallbackTestimonials;
    }
    return json({ reviews: results });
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

function adminPassword(request, env) {
  const supplied = request.headers.get('X-Admin-Password') || '';
  return Boolean(env.ADMIN_PASSWORD && supplied && supplied === env.ADMIN_PASSWORD);
}

async function adminApi(request, env, url) {
  if (!adminPassword(request, env)) return json({ error: 'Acesso administrativo negado.' }, 401);
  if (request.method === 'GET' && url.pathname === '/api/admin/products') {
    const { results } = await env.DB.prepare('SELECT * FROM products ORDER BY created_at DESC').all();
    return json({ products: results || [] });
  }
  if (request.method === 'GET' && url.pathname === '/api/admin/orders') {
    const { results } = await env.DB.prepare(`SELECT orders.*, products.name AS product_name FROM orders LEFT JOIN products ON products.id = orders.product_id ORDER BY orders.created_at DESC`).all();
    return json({ orders: results || [] });
  }
  if (request.method === 'GET' && url.pathname === '/api/admin/reviews') {
    const { results } = await env.DB.prepare('SELECT * FROM testimonials ORDER BY created_at DESC').all();
    return json({ reviews: results || [] });
  }
  if (request.method === 'POST' && url.pathname === '/api/admin/products') {
    const body = await request.json().catch(() => null);
    if (!body?.name || !Number.isFinite(Number(body.price))) return json({ error: 'Nome e preÃ§o sÃ£o obrigatÃ³rios.' }, 400);
    const id = String(body.id || `A${Date.now()}`);
    await env.DB.prepare('INSERT INTO products (id,name,price,category,level,skins,description,images,featured,status) VALUES (?,?,?,?,?,?,?,?,?,?)')
      .bind(id, body.name, Number(body.price), body.category || 'Raras', Number(body.level || 0), Number(body.skins || 0), body.description || '', JSON.stringify(body.images || []), body.featured ? 1 : 0, body.status || 'available').run();
    return json({ ok: true, id });
  }
  if (request.method === 'PUT' && url.pathname.startsWith('/api/admin/products/')) {
    const id = decodeURIComponent(url.pathname.split('/').pop());
    const body = await request.json().catch(() => null);
    if (!body?.name || !Number.isFinite(Number(body.price))) return json({ error: 'Nome e preÃ§o sÃ£o obrigatÃ³rios.' }, 400);
    await env.DB.prepare('UPDATE products SET name=?, price=?, category=?, level=?, skins=?, description=?, images=?, featured=?, status=? WHERE id=?')
      .bind(body.name, Number(body.price), body.category || 'Raras', Number(body.level || 0), Number(body.skins || 0), body.description || '', JSON.stringify(body.images || []), body.featured ? 1 : 0, body.status || 'available', id).run();
    return json({ ok: true });
  }
  if (request.method === 'POST' && url.pathname === '/api/admin/reviews') {
    const body = await request.json().catch(() => null);
    if (!body?.name || !body?.text) return json({ error: 'Nome e texto sÃ£o obrigatÃ³rios.' }, 400);
    const id = String(body.id || `R${Date.now()}`);
    await env.DB.prepare('INSERT INTO testimonials (id,name,text,rating,verified,published) VALUES (?,?,?,?,?,?)')
      .bind(id, body.name, body.text, Math.min(5, Math.max(1, Number(body.rating || 5))), body.verified ? 1 : 0, body.published === false ? 0 : 1).run();
    return json({ ok: true, id });
  }
  if (request.method === 'PUT' && url.pathname.startsWith('/api/admin/reviews/')) {
    const id = decodeURIComponent(url.pathname.split('/').pop());
    const body = await request.json().catch(() => null);
    if (!body?.name || !body?.text) return json({ error: 'Nome e texto sÃ£o obrigatÃ³rios.' }, 400);
    await env.DB.prepare('UPDATE testimonials SET name=?, text=?, rating=?, verified=?, published=? WHERE id=?')
      .bind(body.name, body.text, Math.min(5, Math.max(1, Number(body.rating || 5))), body.verified ? 1 : 0, body.published === false ? 0 : 1, id).run();
    return json({ ok: true });
  }
  if (request.method === 'DELETE' && url.pathname.startsWith('/api/admin/reviews/')) {
    const id = decodeURIComponent(url.pathname.split('/').pop());
    await env.DB.prepare('DELETE FROM testimonials WHERE id = ?').bind(id).run();
    return json({ ok: true });
  }
  if (request.method === 'DELETE' && url.pathname.startsWith('/api/admin/products/')) {
    const id = decodeURIComponent(url.pathname.split('/').pop());
    await env.DB.prepare('DELETE FROM products WHERE id = ?').bind(id).run();
    return json({ ok: true });
  }
  return json({ error: 'Rota administrativa nÃ£o encontrada.' }, 404);
}

export default { async fetch(request, env) {
  if (request.method === 'OPTIONS') return cors(new Response(null, { status: 204 }));
  const url = new URL(request.url);
  try {
    let response;
    if ((url.pathname === '/admin' || url.pathname === '/admin/') && request.method === 'GET') response = await env.ASSETS.fetch(new Request(new URL('/admin.html', request.url), request));
    else if (url.pathname.startsWith('/api/admin/')) response = await adminApi(request, env, url);
    else if (url.pathname === '/api/catalog' || url.pathname === '/api/testimonials') response = await publicApi(request, env, url);
    else if (url.pathname === '/api/payments/nexus/create' && request.method === 'POST') response = await createPix(request, env);
    else if (url.pathname === '/api/webhooks/nexus' && request.method === 'POST') response = await nexusWebhook(request, env);
    else response = await env.ASSETS.fetch(request);
    return cors(response);
  } catch (error) { return cors(json({ error: 'Erro interno no servidor.', detail: error.message }, 500)); }
} };


                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       // deploy-trigger: publish corrected worker
