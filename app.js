const $ = s => document.querySelector(s);
const $$ = s => [...document.querySelectorAll(s)];
const store = {
  get(k, d) { try { return JSON.parse(localStorage.getItem('osh-' + k)) ?? d; } catch { return d; } },
  set(k, v) { try { localStorage.setItem('osh-' + k, JSON.stringify(v)); } catch {} }
};
const PRICES = [40000, 60000, 80000, 100000];
const MAX_PRICE = 150000;
const calmMode = matchMedia('(prefers-reduced-motion: reduce)');
const byId = id => OBJECTS.find(o => o.id === +id);
const state = {
  lang: store.get('lang', 'ru') === 'ky' ? 'ky' : 'ru',
  f: { type: 'all', rooms: '0', area: 'all', price: '0' },
  sort: 'new',
  picks: store.get('picks', []).filter(byId),
  down: 30, term: 24
};
let city = null; // 3D-макет, подключается после загрузки страницы
const t = () => T[state.lang];
const money = n => '$' + String(Math.round(n)).replace(/\B(?=(\d{3})+$)/g, '\u00a0');
const photo = (id, w, h) => `https://images.unsplash.com/photo-${id}?w=${w}&h=${h}&fit=crop&q=72&auto=format`;
const wa = text => `https://wa.me/${PHONE}?text=${encodeURIComponent(text)}`;
const linkTo = id => location.href.split('#')[0] + '#o' + id;
const area = o => AREAS[o.area][state.lang];
const title = o => (o.rooms ? `${t().type1[o.type]}, ${t().rooms(o.rooms)}` : t().type1[o.type]);
const size = o => `${o.size} ${o.type === 'land' ? t().sot : t().m2}`;
const facts = o => [size(o), o.floor && `${o.floor} ${t().floor}`, o.plot && `${t().plot} ${o.plot} ${t().sot}`].filter(Boolean).join(', ');
const line = o => { const s = `${title(o)}, ${area(o)}, ${money(o.price)}`; return s[0].toLowerCase() + s.slice(1); };
const askLink = o => wa(t().msgObj(line(o), linkTo(o.id)));
const svg = d => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>`;
const ICON = {
  heart: svg('M12 20.3 4.6 13a4.9 4.9 0 0 1 7-6.9l.4.4.4-.4a4.9 4.9 0 0 1 7 6.9z'),
  x: svg('m6 6 12 12M18 6 6 18'), l: svg('m15 5-7 7 7 7'), r: svg('m9 5 7 7-7 7'),
  ok: svg('m5 12.5 4.5 4.5L19 7.5'), play: svg('M8 5.5v13l10.500-6.500z')
};

/* ---------- Подбор ---------- */
function matches(o) {
  const f = state.f;
  return (f.type === 'all' || o.type === f.type)
    && (f.rooms === '0' || (f.rooms === '4' ? o.rooms >= 4 : o.rooms === +f.rooms))
    && (f.area === 'all' || o.area === f.area)
    && (f.price === '0' || o.price <= +f.price);
}
const isFiltered = () => Object.values(state.f).some(v => v !== 'all' && v !== '0');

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
const noRooms = () => !['flat', 'house'].includes(state.f.type);
const template = () => noRooms() ? t().phrase.replace(/ [^ ]+ \{rooms\},/, '') : t().phrase;
const phraseText = () => template().replace(/\{(\w+)\}/g, (_, k) => textOf(k));

function renderPhrase(focus) {
  const opts = options();
  $('#phrase').innerHTML = template().replace(/(комнат |бөлмөсү |район |району |до )?\{(\w+)\}(,?)/g, (_, w = '', k, c) => `<span class="nb">${w}<label class="pick${['all', '0'].includes(state.f[k]) ? '' : ' on'}"><span>${textOf(k, opts)}</span><select name="${k}" aria-label="${opts[k].label}">${opts[k].list.map(([v, x]) => `<option value="${v}"${v === state.f[k] ? ' selected' : ''}>${x}</option>`).join('')}</select></label>${c}</span>`);
  if (focus) $(`#phrase select[name=${focus}]`)?.focus({ preventScroll: true });
}

/* ---------- Каталог ---------- */
// Запасной вариант первого экрана, если 3D не поддерживается
function renderWindows() {
  if ($('.house').hidden) return;
  $('#windows').innerHTML = OBJECTS.map(o => `<a class="win" data-id="${o.id}" href="#o${o.id}" aria-label="${title(o)}, ${area(o)}, ${money(o.price)}"><img src="${photo(o.img[0], 260, 300)}" alt="" width="260" height="300"><b>${money(o.price)}</b></a>`).join('');
}

