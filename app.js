const $ = s => document.querySelector(s);
const store = {
  get(k, d) { try { return JSON.parse(localStorage.getItem('osh-' + k)) ?? d; } catch { return d; } },
  set(k, v) { try { localStorage.setItem('osh-' + k, JSON.stringify(v)); } catch {} }
};
const PRICES = [40000, 60000, 80000, 100000];
const MAX_PRICE = 150000;
const state = {
  lang: store.get('lang', 'ru') === 'ky' ? 'ky' : 'ru',
  f: { type: 'all', rooms: '0', area: 'all', price: '0' },
  sort: 'new',
  picks: store.get('picks', []).filter(id => OBJECTS.some(o => o.id === id))
};
const t = () => T[state.lang];
const money = n => '$' + String(n).replace(/\B(?=(\d{3})+$)/g, '\u00a0');
const photo = (id, w, h) => `https://images.unsplash.com/photo-${id}?w=${w}&h=${h}&fit=crop&q=72&auto=format`;
const wa = text => `https://wa.me/${PHONE}?text=${encodeURIComponent(text)}`;
const linkTo = id => location.href.split('#')[0] + '#o' + id;
const area = o => AREAS[o.area][state.lang];
const title = o => (o.rooms ? `${t().type1[o.type]}, ${t().rooms(o.rooms)}` : t().type1[o.type]);
const size = o => `${o.size} ${o.type === 'land' ? t().sot : t().m2}`;
const facts = o => [size(o), o.floor && `${o.floor} ${t().floor}`, o.plot && `${t().plot} ${o.plot} ${t().sot}`].filter(Boolean).join(', ');
const ICON = {
  heart: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20.3 4.6 13a4.9 4.9 0 0 1 7-6.9l.4.4.4-.4a4.9 4.9 0 0 1 7 6.9z"/></svg>',
  x: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 6 12 12M18 6 6 18"/></svg>',
  l: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m15 5-7 7 7 7"/></svg>',
  r: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m9 5 7 7-7 7"/></svg>',
  ok: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m5 12.5 4.5 4.5L19 7.5"/></svg>'
};

function matches(o) {
  const f = state.f;
  return (f.type === 'all' || o.type === f.type)
    && (f.rooms === '0' || (f.rooms === '4' ? o.rooms >= 4 : o.rooms === +f.rooms))
    && (f.area === 'all' || o.area === f.area)
    && (f.price === '0' || o.price <= +f.price);
}

function options() {
  const L = t();
  return {
    type: { label: L.pType, list: Object.entries(L.types) },
    rooms: { label: L.pRooms, list: L.roomsOpt.map((x, i) => [String(i), x]) },
    area: { label: L.pArea, list: [['all', L.anyArea], ...Object.entries(AREAS).map(([k, v]) => [k, v[state.lang]])] },
    price: { label: L.pPrice, list: [...PRICES.map(p => [String(p), money(p)]), ['0', money(MAX_PRICE)]] }
  };
}

const textOf = (key, opts = options()) => opts[key].list.find(x => x[0] === state.f[key])[1];
const noRooms = () => state.f.type === 'land' || state.f.type === 'shop';
const template = () => noRooms() ? t().phrase.replace(/ [^ ]+ \{rooms\},/, '') : t().phrase;
const phraseText = () => template().replace(/\{(\w+)\}/g, (_, k) => textOf(k));

function renderPhrase(focus) {
  const opts = options();
  $('#phrase').innerHTML = template().replace(/(комнат |бөлмөсү |район |району |до )?\{(\w+)\}(,?)/g, (_, w = '', k, c) => `<span class="nb">${w}<label class="pick${['all', '0'].includes(state.f[k]) ? '' : ' on'}"><span>${textOf(k, opts)}</span><select name="${k}" aria-label="${opts[k].label}">${opts[k].list.map(([v, x]) => `<option value="${v}"${v === state.f[k] ? ' selected' : ''}>${x}</option>`).join('')}</select></label>${c}</span>`);
  if (focus) $(`#phrase select[name=${focus}]`)?.focus();
}

function renderWindows() {
  const L = t();
  $('#windows').innerHTML = OBJECTS.map(o => `<a class="win" data-id="${o.id}" href="#o${o.id}" aria-label="${title(o)}, ${area(o)}, ${money(o.price)}"><img src="${photo(o.img[0], 260, 300)}" alt="" width="260" height="300"><b>${money(o.price)}</b></a>`).join('');
}

