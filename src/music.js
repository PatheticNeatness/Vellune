'use strict';

const $ = id => document.getElementById(id);
const host = window.chrome && window.chrome.webview ? window.chrome.webview : { postMessage() {}, addEventListener() {} };
const send = s => host.postMessage(s);
const a = $('audio');

const icons = {
  home: 'M3 10.5L12 3l9 7.5V20a1.5 1.5 0 0 1-1.5 1.5H15v-6.5h-6v6.5H4.5A1.5 1.5 0 0 1 3 20Z',
  wave: 'M2 10v4M7 6v12M12 2v20M17 7v10M22 9v6',
  plus: 'M12 5v14M5 12h14',
  songs: 'M9 18V5l12-3v13M9 18a3.5 3 0 1 1-7 0 3.5 3 0 1 1 7 0M21 15a3.5 3 0 1 1-7 0 3.5 3 0 1 1 7 0M9 9l12-3',
  album: 'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M15 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0',
  artist: 'M16 7a4 4 0 1 1-8 0 4 4 0 1 1 8 0M4 21v-2a8 6 0 0 1 16 0v2',
  library: 'M4 19V5a2 2 0 0 1 2-2h2v18H6a2 2 0 0 1-2-2ZM10 3h4v18h-4ZM16 4l4 1v16l-4-1Z',
  heart: 'M12 21L3 12C-2 5 7-1 12 6 17-1 26 5 21 12Z',
  recent: 'M3 4v6h6M3 10a9 9 0 1 1 1 7M12 7v6l4 2',
  list: 'M3 5h17M3 11h10M3 17h7M18 10v8a3 2.5 0 1 1-3-2.5h3l0-6 4 1',
  search: 'M18 10a8 8 0 1 1-16 0 8 8 0 1 1 16 0M16 16l6 6',
  folder: 'M2 19V5q0-2 2-2h6l3 4h7q2 0 2 2v10q0 2-2 2H4q-2 0-2-2ZM2 10h20',
  eq: 'M4 3v6m0 4v8M12 3v11m0 4v3M20 3v3m0 4v11M1 9h6v4H1zM9 14h6v4H9zM17 6h6v4h-6z',
  play: 'M6 3l14 9-14 9Z',
  pause: 'M6 4h4v16H6zM14 4h4v16h-4z',
  next: 'M4 5l12 7-12 7zM19 5v14',
  prev: 'M20 5L8 12l12 7zM5 5v14',
  shuffle: 'M3 6h3c5 0 7 12 12 12h3m-3-3 3 3-3 3M3 18h3q2 0 4-3m4-6q2-3 4-3h3m-3-3 3 3-3 3',
  repeat: 'M3 12V9q0-4 4-4h13l-3-3m3 3-3 3M21 12v3q0 4-4 4H4l3 3m-3-3 3-3',
  volume: 'M3 9h4l5-5v16l-5-5H3zM16 9q3 3 0 6M19 6q6 6 0 12',
  mute: 'M3 9h4l5-5v16l-5-5H3zM16 10l5 5m0-5-5 5',
  lyrics: 'M3 4h18v13H9l-6 4ZM7 9h10M7 13h7',
  more: 'M4 12h.2M12 12h.2M20 12h.2',
  close: 'M5 5l14 14M5 19 19 5',
  apple: 'M4 3h16q2 0 2 2v14q0 2-2 2H4q-2 0-2-2V5q0-2 2-2ZM10 15V8l7-1v7m-7 1a2 2 0 1 1-2-2h2m7 1a2 2 0 1 1-2-2h2',
  download: 'M12 3v12M7 10l5 5 5-5M4 21h16',
  dlDone: 'M12 22a10 10 0 1 1 0-20 10 10 0 0 1 0 20ZM8.5 12.2l2.4 2.4 4.8-5.1',
  clock: 'M12 22a10 10 0 1 1 0-20 10 10 0 0 1 0 20ZM12 7v5l3 2',
  alert: 'M12 22a10 10 0 1 1 0-20 10 10 0 0 1 0 20ZM12 8v5M12 16.5h.01',
  settings: 'M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6ZM19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1Z',
  back: 'M15 18l-6-6 6-6',
  fwd: 'M9 18l6-6-6-6',
  down: 'M6 9l6 6 6-6',
  up: 'M18 15l-6-6-6 6',
  expand: 'M15 3h6v6M9 21H3v-6M21 3l-7 7M3 21l7-7',
  compress: 'M4 14h6v6M20 10h-6V4M14 10l7-7M10 14l-7 7',
  sync: 'M21 12a9 9 0 0 1-15.4 6.4L3 16M3 12a9 9 0 0 1 15.4-6.4L21 8M21 3v5h-5M3 21v-5h5',
  grid: 'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z',
  rows: 'M4 6h16M4 12h16M4 18h16',
  palette: 'M12 22a10 10 0 1 1 10-10c0 2.5-1.8 4-4 4h-1.8a2 2 0 0 0-1.8 2.9c.5 1 .1 3.1-2.4 3.1ZM7.5 11.5h.01M10.5 7.5h.01M15 8h.01M17 12h.01',
  shield: 'M12 2l8 4v6c0 5-3.4 8.7-8 10-4.6-1.3-8-5-8-10V6l8-4Z',
  info: 'M12 22a10 10 0 1 1 0-20 10 10 0 0 1 0 20ZM12 16v-4M12 8h.01',
  trash: 'M3 6h18M8 6V4h8v2M6 6l1 14a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2l1-14',
  check: 'M5 13l4 4L19 7',
  sidebar: 'M3 5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2ZM9 3v18',
  sparkles: 'M12 3l1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9ZM19 3v4M17 5h4M5 17v4M3 19h4'
};

const icon = (n, fill = false) =>
  '<svg viewBox="0 0 24 24"><path d="' + (icons[n] || icons.songs) + '" style="' +
  (fill || ['play', 'pause', 'prev', 'next'].includes(n) ? 'fill:currentColor;' : '') +
  (n === 'more' ? 'stroke-width:4' : '') + '"/></svg>';

const esc = v => String(v == null ? '' : v).replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
const btn = (i, t, fn, cls = '', label = '') =>
  '<button class="' + cls + '" title="' + esc(t) + '" aria-label="' + esc(t) + '" onclick="' + fn + '">' +
  icon(i, /(?:^|\s)(?:on|loved)(?:\s|$)/.test(cls) && i === 'heart') + label + '</button>';
const time = s => {
  const n = Math.max(0, Math.floor(Number(s) || 0));
  return Math.floor(n / 60) + ':' + String(n % 60).padStart(2, '0');
};
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, Number.isFinite(+v) ? +v : 0));
function formatBytes(b) {
  const n = Number(b) || 0;
  if (n < 1024) return n + ' B';
  if (n < 1048576) return (n / 1024).toFixed(1) + ' KB';
  if (n < 1073741824) return (n / 1048576).toFixed(1) + ' MB';
  return (n / 1073741824).toFixed(2) + ' GB';
}
function formatRelative(ts) {
  if (!ts) return 'Never';
  const diff = Math.max(0, Date.now() - ts);
  if (diff < 60000) return 'Just now';
  if (diff < 3600000) return Math.floor(diff / 60000) + 'm ago';
  if (diff < 86400000) return Math.floor(diff / 3600000) + 'h ago';
  return new Date(ts).toLocaleDateString();
}
function formatSyncDate(ts) {
  if (!ts) return 'Never synced';
  const d = new Date(ts);
  const now = new Date();
  const hm = d.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' });
  const sameDay = d.getFullYear() === now.getFullYear() && d.getMonth() === now.getMonth() && d.getDate() === now.getDate();
  if (sameDay) return 'Today, ' + hm;
  const sameYear = d.getFullYear() === now.getFullYear();
  const dayStr = d.toLocaleDateString(undefined, sameYear ? { month: 'short', day: 'numeric' } : { year: 'numeric', month: 'short', day: 'numeric' });
  return dayStr + ', ' + hm;
}
function formatSyncFull(ts) {
  if (!ts) return 'Not synchronized yet';
  return 'Last synced: ' + new Date(ts).toLocaleString();
}
function formatTotalDuration(rows) {
  const sec = rows.reduce((acc, t) => acc + (Number(t.seconds) || 0), 0);
  const mins = Math.round(sec / 60);
  if (mins < 60) return mins + ' min';
  const h = Math.floor(mins / 60), m = mins % 60;
  return h + ' hr ' + (m ? m + ' min' : '');
}

const STOREFRONTS = [
  ['us', 'United States'], ['gb', 'United Kingdom'], ['ca', 'Canada'], ['au', 'Australia'],
  ['de', 'Germany'], ['fr', 'France'], ['jp', 'Japan'], ['kr', 'South Korea'],
  ['nl', 'Netherlands'], ['se', 'Sweden'], ['no', 'Norway'], ['es', 'Spain'],
  ['it', 'Italy'], ['br', 'Brazil'], ['mx', 'Mexico'], ['in', 'India'],
  ['pl', 'Poland'], ['tr', 'Turkey'], ['ru', 'Russia'], ['ua', 'Ukraine'],
  ['kz', 'Kazakhstan'], ['sg', 'Singapore'], ['hk', 'Hong Kong'], ['tw', 'Taiwan'],
  ['nz', 'New Zealand'], ['ch', 'Switzerland'], ['at', 'Austria'], ['be', 'Belgium'],
  ['ie', 'Ireland'], ['fi', 'Finland'], ['dk', 'Denmark'], ['cz', 'Czechia']
];
function storefrontName(code) {
  const c = String(code || '').toLowerCase();
  const hit = STOREFRONTS.find(([k]) => k === c);
  return hit ? hit[1] : (c ? c.toUpperCase() : 'United States');
}

const CACHE_TTL_MS = 30 * 60 * 1000; // 30 min staleness check (instant paint from cache always!)
const QUALITIES = [
  ['hires', 'Hi-Res Lossless', 'ALAC up to 24-bit / 192 kHz'],
  ['lossless', 'Lossless', 'ALAC up to 24-bit / 48 kHz'],
  ['high', 'High quality', 'AAC 256 kbps'],
  ['efficient', 'High efficiency', 'HE-AAC 64 kbps']
];
const DOWNLOAD_QUALITIES = [
  ['hires', 'Hi-Res Lossless', 'ALAC up to 24-bit / 192 kHz · Largest files'],
  ['lossless', 'Lossless', 'ALAC up to 24-bit / 48 kHz · CD / Studio lossless']
];
const qualityNames = {
  hires: 'Hi-Res Lossless', lossless: 'Lossless', high: 'High quality',
  efficient: 'High efficiency', aac: 'AAC', alac: 'ALAC'
};

// ---- Shared Application State ----
let S = {
  fav: [], lists: [], history: [], queue: [], idx: -1, vol: 75, eq: [0, 0, 0, 0, 0],
  repeat: 0, shuffle: false, sort: 'Title', quality: 'lossless', downloadQuality: 'lossless',
  showDownloadQualityBadge: true, device: '', bitPerfect: false, sound: null,
  preferredStorefront: '',
  catalogAliases: {},
  ui: {
    accent: 'coral',
    artworkBackdrop: true,
    animateBackdrop: true,
    lyricsBlur: true,
    progressStyle: 'wavy',
    miniBackdrop: true,
    miniIntensity: 78,
    autoHideMiniPlayer: true,
    artistAlbumsGrid: true,
    sidebarCollapsed: false
  }
};
let db = new Map();
let downloadedBySong = new Map();
let appInfo = { version: '0.8.4', downloadDir: '', defaultDownloadDir: '', dataDir: '', fullscreen: false };
let accountInfo = { signedIn: false, verified: false, storefront: '', subscriptionActive: null, savedAt: 0, checking: false, error: '' };
let cacheStatsData = null;

let connected = false, configured = false, syncingLibrary = false, resumingSession = false;
let amLists = [], amSongs = [], amAlbums = [], amArtists = [];
let amFavCatalogIds = new Set(), amFavLibraryIds = new Set(), favCheckedKeys = new Set(), favPending = new Map();
let amLibrarySyncedAt = 0;
let amPlaylistCache = new Map(); // id -> { syncedAt, ids, tracks, name, description, curator, artwork }
let amAlbumCache = new Map();    // id -> { syncedAt, album, tracks, catalogTracks, fullLoaded }
let amArtistCache = new Map();   // id -> { syncedAt, artist, topSongs, albums, bio, origin, bornOrFormed, genres }
let homeCache = new Map();       // storefront -> { syncedAt, storefront, shelves, topSongs, topAlbums, topPlaylists, recentlyPlayed }
let chartsCache = new Map();     // storefront:type -> { syncedAt, type, songs, albums, playlists }
let activeSyncTasks = new Map(); // key -> { label, progress, startedAt }
let lyricsCache = new Map();     // key -> { lines, isSynced, source }
let searchState = { query: '', songs: [], albums: [], artists: [], playlists: [], loading: false };
let activeDetail = null;         // current albumDetail / artistDetail / amPlaylist state
let settingsTab = 'account';
let libraryTab = 'songs';
let libraryFilter = 'all';       // all | downloaded | local | apple
let progress = '', storefront = '', session = 0;
let remote = {
  paused: true, loading: false, loaded: false, currentTime: 0, duration: 0, quality: null,
  _ts: 0, seekLockUntil: 0, seekTarget: 0, cmdLockUntil: 0, expectedPaused: null
};
let pendingAutoPlay = false, pendingAutoPlayPos = 0;
let serial = 0, requestId = 0, pending = new Map(), cachePending = new Map(), lyricsPending = new Map();
let native = { available: false, loading: true, signedIn: false, name: '', region: '' };
let nativeDevices = null, downloads = {}, downloadRefresh = 0;

function ensureUiSettings() {
  if (!S.ui || typeof S.ui !== 'object') S.ui = {};
  const defaults = {
    accent: 'coral', artworkBackdrop: true, animateBackdrop: true,
    lyricsBlur: true, progressStyle: 'wavy', miniBackdrop: true,
    miniIntensity: 78, autoHideMiniPlayer: true, artistAlbumsGrid: true,
    sidebarCollapsed: false
  };
  S.ui = Object.assign(defaults, S.ui);
  if (S.showDownloadQualityBadge === undefined) S.showDownloadQualityBadge = true;
  if (!S.downloadQuality || !['lossless', 'hires'].includes(S.downloadQuality)) S.downloadQuality = 'lossless';
  document.documentElement.dataset.accent = S.ui.accent || 'coral';
  document.body.classList.toggle('sidebar-collapsed', !!S.ui.sidebarCollapsed);
  return S.ui;
}