const heart = o => `<button class="heart" type="button" data-pick="${o.id}" aria-pressed="false" aria-label="${t().save}: ${title(o)}, ${area(o)}">${ICON.heart}</button>`;

function card(o, wide) {
  const w = wide ? 1300 : 720, h = wide ? 640 : 500;
  return `<li class="card${wide ? ' wide' : ''}">
    <a href="#o${o.id}" data-card="${o.id}">
      <span class="ph"><span class="strip">${o.img.map((x, i) => `<img src="${photo(x, w, h)}" alt="${i ? '' : `${title(o)}, ${area(o)}`}" loading="lazy" width="${w}" height="${h}">`).join('')}</span>${o.fresh ? `<i>${t().fresh}</i>` : ''}${o.img.length > 1 ? `<span class="bars">${o.img.map((_, i) => `<b${i ? '' : ' class="on"'}></b>`).join('')}</span>` : ''}</span>
      <span class="row"><strong>${money(o.price)}</strong><span>${area(o)}</span></span>
      <span class="ttl">${title(o)}</span>
      <span class="fct">${facts(o)}</span>
    </a>${heart(o)}</li>`;
}

function renderList() {
  const L = t();
  const area0 = o => (o.type === 'land' ? 0 : o.size);
  const sorters = { new: (a, b) => a.id - b.id, cheap: (a, b) => a.price - b.price, big: (a, b) => area0(b) - area0(a) };
  const list = OBJECTS.filter(matches).sort(sorters[state.sort]);
  $$('.win').forEach(w => w.classList.toggle('off', !list.some(o => o.id === +w.dataset.id)));
  city?.setMatches(list.map(o => o.id), isFiltered());
  $('#showBtn').textContent = L.show(list.length);
  $('#found').textContent = isFiltered() ? L.found(list.length) : L.foundAll(list.length);
  $('#reset').hidden = !isFiltered();
  $('#empty').hidden = list.length > 0;
  $('#emptyWa').href = wa(L.msgFind(phraseText()));
  $('#cards').innerHTML = list.map((o, i) => card(o, list.length > 4 && (i === 0 || i === 7))).join('');
}
// Фото в карточке листаются пальцем, а мышкой просто проведением
$('#cards').addEventListener('pointermove', e => {
  const ph = e.pointerType === 'mouse' && e.target.closest('.ph'); if (!ph) return;
  const s = ph.firstElementChild, n = s.children.length; if (n < 2) return;
  const r = ph.getBoundingClientRect(), i = Math.min(n - 1, Math.max(0, Math.floor((e.clientX - r.left) / r.width * n)));
  if (s.dataset.i !== String(i)) { s.dataset.i = i; s.scrollLeft = i * s.clientWidth; }
});
$('#cards').addEventListener('scroll', e => {
  if (!e.target.classList.contains('strip')) return;
  const i = Math.round(e.target.scrollLeft / (e.target.clientWidth || 1));
  e.target.parentElement.querySelectorAll('.bars b').forEach((b, k) => b.classList.toggle('on', k === i));
}, { passive: true, capture: true });

/* ---------- Избранное и сравнение ---------- */
const chosen = () => state.picks.map(byId);
function renderPicks() {
  const list = chosen(), el = $('#picks');
  el.hidden = !list.length;
  el.textContent = t().picks(list.length);
  $$('[data-pick]').forEach(b => {
    const on = state.picks.includes(+b.dataset.pick);
    b.setAttribute('aria-pressed', on);
    const s = b.querySelector('span');
    if (s) s.textContent = on ? t().saved : t().save;
  });
}
const cmp = $('#cmp');
function renderCmp() {
  const L = t(), list = chosen();
  if (!list.length) { cmp.close(); return; }
  const built = list.filter(o => o.type !== 'land');
  const per = o => Math.round(o.price / o.size);
  const best = { price: Math.min(...list.map(o => o.price)), size: Math.max(0, ...built.map(o => o.size)), per: Math.min(Infinity, ...built.map(per)) };
  const many = list.length > 1;
  const row = (name, fn, hit) => `<tr><th scope="row">${name}</th>${list.map(o => `<td${many && hit?.(o) ? ' class="hit"' : ''}>${fn(o) || '–'}</td>`).join('')}</tr>`;
  $('#cmpBody').innerHTML = `
    <h2 id="cmpTitle">${L.cmpH}</h2>
    <div class="scroll" tabindex="0"><table>
      <thead><tr><td></td>${list.map(o => `<th scope="col"><a href="#o${o.id}"><img src="${photo(o.img[0], 400, 280)}" alt="" width="400" height="280">${title(o)}</a><button class="link" type="button" data-pick="${o.id}">${L.remove}</button></th>`).join('')}</tr></thead>
      <tbody>
        ${row(L.cPrice, o => money(o.price), o => o.price === best.price)}
        ${row(L.fArea, area)}
        ${row(L.fSq, size, o => o.type !== 'land' && o.size === best.size)}
        ${row(L.cPer, o => o.type === 'land' ? '' : money(per(o)), o => o.type !== 'land' && per(o) === best.per)}
        ${row(L.fRooms, o => o.rooms)}
        ${row(L.fFloor, o => o.floor)}
        ${row(L.fPlot, o => o.type === 'land' ? size(o) : o.plot && `${o.plot} ${L.sot}`)}
      </tbody></table></div>
    <a class="btn wa" target="_blank" rel="noopener" href="${wa(L.msgPicks(list.map(o => `${title(o)}, ${area(o)}, ${money(o.price)} ${linkTo(o.id)}`).join('\n')))}">${L.cmpSend}</a>
    <button class="close" type="button" data-close aria-label="${L.close}">${ICON.x}</button>`;
}
$('#picks').onclick = () => { renderCmp(); cmp.showModal(); };

