'use strict';
const CATEGORIES = ['Electronics', 'ID & Cards', 'Books & Notes', 'Bags', 'Keys', 'Clothing', 'Accessories', 'Other'];
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const state = { token: localStorage.getItem('cf_token'), user: JSON.parse(localStorage.getItem('cf_user') || 'null'), page: 1, tab: 'mine', authMode: 'login' };

// Escape anything that came from users before putting it in HTML
const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fmtDate = (d) => new Date(d).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);

function toast(msg, bad) {
  const t = $('#toast');
  t.textContent = msg; t.className = 'toast show' + (bad ? ' bad' : '');
  clearTimeout(toast.t); toast.t = setTimeout(() => (t.className = 'toast'), 3200);
}

async function api(path, { method = 'GET', body, form } = {}) {
  const headers = {};
  if (state.token) headers.Authorization = 'Bearer ' + state.token;
  let payload;
  if (form) payload = form;
  else if (body) { headers['Content-Type'] = 'application/json'; payload = JSON.stringify(body); }
  const res = await fetch('/api' + path, { method, headers, body: payload });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    if (res.status === 401 && state.token) logout(true);
    throw new Error(data.message || 'Something went wrong.');
  }
  return data;
}

/* ---------- Session & navigation ---------- */
function setSession(token, user) {
  state.token = token; state.user = user;
  if (token) { localStorage.setItem('cf_token', token); localStorage.setItem('cf_user', JSON.stringify(user)); }
  else { localStorage.removeItem('cf_token'); localStorage.removeItem('cf_user'); }
  renderChrome();
}
function logout(expired) {
  setSession(null, null); show('home');
  toast(expired ? 'Session expired. Please log in again.' : 'You are logged out.');
}
function renderChrome() {
  const on = !!state.user;
  $$('.auth-only').forEach((e) => (e.hidden = !on));
  $$('.guest-only').forEach((e) => (e.hidden = on));
  $$('.admin-only').forEach((e) => (e.hidden = !(on && state.user.role === 'admin')));
  $('#whoName').textContent = on ? state.user.name : '';
}
function show(view) {
  if (['report', 'dash'].includes(view) && !state.user) { openAuth('login'); return; }
  if (view === 'admin' && state.user?.role !== 'admin') return;
  $$('[data-view]').forEach((s) => (s.hidden = s.dataset.view !== view));
  if (view === 'home') { loadStats(); loadItems(); }
  if (view === 'dash') loadDash();
  if (view === 'admin') loadAdmin();
  window.scrollTo(0, 0);
}
document.addEventListener('click', (e) => {
  const go = e.target.closest('[data-go]');
  if (go) { e.preventDefault(); show(go.dataset.go); }
});

/* ---------- Home: stats, filters, cards ---------- */
async function loadStats() {
  try {
    const s = await api('/items/stats');
    $('#stats').innerHTML = `<div class="stat"><b>${s.lost}</b>open lost reports</div><div class="stat"><b>${s.found}</b>open found items</div><div class="stat"><b>${s.returned}</b>returned to owners</div>`;
  } catch { /* stats are optional */ }
}
function queryString() {
  const p = new URLSearchParams({ page: state.page, limit: 9, sort: $('#fSort').value });
  [['q', '#q'], ['type', '#fType'], ['category', '#fCategory'], ['location', '#fLocation'], ['status', '#fStatus']]
    .forEach(([k, id]) => { const v = $(id).value.trim(); if (v) p.set(k, v); });
  return p.toString();
}
function cardHTML(i) {
  return `<button class="tag ${i.type}" data-id="${esc(i._id)}" aria-label="Open ${esc(i.title)}">
    ${i.image ? `<img src="${esc(i.image)}" alt="" loading="lazy">` : ''}
    <div><span class="pill ${i.type}">${cap(i.type)}</span> <span class="pill ${i.status}">${cap(i.status)}</span></div>
    <h3>${esc(i.title)}</h3>
    <span class="meta">${esc(i.category)} &middot; ${esc(i.location)}</span>
    <span class="meta">${fmtDate(i.date)}</span>
  </button>`;
}
async function loadItems() {
  const grid = $('#grid');
  try {
    const d = await api('/items?' + queryString());
    $('#resultCount').textContent = `${d.total} item${d.total === 1 ? '' : 's'} found`;
    grid.innerHTML = d.items.length ? d.items.map(cardHTML).join('') : '<div class="empty">No items match these filters. Try clearing them, or report the item yourself.</div>';
    $('#pager').innerHTML = d.pages > 1
      ? `<button class="btn ghost small" id="prev" ${d.page <= 1 ? 'disabled' : ''}>Previous</button><span>Page ${d.page} of ${d.pages}</span><button class="btn ghost small" id="next" ${d.page >= d.pages ? 'disabled' : ''}>Next</button>` : '';
    $('#prev')?.addEventListener('click', () => { state.page--; loadItems(); });
    $('#next')?.addEventListener('click', () => { state.page++; loadItems(); });
  } catch (e) { grid.innerHTML = `<div class="empty">${esc(e.message)}</div>`; }
}
$('#grid').addEventListener('click', (e) => { const c = e.target.closest('.tag'); if (c) openItem(c.dataset.id); });
$('#searchForm').addEventListener('submit', (e) => { e.preventDefault(); state.page = 1; loadItems(); });
$('#filters').addEventListener('change', () => { state.page = 1; loadItems(); });
$('#fLocation').addEventListener('input', () => { clearTimeout(loadItems.t); loadItems.t = setTimeout(() => { state.page = 1; loadItems(); }, 350); });
$('#clearFilters').addEventListener('click', () => {
  $('#filters').reset(); $('#fStatus').value = ''; $('#q').value = ''; state.page = 1; loadItems();
});