// ---- Takt RefreshMerge & SyncCoordinator ----
function artworkIdentity(url) {
  const raw = String(url || '').trim();
  if (!raw) return '';
  const noQuery = raw.replace(/^http:\/\//i, 'https://').split('?')[0].split('#')[0];
  const idx = noQuery.toLowerCase().indexOf('/image/thumb/');
  if (idx >= 0) {
    return noQuery.slice(idx + 13).replace(/\/(?:\{w\}x\{h\}|\d+x\d+)[^/]*$/, '');
  }
  return noQuery;
}
function sameArtworkUrl(u1, u2) {
  if (u1 === u2) return true;
  if (!u1 || !u2) return false;
  return artworkIdentity(u1) === artworkIdentity(u2);
}
function keepSimilarArtwork(oldUrl, freshUrl) {
  return (oldUrl && freshUrl && sameArtworkUrl(oldUrl, freshUrl)) ? oldUrl : (freshUrl || oldUrl || '');
}
function reconcilePlaylistsList(oldLists, freshLists) {
  const byId = new Map((oldLists || []).filter(Boolean).map(l => [l.id, l]));
  return (freshLists || []).filter(Boolean).map(fresh => {
    const prev = byId.get(fresh.id);
    if (!prev) return fresh;
    const out = Object.assign({}, fresh);
    if (prev._count != null && out._count == null) out._count = prev._count;
    if (prev._songIds && !out._songIds) out._songIds = prev._songIds;
    const freshArt = fresh.attributes?.artwork?.url || '';
    const prevArt = prev.attributes?.artwork?.url || prev._art || '';
    if (!freshArt && prevArt) out._art = prevArt;
    else if (freshArt && prevArt && sameArtworkUrl(prevArt, freshArt)) out._art = prevArt;
    if (prev._lastMod && !out._lastMod) out._lastMod = prev._lastMod;
    return out;
  });
}
function updateSyncProgressBar() {
  const bar = $('syncProgressLine'), fill = $('syncProgressFill');
  if (!bar || !fill) return;
  if (!activeSyncTasks.size && !resumingSession) {
    bar.hidden = true;
    bar.classList.remove('indeterminate');
    fill.style.width = '0%';
    return;
  }
  bar.hidden = false;
  if (!activeSyncTasks.size && resumingSession) {
    bar.classList.add('indeterminate');
    fill.style.width = '38%';
    return;
  }
  bar.classList.remove('indeterminate');
  let maxP = 0.08;
  for (const t of activeSyncTasks.values()) maxP = Math.max(maxP, t.progress || 0.08);
  fill.style.width = Math.round(clamp(maxP, 0.06, 1) * 100) + '%';
}
function startSyncTask(key, label, fn) {
  if (activeSyncTasks.has(key)) return Promise.resolve();
  activeSyncTasks.set(key, { label, progress: 0.06, startedAt: Date.now() });
  updateSyncProgressBar();
  const setProgress = p => {
    const cur = activeSyncTasks.get(key);
    if (!cur) return;
    cur.progress = Math.max(cur.progress, clamp(p, 0, 1));
    updateSyncProgressBar();
    document.querySelectorAll('[data-sync-key="' + CSS.escape(key) + '"] .sync-meta').forEach(el => {
      el.textContent = Math.round(cur.progress * 100) + '%';
    });
  };
  return Promise.resolve().then(() => fn(setProgress)).finally(() => {
    activeSyncTasks.delete(key);
    updateSyncProgressBar();
  });
}
function syncButtonHtml(taskKey, syncedAt, onClickExpr, label = 'Sync') {
  const task = activeSyncTasks.get(taskKey);
  const syncing = !!task;
  const pct = syncing ? Math.round((task.progress || 0.08) * 100) + '%' : '';
  const meta = syncing ? pct : formatSyncDate(syncedAt);
  const tip = syncing ? (task.label + ' (' + pct + ')') : (formatSyncFull(syncedAt) + ' · Click to synchronize');
  return '<button class="sync-btn' + (syncing ? ' syncing' : '') + '" data-sync-key="' + esc(taskKey) + '" title="' + esc(tip) + '" ' +
    (syncing ? 'disabled ' : '') + 'onclick="' + onClickExpr + '">' +
    icon('sync') + '<span>' + esc(syncing ? 'Syncing…' : label) + '</span>' +
    '<span class="sync-meta">' + esc(meta) + '</span></button>';
}
async function runWithConcurrency(items, limitCount, worker) {
  const queue = items.slice();
  const runners = Array.from({ length: Math.min(limitCount, queue.length) }, async () => {
    while (queue.length) {
      const item = queue.shift();
      await worker(item);
    }
  });
  await Promise.all(runners);
}

// ---- Artwork Proxy (Same-Origin + On-Disk Cache for Instant Load & Canvas Color Extraction) ----
function isAllowedAppleArtUrl(url) {
  return /^https:\/\/(?:[\w.-]+\.)?(?:mzstatic|apple|cdn-apple|icloud|icloud-content)\.com\//i.test(String(url || ''));
}
function sizeAppleArtUrl(raw, size = 300) {
  if (!raw) return '';
  let url = String(raw).trim();
  if (!url) return '';
  if (url.startsWith('/art/') || url.startsWith('/img?')) return url;
  if (url.startsWith('//')) url = 'https:' + url;
  else if (/^http:\/\//i.test(url)) url = 'https://' + url.slice(7);
  url = url
    .replace(/\{w\}/gi, String(size))
    .replace(/\{h\}/gi, String(size))
    .replace(/\{c\}/gi, 'bb')
    .replace(/\{f\}/gi, 'jpg');
  const thumbIdx = url.toLowerCase().indexOf('/image/thumb/');
  if (thumbIdx >= 0) {
    const qIdx = url.search(/[?#]/);
    const pathPart = qIdx >= 0 ? url.slice(0, qIdx) : url;
    const suffixPart = qIdx >= 0 ? url.slice(qIdx) : '';
    url = pathPart.replace(/\/\d+x\d+([^/?#]*)$/, '/' + size + 'x' + size + '$1') + suffixPart;
  }
  return url;
}
function directAppleArtUrl(raw, size = 300) {
  if (!raw) return '';
  const sized = sizeAppleArtUrl(raw, size);
  return isAllowedAppleArtUrl(sized) ? sized : '';
}
function imgUrl(raw, size = 300) {
  if (!raw) return '';
  if (raw.startsWith('/art/') || raw.startsWith('/img?')) return raw;
  const sized = sizeAppleArtUrl(raw, size);
  if (isAllowedAppleArtUrl(sized)) {
    return '/img?u=' + encodeURIComponent(sized);
  }
  return '';
}
function imgFallback(el) {
  if (!el) return;
  const fb = el.dataset && el.dataset.fb;
  if (fb && el.dataset.triedFb !== '1') {
    el.dataset.triedFb = '1';
    el.src = fb;
    return;
  }
  el.onerror = null;
  const fallbackIcon = (el.dataset && el.dataset.ic) || 'songs';
  const wrap = document.createElement('div');
  wrap.className = el.className || 'art';
  wrap.innerHTML = icon(fallbackIcon);
  el.replaceWith(wrap);
}
function trackArtDirectSrc(t, size = 300) {
  if (!t) return '';
  if (t.image) return directAppleArtUrl(t.image, size);
  const dl = t.song ? downloadedBySong.get(String(t.song)) : null;
  if (dl && dl.image) return directAppleArtUrl(dl.image, size);
  return '';
}
function trackArtSrc(t, size = 300) {
  if (!t) return '';
  if (t.image) return imgUrl(t.image, size);
  if (t.cover) return '/art/' + encodeURIComponent(t.id) + '?v=' + (t.stamp || 0);
  const dl = t.song ? downloadedBySong.get(String(t.song)) : null;
  if (dl && dl.image) return imgUrl(dl.image, size);
  return '';
}
function artHtml(t, size = 300, fallbackIcon = 'songs') {
  const src = trackArtSrc(t, size);
  if (!src) return '<div class="art">' + icon(fallbackIcon) + '</div>';
  const fb = trackArtDirectSrc(t, size);
  return '<img loading="lazy" class="art" src="' + esc(src) + '"' + (fb ? ' data-fb="' + esc(fb) + '"' : '') + ' data-ic="' + esc(fallbackIcon) + '" onerror="imgFallback(this)" alt="">';
}
function rawArtHtml(url, size = 300, fallbackIcon = 'album') {
  const src = imgUrl(url, size);
  if (!src) return '<div class="art">' + icon(fallbackIcon) + '</div>';
  const fb = directAppleArtUrl(url, size);
  return '<img loading="lazy" class="art" src="' + esc(src) + '"' + (fb ? ' data-fb="' + esc(fb) + '"' : '') + ' data-ic="' + esc(fallbackIcon) + '" onerror="imgFallback(this)" alt="">';
}

// ---- Download Index & Indicators (Requirement #2) ----
function rebuildDownloadIndex() {
  downloadedBySong.clear();
  for (const t of db.values()) {
    if (t && t.nativeLocal && t.song) {
      downloadedBySong.set(String(t.song), t);
    }
  }
}
function getDownloadedTrack(t) {
  if (!t) return null;
  if (t.nativeLocal) return t;
  const songId = canonicalCatalogId(t.song);
  if (songId) return downloadedBySong.get(songId) || null;
  return null;
}
function getTrackDownloadState(t) {
  if (!t) return { state: 'none', progress: 0, entry: null };
  const saved = getDownloadedTrack(t);
  if (saved) return { state: 'done', progress: 1, entry: saved };
  const songId = canonicalCatalogId(t.song);
  if (songId && downloads[songId]) {
    const d = downloads[songId];
    if (d.state === 'downloading') return { state: 'downloading', progress: d.progress || 0, entry: null };
    if (d.state === 'queued') return { state: 'queued', progress: 0, entry: null };
    if (d.state === 'error') return { state: 'error', progress: 0, entry: null, error: d.text || '' };
  }
  return { state: 'none', progress: 0, entry: null };
}
function formatDownloadQualityTag(entry) {
  if (!entry) return '';
  const bits = Number(entry.bitDepth) || 0;
  const rate = Number(entry.sampleRate) || 0;
  const codec = (entry.codec || '').toUpperCase();
  if (bits > 0 && rate > 0) {
    const khz = rate % 1000 === 0 ? (rate / 1000) + 'k' : (rate / 1000).toFixed(1) + 'k';
    return (codec || 'ALAC') + ' ' + bits + 'b/' + khz;
  }
  if (entry.actualQuality === 'hires') return 'Hi-Res';
  if (entry.actualQuality === 'lossless') return 'Lossless';
  return codec || 'Offline';
}
function collectionDownloadCounts(rows) {
  let total = 0, saved = 0, inProgress = 0;
  const seen = new Set();
  for (const t of rows || []) {
    if (!t) continue;
    const key = t.song || t.id;
    if (seen.has(key)) continue;
    seen.add(key);
    if (!t.apple && !t.nativeLocal) continue;
    total++;
    const st = getTrackDownloadState(t).state;
    if (st === 'done') saved++;
    else if (st === 'downloading' || st === 'queued') inProgress++;
  }
  return { total, saved, inProgress, allDone: total > 0 && saved === total };
}
function trackInlineQualityHtml(t) {
  if (!t) return '';
  const info = getTrackDownloadState(t);
  if (info.state === 'done') {
    const tag = S.showDownloadQualityBadge ? formatDownloadQualityTag(info.entry) : '';
    const isHiRes = info.entry && (info.entry.actualQuality === 'hires' || (Number(info.entry.sampleRate) || 0) > 48000);
    const tip = 'Downloaded · ' + formatDownloadQualityTag(info.entry) + (info.entry && info.entry.bytes ? ' · ' + formatBytes(info.entry.bytes) : '');
    return '<span class="row-q-meta" title="' + esc(tip) + '">' +
      '<span class="row-q-dl-ic">' + icon('dlDone') + '</span>' +
      (tag ? '<span class="row-q-chip' + (isHiRes ? ' hires' : '') + '">' + esc(tag) + '</span>' : '') +
      '</span>';
  }
  const traits = Array.isArray(t.audioTraits) ? t.audioTraits : [];
  if (traits.includes('hi-res-lossless')) {
    return '<span class="row-q-meta" title="Apple Music Hi-Res Lossless"><span class="row-q-chip hires">Hi-Res</span></span>';
  }
  if (traits.includes('lossless')) {
    return '<span class="row-q-meta" title="Apple Music Lossless"><span class="row-q-chip">Lossless</span></span>';
  }
  if (traits.includes('atmos')) {
    return '<span class="row-q-meta" title="Dolby Atmos"><span class="row-q-chip">Atmos</span></span>';
  }
  return '';
}
function trackDownloadCellHtml(t, rowIndex) {
  if (!t) return '<span class="dl-cell"></span>';
  if (!t.apple && !t.nativeLocal) return '<span class="dl-cell"></span>';
  const songAttr = t.song ? ' data-dl-song="' + esc(t.song) + '" data-row-idx="' + rowIndex + '"' : '';
  const info = getTrackDownloadState(t);
  if (info.state === 'done') {
    return '<span class="dl-cell"' + songAttr + '></span>';
  }
  if (info.state === 'downloading') {
    const pct = Math.round((info.progress || 0) * 100);
    const circ = 50.26;
    const offset = circ * (1 - clamp(info.progress || 0, 0, 1));
    return '<span class="dl-cell"' + songAttr + ' title="Downloading ' + pct + '%"><span class="dl-ring">' +
      '<svg viewBox="0 0 20 20"><circle cx="10" cy="10" r="8" stroke="rgba(255,255,255,0.18)" stroke-width="2.2" fill="none"/>' +
      '<circle cx="10" cy="10" r="8" stroke="currentColor" stroke-width="2.2" fill="none" stroke-dasharray="' + circ + '" stroke-dashoffset="' + offset.toFixed(1) + '"/></svg>' +
      '<span>' + pct + '%</span></span></span>';
  }
  if (info.state === 'queued') {
    return '<span class="dl-cell"' + songAttr + ' title="Queued for download"><span class="dl-queued">' + icon('clock') + '</span></span>';
  }
  if (info.state === 'error') {
    return '<span class="dl-cell"' + songAttr + '>' + btn('alert', 'Download failed — click to retry', "event.stopPropagation();downloadSong(shown[" + rowIndex + "].id,S.downloadQuality||'lossless')", 'dl-error-btn') + '</span>';
  }
  if (native.available) {
    return '<span class="dl-cell"' + songAttr + '>' + btn('download', 'Download (' + (qualityNames[S.downloadQuality || 'lossless']) + ')', "event.stopPropagation();downloadSong(shown[" + rowIndex + "].id,S.downloadQuality||'lossless')", 'dl-quick-btn') + '</span>';
  }
  return '<span class="dl-cell"' + songAttr + '></span>';
}
function patchDownloadCells(songId) {
  if (!songId) return;
  document.querySelectorAll('[data-dl-song="' + CSS.escape(String(songId)) + '"]').forEach(el => {
    const idx = Number(el.dataset.rowIdx);
    const t = Number.isFinite(idx) ? shown[idx] : null;
    if (t) el.outerHTML = trackDownloadCellHtml(t, idx);
  });
}

// ---- Sound Engines (Classic + Aurora DSP) ----
const SOUND_CLASSIC_BANDS = [60, 250, 1000, 4000, 12000];
const SOUND_AURORA_BANDS = [31, 63, 125, 250, 500, 1000, 2000, 4000, 8000, 16000];
const SOUND_CLASSIC_PRESETS = {
  flat: { label: 'Flat', gains: [0, 0, 0, 0, 0] },
  clarity: { label: 'Clarity', gains: [1.5, 0.8, 1.2, 3.2, 2.2] },
  vocals: { label: 'Vocals', gains: [-2, -1, 3, 4, 1] },
  bass: { label: 'Bass boost', gains: [7, 4, 1, 0, 1] },
  old: { label: 'Old recordings', gains: [2, 0, 2, -1, -3] }
};
const SOUND_AURORA_STYLES = {
  original: { label: 'Aurora 1.0', note: 'Warm adaptive tone', intensity: 55, bass: 60, presence: 55, width: 55, detail: 40 },
  adaptive: { label: 'Adaptive', note: 'Balanced detail and dynamics', intensity: 60, bass: 58, presence: 58, width: 60, detail: 50 },
  reference: { label: 'Reference', note: 'Narrow, restrained tone', intensity: 25, bass: 50, presence: 50, width: 20, detail: 30 },
  immersive: { label: 'Immersive', note: 'Wide stereo stage', intensity: 70, bass: 62, presence: 55, width: 90, detail: 45 },
  studio: { label: 'Studio', note: 'Vocal presence without heavy bass', intensity: 55, bass: 35, presence: 80, width: 35, detail: 50 },
  restore: { label: 'Restore', note: 'Lift quiet detail and air', intensity: 55, bass: 55, presence: 58, width: 50, detail: 85 },
  impact: { label: 'Impact', note: 'Full low end and punch', intensity: 75, bass: 90, presence: 55, width: 45, detail: 40 },
  custom: { label: 'Custom', note: 'Your own Aurora tuning' }
};
function newSoundSettings() {
  return {
    enabled: false, mode: 'classic', compareDry: false,
    classic: { preset: 'clarity', strength: 100, bass: 0, clarity: 0, eq: [0, 0, 0, 0, 0] },
    aurora: { style: 'adaptive', intensity: 60, bass: 58, presence: 58, width: 60, detail: 50, eq: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0] }
  };
}
function ensureSound() {
  if (!S.sound || typeof S.sound !== 'object') {
    const migrated = newSoundSettings();
    if (Array.isArray(S.eq)) {
      migrated.classic.eq = S.eq.slice(0, 5).map(v => clamp(v, -10, 10));
      migrated.enabled = S.eq.some(v => Math.abs(+v || 0) > 0.001);
    }
    S.sound = migrated;
  }
  const d = S.sound, c = d.classic || {}, au = d.aurora || {};
  d.mode = d.mode === 'aurora' ? 'aurora' : 'classic';
  d.enabled = !!d.enabled;
  d.compareDry = !!d.compareDry;
  d.classic = {
    preset: SOUND_CLASSIC_PRESETS[c.preset] ? c.preset : 'clarity',
    strength: clamp(c.strength ?? 100, 0, 100),
    bass: clamp(c.bass ?? 0, -100, 100),
    clarity: clamp(c.clarity ?? 0, -100, 100),
    eq: Array.from({ length: 5 }, (_, i) => clamp(c.eq?.[i] ?? 0, -10, 10))
  };
  d.aurora = {
    style: SOUND_AURORA_STYLES[au.style] ? au.style : 'adaptive',
    intensity: clamp(au.intensity ?? 60, 0, 100),
    bass: clamp(au.bass ?? 58, 0, 100),
    presence: clamp(au.presence ?? 58, 0, 100),
    width: clamp(au.width ?? 60, 0, 100),
    detail: clamp(au.detail ?? 50, 0, 100),
    eq: Array.from({ length: 10 }, (_, i) => clamp(au.eq?.[i] ?? 0, -9, 9))
  };
  return d;
}
function classicGains() {
  const d = ensureSound().classic, p = (SOUND_CLASSIC_PRESETS[d.preset] || SOUND_CLASSIC_PRESETS.flat).gains;
  return p.map((g, i) => clamp(g * d.strength / 100 + (i < 2 ? d.bass * 0.04 : 0) + (i >= 3 ? d.clarity * 0.03 : 0) + d.eq[i], -12, 12));
}
function auroraGains() {
  const d = ensureSound().aurora, scale = d.intensity / 55;
  const low = (d.bass - 50) / 50 * 4.5 * scale, pres = (d.presence - 50) / 50 * 4 * scale, det = (d.detail - 40) / 60 * 4 * scale;
  const tone = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0];
  for (let i = 0; i < 4; i++) tone[i] += low * (1 - i * 0.18);
  tone[6] += pres * 0.55; tone[7] += pres; tone[8] += det * 0.65; tone[9] += det;
  return tone.map((v, i) => clamp(v + d.eq[i], -12, 12));
}
function auroraWidth(w) { return clamp(0.4 + clamp(w, 0, 100) * 0.012, 0.4, 1.6); }
function soundSummary() {
  const d = ensureSound();
  if (!d.enabled) return 'Sound off';
  if (d.compareDry) return 'Compare dry';
  return d.mode === 'aurora'
    ? 'Aurora · ' + SOUND_AURORA_STYLES[d.aurora.style].label
    : 'Classic · ' + SOUND_CLASSIC_PRESETS[d.classic.preset].label;
}
function dspConfig() {
  const d = ensureSound();
  if (!d.enabled || d.compareDry) return { mode: 'off', preampDb: 0, bands: [] };
  const aurora = d.mode === 'aurora', gains = aurora ? auroraGains() : classicGains(), centers = aurora ? SOUND_AURORA_BANDS : SOUND_CLASSIC_BANDS;
  const bands = centers.map((hz, i) => ({ frequency: hz, q: aurora ? 1.4 : (i === 0 || i === 4 ? 0.8 : 1), gainDb: gains[i] }));
  const maxGain = Math.max(0, ...gains);
  return { mode: aurora ? 'aurora' : 'classic', preampDb: +(maxGain ? -maxGain * (aurora ? 0.7 : 1) - 0.2 : 0).toFixed(3), bands, width: aurora ? auroraWidth(d.aurora.width) : 1, intensity: aurora ? d.aurora.intensity : 0 };
}
let nativeDspTimer = 0;
function scheduleNativeDsp() {
  clearTimeout(nativeDspTimer);
  nativeDspTimer = setTimeout(() => { if (isAM() && (native.signedIn || track()?.nativeLocal)) am('dsp', { dsp: dspConfig() }); }, 120);
}

// ---- Persistent Multi-Collection Disk Cache (Requirement #4) ----
function diskCacheGet(key) {
  return new Promise(resolve => {
    const id = 'c' + (++requestId);
    cachePending.set(id, resolve);
    send('cacheGet:' + id + ':' + key);
    setTimeout(() => { if (cachePending.delete(id)) resolve(null); }, 4000);
  });
}
function diskCacheSet(key, obj) {
  try { send('cacheSet:' + key + ':' + JSON.stringify(obj)); } catch {}
}
function isCacheFresh(ts, ttl = CACHE_TTL_MS) {
  return !!ts && (Date.now() - ts) < ttl;
}
function restoreAppleCache(raw) {
  try {
    const cache = typeof raw === 'string' ? JSON.parse(raw || '') : raw;
    if (!cache || !Array.isArray(cache.songs)) return false;
    for (const t of cache.songs) if (t && t.id) { t.song = canonicalCatalogId(t.song); db.set(t.id, t); }
    amSongs = cache.songs.map(t => t.id).filter(Boolean);
    amLists = Array.isArray(cache.lists) ? cache.lists : [];
    amAlbums = Array.isArray(cache.albums) ? cache.albums : [];
    amArtists = Array.isArray(cache.artists) ? cache.artists : [];
    amLibrarySyncedAt = Number(cache.syncedAt) || 0;
    if (cache.storefront) { storefront = cache.storefront; accountInfo.storefront = cache.storefront; }
    if (typeof cache.subscriptionActive === 'boolean') accountInfo.subscriptionActive = cache.subscriptionActive;
    if (Array.isArray(cache.favCatalogIds)) amFavCatalogIds = new Set(cache.favCatalogIds.map(String));
    if (Array.isArray(cache.favLibraryIds)) amFavLibraryIds = new Set(cache.favLibraryIds.map(String));
    if (cache.playlistMeta && typeof cache.playlistMeta === 'object') {
      for (const l of amLists) {
        const pm = l && l.id ? cache.playlistMeta[l.id] : null;
        if (pm) {
          if (pm.count != null) l._count = pm.count;
          if (pm.art) l._art = pm.art;
          if (Array.isArray(pm.songIds)) l._songIds = pm.songIds;
        }
      }
    }
    return true;
  } catch { return false; }
}
function saveAppleCache() {
  try {
    const playlistMeta = {};
    for (const l of amLists) {
      if (!l || !l.id) continue;
      if (l._count != null || l._art || l._songIds) {
        playlistMeta[l.id] = { count: l._count ?? null, art: l._art || '', songIds: l._songIds || null };
      }
    }
    send('cacheAM:' + JSON.stringify({
      version: 2,
      syncedAt: amLibrarySyncedAt,
      storefront: storefront || accountInfo.storefront || '',
      subscriptionActive: accountInfo.subscriptionActive,
      songs: amSongs.map(id => db.get(id)).filter(Boolean),
      lists: amLists,
      albums: amAlbums,
      artists: amArtists,
      favCatalogIds: [...amFavCatalogIds],
      favLibraryIds: [...amFavLibraryIds],
      playlistMeta
    }));
  } catch {}
}

// ---- Apple Music Favorites Synchronization (Ratings API, matching Takt) ----
function trackLibraryId(t) {
  if (!t || !t.id) return '';
  return String(t.id).startsWith('am_i.') ? String(t.id).slice(3) : '';
}
function isTrackFavorited(tOrId) {
  const t = typeof tOrId === 'string' ? db.get(tOrId) : tOrId;
  if (!t) return typeof tOrId === 'string' ? S.fav.includes(tOrId) : false;
  if (S.fav.includes(t.id)) return true;
  if (t.song && amFavCatalogIds.has(String(t.song))) return true;
  const libId = trackLibraryId(t);
  if (libId && amFavLibraryIds.has(libId)) return true;
  return false;
}
function allFavoritedTracks() {
  const localFavIds = new Set(S.fav);
  const candidates = [];
  for (const id of S.fav) {
    const t = db.get(id);
    if (t) candidates.push(t);
  }
  for (const t of db.values()) {
    if (!t || localFavIds.has(t.id)) continue;
    if (isTrackFavorited(t)) candidates.push(t);
  }
  return deduplicateTracks(candidates);
}
async function refreshAppleFavorites(tracksList, force = false) {
  if (!connected || !Array.isArray(tracksList) || !tracksList.length) return;
  const catIds = [];
  const libIds = [];
  const seenC = new Set(), seenL = new Set();
  for (const t of tracksList) {
    if (!t) continue;
    const c = t.song && /^\d+$/.test(String(t.song)) ? String(t.song) : '';
    const l = trackLibraryId(t);
    if (c && !seenC.has(c) && (force || !favCheckedKeys.has('c:' + c))) { seenC.add(c); catIds.push(c); }
    if (l && !seenL.has(l) && (force || !favCheckedKeys.has('l:' + l))) { seenL.add(l); libIds.push(l); }
  }
  if (!catIds.length && !libIds.length) return;

  let changed = false;
  const chunkArr = (arr, n) => { const out = []; for (let i = 0; i < arr.length; i += n) out.push(arr.slice(i, i + n)); return out; };

  const catChunks = chunkArr(catIds, 50);
  const libChunks = chunkArr(libIds, 50);
  await runWithConcurrency(catChunks, 3, async batch => {
    try {
      const r = await getApple('/v1/me/ratings/songs?ids=' + encodeURIComponent(batch.join(',')));
      const ratedMap = new Map();
      for (const item of (r?.data || [])) {
        if (item && item.id) ratedMap.set(String(item.id), Number(item.attributes?.value) || 0);
      }
      for (const id of batch) {
        favCheckedKeys.add('c:' + id);
        const liked = ratedMap.get(id) === 1;
        if (liked && !amFavCatalogIds.has(id)) { amFavCatalogIds.add(id); changed = true; }
        else if (!liked && amFavCatalogIds.has(id)) { amFavCatalogIds.delete(id); changed = true; }
      }
    } catch {}
  });
  await runWithConcurrency(libChunks, 3, async batch => {
    try {
      const r = await getApple('/v1/me/ratings/library-songs?ids=' + encodeURIComponent(batch.join(',')));
      const ratedMap = new Map();
      for (const item of (r?.data || [])) {
        if (item && item.id) ratedMap.set(String(item.id), Number(item.attributes?.value) || 0);
      }
      for (const id of batch) {
        favCheckedKeys.add('l:' + id);
        const liked = ratedMap.get(id) === 1;
        if (liked && !amFavLibraryIds.has(id)) { amFavLibraryIds.add(id); changed = true; }
        else if (!liked && amFavLibraryIds.has(id)) { amFavLibraryIds.delete(id); changed = true; }
      }
    } catch {}
  });

  if (changed) {
    saveAppleCache();
    if (typeof nav === 'function') nav();
    if (typeof syncPlayingRows === 'function') syncPlayingRows();
    if (typeof player === 'function') player();
    if (page === 'heart' && typeof render === 'function') render();
  }
}
function syncFavoriteToApple(t, wantFav) {
  if (!t) return;
  const c = t.song && /^\d+$/.test(String(t.song)) ? String(t.song) : '';
  const l = trackLibraryId(t);
  // Keep S.fav and Apple favorite sets in complete sync across all copies of this song (am_i.* & dl_*)
  if (wantFav) {
    if (!S.fav.includes(t.id)) S.fav = [t.id, ...S.fav];
    if (c) { amFavCatalogIds.add(c); favCheckedKeys.add('c:' + c); }
    if (l) { amFavLibraryIds.add(l); favCheckedKeys.add('l:' + l); }
  } else {
    S.fav = S.fav.filter(id => {
      if (id === t.id) return false;
      const other = db.get(id);
      if (other && c && String(other.song || '') === c) return false;
      if (other && l && trackLibraryId(other) === l) return false;
      return true;
    });
    if (c) { amFavCatalogIds.delete(c); favCheckedKeys.add('c:' + c); }
    if (l) { amFavLibraryIds.delete(l); favCheckedKeys.add('l:' + l); }
  }
  saveAppleCache();
  if (connected && (c || l)) {
    const reqId = 'fav' + (++requestId);
    favPending.set(reqId, (ok, err) => {
      if (!ok && err) note('Could not sync favorite to Apple Music: ' + err);
    });
    am('setFavorite', { id: reqId, song: c, libraryId: l, favorited: wantFav });
    setTimeout(() => favPending.delete(reqId), 15000);
  }
}

// ---- Apple Music & Helper Bridge ----
const am = (cmd, props = {}) => send('am:' + JSON.stringify({ cmd, ...props }));
const isAM = () => { const t = track(); return !!t && (!!t.apple || !!t.nativeLocal); };
const media = () => isAM() ? remote : a;
function effectiveStorefront() {
  return (S.preferredStorefront || storefront || accountInfo.storefront || 'us').toLowerCase();
}
function effectiveQuality() { return S.quality || 'lossless'; }
function wantsBitPerfect(t) {
  if (!S.bitPerfect) return false;
  if (t?.nativeLocal || getDownloadedTrack(t)) return true;
  return ['lossless', 'hires'].includes(effectiveQuality());
}
function volumeLocked() { return isAM() && remote.quality?.output?.bitPerfect === true; }
function qualityTag(q, rate, bits, codec) {
  const name = qualityNames[q] || q || codec || 'Audio', r = Number(rate) || 0, b = Number(bits) || 0;
  if ((codec || '').toLowerCase() === 'alac' && r) {
    return 'ALAC ' + b + '-bit / ' + (r / 1000).toFixed(r % 1000 ? 1 : 0) + ' kHz';
  }
  return name;
}
function getApple(path) {
  return new Promise((resolve, reject) => {
    const id = String(++requestId);
    pending.set(id, { resolve, reject });
    am('get', { path, id });
    setTimeout(() => { if (pending.delete(id)) reject(Error('Apple Music request timed out.')); }, 38000);
  });
}
async function pages(path, maxPages = 250) {
  let data = [], seen = new Set(), sid = session, count = 0;
  while (path && !seen.has(path) && count < maxPages) {
    seen.add(path);
    count++;
    const r = await getApple(path);
    if (sid !== session) throw Error('Session changed.');
    if (Array.isArray(r.data)) data.push(...r.data);
    path = r.next || '';
  }
  return data;
}
function normalizeAppleTrack(item, library = false) {
  if (!item || !['library-songs', 'songs'].includes(item.type)) return null;
  const x = item.attributes || {};
  const catRel = item.relationships?.catalog?.data?.[0];
  const cx = catRel?.attributes || {};
  const cat = item.type === 'songs' ? item.id : (x.playParams?.catalogId || catRel?.id || '');
  const id = 'am_' + item.id;
  const existing = db.get(id);
  const rawArt = x.artwork?.url || cx.artwork?.url || existing?.image || '';
  let url = rawArt ? sizeAppleArtUrl(rawArt, 300) : '';
  if (url && !isAllowedAppleArtUrl(url)) url = '';
  const artistRel = item.relationships?.artists?.data?.[0] || catRel?.relationships?.artists?.data?.[0];
  const albumRel = item.relationships?.albums?.data?.[0] || catRel?.relationships?.albums?.data?.[0];
  const row = {
    id,
    apple: true,
    isLibrary: item.type === 'library-songs',
    inLibrary: library || !!existing?.inLibrary,
    song: canonicalCatalogId(cat || existing?.song || ''),
    title: x.name || cx.name || existing?.title || 'Untitled',
    artist: x.artistName || cx.artistName || existing?.artist || 'Unknown artist',
    album: x.albumName || cx.albumName || existing?.album || 'Unknown album',
    artistId: artistRel?.id || existing?.artistId || '',
    albumId: albumRel?.id || existing?.albumId || '',
    trackNumber: Number(x.trackNumber || cx.trackNumber || existing?.trackNumber || 0),
    discNumber: Number(x.discNumber || cx.discNumber || existing?.discNumber || 1),
    explicit: (x.contentRating || cx.contentRating) === 'explicit',
    audioTraits: x.audioTraits || cx.audioTraits || existing?.audioTraits || [],
    seconds: ((x.durationInMillis || cx.durationInMillis || 0) / 1000) || existing?.seconds || 0,
    image: url
  };
  db.set(id, row);
  return row;
}
function importAM(rows, library = false) {
  const ids = [];
  for (const item of rows || []) {
    const t = normalizeAppleTrack(item, library);
    if (t) ids.push(t.id);
  }
  return ids;
}
function normalizeAppleAlbum(item, isLibrary = false) {
  if (!item) return null;
  const x = item.attributes || {};
  const catRel = item.relationships?.catalog?.data?.[0];
  const cx = catRel?.attributes || {};
  const artistRel = item.relationships?.artists?.data?.[0] || catRel?.relationships?.artists?.data?.[0];
  const rawArt = x.artwork?.url || cx.artwork?.url || '';
  const sized = rawArt ? sizeAppleArtUrl(rawArt, 400) : '';
  const url = sized && isAllowedAppleArtUrl(sized) ? sized : '';
  return {
    id: item.id,
    catalogId: isLibrary ? (catRel?.id || x.playParams?.catalogId || '') : item.id,
    isLibrary: !!isLibrary,
    title: x.name || cx.name || 'Untitled Album',
    artist: x.artistName || cx.artistName || 'Unknown Artist',
    artistId: artistRel?.id || '',
    releaseDate: x.releaseDate || cx.releaseDate || '',
    trackCount: Number(x.trackCount || cx.trackCount || 0),
    genre: (x.genreNames && x.genreNames[0]) || (cx.genreNames && cx.genreNames[0]) || '',
    recordLabel: x.recordLabel || cx.recordLabel || '',
    copyright: x.copyright || cx.copyright || '',
    notes: x.editorialNotes?.standard || x.editorialNotes?.short || cx.editorialNotes?.standard || cx.editorialNotes?.short || '',
    audioTraits: x.audioTraits || cx.audioTraits || [],
    isSingle: !!(x.isSingle || cx.isSingle),
    image: url
  };
}
function normalizeAppleArtist(item, isLibrary = false) {
  if (!item) return null;
  const x = item.attributes || {};
  const catRel = item.relationships?.catalog?.data?.[0];
  const cx = catRel?.attributes || {};
  const rawArt = x.artwork?.url || cx.artwork?.url || '';
  const sized = rawArt ? sizeAppleArtUrl(rawArt, 400) : '';
  const url = sized && isAllowedAppleArtUrl(sized) ? sized : '';
  return {
    id: isLibrary ? (catRel?.id || item.id) : item.id,
    libraryId: isLibrary ? item.id : '',
    isLibrary: !!isLibrary,
    name: x.name || cx.name || 'Unknown Artist',
    genres: x.genreNames || cx.genreNames || [],
    bio: x.artistBio || cx.artistBio || x.editorialNotes?.standard || x.editorialNotes?.short || '',
    origin: x.origin || cx.origin || '',
    bornOrFormed: x.bornOrFormed || cx.bornOrFormed || '',
    image: url
  };
}

// ---- Takt-Style Library Synchronization (with RefreshMerge + Memoized Playlist Backfill) ----
async function syncAM(silent = false) {
  if (!connected) return;
  return startSyncTask('library', 'Synchronizing library', async onProgress => {
    syncingLibrary = true;
    const sid = ++session;
    progress = 'Syncing library…';
    if (!silent) render();
    try {
      onProgress(0.08);
      const [songs, lists, albumsRaw] = await Promise.all([
        pages('/v1/me/library/songs?limit=100&include=catalog').catch(() => pages('/v1/me/library/songs?limit=100')),
        pages('/v1/me/library/playlists?limit=100'),
        pages('/v1/me/library/albums?limit=100&include=catalog').catch(() => pages('/v1/me/library/albums?limit=100').catch(() => []))
      ]);
      if (session !== sid) return;
      onProgress(0.45);
      for (const t of db.values()) if (t.apple) t.inLibrary = false;
      amSongs = importAM(songs, true);
      amLists = reconcilePlaylistsList(amLists, lists || []);
      const freshAlbums = (albumsRaw || []).map(aItem => normalizeAppleAlbum(aItem, true)).filter(Boolean);
      const oldAlbMap = new Map(amAlbums.map(x => [x.id, x]));
      amAlbums = freshAlbums.map(aItem => {
        const old = oldAlbMap.get(aItem.id);
        if (old) aItem.image = keepSimilarArtwork(old.image, aItem.image);
        return aItem;
      });
      onProgress(0.62);

      // Takt memoized backfill: fetch missing playlist track counts & fallback covers (only when changed or missing)
      const needsMeta = amLists.filter(l => {
        if (!l || !l.id) return false;
        const mod = l.attributes?.lastModifiedDate || '';
        const missingCount = l._count == null || (mod && l._lastMod !== mod);
        const missingArt = !(l.attributes?.artwork?.url || l._art);
        return missingCount || missingArt;
      });
      if (needsMeta.length) {
        let done = 0;
        await runWithConcurrency(needsMeta.slice(0, 30), 4, async l => {
          try {
            const r = await getApple('/v1/me/library/playlists/' + encodeURIComponent(l.id) + '/tracks?limit=1');
            if (session !== sid) return;
            const total = Number(r?.meta?.total ?? (Array.isArray(r?.data) ? r.data.length : 0));
            if (Number.isFinite(total)) l._count = total;
            l._lastMod = l.attributes?.lastModifiedDate || '';
            const firstArt = r?.data?.[0]?.attributes?.artwork?.url || '';
            if (!l.attributes?.artwork?.url && !l._art && firstArt) l._art = firstArt;
          } catch {}
          done++;
          onProgress(0.62 + (done / Math.min(needsMeta.length, 30)) * 0.24);
        });
      }

      try {
        const artistsRaw = await pages('/v1/me/library/artists?limit=100&include=catalog', 10);
        if (session === sid) amArtists = (artistsRaw || []).map(ar => normalizeAppleArtist(ar, true)).filter(Boolean);
      } catch {}
      onProgress(0.92);

      if (!storefront) {
        try {
          const sf = await getApple('/v1/me/storefront');
          if (sf?.data?.[0]?.id) { storefront = sf.data[0].id.toLowerCase(); accountInfo.storefront = storefront; }
        } catch {}
      }
      amLibrarySyncedAt = Date.now();
      saveAppleCache();
      onProgress(0.96);
      const libTrackObjs = amSongs.map(id => db.get(id)).filter(Boolean);
      refreshAppleFavorites(libTrackObjs, true);
      onProgress(1);
      progress = '';
      if (!silent) note('Synced ' + amSongs.length + ' songs, ' + amAlbums.length + ' albums & ' + amLists.length + ' playlists');
    } catch (e) {
      if (sid === session) {
        progress = 'Sync failed · try again';
        if (!silent) note(e.message);
      }
    } finally {
      syncingLibrary = false;
      if (sid === session) {
        if (!current && S.idx >= 0 && db.has(S.queue[S.idx])) load(S.idx, false);
        else { render(); player(); }
      }
    }
  });
}

// ---- Takt-Style Apple Music Home Loader (Listen Now + Charts + Recently Played) ----
function localTimezoneParam() {
  const offsetMin = -new Date().getTimezoneOffset();
  const sign = offsetMin >= 0 ? '+' : '-';
  const abs = Math.abs(offsetMin);
  return sign + String(Math.floor(abs / 60)).padStart(2, '0') + ':' + String(abs % 60).padStart(2, '0');
}
async function loadHome(force = false, silent = false) {
  const sf = effectiveStorefront();
  const cacheKey = 'home_' + sf;
  let cached = homeCache.get(sf);
  if (!cached) {
    const raw = await diskCacheGet(cacheKey);
    if (raw) {
      try {
        const parsed = JSON.parse(raw);
        if (parsed) {
          for (const t of (parsed.topSongs || [])) if (t && t.id) db.set(t.id, t);
          for (const t of (parsed.recentlyPlayed || [])) if (t && t.id) db.set(t.id, t);
          cached = parsed;
          homeCache.set(sf, cached);
          if (page === 'home') render();
        }
      } catch {}
    }
  }
  if (!connected) return cached || null;
  if (!force && cached && isCacheFresh(cached.syncedAt, 15 * 60 * 1000)) return cached;

  return startSyncTask('home', 'Synchronizing Apple Music Home', async onProgress => {
    if (page === 'home' && !silent) render();
    try {
      onProgress(0.15);
      const tz = encodeURIComponent(localTimezoneParam());
      const [songsRes, albumsRes, playlistsRes, recentRes, recsRes] = await Promise.all([
        getApple('/v1/catalog/' + sf + '/charts?types=songs&limit=20').catch(() => null),
        getApple('/v1/catalog/' + sf + '/charts?types=albums&limit=12').catch(() => null),
        getApple('/v1/catalog/' + sf + '/charts?types=playlists&limit=12').catch(() => null),
        getApple('/v1/me/recent/played/tracks?limit=16').catch(() => null),
        getApple('/v1/me/recommendations?name=listen-now&timezone=' + tz + '&include[personal-recommendation]=primary-content&types=albums,playlists,library-playlists,stations,artists&art[url]=f&platform=web&limit[personal-recommendation]=20').catch(() => null)
      ]);
      onProgress(0.75);

      const topSongIds = importAM(songsRes?.results?.songs?.[0]?.data || [], false);
      const topSongs = topSongIds.map(id => db.get(id)).filter(Boolean);
      const topAlbums = (albumsRes?.results?.albums?.[0]?.data || []).map(x => normalizeAppleAlbum(x, false)).filter(Boolean);
      const topPlaylists = (playlistsRes?.results?.playlists?.[0]?.data || []).map(pl => ({
        id: pl.id,
        isLibrary: false,
        attributes: {
          name: pl.attributes?.name || 'Playlist',
          curatorName: pl.attributes?.curatorName || 'Apple Music',
          description: pl.attributes?.description || null,
          artwork: pl.attributes?.artwork || null
        }
      }));
      const recentIds = importAM(recentRes?.data || [], false);
      const recentlyPlayed = recentIds.map(id => db.get(id)).filter(Boolean);

      const shelves = [];
      for (const rec of (recsRes?.data || [])) {
        const tObj = rec?.attributes?.title || rec?.attributes?.titleWithoutName || {};
        const title = (tObj.stringForDisplay || tObj.standard || tObj.short || '').trim();
        if (!title) continue;
        const items = [];
        for (const res of (rec?.relationships?.contents?.data || [])) {
          if (res.type === 'albums' || res.type === 'library-albums') {
            const alb = normalizeAppleAlbum(res, res.type === 'library-albums');
            if (alb) items.push({ kind: 'album', album: alb });
          } else if (res.type === 'playlists' || res.type === 'library-playlists') {
            items.push({
              kind: 'playlist',
              playlist: {
                id: res.id,
                isLibrary: res.type === 'library-playlists',
                attributes: {
                  name: res.attributes?.name || 'Playlist',
                  curatorName: res.attributes?.curatorName || 'Apple Music',
                  description: res.attributes?.description || null,
                  artwork: res.attributes?.artwork || null
                }
              }
            });
          } else if (res.type === 'artists') {
            const ar = normalizeAppleArtist(res, false);
            if (ar) items.push({ kind: 'artist', artist: ar });
          }
        }
        if (items.length) shelves.push({ id: rec.id, title, items });
      }

      const data = {
        storefront: sf,
        syncedAt: Date.now(),
        shelves,
        topSongs,
        topAlbums,
        topPlaylists,
        recentlyPlayed
      };
      homeCache.set(sf, data);
      diskCacheSet(cacheKey, data);
      refreshAppleFavorites([...topSongs, ...recentlyPlayed], false);
      onProgress(1);
      if (page === 'home') render();
      if (force && !silent) note('Home synchronized');
      return data;
    } catch (e) {
      if (force && !silent) note('Could not sync Home: ' + e.message);
      if (page === 'home') render();
      return cached || null;
    }
  });
}

async function openCharts(type = 'songs') {
  const sf = effectiveStorefront();
  const key = sf + ':' + type;
  let cached = chartsCache.get(key);
  activeDetail = {
    kind: 'charts',
    type,
    storefront: sf,
    songs: cached?.songs || [],
    albums: cached?.albums || [],
    playlists: cached?.playlists || [],
    syncedAt: cached?.syncedAt || 0,
    loading: !cached
  };
  go('charts', type);
  if (!connected || (cached && isCacheFresh(cached.syncedAt, 15 * 60 * 1000))) return;
  try {
    const r = await getApple('/v1/catalog/' + sf + '/charts?types=' + encodeURIComponent(type) + '&limit=30');
    const res = r?.results || {};
    const entry = {
      type, storefront: sf, syncedAt: Date.now(),
      songs: type === 'songs' ? importAM(res.songs?.[0]?.data || [], false).map(id => db.get(id)).filter(Boolean) : [],
      albums: type === 'albums' ? (res.albums?.[0]?.data || []).map(x => normalizeAppleAlbum(x, false)).filter(Boolean) : [],
      playlists: type === 'playlists' ? (res.playlists?.[0]?.data || []) : []
    };
    chartsCache.set(key, entry);
    if (page === 'charts' && activeDetail && activeDetail.type === type) {
      Object.assign(activeDetail, entry, { loading: false });
      render();
    }
  } catch (e) {
    if (page === 'charts' && activeDetail) { activeDetail.loading = false; render(); }
    note(e.message);
  }
}

// ---- Cached Apple Playlist Loader (Requirement #4) ----
async function openAMPlaylist(indexOrId, forceRefresh = false) {
  let l = typeof indexOrId === 'number' ? amLists[indexOrId] : amLists.find(x => x.id === indexOrId);
  if (!l && typeof indexOrId === 'object') l = indexOrId;
  if (!l) return;
  const plId = l.id;
  const plName = l.attributes?.name || l.name || 'Playlist';
  const plArt = l.attributes?.artwork?.url || l.image || '';
  const plDesc = l.attributes?.description?.standard || l.description || '';
  const isLibrary = plId.startsWith('p.');

  // 1) Instant paint from memory or disk cache
  let cached = amPlaylistCache.get(plId);
  if (!cached) {
    const disk = await diskCacheGet('pl_' + plId);
    if (disk) {
      try {
        const parsed = JSON.parse(disk);
        if (parsed && Array.isArray(parsed.tracks)) {
          for (const t of parsed.tracks) if (t && t.id) { t.song = canonicalCatalogId(t.song); db.set(t.id, t); }
          cached = parsed;
          amPlaylistCache.set(plId, cached);
        }
      } catch {}
    }
  }

  activeDetail = {
    kind: 'amPlaylist',
    id: plId,
    isLibrary,
    name: cached?.name || plName,
    description: cached?.description || plDesc,
    artwork: cached?.artwork || plArt,
    ids: cached ? cached.tracks.map(t => t.id) : [],
    syncedAt: cached?.syncedAt || 0,
    loading: !cached,
    syncing: forceRefresh
  };
  go('amPlaylist', plId);

  if (cached && connected) refreshAppleFavorites(cached.tracks, false);
  const shouldFetch = forceRefresh || !cached || (connected && !isCacheFresh(cached.syncedAt));
  if (!shouldFetch || !connected) return;

  const isBg = !!cached && !forceRefresh;
  return startSyncTask('pl:' + plId, 'Synchronizing ' + plName, async onProgress => {
    activeDetail.syncing = true;
    if (!isBg) render();
    try {
      onProgress(0.18);
      const sf = effectiveStorefront();
      let rows;
      if (isLibrary) {
        rows = await pages('/v1/me/library/playlists/' + encodeURIComponent(plId) + '/tracks?limit=100&include=catalog')
          .catch(() => pages('/v1/me/library/playlists/' + encodeURIComponent(plId) + '/tracks?limit=100'));
      } else {
        rows = await pages('/v1/catalog/' + sf + '/playlists/' + encodeURIComponent(plId) + '/tracks?limit=100');
      }
      onProgress(0.82);
      const ids = importAM(rows, false);
      const trackObjs = ids.map(id => db.get(id)).filter(Boolean);
      const artFinal = keepSimilarArtwork(cached?.artwork || '', plArt || trackObjs.find(t => t.image)?.image || '');
      const entry = {
        id: plId, name: plName, description: plDesc, artwork: artFinal,
        tracks: trackObjs, syncedAt: Date.now()
      };
      amPlaylistCache.set(plId, entry);
      diskCacheSet('pl_' + plId, entry);
      const listObj = amLists.find(x => x.id === plId);
      if (listObj) {
        listObj._count = trackObjs.length;
        if (artFinal) listObj._art = artFinal;
        listObj._songIds = trackObjs.map(t => t.song).filter(Boolean);
        saveAppleCache();
      }
      onProgress(1);
      refreshAppleFavorites(trackObjs, forceRefresh);
      if (page === 'amPlaylist' && activeDetail && activeDetail.id === plId) {
        activeDetail.ids = ids;
        activeDetail.artwork = artFinal;
        activeDetail.syncedAt = entry.syncedAt;
        activeDetail.loading = false;
        activeDetail.syncing = false;
        render();
      } else {
        nav();
      }
      if (forceRefresh) note('Synced playlist · ' + trackObjs.length + ' songs');
    } catch (e) {
      if (page === 'amPlaylist' && activeDetail && activeDetail.id === plId) {
        activeDetail.loading = false;
        activeDetail.syncing = false;
        render();
      }
      if (!isBg) note(e.message);
    }
  });
}

// ---- Takt-Style Album Detail View Loader (Requirement #7) ----
async function openAlbumDetail(albumObjOrName, forceRefresh = false) {
  let album = typeof albumObjOrName === 'string'
    ? amAlbums.find(x => x.title.toLowerCase() === albumObjOrName.toLowerCase()) || { id: 'local:' + albumObjOrName, title: albumObjOrName, isLocalOnly: true }
    : Object.assign({}, albumObjOrName);

  const key = album.id || ('local:' + album.title);
  // Gather matching local/library tracks immediately for instant offline paint
  const localMatches = [...db.values()].filter(t =>
    (album.id && t.albumId && t.albumId === album.id) ||
    (t.album && album.title && t.album.toLowerCase() === album.title.toLowerCase() &&
      (!album.artist || !t.artist || t.artist.toLowerCase().includes(album.artist.toLowerCase()) || album.artist.toLowerCase().includes(t.artist.toLowerCase())))
  );
  // Deduplicate local/downloaded vs apple
  const dedupLocal = deduplicateTracks(localMatches);
  if (!album.artist && dedupLocal[0]) album.artist = dedupLocal[0].artist;
  if (!album.image && dedupLocal.find(t => t.image)) album.image = dedupLocal.find(t => t.image).image;

  // Check memory / disk cache
  let cached = amAlbumCache.get(key);
  if (!cached && !album.isLocalOnly) {
    const disk = await diskCacheGet('alb_' + key);
    if (disk) {
      try {
        const parsed = JSON.parse(disk);
        if (parsed && parsed.album) {
          for (const t of (parsed.tracks || [])) if (t && t.id) db.set(t.id, t);
          for (const t of (parsed.catalogTracks || [])) if (t && t.id) db.set(t.id, t);
          cached = parsed;
          amAlbumCache.set(key, cached);
        }
      } catch {}
    }
  }

  activeDetail = {
    kind: 'albumDetail',
    id: key,
    album: Object.assign({}, album, cached?.album || {}),
    ids: cached?.tracks ? cached.tracks.map(t => t.id) : dedupLocal.map(t => t.id),
    catalogIds: cached?.catalogTracks ? cached.catalogTracks.map(t => t.id) : null,
    syncedAt: cached?.syncedAt || 0,
    loading: !cached && !dedupLocal.length && !album.isLocalOnly,
    syncing: forceRefresh,
    loadingFull: false
  };
  go('albumDetail', key);

  if (connected && activeDetail.ids.length) {
    refreshAppleFavorites(activeDetail.ids.map(id => db.get(id)).filter(Boolean), false);
  }
  if (album.isLocalOnly || !connected) return;
  const shouldFetch = forceRefresh || !cached || !isCacheFresh(cached.syncedAt);
  if (!shouldFetch) return;

  return startSyncTask('alb:' + key, 'Synchronizing ' + (album.title || 'album'), async onProgress => {
    activeDetail.syncing = true;
    if (!cached) render();
    try {
      onProgress(0.2);
      const sf = effectiveStorefront();
      const isLib = album.isLibrary || String(album.id).startsWith('l.');
      let resp;
      if (isLib) {
        resp = await getApple('/v1/me/library/albums/' + encodeURIComponent(album.id) + '?include=tracks,catalog,artists')
          .catch(() => getApple('/v1/me/library/albums/' + encodeURIComponent(album.id) + '?include=tracks'));
      } else {
        resp = await getApple('/v1/catalog/' + sf + '/albums/' + encodeURIComponent(album.id) + '?include=artists');
      }
      const res = resp?.data?.[0];
      if (!res) throw Error('Album not found.');
      const normAlbum = normalizeAppleAlbum(res, isLib);
      if (cached?.album?.image) normAlbum.image = keepSimilarArtwork(cached.album.image, normAlbum.image);
      let trackItems = res.relationships?.tracks?.data || [];
      let nextPath = res.relationships?.tracks?.next || '';
      if (nextPath) {
        const more = await pages(nextPath, 15);
        trackItems = trackItems.concat(more);
      }
      onProgress(0.85);
      const ids = importAM(trackItems, isLib);
      const tracksObjs = ids.map(id => db.get(id)).filter(Boolean);
      tracksObjs.forEach(t => {
        if (!t.albumId) t.albumId = normAlbum.id;
        if (!t.artistId && normAlbum.artistId) t.artistId = normAlbum.artistId;
        if (!t.image && normAlbum.image) t.image = normAlbum.image;
      });
      const entry = {
        album: normAlbum,
        tracks: tracksObjs,
        catalogTracks: cached?.catalogTracks || null,
        syncedAt: Date.now()
      };
      amAlbumCache.set(key, entry);
      diskCacheSet('alb_' + key, entry);
      onProgress(1);
      refreshAppleFavorites(tracksObjs, forceRefresh);
      if (page === 'albumDetail' && activeDetail && activeDetail.id === key) {
        activeDetail.album = normAlbum;
        activeDetail.ids = ids;
        activeDetail.syncedAt = entry.syncedAt;
        activeDetail.loading = false;
        activeDetail.syncing = false;
        render();
      }
      if (forceRefresh) note('Album synchronized');
    } catch (e) {
      if (page === 'albumDetail' && activeDetail && activeDetail.id === key) {
        activeDetail.loading = false;
        activeDetail.syncing = false;
        render();
      }
      if (!cached && !dedupLocal.length) note(e.message);
    }
  });
}

async function loadFullCatalogAlbum() {
  if (!activeDetail || activeDetail.kind !== 'albumDetail' || !connected || activeDetail.loadingFull) return;
  const alb = activeDetail.album;
  activeDetail.loadingFull = true;
  render();
  try {
    const sf = effectiveStorefront();
    let catId = alb.catalogId;
    if (!catId) {
      // Resolve via a track's catalog album relationship or catalog search
      const firstWithSong = activeDetail.ids.map(id => db.get(id)).find(t => t && t.song);
      if (firstWithSong) {
        const r = await getApple('/v1/catalog/' + sf + '/songs/' + encodeURIComponent(firstWithSong.song) + '/albums?limit=1').catch(() => null);
        catId = r?.data?.[0]?.id || '';
      }
      if (!catId) {
        const sr = await getApple('/v1/catalog/' + sf + '/search?types=albums&limit=5&term=' + encodeURIComponent((alb.artist || '') + ' ' + alb.title));
        catId = sr?.results?.albums?.data?.[0]?.id || '';
      }
    }
    if (!catId) throw Error('Could not find complete album in Apple Music catalog.');
    const resp = await getApple('/v1/catalog/' + sf + '/albums/' + encodeURIComponent(catId) + '?include=artists');
    const res = resp?.data?.[0];
    if (!res) throw Error('Complete album unavailable in your storefront.');
    const fullAlbum = normalizeAppleAlbum(res, false);
    let trackItems = res.relationships?.tracks?.data || [];
    if (res.relationships?.tracks?.next) trackItems = trackItems.concat(await pages(res.relationships.tracks.next, 15));
    const catIds = importAM(trackItems, false);
    const catTracks = catIds.map(id => db.get(id)).filter(Boolean);
    const cached = amAlbumCache.get(activeDetail.id) || { album: alb, tracks: activeDetail.ids.map(id => db.get(id)).filter(Boolean), syncedAt: Date.now() };
    cached.album = Object.assign({}, cached.album, {
      catalogId: catId,
      recordLabel: cached.album.recordLabel || fullAlbum.recordLabel,
      copyright: cached.album.copyright || fullAlbum.copyright,
      notes: cached.album.notes || fullAlbum.notes,
      audioTraits: cached.album.audioTraits?.length ? cached.album.audioTraits : fullAlbum.audioTraits,
      artistId: cached.album.artistId || fullAlbum.artistId
    });
    cached.catalogTracks = catTracks;
    amAlbumCache.set(activeDetail.id, cached);
    diskCacheSet('alb_' + activeDetail.id, cached);
    activeDetail.album = cached.album;
    activeDetail.catalogIds = catIds;
    activeDetail.loadingFull = false;
    render();
    note('Loaded complete album · ' + catTracks.length + ' tracks');
  } catch (e) {
    if (activeDetail && activeDetail.kind === 'albumDetail') { activeDetail.loadingFull = false; render(); }
    note(e.message);
  }
}

async function openAlbumForTrack(t) {
  if (!t) return;
  if (typeof closeNowPlaying === 'function') closeNowPlaying();
  if (t.albumId) {
    const existing = amAlbums.find(x => x.id === t.albumId || x.catalogId === t.albumId);
    if (existing) return openAlbumDetail(existing);
    return openAlbumDetail({ id: t.albumId, title: t.album, artist: t.artist, image: t.image || '', isLibrary: String(t.albumId).startsWith('l.') });
  }
  const byTitle = amAlbums.find(x => x.title.toLowerCase() === (t.album || '').toLowerCase());
  if (byTitle) return openAlbumDetail(byTitle);
  if (connected && t.song) {
    note('Opening album…');
    try {
      const sf = effectiveStorefront();
      const r = await getApple('/v1/catalog/' + sf + '/songs/' + encodeURIComponent(t.song) + '/albums?limit=1');
      if (r?.data?.[0]) return openAlbumDetail(normalizeAppleAlbum(r.data[0], false));
    } catch {}
  }
  openAlbumDetail({ id: 'local:' + (t.album || 'Unknown album'), title: t.album || 'Unknown album', artist: t.artist || '', image: t.image || '', isLocalOnly: true });
}

// ---- Takt-Style Artist Detail View Loader (Requirement #7) ----
async function openArtistDetail(artistObjOrName, forceRefresh = false) {
  if (typeof closeNowPlaying === 'function') closeNowPlaying();
  let artist = typeof artistObjOrName === 'string'
    ? amArtists.find(x => x.name.toLowerCase() === artistObjOrName.toLowerCase()) || { id: '', name: artistObjOrName }
    : Object.assign({}, artistObjOrName);
  const artistName = artist.name || 'Unknown Artist';
  const key = artist.id || ('name:' + artistName.toLowerCase());

  // Instant library tracks & albums by this artist (works 100% offline!)
  const localSongs = deduplicateTracks([...db.values()].filter(t =>
    t.artist && t.artist.toLowerCase().includes(artistName.toLowerCase())
  ));
  const localAlbumMap = new Map();
  for (const t of localSongs) {
    if (!t.album) continue;
    const k = t.album.toLowerCase();
    if (!localAlbumMap.has(k)) {
      const libAlb = amAlbums.find(aItem => aItem.title.toLowerCase() === k);
      localAlbumMap.set(k, libAlb || { id: t.albumId || ('local:' + t.album), title: t.album, artist: t.artist, image: t.image || '', isLocalOnly: !t.albumId });
    }
  }

  let cached = amArtistCache.get(key) || amArtistCache.get('name:' + artistName.toLowerCase());
  if (!cached) {
    const disk = await diskCacheGet('art_' + key);
    if (disk) {
      try {
        const parsed = JSON.parse(disk);
        if (parsed && parsed.artist) {
          for (const t of (parsed.topSongs || [])) if (t && t.id) db.set(t.id, t);
          cached = parsed;
          amArtistCache.set(key, cached);
        }
      } catch {}
    }
  }

  activeDetail = {
    kind: 'artistDetail',
    id: cached?.artist?.id || key,
    artist: Object.assign({ name: artistName, image: localSongs.find(t => t.image)?.image || '', genres: [], bio: '', origin: '', bornOrFormed: '' }, artist, cached?.artist || {}),
    topSongIds: cached?.topSongs ? cached.topSongs.map(t => t.id) : [],
    albums: cached?.albums?.length ? cached.albums : [...localAlbumMap.values()],
    localSongIds: localSongs.map(t => t.id),
    showAllTop: false,
    showAllSongs: false,
    allSongIds: [],
    allSongsOffset: 0,
    allSongsHasMore: true,
    allSongsLoading: false,
    bioExpanded: false,
    syncedAt: cached?.syncedAt || 0,
    loading: !cached && !localSongs.length && connected,
    syncing: forceRefresh
  };
  go('artistDetail', activeDetail.id);

  if (!connected) return;
  const shouldFetch = forceRefresh || !cached || !isCacheFresh(cached.syncedAt);
  if (!shouldFetch) return;

  return startSyncTask('art:' + key, 'Synchronizing ' + artistName, async onProgress => {
    activeDetail.syncing = true;
    if (!cached) render();
    try {
      onProgress(0.2);
      const sf = effectiveStorefront();
      let catalogId = (artist.id && /^\d+$/.test(String(artist.id))) ? String(artist.id) : '';
      if (!catalogId) {
        const songTrack = localSongs.find(t => t.song);
        if (songTrack) {
          const sr = await getApple('/v1/catalog/' + sf + '/songs/' + encodeURIComponent(songTrack.song) + '/artists?limit=5').catch(() => null);
          const hit = (sr?.data || []).find(ar => (ar.attributes?.name || '').toLowerCase() === artistName.toLowerCase()) || sr?.data?.[0];
          if (hit?.id) catalogId = hit.id;
        }
        if (!catalogId) {
          const sr = await getApple('/v1/catalog/' + sf + '/search?types=artists&limit=5&term=' + encodeURIComponent(artistName));
          const hit = (sr?.results?.artists?.data || []).find(ar => (ar.attributes?.name || '').toLowerCase() === artistName.toLowerCase()) || sr?.results?.artists?.data?.[0];
          if (hit?.id) catalogId = hit.id;
        }
      }
      if (!catalogId) {
        if (page === 'artistDetail' && activeDetail) { activeDetail.loading = false; activeDetail.syncing = false; render(); }
        return;
      }
      onProgress(0.55);
      const [artResp, topResp] = await Promise.all([
        getApple('/v1/catalog/' + sf + '/artists/' + encodeURIComponent(catalogId) + '?include=albums&extend=artistBio,bornOrFormed,origin')
          .catch(() => getApple('/v1/catalog/' + sf + '/artists/' + encodeURIComponent(catalogId) + '?include=albums')),
        getApple('/v1/catalog/' + sf + '/artists/' + encodeURIComponent(catalogId) + '/view/top-songs?limit=25').catch(() => ({ data: [] }))
      ]);
      onProgress(0.88);
      const artRes = artResp?.data?.[0];
      const normArtist = artRes ? normalizeAppleArtist(artRes, false) : Object.assign({}, activeDetail.artist, { id: catalogId });
      if (cached?.artist?.image) normArtist.image = keepSimilarArtwork(cached.artist.image, normArtist.image);
      const topIds = importAM(topResp?.data || [], false);
      const topObjs = topIds.map(id => db.get(id)).filter(Boolean);
      const albumsList = (artRes?.relationships?.albums?.data || []).map(x => normalizeAppleAlbum(x, false)).filter(Boolean);
      albumsList.sort((x, y) => String(y.releaseDate || '').localeCompare(String(x.releaseDate || '')));

      const entry = {
        artist: normArtist,
        topSongs: topObjs,
        albums: albumsList,
        syncedAt: Date.now()
      };
      amArtistCache.set(catalogId, entry);
      amArtistCache.set('name:' + normArtist.name.toLowerCase(), entry);
      diskCacheSet('art_' + catalogId, entry);
      diskCacheSet('art_name:' + normArtist.name.toLowerCase(), entry);
      onProgress(1);
      refreshAppleFavorites(topObjs, false);

      if (page === 'artistDetail' && activeDetail && (activeDetail.id === key || activeDetail.id === catalogId || activeDetail.artist.name.toLowerCase() === normArtist.name.toLowerCase())) {
        activeDetail.id = catalogId;
        activeDetail.artist = normArtist;
        activeDetail.topSongIds = topIds;
        activeDetail.albums = albumsList.length ? albumsList : activeDetail.albums;
        activeDetail.syncedAt = entry.syncedAt;
        activeDetail.loading = false;
        activeDetail.syncing = false;
        render();
      }
      if (forceRefresh) note('Artist synchronized');
    } catch (e) {
      if (page === 'artistDetail' && activeDetail) { activeDetail.loading = false; activeDetail.syncing = false; render(); }
    }
  });
}

async function loadArtistAllSongs(reset = false) {
  if (!activeDetail || activeDetail.kind !== 'artistDetail' || !connected || activeDetail.allSongsLoading) return;
  const id = activeDetail.artist?.id;
  if (!id || !/^\d+$/.test(String(id))) return;
  activeDetail.showAllSongs = true;
  if (reset) { activeDetail.allSongIds = []; activeDetail.allSongsOffset = 0; activeDetail.allSongsHasMore = true; }
  activeDetail.allSongsLoading = true;
  render();
  try {
    const sf = effectiveStorefront();
    const r = await getApple('/v1/catalog/' + sf + '/artists/' + encodeURIComponent(id) + '/songs?limit=100&offset=' + activeDetail.allSongsOffset);
    const ids = importAM(r?.data || [], false);
    activeDetail.allSongIds = activeDetail.allSongIds.concat(ids);
    activeDetail.allSongsOffset += (r?.data?.length || 0);
    activeDetail.allSongsHasMore = !!r?.next;
  } catch (e) {
    note(e.message);
  } finally {
    if (activeDetail && activeDetail.kind === 'artistDetail') { activeDetail.allSongsLoading = false; render(); }
  }
}

async function openArtistForTrack(t) {
  if (!t || !t.artist || t.artist.toLowerCase() === 'unknown artist') return;
  if (t.artistId) return openArtistDetail({ id: t.artistId, name: t.artist });
  return openArtistDetail(t.artist);
}

// ---- Multi-Section Apple Music Search (Songs, Albums, Artists, Playlists) ----
async function searchAM(q) {
  const term = String(q || '').trim();
  if (!term) return;
  if (!connected) { note('Connect Apple Music in Settings or Apple Music page to search the catalog.'); go('apple'); return; }
  searchState = { query: term, songs: [], albums: [], artists: [], playlists: [], loading: true };
  go('amsearch', term);
  try {
    const sf = effectiveStorefront();
    const r = await getApple('/v1/catalog/' + sf + '/search?types=songs,albums,artists,playlists&limit=15&term=' + encodeURIComponent(term));
    const res = r?.results || {};
    searchState = {
      query: term,
      songs: importAM(res.songs?.data || [], false),
      albums: (res.albums?.data || []).map(x => normalizeAppleAlbum(x, false)).filter(Boolean),
      artists: (res.artists?.data || []).map(x => normalizeAppleArtist(x, false)).filter(Boolean),
      playlists: (res.playlists?.data || []),
      loading: false
    };
    refreshAppleFavorites(searchState.songs.map(id => db.get(id)).filter(Boolean), false);
    if (page === 'amsearch') render();
  } catch (e) {
    searchState.loading = false;
    if (page === 'amsearch') render();
    note(e.message);
  }
}

// ---- Synced Lyrics Fetcher (Apple TTML + LRCLIB + Local .lrc + Disk Cache) ----
function parseLocalLyrics(text) {
  if (!text) return null;
  const lines = [];
  const regex = /\[(\d{1,3}):(\d{2})(?:[.:](\d{1,3}))?\]/g;
  for (const raw of text.split(/\r?\n/)) {
    const matches = [...raw.matchAll(regex)];
    if (!matches.length) continue;
    const clean = raw.replace(regex, '').trim();
    if (!clean) continue;
    for (const m of matches) {
      const min = +m[1], sec = +m[2], frac = m[3] || '';
      const ms = frac.length === 1 ? +frac * 100 : frac.length === 2 ? +frac * 10 : frac.length >= 3 ? +frac.slice(0, 3) : 0;
      lines.push({ startMs: min * 60000 + sec * 1000 + ms, endMs: -1, text: clean });
    }
  }
  if (lines.length) {
    lines.sort((x, y) => x.startMs - y.startMs);
    return { lines, isSynced: true, source: 'Local LRC' };
  }
  const plain = text.split(/\r?\n/).map(s => s.trim()).filter(Boolean).map(s => ({ startMs: -1, endMs: -1, text: s }));
  return plain.length ? { lines: plain, isSynced: false, source: 'Embedded tags' } : null;
}
function fetchLyricsForTrack(t) {
  return new Promise(resolve => {
    if (!t) return resolve(null);
    const key = t.song || t.id;
    if (lyricsCache.has(key)) return resolve(lyricsCache.get(key));
    if (t.lyrics) {
      const local = parseLocalLyrics(t.lyrics);
      if (local) { lyricsCache.set(key, local); return resolve(local); }
    }
    const id = 'lyr' + (++requestId);
    lyricsPending.set(id, data => {
      if (data && Array.isArray(data.lines) && data.lines.length) {
        lyricsCache.set(key, data);
        resolve(data);
      } else {
        resolve(null);
      }
    });
    am('lyrics', {
      id,
      trackKey: key,
      song: t.song || '',
      storefront: effectiveStorefront(),
      title: t.title || '',
      artist: t.artist || '',
      album: t.album || '',
      seconds: t.seconds || 0
    });
    setTimeout(() => { if (lyricsPending.delete(id)) resolve(null); }, 18000);
  });
}

// ---- Download Actions ----
async function resolveCatalog(t) {
  if (!t) return '';
  if (t.song) { t.song = canonicalCatalogId(t.song); return t.song; }
  if (t.id.startsWith('am_i.') && connected) {
    try {
      const r = await getApple('/v1/me/library/songs/' + encodeURIComponent(t.id.slice(3)) + '?include=catalog');
      const row = r.data?.[0];
      t.song = canonicalCatalogId(row?.relationships?.catalog?.data?.[0]?.id || row?.attributes?.playParams?.catalogId || '');
    } catch {}
  }
  return t.song || '';
}
function catalogAliasMap() {
  if (!S.catalogAliases || typeof S.catalogAliases !== 'object' || Array.isArray(S.catalogAliases)) S.catalogAliases = {};
  return S.catalogAliases;
}
function canonicalCatalogId(value) {
  let current = String(value || '').trim();
  if (!current) return '';
  const aliases = catalogAliasMap();
  for (let depth = 0; depth < 8; depth++) {
    const next = String(aliases[current] || '').trim();
    if (!next || next === current) break;
    current = next;
  }
  return current;
}
function remapCatalogSong(oldId, newId) {
  const from = String(oldId || '').trim();
  const to = String(newId || '').trim();
  if (!from || !to || from === to || canonicalCatalogId(to) === from) return false;
  catalogAliasMap()[from] = to;
  for (const t of db.values()) if (t && String(t.song || '') === from) t.song = to;
  for (const list of amLists) {
    if (list && Array.isArray(list._songIds)) list._songIds = list._songIds.map(id => String(id) === from ? to : id);
  }
  for (const entry of amPlaylistCache.values()) {
    if (!entry || !Array.isArray(entry.tracks)) continue;
    for (const t of entry.tracks) if (t && String(t.song || '') === from) t.song = to;
  }
  save();
  saveAppleCache();
  return true;
}
function catalogMatchText(value) {
  return String(value || '').normalize('NFKD').replace(/\p{M}+/gu, '').toLowerCase()
    .replace(/&/g, ' and ').replace(/\b(?:feat|ft|featuring)\b\.?/g, ' ')
    .replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
}
function pickMovedCatalogReplacement(track, candidates) {
  const oldId = String(track?.song || '').trim();
  const title = catalogMatchText(track?.title);
  const artist = catalogMatchText(track?.artist);
  const album = catalogMatchText(track?.album);
  const seconds = Number(track?.seconds) || 0;
  if (!title || !artist) return '';
  let bestId = '', bestScore = -Infinity;
  for (const item of candidates || []) {
    if (!item || !item.id) continue;
    const id = String(item.id);
    if (id === oldId) continue;
    if (catalogMatchText(item.title) !== title || catalogMatchText(item.artist) !== artist) continue;
    const itemSeconds = Number(item.seconds) || 0;
    const diff = seconds > 0 && itemSeconds > 0 ? Math.abs(seconds - itemSeconds) : null;
    const sameAlbum = !!album && catalogMatchText(item.album) === album;
    if (diff !== null && diff > 3) continue;
    if (diff === null && !sameAlbum) continue;
    let score = 0;
    if (diff !== null) score += 100 - Math.min(100, Math.round(diff * 10));
    if (sameAlbum) score += 50;
    if (!!item.explicit === !!track.explicit) score += 5;
    if (score > bestScore) { bestId = id; bestScore = score; }
  }
  return bestId;
}
async function findMovedCatalogId(t, failedSong) {
  if (!connected || !t || !t.title || !t.artist) return '';
  const storefront = effectiveStorefront();
  const term = (String(t.title) + ' ' + String(t.artist)).trim().slice(0, 240);
  try {
    const r = await getApple('/v1/catalog/' + encodeURIComponent(storefront) + '/search?types=songs&limit=15&term=' + encodeURIComponent(term));
    const rows = (r?.results?.songs?.data || []).map(item => {
      const a = item?.attributes || {};
      return {
        id: String(item?.id || ''), title: a.name || '', artist: a.artistName || '', album: a.albumName || '',
        seconds: (Number(a.durationInMillis) || 0) / 1000, explicit: a.contentRating === 'explicit'
      };
    });
    return pickMovedCatalogReplacement(Object.assign({}, t, { song: failedSong }), rows);
  } catch { return ''; }
}
function isMovedCatalogError(text) {
  return /(?:\bHTTP\s*404\b|\(404\)|has no song\b|not found)/i.test(String(text || ''));
}
async function retryMovedCatalogDownload(trackId, failedSong, quality, originalError) {
  const waiting = downloads[failedSong];
  if (!waiting || waiting.state !== 'queued') return;
  const t = db.get(trackId);
  let replacement = '';
  if (t) { try { replacement = await findMovedCatalogId(t, failedSong); } catch {} }
  if (!downloads[failedSong] || downloads[failedSong].state !== 'queued') return;
  if (!replacement || !remapCatalogSong(failedSong, replacement)) {
    if (downloads[failedSong]) {
      downloads[failedSong].state = 'error';
      downloads[failedSong].text = (originalError || 'HTTP 404') + ' · No matching current Apple catalog release was found.';
    }
    note('Download failed: ' + ((downloads[failedSong] && downloads[failedSong].text) || originalError || 'HTTP 404'), 7000);
    if (page !== 'settings') render();
    return;
  }
  delete downloads[failedSong];
  note('Apple moved this release — retrying with the current catalog entry.', 5000);
  if (page !== 'settings') render();
  await downloadSong(trackId, quality || 'lossless', { catalogRetried: true });
}
async function downloadSong(id, quality = S.downloadQuality || 'lossless', options = {}) {
  const t = db.get(id);
  if (!t) return;
  if (!native.available) { note('VelluneHelper.exe is missing from the app folder.'); return; }
  if (!native.signedIn) { note('Sign in to Native FairPlay to download lossless music.'); nativeSignIn(); return; }
  if (quality !== 'lossless' && quality !== 'hires') quality = 'lossless';
  const song = await resolveCatalog(t);
  if (!song) { note('No Apple catalog match is available for this track.'); return; }
  if (downloadedBySong.has(String(song))) { note(t.title + ' is already downloaded.'); return; }
  if (downloads[song]?.state === 'downloading' || downloads[song]?.state === 'queued') return note('Already downloading ' + t.title);
  downloads[song] = Object.assign(downloads[song] || {}, {
    state: 'queued', id: song, title: t.title, quality, text: '',
    trackId: id, catalogRetried: !!options.catalogRetried
  });
  am('nativeDownload', {
    song: String(song), quality,
    meta: { title: t.title, artist: t.artist, album: t.album, seconds: t.seconds, image: t.image || '', artistId: t.artistId || '', albumId: t.albumId || '' }
  });
  render();
}
async function downloadCollection(rows, label = 'tracks') {
  if (!native.available) { note('VelluneHelper.exe is missing from the app folder.'); return; }
  if (!native.signedIn) { note('Sign in to Native FairPlay to download lossless music.'); nativeSignIn(); return; }
  const q = S.downloadQuality || 'lossless';
  const missing = (rows || []).filter(t => t && t.apple && getTrackDownloadState(t).state === 'none');
  if (!missing.length) { note('All ' + label + ' are already downloaded.'); return; }
  note('Queueing ' + missing.length + ' ' + label + ' for ' + (qualityNames[q] || q) + ' download…');
  for (const t of missing) {
    await downloadSong(t.id, q);
  }
}
function deduplicateTracks(rows) {
  const dlSongs = new Set([...db.values()].filter(t => t.nativeLocal && t.song).map(t => String(t.song)));
  const out = [], seen = new Set();
  for (const t of rows) {
    if (!t) continue;
    if (t.apple && t.song && dlSongs.has(String(t.song))) continue;
    const key = t.id;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(t);
  }
  return out;
}

// ---- Native FairPlay Auth Modals ----
function setupAM(force = false) { am('connect', force ? { forceLogin: true } : {}); }
function nativeSignIn(error = '') {
  modal('Native FairPlay sign-in',
    '<p>Sign in with your Apple ID to enable on-device FairPlay ALAC playback and offline downloads. Two-factor authentication is supported; your password is never stored.</p>' +
    (error ? '<p style="color:#ff9e92">' + esc(error) + '</p>' : '') +
    '<form id="nativeSignInForm">' +
    '<input id="appleId" type="email" required autocomplete="username" placeholder="Apple ID (email)">' +
    '<input id="applePassword" type="password" required autocomplete="current-password" placeholder="Apple ID password">' +
    '<div class="line"><button class="primary">Continue</button><button type="button" class="secondary" onclick="$(\'modal\').close()">Cancel</button></div>' +
    '</form>', 'nativeSignIn');
  $('nativeSignInForm').onsubmit = e => {
    e.preventDefault();
    const u = $('appleId').value.trim(), p = $('applePassword').value;
    $('applePassword').value = '';
    if (!u || !p) return;
    $('modal').close();
    note('Contacting Apple…');
    am('nativeLogin', { username: u, password: p });
  };
  $('appleId').focus();
}
function nativeCode(resent = false) {
  modal('Two-factor authentication',
    '<p>' + (resent ? 'A new verification code was requested. ' : '') + 'Enter the 6-digit code sent to your trusted Apple devices.</p>' +
    '<form id="nativeCodeForm">' +
    '<input id="appleCode" required inputmode="numeric" autocomplete="one-time-code" maxlength="8" placeholder="6-digit code">' +
    '<div class="line"><button class="primary">Verify</button><button type="button" class="secondary" onclick="am(\'nativeLoginResend\')">Resend code</button><button type="button" onclick="nativeLoginCancel()">Cancel</button></div>' +
    '</form>', 'nativeCode');
  $('nativeCodeForm').onsubmit = e => {
    e.preventDefault();
    const code = $('appleCode').value.trim();
    if (!code) return;
    $('modal').close();
    note('Verifying with Apple…');
    am('nativeLoginCode', { code });
  };
  $('appleCode').focus();
}
function nativeLoginCancel() { $('modal').close(); am('nativeLoginCancel'); }
function nativeLogout() {
  if (Object.values(downloads).some(d => d.state === 'downloading' || d.state === 'queued')) {
    note('Wait for downloads to finish before signing out.'); return;
  }
  if (isAM()) { serial++; am('stop'); }
  native.signedIn = false; native.name = ''; native.region = '';
  am('nativeLogout');
  render(); player();
}

// ---- Quality Inspector Modal (Takt-Style Signal Path Cards) ----
function qualityBadgeShort() {
  const t = track();
  if (!t) return '';
  const q = remote.quality;
  if (q && q.path) {
    const src = q.source || {};
    if ((src.codec || '').toLowerCase() === 'alac' && src.sampleRate) {
      return 'ALAC ' + (src.bitDepth || 16) + '-bit / ' + (src.sampleRate / 1000).toFixed(src.sampleRate % 1000 ? 1 : 0) + ' kHz';
    }
    return qualityNames[q.path.quality] || q.path.quality || 'Native';
  }
  const dl = getDownloadedTrack(t);
  if (dl) return formatDownloadQualityTag(dl);
  if (t.apple) return qualityNames[effectiveQuality()] || 'Apple Music';
  return 'Local Audio';
}
function openQualityInspector() {
  const t = track();
  const q = remote.quality;
  const p = q?.path || null, src = q?.source || {}, out = q?.output || {};
  const dl = getDownloadedTrack(t);
  let html = '';

  html += '<div class="q-card"><div class="q-card-title">Playback stream</div>';
  if (p) {
    html += '<div class="kv-row"><span>Format</span><span>' + esc(qualityTag(p.quality, src.sampleRate, src.bitDepth, src.codec)) + '</span></div>';
    if (src.sampleRate) html += '<div class="kv-row"><span>Sample rate</span><span>' + (src.sampleRate / 1000).toFixed(src.sampleRate % 1000 ? 1 : 0) + ' kHz</span></div>';
    if (src.bitDepth) html += '<div class="kv-row"><span>Bit depth</span><span>' + src.bitDepth + '-bit</span></div>';
    if (p.requestedQuality && p.requestedQuality !== p.quality) {
      html += '<div class="kv-row"><span>Requested</span><span>' + esc(qualityNames[p.requestedQuality] || p.requestedQuality) + '</span></div>';
    }
  } else if (dl) {
    html += '<div class="kv-row"><span>Offline file</span><span>' + esc(formatDownloadQualityTag(dl)) + '</span></div>';
    if (dl.bytes) html += '<div class="kv-row"><span>File size</span><span>' + esc(formatBytes(dl.bytes)) + '</span></div>';
  } else if (t) {
    html += '<div class="kv-row"><span>Source</span><span>' + (t.apple ? 'Apple Music (' + esc(qualityNames[effectiveQuality()]) + ')' : 'Local library file') + '</span></div>';
  } else {
    html += '<p class="muted">Play a song to inspect the active signal path.</p>';
  }
  html += '</div>';

  html += '<div class="q-card"><div class="q-card-title">Output &amp; DSP</div>';
  if (out && out.format) {
    html += '<div class="kv-row"><span>Audio engine</span><span>' + esc((out.backend || 'WASAPI') + (out.exclusive ? ' · Exclusive' : ' · Shared')) + '</span></div>';
    html += '<div class="kv-row"><span>Output format</span><span>' + esc(out.format + ' · ' + (out.sampleRate || out.hardwareRate || 0) + ' Hz') + '</span></div>';
    html += '<div class="kv-row"><span>Bit-perfect</span><span>' + (out.bitPerfect ? 'Active (100% digital volume)' : 'No' + (p?.resampled ? ' · Resampled' : '')) + '</span></div>';
  } else {
    html += '<div class="kv-row"><span>Output</span><span>' + (t?.apple || t?.nativeLocal ? 'Native WASAPI' : 'Web Audio (Shared)') + '</span></div>';
  }
  html += '<div class="kv-row"><span>Sound engine</span><span>' + esc(out?.bitPerfect ? 'Bypassed (Bit-perfect)' : soundSummary()) + '</span></div>';
  html += '</div>';

  html += '<div class="line" style="margin-top:12px">' +
    btn('eq', 'Open Audio & Sound Settings', "$('modal').close();if(typeof closeNowPlaying==='function')closeNowPlaying();openSettings('audio')", 'primary', 'Audio & Sound Settings') +
    '<div class="spacer"></div><button class="secondary" onclick="$(\'modal\').close()">Close</button></div>';
  modal('Audio Quality & Signal Path', html, 'qualityInspector');
}

// ---- Takt-Style Settings Screen (Requirement #1) ----
function openSettings(tab = settingsTab) {
  settingsTab = tab || 'account';
  if (settingsTab === 'storage') send('cacheStats');
  if (settingsTab === 'audio' && native.signedIn && nativeDevices === null) am('nativeDevices');
  if (settingsTab === 'account' && configured && !accountInfo.checking && accountInfo.subscriptionActive === null) {
    accountInfo.checking = true;
    am('accountInfo');
  }
  go('settings');
}
function soundRange(section, key, label, value, min, max, unit = '') {
  return '<div class="soundSlider"><div class="line"><span>' + esc(label) + '</span><div class="spacer"></div><output>' + esc(Math.round(value) + unit) + '</output></div>' +
    '<input type="range" aria-label="' + esc(label) + '" min="' + min + '" max="' + max + '" value="' + value + '" data-unit="' + esc(unit) + '" ' +
    'style="--pct:' + ((value - min) / (max - min) * 100) + '%" oninput="setSoundValue(\'' + section + '\',\'' + key + '\',this.value,this)" onchange="save();player()"></div>';
}
function soundBandRange(section, index, label, value, min, max) {
  return '<div class="soundSlider"><div class="line"><span>' + esc(label) + '</span><div class="spacer"></div><output>' + esc(Math.round(value) + ' dB') + '</output></div>' +
    '<input type="range" aria-label="' + esc(label) + '" min="' + min + '" max="' + max + '" value="' + value + '" data-unit=" dB" ' +
    'style="--pct:' + ((value - min) / (max - min) * 100) + '%" oninput="setSoundBand(\'' + section + '\',' + index + ',this.value,this)" onchange="save();player()"></div>';
}
function setSoundMode(mode) { const d = ensureSound(); d.mode = mode === 'aurora' ? 'aurora' : 'classic'; d.enabled = true; save(); applySound(); if (page === 'settings') render(); player(); }
function toggleSound() { const d = ensureSound(); d.enabled = !d.enabled; save(); applySound(); if (page === 'settings') render(); player(); }
function toggleCompareDry() { const d = ensureSound(); d.compareDry = !d.compareDry; save(); applySound(); if (page === 'settings') render(); player(); }
function setClassicPreset(preset) { const d = ensureSound(); if (!SOUND_CLASSIC_PRESETS[preset]) return; d.mode = 'classic'; d.classic.preset = preset; d.enabled = true; save(); applySound(); if (page === 'settings') render(); player(); }
function setAuroraStyle(style) {
  const d = ensureSound(); if (!SOUND_AURORA_STYLES[style]) return;
  d.mode = 'aurora'; d.aurora.style = style;
  if (style !== 'custom') {
    const s = SOUND_AURORA_STYLES[style];
    Object.assign(d.aurora, { intensity: s.intensity, bass: s.bass, presence: s.presence, width: s.width, detail: s.detail });
  }
  d.enabled = true; save(); applySound(); if (page === 'settings') render(); player();
}
function formatBandHz(hz) { return hz >= 1000 ? (hz / 1000) + 'k' : String(hz); }
function setSoundBandValue(section, index, val) {
  const d = ensureSound();
  const lo = section === 'aurora' ? -9 : -10;
  const hi = section === 'aurora' ? 9 : 10;
  const rounded = Math.round(clamp(val, lo, hi));
  if (d[section].eq[index] === rounded) return;
  d[section].eq[index] = rounded;
  if (section === 'aurora' && d.aurora.style !== 'original') d.aurora.style = 'custom';
  d.enabled = true;
  applySound();
  updateEqFaderVisual(section, index, rounded, lo, hi);
  drawEqResponseGraph();
  player();
}
function updateEqFaderVisual(section, index, val, lo, hi) {
  const col = document.querySelector('.eq-col[data-sec="' + section + '"][data-idx="' + index + '"]');
  if (!col) return;
  const dbEl = col.querySelector('.eq-db');
  const fillEl = col.querySelector('.eq-fill');
  const thumbEl = col.querySelector('.eq-thumb');
  const pct = ((val - lo) / (hi - lo)) * 100; // 0 = bottom (-9), 50 = center (0), 100 = top (+9)
  if (dbEl) {
    dbEl.textContent = (val > 0 ? '+' : '') + val;
    dbEl.classList.toggle('nonzero', val !== 0);
  }
  if (fillEl) {
    if (val >= 0) {
      fillEl.style.bottom = '50%';
      fillEl.style.top = (100 - pct) + '%';
    } else {
      fillEl.style.top = '50%';
      fillEl.style.bottom = pct + '%';
    }
  }
  if (thumbEl) thumbEl.style.bottom = 'calc(' + pct + '% - 8px)';
}
function startEqFaderDrag(e, section, index, lo, hi) {
  e.preventDefault();
  const trackEl = e.currentTarget;
  const applyPointer = ev => {
    const rect = trackEl.getBoundingClientRect();
    const frac = clamp(1 - (ev.clientY - rect.top) / rect.height, 0, 1);
    setSoundBandValue(section, index, lo + frac * (hi - lo));
  };
  applyPointer(e);
  const onMove = ev => applyPointer(ev);
  const onUp = () => {
    window.removeEventListener('pointermove', onMove);
    window.removeEventListener('pointerup', onUp);
    save();
  };
  window.addEventListener('pointermove', onMove);
  window.addEventListener('pointerup', onUp);
}
function eqFaderHtml(section, index, hz, val, lo, hi) {
  const pct = ((val - lo) / (hi - lo)) * 100;
  const fillStyle = val >= 0
    ? 'bottom:50%;top:' + (100 - pct).toFixed(1) + '%'
    : 'top:50%;bottom:' + pct.toFixed(1) + '%';
  return '<div class="eq-col" data-sec="' + section + '" data-idx="' + index + '">' +
    '<span class="eq-db' + (val !== 0 ? ' nonzero' : '') + '">' + (val > 0 ? '+' : '') + Math.round(val) + '</span>' +
    '<div class="eq-fader-track" title="Drag to adjust · Double-click to reset to 0 dB" ' +
      'onpointerdown="startEqFaderDrag(event,\'' + section + '\',' + index + ',' + lo + ',' + hi + ')" ' +
      'ondblclick="setSoundBandValue(\'' + section + '\',' + index + ',0);save()">' +
      '<div class="eq-rail"></div>' +
      '<div class="eq-zero-tick"></div>' +
      '<div class="eq-fill" style="' + fillStyle + '"></div>' +
      '<div class="eq-thumb" style="bottom:calc(' + pct.toFixed(1) + '% - 8px)"></div>' +
    '</div>' +
    '<span class="eq-hz">' + esc(formatBandHz(hz)) + '</span>' +
    '</div>';
}
function resetEqBands(section) {
  const d = ensureSound();
  d[section].eq = d[section].eq.map(() => 0);
  save(); applySound(); if (page === 'settings') render(); player();
}
function resetSoundEngine() {
  const d = ensureSound();
  const fresh = newSoundSettings();
  if (d.mode === 'aurora') d.aurora = fresh.aurora;
  else d.classic = fresh.classic;
  save(); applySound(); if (page === 'settings') render(); player();
}
function drawEqResponseGraph() {
  const cv = $('eqResponseCanvas');
  if (!cv) return;
  const rect = cv.getBoundingClientRect();
  const w = Math.max(200, Math.round(rect.width || 560)), h = Math.max(96, Math.round(rect.height || 120));
  if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
  const g = cv.getContext('2d');
  g.clearRect(0, 0, w, h);

  const d = ensureSound();
  const isAurora = d.mode === 'aurora';
  const gains = isAurora ? auroraGains() : classicGains();
  const centers = isAurora ? SOUND_AURORA_BANDS : SOUND_CLASSIC_BANDS;
  const maxGain = Math.max(0, ...gains);
  const preamp = maxGain ? -(maxGain * (isAurora ? 0.7 : 1) + 0.2) : 0;
  const preampOut = $('eqPreampReadout');
  if (preampOut) preampOut.textContent = 'Preamp ' + preamp.toFixed(1) + ' dB';

  const padX = 12, padY = 12;
  const plotW = w - padX * 2, plotH = h - padY * 2;
  const midY = padY + plotH / 2;
  const scaleDb = 12;

  // Grid lines (+12, +6, 0, -6, -12 dB)
  for (let i = 0; i <= 4; i++) {
    const y = padY + (plotH * i) / 4;
    g.strokeStyle = i === 2 ? 'rgba(255,255,255,0.22)' : 'rgba(255,255,255,0.07)';
    g.lineWidth = i === 2 ? 1.5 : 1;
    g.beginPath(); g.moveTo(padX, y); g.lineTo(w - padX, y); g.stroke();
  }
  // Vertical frequency grid (20, 200, 2k, 20k)
  for (const hz of [20, 200, 2000, 20000]) {
    const x = padX + plotW * (Math.log10(hz / 20) / Math.log10(1000));
    g.strokeStyle = 'rgba(255,255,255,0.07)';
    g.lineWidth = 1;
    g.beginPath(); g.moveTo(x, padY); g.lineTo(x, h - padY); g.stroke();
  }

  // Smooth combined biquad magnitude curve across log frequency 20..20000 Hz
  const pts = [];
  const samples = 140;
  for (let i = 0; i <= samples; i++) {
    const frac = i / samples;
    const f = 20 * Math.pow(1000, frac);
    let dbSum = 0;
    for (let b = 0; b < centers.length; b++) {
      const gb = gains[b];
      if (!gb) continue;
      const q = isAurora ? 1.4 : (b === 0 || b === 4 ? 0.8 : 1.0);
      const ratio = f / centers[b];
      const dLog = Math.log2(ratio);
      const bell = 1 / (1 + Math.pow(dLog * q * 1.65, 2));
      dbSum += gb * bell;
    }
    const dbClamped = clamp(dbSum, -scaleDb, scaleDb);
    const x = padX + plotW * frac;
    const y = midY - (dbClamped / scaleDb) * (plotH / 2);
    pts.push([x, y]);
  }

  const accent = getComputedStyle(document.documentElement).getPropertyValue('--accent').trim() || '#ff7a6b';
  // Soft gradient fill under curve toward 0 dB centerline
  g.beginPath();
  g.moveTo(pts[0][0], midY);
  for (const [x, y] of pts) g.lineTo(x, y);
  g.lineTo(pts[pts.length - 1][0], midY);
  g.closePath();
  const fillGrad = g.createLinearGradient(0, padY, 0, h - padY);
  fillGrad.addColorStop(0, accent + '44');
  fillGrad.addColorStop(0.5, accent + '12');
  fillGrad.addColorStop(1, accent + '38');
  g.fillStyle = fillGrad;
  g.fill();

  // Crisp glowing curve stroke
  const strokeGrad = g.createLinearGradient(padX, 0, w - padX, 0);
  strokeGrad.addColorStop(0, accent);
  strokeGrad.addColorStop(1, '#c4b5fd');
  g.strokeStyle = strokeGrad;
  g.lineWidth = 2.5;
  g.lineJoin = 'round';
  g.beginPath();
  pts.forEach(([x, y], i) => { if (i === 0) g.moveTo(x, y); else g.lineTo(x, y); });
  g.stroke();
}

function setSoundValue(section, key, value, input) {
  const d = ensureSound(), min = +input.min, max = +input.max;
  d[section][key] = clamp(value, min, max);
  if (section === 'aurora' && d.aurora.style !== 'original') d.aurora.style = 'custom';
  d.enabled = true;
  const out = input.closest('.soundSlider')?.querySelector('output');
  if (out) out.textContent = Math.round(+value) + (input.dataset.unit || '');
  input.style.setProperty('--pct', ((+value - min) / (max - min) * 100) + '%');
  applySound(); drawEqResponseGraph(); player();
}
function setSoundBand(section, index, value, input) {
  const d = ensureSound(), min = +input.min, max = +input.max;
  d[section].eq[index] = clamp(value, min, max);
  if (section === 'aurora' && d.aurora.style !== 'original') d.aurora.style = 'custom';
  d.enabled = true;
  const out = input.closest('.soundSlider')?.querySelector('output');
  if (out) out.textContent = Math.round(+value) + ' dB';
  input.style.setProperty('--pct', ((+value - min) / (max - min) * 100) + '%');
  applySound(); drawEqResponseGraph(); player();
}
function chooseQuality(q) {
  if ((q === 'lossless' || q === 'hires') && !native.signedIn) { note('Sign in to Native FairPlay for lossless playback.'); nativeSignIn(); return; }
  S.quality = q; save(); if (page === 'settings') render(); player();
}
function chooseDownloadQuality(q) {
  if (!native.signedIn) { note('Sign in to Native FairPlay for lossless downloads.'); nativeSignIn(); return; }
  S.downloadQuality = q; save(); if (page === 'settings') render();
}
function setNativeDevice(id) { S.device = id || ''; save(); if (page === 'settings') render(); }
function toggleBitPerfect() { S.bitPerfect = !S.bitPerfect; save(); if (page === 'settings') render(); player(); }
function setUiOption(key, val) {
  ensureUiSettings();
  S.ui[key] = val;
  document.documentElement.dataset.accent = S.ui.accent || 'coral';
  save();
  if (typeof refreshMeshPreferences === 'function') refreshMeshPreferences();
  if (page === 'settings') render();
  player();
}
function toggleDownloadBadge() { S.showDownloadQualityBadge = !S.showDownloadQualityBadge; save(); render(); }

function renderSettingsHtml() {
  ensureUiSettings();
  const d = ensureSound();
  const cats = [
    ['account', 'artist', 'Account & Region', (connected ? 'Signed in · ' + effectiveStorefront().toUpperCase() : 'Not signed in') + (native.signedIn ? ' · FairPlay' : '')],
    ['audio', 'eq', 'Audio & Sound Quality', (qualityNames[effectiveQuality()] || 'Lossless') + ' · ' + soundSummary()],
    ['storage', 'folder', 'Downloads & Storage', (cacheStatsData ? cacheStatsData.downloadCount + ' offline · ' + formatBytes(cacheStatsData.downloadBytes) : 'Music\\Vellune & Cache')],
    ['appearance', 'palette', 'Appearance & Player', (S.ui.artworkBackdrop ? 'Artwork mesh' : 'Solid dark') + ' · ' + (S.ui.progressStyle || 'wavy')],
    ['about', 'info', 'About & Trust', 'Vellune ' + appInfo.version + ' · .NET 10 · Windows x64']
  ];

  let rail = '<div class="settings-rail">' + cats.map(([id, ic, title, sub]) =>
    '<button class="settings-cat' + (settingsTab === id ? ' active' : '') + '" onclick="openSettings(\'' + id + '\')">' +
    '<div class="settings-cat-icon">' + icon(ic) + '</div>' +
    '<div class="settings-cat-text"><b class="cut">' + esc(title) + '</b><span class="by">' + esc(sub) + '</span></div></button>'
  ).join('') + '</div>';

  let panel = '<div class="settings-panel">';
  if (settingsTab === 'account') {
    const subLabel = accountInfo.checking ? 'Checking…'
      : accountInfo.subscriptionActive === true ? 'Active Apple Music subscription'
      : accountInfo.subscriptionActive === false ? 'No active subscription detected'
      : connected ? 'Unknown (click Retry)' : 'Sign in to check';
    const savedStr = accountInfo.savedAt ? new Date(accountInfo.savedAt).toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' }) : '—';
    panel += '<div class="settings-card">' +
      '<div class="settings-card-head"><div class="sc-icon">' + icon('apple') + '</div><div style="min-width:0;flex:1"><b>Apple Music Web Session</b><div class="by">Library, playlists, albums, artists, search &amp; synced lyrics</div></div>' +
      '<span class="status-pill ' + (connected ? 'ok' : configured ? 'warn' : '') + '">' + (connected ? 'Signed in' : configured ? 'Offline / Cached' : 'Not signed in') + '</span></div>' +
      '<div class="settings-divider"></div>' +
      '<div class="kv-row"><span>Storefront</span><span>' + esc(storefrontName(effectiveStorefront()) + ' (' + effectiveStorefront().toUpperCase() + ')') + '</span></div>' +
      '<div class="kv-row"><span>Subscription</span><span>' + esc(subLabel) + (connected ? ' <button class="secondary" style="padding:3px 9px;font-size:11px;margin-left:6px" onclick="accountInfo.checking=true;am(\'accountInfo\');render()">Refresh</button>' : '') + '</span></div>' +
      '<div class="kv-row"><span>Session saved</span><span>' + esc(savedStr) + '</span></div>' +
      '<div class="kv-row"><span>Last library sync</span><span>' + esc(formatRelative(amLibrarySyncedAt)) + ' · ' + amSongs.length + ' songs, ' + amLists.length + ' playlists</span></div>' +
      '<div class="line" style="margin-top:4px;flex-wrap:wrap">' +
      (connected || configured
        ? btn('sync', 'Sync library now', 'syncAM(false)', 'primary', syncingLibrary ? 'Syncing…' : 'Sync library now') +
          btn('close', 'Sign out', "confirmDo('Sign out of Apple Music?','This clears the saved web session and cached web library. Your downloaded audio in Music\\\\Vellune stays intact.',()=>am('forget'))", 'danger-btn', 'Sign out')
        : btn('apple', 'Connect Apple Music', 'setupAM()', 'primary', 'Sign in with Apple Music')) +
      '</div></div>';

    panel += '<div class="settings-card">' +
      '<div class="settings-card-head"><div class="sc-icon">' + icon('shield') + '</div><div style="min-width:0;flex:1"><b>Native FairPlay Lossless</b><div class="by">On-device ALAC decryption for Lossless &amp; Hi-Res streaming and offline downloads</div></div>' +
      '<span class="status-pill ' + (!native.available ? 'err' : native.signedIn ? 'ok' : '') + '">' + (!native.available ? 'Helper missing' : native.loading ? 'Checking…' : native.signedIn ? 'Signed in' : 'Not signed in') + '</span></div>' +
      '<div class="settings-divider"></div>' +
      (native.signedIn
        ? '<div class="kv-row"><span>Account</span><span>' + esc(native.name || 'Apple ID') + '</span></div>' +
          '<div class="kv-row"><span>Region</span><span>' + esc((native.region || effectiveStorefront()).toUpperCase()) + '</span></div>'
        : '<p class="muted" style="margin:0">Apple only issues Lossless ALAC keys to native apps. Sign in here with your Apple ID (2FA supported) to stream and download ALAC up to 24-bit / 192 kHz.</p>') +
      '<div class="line" style="margin-top:4px">' +
      (!native.available ? '<span class="muted">Restore VelluneHelper.exe next to Vellune.exe.</span>'
        : native.signedIn ? btn('close', 'Sign out of FairPlay', 'nativeLogout()', 'danger-btn', 'Sign out of FairPlay')
        : btn('apple', 'Sign in for FairPlay', 'nativeSignIn()', 'primary', 'Sign in for FairPlay')) +
      '</div></div>';

    panel += '<div class="settings-card">' +
      '<div class="settings-card-head"><div class="sc-icon">' + icon('search') + '</div><div style="min-width:0;flex:1"><b>Catalog Region / Storefront</b><div class="by">Used for Apple Music catalog search, albums, artists, and lyrics</div></div></div>' +
      '<select onchange="S.preferredStorefront=this.value;save();render()">' +
      '<option value="">Account default (' + esc((storefront || 'us').toUpperCase()) + ')</option>' +
      STOREFRONTS.map(([code, label]) => '<option value="' + code + '" ' + (S.preferredStorefront === code ? 'selected' : '') + '>' + esc(label + ' (' + code.toUpperCase() + ')') + '</option>').join('') +
      '</select></div>';
  } else if (settingsTab === 'audio') {
    const selQ = effectiveQuality();
    const dlQ = S.downloadQuality || 'lossless';
    panel += '<div class="settings-card"><h3>Streaming quality</h3><div class="choice-grid">' +
      QUALITIES.map(([id, label, detail]) => {
        const locked = (id === 'lossless' || id === 'hires') && !native.signedIn;
        return '<button class="choice-card ' + (selQ === id ? 'on' : '') + '" onclick="chooseQuality(\'' + id + '\')">' +
          '<b>' + esc(label) + (locked ? ' 🔒' : '') + '</b><span class="by">' + esc(detail) + '</span></button>';
      }).join('') + '</div><div class="settings-divider"></div>' +
      '<h3>Download quality</h3><div class="choice-grid">' +
      DOWNLOAD_QUALITIES.map(([id, label, detail]) =>
        '<button class="choice-card ' + (dlQ === id ? 'on' : '') + '" onclick="chooseDownloadQuality(\'' + id + '\')">' +
        '<b>' + esc(label) + '</b><span class="by">' + esc(detail) + '</span></button>'
      ).join('') + '</div><div class="settings-divider"></div>' +
      '<div class="switch-row" onclick="toggleDownloadBadge()"><div><b>Show quality badge on downloaded tracks</b><div class="by">Displays codec &amp; sample rate (e.g. ALAC 24b/48k) beside downloaded songs</div></div>' +
      '<div class="switch ' + (S.showDownloadQualityBadge ? 'on' : '') + '"></div></div></div>';

    panel += '<div class="settings-card"><h3>Windows Audio Output &amp; Bit-Perfect WASAPI</h3>';
    if (native.signedIn) {
      if (nativeDevices === null) {
        panel += '<p class="muted">Loading Windows WASAPI output devices…</p>';
      } else {
        panel += '<select onchange="setNativeDevice(this.value)"><option value="">System default (Shared WASAPI)</option>' +
          nativeDevices.filter(dev => dev.exclusive).map(dev => '<option value="' + esc(dev.id) + '" ' + (S.device === dev.id ? 'selected' : '') + '>' + esc(dev.name) + '</option>').join('') +
          '</select>';
      }
      panel += '<div class="switch-row" onclick="toggleBitPerfect()"><div><b>Bit-perfect exclusive WASAPI</b><div class="by">Sends decoded ALAC directly at source rate &amp; depth with 100% digital volume and DSP bypassed</div></div>' +
        '<div class="switch ' + (S.bitPerfect ? 'on' : '') + '"></div></div>';
    } else {
      panel += '<p class="muted">Sign in to Native FairPlay under Account &amp; Region to choose exclusive WASAPI devices and bit-perfect output.</p>';
    }
    panel += '<div>' + btn('info', 'Inspect Active Signal Path', 'openQualityInspector()', 'secondary', 'Inspect Active Signal Path') + '</div></div>';

    const isAuroraV2 = d.aurora.style !== 'original';
    const engineBadge = d.compareDry ? 'Compare dry' : !d.enabled ? 'Bypassed' : d.mode === 'aurora' ? (isAuroraV2 ? 'Aurora 2.0 · ' + SOUND_AURORA_STYLES[d.aurora.style].label : 'Aurora 1.0') : ('Classic · ' + SOUND_CLASSIC_PRESETS[d.classic.preset].label);
    panel += '<div class="settings-card">' +
      '<div class="settings-card-head"><div class="sc-icon">' + icon(d.mode === 'aurora' ? 'sparkles' : 'eq') + '</div>' +
      '<div style="min-width:0;flex:1"><b>Sound Engine (Classic &amp; Aurora 2.0)</b><div class="by">Takt-inspired real-time DSP with live frequency curve and graphic equalizer</div></div>' +
      '<span class="status-pill ' + (d.enabled && !d.compareDry ? 'ok' : d.compareDry ? 'warn' : '') + '">' + esc(engineBadge) + '</span></div>' +
      '<div class="line" style="flex-wrap:wrap;gap:8px">' +
      '<button class="' + (d.enabled ? 'primary' : 'secondary') + '" onclick="toggleSound()">' + icon('eq') + 'DSP: ' + (d.enabled ? 'Active' : 'Off') + '</button>' +
      '<button class="secondary ' + (d.compareDry ? 'on' : '') + '" onclick="toggleCompareDry()">Compare dry: ' + (d.compareDry ? 'On' : 'Off') + '</button>' +
      '<div class="spacer"></div>' +
      '<button class="secondary" onclick="resetSoundEngine()">Reset</button></div>' +
      '<div class="choice-grid">' +
      '<button class="choice-card ' + (d.mode === 'classic' ? 'on' : '') + '" onclick="setSoundMode(\'classic\')"><span class="choice-head">' + icon('eq') + '<b>Classic</b></span><span class="by">Adaptive EQ presets, bass &amp; clarity boost, 5-band graphic EQ</span></button>' +
      '<button class="choice-card ' + (d.mode === 'aurora' ? 'on' : '') + '" onclick="setSoundMode(\'aurora\')"><span class="choice-head">' + icon('sparkles') + '<b>Aurora 2.0</b></span><span class="by">Style profiles, dynamic tone &amp; stereo stage, 10-band studio EQ</span></button></div>';

    if (d.mode === 'classic') {
      const c = d.classic;
      panel += '<div class="aurora-subcard"><div class="aurora-subhead"><b>Classic Preset</b><span class="status-pill">' + esc(SOUND_CLASSIC_PRESETS[c.preset].label) + '</span></div>' +
        '<div class="chip-row" style="margin:4px 0 0">' + Object.entries(SOUND_CLASSIC_PRESETS).map(([k, p]) =>
          '<button class="chip ' + (c.preset === k ? 'active' : '') + '" onclick="setClassicPreset(\'' + k + '\')">' + esc(p.label) + '</button>'
        ).join('') + '</div></div>';
      panel += '<div class="aurora-subcard"><div class="aurora-subhead"><b>Tone Controls</b></div><div class="aurora-sliders-grid">' +
        soundRange('classic', 'strength', 'Effect strength', c.strength, 0, 100, '%') +
        soundRange('classic', 'bass', 'Bass boost', c.bass, -100, 100, '%') +
        soundRange('classic', 'clarity', 'Clarity boost', c.clarity, -100, 100, '%') +
        '</div></div>';
      panel += '<div class="eq-console">' +
        '<div class="aurora-subhead"><b>5-Band Graphic EQ</b><span id="eqPreampReadout" class="by" style="width:auto;margin-left:auto">Preamp 0.0 dB</span>' +
        '<button class="secondary" style="padding:4px 10px;font-size:11.5px" onclick="resetEqBands(\'classic\')">Flat EQ</button></div>' +
        '<div class="eq-graph-wrap"><canvas id="eqResponseCanvas"></canvas><div class="eq-graph-axis"><span>20 Hz</span><span>200 Hz</span><span>2 kHz</span><span>20 kHz</span></div></div>' +
        '<div class="eq-faders eq-faders-5">' + SOUND_CLASSIC_BANDS.map((hz, i) => eqFaderHtml('classic', i, hz, c.eq[i], -10, 10)).join('') + '</div></div>';
    } else {
      const au = d.aurora;
      const v2Styles = ['adaptive', 'reference', 'immersive', 'studio', 'restore', 'impact'];
      panel += '<div class="aurora-subcard"><div class="aurora-subhead"><b>Aurora Version</b><div class="seg-tabs" style="padding:3px">' +
        '<button class="' + (!isAuroraV2 ? 'active' : '') + '" style="padding:5px 12px;font-size:12px" onclick="setAuroraStyle(\'original\')">Aurora 1.0</button>' +
        '<button class="' + (isAuroraV2 ? 'active' : '') + '" style="padding:5px 12px;font-size:12px" onclick="if(!' + (isAuroraV2 ? 'true' : 'false') + ')setAuroraStyle(\'adaptive\')">Aurora 2.0</button>' +
        '</div></div>';
      if (isAuroraV2) {
        panel += '<div class="aurora-subhead" style="margin-top:6px"><span class="by" style="width:auto">Sound Profile</span><span class="status-pill ok">' + esc(SOUND_AURORA_STYLES[au.style].label) + '</span></div>' +
          '<div class="chip-row" style="margin:2px 0 0">' + v2Styles.map(k => {
            const stObj = SOUND_AURORA_STYLES[k];
            return '<button class="chip ' + (au.style === k ? 'active' : '') + '" onclick="setAuroraStyle(\'' + k + '\')">' + (au.style === k ? icon('check') : '') + esc(stObj.label) + '</button>';
          }).join('') + '</div>';
      }
      panel += '<div class="by" style="margin-top:2px">' + esc(SOUND_AURORA_STYLES[au.style].note) + '</div></div>';

      panel += '<div class="aurora-subcard"><div class="aurora-subhead"><b>Tone &amp; Soundstage</b></div><div class="aurora-sliders-grid">' +
        soundRange('aurora', 'intensity', 'Intensity', au.intensity, 0, 100, '%') +
        soundRange('aurora', 'bass', 'Fullness / bass', au.bass, 0, 100, '%') +
        soundRange('aurora', 'presence', 'Vocal presence', au.presence, 0, 100, '%') +
        soundRange('aurora', 'width', 'Stereo width', au.width, 0, 100, '%') +
        soundRange('aurora', 'detail', 'Air & detail', au.detail, 0, 100, '%') +
        '</div></div>';

      panel += '<div class="eq-console">' +
        '<div class="aurora-subhead"><b>10-Band Aurora EQ</b><span id="eqPreampReadout" class="by" style="width:auto;margin-left:auto">Preamp 0.0 dB</span>' +
        '<button class="secondary" style="padding:4px 10px;font-size:11.5px" onclick="resetEqBands(\'aurora\')">Flat EQ</button></div>' +
        '<div class="eq-graph-wrap"><canvas id="eqResponseCanvas"></canvas><div class="eq-graph-axis"><span>20 Hz</span><span>200 Hz</span><span>2 kHz</span><span>20 kHz</span></div></div>' +
        '<div class="eq-faders eq-faders-10">' + SOUND_AURORA_BANDS.map((hz, i) => eqFaderHtml('aurora', i, hz, au.eq[i], -9, 9)).join('') + '</div>' +
        '<div class="by" style="text-align:center;margin-top:2px;font-size:11px">Drag any band fader (±9 dB) · Double-click a band to reset to 0 dB</div></div>';
    }
    panel += '</div>';
  } else if (settingsTab === 'storage') {
    const st = cacheStatsData || {};
    const dlDir = st.downloadDir || appInfo.downloadDir || 'Music\\Vellune';
    const defDir = st.defaultDownloadDir || appInfo.defaultDownloadDir || '';
    const isDef = !defDir || dlDir.toLowerCase() === defDir.toLowerCase();
    panel += '<div class="settings-card">' +
      '<div class="settings-card-head"><div class="sc-icon">' + icon('folder') + '</div><div style="min-width:0;flex:1"><b>Music Downloads Folder</b><div class="by">Offline Apple Music downloads are organized by Artist / Album inside your Music folder</div></div></div>' +
      '<div class="path-box">' + esc(dlDir) + '</div>' +
      '<div class="kv-row"><span>Downloaded tracks</span><span>' + (st.downloadCount ?? downloadedBySong.size) + ' songs · ' + formatBytes(st.downloadBytes || 0) + '</span></div>' +
      '<div class="line" style="flex-wrap:wrap">' +
      btn('folder', 'Open in Explorer', "send('openDownloads')", 'primary', 'Open Downloads folder') +
      btn('plus', 'Choose folder', "send('pickDownloadDir')", 'secondary', 'Change folder') +
      (!isDef ? btn('recent', 'Reset to Music\\Vellune', "send('resetDownloadDir')", 'secondary', 'Reset to Music\\Vellune') : '') +
      '</div></div>';

    panel += '<div class="settings-card">' +
      '<div class="settings-card-head"><div class="sc-icon">' + icon('sync') + '</div><div style="min-width:0;flex:1"><b>Metadata, Lyrics &amp; Artwork Cache</b><div class="by">Playlists, library songs, albums, artists, lyrics, and covers are cached on disk so views open instantaneously</div></div></div>' +
      '<div class="kv-row"><span>Metadata &amp; lyrics cache</span><span>' + (st.cacheFiles || 0) + ' files · ' + formatBytes(st.cacheBytes || 0) + '</span></div>' +
      '<div class="kv-row"><span>Artwork image cache</span><span>' + (st.artFiles || 0) + ' images · ' + formatBytes(st.artBytes || 0) + '</span></div>' +
      '<div class="kv-row"><span>App data folder</span><span>' + esc(st.dataDir || appInfo.dataDir || '') + '</span></div>' +
      '<div class="line" style="flex-wrap:wrap">' +
      btn('sync', 'Force resync library', 'syncAM(false)', 'secondary', 'Force resync library') +
      btn('folder', 'Open data folder', "send('openDataDir')", 'secondary', 'Open data folder') +
      btn('trash', 'Clear metadata & artwork cache', "confirmDo('Clear cache?','This clears cached Home feeds, playlists, album/artist views, lyrics, and cached cover thumbnails. Your downloaded songs and logins stay intact.',()=>{homeCache.clear();chartsCache.clear();amPlaylistCache.clear();amAlbumCache.clear();amArtistCache.clear();lyricsCache.clear();send('cacheClear')})", 'danger-btn', 'Clear cache') +
      '</div></div>';
  } else if (settingsTab === 'appearance') {
    const ui = ensureUiSettings();
    const swatches = [
      ['coral', '#ff7a6b', 'Coral'],
      ['rose', '#ff4d7d', 'Takt Rose'],
      ['violet', '#a78bfa', 'Violet'],
      ['ocean', '#38bdf8', 'Ocean'],
      ['emerald', '#34d399', 'Emerald']
    ];
    panel += '<div class="settings-card"><h3>Accent Color</h3><div class="swatch-row">' +
      swatches.map(([k, hex, name]) => '<button class="swatch ' + (ui.accent === k ? 'on' : '') + '" title="' + name + '" style="background:' + hex + '" onclick="setUiOption(\'accent\',\'' + k + '\')"></button>').join('') +
      '</div></div>';

    panel += '<div class="settings-card"><h3>Full-Screen Now Playing &amp; Lyrics</h3>' +
      '<div class="switch-row" onclick="setUiOption(\'artworkBackdrop\',!S.ui.artworkBackdrop)"><div><b>Artwork mesh backdrop</b><div class="by">Extracts cover colors (OKLab palette) into an ambient fluid gradient like Takt</div></div><div class="switch ' + (ui.artworkBackdrop ? 'on' : '') + '"></div></div>' +
      '<div class="switch-row" onclick="setUiOption(\'animateBackdrop\',!S.ui.animateBackdrop)"><div><b>Animate mesh background</b><div class="by">Gently drifts and blends the cover color pools while Now Playing is open</div></div><div class="switch ' + (ui.animateBackdrop ? 'on' : '') + '"></div></div>' +
      '<div class="switch-row" onclick="setUiOption(\'lyricsBlur\',!S.ui.lyricsBlur)"><div><b>Synced lyrics focus-blur effect</b><div class="by">Blurs and scales inactive lyric lines; scrolling manually unblurs automatically</div></div><div class="switch ' + (ui.lyricsBlur ? 'on' : '') + '"></div></div>' +
      '<div class="settings-divider"></div><h4>Progress bar style</h4><div class="choice-grid">' +
      [['wavy', 'Expressive Wavy', 'Takt animated wave when playing, flattens smoothly when paused'],
       ['glow', 'Luminous Glow', 'Smooth progress ribbon with artwork-tinted trailing glow'],
       ['slider', 'Classic Slider', 'Clean precision scrub track']].map(([id, label, desc]) =>
        '<button class="choice-card ' + (ui.progressStyle === id ? 'on' : '') + '" onclick="setUiOption(\'progressStyle\',\'' + id + '\')"><b>' + esc(label) + '</b><span class="by">' + esc(desc) + '</span></button>'
      ).join('') + '</div></div>';

    panel += '<div class="settings-card"><h3>Floating Mini-Player</h3>' +
      '<div class="switch-row" onclick="setUiOption(\'autoHideMiniPlayer\',!S.ui.autoHideMiniPlayer)"><div><b>Auto-hide floating player while scrolling</b><div class="by">Smoothly slides the floating mini-player out of the way while scrolling lists and reappears after scrolling stops, like Takt</div></div><div class="switch ' + (ui.autoHideMiniPlayer ? 'on' : '') + '"></div></div>' +
      '<div class="switch-row" onclick="setUiOption(\'miniBackdrop\',!S.ui.miniBackdrop)"><div><b>Artwork-tinted floating player</b><div class="by">Subtle animated cover-color mesh behind the floating mini-player bar</div></div><div class="switch ' + (ui.miniBackdrop ? 'on' : '') + '"></div></div>' +
      '<div class="soundSlider"><div class="line"><span>Tint intensity</span><div class="spacer"></div><output>' + Math.round(ui.miniIntensity) + '%</output></div>' +
      '<input type="range" min="15" max="100" value="' + ui.miniIntensity + '" style="--pct:' + ((ui.miniIntensity - 15) / 85 * 100) + '%" oninput="S.ui.miniIntensity=+this.value;this.closest(\'.soundSlider\').querySelector(\'output\').textContent=this.value+\'%\';this.style.setProperty(\'--pct\',((+this.value-15)/85*100)+\'%\')" onchange="save()"></div></div>';
  } else {
    panel += '<div class="settings-card">' +
      '<div class="settings-card-head"><img src="/icon.png" width="40" height="40" alt=""><div style="min-width:0;flex:1"><b style="font-size:17px">Vellune for Windows</b><div class="by">Version ' + esc(appInfo.version) + ' · Takt-inspired desktop client for Apple Music &amp; local lossless audio</div></div></div>' +
      '<div class="settings-divider"></div>' +
      '<div class="kv-row"><span>Downloads folder</span><span>' + esc(appInfo.downloadDir || 'Music\\Vellune') + '</span></div>' +
      '<div class="kv-row"><span>Active data folder</span><span>' + esc(appInfo.dataDir || '') + '</span></div>' +
      '<div class="kv-row"><span>Native FairPlay helper</span><span>' + (native.available ? 'Present (VelluneHelper.exe)' : 'Missing') + '</span></div>' +
      '<div class="settings-divider"></div>' +
      '<h3>Windows SmartScreen note</h3>' +
      '<p class="muted" style="margin:0">Vellune includes a Windows 10/11 application manifest (asInvoker, PerMonitorV2 DPI). To eliminate the Windows Defender SmartScreen warning on downloaded builds, release binaries must be signed with a publicly trusted Authenticode certificate (such as Microsoft Artifact Signing, SignPath Foundation for open-source projects, or an OV/EV code-signing certificate) via <code>src/sign.ps1</code> or the signed release workflow. For a trusted ZIP you downloaded directly, right-click the ZIP → Properties → Unblock before extracting.</p></div>';
  }
  panel += '</div>';

  return '<div class="line toolbar"><h2>Settings</h2></div><div class="settings-shell">' + rail + panel + '</div>';
}

function maybeStartPendingPlayback() {
  if (!pendingAutoPlay) return;
  const t = track();
  if (!t) { pendingAutoPlay = false; return; }
  if (getDownloadedTrack(t)) {
    if (native.loading) return;
    const pos = pendingAutoPlayPos;
    pendingAutoPlay = false; pendingAutoPlayPos = 0;
    cloudPlay(pos);
    return;
  }
  if (resumingSession || native.loading) return;
  const pos = pendingAutoPlayPos;
  pendingAutoPlay = false; pendingAutoPlayPos = 0;
  cloudPlay(pos);
}

// ---- Events from C# Host ----
function nativeEvent(m) {
  if (m.kind === 'native') {
    native = Object.assign(native, m);
    if (!native.available) native.signedIn = false;
    if (page === 'apple' || page === 'settings') render();
    player();
    maybeStartPendingPlayback();
    return true;
  }
  if (m.kind === 'nativeLoginStarted') { note('Contacting Apple…'); return true; }
  if (m.kind === 'native2fa') { nativeCode(m.resent); return true; }
  if (m.kind === 'nativeLoginDone') {
    if (['nativeSignIn', 'nativeCode'].includes($('modal').dataset.kind)) $('modal').close();
    native.loading = false;
    if (m.stopped && (track()?.apple || track()?.nativeLocal)) {
      serial++;
      remote = { paused: true, currentTime: 0, duration: track()?.seconds || 0, quality: null };
    }
    note('Native FairPlay connected.');
    render(); player(); return true;
  }
  if (m.kind === 'nativeLoginError') {
    native.loading = false;
    if ($('modal').dataset.kind === 'nativeCode') $('modal').close();
    if (native.available) nativeSignIn(m.text); else note(m.text);
    return true;
  }
  if (m.kind === 'nativeDevices') {
    nativeDevices = Array.isArray(m.devices) ? m.devices : [];
    if (m.error) note(m.error);
    if (page === 'settings') render();
    return true;
  }
  if (m.kind === 'nativeQuality') {
    if (String(m.serial) !== String(serial)) return true;
    remote.quality = m;
    player();
    return true;
  }
  if (m.kind === 'download') {
    const old = downloads[m.id] || {};
    downloads[m.id] = Object.assign(old, m);
    if (m.state === 'error' && old.trackId && !old.catalogRetried && isMovedCatalogError(m.text)) {
      downloads[m.id] = Object.assign(downloads[m.id], { state: 'queued', progress: 0, text: '' });
      note('Apple moved this release — resolving its current catalog entry…', 5000);
      if (page !== 'settings') render();
      retryMovedCatalogDownload(old.trackId, m.id, old.quality, m.text).catch(e => {
        const entry = downloads[m.id];
        if (entry) {
          entry.state = 'error';
          entry.text = (e && e.message) || String(e) || 'Could not resolve the current catalog entry.';
        }
        note('Download failed: ' + ((entry && entry.text) || (e && e.message) || String(e) || 'Could not resolve the current catalog entry.'), 7000);
        if (page !== 'settings') render();
      });
      return true;
    }
    if (m.state === 'downloading' && old.state !== 'downloading') note('Downloading ' + m.title + '…');
    if (m.state === 'error') note('Download failed: ' + m.text, 6000);
    if (m.state === 'downloading') {
      if (!downloadRefresh) {
        downloadRefresh = setTimeout(() => {
          downloadRefresh = 0;
          if (page === 'downloads') render();
          else if (page !== 'settings') patchDownloadCells(m.id);
        }, 250);
      }
    } else if (page !== 'settings') {
      render();
    }
    return true;
  }
  if (m.kind === 'downloaded') {
    db.set(m.row.id, m.row);
    rebuildDownloadIndex();
    note('Downloaded ' + m.row.title + ' · ' + qualityTag(m.actualQuality, m.sampleRate, m.bitDepth, m.codec), 4500);
    render();
    return true;
  }
  if (m.kind === 'cacheData') {
    const fn = cachePending.get(m.id);
    if (fn) { cachePending.delete(m.id); fn(m.data || null); }
    return true;
  }
  if (m.kind === 'cacheStats' || m.kind === 'cacheCleared') {
    cacheStatsData = m.stats || null;
    if (m.kind === 'cacheCleared') note('Cache cleared.');
    if (page === 'settings') render();
    return true;
  }
  if (m.kind === 'downloadDir') {
    appInfo.downloadDir = m.dir || '';
    appInfo.defaultDownloadDir = m.defaultDir || appInfo.defaultDownloadDir;
    if (cacheStatsData) cacheStatsData.downloadDir = appInfo.downloadDir;
    note('Downloads folder set to ' + appInfo.downloadDir);
    if (page === 'settings') render();
    return true;
  }
  if (m.kind === 'fullscreen') {
    appInfo.fullscreen = !!m.active;
    if (typeof updateNpFullscreenIcon === 'function') updateNpFullscreenIcon();
    return true;
  }
  if (m.kind === 'lyricsData') {
    const fn = lyricsPending.get(m.id);
    if (fn) { lyricsPending.delete(m.id); fn(m); }
    return true;
  }
  if (m.kind === 'favoriteResult') {
    const fn = favPending.get(m.id);
    if (fn) { favPending.delete(m.id); fn(!!m.ok, m.error || ''); }
    return true;
  }
  if (m.kind === 'accountInfo') {
    accountInfo.checking = false;
    accountInfo.signedIn = !!m.signedIn;
    accountInfo.verified = !!m.verified;
    if (m.storefront) { storefront = m.storefront; accountInfo.storefront = m.storefront; }
    accountInfo.subscriptionActive = m.subscriptionActive;
    if (m.savedAt) accountInfo.savedAt = m.savedAt;
    accountInfo.error = m.error || '';
    const justConnected = accountInfo.verified && !connected;
    if (justConnected) {
      connected = configured = true;
      resumingSession = false;
      updateSyncProgressBar();
      loadHome(false, !!homeCache.get(effectiveStorefront()));
      if (!amSongs.length || !amLists.length || !isCacheFresh(amLibrarySyncedAt)) {
        syncAM(amSongs.length > 0 && amLists.length > 0);
      } else {
        refreshAppleFavorites(amSongs.map(id => db.get(id)).filter(Boolean), false);
      }
    }
    saveAppleCache();
    if (page === 'settings' || page === 'apple' || justConnected) render();
    maybeStartPendingPlayback();
    return true;
  }
  return false;
}

function cloudEvent(m) {
  switch (m.kind) {
    case 'response': {
      const p = pending.get(m.id); if (!p) return;
      pending.delete(m.id);
      try { if (m.error) throw Error(m.error); p.resolve(JSON.parse(m.body)); }
      catch (e) { p.reject(e); }
      return;
    }
    case 'sessionResumed': {
      connected = configured = true;
      resumingSession = false;
      accountInfo.signedIn = true; accountInfo.verified = true;
      if (m.storefront) { storefront = m.storefront; accountInfo.storefront = m.storefront; }
      if (typeof m.subscriptionActive === 'boolean') accountInfo.subscriptionActive = m.subscriptionActive;
      if (m.savedAt) accountInfo.savedAt = m.savedAt;
      updateSyncProgressBar();
      const hasHome = !!homeCache.get(effectiveStorefront());
      loadHome(false, hasHome);
      if (!amSongs.length || !amLists.length || !isCacheFresh(amLibrarySyncedAt)) {
        syncAM(amSongs.length > 0 && amLists.length > 0);
      } else {
        refreshAppleFavorites(amSongs.map(id => db.get(id)).filter(Boolean), false);
      }
      nav();
      if (['home', 'library', 'apple', 'settings', 'heart', 'album', 'artist'].includes(page)) render();
      maybeStartPendingPlayback();
      return;
    }
    case 'sessionOffline':
      connected = false;
      resumingSession = false;
      accountInfo.verified = false;
      if (m.savedAt) accountInfo.savedAt = m.savedAt;
      updateSyncProgressBar();
      render();
      maybeStartPendingPlayback();
      return;
    case 'connected':
      connected = configured = true;
      resumingSession = false;
      accountInfo.signedIn = true; accountInfo.verified = true;
      if (m.storefront) { storefront = m.storefront; accountInfo.storefront = m.storefront; }
      if (typeof m.subscriptionActive === 'boolean') accountInfo.subscriptionActive = m.subscriptionActive;
      if (m.savedAt) accountInfo.savedAt = m.savedAt;
      updateSyncProgressBar();
      syncAM(false);
      loadHome(true, true);
      if (page === 'apple' || page === 'home' || page === 'library') render();
      maybeStartPendingPlayback();
      return;
    case 'disconnected':
    case 'authExpired': {
      serial++; session++; connected = configured = false; resumingSession = false; pendingAutoPlay = false; progress = storefront = '';
      accountInfo = { signedIn: false, verified: false, storefront: '', subscriptionActive: null, savedAt: 0, checking: false, error: '' };
      amSongs = []; amLists = []; amAlbums = []; amArtists = []; amLibrarySyncedAt = 0;
      amFavCatalogIds.clear(); amFavLibraryIds.clear(); favCheckedKeys.clear();
      homeCache.clear(); chartsCache.clear(); amPlaylistCache.clear(); amAlbumCache.clear(); amArtistCache.clear();
      updateSyncProgressBar();
      const t = track();
      if (t && !t.nativeLocal && !getDownloadedTrack(t)) {
        serial++; am('stop'); remote.paused = true; remote.loading = false; remote.loaded = false; remote.quality = null; current = ''; S.idx = -1;
        a.removeAttribute('src'); a.load();
      }
      for (const [id, row] of db) if (row.apple) db.delete(id);
      S.idx = S.queue.slice(0, S.idx + 1).filter(id => db.has(id)).length - 1;
      S.queue = S.queue.filter(id => db.has(id));
      save(); render(); player();
      if (m.kind === 'authExpired') note(m.text || 'Apple Music web session expired. Connect Apple Music again.', 7000);
      return;
    }
    case 'status': {
      if (!isAM() || String(serial) !== m.serial) return;
      const now = performance.now();
      const before = remote.paused;
      const isLoading = !!m.loading;
      const helperPaused = !m.playing;

      remote.loaded = true;
      remote.loading = isLoading;

      // Prevent play/pause button flicker from stale in-flight 250ms status ticks
      if (now < (remote.cmdLockUntil || 0) && remote.expectedPaused !== null) {
        if (helperPaused === remote.expectedPaused) {
          remote.cmdLockUntil = 0;
          remote.expectedPaused = null;
          remote.paused = helperPaused;
        } else {
          remote.paused = remote.expectedPaused;
        }
      } else if (isLoading && !remote.paused) {
        // Keep playing visual state steady while an online stream finishes resolving/buffering
        remote.paused = false;
      } else {
        remote.cmdLockUntil = 0;
        remote.expectedPaused = null;
        remote.paused = helperPaused;
      }

      // Prevent progress bar rubber-banding back to pre-seek position while helper seeks
      const incomingPos = Number(m.position) || 0;
      if (now < (remote.seekLockUntil || 0)) {
        if (Math.abs(incomingPos - (remote.seekTarget || 0)) <= 2.5) {
          remote.seekLockUntil = 0;
          remote.currentTime = incomingPos;
        }
      } else {
        remote.currentTime = incomingPos;
      }

      remote.duration = (Number(m.duration) > 0 ? Number(m.duration) : 0) || track()?.seconds || remote.duration || 0;
      remote._ts = now;

      if (before && !remote.paused && !isLoading) a.onplaying();
      if (before !== remote.paused) player(); else tick();
      return;
    }
    case 'ended':
      if (isAM() && String(serial) === m.serial) {
        remote.paused = true; remote.loading = false; remote.loaded = false;
        remote.cmdLockUntil = 0; remote.expectedPaused = null; remote.seekLockUntil = 0;
        remote.currentTime = remote.duration;
        a.onended();
      }
      return;
    case 'appleError':
      pendingAutoPlay = false;
      remote.paused = true; remote.loading = false; remote.loaded = false; remote.quality = null;
      remote.cmdLockUntil = 0; remote.expectedPaused = null; remote.seekLockUntil = 0;
      player(); note(m.text, 6000);
      return;
  }
}

async function cloudPlay(startSeconds = 0) {
  const t = track();
  if (!t) return;
  const startAt = Math.max(0, Number(startSeconds) || 0);
  const n = ++serial;
  pendingAutoPlay = false;
  pendingAutoPlayPos = 0;
  // Offline-first: if a downloaded ALAC file exists on disk for this song, play it locally!
  const dlTrack = getDownloadedTrack(t);
  if (dlTrack) {
    if (!native.available) {
      if (native.loading) { pendingAutoPlay = true; pendingAutoPlayPos = startAt; note('Initializing audio engine… playback will start shortly'); return; }
      note('VelluneHelper.exe is missing. Restore it to play downloaded ALAC files.');
      return;
    }
    const now = performance.now();
    remote = {
      paused: false, loading: true, loaded: true,
      currentTime: startAt, duration: dlTrack.seconds || t.seconds || 0, quality: null,
      _ts: now, seekLockUntil: startAt > 0 ? now + 1200 : 0, seekTarget: startAt,
      cmdLockUntil: now + 900, expectedPaused: false
    };
    const bp = wantsBitPerfect(dlTrack);
    const payload = {
      serial: String(n), id: dlTrack.id, song: dlTrack.song || t.song || '',
      volume: String(bp ? 1 : (a.muted ? 0 : a.volume)),
      device: S.device || '', bitPerfect: bp, dsp: dspConfig()
    };
    if (startAt > 0) payload.seconds = String(startAt);
    am('playfile', payload);
    player();
    return;
  }
  if (resumingSession || native.loading) {
    pendingAutoPlay = true;
    pendingAutoPlayPos = startAt;
    note('Connecting to Apple Music… playback will start automatically');
    return;
  }
  if (!connected) {
    if (configured) {
      resumingSession = true;
      pendingAutoPlay = true;
      pendingAutoPlayPos = startAt;
      updateSyncProgressBar();
      am('accountInfo');
      note('Reconnecting to Apple Music… playback will start shortly');
      return;
    }
    note('This song is not downloaded. Connect Apple Music to stream.');
    go('apple');
    return;
  }
  if (!t.song) {
    note('Resolving Apple Music track…');
    await resolveCatalog(t);
  }
  if (n !== serial || t !== track() || !connected) return;
  if (!t.song) return note('No Apple catalog match for this track.');
  if (!native.available) { note('VelluneHelper.exe is missing. Native FairPlay is required for Apple Music playback.'); return; }
  if (!native.signedIn) { note('Sign in to Native FairPlay to play Apple Music.'); nativeSignIn(); return; }
  const now = performance.now();
  remote = {
    paused: false, loading: true, loaded: true,
    currentTime: startAt, duration: t.seconds || 0, quality: null,
    _ts: now, seekLockUntil: startAt > 0 ? now + 1500 : 0, seekTarget: startAt,
    cmdLockUntil: now + 1200, expectedPaused: false
  };
  const bp = wantsBitPerfect(t);
  const payload = {
    serial: String(n), song: String(t.song), quality: effectiveQuality(),
    device: S.device || '', bitPerfect: bp,
    volume: String(bp ? 1 : (a.muted ? 0 : a.volume)), dsp: dspConfig()
  };
  if (startAt > 0) payload.seconds = String(startAt);
  am('play', payload);
  player();
}
function seekTo(sec) {
  const dur = media().duration || track()?.seconds || 0;
  const target = clamp(Number(sec) || 0, 0, dur > 0 ? dur : Math.max(0, Number(sec) || 0));
  if (isAM()) {
    if (!remote.loaded) {
      cloudPlay(target);
      return;
    }
    const now = performance.now();
    remote.currentTime = target;
    remote._ts = now;
    remote.seekTarget = target;
    remote.seekLockUntil = now + 1100;
    am('seek', { seconds: String(target) });
    tick();
  } else {
    a.currentTime = target;
    tick();
  }
}
function cloudVolume() { if (!isAM() || volumeLocked()) return; am('volume', { volume: String(a.muted ? 0 : a.volume) }); }
function updateSyncButton() {
  const b = $('syncTop');
  if (!b) return;
  b.hidden = !connected;
  b.disabled = syncingLibrary;
  b.innerHTML = icon('sync') + (syncingLibrary ? 'Syncing…' : 'Sync');
}
