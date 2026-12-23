/* Storylines hub. Plain JS, no build step. Data format: README.md. Routes:
   #/                      every storyline
   #/<id>/watch/<video>?t= the films
   #/<id>/read/<section>   the written story
   #/<id>/graph/<node>     the graph */
'use strict';
const $ = (s, el = document) => el.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const app = $('#app'), bar = $('#bar');
const cache = {};
const get = url => cache[url] || (cache[url] = fetch(url).then(r => { if (!r.ok) throw new Error(url + ' ' + r.status); return r.json(); }));
const script = src => cache[src] || (cache[src] = new Promise((ok, no) => { const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = no; document.head.append(s); }));
const fmt = s => { s = Math.max(0, Math.round(s || 0)); const h = s / 3600 | 0, m = s % 3600 / 60 | 0, x = s % 60; return (h ? h + ':' + String(m).padStart(2, '0') : m) + ':' + String(x).padStart(2, '0'); };
const dur = s => { if (!s) return ''; const h = s / 3600 | 0, m = Math.round(s % 3600 / 60); return h ? `${h}h ${m}m` : `${m} min`; };
const I = {
  play: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M8 5.5v13l11-6.5z"/></svg>',
  read: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M4 5h7a3 3 0 0 1 3 3v11a2 2 0 0 0-2-2H4zM20 5h-4a2 2 0 0 0-2 2"/><path d="M20 5v12h-6"/></svg>',
  graph: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="6" cy="7" r="2.5"/><circle cx="18" cy="6" r="2.5"/><circle cx="12" cy="18" r="2.5"/><path d="M8 8.5l3 7.5M16.5 8l-3.5 8M8.5 7h7"/></svg>',
  search: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>',
  arrow: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M5 12h14M13 6l6 6-6 6"/></svg>',
  x: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M6 6l12 12M18 6 6 18"/></svg>',
  list: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M4 6h16M4 12h16M4 18h10"/></svg>',
};