/* ---------- Item detail + claim ---------- */
async function openItem(id) {
  const dlg = $('#itemDlg'), body = $('#itemBody');
  try {
    const i = await api('/items/' + id);
    const mine = state.user && String(i.owner?._id) === String(state.user.id);
    let action = '';
    if (!state.user) action = '<p class="muted">Log in to claim this item.</p>';
    else if (mine) action = '<p class="muted">This is your report. Manage it from your dashboard.</p>';
    else if (i.status !== 'open') action = `<p class="muted">This item is ${esc(i.status)} and no longer accepts claims.</p>`;
    else action = `<form id="claimForm" class="form"><label>Why is this yours?<textarea name="message" required minlength="10" maxlength="500" rows="3" placeholder="Describe something only the owner would know."></textarea></label><p class="error" id="claimErr" role="alert"></p><button class="btn" type="submit">Send claim</button></form>`;
    body.innerHTML = `<div class="detail">
      <button class="btn ghost small close" id="closeItem" aria-label="Close">Close</button>
      <h2 id="dlgTitle">${esc(i.title)}</h2>
      <div><span class="pill ${i.type}">${cap(i.type)}</span> <span class="pill ${i.status}">${cap(i.status)}</span></div>
      ${i.image ? `<img class="thumb" src="${esc(i.image)}" alt="Photo of ${esc(i.title)}">` : ''}
      <p>${esc(i.description)}</p>
      <p class="meta">${esc(i.category)} &middot; ${esc(i.location)} &middot; ${fmtDate(i.date)}<br>Reported by ${esc(i.owner?.name || 'a student')}${i.owner?.department ? ' (' + esc(i.owner.department) + ')' : ''}</p>
      ${action}</div>`;
    $('#closeItem').onclick = () => dlg.close();
    $('#claimForm')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      try {
        await api('/claims', { method: 'POST', body: { itemId: id, message: new FormData(e.target).get('message') } });
        dlg.close(); toast('Claim sent. The owner will review it.');
      } catch (err) { $('#claimErr').textContent = err.message; }
    });
    dlg.showModal();
  } catch (e) { toast(e.message, true); }
}
$$('dialog').forEach((d) => d.addEventListener('click', (e) => { if (e.target === d) d.close(); }));