function heart(o) {
  const on = state.picks.includes(o.id);
  return `<button class="heart" type="button" data-pick="${o.id}" aria-pressed="${on}" aria-label="${t().save}: ${title(o)}, ${area(o)}">${ICON.heart}</button>`;
}

function renderList() {
  const L = t();
  const sorters = { new: (a, b) => a.id - b.id, cheap: (a, b) => a.price - b.price, big: (a, b) => (b.type === 'land' ? 0 : b.size) - (a.type === 'land' ? 0 : a.size) };
  const list = OBJECTS.filter(matches).sort(sorters[state.sort]);
  document.querySelectorAll('.win').forEach(w => w.classList.toggle('off', !list.some(o => o.id === +w.dataset.id)));
  $('#showBtn').textContent = L.show(list.length);
  $('#found').textContent = L.found(list.length);
  $('#reset').hidden = Object.values(state.f).every(v => v === 'all' || v === '0');
  $('#empty').hidden = list.length > 0;
  $('#emptyWa').href = wa(L.msgFind(phraseText()));
  $('#cards').innerHTML = list.map(o => `<li class="card">
    <a href="#o${o.id}">
      <span class="ph"><img src="${photo(o.img[0], 720, 500)}" alt="${title(o)}, ${area(o)}" loading="lazy" width="720" height="500">${o.fresh ? `<i>${L.fresh}</i>` : ''}</span>
      <span class="row"><strong>${money(o.price)}</strong><span>${area(o)}</span></span>
      <span class="ttl">${title(o)}</span>
      <span class="fct">${facts(o)}</span>
    </a>${heart(o)}</li>`).join('');
}

function renderPicks() {
  const chosen = OBJECTS.filter(o => state.picks.includes(o.id));
  const el = $('#picks');
  el.hidden = !chosen.length;
  el.textContent = t().picks(chosen.length);
  el.href = wa(t().msgPicks(chosen.map(o => `${title(o)}, ${area(o)}, ${money(o.price)} ${linkTo(o.id)}`).join('\n')));
  document.querySelectorAll('[data-pick]').forEach(b => {
    const on = state.picks.includes(+b.dataset.pick);
    b.setAttribute('aria-pressed', on);
    const s = b.querySelector('span');
    if (s) s.textContent = on ? t().saved : t().save;
  });
}

