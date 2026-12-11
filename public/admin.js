(() => {
  const root = document.querySelector('#adminRoot');
  let password = sessionStorage.getItem('lucasff_admin_password') || prompt('Senha do painel ADM:');
  if (!password) { root.innerHTML = '<h1>Acesso cancelado</h1>'; return; }
  const api = (path, options = {}) => fetch(path, { ...options, headers: { 'Content-Type': 'application/json', 'X-Admin-Password': password, ...(options.headers || {}) } });
  const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#039;' }[c]));
  async function list() { const response = await api('/api/admin/products'); if (response.status === 401) throw Error('Senha inválida.'); const data = await response.json(); sessionStorage.setItem('lucasff_admin_password', password); return data.products || []; }
  async function render() {
    try {
      const products = await list();
      root.innerHTML = `<h1>Painel ADM</h1><p>Gerencie as contas publicadas.</p><button id="new" class="primary-btn">+ Nova conta</button><section class="admin-list">${products.map(p => `<div class="admin-row"><div><strong>${esc(p.name)}</strong><small>#${esc(p.id)} · R$ ${Number(p.price).toFixed(2)} · ${esc(p.status || 'available')}</small></div><button class="admin-tab danger" data-delete="${esc(p.id)}">Excluir</button></div>`).join('') || '<p>Nenhuma conta cadastrada.</p>'}</section>`;
      document.querySelector('#new').onclick = form;
      document.querySelectorAll('[data-delete]').forEach(button => button.onclick = async () => { if (!confirm('Excluir esta conta?')) return; const response = await api('/api/admin/products/' + encodeURIComponent(button.dataset.delete), { method: 'DELETE' }); if (!response.ok) alert('Não foi possível excluir.'); else render(); });
    } catch (error) { sessionStorage.removeItem('lucasff_admin_password'); root.innerHTML = `<h1>Acesso negado</h1><p>${esc(error.message)}</p><button class="primary-btn" onclick="location.reload()">Tentar novamente</button>`; }
  }
  function form() { root.innerHTML = `<h1>Nova conta</h1><form id="form" class="form-grid"><label>Nome<input required name="name"></label><label>Preço<input required type="number" step="0.01" name="price"></label><label>Categoria<input name="category" value="Raras"></label><label>Nível<input type="number" name="level"></label><label>Skins<input type="number" name="skins"></label><label>Descrição<textarea name="description"></textarea></label><button class="primary-btn full-btn">Salvar conta</button></form><button id="back" class="admin-tab">Voltar</button>`; document.querySelector('#back').onclick = render; document.querySelector('#form').onsubmit = async event => { event.preventDefault(); const data = Object.fromEntries(new FormData(event.target)); const response = await api('/api/admin/products', { method: 'POST', body: JSON.stringify({ ...data, price: Number(data.price), level: Number(data.level || 0), skins: Number(data.skins || 0) }) }); if (!response.ok) alert((await response.json()).error || 'Não foi possível salvar.'); else render(); }; }
  render();
})();