/* ---------- Auth dialog ---------- */
function openAuth(mode) {
  state.authMode = mode;
  const reg = mode === 'register';
  $('#authTitle').textContent = reg ? 'Create account' : 'Log in';
  $('#authSubmit').textContent = reg ? 'Sign up' : 'Log in';
  $('#authSwitchText').textContent = reg ? 'Already registered?' : 'New here?';
  $('#authSwitch').textContent = reg ? 'Log in' : 'Create an account';
  $$('.reg').forEach((l) => (l.hidden = !reg));
  $('#authForm [name=name]').required = reg;
  $('#authForm [name=password]').autocomplete = reg ? 'new-password' : 'current-password';
  $('#authErr').textContent = '';
  if (!$('#authDlg').open) $('#authDlg').showModal();
}
$('#openLogin').onclick = () => openAuth('login');
$('#openRegister').onclick = () => openAuth('register');
$('#authSwitch').onclick = () => openAuth(state.authMode === 'login' ? 'register' : 'login');
$('#authCancel').onclick = () => $('#authDlg').close();
$('#logout').onclick = () => logout();
$('#authForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const f = Object.fromEntries(new FormData(e.target));
  try {
    const d = await api('/auth/' + state.authMode, { method: 'POST', body: f });
    setSession(d.token, d.user); e.target.reset(); $('#authDlg').close();
    toast('Welcome, ' + d.user.name);
  } catch (err) { $('#authErr').textContent = err.message; }
});

/* ---------- Report form ---------- */
$('#rCategory').innerHTML = CATEGORIES.map((c) => `<option>${esc(c)}</option>`).join('');
$('#fCategory').innerHTML += CATEGORIES.map((c) => `<option>${esc(c)}</option>`).join('');
$('#rDate').max = new Date().toISOString().slice(0, 10);
$('#rDate').value = $('#rDate').max;
$('#reportForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const form = new FormData(e.target);
  if (!form.get('image')?.size) form.delete('image');
  try {
    await api('/items', { method: 'POST', form });
    e.target.reset(); $('#rDate').value = $('#rDate').max; $('#reportErr').textContent = '';
    toast('Report published.'); show('home');
  } catch (err) { $('#reportErr').textContent = err.message; }
});

/* ---------- Dashboard ---------- */
$$('.tabs button').forEach((b) => b.addEventListener('click', () => {
  state.tab = b.dataset.tab; $$('.tabs button').forEach((x) => x.classList.toggle('on', x === b)); loadDash();
}));
async function loadDash() {
  const box = $('#dashBody');
  try {
    if (state.tab === 'mine') {
      const items = await api('/items/mine');
      box.innerHTML = items.length ? `<div class="list">${items.map((i) => `<div class="rowcard"><div><strong>${esc(i.title)}</strong>
        <p><span class="pill ${i.type}">${cap(i.type)}</span> <span class="pill ${i.status}">${cap(i.status)}</span></p>
        <p class="meta">${esc(i.location)} &middot; ${fmtDate(i.date)}</p></div>
        <div class="row">${i.status === 'returned'
          ? `<button class="btn ghost small" data-act="status" data-id="${esc(i._id)}" data-val="open">Reopen</button>`
          : `<button class="btn small" data-act="status" data-id="${esc(i._id)}" data-val="returned">Mark returned</button>`}
        <button class="btn danger small" data-act="del" data-id="${esc(i._id)}">Delete</button></div></div>`).join('')}</div>`
        : '<div class="empty">You have no reports yet. Use "Report an item" to add one.</div>';
    } else {
      const claims = await api(state.tab === 'sent' ? '/claims/mine' : '/claims/received');
      box.innerHTML = claims.length ? `<div class="list">${claims.map((c) => claimRow(c, state.tab === 'got')).join('')}</div>`
        : `<div class="empty">${state.tab === 'sent' ? 'You have not claimed anything yet.' : 'No one has claimed your items yet.'}</div>`;
    }
  } catch (e) { box.innerHTML = `<div class="empty">${esc(e.message)}</div>`; }
}
function claimRow(c, canDecide) {
  const who = c.claimant ? `${esc(c.claimant.name)} (${esc(c.claimant.email)})` : 'Unknown user';
  return `<div class="rowcard"><div><strong>${esc(c.item?.title || 'Deleted item')}</strong>
    <p><span class="pill ${c.status}">${cap(c.status)}</span></p>
    ${canDecide ? `<p class="meta">From ${who}</p>` : ''}
    <p>${esc(c.message)}</p></div>
    ${canDecide && c.status === 'pending' ? `<div class="row"><button class="btn small" data-act="claim" data-id="${esc(c._id)}" data-val="approved">Approve</button><button class="btn ghost small" data-act="claim" data-id="${esc(c._id)}" data-val="rejected">Reject</button></div>` : ''}</div>`;
}