function route() {
  const [path, qs] = location.hash.replace(/^#\/?/, '').split('?');
  const [id, part, item] = path.split('/').map(decodeURIComponent);
  return { id, part: part || 'watch', item, q: new URLSearchParams(qs || '') };
}
// scroll a list so an item shows, without moving the page (scrollIntoView shifts the page on phones)
const inView = (box, el) => { if (!box || !el) return; const b = box.getBoundingClientRect(), r = el.getBoundingClientRect(); if (r.top < b.top || r.bottom > b.bottom) box.scrollTop += r.top - b.top - b.height / 2 + r.height / 2; };
const go = (h, replace) => replace ? history.replaceState(null, '', h) : (location.hash = h);
let current = null, cleanup = [];
window.addEventListener('hashchange', render);

async function render() {
  cleanup.forEach(f => f()); cleanup = [];
  closePop();
  const r = route();
  const key = r.id ? r.id + '/' + r.part : '';
  if (current && current.key === key && current.update) { current.update(r); return; }
  current = { key };
  window.scrollTo(0, 0);
  if (!r.id) return home();
  let m;
  try { m = await storyline(r.id); } catch (e) { return notFound(); }
  if (m.status !== 'live') return home();
  topbar(m, r.part);
  document.title = `${m.title}: ${({ watch: 'Watch', read: 'Read', graph: 'Graph' })[r.part] || ''} \u00b7 Storylines`;
  document.documentElement.style.setProperty('--accent', m.accent || '#ffb23f');
  if (r.part === 'read') return readView(m, r);
  if (r.part === 'graph') return graphView(m, r);
  return watchView(m, r);
}
const storyline = async id => { const m = await get(`storylines/${id}/manifest.json`); m.base = `storylines/${id}/`; return m; };
const url = (m, p) => p ? (/^(https?:)?\/\//.test(p) ? p : m.base + p) : '';

function topbar(m, part) {
  bar.innerHTML = `<a class="brand" href="#/"><i></i><b>Storylines</b></a>` +
    (m ? `<a class="crumb" href="#/${m.id}/watch"><span>${esc(m.title)}</span></a>
    <nav class="tabs">${[['watch', 'Watch'], ['read', 'Read'], ['graph', 'Graph']].map(([k, l]) => `<a href="#/${m.id}/${k}" class="${part === k ? 'on' : ''}">${l}</a>`).join('')}</nav>` : '');
}

/* ---------------- home ---------------- */
async function home() {
  topbar(null);
  document.title = 'Storylines';
  document.documentElement.style.setProperty('--accent', '#ffb23f');
  app.innerHTML = '<div class="loading"></div>';
  const list = await get('storylines/index.json');
  const all = await Promise.all(list.storylines.map(id => storyline(id).catch(() => null)));
  app.innerHTML = `<div class="view wrap">
    <section class="hero"><h1>Every story,<br><em>start to finish.</em></h1>
    <p>Watch the films, read the full story, or follow how everyone connects.</p></section>
    <section class="grid">${all.filter(Boolean).map(card).join('')}</section></div>
    <footer><div class="wrap">Storylines</div></footer>`;
}
function card(m) {
  const live = m.status === 'live';
  const inner = `<div class="art" style="background-image:url('${url(m, m.cover)}')"></div>
    <span class="pill ${live ? 'live' : 'soon'}">${live ? 'Live' : 'Coming soon'}</span>
    ${live ? `<span class="go">${I.arrow}</span>` : ''}
    <div class="body"><div class="kicker" style="--c:${m.accent}">${esc(m.tagline || '')}</div>
    <h2>${esc(m.title)}</h2><p>${esc(m.description)}</p>
    ${m.stats && m.stats.length ? `<div class="stats">${m.stats.map(s => `<div><b>${esc(s.value)}</b><span>${esc(s.label)}</span></div>`).join('')}</div>` : ''}</div>`;
  return live ? `<a class="card" href="#/${m.id}/${m.videos && m.videos.length ? 'watch' : 'read'}">${inner}</a>` : `<div class="card soon" aria-disabled="true">${inner}</div>`;
}
function notFound() { topbar(null); app.innerHTML = `<div class="view wrap hero"><h1>Not here.</h1><p><a class="btn" href="#/">All storylines</a></p></div>`; }

/* ---------------- watch ---------------- */
async function watchView(m, r) {
  const vids = m.videos || [];
  if (!vids.length) {  // storyline with text and graph but no film yet (manifest "film_note")
    app.innerHTML = `<div class="view wrap hero"><h1>${esc(m.title)}</h1><p>${esc(m.film_note || 'The film is coming later.')}</p>
      <p><a class="btn" href="#/${m.id}/read">Read the story</a> <a class="btn" href="#/${m.id}/graph">Open the graph</a></p></div>`;
    return;
  }
  const byId = Object.fromEntries(vids.map(v => [v.id, v]));
  const groups = [];
  vids.forEach(v => { let g = groups.find(g => g.name === v.group); if (!g) groups.push(g = { name: v.group, items: [] }); g.items.push(v); });
  app.innerHTML = `<div class="view wrap">
    <div class="watch"><div><div class="player" id="player"></div><div class="ptitle" id="ptitle"></div></div>
    <aside class="marks" id="marks"></aside></div>
    ${groups.map(g => `<section class="shelf"><h3>${esc(g.name)} <small>${g.items.length}</small></h3><div class="row">${g.items.map(v => `
      <a class="vid" data-v="${esc(v.id)}" href="#/${m.id}/watch/${encodeURIComponent(v.id)}">
      <div class="th">${v.poster ? `<img loading="lazy" src="${url(m, v.poster)}" alt="">` : ''}${v.label ? `<span class="l">${esc(v.label)}</span>` : ''}${v.duration ? `<span class="d">${fmt(v.duration)}</span>` : ''}</div>
      <b>${esc(v.title)}</b><span>${esc(v.label ? v.group : dur(v.duration))}</span></a>`).join('')}</div></section>`).join('')}
  </div>`;
  const player = $('#player'); let video = null, hls = null, active = null, range = [0, null];

  async function load(v, t) {
    active = v;
    document.querySelectorAll('.vid').forEach(a => a.classList.toggle('on', a.dataset.v === v.id));
    const src = v.src.type === 'ref' ? byId[v.src.video].src : v.src;
    range = [v.start || 0, v.end || null];
    const start = t != null ? +t : range[0];
    const sec = (await doc(m)).byId[v.section];
    if (active !== v) return;  // another video was picked meanwhile
    $('#ptitle').innerHTML = `<div><h2>${esc(v.label ? v.label + ' \u00b7 ' : '')}${esc(v.title)}</h2>
      <div class="meta">${esc([v.group, dur(v.duration), v.kind === 'season' && sec ? sec.dates : v.kind === 'film' ? m.years : ''].filter(Boolean).join(' \u00b7 '))}</div></div>
      <div class="acts">${v.section ? `<a class="btn" href="#/${m.id}/read/${v.section}">${I.read}Read</a>` : ''}<a class="btn" href="#/${m.id}/graph${sec ? '/season-' + firstOfStep(m, v.section) : ''}">${I.graph}Graph</a></div>`;
    renderMarks(v);
    if (src.type === 'drive' || src.type === 'youtube' || src.type === 'embed') {
      if (hls) { hls.destroy(); hls = null; } video = null;
      const u = src.type === 'drive' ? `https://drive.google.com/file/d/${src.id}/preview` : src.type === 'youtube' ? `https://www.youtube-nocookie.com/embed/${src.id}?start=${start | 0}` : src.url;
      player.innerHTML = `<iframe src="${u}" allow="autoplay; fullscreen; picture-in-picture" allowfullscreen></iframe>`;
      return;
    }
    const file = url(m, src.url);
    if (!video) { player.innerHTML = '<video controls playsinline preload="metadata"></video>'; video = $('video', player); hookVideo(); }
    video.poster = url(m, v.poster);
    if (video.dataset.src !== file) {
      video.dataset.src = file;
      if (hls) { hls.destroy(); hls = null; }
      if (src.type === 'hls' && !video.canPlayType('application/vnd.apple.mpegurl')) {
        await script('https://cdn.jsdelivr.net/npm/hls.js@1.5.17/dist/hls.min.js');
        if (active !== v || !video) return;
        hls = new Hls({ startPosition: start, maxBufferLength: 30 }); hls.loadSource(file); hls.attachMedia(video);
      } else video.src = file + (src.type === 'hls' ? '' : '#t=' + start);
      const el = video; if (start > 0) el.addEventListener('loadedmetadata', () => { el.currentTime = start; }, { once: true });  // at 0 the poster stays up
    } else { video.currentTime = start; }
    if (t != null || r.q.get('play')) video.play().catch(() => {});
  }
  function hookVideo() {
    let last = -1;
    const el = video;
    el.addEventListener('timeupdate', () => {
      if (!active || el !== video) return;
      if (range[1] && el.currentTime > range[1]) { el.pause(); el.currentTime = range[1]; }
      const s = el.currentTime | 0; if (s === last) return; last = s;
      const marks = [...document.querySelectorAll('#marks a[data-t]')];
      let on = null; marks.forEach(a => { if (+a.dataset.t <= el.currentTime + .5) on = a; });
      marks.forEach(a => a.classList.toggle('on', a === on));
      if (on && on.dataset.seen !== '1') { marks.forEach(a => a.dataset.seen = ''); on.dataset.seen = '1'; inView($('#marks ol'), on); }
    });
  }
  function renderMarks(v) {
    const base = v.src.type === 'ref' ? byId[v.src.video] : v;
    let marks = (base.markers || []).filter(k => k.t >= (v.start || 0) - 1 && (!v.end || k.t < v.end));
    const box = $('#marks');
    if (marks.length < 2) {  // no chapter marks: offer the other parts of this group
      const g = groups.find(g => g.name === v.group);
      box.innerHTML = `<h3>${esc(v.group)}</h3><ol>${g.items.map(x => `<li><a href="#/${m.id}/watch/${encodeURIComponent(x.id)}" class="${x.id === v.id ? 'on' : ''}"><time>${x.label ? esc(x.label.replace(/^C\d+ /, '')) : fmt(x.duration)}</time>${esc(x.title)}</a></li>`).join('')}</ol>`;
      return;
    }
    box.innerHTML = `<h3>In this film</h3><ol>${marks.map(k => `<li><a href="#" data-t="${k.t}"><time>${fmt(k.t - (v.start || 0))}</time>${esc(k.label)}</a></li>`).join('')}</ol>`;
    box.querySelectorAll('a[data-t]').forEach(a => a.onclick = e => { e.preventDefault(); if (video) { video.currentTime = +a.dataset.t; video.play().catch(() => {}); } });
  }
  current.update = r2 => { const v = byId[r2.item] || vids[0]; load(v, r2.q.get('t')); window.scrollTo({ top: 0, behavior: 'smooth' }); };
  cleanup.push(() => { if (hls) hls.destroy(); });
  load(byId[r.item] || vids[0], r.q.get('t'));
}
const firstOfStep = (m, sid) => { const g = cache['graph:' + m.id]; if (!g) return sid; const n = g.nodes.find(n => n.type === 'S' && n.sections.includes(sid)); return n ? n.id.replace(/^season-/, '') : sid; };

/* ---------------- shared: doc + graph data ---------------- */
async function doc(m) {
  const d = await get(m.base + m.doc);
  if (!d.byId) { d.byId = {}; d.sections.forEach((s, i) => { s.i = i; d.byId[s.id] = s; }); }
  return d;
}
async function graph(m) {
  const g = await get(m.base + m.graph);
  if (!g.byId) {
    g.byId = Object.fromEntries(g.nodes.map(n => [n.id, n]));
    g.nodes.forEach(n => { n.deg = 0; n.adj = []; });
    g.links.forEach(l => { const a = g.byId[l.a], b = g.byId[l.b]; if (!a || !b) return; a.deg++; b.deg++; a.adj.push([b, l]); b.adj.push([a, l]); });
    cache['graph:' + m.id] = g;
  }
  return g;
}
const watchAt = (m, sec) => sec && sec.video ? `#/${m.id}/watch/${encodeURIComponent(sec.video.id)}?t=${Math.round(sec.video.t || 0)}` : '';
const rich = (text, m) => esc(text).replace(/\[\[([^|\]]+)\|([^\]]+)\]\]/g, (_, id, label) => `<a class="ent" href="#/${m.id}/graph/${encodeURIComponent(id)}" data-n="${id}">${label}</a>`);
const plain = text => String(text).replace(/\[\[[^|\]]+\|([^\]]+)\]\]/g, '$1');

