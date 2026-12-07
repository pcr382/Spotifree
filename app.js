/* Spotifree — reproductor de música libre y legal
   Fuentes: Audius, Jamendo, Internet Archive (Live Music Archive + licencias abiertas),
   Radio Browser (emisoras en directo) y LRCLIB (letras). */
'use strict';
{
const APP = 'Spotifree';
const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fmt = t => { if (!isFinite(t) || t < 0) return '0:00'; t = Math.floor(t); return Math.floor(t / 60) + ':' + String(t % 60).padStart(2, '0'); };
const first = v => Array.isArray(v) ? v[0] : v;
const cleanQ = q => q.replace(/[()\[\]{}:"\\^~*?!]/g, ' ').trim();

/* ---------- Iconos ---------- */
const PATHS = {
  play: 'M8 5v14l11-7z',
  pause: 'M6 5h4v14H6zM14 5h4v14h-4z',
  next: 'M6 18l8.5-6L6 6v12zM16 6h2v12h-2z',
  prev: 'M6 6h2v12H6zm3.5 6l8.5 6V6z',
  shuffle: 'M10.59 9.17L5.41 4 4 5.41l5.17 5.17 1.42-1.41zM14.5 4l2.04 2.04L4 18.59 5.41 20 17.96 7.46 20 9.5V4h-5.5zm.33 9.41l-1.41 1.41 3.13 3.13L14.5 20H20v-5.5l-2.04 2.04-3.13-3.13z',
  repeat: 'M7 7h10v3l4-4-4-4v3H5v6h2V7zm10 10H7v-3l-4 4 4 4v-3h12v-6h-2v4z',
  home: 'M10 20v-6h4v6h5v-8h3L12 3 2 12h3v8z',
  search: 'M15.5 14h-.79l-.28-.27A6.47 6.47 0 0016 9.5 6.5 6.5 0 109.5 16c1.61 0 3.09-.59 4.23-1.57l.27.28v.79l5 4.99L20.49 19l-4.99-5zm-6 0C7.01 14 5 11.99 5 9.5S7.01 5 9.5 5 14 7.01 14 9.5 11.99 14 9.5 14z',
  radio: 'M3.24 6.15C2.51 6.43 2 7.17 2 8v12a2 2 0 002 2h16a2 2 0 002-2V8c0-1.11-.89-2-2-2H8.3l8.26-3.34L15.88 1 3.24 6.15zM7 20a3 3 0 110-6 3 3 0 010 6zm13-8h-2v-2h-2v2H4V8h16v4z',
  tune: 'M3 17v2h6v-2H3zM3 5v2h10V5H3zm10 16v-2h8v-2h-8v-2h-2v6h2zM7 9v2H3v2h4v2h2V9H7zm14 4v-2H11v2h10zm-6-4h2V7h4V5h-4V3h-2v6z',
  down: 'M7.41 8.59L12 13.17l4.59-4.58L18 10l-6 6-6-6z',
  back: 'M20 11H7.83l5.59-5.59L12 4l-8 8 8 8 1.41-1.41L7.83 13H20v-2z',
  lyrics: 'M4 6h16v2H4zm0 5h16v2H4zm0 5h10v2H4z',
  note: 'M12 3v10.55A4 4 0 1014 17V7h4V3h-6z'
};
const ic = n => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${PATHS[n]}"/></svg>`;
const PH = 'data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><rect width="24" height="24" fill="#8884"/><path transform="translate(6 6) scale(.5)" fill="#8888" d="' + PATHS.note + '"/></svg>');
document.querySelectorAll('[data-ic]').forEach(e => e.innerHTML = ic(e.dataset.ic));

/* ---------- Ajustes guardados ---------- */
const store = {
  get(k, d) { try { const v = localStorage.getItem('sf_' + k); return v == null ? d : JSON.parse(v); } catch { return d; } },
  set(k, v) { try { localStorage.setItem('sf_' + k, JSON.stringify(v)); } catch {} }
};
const DEF_SRC = { audius: true, jamendo: true, archive: true, radio: true };
const settings = Object.assign({ jamendo: '', lyrics: true }, store.get('settings', {}));
settings.src = Object.assign({}, DEF_SRC, settings.src || {});
const saveSettings = () => store.set('settings', settings);

async function getJSON(url, ms = 12000) {
  const c = new AbortController();
  const t = setTimeout(() => c.abort(), ms);
  try {
    const r = await fetch(url, { signal: c.signal });
    if (!r.ok) throw new Error('HTTP ' + r.status);
    return await r.json();
  } finally { clearTimeout(t); }
}
const safe = p => p.catch(e => { console.warn(e); return []; });

function licName(u) {
  if (!u) return '';
  if (/publicdomain|zero/i.test(u)) return 'Dominio público';
  const m = u.match(/licenses\/([a-z-]+)\//i);
  return m ? 'CC ' + m[1].toUpperCase() : 'Licencia abierta';
}

/* ---------- Fuentes ---------- */
const Audius = {
  base: 'https://api.audius.co/v1',
  map(t) {
    return {
      id: 'au:' + t.id, source: 'audius', title: t.title, artist: t.user?.name || '',
      cover: t.artwork?.['480x480'] || t.artwork?.['150x150'] || '',
      duration: t.duration || 0,
      src: `${this.base}/tracks/${t.id}/stream?app_name=${APP}`,
      link: t.permalink ? 'https://audius.co' + t.permalink : 'https://audius.co',
      license: 'Ver en Audius'
    };
  },
  ok: list => (list || []).filter(t => t && !t.is_stream_gated && t.is_streamable !== false),
  async search(q) {
    if (!settings.src.audius) return [];
    const j = await getJSON(`${this.base}/tracks/search?query=${encodeURIComponent(q)}&app_name=${APP}`);
    return this.ok(j.data).slice(0, 25).map(t => this.map(t));
  },
  async trending(genre) {
    if (!settings.src.audius) return [];
    const g = genre ? '&genre=' + encodeURIComponent(genre) : '';
    const j = await getJSON(`${this.base}/tracks/trending?app_name=${APP}${g}`);
    return this.ok(j.data).slice(0, 25).map(t => this.map(t));
  }
};

const Jamendo = {
  ok() { return settings.src.jamendo && !!settings.jamendo; },
  url(p) { return `https://api.jamendo.com/v3.0/tracks/?client_id=${encodeURIComponent(settings.jamendo)}&format=json&limit=25&audioformat=mp32&imagesize=300&${p}`; },
  map(t) {
    return {
      id: 'ja:' + t.id, source: 'jamendo', title: t.name, artist: t.artist_name, album: t.album_name,
      cover: t.image || t.album_image || '', duration: +t.duration || 0, src: t.audio,
      link: t.shareurl || 'https://www.jamendo.com',
      license: licName(t.license_ccurl) || 'Creative Commons', licenseUrl: t.license_ccurl,
      download: t.audiodownload_allowed ? t.audiodownload : ''
    };
  },
  async get(p) {
    if (!this.ok()) return [];
    const j = await getJSON(this.url(p));
    if (j.headers?.status === 'failed') throw new Error('Jamendo: ' + j.headers.error_message);
    return (j.results || []).filter(t => t.audio).map(t => this.map(t));
  },
  search(q) { return this.get('search=' + encodeURIComponent(q) + '&order=relevance'); },
  genre(tag) { return this.get('tags=' + encodeURIComponent(tag) + '&order=popularity_week'); },
  popular() { return this.get('order=popularity_week'); }
};

const Archive = {
  // Solo conciertos del Live Music Archive (bandas que autorizan grabar) o material con licencia abierta declarada
  legal: '(collection:etree OR licenseurl:[* TO *])',
  async items(query) {
    if (!settings.src.archive) return [];
    const q = `(${query}) AND mediatype:(audio OR etree) AND ${this.legal}`;
    const fl = ['identifier', 'title', 'creator', 'licenseurl', 'date'].map(f => 'fl[]=' + f).join('&');
    const j = await getJSON(`https://archive.org/advancedsearch.php?q=${encodeURIComponent(q)}&${fl}&sort[]=downloads+desc&rows=24&page=1&output=json`);
    return (j.response?.docs || []).map(d => ({
      kind: 'album', id: d.identifier, source: 'archive',
      title: first(d.title) || d.identifier,
      artist: first(d.creator) || 'Internet Archive',
      cover: `https://archive.org/services/img/${encodeURIComponent(d.identifier)}`,
      license: d.licenseurl ? licName(d.licenseurl) : 'Live Music Archive · grabación autorizada',
      licenseUrl: d.licenseurl || 'https://archive.org/details/etree',
      date: d.date ? String(d.date).slice(0, 10) : ''
    }));
  },
  search(q) { return this.items(q); },
  genre(subject) { return this.items(`subject:(${subject})`); },
  parseLen(l) {
    if (!l) return 0;
    if (String(l).includes(':')) return String(l).split(':').reduce((a, b) => a * 60 + (+b || 0), 0);
    return +l || 0;
  },
  async tracks(item) {
    const j = await getJSON(`https://archive.org/metadata/${encodeURIComponent(item.id)}`);
    const all = (j.files || []).filter(f => /\.mp3$/i.test(f.name) && !/_64kb|_sample/i.test(f.name));
    const vbr = all.filter(f => f.format === 'VBR MP3');
    const files = vbr.length ? vbr : all;
    files.sort((a, b) => (parseInt(a.track) || 9999) - (parseInt(b.track) || 9999) || a.name.localeCompare(b.name, undefined, { numeric: true }));
    const meta = j.metadata || {};
    if (!item.date && meta.date) item.date = String(meta.date).slice(0, 10);
    return files.map(f => {
      const src = `https://archive.org/download/${encodeURIComponent(item.id)}/${f.name.split('/').map(encodeURIComponent).join('/')}`;
      return {
        id: 'ia:' + item.id + '/' + f.name, source: 'archive',
        title: f.title || f.name.replace(/^.*\//, '').replace(/\.mp3$/i, ''),
        artist: f.creator || f.artist || item.artist, album: item.title,
        cover: item.cover, duration: this.parseLen(f.length), src,
        link: 'https://archive.org/details/' + item.id,
        license: item.license, licenseUrl: item.licenseUrl, download: src
      };
    });
  }
};

const Radio = {
  hosts: ['de1', 'nl1', 'at1', 'fi1'],
  async get(path) {
    for (const h of this.hosts) {
      try { return await getJSON(`https://${h}.api.radio-browser.info/json/${path}`, 8000); } catch {}
    }
    throw new Error('Radio Browser no responde');
  },
  map(s) {
    return {
      id: 'rb:' + s.stationuuid, source: 'radio', live: true, uuid: s.stationuuid,
      title: s.name.trim(),
      artist: [s.country, (s.tags || '').split(',').filter(Boolean).slice(0, 2).join(', ')].filter(Boolean).join(' · ') || 'Radio',
      cover: (s.favicon || '').replace(/^http:/, 'https:'), src: s.url_resolved,
      link: s.homepage || 'https://www.radio-browser.info', license: 'Emisora en directo'
    };
  },
  clean(list) {
    const seen = new Set();
    return (list || []).filter(s => {
      const k = (s.name || '').trim().toLowerCase();
      // La app se sirve por HTTPS: solo vale audio HTTPS
      if (!k || !s.url_resolved?.startsWith('https://') || seen.has(k)) return false;
      seen.add(k); return true;
    }).map(s => this.map(s));
  },
  q: 'limit=40&hidebroken=true&order=clickcount&reverse=true',
  async search(q) { if (!settings.src.radio) return []; return this.clean(await this.get(`stations/search?name=${encodeURIComponent(q)}&${this.q}`)); },
  async byTag(tag) { if (!settings.src.radio) return []; return this.clean(await this.get(`stations/search?tag=${encodeURIComponent(tag)}&${this.q}`)); },
  async byCountry(cc) { if (!settings.src.radio) return []; return this.clean(await this.get(`stations/search?countrycode=${cc}&${this.q}`)); },
  click(uuid) { fetch(`https://de1.api.radio-browser.info/json/url/${uuid}`).catch(() => {}); }
};

const Lyrics = {
  cache: new Map(),
  async get(t) {
    if (this.cache.has(t.id)) return this.cache.get(t.id);
    let res = null;
    const base = `artist_name=${encodeURIComponent(t.artist)}&track_name=${encodeURIComponent(t.title)}`;
    try { res = await getJSON(`https://lrclib.net/api/get?${base}${t.duration ? '&duration=' + Math.round(t.duration) : ''}`, 8000); }
    catch {
      try { const r = await getJSON(`https://lrclib.net/api/search?${base}`, 8000); res = r?.[0] || null; } catch {}
    }
    this.cache.set(t.id, res);
    return res;
  },
  parse(lrc) {
    const out = [];
    for (const line of lrc.split('\n')) {
      const m = [...line.matchAll(/\[(\d+):(\d+(?:\.\d+)?)\]/g)];
      const text = line.replace(/\[[^\]]*\]/g, '').trim();
      for (const x of m) out.push({ t: +x[1] * 60 + +x[2], text: text || '♪' });
    }
    return out.sort((a, b) => a.t - b.t);
  }
};

/* ---------- Géneros: [nombre, Audius, etiqueta Jamendo, tema Archive, etiqueta radio, color] ---------- */
const GENRES = [
  ['Pop', 'Pop', 'pop', 'pop', 'pop', '#e8457a'],
  ['Rock', 'Rock', 'rock', 'rock', 'rock', '#c4372b'],
  ['Electrónica', 'Electronic', 'electronic', 'electronic', 'electronic', '#3b5bdb'],
  ['Hip-hop', 'Hip-Hop/Rap', 'hiphop', 'hip hop', 'hiphop', '#e67700'],
  ['Lo-fi', 'Lo-Fi', 'lofi', 'lofi', 'lofi', '#7a6fb0'],
  ['Indie', 'Alternative', 'indie', 'indie', 'indie', '#2f9e8f'],
  ['Latina', 'Latin', 'latin', 'latin', 'latin', '#d9480f'],
  ['Flamenco', '', 'flamenco', 'flamenco', 'flamenco', '#a61e4d'],
  ['Jazz', 'Jazz', 'jazz', 'jazz', 'jazz', '#1c7ed6'],
  ['Clásica', 'Classical', 'classical', 'classical', 'classical', '#7c5c3b'],
  ['Ambient', 'Ambient', 'ambient', 'ambient', 'ambient', '#228be6'],
  ['Metal', 'Metal', 'metal', 'metal', 'metal', '#495057'],
  ['Folk', 'Folk', 'folk', 'folk', 'folk', '#5c940d'],
  ['Reggae', 'Reggae', 'reggae', 'reggae', 'reggae', '#2b8a3e'],
  ['Blues', 'Blues', 'blues', 'blues', 'blues', '#364fc7'],
  ['R&B y soul', 'R&B/Soul', 'rnb', 'soul', 'soul', '#9c36b5'],
  ['Funk', 'Funk', 'funk', 'funk', 'funk', '#f08c00'],
  ['House', 'House', 'house', 'house', 'house', '#0c8599'],
  ['Techno', 'Techno', 'techno', 'techno', 'techno', '#343a40'],
  ['Bandas sonoras', 'Soundtrack', 'soundtrack', 'soundtrack', 'soundtrack', '#5f3dc4'],
  ['Músicas del mundo', 'World', 'world', 'world music', 'world', '#e03131'],
  ['Directos', '', '', 'live', 'live', '#556270']
];

/* ---------- Registro de listas (para saber qué se pulsa) ---------- */
const lists = {};
let listN = 0;
const reg = arr => { const k = 'L' + (++listN); lists[k] = arr; return k; };

/* ---------- Renderizado ---------- */
const badge = s => `<span class="badge b-${s}">${{ audius: 'AUDIUS', jamendo: 'JAMENDO', archive: 'ARCHIVE', radio: 'RADIO' }[s] || ''}</span>`;
const img = (src, cls = 'cv') => `<img class="${cls}" src="${esc(src || PH)}" loading="lazy" alt="" onerror="this.onerror=null;this.src='${PH}'">`;

function trackRows(tracks, numbered = false) {
  if (!tracks.length) return '';
  const k = reg(tracks);
  const cur = P.queue[P.i]?.id;
  return `<div class="list">${tracks.map((t, i) => `
    <button class="row${t.id === cur ? ' playing' : ''}" data-act="play" data-k="${k}" data-i="${i}" data-id="${esc(t.id)}">
      ${numbered ? `<span class="num">${i + 1}</span>` : img(t.cover)}
      <span class="tx"><strong>${esc(t.title)}</strong><small>${badge(t.source)}${esc(t.artist)}</small></span>
      <span class="dur">${t.live ? 'EN VIVO' : (t.duration ? fmt(t.duration) : '')}</span>
    </button>`).join('')}</div>`;
}

function cards(items, round = false) {
  if (!items.length) return '';
  const k = reg(items);
  return `<div class="shelf">${items.map((t, i) => `
    <button class="card${round ? ' round' : ''}" data-act="${t.kind === 'album' ? 'album' : 'play'}" data-k="${k}" data-i="${i}">
      ${img(t.cover)}
      <strong>${esc(t.title)}</strong>
      <small>${esc(t.kind === 'album' ? [t.artist, t.date].filter(Boolean).join(' · ') : t.artist)}</small>
    </button>`).join('')}</div>`;
}

const skeleton = (n = 5) => `<div class="list">${Array.from({ length: n }, () => `<div class="row"><div class="cv sk"></div><div class="tx"><div class="sk" style="height:14px;width:70%"></div><div class="sk" style="height:11px;width:40%;margin-top:6px"></div></div></div>`).join('')}</div>`;
const skShelf = () => `<div class="shelf">${Array.from({ length: 4 }, () => `<div class="card"><div class="cv sk"></div></div>`).join('')}</div>`;

// Mezcla listas alternando fuentes para que el resultado no quede dominado por una sola
function interleave(...arrs) {
  const out = [], max = Math.max(0, ...arrs.map(a => a.length));
  for (let i = 0; i < max; i++) for (const a of arrs) if (a[i]) out.push(a[i]);
  return out;
}

/* ---------- Navegación ---------- */
const view = $('#view');
let tab = 'home';
const stack = []; // vistas apiladas (género, álbum)

function setTab(t) {
  tab = t; stack.length = 0;
  document.querySelectorAll('.tabs button').forEach(b => b.classList.toggle('on', b.dataset.tab === t));
  render();
  window.scrollTo(0, 0);
}
function push(v) { stack.push(v); history.pushState({ sf: 1 }, ''); render(); window.scrollTo(0, 0); }
function render() {
  const top = stack[stack.length - 1];
  if (top) return top.type === 'genre' ? renderGenre(top.g) : renderAlbum(top.item);
  ({ home: renderHome, search: renderSearch, radio: renderRadio, settings: renderSettings })[tab]();
}
let ignorePop = false;
window.addEventListener('popstate', () => {
  if (ignorePop) { ignorePop = false; return; }
  if (!$('#full').hidden) { closeFull(false); return; }
  if (stack.length) { stack.pop(); render(); }
});
const backBtn = () => `<button class="icon-btn" data-act="back" aria-label="Atrás">${ic('back')}</button>`;

/* ---------- Inicio ---------- */
let homeCache = null;
async function renderHome() {
  const h = new Date().getHours();
  const hello = h < 6 ? 'Buenas noches' : h < 14 ? 'Buenos días' : h < 21 ? 'Buenas tardes' : 'Buenas noches';
  const noKey = settings.src.jamendo && !settings.jamendo;
  view.innerHTML = `
    <div class="top"><h1>${hello}</h1></div>
    ${noKey ? `<div class="notice"><p>Añade tu clave gratuita de Jamendo para sumar 500.000 canciones más.</p><button class="btn" data-act="tab" data-t="settings">Añadir</button></div>` : ''}
    <h2 class="sec">Tendencias <small>Audius</small></h2><div id="hTrend">${skShelf()}</div>
    ${Jamendo.ok() ? `<h2 class="sec">Lo más escuchado esta semana <small>Jamendo</small></h2><div id="hJam">${skShelf()}</div>` : ''}
    <h2 class="sec">Explorar géneros</h2>
    <div class="genres">${GENRES.map((g, i) => `<button class="genre" style="background:${g[5]}" data-act="genre" data-i="${i}">${esc(g[0])}</button>`).join('')}</div>
    ${settings.src.archive ? `<h2 class="sec">Conciertos míticos <small>Live Music Archive</small></h2><div id="hLive">${skShelf()}</div>` : ''}
    ${settings.src.radio ? `<h2 class="sec">Radios de España</h2><div id="hRadio">${skShelf()}</div>` : ''}`;

  if (!homeCache) {
    homeCache = Promise.all([
      safe(Audius.trending()),
      safe(Jamendo.popular()),
      safe(Archive.items('collection:etree')),
      safe(Radio.byCountry('ES'))
    ]);
  }
  const [trend, jam, live, radio] = await homeCache;
  if (tab !== 'home' || stack.length) return;
  const fill = (id, html, msg) => { const e = $(id); if (e) e.innerHTML = html || `<p class="empty">${msg}</p>`; };
  fill('#hTrend', cards(trend), settings.src.audius ? 'Audius no responde ahora mismo.' : 'Audius está desactivado en Ajustes.');
  fill('#hJam', cards(jam), 'Jamendo no responde. Revisa tu clave en Ajustes.');
  fill('#hLive', cards(live), 'Internet Archive no responde ahora mismo.');
  fill('#hRadio', cards(radio.slice(0, 20), true), 'No se han podido cargar las radios.');
}

/* ---------- Género ---------- */
async function renderGenre(i) {
  const g = GENRES[i];
  view.innerHTML = `
    <div class="top">${backBtn()}<h1>${esc(g[0])}</h1></div>
    <div class="actions"><button class="btn" id="gPlay">${'Reproducir'}</button><button class="btn ghost" id="gShuf">Aleatorio</button></div>
    <h2 class="sec">Canciones</h2><div id="gTracks">${skeleton(6)}</div>
    <h2 class="sec">Álbumes y conciertos <small>Internet Archive</small></h2><div id="gAlb">${skShelf()}</div>
    <h2 class="sec">Radios</h2><div id="gRad">${skShelf()}</div>`;
  const [au, ja, ia, rb] = await Promise.all([
    g[1] ? safe(Audius.trending(g[1])) : [],
    g[2] ? safe(Jamendo.genre(g[2])) : [],
    g[3] ? safe(Archive.genre(g[3])) : [],
    g[4] ? safe(Radio.byTag(g[4])) : []
  ]);
  if (stack[stack.length - 1]?.g !== i) return;
  const tracks = interleave(au, ja);
  $('#gTracks').innerHTML = trackRows(tracks) || '<p class="empty">Sin canciones para este género en las fuentes activas.</p>';
  $('#gAlb').innerHTML = cards(ia) || '<p class="empty">Nada en Internet Archive.</p>';
  $('#gRad').innerHTML = cards(rb.slice(0, 20), true) || '<p class="empty">Sin radios para este género.</p>';
  $('#gPlay').onclick = () => tracks.length && playList(tracks, 0);
  $('#gShuf').onclick = () => { if (!tracks.length) return; P.shuffle = true; playList(tracks, Math.floor(Math.random() * tracks.length)); syncControls(); };
}

/* ---------- Álbum / concierto (Internet Archive) ---------- */
async function renderAlbum(item) {
  view.innerHTML = `
    <div class="top">${backBtn()}</div>
    <div class="album-head">${img(item.cover, '')}<div>
      <h1>${esc(item.title)}</h1><p>${esc(item.artist)}${item.date ? ' · ' + esc(item.date) : ''}</p>
      <p style="margin-top:6px">${badge('archive')}<a href="${esc(item.licenseUrl)}" target="_blank" rel="noopener">${esc(item.license)}</a></p>
    </div></div>
    <div class="actions"><button class="btn" id="aPlay">Reproducir</button><a class="btn ghost" href="https://archive.org/details/${encodeURIComponent(item.id)}" target="_blank" rel="noopener">Ver en Archive</a></div>
    <div id="aList">${skeleton(8)}</div>`;
  let tracks = [];
  try { tracks = await Archive.tracks(item); } catch (e) { console.warn(e); }
  if (stack[stack.length - 1]?.item !== item) return;
  $('#aList').innerHTML = trackRows(tracks, true) || '<p class="empty">Este elemento no tiene pistas MP3 reproducibles.</p>';
  $('#aPlay').onclick = () => tracks.length && playList(tracks, 0);
}

/* ---------- Buscar ---------- */
const S = { q: '', filter: 'all', res: null, timer: 0, seq: 0 };
function renderSearch() {
  view.innerHTML = `
    <div class="top"><h1>Buscar</h1></div>
    <div class="searchbar">
      <label class="field">${ic('search')}<input id="q" type="search" enterkeyhint="search" autocomplete="off" placeholder="Artistas, canciones, conciertos, radios…" value="${esc(S.q)}"></label>
      <div class="chips" id="chips">${[['all', 'Todo'], ['tracks', 'Canciones'], ['albums', 'Álbumes y conciertos'], ['radio', 'Radios']].map(([k, l]) => `<button class="chip${S.filter === k ? ' on' : ''}" data-f="${k}">${l}</button>`).join('')}</div>
    </div>
    <div id="sRes"></div>`;
  const input = $('#q');
  input.addEventListener('input', () => { S.q = input.value; clearTimeout(S.timer); S.timer = setTimeout(doSearch, 450); });
  input.addEventListener('keydown', e => { if (e.key === 'Enter') { clearTimeout(S.timer); doSearch(); input.blur(); } });
  $('#chips').addEventListener('click', e => {
    const b = e.target.closest('.chip'); if (!b) return;
    S.filter = b.dataset.f;
    document.querySelectorAll('.chip').forEach(c => c.classList.toggle('on', c === b));
    showResults();
  });
  if (S.res) showResults();
  else $('#sRes').innerHTML = `<p class="empty">Busca en Audius, Jamendo, Internet Archive y miles de radios a la vez.</p>`;
  if (!S.q) setTimeout(() => input.focus(), 50);
}
async function doSearch() {
  const q = cleanQ(S.q);
  const out = $('#sRes'); if (!out) return;
  if (q.length < 2) { S.res = null; out.innerHTML = ''; return; }
  const seq = ++S.seq;
  out.innerHTML = skeleton(6);
  const [au, ja, ia, rb] = await Promise.all([safe(Audius.search(q)), safe(Jamendo.search(q)), safe(Archive.search(q)), safe(Radio.search(q))]);
  if (seq !== S.seq) return;
  S.res = { tracks: interleave(au, ja), albums: ia, radio: rb };
  showResults();
}
function showResults() {
  const out = $('#sRes'); if (!out || !S.res) return;
  const { tracks, albums, radio } = S.res, f = S.filter;
  let html = '';
  if ((f === 'all' || f === 'tracks') && tracks.length) html += `${f === 'all' ? '<h2 class="sec">Canciones</h2>' : ''}${trackRows(f === 'all' ? tracks.slice(0, 10) : tracks)}`;
  if ((f === 'all' || f === 'albums') && albums.length) html += `${f === 'all' ? '<h2 class="sec">Álbumes y conciertos</h2>' + cards(albums) : trackRowsAlbums(albums)}`;
  if ((f === 'all' || f === 'radio') && radio.length) html += `${f === 'all' ? '<h2 class="sec">Radios</h2>' + cards(radio.slice(0, 20), true) : trackRows(radio)}`;
  out.innerHTML = html || '<p class="empty">Sin resultados en las fuentes activas.</p>';
}
function trackRowsAlbums(items) {
  const k = reg(items);
  return `<div class="list">${items.map((t, i) => `
    <button class="row" data-act="album" data-k="${k}" data-i="${i}">${img(t.cover)}
      <span class="tx"><strong>${esc(t.title)}</strong><small>${badge('archive')}${esc([t.artist, t.date].filter(Boolean).join(' · '))}</small></span>
    </button>`).join('')}</div>`;
}

/* ---------- Radio ---------- */
const R = { mode: 'ES', q: '', res: null };
const RADIO_CHIPS = [['ES', 'España'], ['MX', 'México'], ['AR', 'Argentina'], ['US', 'EE. UU.'], ['GB', 'Reino Unido'], ['t:pop', 'Pop'], ['t:rock', 'Rock'], ['t:dance', 'Dance'], ['t:jazz', 'Jazz'], ['t:classical', 'Clásica'], ['t:news', 'Noticias']];
async function renderRadio() {
  view.innerHTML = `
    <div class="top"><h1>Radio</h1></div>
    <p class="muted" style="margin:-4px 0 6px;font-size:14px">Emisoras en directo de todo el mundo. Aquí sí suena música comercial, pero no se puede descargar.</p>
    <div class="searchbar">
      <label class="field">${ic('search')}<input id="rq" type="search" enterkeyhint="search" placeholder="Nombre de la emisora" value="${esc(R.q)}"></label>
      <div class="chips" id="rchips">${RADIO_CHIPS.map(([k, l]) => `<button class="chip${R.mode === k ? ' on' : ''}" data-m="${k}">${l}</button>`).join('')}</div>
    </div>
    <div id="rRes">${skeleton(8)}</div>`;
  const input = $('#rq');
  let tmr = 0;
  input.addEventListener('input', () => { R.q = input.value; clearTimeout(tmr); tmr = setTimeout(() => { if (cleanQ(R.q).length > 1) { R.mode = 'q'; markChips(); loadRadio(); } }, 450); });
  $('#rchips').addEventListener('click', e => {
    const b = e.target.closest('.chip'); if (!b) return;
    R.mode = b.dataset.m; R.q = ''; input.value = ''; markChips(); loadRadio();
  });
  loadRadio();
}
function markChips() { document.querySelectorAll('#rchips .chip').forEach(c => c.classList.toggle('on', c.dataset.m === R.mode)); }
async function loadRadio() {
  const out = $('#rRes'); if (!out) return;
  if (!settings.src.radio) { out.innerHTML = '<p class="empty">La radio está desactivada en Ajustes.</p>'; return; }
  out.innerHTML = skeleton(8);
  const mode = R.mode;
  let res = [];
  try {
    res = mode === 'q' ? await Radio.search(cleanQ(R.q))
      : mode.startsWith('t:') ? await Radio.byTag(mode.slice(2))
      : await Radio.byCountry(mode);
  } catch (e) { console.warn(e); }
  if (R.mode !== mode || tab !== 'radio') return;
  out.innerHTML = trackRows(res) || '<p class="empty">No se han encontrado emisoras.</p>';
}

/* ---------- Ajustes ---------- */
function renderSettings() {
  const tg = (k, t, d) => `<label class="toggle"><span>${t}<small>${d}</small></span><input type="checkbox" data-src="${k}"${settings.src[k] ? ' checked' : ''}></label>`;
  view.innerHTML = `
    <div class="top"><h1>Ajustes</h1></div>
    <div class="set">
      <h3>Clave de Jamendo</h3>
      <p>Gratis para uso no comercial. Regístrate en <a href="https://devportal.jamendo.com" target="_blank" rel="noopener">devportal.jamendo.com</a>, crea una aplicación y pega aquí su «Client ID».</p>
      <label class="field"><input id="jkey" placeholder="Client ID" autocomplete="off" spellcheck="false" value="${esc(settings.jamendo)}"></label>
      <button class="btn" id="jsave">Guardar y probar</button> <span id="jmsg" class="muted" style="font-size:14px;margin-left:8px"></span>
    </div>
    <div class="set">
      <h3>Fuentes</h3>
      ${tg('audius', 'Audius', 'Más de un millón de temas de artistas independientes')}
      ${tg('jamendo', 'Jamendo', 'Música Creative Commons (necesita clave)')}
      ${tg('archive', 'Internet Archive', 'Conciertos autorizados y grabaciones con licencia abierta')}
      ${tg('radio', 'Radio online', 'Emisoras en directo de todo el mundo')}
    </div>
    <div class="set">
      <h3>Reproducción</h3>
      <label class="toggle"><span>Letras sincronizadas<small>Desde LRCLIB, cuando estén disponibles</small></span><input type="checkbox" id="lyrOpt"${settings.lyrics ? ' checked' : ''}></label>
    </div>
    <div class="set">
      <h3>Sobre Spotifree</h3>
      <p>Uso privado y sin ánimo de lucro. Toda la música procede de fuentes que permiten escucharla gratis: cada canción muestra su artista, su fuente y su licencia. Para apoyar a un artista, ábrelo en su plataforma original.</p>
      <p>Próximamente: descargas a una carpeta del móvil, favoritos y playlists.</p>
      <p class="muted">Versión 1.0</p>
    </div>`;
  view.querySelectorAll('[data-src]').forEach(c => c.addEventListener('change', () => { settings.src[c.dataset.src] = c.checked; saveSettings(); homeCache = null; S.res = null; }));
  $('#lyrOpt').addEventListener('change', e => { settings.lyrics = e.target.checked; saveSettings(); if (P.queue[P.i]) updateNow(); });
  $('#jsave').addEventListener('click', async () => {
    settings.jamendo = $('#jkey').value.trim(); saveSettings(); homeCache = null; S.res = null;
    const msg = $('#jmsg');
    if (!settings.jamendo) { msg.textContent = 'Clave borrada.'; return; }
    msg.textContent = 'Probando…';
    try { const r = await Jamendo.popular(); msg.textContent = r.length ? '✓ Funciona' : 'Sin resultados'; }
    catch { msg.textContent = 'La clave no funciona'; }
  });
}

/* ---------- Clics globales ---------- */
document.addEventListener('click', e => {
  const el = e.target.closest('[data-act]');
  if (el) {
    const a = el.dataset.act;
    if (a === 'play') playList(lists[el.dataset.k], +el.dataset.i);
    else if (a === 'album') push({ type: 'album', item: lists[el.dataset.k][+el.dataset.i] });
    else if (a === 'genre') push({ type: 'genre', g: +el.dataset.i });
    else if (a === 'back') history.back();
    else if (a === 'tab') setTab(el.dataset.t);
    return;
  }
  const t = e.target.closest('.tabs button');
  if (t) setTab(t.dataset.tab);
});

/* ---------- Reproductor ---------- */
const audio = new Audio();
audio.preload = 'auto';
const P = { queue: [], i: -1, shuffle: false, repeat: 'off', history: [] };

function playList(list, i) {
  if (!list || !list[i]) return;
  P.queue = list.slice(); P.i = i; P.history = [];
  load();
}
function load() {
  const t = P.queue[P.i]; if (!t) return;
  audio.src = t.src;
  audio.play().catch(err => { if (err.name !== 'AbortError') toast('No se pudo reproducir esta pista'); });
  if (t.source === 'radio') Radio.click(t.uuid);
  updateNow(); media(t);
  lyr.data = null; lyr.idx = -1;
  if (!$('#lyricsBox').hidden) loadLyrics();
}
function next(auto = false) {
  if (!P.queue.length) return;
  if (P.shuffle && P.queue.length > 1) {
    P.history.push(P.i);
    let n; do { n = Math.floor(Math.random() * P.queue.length); } while (n === P.i);
    P.i = n;
  } else if (P.i < P.queue.length - 1) P.i++;
  else if (P.repeat === 'all' || !auto) P.i = 0;
  else { audio.pause(); return; }
  load();
}
function prev() {
  if (audio.currentTime > 3 && !P.queue[P.i]?.live) { audio.currentTime = 0; return; }
  if (P.shuffle && P.history.length) P.i = P.history.pop();
  else P.i = P.i > 0 ? P.i - 1 : P.queue.length - 1;
  load();
}
const toggle = () => { if (!P.queue.length) return; audio.paused ? audio.play().catch(() => {}) : audio.pause(); };

let errCount = 0;
audio.addEventListener('ended', () => { if (P.repeat === 'one') { audio.currentTime = 0; audio.play(); } else next(true); });
audio.addEventListener('playing', () => { errCount = 0; });
audio.addEventListener('error', () => {
  if (!audio.src) return;
  const t = P.queue[P.i];
  if (t?.live || ++errCount > 3) { toast('No se puede reproducir'); errCount = 0; return; }
  toast('Pista no disponible, pasando a la siguiente');
  setTimeout(() => next(true), 700);
});
['play', 'pause'].forEach(ev => audio.addEventListener(ev, syncPlay));
audio.addEventListener('timeupdate', onTime);
audio.addEventListener('loadedmetadata', onTime);

function syncPlay() {
  const i = ic(audio.paused ? 'play' : 'pause');
  $('#miniPlay').innerHTML = i; $('#playBtn').innerHTML = i;
  if ('mediaSession' in navigator) navigator.mediaSession.playbackState = audio.paused ? 'paused' : 'playing';
}
let seeking = false;
function onTime() {
  const t = P.queue[P.i];
  const d = isFinite(audio.duration) ? audio.duration : (t?.duration || 0);
  const pct = d ? audio.currentTime / d : 0;
  $('#miniBar').style.width = (t?.live ? 100 : pct * 100) + '%';
  if (!seeking) $('#seek').value = Math.round(pct * 1000);
  $('#tCur').textContent = fmt(audio.currentTime);
  $('#tDur').textContent = fmt(d);
  syncLyrics();
  if ('mediaSession' in navigator && d && !t?.live && navigator.mediaSession.setPositionState) {
    try { navigator.mediaSession.setPositionState({ duration: d, position: Math.min(audio.currentTime, d), playbackRate: 1 }); } catch {}
  }
}
const seek = $('#seek');
seek.addEventListener('input', () => { seeking = true; const d = audio.duration || 0; $('#tCur').textContent = fmt(seek.value / 1000 * d); });
seek.addEventListener('change', () => { const d = audio.duration; if (isFinite(d)) audio.currentTime = seek.value / 1000 * d; seeking = false; });

function updateNow() {
  const t = P.queue[P.i]; if (!t) return;
  $('#mini').hidden = false; document.body.classList.add('has-mini');
  $('#miniCover').src = t.cover || PH; $('#miniCover').onerror = function () { this.onerror = null; this.src = PH; };
  $('#miniTitle').textContent = t.title; $('#miniArtist').textContent = t.artist;
  $('#fullCover').src = t.cover || PH; $('#fullCover').onerror = function () { this.onerror = null; this.src = PH; };
  $('#fullTitle').textContent = t.title; $('#fullArtist').textContent = t.artist;
  $('#fullFrom').textContent = t.album ? t.album : (t.live ? 'Radio en directo' : 'Reproduciendo');
  const src = $('#fullSource'); src.className = 'badge b-' + t.source; src.textContent = { audius: 'AUDIUS', jamendo: 'JAMENDO', archive: 'ARCHIVE', radio: 'RADIO' }[t.source];
  const lic = $('#fullLicense'); lic.textContent = t.license || 'Ver original'; lic.href = t.licenseUrl || t.link;
  $('#seekWrap').classList.toggle('live', !!t.live);
  $('#lyricsBtn').style.visibility = (t.live || !settings.lyrics) ? 'hidden' : 'visible';
  if (t.live && !$('#lyricsBox').hidden) showLyricsPanel(false);
  document.querySelectorAll('.row.playing').forEach(r => r.classList.remove('playing'));
  document.querySelectorAll(`.row[data-id="${CSS.escape(t.id)}"]`).forEach(r => r.classList.add('playing'));
  document.title = `${t.title} · Spotifree`;
}

function media(t) {
  if (!('mediaSession' in navigator)) return;
  navigator.mediaSession.metadata = new MediaMetadata({
    title: t.title, artist: t.artist, album: t.album || (t.live ? 'Radio en directo' : 'Spotifree'),
    artwork: t.cover ? [{ src: t.cover, sizes: '512x512' }] : [{ src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png' }]
  });
  const ms = navigator.mediaSession;
  const set = (a, f) => { try { ms.setActionHandler(a, f); } catch {} };
  set('play', () => audio.play()); set('pause', () => audio.pause());
  set('previoustrack', prev); set('nexttrack', () => next());
  set('seekto', t.live ? null : d => { audio.currentTime = d.seekTime; });
}

/* Controles */
$('#miniPlay').addEventListener('click', toggle);
$('#playBtn').addEventListener('click', toggle);
$('#miniNext').innerHTML = ic('next'); $('#miniNext').addEventListener('click', () => next());
$('#nextBtn').innerHTML = ic('next'); $('#nextBtn').addEventListener('click', () => next());
$('#prevBtn').innerHTML = ic('prev'); $('#prevBtn').addEventListener('click', prev);
$('#shuffleBtn').innerHTML = ic('shuffle');
$('#repeatBtn').innerHTML = ic('repeat');
$('#fullClose').innerHTML = ic('down');
$('#lyricsBtn').innerHTML = ic('lyrics');
$('#shuffleBtn').addEventListener('click', () => { P.shuffle = !P.shuffle; P.history = []; syncControls(); toast(P.shuffle ? 'Aleatorio activado' : 'Aleatorio desactivado'); });
$('#repeatBtn').addEventListener('click', () => {
  P.repeat = { off: 'all', all: 'one', one: 'off' }[P.repeat]; syncControls();
  toast({ off: 'Repetir desactivado', all: 'Repetir lista', one: 'Repetir canción' }[P.repeat]);
});
function syncControls() {
  $('#shuffleBtn').classList.toggle('on', P.shuffle);
  $('#repeatBtn').classList.toggle('on', P.repeat !== 'off');
  $('#repeatBtn').classList.toggle('repeat-one', P.repeat === 'one');
}
syncPlay();

/* Pantalla completa */
function openFull() { $('#full').hidden = false; history.pushState({ sf: 'full' }, ''); }
function closeFull(goBack = true) {
  if ($('#full').hidden) return;
  $('#full').hidden = true;
  if (goBack) { ignorePop = true; history.back(); }
}
$('#miniOpen').addEventListener('click', openFull);
$('#fullClose').addEventListener('click', () => closeFull());
// Deslizar hacia abajo para cerrar
let y0 = null;
$('#full').addEventListener('touchstart', e => { if (!e.target.closest('.lyrics,.seek')) y0 = e.touches[0].clientY; }, { passive: true });
$('#full').addEventListener('touchend', e => { if (y0 != null && e.changedTouches[0].clientY - y0 > 110) closeFull(); y0 = null; }, { passive: true });

/* Letras */
const lyr = { data: null, idx: -1 };
function showLyricsPanel(on) {
  $('#lyricsBox').hidden = !on;
  document.querySelector('.art-wrap').style.visibility = on ? 'hidden' : 'visible';
  $('#lyricsBtn').classList.toggle('on', on);
}
$('#lyricsBtn').addEventListener('click', () => {
  const on = $('#lyricsBox').hidden;
  showLyricsPanel(on);
  if (on) loadLyrics();
});
async function loadLyrics() {
  const t = P.queue[P.i]; const box = $('#lyricsBox');
  if (!t) return;
  box.className = 'lyrics plain'; box.innerHTML = '<p class="muted">Buscando la letra…</p>';
  const r = await Lyrics.get(t);
  if (P.queue[P.i] !== t) return;
  if (r?.syncedLyrics) {
    lyr.data = Lyrics.parse(r.syncedLyrics); lyr.idx = -1;
    box.className = 'lyrics';
    box.innerHTML = lyr.data.map((l, i) => `<p data-i="${i}">${esc(l.text)}</p>`).join('');
    syncLyrics();
  } else if (r?.plainLyrics) {
    lyr.data = null;
    box.innerHTML = r.plainLyrics.split('\n').map(l => `<p>${esc(l) || '&nbsp;'}</p>`).join('');
  } else if (r?.instrumental) {
    lyr.data = null; box.innerHTML = '<p class="muted">Tema instrumental ♪</p>';
  } else {
    lyr.data = null; box.innerHTML = '<p class="muted">No hay letra disponible para esta canción.</p>';
  }
}
function syncLyrics() {
  if (!lyr.data || $('#lyricsBox').hidden) return;
  const t = audio.currentTime + 0.25;
  let i = lyr.data.length - 1;
  while (i >= 0 && lyr.data[i].t > t) i--;
  if (i === lyr.idx) return;
  const box = $('#lyricsBox');
  box.querySelector('p.on')?.classList.remove('on');
  lyr.idx = i;
  const el = box.querySelector(`p[data-i="${i}"]`);
  if (el) { el.classList.add('on'); box.scrollTo({ top: el.offsetTop - box.clientHeight * 0.4, behavior: 'smooth' }); }
}
$('#lyricsBox').addEventListener('click', e => {
  const p = e.target.closest('p[data-i]');
  if (p && lyr.data) audio.currentTime = lyr.data[+p.dataset.i].t;
});

/* Toast */
let toastT = 0;
function toast(msg) {
  const t = $('#toast'); t.textContent = msg; t.classList.add('on');
  clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('on'), 2200);
}

/* Teclado (escritorio) */
document.addEventListener('keydown', e => {
  if (e.target.matches('input')) return;
  if (e.code === 'Space') { e.preventDefault(); toggle(); }
  else if (e.key === 'ArrowRight' && e.shiftKey) next();
  else if (e.key === 'ArrowLeft' && e.shiftKey) prev();
});

/* Arranque */
render();
if ('serviceWorker' in navigator && location.protocol === 'https:') {
  navigator.serviceWorker.register('sw.js').catch(e => console.warn('SW', e));
}
}