/* ---------- Карточка объекта ---------- */
const dlg = $('#obj');
function calc(o) {
  const down = o.price * state.down / 100;
  $('#cDown').textContent = `${money(down)} (${state.down}%)`;
  $('#cTerm').textContent = t().months(state.term);
  $('#cSum').textContent = money((o.price - down) / state.term);
}
function renderObj(o) {
  const L = t();
  const per = o.price / o.size, many = o.img.length > 1;
  const rows = [[L.fSq, size(o)], o.rooms && [L.fRooms, o.rooms], o.floor && [L.fFloor, o.floor], o.plot && [L.fPlot, `${o.plot} ${L.sot}`], [L.fPer, `${money(per)} ${o.type === 'land' ? L.perSot : L.per}`]].filter(Boolean);
  const like = OBJECTS.filter(x => x.id !== o.id).sort((a, b) => (a.type !== o.type) - (b.type !== o.type) || Math.abs(a.price - o.price) - Math.abs(b.price - o.price)).slice(0, 3);
  $('#objBody').innerHTML = `
    <div class="gal">
      <div class="track" tabindex="0" aria-label="${L.photo}">${o.img.map((x, i) => `<img src="${photo(x, 1200, 1000)}" alt="${title(o)}, ${L.photo.toLowerCase()} ${i + 1}" width="1200" height="1000"${i ? ' fetchpriority="low" loading="lazy"' : ''}>`).join('')}</div>
      ${many ? `<button class="ar p" type="button" aria-label="${L.prev}">${ICON.l}</button><button class="ar n" type="button" aria-label="${L.next}">${ICON.r}</button><span class="cnt">1 / ${o.img.length}</span>` : ''}
      <button class="btn lamp tour" type="button" data-story="${o.id}">${ICON.play}${L.tour}</button>
    </div>
    <div class="info">
      <p class="price">${money(o.price)}</p>
      <h2 id="objTitle" tabindex="-1">${title(o)}, ${area(o)}</h2>
      <p class="desc">${o[state.lang]}</p>
      <dl>${rows.map(([a, b]) => `<div><dt>${a}</dt><dd>${b}</dd></div>`).join('')}</dl>
      <p class="docs">${ICON.ok}${L.docs}</p>
      <div class="calc">
        <h3>${L.calcH}</h3>
        <label><span>${L.calcDown}</span><output id="cDown"></output><input type="range" id="rDown" min="10" max="90" step="5" value="${state.down}"></label>
        <label><span>${L.calcTerm}</span><output id="cTerm"></output><input type="range" id="rTerm" min="6" max="60" step="6" value="${state.term}"></label>
        <p><strong id="cSum"></strong> ${L.calcMonth}</p>
        <small>${L.calcNote}</small>
      </div>
      <h3>${L.like}</h3>
      <div class="like">${like.map(x => `<a href="#o${x.id}"><img src="${photo(x.img[0], 300, 220)}" alt="" width="300" height="220" loading="lazy"><b>${money(x.price)}</b><span>${area(x)}</span></a>`).join('')}</div>
      <div class="acts">
        <a class="btn wa" target="_blank" rel="noopener" href="${askLink(o)}">${L.write}</a>
        <button class="btn line" type="button" data-pick="${o.id}" aria-pressed="false"><span></span></button>
        <button class="btn line" type="button" id="share">${L.share}</button>
      </div>
    </div>
    <button class="close" type="button" aria-label="${L.close}">${ICON.x}</button>`;
  const track = $('.track');
  if (many) {
    const go = d => track.scrollBy({ left: d * track.clientWidth, behavior: calmMode.matches ? 'auto' : 'smooth' });
    $('.ar.p').onclick = () => go(-1);
    $('.ar.n').onclick = () => go(1);
    const upd = () => {
      const i = Math.round(track.scrollLeft / (track.clientWidth || 1));
      $('.cnt').textContent = `${i + 1} / ${o.img.length}`;
      $('.ar.p').disabled = i === 0;
      $('.ar.n').disabled = i === o.img.length - 1;
    };
    track.addEventListener('scroll', upd, { passive: true });
    upd();
  }
  $('#rDown').oninput = e => { state.down = +e.target.value; calc(o); };
  $('#rTerm').oninput = e => { state.term = +e.target.value; calc(o); };
  calc(o);
  $('#objBody > .close').onclick = () => { clearHash(); dlg.close(); };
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
function route() {
  const m = location.hash.match(/^#o(\d+)$/), o = m && byId(m[1]);
  if (!o) { if (dlg.open) dlg.close(); return; }
  if (cmp.open) cmp.close();
  const show = () => { if (!dlg.open) dlg.showModal(); renderObj(o); dlg.scrollTop = 0; $('.info').scrollTop = 0; };
  const from = !dlg.open && $(`[data-card="${o.id}"] .ph`);
  const r = from && from.getBoundingClientRect();
  const seen = r && r.bottom > 0 && r.top < innerHeight;
  if (!seen || !document.startViewTransition || calmMode.matches) { show(); return; }
  from.style.viewTransitionName = 'photo'; // фото карточки вырастает в галерею
  const vt = document.startViewTransition(() => {
    from.style.viewTransitionName = '';
    show();
    $('.gal').style.viewTransitionName = 'photo';
  });
  vt.finished.finally(() => {
    const g = $('.gal'); if (g) g.style.viewTransitionName = '';
    $('#objTitle')?.focus({ preventScroll: true });
  });
}
function clearHash() {
  if (/^#o\d+$/.test(location.hash)) history.replaceState(null, '', location.pathname + location.search);
}
dlg.addEventListener('close', clearHash);
if (!('closedBy' in HTMLDialogElement.prototype)) {
  [dlg, cmp].forEach(d => d.addEventListener('click', e => {
    if (e.target !== d) return;
    const r = d.getBoundingClientRect();
    if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) d.close();
  }));
}

/* ---------- Видеообзоры ---------- */
const tours = OBJECTS.filter(o => o.img.length > 2).concat(OBJECTS.filter(o => o.img.length === 2));
function renderRail() {
  $('#rail').innerHTML = tours.slice(0, 8).map(o => `<button type="button" data-story="${o.id}"><img src="${photo(o.img[1], 420, 740)}" alt="" loading="lazy" width="420" height="740"><span class="pl">${ICON.play}</span><span class="cap"><b>${money(o.price)}</b>${title(o)}<br>${area(o)}</span></button>`).join('');
}
const story = $('#story');
let cur = null;
function openStory(id) {
  const o = byId(id);
  cur = { o, i: 0 };
  drawStory();
  if (!story.open) story.showModal();
}
function drawStory() {
  const { o, i } = cur, L = t();
  const texts = [[title(o), area(o)], [facts(o), o[state.lang]], [money(o.price), L.docs]];
  const [big, sub] = texts[i === o.img.length - 1 && i > 0 ? 2 : Math.min(i, 1)];
  $('#storyBody').innerHTML = `
    <img class="k${i % 3}" src="${photo(o.img[i], 900, 1600)}" alt="${title(o)}, ${area(o)}">
    <div class="seg">${o.img.map((_, k) => `<span class="${k < i ? 'was' : k === i ? 'now' : ''}"><i></i></span>`).join('')}</div>
    <div class="say"><p>${big}</p><span>${sub}</span></div>
    <button class="tap a" type="button" aria-label="${L.prev}"></button><button class="tap b" type="button" aria-label="${L.next}"></button>
    <div class="st-act"><a class="btn wa" target="_blank" rel="noopener" href="${askLink(o)}">${L.write}</a><a class="btn paperb" href="#o${o.id}" data-more>${L.more}</a></div>
    <button class="close" type="button" data-close aria-label="${L.close}">${ICON.x}</button>`;
  $('#storyBody .now i').addEventListener('animationend', () => moveStory(1));
  const next = o.img[i + 1]; if (next) new Image().src = photo(next, 900, 1600);
}
function moveStory(d) {
  if (!story.open) return;
  cur.i += d;
  if (cur.i < 0) cur.i = 0;
  if (cur.i >= cur.o.img.length) { const k = tours.indexOf(cur.o); cur = { o: tours[(k + 1) % tours.length], i: 0 }; }
  drawStory();
}
story.addEventListener('click', e => {
  if (e.target.closest('.tap.a')) moveStory(-1);
  else if (e.target.closest('.tap.b')) moveStory(1);
  else if (e.target.closest('[data-more]')) { story.close(); if (dlg.open) route(); }
  else if (e.target === story) story.close();
});
story.addEventListener('keydown', e => { if (e.key === 'ArrowRight') moveStory(1); if (e.key === 'ArrowLeft') moveStory(-1); });
story.addEventListener('pointerdown', () => story.classList.add('hold'));
['pointerup', 'pointercancel', 'pointerleave'].forEach(k => story.addEventListener(k, () => story.classList.remove('hold')));
story.addEventListener('close', () => { $('#storyBody').innerHTML = ''; });

/* ---------- Вся страница ---------- */
function labels() { city?.setLabels(id => { const o = byId(id); return { text: money(o.price), label: `${title(o)}, ${area(o)}, ${money(o.price)}` }; }); }
function renderAll() {
  const L = t();
  document.documentElement.lang = state.lang;
  $$('[data-t]').forEach(e => { e.textContent = L[e.dataset.t]; });
  $$('[data-lang]').forEach(b => b.setAttribute('aria-pressed', b.dataset.lang === state.lang));
  $('#sort').innerHTML = Object.entries(L.sorts).map(([k, v]) => `<option value="${k}"${k === state.sort ? ' selected' : ''}>${v}</option>`).join('');
  $('#checks').innerHTML = L.checks.map(x => `<li>${ICON.ok}${x}</li>`).join('');
  $('#stampT').textContent = L.stamp;
  $('#sType').innerHTML = Object.values(L.type1).map(v => `<option>${v}</option>`).join('');
  $('#sArea').innerHTML = Object.values(AREAS).map(a => `<option>${a[state.lang]}</option>`).join('');
  $('#steps').innerHTML = L.steps.map(([a, b]) => `<li><h3>${a}</h3><p>${b}</p></li>`).join('');
  $('#whoWa').href = $('#topWa').href = wa(L.msgHi);
  renderPhrase(); renderWindows(); renderList(); renderRail(); renderPicks(); labels(); route();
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
    if (cmp.open) renderCmp();
  }
  const l = e.target.closest('[data-lang]');
  if (l) { state.lang = l.dataset.lang; store.set('lang', state.lang); renderAll(); }
  const s = e.target.closest('[data-story]');
  if (s) openStory(s.dataset.story);
  const d = e.target.closest('[data-day]');
  if (d) setDay(d.dataset.day === '1');
  if (e.target.closest('[data-close]')) e.target.closest('dialog').close();
});
$('#sellForm').addEventListener('submit', e => {
  e.preventDefault();
  window.open(wa(t().msgSell(Object.fromEntries(new FormData(e.target)))), '_blank', 'noopener');
});
window.addEventListener('hashchange', route);
new IntersectionObserver(([e], ob) => { if (e.isIntersecting) { $('#paper').classList.add('in'); ob.disconnect(); } }, { threshold: .55 }).observe($('#paper'));

function setDay(on) {
  $('#hero').classList.toggle('day', on);
  $$('[data-day]').forEach(b => b.setAttribute('aria-pressed', (b.dataset.day === '1') === on));
  city?.setDay(on);
}
function noCity() { $('#hero').classList.add('flat'); $('.house').hidden = false; $('#stage').hidden = true; renderWindows(); renderList(); renderPicks(); }
async function loadCity() {
  try {
    const { createScene } = await import('./scene.js?v=3');
    city = createScene({
      stage: $('#stage'), canvas: $('#city'), tagsEl: $('#tags'),
      // Где на экране стоит город: на компьютере справа от фразы, на телефоне под ней
      getFrame: (W, H) => W > 900
        ? { x: W * .42, y: H * .3, w: W * .58, h: H * .7, span: 43, el: .3 }
        : { x: 0, y: H * .34, w: W, h: H * .66, span: 36, el: .25 }
    });
    labels(); city.ready(); renderList(); renderPicks();
    $('#stage').classList.add('ok');
  } catch (err) { console.warn('3D недоступно, показываю фасад', err); city = null; noCity(); }
}

renderAll();
if (document.readyState === 'complete') loadCity(); else addEventListener('load', loadCity);