/* popover for names in the text */
let popEl = null, popTimer = 0;
function closePop() { if (popEl) { popEl.remove(); popEl = null; } }
async function showPop(m, a) {
  const g = await graph(m), n = g.byId[a.dataset.n]; if (!n) return;
  closePop();
  const t = g.types[n.type] || {};
  popEl = document.createElement('div'); popEl.className = 'pop';
  popEl.innerHTML = `<div class="t">${n.image ? `<img src="${url(m, n.image)}" alt="">` : ''}<div><b>${esc(n.name)}</b><span class="ty">${esc(t.label || '')}</span></div></div>
    <p>${esc(n.summary)}</p><div class="acts"><a class="btn pri" href="#/${m.id}/graph/${encodeURIComponent(n.id)}">${I.graph}Open in graph</a></div>`;
  document.body.append(popEl);
  const r = a.getBoundingClientRect(), w = popEl.offsetWidth, h = popEl.offsetHeight;
  let x = Math.min(Math.max(12, r.left + r.width / 2 - w / 2), innerWidth - w - 12), y = r.bottom + 10;
  if (y + h > innerHeight - 12) y = r.top - h - 10;
  popEl.style.left = x + 'px'; popEl.style.top = Math.max(12, y) + 'px';
  popEl.onmouseenter = () => clearTimeout(popTimer); popEl.onmouseleave = () => { popTimer = setTimeout(closePop, 250); };
}

