(() => {
  const root = document.querySelector('#adminRoot');
  const nav = [...document.querySelectorAll('[data-section]')];
  let password = sessionStorage.getItem('lucasff_admin_password') || '';
  let products = [], orders = [], reviews = [];
  function login() { root.innerHTML = '<section class="box" style="max-width:460px;margin:8vh auto"><h1>Acesso administrativo</h1><p class="empty">Entre com a senha do painel para gerenciar sua loja.</p><form id="loginForm"><label style="display:grid;gap:8px;color:var(--muted)">Senha<input required type="password" name="password" autocomplete="current-password" style="width:100%;background:#0b0b10;border:1px solid var(--line);border-radius:8px;color:#fff;padding:11px"></label><button class="primary" style="margin-top:16px;width:100%">Entrar no painel</button></form></section>'; document.querySelector('#loginForm').onsubmit = event => { event.preventDefault(); password = new FormData(event.target).get('password'); start(); }; }

  const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#039;' }[c]));
  const money = value => `R$ ${Number(value || 0).toFixed(2).replace('.', ',')}`;
  const api = (path, options = {}) => fetch(path, { ...options, headers: { 'Content-Type': 'application/json', 'X-Admin-Password': password, ...(options.headers || {}) } });
  async function call(path, options) {
    const response = await api(path, options);
    if (response.status === 401) throw new Error('Senha do painel invalida.');
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(data.error || 'Nao foi possivel concluir a operacao.');
    sessionStorage.setItem('lucasff_admin_password', password);
    return data;
  }
  async function loadAll() {
    [products, orders, reviews] = await Promise.all([
      call('/api/admin/products').then(data => data.products || []),
      call('/api/admin/orders').then(data => data.orders || []),
      call('/api/admin/reviews').then(data => data.reviews || [])
    ]);
  }
  function setNav(section) { nav.forEach(button => button.classList.toggle('active', button.dataset.section === section)); }
  function shell(title, subtitle, body) { root.innerHTML = `<div class="top"><div><h1>${title}</h1><p>${subtitle}</p></div><span class="badge">● Painel protegido</span></div>${body}`; }
  function overview() {
    setNav('overview');
    shell('Visao geral', 'Controle sua loja em um so lugar.', `<section class="cards"><div class="card"><strong>${products.length}</strong><small>Contas publicadas</small></div><div class="card"><strong>${orders.length}</strong><small>Pedidos registrados</small></div><div class="card"><strong>${orders.filter(o => String(o.status).toUpperCase() === 'PAID').length}</strong><small>Pagamentos aprovados</small></div><div class="card"><strong>${reviews.length}</strong><small>Avaliacoes cadastradas</small></div></section><section class="box"><div class="toolbar"><h2>Atalhos</h2><button class="primary" id="quickAccount">+ Cadastrar conta</button></div><p class="empty">Use o menu lateral para gerenciar contas, pedidos e avaliacoes.</p></section>`);
    document.querySelector('#quickAccount').onclick = () => accountForm();
  }
  function productsView() {
    setNav('products');
    shell('Contas', 'Cadastre, edite ou remova os produtos publicados.', `<section class="box"><div class="toolbar"><h2>Catalogo</h2><button class="primary" id="newAccount">+ Nova conta</button></div><div>${products.map(productRow).join('') || '<p class="empty">Nenhuma conta cadastrada ainda.</p>'}</div></section>`);
    document.querySelector('#newAccount').onclick = () => accountForm();
    document.querySelectorAll('[data-edit-product]').forEach(button => button.onclick = () => accountForm(products.find(item => String(item.id) === button.dataset.editProduct)));
    document.querySelectorAll('[data-delete-product]').forEach(button => button.onclick = async () => { if (!confirm('Excluir esta conta do catalogo?')) return; try { await call('/api/admin/products/' + encodeURIComponent(button.dataset.deleteProduct), { method: 'DELETE' }); await loadAll(); productsView(); } catch (error) { alert(error.message); } });
  }
  function productRow(product) { return `<div class="row"><div><strong>${esc(product.name)}</strong><small>#${esc(product.id)} · ${money(product.price)} · ${esc(product.category || 'Raras')} · ${esc(product.status || 'available')}</small></div><div class="actions"><button class="ghost" data-edit-product="${esc(product.id)}">Editar</button><button class="danger" data-delete-product="${esc(product.id)}">Excluir</button></div></div>`; }
  function accountForm(product = {}) {
    setNav('products');
    const editing = Boolean(product.id);
    let imageValues = [];
    try { imageValues = Array.isArray(product.images) ? product.images : JSON.parse(product.images || '[]'); } catch (_) { imageValues = []; }
    shell(editing ? 'Editar conta' : 'Nova conta', 'Preencha os dados que aparecem na vitrine.', `<section class="box"><form id="accountForm" class="form"><label>Nome da conta<input required name="name" value="${esc(product.name)}"></label><label>Preco<input required type="number" min="0" step="0.01" name="price" value="${esc(product.price || '')}"></label><label>Categoria<select name="category"><option ${product.category === 'Full Evo' ? 'selected' : ''}>Full Evo</option><option ${product.category === 'Raras' ? 'selected' : ''}>Raras</option><option ${product.category === 'Baratas' ? 'selected' : ''}>Baratas</option></select></label><label>Nivel<input type="number" min="0" name="level" value="${esc(product.level || 0)}"></label><label>Skins<input type="number" min="0" name="skins" value="${esc(product.skins || 0)}"></label><label>Status<select name="status"><option value="available" ${product.status !== 'sold' ? 'selected' : ''}>Disponivel</option><option value="sold" ${product.status === 'sold' ? 'selected' : ''}>Vendida</option></select></label><label style="grid-column:1/-1">Descricao<textarea name="description" rows="4">${esc(product.description)}</textarea></label><label style="grid-column:1/-1">Imagens por URL (uma por linha)<textarea name="images" rows="3" placeholder="https://.../foto-1.jpg\nhttps://.../foto-2.jpg">${esc(imageValues.filter(item => !item.startsWith('data:')).join('\n'))}</textarea><small class="empty">Você também pode escolher até 4 fotos do computador abaixo.</small></label><label style="grid-column:1/-1">Escolher fotos do computador<input id="accountImages" type="file" accept="image/*" multiple><small class="empty">As imagens serão reduzidas automaticamente para carregar rápido.</small></label><div id="accountImagePreview" class="image-preview">${imageValues.map(src => `<img src="${esc(src)}" alt="Prévia da conta">`).join('')}</div><button class="primary" type="submit">${editing ? 'Salvar alteracoes' : 'Publicar conta'}</button></form><button class="ghost" id="back" style="margin-top:14px">Voltar para contas</button></section>`);
    document.querySelector('#back').onclick = productsView;
    const videoField = document.createElement('label');
    videoField.style.gridColumn = '1/-1';
    videoField.innerHTML = `Video da conta (YouTube, ate 2 minutos)<input name="video_url" type="url" value="${esc(product.video_url || '')}" placeholder="https://www.youtube.com/watch?v=..."><small class="empty">Pode ser um vídeo não listado. Ele aparece somente quando o cliente abrir os detalhes.</small>`;
    document.querySelector('#accountImages').closest('label').before(videoField);
    const imageInput = document.querySelector('#accountImages');
    const imagePreview = document.querySelector('#accountImagePreview');
    let selectedImages = imageValues.filter(item => item.startsWith('data:'));
    const readImage = file => new Promise(resolve => { const reader = new FileReader(); reader.onload = () => { const img = new Image(); img.onload = () => { const scale = Math.min(1, 1200 / img.width, 900 / img.height); const canvas = document.createElement('canvas'); canvas.width = Math.max(1, Math.round(img.width * scale)); canvas.height = Math.max(1, Math.round(img.height * scale)); canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height); resolve(canvas.toDataURL('image/jpeg', 0.78)); }; img.src = reader.result; }; reader.readAsDataURL(file); });
    if (imageInput) imageInput.onchange = async () => { selectedImages = (await Promise.all([...imageInput.files].slice(0, 4).map(readImage))).filter(Boolean); imagePreview.innerHTML = [...imageValues.filter(item => !item.startsWith('data:')), ...selectedImages].map(src => `<img src="${esc(src)}" alt="Prévia da conta">`).join(''); };
    document.querySelector('#accountForm').onsubmit = async event => { event.preventDefault(); const data = Object.fromEntries(new FormData(event.target)); const urlImages = data.images.split(/\r?\n/).map(item => item.trim()).filter(Boolean); const payload = { ...data, price: Number(data.price), level: Number(data.level || 0), skins: Number(data.skins || 0), images: [...urlImages, ...selectedImages].slice(0, 4) }; try { await call(editing ? '/api/admin/products/' + encodeURIComponent(product.id) : '/api/admin/products', { method: editing ? 'PUT' : 'POST', body: JSON.stringify(payload) }); await loadAll(); productsView(); } catch (error) { alert(error.message); } };
  }
  function ordersView() {
    setNav('orders');
    shell('Pedidos', 'Acompanhe os pagamentos recebidos pelo site.', `<section class="box"><div class="toolbar"><h2>Historico de pedidos</h2></div>${orders.map(order => `<div class="row"><div><strong>${esc(order.product_name || order.product_id)}</strong><small>${esc(order.customer_name)} · ${esc(order.customer_email)} · ${new Date(order.created_at).toLocaleString('pt-BR')}</small></div><span class="badge">${esc(order.status || 'PENDING')} · ${money((Number(order.amount) || 0) / 100)}</span></div>`).join('') || '<p class="empty">Nenhum pedido registrado ainda.</p>'}</section>`);
  }
  function reviewsView() {
    setNav('reviews');
    shell('Avaliacoes', 'Edite as opinioes que aparecem na vitrine.', `<section class="box"><div class="toolbar"><h2>Depoimentos</h2><button class="primary" id="newReview">+ Nova avaliacao</button></div>${reviews.map(reviewRow).join('') || '<p class="empty">Nenhuma avaliacao cadastrada ainda.</p>'}</section>`);
    document.querySelector('#newReview').onclick = () => reviewForm();
    document.querySelectorAll('[data-edit-review]').forEach(button => button.onclick = () => reviewForm(reviews.find(item => String(item.id) === button.dataset.editReview)));
    document.querySelectorAll('[data-delete-review]').forEach(button => button.onclick = async () => { if (!confirm('Excluir esta avaliacao?')) return; try { await call('/api/admin/reviews/' + encodeURIComponent(button.dataset.deleteReview), { method: 'DELETE' }); await loadAll(); reviewsView(); } catch (error) { alert(error.message); } });
  }
  function reviewRow(review) { return `<div class="row"><div><strong>${esc(review.name)} · ${'★'.repeat(Number(review.rating || 0))}</strong><small>${esc(review.text)} · ${Number(review.published) ? 'Publicada' : 'Oculta'}</small></div><div class="actions"><button class="ghost" data-edit-review="${esc(review.id)}">Editar</button><button class="danger" data-delete-review="${esc(review.id)}">Excluir</button></div></div>`; }
  function reviewForm(review = {}) { setNav('reviews'); const editing = Boolean(review.id); shell(editing ? 'Editar avaliacao' : 'Nova avaliacao', 'Controle nome, nota e texto exibido no site.', `<section class="box"><form id="reviewForm" class="form"><label>Nome<input required name="name" value="${esc(review.name)}"></label><label>Estrelas<select name="rating">${[1,2,3,4,5].map(n => `<option value="${n}" ${Number(review.rating || 5) === n ? 'selected' : ''}>${n} estrelas</option>`).join('')}</select></label><label style="grid-column:1/-1">Comentario<textarea required name="text" rows="5">${esc(review.text)}</textarea></label><button class="primary" type="submit">${editing ? 'Salvar avaliacao' : 'Publicar avaliacao'}</button></form><button class="ghost" id="backReview" style="margin-top:14px">Voltar</button></section>`); document.querySelector('#backReview').onclick = reviewsView; document.querySelector('#reviewForm').onsubmit = async event => { event.preventDefault(); const data = Object.fromEntries(new FormData(event.target)); try { await call(editing ? '/api/admin/reviews/' + encodeURIComponent(review.id) : '/api/admin/reviews', { method: editing ? 'PUT' : 'POST', body: JSON.stringify({ ...data, rating: Number(data.rating) }) }); await loadAll(); reviewsView(); } catch (error) { alert(error.message); } }; }
  async function start() { try { await loadAll(); overview(); } catch (error) { sessionStorage.removeItem('lucasff_admin_password'); root.innerHTML = `<div class="box"><h1>Acesso negado</h1><p class="empty">${esc(error.message)}</p><button class="primary" onclick="location.reload()">Tentar novamente</button></div>`; } }
  nav.forEach(button => button.onclick = () => ({ overview, products: productsView, orders: ordersView, reviews: reviewsView }[button.dataset.section])());
  if (password) start(); else login();
})();
(() => {
  const root = document.querySelector('#adminRoot');
  const nav = [...document.querySelectorAll('[data-section]')];
  let password = sessionStorage.getItem('lucasff_admin_password') || '';
  let products = [], orders = [], reviews = [];
  function login() { root.innerHTML = '<section class="box" style="max-width:460px;margin:8vh auto"><h1>Acesso administrativo</h1><p class="empty">Entre com a senha do painel para gerenciar sua loja.</p><form id="loginForm"><label style="display:grid;gap:8px;color:var(--muted)">Senha<input required type="password" name="password" autocomplete="current-password" style="width:100%;background:#0b0b10;border:1px solid var(--line);border-radius:8px;color:#fff;padding:11px"></label><button class="primary" style="margin-top:16px;width:100%">Entrar no painel</button></form></section>'; document.querySelector('#loginForm').onsubmit = event => { event.preventDefault(); password = new FormData(event.target).get('password'); start(); }; }

  const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#039;' }[c]));
  const money = value => `R$ ${Number(value || 0).toFixed(2).replace('.', ',')}`;
  const api = (path, options = {}) => fetch(path, { ...options, headers: { 'Content-Type': 'application/json', 'X-Admin-Password': password, ...(options.headers || {}) } });
  async function call(path, options) {
    const response = await api(path, options);
    if (response.status === 401) throw new Error('Senha do painel invalida.');
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(data.error || 'Nao foi possivel concluir a operacao.');
    sessionStorage.setItem('lucasff_admin_password', password);
    return data;
  }
  async function loadAll() {
    [products, orders, reviews] = await Promise.all([
      call('/api/admin/products').then(data => data.products || []),
      call('/api/admin/orders').then(data => data.orders || []),
      call('/api/admin/reviews').then(data => data.reviews || [])
    ]);
  }
  function setNav(section) { nav.forEach(button => button.classList.toggle('active', button.dataset.section === section)); }
  function shell(title, subtitle, body) { root.innerHTML = `<div class="top"><div><h1>${title}</h1><p>${subtitle}</p></div><span class="badge">● Painel protegido</span></div>${body}`; }
  function overview() {
    setNav('overview');
    shell('Visao geral', 'Controle sua loja em um so lugar.', `<section class="cards"><div class="card"><strong>${products.length}</strong><small>Contas publicadas</small></div><div class="card"><strong>${orders.length}</strong><small>Pedidos registrados</small></div><div class="card"><strong>${orders.filter(o => String(o.status).toUpperCase() === 'PAID').length}</strong><small>Pagamentos aprovados</small></div><div class="card"><strong>${reviews.length}</strong><small>Avaliacoes cadastradas</small></div></section><section class="box"><div class="toolbar"><h2>Atalhos</h2><button class="primary" id="quickAccount">+ Cadastrar conta</button></div><p class="empty">Use o menu lateral para gerenciar contas, pedidos e avaliacoes.</p></section>`);
    document.querySelector('#quickAccount').onclick = () => accountForm();
  }
  function productsView() {
    setNav('products');
    shell('Contas', 'Cadastre, edite ou remova os produtos publicados.', `<section class="box"><div class="toolbar"><h2>Catalogo</h2><button class="primary" id="newAccount">+ Nova conta</button></div><div>${products.map(productRow).join('') || '<p class="empty">Nenhuma conta cadastrada ainda.</p>'}</div></section>`);
    document.querySelector('#newAccount').onclick = () => accountForm();
    document.querySelectorAll('[data-edit-product]').forEach(button => button.onclick = () => accountForm(products.find(item => String(item.id) === button.dataset.editProduct)));
    document.querySelectorAll('[data-delete-product]').forEach(button => button.onclick = async () => { if (!confirm('Excluir esta conta do catalogo?')) return; try { await call('/api/admin/products/' + encodeURIComponent(button.dataset.deleteProduct), { method: 'DELETE' }); await loadAll(); productsView(); } catch (error) { alert(error.message); } });
  }
  function productRow(product) { return `<div class="row"><div><strong>${esc(product.name)}</strong><small>#${esc(product.id)} · ${money(product.price)} · ${esc(product.category || 'Raras')} · ${esc(product.status || 'available')}</small></div><div class="actions"><button class="ghost" data-edit-product="${esc(product.id)}">Editar</button><button class="danger" data-delete-product="${esc(product.id)}">Excluir</button></div></div>`; }
  function accountForm(product = {}) {
    setNav('products');
    const editing = Boolean(product.id);
    let imageValues = [];
    try { imageValues = Array.isArray(product.images) ? product.images : JSON.parse(product.images || '[]'); } catch (_) { imageValues = []; }
    shell(editing ? 'Editar conta' : 'Nova conta', 'Preencha os dados que aparecem na vitrine.', `<section class="box"><form id="accountForm" class="form"><label>Nome da conta<input required name="name" value="${esc(product.name)}"></label><label>Preco<input required type="number" min="0" step="0.01" name="price" value="${esc(product.price || '')}"></label><label>Categoria<select name="category"><option ${product.category === 'Full Evo' ? 'selected' : ''}>Full Evo</option><option ${product.category === 'Raras' ? 'selected' : ''}>Raras</option><option ${product.category === 'Baratas' ? 'selected' : ''}>Baratas</option></select></label><label>Nivel<input type="number" min="0" name="level" value="${esc(product.level || 0)}"></label><label>Skins<input type="number" min="0" name="skins" value="${esc(product.skins || 0)}"></label><label>Status<select name="status"><option value="available" ${product.status !== 'sold' ? 'selected' : ''}>Disponivel</option><option value="sold" ${product.status === 'sold' ? 'selected' : ''}>Vendida</option></select></label><label style="grid-column:1/-1">Descricao<textarea name="description" rows="4">${esc(product.description)}</textarea></label><label style="grid-column:1/-1">Imagens por URL (uma por linha)<textarea name="images" rows="3" placeholder="https://.../foto-1.jpg\nhttps://.../foto-2.jpg">${esc(imageValues.filter(item => !item.startsWith('data:')).join('\n'))}</textarea><small class="empty">Você também pode escolher até 4 fotos do computador abaixo.</small></label><label style="grid-column:1/-1">Escolher fotos do computador<input id="accountImages" type="file" accept="image/*" multiple><small class="empty">As imagens serão reduzidas automaticamente para carregar rápido.</small></label><div id="accountImagePreview" class="image-preview">${imageValues.map(src => `<img src="${esc(src)}" alt="Prévia da conta">`).join('')}</div><button class="primary" type="submit">${editing ? 'Salvar alteracoes' : 'Publicar conta'}</button></form><button class="ghost" id="back" style="margin-top:14px">Voltar para contas</button></section>`);
    document.querySelector('#back').onclick = productsView;
    const imageInput = document.querySelector('#accountImages');
    const imagePreview = document.querySelector('#accountImagePreview');
    let selectedImages = imageValues.filter(item => item.startsWith('data:'));
    const readImage = file => new Promise(resolve => { const reader = new FileReader(); reader.onload = () => { const img = new Image(); img.onload = () => { const scale = Math.min(1, 1200 / img.width, 900 / img.height); const canvas = document.createElement('canvas'); canvas.width = Math.max(1, Math.round(img.width * scale)); canvas.height = Math.max(1, Math.round(img.height * scale)); canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height); resolve(canvas.toDataURL('image/jpeg', 0.78)); }; img.src = reader.result; }; reader.readAsDataURL(file); });
    if (imageInput) imageInput.onchange = async () => { selectedImages = (await Promise.all([...imageInput.files].slice(0, 4).map(readImage))).filter(Boolean); imagePreview.innerHTML = [...imageValues.filter(item => !item.startsWith('data:')), ...selectedImages].map(src => `<img src="${esc(src)}" alt="Prévia da conta">`).join(''); };
    document.querySelector('#accountForm').onsubmit = async event => { event.preventDefault(); const data = Object.fromEntries(new FormData(event.target)); const urlImages = data.images.split(/\r?\n/).map(item => item.trim()).filter(Boolean); const payload = { ...data, price: Number(data.price), level: Number(data.level || 0), skins: Number(data.skins || 0), images: [...urlImages, ...selectedImages].slice(0, 4) }; try { await call(editing ? '/api/admin/products/' + encodeURIComponent(product.id) : '/api/admin/products', { method: editing ? 'PUT' : 'POST', body: JSON.stringify(payload) }); await loadAll(); productsView(); } catch (error) { alert(error.message); } };
  }
  function ordersView() {
    setNav('orders');
    shell('Pedidos', 'Acompanhe os pagamentos recebidos pelo site.', `<section class="box"><div class="toolbar"><h2>Historico de pedidos</h2></div>${orders.map(order => `<div class="row"><div><strong>${esc(order.product_name || order.product_id)}</strong><small>${esc(order.customer_name)} · ${esc(order.customer_email)} · ${new Date(order.created_at).toLocaleString('pt-BR')}</small></div><span class="badge">${esc(order.status || 'PENDING')} · ${money((Number(order.amount) || 0) / 100)}</span></div>`).join('') || '<p class="empty">Nenhum pedido registrado ainda.</p>'}</section>`);
  }
  function reviewsView() {
    setNav('reviews');
    shell('Avaliacoes', 'Edite as opinioes que aparecem na vitrine.', `<section class="box"><div class="toolbar"><h2>Depoimentos</h2><button class="primary" id="newReview">+ Nova avaliacao</button></div>${reviews.map(reviewRow).join('') || '<p class="empty">Nenhuma avaliacao cadastrada ainda.</p>'}</section>`);
    document.querySelector('#newReview').onclick = () => reviewForm();
    document.querySelectorAll('[data-edit-review]').forEach(button => button.onclick = () => reviewForm(reviews.find(item => String(item.id) === button.dataset.editReview)));
    document.querySelectorAll('[data-delete-review]').forEach(button => button.onclick = async () => { if (!confirm('Excluir esta avaliacao?')) return; try { await call('/api/admin/reviews/' + encodeURIComponent(button.dataset.deleteReview), { method: 'DELETE' }); await loadAll(); reviewsView(); } catch (error) { alert(error.message); } });
  }
  function reviewRow(review) { return `<div class="row"><div><strong>${esc(review.name)} · ${'★'.repeat(Number(review.rating || 0))}</strong><small>${esc(review.text)} · ${Number(review.published) ? 'Publicada' : 'Oculta'}</small></div><div class="actions"><button class="ghost" data-edit-review="${esc(review.id)}">Editar</button><button class="danger" data-delete-review="${esc(review.id)}">Excluir</button></div></div>`; }
  function reviewForm(review = {}) { setNav('reviews'); const editing = Boolean(review.id); shell(editing ? 'Editar avaliacao' : 'Nova avaliacao', 'Controle nome, nota e texto exibido no site.', `<section class="box"><form id="reviewForm" class="form"><label>Nome<input required name="name" value="${esc(review.name)}"></label><label>Estrelas<select name="rating">${[1,2,3,4,5].map(n => `<option value="${n}" ${Number(review.rating || 5) === n ? 'selected' : ''}>${n} estrelas</option>`).join('')}</select></label><label style="grid-column:1/-1">Comentario<textarea required name="text" rows="5">${esc(review.text)}</textarea></label><button class="primary" type="submit">${editing ? 'Salvar avaliacao' : 'Publicar avaliacao'}</button></form><button class="ghost" id="backReview" style="margin-top:14px">Voltar</button></section>`); document.querySelector('#backReview').onclick = reviewsView; document.querySelector('#reviewForm').onsubmit = async event => { event.preventDefault(); const data = Object.fromEntries(new FormData(event.target)); try { await call(editing ? '/api/admin/reviews/' + encodeURIComponent(review.id) : '/api/admin/reviews', { method: editing ? 'PUT' : 'POST', body: JSON.stringify({ ...data, rating: Number(data.rating) }) }); await loadAll(); reviewsView(); } catch (error) { alert(error.message); } }; }
  async function start() { try { await loadAll(); overview(); } catch (error) { sessionStorage.removeItem('lucasff_admin_password'); root.innerHTML = `<div class="box"><h1>Acesso negado</h1><p class="empty">${esc(error.message)}</p><button class="primary" onclick="location.reload()">Tentar novamente</button></div>`; } }
  nav.forEach(button => button.onclick = () => ({ overview, products: productsView, orders: ordersView, reviews: reviewsView }[button.dataset.section])());
  if (password) start(); else login();
})();