function renderObj(o) {
  const L = t();
  const per = Math.round(o.price / o.size);
  const rows = [[L.fSq, size(o)], o.rooms && [L.fRooms, o.rooms], o.floor && [L.fFloor, o.floor], o.plot && [L.fPlot, `${o.plot} ${L.sot}`], [L.fPer, `${money(per)} ${o.type === 'land' ? L.perSot : L.per}`]].filter(Boolean);
  const many = o.img.length > 1;
  $('#objBody').innerHTML = `
    <div class="gal">
      <div class="track" tabindex="0" aria-label="${L.photo}">${o.img.map((x, i) => `<img src="${photo(x, 1100, 820)}" alt="${title(o)}, ${L.photo.toLowerCase()} ${i + 1}" width="1100" height="820"${i ? ' fetchpriority="low" loading="lazy"' : ''}>`).join('')}</div>
      ${many ? `<button class="ar p" type="button" aria-label="${L.prev}">${ICON.l}</button><button class="ar n" type="button" aria-label="${L.next}">${ICON.r}</button><span class="cnt">1 / ${o.img.length}</span>` : ''}
    </div>
    <div class="info">
      <p class="price">${money(o.price)}</p>
      <h2 id="objTitle">${title(o)}, ${area(o)}</h2>
      <p class="desc">${o[state.lang]}</p>
      <dl>${rows.map(([a, b]) => `<div><dt>${a}</dt><dd>${b}</dd></div>`).join('')}</dl>
      <p class="docs">${ICON.ok}${L.docs}</p>
      <p class="vid">${L.video}</p>
      <div class="acts">
        <a class="btn wa" target="_blank" rel="noopener" href="${wa(L.msgObj(`${title(o)}, ${area(o)}, ${money(o.price)}`, linkTo(o.id)))}">${L.write}</a>
        <button class="btn line" type="button" data-pick="${o.id}" aria-pressed="false"><span></span></button>
        <button class="btn line" type="button" id="share">${L.share}</button>
      </div>
    </div>
    <button class="close" type="button" aria-label="${L.close}">${ICON.x}</button>`;
  const track = $('.track');
  if (many) {
    const step = d => track.scrollBy({ left: d * track.clientWidth, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
    $('.ar.p').onclick = () => step(-1);
    $('.ar.n').onclick = () => step(1);
    const upd = () => {
      const i = Math.round(track.scrollLeft / (track.clientWidth || 1));
      $('.cnt').textContent = `${i + 1} / ${o.img.length}`;
      $('.ar.p').disabled = i === 0;
      $('.ar.n').disabled = i === o.img.length - 1;
    };
    track.addEventListener('scroll', upd, { passive: true });
    upd();
  }
  $('.close').onclick = () => { clearHash(); dlg.close(); };
  $('#share').onclick = async e => {
    const data = { title: `${title(o)}, ${area(o)}, ${money(o.price)}`, url: linkTo(o.id) };
    try {
      if (navigator.share) await navigator.share(data);
      else { await navigator.clipboard.writeText(data.url); e.target.textContent = L.copied; }
    } catch {}
  };
  renderPicks();
}

// Каждый объект открывается по своей ссылке #o1, #o2: её можно отправить клиенту
const dlg = $('#obj');
function route() {
  const m = location.hash.match(/^#o(\d+)$/);
  const o = m && OBJECTS.find(x => x.id === +m[1]);
  if (o) { if (!dlg.open) dlg.showModal(); renderObj(o); dlg.scrollTop = 0; }
  else if (dlg.open) dlg.close();
}
const clearHash = () => {
  if (/^#o\d+$/.test(location.hash)) history.replaceState(null, '', location.pathname + location.search);
};
dlg.addEventListener('close', clearHash);
if (!('closedBy' in HTMLDialogElement.prototype)) {
  dlg.addEventListener('click', e => {
    if (e.target !== dlg) return;
    const r = dlg.getBoundingClientRect();
    if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) dlg.close();
  });
}

function renderAll() {
  const L = t();
  document.documentElement.lang = state.lang;
  document.querySelectorAll('[data-t]').forEach(e => { e.textContent = L[e.dataset.t]; });
  document.querySelectorAll('[data-lang]').forEach(b => b.setAttribute('aria-pressed', b.dataset.lang === state.lang));
  $('#sort').innerHTML = Object.entries(L.sorts).map(([k, v]) => `<option value="${k}"${k === state.sort ? ' selected' : ''}>${v}</option>`).join('');
  $('#checks').innerHTML = L.checks.map(x => `<li>${ICON.ok}${x}</li>`).join('');
  $('#sType').innerHTML = Object.entries(L.type1).map(([k, v]) => `<option>${v}</option>`).join('');
  $('#sArea').innerHTML = Object.values(AREAS).map(a => `<option>${a[state.lang]}</option>`).join('');
  renderPhrase(); renderWindows(); renderList(); renderPicks(); route();
}

$('#phrase').addEventListener('change', e => {
  state.f[e.target.name] = e.target.value;
  if (noRooms()) state.f.rooms = '0';
  renderPhrase(e.target.name); renderList(); renderPicks();
});
$('#phrase').addEventListener('submit', e => e.preventDefault());
$('#reset').onclick = () => { state.f = { type: 'all', rooms: '0', area: 'all', price: '0' }; renderPhrase('type'); renderList(); renderPicks(); };
$('#sort').onchange = e => { state.sort = e.target.value; renderList(); renderPicks(); };
document.addEventListener('click', e => {
  const p = e.target.closest('[data-pick]');
  if (p) {
    const id = +p.dataset.pick;
    state.picks = state.picks.includes(id) ? state.picks.filter(x => x !== id) : [...state.picks, id];
    store.set('picks', state.picks); renderPicks();
  }
  const l = e.target.closest('[data-lang]');
  if (l) { state.lang = l.dataset.lang; store.set('lang', state.lang); renderAll(); }
});
$('#sellForm').addEventListener('submit', e => {
  e.preventDefault();
  const f = Object.fromEntries(new FormData(e.target));
  window.open(wa(t().msgSell(f)), '_blank', 'noopener');
});
window.addEventListener('hashchange', route);
renderAll();