/* ---------------- read ---------------- */
async function readView(m, r) {
  app.innerHTML = '<div class="loading"></div>';
  const [d] = await Promise.all([doc(m), graph(m)]);
  let groups = [], last = null;
  d.sections.forEach(s => { if (s.group !== last) groups.push({ name: s.group, items: [] }); last = s.group; groups[groups.length - 1].items.push(s); });
  const short = s => s.tag.replace(/^C\d+\s*/, '') || s.tag;
  app.innerHTML = `<div class="view wrap"><div class="read">
    <aside class="toc" id="toc"><label class="search">${I.search}<input id="q" type="search" placeholder="Search the story" autocomplete="off"></label>
      <div class="results" id="res" hidden></div>
      <nav id="nav">${groups.map(g => `<h4>${esc(g.name)}</h4>${g.items.map(s => `<a href="#/${m.id}/read/${s.id}" data-s="${s.id}"><small>${esc(short(s))}</small>${esc(s.title)}</a>`).join('')}`).join('')}</nav></aside>
    <article class="doc" id="doc">${groups.map(g => `<div class="chap">${esc(g.name)}</div>${g.items.map(s => section(m, d, s)).join('')}`).join('')}</article>
  </div></div><button class="btn pri tocbtn" id="tocbtn">${I.list}Contents</button>`;
  const toc = $('#toc'), nav = $('#nav'), q = $('#q'), res = $('#res');
  $('#tocbtn').onclick = () => toc.classList.toggle('open');
  // which section is on screen
  const io = new IntersectionObserver(es => {
    es.forEach(e => { if (e.isIntersecting) { nav.querySelectorAll('a').forEach(a => a.classList.toggle('on', a.dataset.s === e.target.id)); const on = nav.querySelector('a.on'); if (on && !toc.matches(':hover')) inView(nav, on); } });
  }, { rootMargin: '-30% 0px -65% 0px' });
  document.querySelectorAll('#doc section').forEach(s => io.observe(s));
  cleanup.push(() => io.disconnect());
  // search
  const index = d.sections.map(s => ({ s, text: [s.title, ...s.blocks.map(b => plain((b.title ? b.title + '. ' : '') + b.text))].join('\n') }));
  let tm = 0;
  q.oninput = () => { clearTimeout(tm); tm = setTimeout(search, 120); };
  q.onkeydown = e => { if (e.key === 'Escape') { q.value = ''; search(); } if (e.key === 'Enter') { const a = res.querySelector('a'); if (a) a.click(); } };
  function search() {
    const term = q.value.trim(); unmark();
    if (term.length < 2) { res.hidden = true; nav.hidden = false; return; }
    const re = new RegExp(term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'gi'); const hits = [];
    for (const { s, text } of index) {
      let mt; re.lastIndex = 0;
      while ((mt = re.exec(text)) && hits.length < 80) {
        const a = Math.max(0, mt.index - 60), b = Math.min(text.length, mt.index + term.length + 80);
        hits.push({ s, snip: (a ? '\u2026' : '') + esc(text.slice(a, b)).replace(new RegExp(esc(term).replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'gi'), x => `<mark>${x}</mark>`) + (b < text.length ? '\u2026' : '') });
        if (hits.filter(h => h.s === s).length >= 3) break;
      }
    }
    nav.hidden = true; res.hidden = false;
    res.innerHTML = hits.length ? `<div class="none">${hits.length >= 80 ? '80+' : hits.length} matches</div>` + hits.map(h => `<a href="#/${m.id}/read/${h.s.id}?q=${encodeURIComponent(term)}"><b>${esc(h.s.tag)} \u00b7 ${esc(h.s.title)}</b>${h.snip}</a>`).join('') : '<div class="none">Nothing found.</div>';
    markAll(re);
  }
  function unmark() { document.querySelectorAll('#doc mark').forEach(k => k.replaceWith(k.textContent)); $('#doc').normalize(); }
  function markAll(re) {
    const walker = document.createTreeWalker($('#doc'), NodeFilter.SHOW_TEXT), nodes = [];
    while (walker.nextNode()) nodes.push(walker.currentNode);
    nodes.forEach(t => { re.lastIndex = 0; if (!re.test(t.data)) return; const span = document.createElement('span'); re.lastIndex = 0; span.innerHTML = esc(t.data).replace(re, x => `<mark>${x}</mark>`); t.replaceWith(...span.childNodes); });
  }
  // names: hover shows a card, tap on phones too
  const docEl = $('#doc');
  docEl.addEventListener('mouseover', e => { const a = e.target.closest('a.ent'); if (!a || matchMedia('(hover:none)').matches) return; clearTimeout(popTimer); popTimer = setTimeout(() => showPop(m, a), 280); });
  docEl.addEventListener('mouseout', e => { if (e.target.closest('a.ent')) { clearTimeout(popTimer); popTimer = setTimeout(closePop, 300); } });
  docEl.addEventListener('click', e => { const a = e.target.closest('a.ent'); if (a && matchMedia('(hover:none)').matches && !(popEl && popEl.dataset.n === a.dataset.n)) { e.preventDefault(); showPop(m, a).then(() => popEl && (popEl.dataset.n = a.dataset.n)); } });
  const away = e => { if (popEl && !popEl.contains(e.target) && !e.target.closest('a.ent')) closePop(); };
  document.addEventListener('pointerdown', away); cleanup.push(() => document.removeEventListener('pointerdown', away));
  current.update = r2 => jump(r2);
  jump(r);
  function jump(r2) {
    toc.classList.remove('open');
    if (r2.q.get('q') && q.value !== r2.q.get('q')) { q.value = r2.q.get('q'); search(); }
    const el = r2.item && document.getElementById(r2.item);
    if (el) requestAnimationFrame(() => {
      const top = y => window.scrollTo({ top: y, behavior: r2 === r ? 'instant' : 'smooth' });
      top(el.getBoundingClientRect().top + scrollY - parseInt(getComputedStyle(document.documentElement).getPropertyValue('--top')) + 8);
      const mk = el.querySelector('mark'); if (mk) setTimeout(() => window.scrollTo({ top: mk.getBoundingClientRect().top + scrollY - innerHeight / 3, behavior: 'smooth' }), 500);
    });
  }
}
function section(m, d, s) {
  const g = cache['graph:' + m.id];
  return `<section id="${s.id}" style="--sc:${s.accent || 'var(--accent)'}">
    ${s.image ? `<div class="banner"><img loading="lazy" src="${url(m, s.image)}" alt=""></div>` : ''}
    <h2>${esc(s.title)}</h2>
    <div class="when"><span class="tag">${esc(s.tag)}</span><span>${esc(s.dates || '')}</span>
      ${s.video ? `<a href="${watchAt(m, s)}">${I.play}Watch this part</a>` : ''}</div>
    ${s.cast && s.cast.length ? `<div class="cast">${s.cast.map(id => `<a class="ent" data-n="${id}" href="#/${m.id}/graph/${encodeURIComponent(id)}"><img loading="lazy" src="${url(m, 'img/n/' + id + '.jpg')}" alt="" onerror="this.remove()">${esc(nameOf(m, id))}</a>`).join('')}</div>` : ''}
    ${s.blocks.map(b => b.type === 'quote' ? `<blockquote><cite>${esc(b.by)}</cite>${esc(b.text)}</blockquote>`
    : b.type === 'note' ? `<aside class="note"><small>How it fits together</small><h3>${esc(b.title)}</h3>${b.text.split(/\n\n+/).map(p => `<p>${rich(p, m)}</p>`).join('')}</aside>`
      : b.type === 'h' ? `<h3>${esc(b.text)}</h3>` : `<p>${rich(b.text, m)}</p>`).join('')}
  </section>`;
}
const nameOf = (m, id) => { const g = cache['graph:' + m.id]; return g && g.byId[id] ? g.byId[id].name : id.replace(/[-_]/g, ' ').replace(/\b\w/g, c => c.toUpperCase()); };