/* ---------- Admin ---------- */
async function loadAdmin() {
  try {
    const [items, claims] = await Promise.all([api('/items/admin/all'), api('/claims/admin/all')]);
    const pending = claims.filter((c) => c.status === 'pending').length;
    $('#adminStats').innerHTML = `<div class="stat"><b>${items.length}</b>reports</div><div class="stat"><b>${claims.length}</b>claims</div><div class="stat"><b>${pending}</b>pending claims</div>`;
    $('#adminItems').innerHTML = `<table><thead><tr><th>Item</th><th>Type</th><th>Reporter</th><th>Status</th><th></th></tr></thead><tbody>${items.map((i) =>
      `<tr><td>${esc(i.title)}</td><td>${cap(i.type)}</td><td>${esc(i.owner?.name || '-')}</td>
      <td><label class="sr" for="s${esc(i._id)}">Status of ${esc(i.title)}</label><select id="s${esc(i._id)}" data-act="adminStatus" data-id="${esc(i._id)}">${['open', 'claimed', 'returned'].map((s) => `<option ${s === i.status ? 'selected' : ''}>${s}</option>`).join('')}</select></td>
      <td><button class="btn danger small" data-act="del" data-id="${esc(i._id)}">Delete</button></td></tr>`).join('')}</tbody></table>`;
    $('#adminClaims').innerHTML = claims.length ? `<table><thead><tr><th>Item</th><th>Claimant</th><th>Status</th><th></th></tr></thead><tbody>${claims.map((c) =>
      `<tr><td>${esc(c.item?.title || 'Deleted item')}</td><td>${esc(c.claimant?.name || '-')}</td><td>${cap(c.status)}</td>
      <td>${c.status === 'pending' ? `<button class="btn small" data-act="claim" data-id="${esc(c._id)}" data-val="approved">Approve</button> <button class="btn ghost small" data-act="claim" data-id="${esc(c._id)}" data-val="rejected">Reject</button>` : ''}</td></tr>`).join('')}</tbody></table>` : '<div class="empty">No claims yet.</div>';
  } catch (e) { toast(e.message, true); }
}

/* ---------- Shared action buttons (dashboard + admin) ---------- */
async function act(el) {
  const { act: a, id, val } = el.dataset;
  try {
    if (a === 'del') { if (!confirm('Delete this report and its claims?')) return; await api('/items/' + id, { method: 'DELETE' }); toast('Report deleted.'); }
    if (a === 'status') { await api('/items/' + id, { method: 'PATCH', body: { status: val } }); toast('Status updated.'); }
    if (a === 'adminStatus') { await api('/items/' + id, { method: 'PATCH', body: { status: el.value } }); toast('Status updated.'); }
    if (a === 'claim') { await api('/claims/' + id, { method: 'PATCH', body: { status: val } }); toast('Claim ' + val + '.'); }
    state.user && !$('[data-view=admin]').hidden ? loadAdmin() : loadDash();
  } catch (e) { toast(e.message, true); }
}
$('#main').addEventListener('click', (e) => { const b = e.target.closest('button[data-act]'); if (b) act(b); });
$('#main').addEventListener('change', (e) => { if (e.target.matches('select[data-act]')) act(e.target); });


/* ---------- Glass interactions: cursor glow, card tilt, background parallax ---------- */
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
document.addEventListener('pointermove', (e) => {
  const card = e.target.closest?.('.tag, .rowcard');
  if (card) {
    const r = card.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top;
    card.style.setProperty('--mx', x + 'px'); card.style.setProperty('--my', y + 'px');
    if (!calm && card.classList.contains('tag')) {
      card.style.setProperty('--ry', ((x / r.width - 0.5) * 8).toFixed(2) + 'deg');
      card.style.setProperty('--rx', ((0.5 - y / r.height) * 8).toFixed(2) + 'deg');
    }
  }
  if (!calm) {
    const b = $('.blobs');
    b.style.setProperty('--px', ((e.clientX / innerWidth - 0.5) * -30).toFixed(1) + 'px');
    b.style.setProperty('--py', ((e.clientY / innerHeight - 0.5) * -30).toFixed(1) + 'px');
  }
});
document.addEventListener('pointerout', (e) => {
  const card = e.target.closest?.('.tag');
  if (card && !card.contains(e.relatedTarget)) { card.style.setProperty('--rx', '0deg'); card.style.setProperty('--ry', '0deg'); }
});

/* ---------- Start ---------- */
renderChrome();
if (state.token) api('/auth/me').then((d) => setSession(state.token, d.user)).catch(() => {});
show('home');
