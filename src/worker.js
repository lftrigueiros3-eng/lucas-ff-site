const json = (data, status = 200) => new Response(JSON.stringify(data), { status, headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" } });

const cors = (response) => {
  const headers = new Headers(response.headers);
  headers.set("access-control-allow-origin", "*");
  headers.set("access-control-allow-headers", "content-type, authorization, x-admin-password, x-webhook-signature");
  headers.set("access-control-allow-methods", "GET, POST, PUT, DELETE, OPTIONS");
  return new Response(response.body, { status: response.status, statusText: response.statusText, headers });
};

const fallbackProducts = {
  "047": { id: "047", name: "Vampiro Royale", price: 249.90, category: "Full Evo", level: 72, skins: 86 },
  "082": { id: "082", name: "Aguia de Fogo", price: 179.90, category: "Raras", level: 68, skins: 64 },
  "103": { id: "103", name: "Neon Samurai", price: 319.90, category: "Full Evo", level: 79, skins: 112 },
  "116": { id: "116", name: "Lendario Classico", price: 129.90, category: "Raras", level: 61, skins: 48 },
  "128": { id: "128", name: "Rush Economico", price: 79.90, category: "Baratas", level: 53, skins: 31 },
  "141": { id: "141", name: "Crimson Street", price: 99.90, category: "Baratas", level: 57, skins: 38 }
};

async function createPix(request, env) {
  if (!env.NEXUS_API_KEY) return json({ error: "Nexus ainda não foi configurado no Cloudflare Secrets." }, 503);
  const body = await request.json().catch(() => null);
  if (!body?.productId || !body?.name || !body?.email || !body?.phone) return json({ error: "Preencha nome, e-mail e WhatsApp." }, 400);
  const product = fallbackProducts[String(body.productId)];
  if (!product) return json({ error: "Essa conta não está disponível." }, 404);
  const orderId = "LFF-" + Date.now() + "-" + crypto.randomUUID().slice(0, 8);
  const payload = {
    amount: Number(product.price),
    description: "LUCAS FF - " + product.name,
    external_id: orderId,
    webhook_url: (env.SITE_URL || new URL(request.url).origin) + "/api/webhooks/nexus",
    expiration: 3600,
    customer: { name: body.name, email: body.email, phone: body.phone },
    product: { name: product.name, quantity: 1 },
    reuse_pending: true
  };
  const gatewayResponse = await fetch((env.NEXUS_BASE_URL || "https://nexuspag.com") + "/api/pix/create", {
    method: "POST",
    headers: { "content-type": "application/json", "x-api-key": env.NEXUS_API_KEY },
    body: JSON.stringify(payload)
  });
  const raw = await gatewayResponse.text();
  let data = {};
  try { data = raw ? JSON.parse(raw) : {}; } catch {}
  if (!gatewayResponse.ok) return json({ error: data.message || data.error || "A Nexus recusou a solicitação.", detail: raw.slice(0, 500) }, 502);
  if (!Object.keys(data).length) return json({ error: "A Nexus respondeu vazia ou em formato inválido." }, 502);
  return json({ orderId, transaction: data.transaction || data });
}

async function adminApi(request, env, url) {
  const supplied = request.headers.get("X-Admin-Password") || "";
  if (!env.ADMIN_PASSWORD || supplied !== env.ADMIN_PASSWORD) return json({ error: "Acesso administrativo negado." }, 401);
  if (request.method === "GET" && url.pathname === "/api/admin/products") {
    const result = await env.DB.prepare("SELECT * FROM products ORDER BY created_at DESC").all();
    return json({ products: result.results || [] });
  }
  if (request.method === "POST" && url.pathname === "/api/admin/products") {
    const body = await request.json().catch(() => null);
    if (!body?.name || !Number.isFinite(Number(body.price))) return json({ error: "Nome e preço são obrigatórios." }, 400);
    const id = String(body.id || "A" + Date.now());
    await env.DB.prepare("INSERT INTO products (id,name,price,category,level,skins,description,images,featured,status) VALUES (?,?,?,?,?,?,?,?,?,?)")
      .bind(id, body.name, Number(body.price), body.category || "Raras", Number(body.level || 0), Number(body.skins || 0), body.description || "", JSON.stringify(body.images || []), body.featured ? 1 : 0, body.status || "available").run();
    return json({ ok: true, id });
  }
  if (request.method === "DELETE" && url.pathname.startsWith("/api/admin/products/")) {
    await env.DB.prepare("DELETE FROM products WHERE id = ?").bind(decodeURIComponent(url.pathname.split("/").pop())).run();
    return json({ ok: true });
  }
  return json({ error: "Rota administrativa não encontrada." }, 404);
}

async function nexusWebhook(request, env) {
  const event = await request.json().catch(() => null);
  return json({ received: true, event: event?.event || null });
}

export default {
  async fetch(request, env) {
    if (request.method === "OPTIONS") return cors(new Response(null, { status: 204 }));
    const url = new URL(request.url);
    try {
      let response;
      if ((url.pathname === "/admin" || url.pathname === "/admin/") && request.method === "GET") {
        response = await env.ASSETS.fetch(new URL("/admin.html", request.url));
      } else if (url.pathname.startsWith("/api/admin/")) {
        response = await adminApi(request, env, url);
      } else if (url.pathname === "/api/payments/nexus/create" && request.method === "POST") {
        response = await createPix(request, env);
      } else if (url.pathname === "/api/webhooks/nexus" && request.method === "POST") {
        response = await nexusWebhook(request, env);
      } else {
        response = await env.ASSETS.fetch(request);
      }
      return cors(response);
    } catch (error) {
      return cors(json({ error: "Erro interno no servidor.", detail: error.message }, 500));
    }
  }
};