/* ---------------- graph ---------------- */
async function graphView(m, r) {
  app.innerHTML = '<div class="loading"></div>';
  const [g, d] = await Promise.all([graph(m), doc(m), script('https://cdn.jsdelivr.net/npm/force-graph@1.47.4/dist/force-graph.min.js')]);
  const order = Object.fromEntries(d.sections.map((s, i) => [s.id, i]));
  const seasons = g.nodes.filter(n => n.type === 'S').sort((a, b) => order[a.first] - order[b.first]);
  const types = Object.entries(g.types);
  const shown = new Set(types.map(([k]) => k));
  app.innerHTML = `<div class="graphv view" id="gv">
    <div class="gtools"><label class="search">${I.search}<input id="gq" type="search" placeholder="Find a character, place, event" autocomplete="off" list="gnames"></label>
      <datalist id="gnames">${g.nodes.map(n => `<option value="${esc(n.name)}">${n.universe ? esc(n.universe) : ''}</option>`).join('')}</datalist>
      <div class="chips">${types.map(([k, t]) => `<button class="chip on" data-k="${k}" style="--c:${t.color}"><i></i>${esc(t.label)}</button>`).join('')}</div></div>
    <div class="ghint">Drag to move \u00b7 scroll to zoom \u00b7 click a dot</div>
    <div class="timeline"><label>Story so far</label><input type="range" id="tl" min="0" max="${seasons.length - 1}" value="${seasons.length - 1}" aria-label="Story so far"><output id="tlo"></output></div>
    <aside class="side" id="side"></aside><div id="fg"></div></div>`;
  const gv = $('#gv'), side = $('#side'), tl = $('#tl'), tlo = $('#tlo');
  const imgs = {}; const img = n => { if (!n.image) return null; let i = imgs[n.id]; if (!i) { i = imgs[n.id] = new Image(); i.src = url(m, n.image); } return i.complete && i.naturalWidth ? i : null; };
  let sel = null, hover = null, upto = seasons.length - 1;
  const visible = n => shown.has(n.type) && order[n.first] <= order[seasons[upto].first] + (upto === seasons.length - 1 ? 1e9 : 0);
  const data = () => {
    const nodes = g.nodes.filter(visible), ids = new Set(nodes.map(n => n.id));
    const links = g.links.filter(l => ids.has(l.a) && ids.has(l.b) && order[l.section] <= (upto === seasons.length - 1 ? 1e9 : order[seasons[upto].first])).map(l => ({ source: l.a, target: l.b, l }));
    return { nodes, links };
  };
  const size = n => n.type === 'S' ? 9 : 2.5 + Math.sqrt(n.deg) * 0.9;
  const near = new Set();
  const fg = ForceGraph()($('#fg'))
    .width(gv.clientWidth).height(gv.clientHeight).backgroundColor('rgba(0,0,0,0)')
    .nodeId('id').nodeVal(n => size(n) ** 2 / 4).nodeLabel(() => '')
    .linkColor(k => { const on = sel && (k.source.id === sel.id || k.target.id === sel.id); return on ? 'rgba(255,210,122,.75)' : k.l.kind === 's' ? 'rgba(255,255,255,.025)' : k.l.kind === 't' ? 'rgba(255,255,255,.35)' : k.l.kind === 'v' ? 'rgba(181,140,255,.45)' : sel ? 'rgba(140,150,175,.05)' : 'rgba(140,150,175,.12)'; })
    .linkWidth(k => (sel && (k.source.id === sel.id || k.target.id === sel.id)) ? 1.6 : k.l.kind === 't' ? 1.4 : .5)
    .linkDirectionalParticles(k => sel && (k.source.id === sel.id || k.target.id === sel.id) ? 2 : 0).linkDirectionalParticleWidth(2).linkDirectionalParticleColor(() => '#ffd27a')
    .d3VelocityDecay(.3).cooldownTicks(220).warmupTicks(30)
    .nodeCanvasObject((n, ctx, k) => {
      const r = size(n), col = (g.types[n.type] || {}).color || '#aaa', dim = sel && !near.has(n.id);
      ctx.globalAlpha = dim ? .18 : 1;
      const pic = (k > 1.6 || n.type === 'S' || near.has(n.id) || n === hover) ? img(n) : null;
      ctx.beginPath(); ctx.arc(n.x, n.y, r, 0, 2 * Math.PI);
      if (pic) { ctx.save(); ctx.clip(); ctx.drawImage(pic, n.x - r, n.y - r, 2 * r, 2 * r); ctx.restore(); ctx.lineWidth = (n === sel ? 2.4 : 1.2) / Math.sqrt(k) * 1.5; ctx.strokeStyle = col; ctx.stroke(); }
      else { ctx.fillStyle = col; ctx.fill(); }
      if (n === sel || n === hover) { ctx.beginPath(); ctx.arc(n.x, n.y, r + 3 / k * 2, 0, 2 * Math.PI); ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.5 / k; ctx.stroke(); }
      const label = n.type === 'S' || n === sel || n === hover || (sel && near.has(n.id)) || k > 2.2 || (k > 1.1 && n.deg > 25);
      if (label && !(dim && n.type !== 'S')) {
        const fs = Math.max(11 / k, n.type === 'S' ? 4 : 2.6);
        ctx.font = `${n.type === 'S' ? 700 : 600} ${fs}px Inter, system-ui, sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'top';
        const t = n.type === 'S' ? n.name.split(':')[0] : n.name;
        ctx.lineWidth = fs / 3; ctx.strokeStyle = 'rgba(7,8,11,.9)'; ctx.strokeText(t, n.x, n.y + r + 1.5);
        ctx.fillStyle = n.type === 'S' ? '#fff' : '#dfe4ee'; ctx.fillText(t, n.x, n.y + r + 1.5);
      }
      ctx.globalAlpha = 1;
    })
    .nodePointerAreaPaint((n, color, ctx) => { ctx.fillStyle = color; ctx.beginPath(); ctx.arc(n.x, n.y, size(n) + 2, 0, 2 * Math.PI); ctx.fill(); })
    .onNodeHover(n => { hover = n; gv.style.cursor = n ? 'pointer' : ''; })
    .onNodeClick(n => go(`#/${m.id}/graph/${encodeURIComponent(n.id)}`))
    .onBackgroundClick(() => go(`#/${m.id}/graph`));
  fg.d3Force('charge').strength(n => n.type === 'S' ? -260 : -38).distanceMax(420);
  fg.d3Force('link').distance(k => k.l.kind === 'v' ? 22 : k.l.kind === 't' ? 70 : k.l.kind === 's' ? 46 : 34).strength(k => k.l.kind === 't' ? .9 : k.l.kind === 's' ? .25 : .05);
  fg.graphData(data());
  const fit = () => fg.zoomToFit(600, 60);
  setTimeout(() => { if (!sel) fit(); }, 1200);
  const ro = new ResizeObserver(() => fg.width(gv.clientWidth).height(gv.clientHeight)); ro.observe(gv);
  cleanup.push(() => { ro.disconnect(); fg._destructor && fg._destructor(); });
  const refresh = () => { const keep = sel; fg.graphData(data()); if (keep && !visible(keep)) go(`#/${m.id}/graph`); };
  gv.querySelectorAll('.chip').forEach(c => c.onclick = () => { const k = c.dataset.k; shown.has(k) ? shown.delete(k) : shown.add(k); c.classList.toggle('on', shown.has(k)); refresh(); });
  const showTl = () => { tlo.textContent = upto === seasons.length - 1 ? 'Everything' : seasons[upto].name; };
  tl.oninput = () => { upto = +tl.value; showTl(); refresh(); }; showTl();
  $('#gq').onchange = $('#gq').onkeydown = e => {
    if (e.type === 'keydown' && e.key !== 'Enter') return;
    const v = e.target.value.trim().toLowerCase(); if (!v) return;
    const sc = n => { const nm = n.name.toLowerCase(), ak = (n.aka || []).map(x => x.toLowerCase()); let s = nm === v ? 100 : ak.includes(v) ? 90 : nm.startsWith(v) ? 60 : (' ' + nm).includes(' ' + v) ? 55 : nm.includes(v) ? 35 : ak.some(x => x.includes(v)) ? 30 : (n.universe || '').toLowerCase().includes(v) ? 10 : 0; if (!s) return 0; if (n.type === 'S') s -= 15; if (n.variant_of) s -= 8; return s + Math.min(n.deg, 90) / 4; };
    let n = null, best = 0; g.nodes.forEach(o => { const s = sc(o); if (s > best) { best = s; n = o; } });
    if (n) { e.target.value = ''; e.target.blur(); go(`#/${m.id}/graph/${encodeURIComponent(n.id)}`); }
  };
  function select(id) {
    sel = id ? g.byId[id] || null : null; near.clear();
    gv.classList.toggle('sided', !!sel);
    if (!sel) { side.classList.remove('open'); return; }
    if (!visible(sel)) { shown.add(sel.type); gv.querySelector(`.chip[data-k="${sel.type}"]`).classList.add('on'); upto = seasons.length - 1; tl.value = upto; showTl(); fg.graphData(data()); }
    near.add(sel.id); sel.adj.forEach(([n]) => near.add(n.id));
    panel(sel);
    const center = () => { if (sel.x != null) { fg.centerAt(sel.x + (innerWidth > 640 ? 120 / fg.zoom() : 0), sel.y + (innerWidth <= 640 ? 120 / fg.zoom() : 0), 700); if (fg.zoom() < 2) fg.zoom(2.4, 700); } };
    sel.x == null ? setTimeout(center, 1300) : center();
  }
  const DIR = { m: ['Member of', 'Members'], c: ['Created or caused', 'Created or caused by'], l: ['Found in', 'What is here'], u: ['Uses, wants or powers', 'Used or wanted by'], i: ['Is secretly, or a version of', 'Other forms of it'], e: ['Took part in', 'Who was involved'], a: ['Allies', 'Allies'], x: ['Enemies', 'Enemies'], f: ['Family', 'Family'] };
  const mainOf = n => { const v = n.adj.find(([o, l]) => l.kind === 'v' && l.a === n.id); return v ? v[0] : null; };
  const variantsOf = n => n.adj.filter(([o, l]) => l.kind === 'v' && l.b === n.id).map(([o]) => o).sort((p, q) => (d.byId[p.first] ? d.byId[p.first].i : 999) - (d.byId[q.first] ? d.byId[q.first].i : 999));
  function panel(n) {
    const t = g.types[n.type] || {}, first = d.byId[n.first];
    const sec = id => d.byId[id];
    const main = mainOf(n), vars = variantsOf(n), sibs = main ? [main, ...variantsOf(main).filter(o => o !== n)] : [];
    const groups = {};
    n.adj.forEach(([o, l]) => { if (l.kind === 's' || l.kind === 't' || l.kind === 'v') return; const dn = DIR[l.kind] ? DIR[l.kind][l.a === n.id ? 0 : 1] : (g.kinds[l.kind] || 'Linked'); (groups[dn] = groups[dn] || new Map()).set(o.id, [o, l]); });
    const gl = Object.entries(groups).map(([k, mp]) => [k, [...mp.values()].sort((p, q) => q[0].deg - p[0].deg)]).sort((p, q) => q[1].length - p[1].length);
    const nrel = gl.reduce((s, [, r]) => s + r.length, 0);
    const inSeason = n.type === 'S' ? g.nodes.filter(o => o.type !== 'S' && o.first === n.first).sort((a, b) => b.deg - a.deg) : [];
    const det = n.details || [];
    const hist = (n.history || []).filter(h => sec(h.section)).sort((p, q) => sec(p.section).i - sec(q.section).i);
    const pic = (n.pictures && n.pictures[0] && n.pictures[0].image) || n.image || (main && main.image);
    side.innerHTML = `<button class="x" aria-label="Close">${I.x}</button>
      ${pic ? `<div class="pic" style="background-image:url('${url(m, pic)}')"></div>` : '<div style="height:60px"></div>'}
      <div class="in" style="--c:${t.color}"><div class="ty"><i></i>${esc(t.label)}${main ? ' \u00b7 variant' : ''}</div><h2>${esc(n.name)}</h2>
      ${n.universe ? `<div class="uni"><b>Universe</b>${esc(n.universe)}</div>` : ''}
      ${main ? `<a class="varof" href="#/${m.id}/graph/${encodeURIComponent(main.id)}">Variant of <b>${esc(main.name)}</b> \u203a</a>` : ''}
      ${n.aka && n.aka.length ? `<div class="aka">Also: ${esc(n.aka.filter(a => a !== n.name).slice(0, 6).join(', '))}</div>` : ''}
      <p class="sum">${esc(n.summary || '')}</p>
      ${det.length ? `<div class="det">${det.slice(0, 2).map(p => `<p>${esc(p)}</p>`).join('')}${det.length > 2 ? `<details><summary>More about ${esc(n.name)}</summary>${det.slice(2).map(p => `<p>${esc(p)}</p>`).join('')}</details>` : ''}</div>` : ''}
      ${n.status ? `<div class="st"><b>${n.type === 'S' ? 'When' : 'Now'}:</b> ${esc(n.status)}</div>` : ''}
      <div class="acts">${first ? `<a class="btn pri" href="#/${m.id}/read/${first.id}">${I.read}Read</a>` : ''}${first && first.video ? `<a class="btn" href="${watchAt(m, first)}">${I.play}Watch ${fmt(first.video.t)}</a>` : ''}</div>
      ${hist.length ? `<h4>Appearances \u00b7 ${hist.length}</h4><div class="hist tl">${hist.map(h => `<a href="#/${m.id}/read/${h.section}"><small>${esc(sec(h.section).tag)} \u00b7 ${esc(sec(h.section).title)}</small>${esc(h.text)}</a>`).join('')}</div>` : ''}
      ${vars.length ? `<h4>Variants \u00b7 ${vars.length}</h4><div class="conn">${vars.map(o => row(o, o.universe || 'Another version')).join('')}</div>` : ''}
      ${sibs.length ? `<h4>Other versions \u00b7 ${sibs.length}</h4><div class="conn">${sibs.map(o => row(o, o === main ? 'Main version' : (o.universe || 'Another version'))).join('')}</div>` : ''}
      ${inSeason.length ? `<h4>First seen here \u00b7 ${inSeason.length}</h4><div class="conn">${inSeason.slice(0, 60).map(o => row(o, (g.types[o.type] || {}).label)).join('')}</div>` : ''}
      ${nrel ? `<h4>Relations \u00b7 ${nrel}</h4>${gl.map(([k, rows]) => `<div class="rgrp"><small>${esc(k)}</small><div class="conn">${rows.slice(0, 40).map(([o, l]) => row(o, l.label || '')).join('')}</div></div>`).join('')}` : ''}
      ${n.versions && n.versions.length ? `<h4>Looks</h4><div class="vers">${n.versions.map(v => `<div>${v.image ? `<img loading="lazy" src="${url(m, v.image)}" alt="">` : ''}<b>${esc(v.name)}</b>${esc(v.note)}</div>`).join('')}</div>` : ''}
      ${n.sections && n.sections.length > 1 ? `<h4>Mentioned in</h4><div class="chips">${n.sections.map(id => sec(id) ? `<a class="chip on" style="--c:${t.color}" href="#/${m.id}/read/${id}">${esc(sec(id).tag)}</a>` : '').join('')}</div>` : ''}
      </div>`;
    side.classList.add('open'); side.scrollTop = 0;
    $('.x', side).onclick = () => go(`#/${m.id}/graph`);
  }
  const row = (o, why) => `<a href="#/${m.id}/graph/${encodeURIComponent(o.id)}">${o.image ? `<img loading="lazy" src="${url(m, o.image)}" alt="">` : '<i class="ph"></i>'}<div>${esc(o.name)}<span>${esc(why || '')}</span></div></a>`;
  current.update = r2 => select(r2.item);
  select(r.item);
  const keys = e => { if (e.key === 'Escape' && sel) go(`#/${m.id}/graph`); };
  document.addEventListener('keydown', keys); cleanup.push(() => document.removeEventListener('keydown', keys));
}
render();
