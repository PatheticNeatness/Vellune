'use strict';

let page = 'home', sub = '', shown = [], current = '', toastTimer = 0;
let ctx, bands, pre, audioDry, audioWet, audioComp, audioWidth;
let scanning = false, lastRenderedRoute = '';
let navHistory = [], navPos = -1, suppressHistory = false;
const LIBRARY_TAB_ORDER = ['songs', 'albums', 'artists', 'playlists'];
let libTabSlideDir = 0, npAnimFreezeUntil = 0, npLyricsTargetScroll = null;
let scrubbingEl = null, scrubPreviewSec = 0, lastNpMeshDraw = 0;

function currentRouteKey() {
  const det = activeDetail ? (activeDetail.kind + ':' + (activeDetail.id || activeDetail.type || '') + (activeDetail.showAllSongs ? ':all' : '')) : '';
  return String(page) + '|' + String(sub) + '|' + (page === 'settings' ? settingsTab : '') + '|' + det;
}
function paintView(html) {
  const v = $('view');
  const route = currentRouteKey();
  const isNewRoute = route !== lastRenderedRoute;
  const prevScroll = isNewRoute ? 0 : v.scrollTop;
  lastRenderedRoute = route;
  v.innerHTML = '<div class="view-inner' + (isNewRoute ? ' animate-in' : '') + '">' + html + '</div>';
  if (!isNewRoute && prevScroll > 0) v.scrollTop = prevScroll;
  requestAnimationFrame(updateListJumpOverlay);
}
function updateSidebarToggleBtn() {
  const collapsed = !!ensureUiSettings().sidebarCollapsed;
  const b = $('sidebarToggle');
  if (b) {
    b.title = collapsed ? 'Expand sidebar (Ctrl+B)' : 'Fold sidebar (Ctrl+B)';
    b.setAttribute('aria-label', collapsed ? 'Expand sidebar' : 'Fold sidebar');
    b.setAttribute('aria-expanded', collapsed ? 'false' : 'true');
  }
}
function toggleSidebar(force) {
  const ui = ensureUiSettings();
  ui.sidebarCollapsed = typeof force === 'boolean' ? force : !ui.sidebarCollapsed;
  document.body.classList.toggle('sidebar-collapsed', ui.sidebarCollapsed);
  updateSidebarToggleBtn();
  save();
}

const save = () => send('save:' + JSON.stringify(S));
const track = () => db.get(current);
function note(text, ms = 3200) {
  clearTimeout(toastTimer);
  const el = $('toast');
  el.hidden = false;
  el.textContent = text;
  toastTimer = setTimeout(() => { el.hidden = true; }, ms);
}

// ---- Navigation Stack (Back / Forward) ----
function pushNavState(p, s, tab, detailSnap) {
  if (suppressHistory) return;
  const entry = { page: p, sub: s, libraryTab: tab, detail: detailSnap ? Object.assign({}, detailSnap) : null };
  const top = navHistory[navPos];
  if (top && top.page === entry.page && top.sub === entry.sub && (p !== 'library' || top.libraryTab === entry.libraryTab)) return;
  navHistory = navHistory.slice(0, navPos + 1);
  navHistory.push(entry);
  if (navHistory.length > 40) navHistory.shift();
  navPos = navHistory.length - 1;
  updateNavArrows();
}
function updateNavArrows() {
  if ($('navBack')) $('navBack').disabled = navPos <= 0;
  if ($('navFwd')) $('navFwd').disabled = navPos >= navHistory.length - 1;
}
function restoreNavEntry(e) {
  if (!e) return;
  suppressHistory = true;
  if (page === 'library' && e.page === 'library' && e.libraryTab && e.libraryTab !== libraryTab) {
    libTabSlideDir = LIBRARY_TAB_ORDER.indexOf(e.libraryTab) > LIBRARY_TAB_ORDER.indexOf(libraryTab) ? 1 : -1;
  } else {
    libTabSlideDir = 0;
  }
  page = e.page;
  sub = e.sub || '';
  if (e.libraryTab) libraryTab = e.libraryTab;
  if (e.detail) activeDetail = e.detail;
  $('q').value = '';
  $('view').scrollTop = 0;
  render();
  suppressHistory = false;
  updateNavArrows();
}
function navBack() { if (navPos > 0) { navPos--; restoreNavEntry(navHistory[navPos]); } }
function navForward() { if (navPos < navHistory.length - 1) { navPos++; restoreNavEntry(navHistory[navPos]); } }

function go(p, s = '') {
  if (p === 'songs') return setLibraryTab('songs');
  libTabSlideDir = 0;
  page = p;
  sub = s;
  if (p !== 'amsearch') $('q').value = '';
  $('view').scrollTop = 0;
  revealMiniPlayer();
  pushNavState(p, s, libraryTab, ['amPlaylist', 'albumDetail', 'artistDetail', 'charts'].includes(p) ? activeDetail : null);
  if (p === 'home') loadHome(false, true);
  render();
}
function setLibraryTab(tab) {
  const prevIdx = LIBRARY_TAB_ORDER.indexOf(libraryTab);
  const nextIdx = LIBRARY_TAB_ORDER.indexOf(tab);
  libTabSlideDir = (page === 'library' && prevIdx >= 0 && nextIdx >= 0 && nextIdx !== prevIdx) ? (nextIdx > prevIdx ? 1 : -1) : 0;
  libraryTab = tab;
  page = 'library';
  sub = '';
  $('view').scrollTop = 0;
  revealMiniPlayer();
  pushNavState('library', '', tab, null);
  render();
}

// ---- Sidebar Navigation ----
const navNames = {
  home: 'Home',
  library: 'Library',
  songs: 'Songs',
  album: 'Albums',
  artist: 'Artists',
  heart: 'Favorites',
  recent: 'Recently played',
  downloads: 'Downloads',
  apple: 'Apple Music',
  queue: 'Play queue'
};

function allLibrarySongs() {
  const raw = [...db.values()].filter(t => !t.apple || t.inLibrary);
  return deduplicateTracks(raw);
}
function buildUnifiedAlbums() {
  const map = new Map();
  for (const aItem of amAlbums) {
    const key = (aItem.title + '||' + aItem.artist).toLowerCase();
    map.set(key, Object.assign({}, aItem));
  }
  for (const t of allLibrarySongs()) {
    const title = t.album || 'Unknown album';
    const artist = t.artist || 'Unknown artist';
    const key = (title + '||' + artist).toLowerCase();
    const existing = map.get(key);
    if (existing) {
      existing._tracks = (existing._tracks || 0) + 1;
      if (getDownloadedTrack(t)) existing._dl = (existing._dl || 0) + 1;
      if (!existing.image && t.image) existing.image = t.image;
      if (!existing._coverTrack && t.cover) existing._coverTrack = t;
    } else {
      map.set(key, {
        id: t.albumId || ('local:' + title),
        title, artist, artistId: t.artistId || '',
        image: t.image || '', _coverTrack: t.cover ? t : null,
        isLocalOnly: !t.albumId, _tracks: 1,
        _dl: getDownloadedTrack(t) ? 1 : 0, audioTraits: t.audioTraits || []
      });
    }
  }
  return [...map.values()];
}
function buildUnifiedArtists() {
  const map = new Map();
  for (const ar of amArtists) {
    const key = (ar.name || '').toLowerCase();
    if (!key) continue;
    map.set(key, Object.assign({ _tracks: 0, _albums: new Set() }, ar));
  }
  for (const t of allLibrarySongs()) {
    const name = t.artist || 'Unknown artist';
    const key = name.toLowerCase();
    let entry = map.get(key);
    if (!entry) {
      entry = { id: t.artistId || '', name, image: t.image || '', _coverTrack: t.cover ? t : null, _tracks: 0, _albums: new Set() };
      map.set(key, entry);
    }
    entry._tracks++;
    if (t.album) entry._albums.add(t.album.toLowerCase());
    if (!entry.image && t.image) entry.image = t.image;
    if (!entry._coverTrack && t.cover) entry._coverTrack = t;
    if (!entry.id && t.artistId) entry.id = t.artistId;
  }
  return [...map.values()].map(x => ({
    id: x.id, name: x.name, image: x.image, _coverTrack: x._coverTrack,
    trackCount: x._tracks, albumCount: x._albums ? x._albums.size : 0
  }));
}

function nav() {
  const songCount = allLibrarySongs().length;
  const favCount = allFavoritedTracks().length;
  const dlCount = downloadedBySong.size;
  $('nav').innerHTML =
    btn('home', 'Home', "go('home')", page === 'home' || page === 'charts' ? 'active' : '', '<span class="nav-lbl">Home</span>') +
    btn('library', 'Library', "go('library')", page === 'library' || page === 'songs' ? 'active' : '', '<span class="nav-lbl">Library</span><span class="nav-badge">' + (songCount || '') + '</span>') +
    btn('album', 'Albums', "go('album')", page === 'album' || page === 'albumDetail' ? 'active' : '', '<span class="nav-lbl">Albums</span>') +
    btn('artist', 'Artists', "go('artist')", page === 'artist' || page === 'artistDetail' ? 'active' : '', '<span class="nav-lbl">Artists</span>') +
    '<small><span class="small-title">Collection</span></small>' +
    btn('heart', 'Favorites', "go('heart')", page === 'heart' ? 'active' : '', '<span class="nav-lbl">Favorites</span><span class="nav-badge">' + (favCount || '') + '</span>') +
    btn('recent', 'Recently played', "go('recent')", page === 'recent' ? 'active' : '', '<span class="nav-lbl">Recently played</span>') +
    btn('download', 'Downloads', "go('downloads')", page === 'downloads' ? 'active' : '', '<span class="nav-lbl">Downloads</span><span class="nav-badge">' + (dlCount || '') + '</span>') +
    btn('apple', 'Apple Music', "go('apple')", page === 'apple' || page === 'amsearch' ? 'active' : '', '<span class="nav-lbl">Apple Music</span>');

  const localListsHtml = S.lists.map((l, i) => {
    const first = l.ids.map(id => db.get(id)).find(Boolean);
    const lSrc = first ? trackArtSrc(first, 80) : '';
    const lFb = first ? trackArtDirectSrc(first, 80) : '';
    const thumb = lSrc ? '<img class="pl-nav-art" src="' + esc(lSrc) + '"' + (lFb ? ' data-fb="' + esc(lFb) + '"' : '') + ' data-ic="list" onerror="imgFallback(this)" alt="">' : '<span class="pl-nav-art">' + icon('list') + '</span>';
    return '<button class="pl-nav-btn ' + (page === i ? 'active' : '') + '" title="' + esc(l.name) + '" onclick="go(' + i + ')">' +
      thumb + '<span class="cut">' + esc(l.name) + '</span><span class="pl-nav-meta"><span class="nav-badge">' + l.ids.length + '</span></span></button>';
  }).join('');

  const amListsHtml = amLists.map((l, i) => {
    const name = l.attributes?.name || 'Playlist';
    const cached = amPlaylistCache.get(l.id);
    const artUrl = l.attributes?.artwork?.url || l._art || cached?.artwork || '';
    const thumbSrc = imgUrl(artUrl, 80);
    const thumbFb = directAppleArtUrl(artUrl, 80);
    const thumb = thumbSrc ? '<img class="pl-nav-art" src="' + esc(thumbSrc) + '"' + (thumbFb ? ' data-fb="' + esc(thumbFb) + '"' : '') + ' data-ic="list" onerror="imgFallback(this)" alt="">' : '<span class="pl-nav-art">' + icon('list') + '</span>';
    const counts = cached ? collectionDownloadCounts(cached.tracks) : null;
    const allSavedFromMeta = !counts && Array.isArray(l._songIds) && l._songIds.length > 0 && l._songIds.every(sid => downloadedBySong.has(String(sid)));
    const allDl = (counts && counts.allDone) || allSavedFromMeta;
    const isAct = page === 'amPlaylist' && activeDetail && activeDetail.id === l.id;
    const countLabel = cached ? cached.tracks.length : (l._count != null ? l._count : '');
    return '<button class="pl-nav-btn ' + (isAct ? 'active' : '') + (allDl ? ' pl-all-dl' : '') + '" title="' + esc(name) + '" onclick="openAMPlaylist(' + i + ')">' +
      thumb + '<span class="cut">' + esc(name) + '</span><span class="pl-nav-meta">' +
      (allDl ? '<span class="pl-dl-dot" title="All songs downloaded">' + icon('dlDone') + '</span>' : '') +
      (countLabel !== '' ? '<span class="nav-badge">' + countLabel + '</span>' : '') +
      '</span></button>';
  }).join('');

  $('lists').innerHTML = localListsHtml + amListsHtml;

  const dotCls = connected && native.signedIn ? 'ok' : (connected || native.signedIn) ? 'warn' : '';
  $('bottom').innerHTML =
    '<button class="' + (page === 'settings' ? 'active' : '') + '" title="Settings" onclick="openSettings()">' +
    icon('settings') + '<span class="nav-lbl">Settings</span><span class="status-dot ' + dotCls + '" title="' +
    (connected && native.signedIn ? 'Apple Music & FairPlay connected' : connected ? 'Apple Music connected' : 'Open Settings') + '"></span></button>';
}

// ---- Track Row Renderer & In-Place Playback Sync (Zero Reload Jump!) ----
function rowArtAction(i) {
  const t = shown[i];
  if (!t) return;
  const active = page === 'queue' ? (S.idx === i && !$('q').value) : (t.id === current);
  if (active) toggle();
  else playAt(i);
}
function row(t, i, opts = {}) {
  const active = page === 'queue' ? (S.idx === i && !$('q').value) : (t.id === current);
  const playingNow = active && !media().paused;
  const displayNum = opts.trackNum ? (t.trackNumber || (i + 1)) : (i + 1);
  const idxHtml = active
    ? '<span class="eq-bars ' + (playingNow ? 'anim' : '') + '"><i></i><i></i><i></i></span>'
    : '<span>' + displayNum + '</span>';
  const hideAlbum = !!opts.hideAlbum;
  const artistClick = t.artist && t.artist.toLowerCase() !== 'unknown artist'
    ? 'event.stopPropagation();openArtistForTrack(shown[' + i + '])' : '';
  const albumClick = t.album && t.album.toLowerCase() !== 'unknown album'
    ? 'event.stopPropagation();openAlbumForTrack(shown[' + i + '])' : '';
  const qMeta = trackInlineQualityHtml(t);
  const artBlock = opts.hideArt ? '' :
    '<div class="row-art-wrap" onclick="event.stopPropagation();rowArtAction(' + i + ')">' +
    artHtml(t, 120) +
    '<span class="row-art-play" aria-hidden="true">' + icon(playingNow ? 'pause' : 'play') + '</span></div>';
  const idxCell = opts.hideArt
    ? '<span class="row-idx has-hover-play" onclick="event.stopPropagation();rowArtAction(' + i + ')"><span class="row-idx-val">' + idxHtml + '</span><span class="row-idx-play" aria-hidden="true">' + icon(playingNow ? 'pause' : 'play') + '</span></span>'
    : '<span class="row-idx">' + idxHtml + '</span>';
  return '<div class="row ' + (active ? 'playing' : '') + (hideAlbum ? ' no-album' : '') + (opts.dimmed ? ' dimmed' : '') + '" ' +
    'data-row-idx="' + i + '" data-track-id="' + esc(t.id) + '" data-song-id="' + esc(t.song || '') + '" data-track-num="' + displayNum + '" ' +
    'onclick="playAt(' + i + ')" oncontextmenu="event.preventDefault();options(event,' + i + ')">' +
    idxCell +
    '<div class="left">' + artBlock +
    '<div class="cut"><div class="row-title-line"><b class="cut">' + esc(t.title) + '</b>' + (t.explicit ? '<span class="explicit-tag">E</span>' : '') + '</div>' +
    '<span class="by ' + (artistClick ? 'link-text' : '') + '"' + (artistClick ? ' onclick="' + artistClick + '"' : '') + '>' + esc(t.artist) + '</span>' +
    (qMeta ? '<div class="row-q-line">' + qMeta + '</div>' : '') + '</div></div>' +
    (hideAlbum ? '' : '<span class="cut ' + (albumClick ? 'link-text' : '') + '"' + (albumClick ? ' onclick="' + albumClick + '"' : '') + '>' + esc(t.album) + '</span>') +
    trackDownloadCellHtml(t, i) +
    btn('heart', 'Favorite', 'event.stopPropagation();favorite(shown[' + i + '].id)', 'row-heart ' + (isTrackFavorited(t) ? 'on' : '')) +
    '<span style="text-align:right;font-variant-numeric:tabular-nums">' + time(t.seconds) + '</span>' +
    btn('more', 'Song options', 'event.stopPropagation();options(event,' + i + ')') +
    '</div>';
}

function syncPlayingRows() {
  const container = $('rows');
  if (!container) return;
  const playing = !media().paused;
  const isQueuePage = page === 'queue' && !$('q').value;
  const nodes = container.querySelectorAll('.row[data-row-idx]');
  for (const el of nodes) {
    const idx = Number(el.dataset.rowIdx);
    const tid = el.dataset.trackId || '';
    const active = isQueuePage ? (S.idx === idx) : (tid === current);
    const rowPlaying = active && playing;
    el.classList.toggle('playing', active);
    const idxEl = el.querySelector('.row-idx-val') || el.querySelector('.row-idx');
    if (idxEl) {
      if (active) {
        const bars = idxEl.querySelector('.eq-bars');
        if (bars) bars.classList.toggle('anim', playing);
        else idxEl.innerHTML = '<span class="eq-bars ' + (playing ? 'anim' : '') + '"><i></i><i></i><i></i></span>';
      } else if (idxEl.querySelector('.eq-bars')) {
        idxEl.innerHTML = '<span>' + esc(el.dataset.trackNum || (idx + 1)) + '</span>';
      }
    }
    const artPlay = el.querySelector('.row-art-play');
    if (artPlay) {
      const want = rowPlaying ? 'pause' : 'play';
      if (artPlay.dataset.ic !== want) { artPlay.dataset.ic = want; artPlay.innerHTML = icon(want); }
    }
    const idxPlay = el.querySelector('.row-idx-play');
    if (idxPlay) {
      const want = rowPlaying ? 'pause' : 'play';
      if (idxPlay.dataset.ic !== want) { idxPlay.dataset.ic = want; idxPlay.innerHTML = icon(want); }
    }
    const heartBtn = el.querySelector('.row-heart');
    if (heartBtn && tid) {
      const loved = isTrackFavorited(tid);
      if (heartBtn.classList.contains('on') !== loved) {
        heartBtn.classList.toggle('on', loved);
        heartBtn.innerHTML = icon('heart', loved);
      }
    }
  }
  updateListJumpOverlay();
}

function albumCardHtml(alb, onclickExpr) {
  const src = alb.image ? imgUrl(alb.image, 360) : (alb._coverTrack ? '/art/' + alb._coverTrack.id + '?v=' + alb._coverTrack.stamp : '');
  const fb = alb.image ? directAppleArtUrl(alb.image, 360) : '';
  const isHiRes = Array.isArray(alb.audioTraits) && alb.audioTraits.includes('hi-res-lossless');
  const isLossless = Array.isArray(alb.audioTraits) && alb.audioTraits.includes('lossless');
  const year = alb.releaseDate ? String(alb.releaseDate).slice(0, 4) : '';
  const subParts = [alb.artist, year, alb.trackCount ? alb.trackCount + ' tracks' : (alb._tracks ? alb._tracks + ' tracks' : '')].filter(Boolean);
  return '<div class="group" onclick="' + onclickExpr + '"><div class="group-art-wrap">' +
    (src ? '<img loading="lazy" class="art" src="' + esc(src) + '"' + (fb ? ' data-fb="' + esc(fb) + '"' : '') + ' data-ic="album" onerror="imgFallback(this)" alt="">' : '<div class="art">' + icon('album') + '</div>') +
    (isHiRes ? '<span class="card-trait hires">Hi-Res</span>' : isLossless ? '<span class="card-trait">Lossless</span>' : '') +
    (alb._dl > 0 ? '<span class="card-badge">' + icon('dlDone') + (alb._dl === alb._tracks ? '' : alb._dl) + '</span>' : '') +
    '</div><b>' + esc(alb.title) + '</b><span class="by">' + esc(subParts.join(' · ')) + '</span></div>';
}
function artistCardHtml(ar, onclickExpr) {
  const src = ar.image ? imgUrl(ar.image, 360) : (ar._coverTrack ? '/art/' + ar._coverTrack.id + '?v=' + ar._coverTrack.stamp : '');
  const fb = ar.image ? directAppleArtUrl(ar.image, 360) : '';
  const subText = ar.trackCount
    ? ar.trackCount + ' song' + (ar.trackCount === 1 ? '' : 's') + (ar.albumCount ? ' · ' + ar.albumCount + ' album' + (ar.albumCount === 1 ? '' : 's') : '')
    : (ar.genres && ar.genres[0] ? ar.genres[0] : 'Artist');
  return '<div class="group artist-card" onclick="' + onclickExpr + '"><div class="group-art-wrap">' +
    (src ? '<img loading="lazy" class="art" src="' + esc(src) + '"' + (fb ? ' data-fb="' + esc(fb) + '"' : '') + ' data-ic="artist" onerror="imgFallback(this)" alt="">' : '<div class="art">' + icon('artist') + '</div>') +
    '</div><b>' + esc(ar.name) + '</b><span class="by">' + esc(subText) + '</span></div>';
}
function downloadProgressHtml() {
  const rows = Object.entries(downloads).filter(([, d]) => d.state === 'downloading' || d.state === 'queued');
  if (!rows.length) return '';
  return '<div class="settings-card" style="margin-bottom:16px"><h3>Active downloads (' + rows.length + ')</h3>' +
    rows.map(([id, d]) => {
      const pct = Math.round((d.progress || 0) * 100);
      return '<div><div class="line"><b class="cut" style="font-size:13px">' + esc(d.title || id) + '</b><div class="spacer"></div><span class="by">' +
        (d.state === 'queued' ? 'Queued' : pct + '%') + '</span></div><div class="progress"><span style="width:' + pct + '%"></span></div></div>';
    }).join('') + '</div>';
}

// ---- Main View Renderer ----
let currentAlbumsList = [], currentArtistsList = [], homeShelfRefs = [], homePlaylistsList = [];
function openHomeShelfItem(idx) {
  const item = homeShelfRefs[idx];
  if (!item) return;
  if (item.kind === 'album' && item.album) openAlbumDetail(item.album);
  else if (item.kind === 'playlist' && item.playlist) openAMPlaylist(item.playlist);
  else if (item.kind === 'artist' && item.artist) openArtistDetail(item.artist);
}
function playHomeList(tracksList, startIdx) {
  if (!tracksList || !tracksList.length) return;
  shown = tracksList.slice();
  S.queue = shown.map(t => t.id);
  if (S.shuffle) {
    S.queue.unshift(...S.queue.splice(startIdx, 1));
    randomize(1);
    startIdx = 0;
  }
  load(startIdx);
}
function filterAndSortTracks(rows, q) {
  let out = rows.slice();
  if (libraryFilter === 'downloaded') out = out.filter(t => !!getDownloadedTrack(t));
  else if (libraryFilter === 'local') out = out.filter(t => !t.apple && !t.nativeLocal);
  else if (libraryFilter === 'apple') out = out.filter(t => !!t.apple || !!t.nativeLocal);
  if (q) out = out.filter(t => (t.title + ' ' + t.artist + ' ' + t.album).toLowerCase().includes(q));
  if (S.sort === 'Newest') out.reverse();
  else out.sort((x, y) => String(x[S.sort.toLowerCase()] || '').localeCompare(String(y[S.sort.toLowerCase()] || ''), undefined, { numeric: true }));
  return out;
}

function render() {
  nav();
  const v = $('view');
  const q = $('q').value.trim().toLowerCase();

  // Settings View
  if (page === 'settings') {
    shown = [];
    paintView(renderSettingsHtml());
    if (settingsTab === 'audio') requestAnimationFrame(() => drawEqResponseGraph());
    return;
  }

  // Takt-Style Apple Music Home View (Requirement #1)
  if (page === 'home') {
    const sf = effectiveStorefront();
    const home = homeCache.get(sf);
    const hasPersonal = connected && home && home.shelves && home.shelves.length > 0;
    const topSongs = home?.topSongs || [];
    const topAlbums = home?.topAlbums || [];
    const topPlaylists = home?.topPlaylists || [];
    const recentRemote = home?.recentlyPlayed || [];
    shown = topSongs.slice();
    currentAlbumsList = topAlbums.slice();
    homePlaylistsList = topPlaylists.slice();
    homeShelfRefs = [];

    let html = '<div class="line toolbar">' +
      '<div><h2 style="font-size:26px;letter-spacing:-0.7px">Home</h2>' +
      '<div class="by">' + esc((hasPersonal ? 'Listen Now' : 'Apple Music') + ' · ' + storefrontName(sf)) + '</div></div>' +
      '<div class="spacer"></div>' +
      (connected ? syncButtonHtml('home', home?.syncedAt || 0, 'loadHome(true,false)', 'Sync') : '') +
      '</div>';

    if (resumingSession || ((connected || configured) && (activeSyncTasks.has('home') || syncingLibrary))) {
      html += '<div class="startup-sync-banner">' + icon('sync') +
        '<div style="min-width:0;flex:1"><b>' + (resumingSession ? 'Connecting to Apple Music…' : 'Synchronizing Apple Music…') + '</b>' +
        '<div class="by">' + (resumingSession ? 'Verifying your saved session and updating your library, playlists, and Listen Now.' : 'Refreshing Listen Now recommendations, playlists, and favorites in the background.') + '</div></div></div>';
    }

    if (!connected && !configured) {
      html += '<div id="hero"><div id="disc"></div><div class="cap">Apple Music · Listen Now</div><h1>Welcome to Vellune</h1>' +
        '<p>Sign in with your Apple Music account for personalized Listen Now recommendations, Top Charts, synced lyrics, and lossless FairPlay playback.</p>' +
        '<div class="line">' +
        btn('apple', 'Sign in to Apple Music', 'setupAM()', 'primary', 'Sign in to Apple Music') +
        btn('library', 'Open Local Library', "go('library')", 'secondary', 'Open Library') +
        '</div></div>';
    } else if (!home && (resumingSession || activeSyncTasks.has('home'))) {
      html += '<div id="empty">' + icon('home') + '<h3>' + (resumingSession ? 'Reconnecting to Apple Music…' : 'Loading Apple Music Home…') + '</h3>' +
        '<p>Fetching Listen Now recommendations and charts for ' + esc(storefrontName(sf)) + '.</p></div>';
    } else if (home) {
      // Personalized Listen Now Shelves
      if (home.shelves && home.shelves.length) {
        for (const shelf of home.shelves) {
          html += '<div class="section-head"><h2>' + esc(shelf.title) + '</h2></div><div class="cards-carousel">';
          for (const item of shelf.items) {
            const refIdx = homeShelfRefs.push(item) - 1;
            if (item.kind === 'album' && item.album) {
              html += albumCardHtml(item.album, 'openHomeShelfItem(' + refIdx + ')');
            } else if (item.kind === 'playlist' && item.playlist) {
              const pl = item.playlist;
              const artUrl = pl.attributes?.artwork?.url || '';
              html += '<div class="group" onclick="openHomeShelfItem(' + refIdx + ')"><div class="group-art-wrap">' +
                rawArtHtml(artUrl, 340, 'list') + '</div><b>' + esc(pl.attributes?.name || 'Playlist') + '</b>' +
                '<span class="by">' + esc(pl.attributes?.curatorName || 'Apple Music') + '</span></div>';
            } else if (item.kind === 'artist' && item.artist) {
              html += artistCardHtml(item.artist, 'openHomeShelfItem(' + refIdx + ')');
            }
          }
          html += '</div>';
        }
      }

      // #1 Top Chart Hero Card + Top Songs (#2-#7)
      if (topSongs.length) {
        const first = topSongs[0];
        const firstArt = trackArtSrc(first, 500);
        const firstArtFb = trackArtDirectSrc(first, 500);
        const dlInfo = getTrackDownloadState(first);
        html += '<div class="home-chart-hero" onclick="playAt(0)">' +
          (firstArt ? '<div class="hch-bg" style="background-image:url(\'' + esc(firstArt) + '\')"></div>' : '') +
          (firstArt ? '<img class="hch-art" src="' + esc(firstArt) + '"' + (firstArtFb ? ' data-fb="' + esc(firstArtFb) + '"' : '') + ' data-ic="songs" onerror="imgFallback(this)" alt="">' : '<div class="hch-art">' + icon('songs') + '</div>') +
          '<div class="hch-info"><div class="hch-rank">#1 · Top Song in ' + esc(storefrontName(sf)) + '</div>' +
          '<h2 class="cut">' + esc(first.title) + '</h2>' +
          '<div class="muted" style="margin:0"><span class="link-text" onclick="event.stopPropagation();openArtistForTrack(shown[0])">' + esc(first.artist) + '</span>' +
          (first.album ? ' · <span class="link-text" onclick="event.stopPropagation();openAlbumForTrack(shown[0])">' + esc(first.album) + '</span>' : '') + '</div>' +
          '<div class="line" style="margin-top:8px">' +
          btn('play', 'Play Top Chart', 'event.stopPropagation();playAt(0)', 'primary', 'Play Full Chart') +
          btn('heart', 'Favorite', 'event.stopPropagation();favorite(shown[0].id)', 'icon-btn ' + (isTrackFavorited(first) ? 'on' : '')) +
          (dlInfo.state === 'done'
            ? '<span class="trait-pill dl-pill">' + icon('dlDone') + esc(formatDownloadQualityTag(dlInfo.entry)) + '</span>'
            : (native.available ? btn('download', 'Download', "event.stopPropagation();downloadSong(shown[0].id,S.downloadQuality||'lossless')", 'secondary', 'Download') : '')) +
          '</div></div></div>';

        const chartRows = topSongs.slice(1, 7);
        if (chartRows.length) {
          html += '<div class="section-head"><h2>Top Songs</h2><button class="see-all" onclick="openCharts(\'songs\')">See all</button></div>' +
            '<div id="rows">' + chartRows.map((t, idx) => row(t, idx + 1)).join('') + '</div>';
        }
      }

      // Top Albums Carousel
      if (topAlbums.length) {
        html += '<div class="section-head"><h2>Top Albums</h2><button class="see-all" onclick="openCharts(\'albums\')">See all</button></div>' +
          '<div class="cards-carousel">' + topAlbums.map((alb, i) => albumCardHtml(alb, 'openAlbumDetail(currentAlbumsList[' + i + '])')).join('') + '</div>';
      }

      // Top Playlists Carousel
      if (topPlaylists.length) {
        html += '<div class="section-head"><h2>Top Playlists</h2><button class="see-all" onclick="openCharts(\'playlists\')">See all</button></div>' +
          '<div class="cards-carousel">' + topPlaylists.map((pl, i) =>
            '<div class="group" onclick="openAMPlaylist(homePlaylistsList[' + i + '])"><div class="group-art-wrap">' +
            rawArtHtml(pl.attributes?.artwork?.url || '', 340, 'list') + '</div><b>' + esc(pl.attributes?.name || 'Playlist') + '</b>' +
            '<span class="by">' + esc(pl.attributes?.curatorName || 'Apple Music') + '</span></div>'
          ).join('') + '</div>';
      }

      // Apple Music Recently Played
      if (recentRemote.length) {
        html += '<div class="section-head"><h2>Recently Played</h2></div><div class="cards-carousel">' +
          recentRemote.slice(0, 12).map((t, i) => {
            return '<div class="group" onclick="playHomeList(homeCache.get(effectiveStorefront()).recentlyPlayed,' + i + ')"><div class="group-art-wrap">' +
              artHtml(t, 300, 'songs') +
              (getDownloadedTrack(t) ? '<span class="card-badge">' + icon('dlDone') + '</span>' : '') +
              '</div><b>' + esc(t.title) + '</b><span class="by">' + esc(t.artist) + '</span></div>';
          }).join('') + '</div>';
      }
    }

    // Your Library Playlists Quick Shelf on Home
    if (amLists.length) {
      html += '<div class="section-head"><h2>Your Playlists</h2><button class="see-all" onclick="setLibraryTab(\'playlists\')">See all</button></div>' +
        '<div class="cards-carousel">' + amLists.slice(0, 12).map((l, i) => {
          const cached = amPlaylistCache.get(l.id);
          const artUrl = l.attributes?.artwork?.url || l._art || cached?.artwork || '';
          const counts = cached ? collectionDownloadCounts(cached.tracks) : null;
          return '<div class="group" onclick="openAMPlaylist(' + i + ')"><div class="group-art-wrap">' +
            rawArtHtml(artUrl, 320, 'list') +
            (counts && counts.saved > 0 ? '<span class="card-badge">' + icon('dlDone') + (counts.allDone ? '' : counts.saved + '/' + counts.total) + '</span>' : '') +
            '</div><b>' + esc(l.attributes?.name || 'Playlist') + '</b>' +
            '<span class="by">' + (l._count != null ? l._count + ' songs' : 'Library playlist') + '</span></div>';
        }).join('') + '</div>';
    } else if (!home && (connected || configured) && !resumingSession && !activeSyncTasks.has('home')) {
      html += '<div id="empty">' + icon('home') + '<h3>' + (connected ? 'Home is ready to sync' : 'Apple Music session offline') + '</h3>' +
        '<p>' + (connected ? 'Click Sync above to load your Apple Music recommendations and Top Charts.' : 'Vellune could not reach Apple Music automatically. Retry connecting or sync your account.') + '</p>' +
        (connected
          ? btn('sync', 'Sync Home now', 'loadHome(true,false)', 'primary', 'Sync Home')
          : '<div class="line" style="justify-content:center">' +
            btn('sync', 'Retry sync', "resumingSession=true;updateSyncProgressBar();am('accountInfo');render()", 'primary', 'Retry connection') +
            btn('settings', 'Account Settings', "openSettings('account')", 'secondary', 'Account Settings') + '</div>') + '</div>';
    }
    paintView(html);
    return;
  }

  // Charts "See All" View
  if (page === 'charts' && activeDetail && activeDetail.kind === 'charts') {
    const d = activeDetail;
    const labels = { songs: 'Top Songs', albums: 'Top Albums', playlists: 'Top Playlists' };
    let html = '<div class="line toolbar"><h2>' + esc((labels[d.type] || 'Charts') + ' · ' + storefrontName(d.storefront)) + '</h2><div class="spacer"></div>';
    if (d.type === 'songs' && d.songs.length) html += btn('play', 'Play all', 'playAt(0)', 'primary', 'Play all') + btn('shuffle', 'Shuffle', 'mix()', 'secondary', 'Shuffle');
    html += '</div>';
    if (d.loading) {
      html += '<div id="empty">' + icon('songs') + '<h3>Loading chart…</h3></div>';
    } else if (d.type === 'songs') {
      shown = d.songs;
      html += '<div class="row labels"><span>#</span><span>Title</span><span>Album</span><span></span><span></span><span style="text-align:right">Time</span><span></span></div>' +
        '<div id="rows">' + shown.map((t, i) => row(t, i)).join('') + '</div>';
    } else if (d.type === 'albums') {
      shown = [];
      currentAlbumsList = d.albums;
      html += '<div class="groups">' + d.albums.map((alb, i) => albumCardHtml(alb, 'openAlbumDetail(currentAlbumsList[' + i + '])')).join('') + '</div>';
    } else {
      shown = [];
      homePlaylistsList = d.playlists;
      html += '<div class="groups">' + d.playlists.map((pl, i) =>
        '<div class="group" onclick="openAMPlaylist(homePlaylistsList[' + i + '])"><div class="group-art-wrap">' +
        rawArtHtml(pl.attributes?.artwork?.url || '', 340, 'list') + '</div><b>' + esc(pl.attributes?.name || 'Playlist') + '</b>' +
        '<span class="by">' + esc(pl.attributes?.curatorName || 'Apple Music') + '</span></div>'
      ).join('') + '</div>';
    }
    paintView(html);
    return;
  }

  // Apple Music Hub View
  if (page === 'apple') {
    shown = [];
    let buttons = connected
      ? syncButtonHtml('library', amLibrarySyncedAt, 'syncAM(false)', 'Sync library') +
        btn('settings', 'Account & Settings', "openSettings('account')", 'secondary', 'Account & Settings')
      : resumingSession
        ? btn('settings', 'Account & Settings', "openSettings('account')", 'secondary', 'Account & Settings')
        : btn('apple', 'Connect Apple Music', 'setupAM()', 'primary', configured ? 'Reconnect Apple Music' : 'Connect Apple Music') +
          btn('settings', 'Settings', "openSettings('account')", 'secondary', 'Settings');
    let html = (resumingSession ? '<div class="startup-sync-banner">' + icon('sync') +
      '<div style="min-width:0;flex:1"><b>Connecting to Apple Music…</b><div class="by">Automatically resuming your saved Apple Music session and synchronizing your library.</div></div></div>' : '') +
      '<div id="hero"><div id="disc"></div><div class="cap">Vellune · Apple Music &amp; FairPlay</div><h1>Apple Music</h1>' +
      '<p>' + esc(progress || (resumingSession ? 'Resuming your saved Apple Music session…' : connected ? amSongs.length + ' library songs · ' + amAlbums.length + ' albums · ' + amLists.length + ' playlists' : 'Sign in to sync your Apple Music library, albums, artists, playlists, and lossless audio.')) + '</p>' +
      '<div class="line">' + buttons + '</div></div>';

    if (connected || amSongs.length || amLists.length) {
      html += '<div class="line toolbar"><h2>Quick Access</h2><div class="spacer"></div>' +
        '<span class="by">Last synced: ' + esc(formatRelative(amLibrarySyncedAt)) + '</span></div>' +
        '<div class="line" style="flex-wrap:wrap">' +
        btn('library', 'Open Library', "go('library')", 'tonal', 'Open Library') +
        btn('songs', 'Library Songs', "setLibraryTab('songs')", 'secondary', 'Songs · ' + amSongs.length) +
        btn('album', 'Library Albums', "go('album')", 'secondary', 'Albums · ' + amAlbums.length) +
        btn('artist', 'Artists', "go('artist')", 'secondary', 'Artists') +
        btn('download', 'Downloads', "go('downloads')", 'secondary', 'Downloads · ' + downloadedBySong.size) +
        '</div>';
      if (amLists.length) {
        html += '<div class="line toolbar"><h2>Apple Music Playlists</h2></div><div class="groups">' +
          amLists.map((l, i) => {
            const cached = amPlaylistCache.get(l.id);
            const artUrl = l.attributes?.artwork?.url || l._art || cached?.artwork || '';
            const counts = cached ? collectionDownloadCounts(cached.tracks) : null;
            return '<div class="group" onclick="openAMPlaylist(' + i + ')"><div class="group-art-wrap">' +
              rawArtHtml(artUrl, 360, 'list') +
              (counts && counts.saved > 0 ? '<span class="card-badge">' + icon('dlDone') + (counts.allDone ? '' : counts.saved + '/' + counts.total) + '</span>' : '') +
              '</div><b>' + esc(l.attributes?.name || 'Playlist') + '</b>' +
              '<span class="by">' + (cached ? cached.tracks.length + ' songs · Cached' : (l._count != null ? l._count + ' songs' : 'Apple Music playlist')) + '</span></div>';
          }).join('') + '</div>';
      }
    } else {
      html += '<div class="settings-card" style="margin-top:18px"><h3>Connect Apple Music</h3>' +
        '<p class="muted">Sign in on Apple\'s web page for library, albums, artists, playlists, and synced lyrics, then sign in to Native FairPlay in Settings for Lossless / Hi-Res ALAC streaming and offline downloads into your Music\\Vellune folder.</p></div>';
    }
    paintView(html);
    return;
  }

  // Apple Music Catalog Search View
  if (page === 'amsearch') {
    const sRows = searchState.songs.map(id => db.get(id)).filter(Boolean);
    shown = sRows;
    currentAlbumsList = searchState.albums || [];
    currentArtistsList = searchState.artists || [];
    let html = '<div class="line toolbar"><h2>Apple Music Search · “' + esc(searchState.query) + '”</h2><div class="spacer"></div>' +
      (sRows.length ? btn('play', 'Play songs', 'playAt(0)', 'primary', 'Play songs') : '') + '</div>';
    if (searchState.loading) {
      html += '<div id="empty">' + icon('search') + '<h3>Searching Apple Music…</h3><p>Fetching songs, albums, artists, and playlists.</p></div>';
    } else if (!sRows.length && !currentAlbumsList.length && !currentArtistsList.length && !(searchState.playlists || []).length) {
      html += '<div id="empty">' + icon('search') + '<h3>No Apple Music results</h3><p>Try a different artist, song, or album title.</p></div>';
    } else {
      if (currentArtistsList.length) {
        html += '<div class="line toolbar"><h3>Artists</h3></div><div class="cards-carousel">' +
          currentArtistsList.map((ar, i) => artistCardHtml(ar, 'openArtistDetail(currentArtistsList[' + i + '])')).join('') + '</div>';
      }
      if (currentAlbumsList.length) {
        html += '<div class="line toolbar"><h3>Albums</h3></div><div class="cards-carousel">' +
          currentAlbumsList.map((alb, i) => albumCardHtml(alb, 'openAlbumDetail(currentAlbumsList[' + i + '])')).join('') + '</div>';
      }
      if (sRows.length) {
        html += '<div class="line toolbar"><h3>Songs</h3></div><div class="row labels"><span>#</span><span>Title</span><span>Album</span><span></span><span></span><span style="text-align:right">Time</span><span></span></div>' +
          '<div id="rows">' + sRows.map((t, i) => row(t, i)).join('') + '</div>';
      }
      if (searchState.playlists && searchState.playlists.length) {
        html += '<div class="line toolbar"><h3>Playlists</h3></div><div class="cards-carousel">' +
          searchState.playlists.map((pl, i) => '<div class="group" onclick="openAMPlaylist(searchState.playlists[' + i + '])"><div class="group-art-wrap">' +
            rawArtHtml(pl.attributes?.artwork?.url || '', 300, 'list') + '</div><b>' + esc(pl.attributes?.name || 'Playlist') + '</b>' +
            '<span class="by">' + esc(pl.attributes?.curatorName || 'Apple Music') + '</span></div>').join('') + '</div>';
      }
    }
    paintView(html);
    return;
  }

  // Apple Music Playlist Detail View (Cached!)
  if (page === 'amPlaylist' && activeDetail && activeDetail.kind === 'amPlaylist') {
    const d = activeDetail;
    let rows = d.ids.map(id => db.get(id)).filter(Boolean);
    if (q) rows = rows.filter(t => (t.title + ' ' + t.artist + ' ' + t.album).toLowerCase().includes(q));
    shown = rows;
    const dlCounts = collectionDownloadCounts(rows);
    const heroArtSrc = imgUrl(d.artwork, 500);
    const heroArtFb = directAppleArtUrl(d.artwork, 500);
    let html = '<div class="detail-hero">' +
      (heroArtSrc ? '<div class="detail-hero-bg" style="background-image:url(\'' + esc(heroArtSrc) + '\')"></div>' : '') +
      '<div class="detail-hero-scrim"></div>' +
      (heroArtSrc ? '<img class="hero-art" src="' + esc(heroArtSrc) + '"' + (heroArtFb ? ' data-fb="' + esc(heroArtFb) + '"' : '') + ' data-ic="list" onerror="imgFallback(this)" alt="">' : '<div class="hero-art">' + icon('list') + '</div>') +
      '<div class="hero-info"><div class="hero-kind">' + (d.isLibrary ? 'Library Playlist' : 'Apple Music Playlist') + '</div>' +
      '<h1>' + esc(d.name) + '</h1>' +
      (d.description ? '<div class="muted" style="max-width:680px;margin:0">' + esc(d.description) + '</div>' : '') +
      '<div class="hero-meta"><span>' + rows.length + (rows.length === 1 ? ' song' : ' songs') + ' · ' + formatTotalDuration(rows) + '</span>' +
      (dlCounts.saved > 0 ? '<span class="trait-pill dl-pill">' + icon('dlDone') + (dlCounts.allDone ? 'All downloaded' : dlCounts.saved + ' / ' + dlCounts.total + ' downloaded') + '</span>' : '') +
      (d.syncedAt ? '<span>· Cached ' + esc(formatRelative(d.syncedAt)) + '</span>' : '') +
      '</div><div class="hero-actions">' +
      (rows.length ? btn('play', 'Play', 'playAt(0)', 'primary', 'Play') + btn('shuffle', 'Shuffle', 'mix()', 'secondary', 'Shuffle') : '') +
      (native.available && dlCounts.total > dlCounts.saved ? btn('download', 'Download playlist', "downloadCollection(shown,'playlist songs')", 'tonal', dlCounts.saved ? 'Download remaining (' + (dlCounts.total - dlCounts.saved) + ')' : 'Download all') : '') +
      (connected ? syncButtonHtml('pl:' + d.id, d.syncedAt, 'openAMPlaylist(activeDetail.id,true)', 'Sync') : '') +
      '</div></div></div>';
    if (d.loading && !rows.length) {
      html += '<div id="empty">' + icon('list') + '<h3>Loading playlist…</h3><p>Fetching tracks from Apple Music and saving to cache.</p></div>';
    } else if (!rows.length) {
      html += '<div id="empty">' + icon('list') + '<h3>No songs in this playlist</h3><p>' + (q ? 'No tracks match your filter.' : 'This playlist currently has no playable tracks.') + '</p></div>';
    } else {
      html += '<div class="row labels"><span>#</span><span>Title</span><span>Album</span><span></span><span></span><span style="text-align:right">Time</span><span></span></div>' +
        '<div id="rows">' + rows.map((t, i) => row(t, i)).join('') + '</div>';
    }
    paintView(html);
    return;
  }

  // Takt-Style Album Detail View (Requirement #7)
  if (page === 'albumDetail' && activeDetail && activeDetail.kind === 'albumDetail') {
    const d = activeDetail, alb = d.album;
    const libTracks = d.ids.map(id => db.get(id)).filter(Boolean);
    const libKeys = new Set(libTracks.map(t => t.song || t.title.toLowerCase()));
    let rows = d.catalogIds ? d.catalogIds.map(id => db.get(id)).filter(Boolean) : libTracks;
    if (q) rows = rows.filter(t => (t.title + ' ' + t.artist).toLowerCase().includes(q));
    shown = rows;
    const dlCounts = collectionDownloadCounts(rows);
    const heroArtSrc = alb.image ? imgUrl(alb.image, 600) : (rows[0] ? trackArtSrc(rows[0], 600) : '');
    const heroArtFb = alb.image ? directAppleArtUrl(alb.image, 600) : (rows[0] ? trackArtDirectSrc(rows[0], 600) : '');
    const year = alb.releaseDate ? String(alb.releaseDate).slice(0, 4) : '';
    const traits = Array.isArray(alb.audioTraits) ? alb.audioTraits : [];
    const showCompleteBtn = connected && alb.isLibrary && !d.catalogIds && !alb.isSingle;
    const multiDisc = new Set(rows.map(t => t.discNumber || 1)).size > 1;

    let html = '<div class="detail-hero">' +
      (heroArtSrc ? '<div class="detail-hero-bg" style="background-image:url(\'' + esc(heroArtSrc) + '\')"></div>' : '') +
      '<div class="detail-hero-scrim"></div>' +
      (heroArtSrc ? '<img class="hero-art" src="' + esc(heroArtSrc) + '"' + (heroArtFb ? ' data-fb="' + esc(heroArtFb) + '"' : '') + ' data-ic="album" onerror="imgFallback(this)" alt="">' : '<div class="hero-art">' + icon('album') + '</div>') +
      '<div class="hero-info"><div class="hero-kind">' + (alb.isSingle ? 'Single' : 'Album') + '</div>' +
      '<h1>' + esc(alb.title) + '</h1>' +
      '<div class="hero-sub"><span class="link-text" onclick="openArtistDetail({id:activeDetail.album.artistId||\'\',name:activeDetail.album.artist||\'\'})">' + esc(alb.artist || 'Unknown Artist') + '</span></div>' +
      '<div class="hero-meta">' +
      [alb.genre, year, rows.length + (rows.length === 1 ? ' track' : ' tracks'), formatTotalDuration(rows)].filter(Boolean).map(x => '<span>' + esc(x) + '</span>').join('<span>·</span>') +
      (traits.includes('hi-res-lossless') ? '<span class="trait-pill hires">Hi-Res Lossless</span>' : traits.includes('lossless') ? '<span class="trait-pill lossless">Lossless</span>' : '') +
      (traits.includes('atmos') ? '<span class="trait-pill">Dolby Atmos</span>' : '') +
      (dlCounts.saved > 0 ? '<span class="trait-pill dl-pill">' + icon('dlDone') + (dlCounts.allDone ? 'Downloaded' : dlCounts.saved + '/' + dlCounts.total) + '</span>' : '') +
      '</div>' +
      (alb.notes ? '<div class="muted" style="max-width:680px;margin:4px 0 0">' + esc(alb.notes) + '</div>' : '') +
      '<div class="hero-actions">' +
      (rows.length ? btn('play', 'Play album', 'playAt(0)', 'primary', 'Play') + btn('shuffle', 'Shuffle', 'mix()', 'secondary', 'Shuffle') : '') +
      (native.available && dlCounts.total > dlCounts.saved ? btn('download', 'Download album', "downloadCollection(shown,'album tracks')", 'tonal', dlCounts.saved ? 'Download remaining' : 'Download album') : '') +
      (showCompleteBtn ? btn('album', 'Show complete album', 'loadFullCatalogAlbum()', 'secondary', d.loadingFull ? 'Loading…' : 'Show complete album') : '') +
      (!alb.isLocalOnly && connected ? syncButtonHtml('alb:' + d.id, d.syncedAt, 'openAlbumDetail(activeDetail.album,true)', 'Sync') : '') +
      '</div></div></div>';

    if (d.loading && !rows.length) {
      html += '<div id="empty">' + icon('album') + '<h3>Loading album…</h3></div>';
    } else if (!rows.length) {
      html += '<div id="empty">' + icon('album') + '<h3>No tracks available</h3></div>';
    } else {
      html += '<div class="row labels no-album"><span>#</span><span>Title</span><span></span><span></span><span style="text-align:right">Time</span><span></span></div><div id="rows">';
      let lastDisc = 0;
      rows.forEach((t, i) => {
        const disc = t.discNumber || 1;
        if (multiDisc && disc !== lastDisc) { html += '<div class="disc-divider">Disc ' + disc + '</div>'; lastDisc = disc; }
        const notInLib = !!d.catalogIds && !libKeys.has(t.song || t.title.toLowerCase());
        html += row(t, i, { hideAlbum: true, hideArt: true, trackNum: true, dimmed: notInLib });
      });
      html += '</div>';
      if (alb.releaseDate || alb.recordLabel || alb.copyright) {
        html += '<div class="album-footer">' +
          [alb.releaseDate ? 'Released ' + alb.releaseDate : '', alb.recordLabel, alb.copyright].filter(Boolean).map(esc).join('<br>') +
          '</div>';
      }
    }
    paintView(html);
    return;
  }

  // Takt-Style Artist Detail View (Requirement #7)
  if (page === 'artistDetail' && activeDetail && activeDetail.kind === 'artistDetail') {
    const d = activeDetail, ar = d.artist;
    if (d.showAllSongs) {
      const allRows = d.allSongIds.map(id => db.get(id)).filter(Boolean);
      shown = allRows;
      let html = '<div class="line toolbar">' + btn('back', 'Back to artist', 'activeDetail.showAllSongs=false;render()', 'secondary', 'Back') +
        '<h2>' + esc(ar.name) + ' · All Songs</h2><div class="spacer"></div>' +
        (allRows.length ? btn('play', 'Play all', 'playAt(0)', 'primary', 'Play all') + btn('shuffle', 'Shuffle', 'mix()', 'secondary', 'Shuffle') : '') + '</div>';
      if (d.allSongsLoading && !allRows.length) {
        html += '<div id="empty">' + icon('songs') + '<h3>Loading all songs…</h3></div>';
      } else {
        html += '<div class="row labels"><span>#</span><span>Title</span><span>Album</span><span></span><span></span><span style="text-align:right">Time</span><span></span></div>' +
          '<div id="rows">' + allRows.map((t, i) => row(t, i)).join('') + '</div>' +
          (d.allSongsHasMore ? '<div style="text-align:center;margin:18px 0">' + btn('plus', 'Load more songs', 'loadArtistAllSongs(false)', 'secondary', d.allSongsLoading ? 'Loading…' : 'Load more songs') + '</div>' : '');
      }
      paintView(html);
      return;
    }

    const topTracks = d.topSongIds.map(id => db.get(id)).filter(Boolean);
    const localTracks = d.localSongIds.map(id => db.get(id)).filter(Boolean);
    const primaryTracks = topTracks.length ? topTracks : localTracks;
    const visibleTop = d.showAllTop ? primaryTracks : primaryTracks.slice(0, 5);
    shown = primaryTracks;
    currentAlbumsList = d.albums || [];
    const heroArtSrc = ar.image ? imgUrl(ar.image, 600) : (primaryTracks[0] ? trackArtSrc(primaryTracks[0], 600) : '');
    const heroArtFb = ar.image ? directAppleArtUrl(ar.image, 600) : (primaryTracks[0] ? trackArtDirectSrc(primaryTracks[0], 600) : '');
    const metaLine = [ar.genres?.slice(0, 2).join(' · '), ar.origin, ar.bornOrFormed].filter(Boolean).join(' · ');
    const isGrid = ensureUiSettings().artistAlbumsGrid !== false;

    let html = '<div class="detail-hero artist-hero">' +
      (heroArtSrc ? '<div class="detail-hero-bg" style="background-image:url(\'' + esc(heroArtSrc) + '\')"></div>' : '') +
      '<div class="detail-hero-scrim"></div>' +
      (heroArtSrc ? '<img class="hero-art" src="' + esc(heroArtSrc) + '"' + (heroArtFb ? ' data-fb="' + esc(heroArtFb) + '"' : '') + ' data-ic="artist" onerror="imgFallback(this)" alt="">' : '<div class="hero-art">' + icon('artist') + '</div>') +
      '<div class="hero-info"><div class="hero-kind">Artist</div><h1>' + esc(ar.name) + '</h1>' +
      (metaLine ? '<div class="hero-meta"><span>' + esc(metaLine) + '</span></div>' : '') +
      '<div class="hero-actions">' +
      (primaryTracks.length ? btn('play', 'Play top songs', 'playAt(0)', 'primary', topTracks.length ? 'Play Top Songs' : 'Play Songs') + btn('shuffle', 'Shuffle', 'mix()', 'secondary', 'Shuffle') : '') +
      (connected && ar.id && /^\d+$/.test(String(ar.id)) ? btn('songs', 'All Songs', 'loadArtistAllSongs(true)', 'tonal', 'All Songs') : '') +
      (connected ? syncButtonHtml('art:' + d.id, d.syncedAt, 'openArtistDetail(activeDetail.artist,true)', 'Sync') : '') +
      '</div></div></div>';

    if (d.loading && !primaryTracks.length && !currentAlbumsList.length) {
      html += '<div id="empty">' + icon('artist') + '<h3>Loading artist…</h3></div>';
    } else {
      if (visibleTop.length) {
        html += '<div class="line toolbar"><h2>' + (topTracks.length ? 'Top Songs' : 'Songs in Library') + '</h2><div class="spacer"></div>' +
          (connected && ar.id && /^\d+$/.test(String(ar.id)) ? '<button class="secondary" onclick="loadArtistAllSongs(true)">All Songs</button>' : '') + '</div>' +
          '<div id="rows">' + visibleTop.map((t, i) => row(t, i)).join('') + '</div>';
        if (primaryTracks.length > 5) {
          html += '<div style="margin:10px 0 6px">' + btn(d.showAllTop ? 'up' : 'down', 'Toggle top tracks', 'activeDetail.showAllTop=!activeDetail.showAllTop;render()', 'secondary', d.showAllTop ? 'Show less' : 'Show all ' + primaryTracks.length + ' top songs') + '</div>';
        }
      }

      if (currentAlbumsList.length) {
        html += '<div class="line toolbar"><h2>Albums &amp; Singles</h2><div class="spacer"></div>' +
          btn(isGrid ? 'rows' : 'grid', 'Switch layout', "setUiOption('artistAlbumsGrid',!S.ui.artistAlbumsGrid);render()", 'icon-btn') + '</div>' +
          '<div class="' + (isGrid ? 'groups' : 'cards-carousel') + '">' +
          currentAlbumsList.map((alb, i) => albumCardHtml(alb, 'openAlbumDetail(currentAlbumsList[' + i + '])')).join('') + '</div>';
      }

      if (ar.bio || ar.origin || ar.bornOrFormed || (ar.genres && ar.genres.length)) {
        html += '<div class="line toolbar"><h2>About ' + esc(ar.name) + '</h2></div><div class="about-card">' +
          (ar.origin ? '<div class="kv-row"><span>Origin</span><span>' + esc(ar.origin) + '</span></div>' : '') +
          (ar.bornOrFormed ? '<div class="kv-row"><span>Active / Born</span><span>' + esc(ar.bornOrFormed) + '</span></div>' : '') +
          (ar.genres && ar.genres.length ? '<div class="kv-row"><span>Genres</span><span>' + esc(ar.genres.join(', ')) + '</span></div>' : '') +
          (ar.bio ? '<p class="' + (d.bioExpanded ? '' : 'clamped') + '" style="margin-top:10px">' + esc(ar.bio) + '</p>' +
            (ar.bio.length > 260 ? '<button class="secondary" onclick="activeDetail.bioExpanded=!activeDetail.bioExpanded;render()">' + (d.bioExpanded ? 'Show less' : 'Read more') + '</button>' : '') : '') +
          '</div>';
      }
    }
    paintView(html);
    return;
  }

  // Unified Takt-Style Library Menu (Requirement #3)
  if (page === 'library') {
    const songsAll = allLibrarySongs();
    const dlCounts = collectionDownloadCounts(songsAll);
    const slideCls = libTabSlideDir > 0 ? ' slide-from-right' : libTabSlideDir < 0 ? ' slide-from-left' : '';
    libTabSlideDir = 0;
    let html = '<div class="line toolbar"><h2>Your Library</h2>' +
      '<div class="seg-tabs" style="margin-left:10px">' +
      [['songs', 'Songs'], ['albums', 'Albums'], ['artists', 'Artists'], ['playlists', 'Playlists']].map(([k, lbl]) =>
        '<button class="' + (libraryTab === k ? 'active' : '') + '" onclick="setLibraryTab(\'' + k + '\')">' + lbl + '</button>'
      ).join('') + '</div><div class="spacer"></div>' +
      (connected ? syncButtonHtml('library', amLibrarySyncedAt, 'syncAM(false)', 'Sync') : '') +
      '</div>';

    if (resumingSession || syncingLibrary) {
      html += '<div class="startup-sync-banner">' + icon('sync') +
        '<div style="min-width:0;flex:1"><b>' + (resumingSession ? 'Connecting to Apple Music…' : 'Synchronizing your library…') + '</b>' +
        '<div class="by">Fetching your songs, albums, playlists, and favorites from Apple Music.</div></div></div>';
    }

    html += '<div class="lib-tab-body' + slideCls + '">';
    if (libraryTab === 'songs') {
      const rows = filterAndSortTracks(songsAll, q);
      shown = rows;
      html += '<div class="chip-row">' +
        [['all', 'All (' + songsAll.length + ')'], ['downloaded', 'Downloaded (' + dlCounts.saved + ')'], ['apple', 'Apple Music'], ['local', 'Local files']].map(([k, lbl]) =>
          '<button class="chip ' + (libraryFilter === k ? 'active' : '') + '" onclick="libraryFilter=\'' + k + '\';render()">' + lbl + '</button>'
        ).join('') +
        '<div class="spacer"></div>' +
        (rows.length ? btn('play', 'Play', 'playAt(0)', 'primary', 'Play') + btn('shuffle', 'Shuffle', 'mix()', 'secondary', 'Shuffle') : '') +
        (native.available && dlCounts.total > dlCounts.saved ? btn('download', 'Download all', "downloadCollection(shown,'library songs')", 'tonal', 'Download') : '') +
        '<select aria-label="Sort tracks" onchange="S.sort=this.value;save();render()">' +
        ['Title', 'Artist', 'Album', 'Newest'].map(o => '<option ' + (o === S.sort ? 'selected' : '') + '>' + o + '</option>').join('') + '</select></div>';
      if (!rows.length) {
        if (resumingSession || syncingLibrary) {
          html += '<div id="empty">' + icon('sync') + '<h3>Synchronizing your library…</h3><p>Your Apple Music songs will appear automatically as soon as sync completes.</p></div>';
        } else {
          html += '<div id="empty">' + icon('songs') + '<h3>' + (q ? 'No matching songs' : 'No songs in this view') + '</h3>' +
            '<p>' + (q ? 'Press Enter in the search bar to search Apple Music.' : 'Import local music folders or connect Apple Music to populate your library.') + '</p>' +
            '<div class="line" style="justify-content:center">' + btn('folder', 'Add folder', "send('folder')", 'primary', 'Add folder') + (!configured ? btn('apple', 'Apple Music', "go('apple')", 'secondary', 'Connect Apple Music') : '') + '</div></div>';
        }
      } else {
        html += '<div class="row labels"><span>#</span><span>Title</span><span>Album</span><span></span><span></span><span style="text-align:right">Time</span><span></span></div>' +
          '<div id="rows">' + rows.map((t, i) => row(t, i)).join('') + '</div>';
      }
    } else if (libraryTab === 'albums') {
      shown = [];
      let albums = buildUnifiedAlbums();
      if (q) albums = albums.filter(x => (x.title + ' ' + x.artist).toLowerCase().includes(q));
      albums.sort((x, y) => x.title.localeCompare(y.title));
      currentAlbumsList = albums;
      if (!albums.length) html += '<div id="empty">' + icon('album') + '<h3>No albums yet</h3><p>Sync Apple Music or import local folders to browse albums.</p></div>';
      else html += '<div class="groups">' + albums.map((alb, i) => albumCardHtml(alb, 'openAlbumDetail(currentAlbumsList[' + i + '])')).join('') + '</div>';
    } else if (libraryTab === 'artists') {
      shown = [];
      let artists = buildUnifiedArtists();
      if (q) artists = artists.filter(x => x.name.toLowerCase().includes(q));
      artists.sort((x, y) => x.name.localeCompare(y.name));
      currentArtistsList = artists;
      if (!artists.length) html += '<div id="empty">' + icon('artist') + '<h3>No artists yet</h3><p>Sync Apple Music or import local tracks to explore artists.</p></div>';
      else html += '<div class="groups">' + artists.map((ar, i) => artistCardHtml(ar, 'openArtistDetail(currentArtistsList[' + i + '])')).join('') + '</div>';
    } else {
      shown = [];
      html += '<div class="line" style="margin-bottom:14px">' + btn('plus', 'New local playlist', 'editList()', 'primary', 'New playlist') + '</div><div class="groups">' +
        S.lists.map((l, i) => {
          const first = l.ids.map(id => db.get(id)).find(Boolean);
          return '<div class="group" onclick="go(' + i + ')"><div class="group-art-wrap">' + artHtml(first, 320, 'list') + '</div><b>' + esc(l.name) + '</b><span class="by">Local · ' + l.ids.length + ' tracks</span></div>';
        }).join('') +
        amLists.map((l, i) => {
          const cached = amPlaylistCache.get(l.id);
          const artUrl = l.attributes?.artwork?.url || l._art || cached?.artwork || '';
          const counts = cached ? collectionDownloadCounts(cached.tracks) : null;
          return '<div class="group" onclick="openAMPlaylist(' + i + ')"><div class="group-art-wrap">' + rawArtHtml(artUrl, 320, 'list') +
            (counts && counts.saved > 0 ? '<span class="card-badge">' + icon('dlDone') + (counts.allDone ? '' : counts.saved + '/' + counts.total) + '</span>' : '') +
            '</div><b>' + esc(l.attributes?.name || 'Playlist') + '</b><span class="by">Apple Music' + (cached ? ' · ' + cached.tracks.length + ' tracks' : '') + '</span></div>';
        }).join('') + '</div>';
    }
    html += '</div>';
    paintView(html);
    return;
  }

  // Albums Index View (Sidebar -> Albums)
  if (page === 'album') {
    shown = [];
    let albums = buildUnifiedAlbums();
    if (q) albums = albums.filter(x => (x.title + ' ' + x.artist).toLowerCase().includes(q));
    albums.sort((x, y) => x.title.localeCompare(y.title));
    currentAlbumsList = albums;
    let html = '<div class="line toolbar"><h2>Albums</h2><span class="by" style="margin-left:6px">' + albums.length + '</span><div class="spacer"></div>' +
      (q ? btn('apple', 'Search Apple Music', "searchAM($('q').value.trim())", 'secondary', 'Search Apple Music') : '') + '</div>';
    if (!albums.length) html += '<div id="empty">' + icon('album') + '<h3>No albums yet</h3><p>Connect Apple Music or add local folders to browse albums.</p></div>';
    else html += '<div class="groups">' + albums.map((alb, i) => albumCardHtml(alb, 'openAlbumDetail(currentAlbumsList[' + i + '])')).join('') + '</div>';
    paintView(html);
    return;
  }

  // Artists Index View (Sidebar -> Artists)
  if (page === 'artist') {
    shown = [];
    let artists = buildUnifiedArtists();
    if (q) artists = artists.filter(x => x.name.toLowerCase().includes(q));
    artists.sort((x, y) => x.name.localeCompare(y.name));
    currentArtistsList = artists;
    let html = '<div class="line toolbar"><h2>Artists</h2><span class="by" style="margin-left:6px">' + artists.length + '</span><div class="spacer"></div>' +
      (q ? btn('apple', 'Search Apple Music', "searchAM($('q').value.trim())", 'secondary', 'Search Apple Music') : '') + '</div>';
    if (!artists.length) html += '<div id="empty">' + icon('artist') + '<h3>No artists yet</h3><p>Connect Apple Music or add local folders to explore artists.</p></div>';
    else html += '<div class="groups">' + artists.map((ar, i) => artistCardHtml(ar, 'openArtistDetail(currentArtistsList[' + i + '])')).join('') + '</div>';
    paintView(html);
    return;
  }

  // Standard Song List Views (Local Playlist, Favorites, Recent, Queue, Downloads)
  const list = typeof page === 'number' ? S.lists[page] : null;
  const downloadsList = [...db.values()].filter(t => t.nativeLocal).map(t => t.id);
  const ordered = list?.ids || ({ downloads: downloadsList, recent: S.history, queue: S.queue })[page];
  let rows = page === 'heart'
    ? allFavoritedTracks()
    : (ordered ? ordered.map(id => db.get(id)).filter(Boolean) : allLibrarySongs());
  if (q) rows = rows.filter(t => (t.title + ' ' + t.artist + ' ' + t.album).toLowerCase().includes(q));
  if (!ordered && page !== 'heart') {
    if (S.sort === 'Newest') rows.reverse();
    else rows.sort((x, y) => String(x[S.sort.toLowerCase()] || '').localeCompare(String(y[S.sort.toLowerCase()] || ''), undefined, { numeric: true }));
  }
  shown = rows;
  const title = list?.name || navNames[page] || 'Songs';
  const count = rows.length;
  const empty = !count && !q && page === 'songs';
  const hero = page === 'songs' && !q;
  const actions = btn('play', 'Play all', 'playAt(0)', 'primary', 'Play all') + btn('shuffle', 'Shuffle', 'mix()', 'secondary', 'Shuffle');

  let html = '';
  if (hero) {
    const artistCount = new Set(rows.map(t => t.artist)).size;
    const dlCounts = collectionDownloadCounts(rows);
    html += '<div id="hero"><div id="disc"></div><div class="cap">Music Library</div><h1>Songs</h1><p>' +
      (empty ? 'Bring your local lossless tracks and Apple Music library together.' :
        count + ' song' + (count === 1 ? '' : 's') + ' · ' + artistCount + ' artist' + (artistCount === 1 ? '' : 's') +
        (dlCounts.saved ? ' · ' + dlCounts.saved + ' downloaded offline' : '')) +
      '</p><div class="line">' + (empty
        ? btn('folder', 'Add folder', "send('folder')", 'primary', 'Add folder') + btn('apple', 'Connect Apple Music', "go('apple')", 'secondary', 'Apple Music')
        : actions) + '</div></div>';
  }
  html += '<div class="line toolbar"><h2 class="cut">' + esc(q ? 'Results · ' + count : title) + '</h2><div class="spacer"></div>';
  if (page === 'songs' && connected) html += syncButtonHtml('library', amLibrarySyncedAt, 'syncAM(false)', 'Sync');
  if (page === 'downloads') html += btn('folder', 'Open Music\\Vellune', "send('openDownloads')", 'secondary', 'Open Music\\Vellune');
  if (q) html += btn('apple', 'Search Apple Music', "searchAM($('q').value.trim())", 'secondary', 'Search Apple Music');
  if (list) html += btn('more', 'Playlist options', 'listOptions(event)', 'icon-btn');
  if (count && !hero && !q) html += actions;
  if (!ordered && count) {
    html += '<select aria-label="Sort tracks" onchange="S.sort=this.value;save();render()">' +
      ['Title', 'Artist', 'Album', 'Newest'].map(o => '<option ' + (o === S.sort ? 'selected' : '') + '>' + o + '</option>').join('') + '</select>';
  }
  html += '</div>';
  if (page === 'downloads') html += downloadProgressHtml();
  if (!count) {
    html += '<div id="empty">' + icon(q ? 'search' : page === 'downloads' ? 'download' : 'songs') +
      '<h3>' + (q ? 'No matching tracks' : empty ? 'No songs yet' : list ? 'This playlist is empty' : page === 'recent' ? 'No listening history' : page === 'queue' ? 'Your queue is empty' : page === 'heart' ? 'No favorites yet' : page === 'downloads' ? 'No downloads yet' : 'No music yet') + '</h3>' +
      '<p>' + (q ? 'Press Enter in the search bar to search Apple Music.' : empty ? 'Add a local folder or connect Apple Music.' : list ? 'Use the ••• menu on any song to add it here.' : page === 'heart' ? 'Click the heart icon on a song to save it here.' : page === 'downloads' ? 'Click the download icon on any Apple Music track or playlist. Files are saved to Music\\Vellune and play offline.' : 'Play a song from your library to get started.') + '</p>' +
      (empty ? btn('apple', 'Open Apple Music', "go('apple')", 'primary', 'Open Apple Music') : btn('library', 'Open Library', "go('library')", 'secondary', 'Browse Library')) + '</div>';
  } else {
    html += '<div class="row labels"><span>#</span><span>Title</span><span>Album</span><span></span><span></span><span style="text-align:right">Time</span><span></span></div>' +
      '<div id="rows">' + rows.map((t, i) => row(t, i)).join('') + '</div>';
  }
  paintView(html);
}

// ---- Floating Mini-Player & Takt List Jump Overlay (Scroll-Hide & Smooth Reappear) ----
let lastViewScrollTop = 0, miniScrollAccum = 0, miniRevealTimer = 0;
let miniHovered = false, miniDragging = false, listJumpHovered = false;
function isJumpableListPage() {
  if (typeof page === 'number') return true;
  if (['amPlaylist', 'albumDetail', 'heart', 'recent', 'downloads', 'queue'].includes(page)) return true;
  if (page === 'library' && libraryTab === 'songs') return true;
  if (page === 'charts' && activeDetail && activeDetail.type === 'songs') return true;
  if (page === 'artistDetail' && activeDetail && activeDetail.showAllSongs) return true;
  return false;
}
function findCurrentRowElement() {
  const container = $('rows');
  const t = track();
  if (!container || !t) return null;
  if (page === 'queue' && !$('q').value) {
    return container.querySelector('.row[data-row-idx="' + S.idx + '"]');
  }
  const byId = container.querySelector('.row[data-track-id="' + CSS.escape(t.id) + '"]');
  if (byId) return byId;
  if (t.song) {
    return container.querySelector('.row[data-song-id="' + CSS.escape(String(t.song)) + '"]');
  }
  return null;
}
function updateListJumpOverlay() {
  const box = $('listJump');
  if (!box) return;
  const v = $('view');
  const canScroll = v && (v.scrollHeight > v.clientHeight + 48);
  const show = isJumpableListPage() && shown.length > 0 && canScroll && !npOpen;
  box.hidden = !show;
  if (!show) return;
  const curBtn = $('jumpCurrent');
  if (curBtn) {
    const t = track();
    const curSong = t && t.song ? String(t.song) : '';
    const hasCur = !!t && shown.some(r => r && (r.id === t.id || (curSong && String(r.song || '') === curSong)));
    curBtn.disabled = !hasCur;
    curBtn.title = hasCur ? ('Jump to currently playing: ' + t.title) : 'Current song is not in this list';
  }
}
function jumpListTop() {
  const v = $('view');
  if (v) v.scrollTo({ top: 0, behavior: 'smooth' });
}
function jumpListBottom() {
  const v = $('view');
  if (v) v.scrollTo({ top: v.scrollHeight, behavior: 'smooth' });
}
function jumpListCurrent() {
  const el = findCurrentRowElement();
  const v = $('view');
  if (!el || !v) { note('Currently playing song is not in this list'); return; }
  const targetTop = Math.max(0, el.offsetTop - Math.max(80, v.clientHeight * 0.36));
  v.scrollTo({ top: targetTop, behavior: 'smooth' });
  el.classList.remove('jump-flash');
  void el.offsetWidth;
  el.classList.add('jump-flash');
}
function hideMiniPlayerOnScroll() {
  const f = $('miniPlayer');
  if (!f || miniHovered || miniDragging || listJumpHovered || ensureUiSettings().autoHideMiniPlayer === false) return;
  f.classList.add('scroll-hidden');
  if ($('listJump')) $('listJump').classList.add('scroll-hidden');
}
function revealMiniPlayer() {
  clearTimeout(miniRevealTimer);
  miniScrollAccum = 0;
  const f = $('miniPlayer');
  if (f) f.classList.remove('scroll-hidden');
  if ($('listJump')) $('listJump').classList.remove('scroll-hidden');
}
function scheduleMiniReveal(delayMs = 420) {
  clearTimeout(miniRevealTimer);
  miniRevealTimer = setTimeout(revealMiniPlayer, delayMs);
}
$('miniPlayer').addEventListener('mouseenter', () => { miniHovered = true; revealMiniPlayer(); });
$('miniPlayer').addEventListener('mouseleave', () => { miniHovered = false; });
$('miniPlayer').addEventListener('pointerdown', () => { miniDragging = true; revealMiniPlayer(); });
if ($('listJump')) {
  $('listJump').addEventListener('mouseenter', () => { listJumpHovered = true; revealMiniPlayer(); });
  $('listJump').addEventListener('mouseleave', () => { listJumpHovered = false; });
}
window.addEventListener('pointerup', () => { miniDragging = false; scrubbingEl = null; });
window.addEventListener('blur', () => { miniDragging = false; scrubbingEl = null; });
window.addEventListener('mousemove', e => {
  if (e.clientY >= innerHeight - 108 && $('miniPlayer').classList.contains('scroll-hidden')) {
    revealMiniPlayer();
  }
}, { passive: true });
window.addEventListener('resize', () => {
  updateListJumpOverlay();
  if (page === 'settings' && settingsTab === 'audio') drawEqResponseGraph();
  if (!npOpen) syncNpMorphOrigin();
}, { passive: true });

$('view').onscroll = () => {
  const v = $('view');
  const curTop = v.scrollTop;
  const dy = Math.abs(curTop - lastViewScrollTop);
  lastViewScrollTop = curTop;

  if (ensureUiSettings().autoHideMiniPlayer !== false && !miniHovered && !miniDragging && !listJumpHovered) {
    const canScroll = v.scrollHeight > v.clientHeight + 40;
    if (canScroll && dy >= 1) {
      if ($('miniPlayer').classList.contains('scroll-hidden')) {
        scheduleMiniReveal(420);
      } else {
        miniScrollAccum += dy;
        if (miniScrollAccum >= 22 && curTop > 12) {
          miniScrollAccum = 0;
          hideMiniPlayerOnScroll();
          scheduleMiniReveal(420);
        }
      }
    }
    if (curTop <= 4) scheduleMiniReveal(120);
  }
};

// ---- Popups, Modals & Menus ----
function popup(e, items) {
  const m = $('menu');
  m.replaceChildren();
  items.forEach(item => {
    if (item === '---') { const sep = document.createElement('div'); sep.className = 'menu-sep'; m.append(sep); return; }
    const [text, fn, cls] = item;
    const b = document.createElement('button');
    b.textContent = text;
    if (cls) b.className = cls;
    b.onclick = () => { m.hidden = true; fn(); };
    m.append(b);
  });
  m.hidden = false;
  m.style.left = Math.min(e.clientX, innerWidth - m.offsetWidth - 10) + 'px';
  m.style.top = Math.min(e.clientY, innerHeight - m.offsetHeight - 10) + 'px';
}
document.addEventListener('pointerdown', e => { if (!e.target.closest('#menu')) $('menu').hidden = true; });
function modal(title, body, kind = '') {
  const d = $('modal');
  if (d.open) d.close();
  d.dataset.kind = kind;
  d.innerHTML = '<div class="line"><h2 class="cut">' + esc(title) + '</h2><div class="spacer"></div>' + btn('close', 'Close', "$('modal').close()", 'icon-btn') + '</div>' + body;
  d.showModal();
}
function confirmDo(title, msg, fn) {
  modal(title, '<p>' + esc(msg) + '</p><div class="line"><button class="danger-btn" id="yes">Confirm</button><button class="secondary" onclick="$(\'modal\').close()">Cancel</button></div>');
  $('yes').onclick = () => { $('modal').close(); fn(); };
}
function editList(id, rename = false) {
  modal(rename ? 'Rename playlist' : 'New playlist', '<form id="create"><input required maxlength="70" id="name" placeholder="Playlist name"><button class="primary">Save playlist</button></form>');
  $('name').value = rename ? S.lists[page].name : '';
  $('name').focus();
  $('create').onsubmit = e => {
    e.preventDefault();
    const name = $('name').value.trim(); if (!name) return;
    if (rename) S.lists[page].name = name; else S.lists.push({ name, ids: id ? [id] : [] });
    $('modal').close(); save();
    if (id) { nav(); note('Saved to ' + name); } else go(rename ? page : S.lists.length - 1);
  };
}
function listOptions(e) {
  popup(e, [
    ['Rename playlist', () => editList(null, true)],
    '---',
    ['Delete playlist', () => confirmDo('Delete playlist?', 'Your audio files stay safely on disk.', () => { S.lists.splice(page, 1); go('library'); save(); }), 'danger']
  ]);
}
function favorite(id) {
  if (!id) return;
  const t = db.get(id);
  if (t) {
    const wantFav = !isTrackFavorited(t);
    syncFavoriteToApple(t, wantFav);
  } else {
    S.fav = S.fav.includes(id) ? S.fav.filter(x => x !== id) : [id, ...S.fav];
  }
  save();
  if (page === 'heart') render();
  else { nav(); syncPlayingRows(); }
  player();
}
function options(e, i) {
  const t = shown[i]; if (!t) return;
  const id = t.id;
  const dlEntry = getDownloadedTrack(t);
  function add(pos) { S.queue.splice(pos, 0, id); save(); render(); note('Added to queue'); }
  const items = [
    ['Play next', () => add(S.idx + 1)],
    ['Add to queue', () => add(S.queue.length)],
    ['Add to local playlist', () => {
      modal('Add to playlist', '<button class="choice" onclick="editList(\'' + id + '\')">＋ New playlist</button>' +
        S.lists.map((l, idx) => '<button class="choice" data-list="' + idx + '"><span class="cut">' + esc(l.name) + '</span></button>').join(''));
      $('modal').querySelectorAll('[data-list]').forEach(b => b.onclick = () => {
        const l = S.lists[b.dataset.list]; if (!l.ids.includes(id)) l.ids.push(id);
        save(); render(); $('modal').close(); note('Saved to ' + l.name);
      });
    }],
    '---'
  ];
  if (t.artist && t.artist.toLowerCase() !== 'unknown artist') items.push(['Go to Artist', () => openArtistForTrack(t)]);
  if (t.album && t.album.toLowerCase() !== 'unknown album') items.push(['Go to Album', () => openAlbumForTrack(t)]);
  if (connected) items.push(['Search on Apple Music', () => searchAM(t.artist + ' ' + t.title)]);
  items.push('---');
  if (t.apple && !dlEntry && native.available) {
    items.push(['Download Lossless (ALAC)', () => downloadSong(id, 'lossless')]);
    items.push(['Download Hi-Res Lossless', () => downloadSong(id, 'hires')]);
  }
  if (dlEntry) {
    items.push(['Show downloaded file in Explorer', () => send('show:' + dlEntry.id)]);
    items.push(['Delete downloaded file', () => confirmDo('Delete download?', 'Delete the offline ALAC file for “' + t.title + '” from disk?', () => send('deleteDownload:' + dlEntry.id)), 'danger']);
  } else if (!t.apple) {
    items.push(['Show in Explorer', () => send('show:' + id)]);
  }
  if (typeof page === 'number') {
    items.push(['Remove from playlist', () => { S.lists[page].ids = S.lists[page].ids.filter(x => x !== id); save(); render(); }, 'danger']);
  }
  if (page === 'queue' && !$('q').value && i !== S.idx) {
    items.push(['Remove from queue', () => { S.queue.splice(i, 1); if (i < S.idx) S.idx--; save(); render(); }, 'danger']);
  }
  if (!t.apple && !t.nativeLocal) {
    items.push(['Remove from library', () => scanning ? note('Wait for import to finish') : confirmDo('Remove song?', t.title + ' will stay on disk.', () => send('remove:' + id)), 'danger']);
  }
  popup(e, items);
}

// =========================================================================
// TAKT OKLAB ARTWORK PALETTE + AMBIENT MESH BACKDROP + WAVY PROGRESS ENGINE
// =========================================================================
const DEFAULT_PALETTE = {
  base: [18, 16, 26],
  primary: [58, 36, 73],
  secondary: [31, 53, 82],
  accent: [90, 42, 62]
};
const paletteCache = new Map();
let targetPalette = DEFAULT_PALETTE;
let currentPalette = clonePalette(DEFAULT_PALETTE);
let lastPaletteSrc = '';

function clonePalette(p) {
  return { base: p.base.slice(), primary: p.primary.slice(), secondary: p.secondary.slice(), accent: p.accent.slice() };
}
function lerpRgb(a3, b3, t) {
  return [a3[0] + (b3[0] - a3[0]) * t, a3[1] + (b3[1] - a3[1]) * t, a3[2] + (b3[2] - a3[2]) * t];
}
function rgbaStr(rgb, alpha) {
  return 'rgba(' + Math.round(rgb[0]) + ',' + Math.round(rgb[1]) + ',' + Math.round(rgb[2]) + ',' + alpha.toFixed(3) + ')';
}
// Direct port of Takt's OKLab quantization clustering from ArtworkPalette.kt
function srgbToLinear(c) { return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); }
function linearToSrgb(c) { return c <= 0.0031308 ? 12.92 * c : 1.055 * Math.pow(Math.max(0, c), 1 / 2.4) - 0.055; }
function rgbToOklab(r, g, b) {
  const rl = srgbToLinear(r / 255), gl = srgbToLinear(g / 255), bl = srgbToLinear(b / 255);
  const l = Math.cbrt(0.4122214708 * rl + 0.5363325363 * gl + 0.0514459929 * bl);
  const m = Math.cbrt(0.2119034982 * rl + 0.6806995451 * gl + 0.1073969566 * bl);
  const s = Math.cbrt(0.0883024619 * rl + 0.2817188376 * gl + 0.6299787005 * bl);
  return [
    0.2104542553 * l + 0.7936177850 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.4285922050 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.8086757660 * s
  ];
}
function oklabToRgb(L, A, B) {
  const l = Math.pow(L + 0.3963377774 * A + 0.2158037573 * B, 3);
  const m = Math.pow(L - 0.1055613458 * A - 0.0638541728 * B, 3);
  const s = Math.pow(L - 0.0894841775 * A - 1.2914855480 * B, 3);
  let r = clamp(linearToSrgb(+4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s), 0, 1);
  let g = clamp(linearToSrgb(-1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s), 0, 1);
  let b = clamp(linearToSrgb(-0.0041960863 * l - 0.7034186147 * m + 1.7076147010 * s), 0, 1);
  const lum = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  const gain = Math.sqrt(0.18 / Math.max(lum, 0.18));
  return [clamp(r * gain * 255, 0, 255), clamp(g * gain * 255, 0, 255), clamp(b * gain * 255, 0, 255)];
}
function extractPaletteFromImage(img) {
  try {
    const cv = document.createElement('canvas');
    cv.width = 48; cv.height = 48;
    const g = cv.getContext('2d', { willReadFrequently: true });
    g.drawImage(img, 0, 0, 48, 48);
    const data = g.getImageData(0, 0, 48, 48).data;
    const bins = new Map();
    let total = 0;
    for (let i = 0; i < data.length; i += 4) {
      if (data[i + 3] < 128) continue;
      const [L, A, B] = rgbToOklab(data[i], data[i + 1], data[i + 2]);
      const key = (Math.round(L * 18) << 16) | (Math.round((A + 0.5) * 18) << 8) | Math.round((B + 0.5) * 18);
      let c = bins.get(key);
      if (!c) { c = { count: 0, l: 0, a: 0, b: 0 }; bins.set(key, c); }
      c.count++;
      const f = 1 / c.count;
      c.l += (L - c.l) * f; c.a += (A - c.a) * f; c.b += (B - c.b) * f;
      total++;
    }
    if (!total) return DEFAULT_PALETTE;
    const sorted = [...bins.values()].sort((x, y) => y.count - x.count);
    const groups = [];
    for (const cell of sorted) {
      let best = null, bestD = Infinity;
      for (const grp of groups) {
        const dl = grp.l - cell.l, da = grp.a - cell.a, dbv = grp.b - cell.b;
        const d2 = dl * dl + da * da + dbv * dbv;
        if (d2 < bestD) { bestD = d2; best = grp; }
      }
      if (best && bestD < 0.01) {
        best.count += cell.count;
        const f = cell.count / best.count;
        best.l += (cell.l - best.l) * f; best.a += (cell.a - best.a) * f; best.b += (cell.b - best.b) * f;
      } else {
        groups.push({ count: cell.count, l: cell.l, a: cell.a, b: cell.b });
      }
    }
    groups.sort((x, y) => y.count - x.count);
    const main = groups[0];
    const tone = (cl, light) => {
      const sc = Math.min(1, light / Math.max(cl.l, 0.001));
      return oklabToRgb(light, cl.a * sc, cl.b * sc);
    };
    const light = clamp(main.l, 0.34, 0.50);
    const sup = (idx, fallbackLight, lo, hi) => {
      const fb = tone(main, fallbackLight);
      const cl = groups[idx];
      if (!cl) return fb;
      const strength = Math.sqrt(Math.min(1, cl.count / (0.28 * total)));
      return lerpRgb(fb, tone(cl, clamp(cl.l, lo, hi)), strength);
    };
    return {
      base: tone(main, 0.13 + main.l * 0.07),
      primary: tone(main, light),
      secondary: sup(1, light * 0.78, 0.28, 0.48),
      accent: sup(2, light + 0.04, 0.36, 0.52)
    };
  } catch {
    return DEFAULT_PALETTE;
  }
}
function updateArtworkPaletteForTrack(t) {
  const src = trackArtSrc(t, 128);
  if (src === lastPaletteSrc) return;
  lastPaletteSrc = src;
  if (!src) { targetPalette = DEFAULT_PALETTE; return; }
  if (paletteCache.has(src)) { targetPalette = paletteCache.get(src); return; }
  const im = new Image();
  im.onload = () => {
    const pal = extractPaletteFromImage(im);
    paletteCache.set(src, pal);
    if (lastPaletteSrc === src) targetPalette = pal;
  };
  im.onerror = () => { if (lastPaletteSrc === src) targetPalette = DEFAULT_PALETTE; };
  im.src = src;
}

// Smooth 60fps Canvas Mesh + Wavy Progress + Silky Lyrics Scroll Loop
let animRunning = false, lastTintKey = '';
function currentPlaybackSeconds() {
  if (scrubbingEl) return scrubPreviewSec;
  if (isAM()) {
    let cur = remote.currentTime || 0;
    if (!remote.paused && !remote.loading && remote._ts) {
      const elapsed = clamp((performance.now() - remote._ts) / 1000, 0, 0.75);
      cur = Math.min(remote.duration || cur + elapsed, cur + elapsed);
    }
    return cur;
  }
  return a.currentTime || 0;
}
function stepSmoothLyricsScroll(dt) {
  if (npLyricsTargetScroll === null || !npOpen || !npLyricsMode || npLyricsBrowsing) return;
  const scroll = $('npLyricsScroll');
  if (!scroll) { npLyricsTargetScroll = null; return; }
  const diff = npLyricsTargetScroll - scroll.scrollTop;
  if (Math.abs(diff) <= 0.45) {
    scroll.scrollTop = npLyricsTargetScroll;
    npLyricsTargetScroll = null;
  } else {
    const factor = 1 - Math.exp(-7.8 * dt);
    scroll.scrollTop += diff * factor;
  }
}
function ensureAnimLoop() {
  if (animRunning) return;
  animRunning = true;
  let lastTs = performance.now();
  function frame(now) {
    const dt = Math.min(0.05, (now - lastTs) / 1000);
    lastTs = now;
    const ease = Math.min(1, dt * 3.2);
    currentPalette.base = lerpRgb(currentPalette.base, targetPalette.base, ease);
    currentPalette.primary = lerpRgb(currentPalette.primary, targetPalette.primary, ease);
    currentPalette.secondary = lerpRgb(currentPalette.secondary, targetPalette.secondary, ease);
    currentPalette.accent = lerpRgb(currentPalette.accent, targetPalette.accent, ease);

    const ui = ensureUiSettings();
    const inMorph = now < npAnimFreezeUntil;
    if (!npOpen && !inMorph) drawMiniMesh(now, ui);
    if (npOpen) {
      if (!inMorph && (now - lastNpMeshDraw >= 32)) {
        lastNpMeshDraw = now;
        drawNpMesh(now, ui);
      }
      drawNpProgress(now, ui);
      if (npLyricsMode) {
        if (npLyricsData && npLyricsData.isSynced) updateActiveLyricLine(false);
        stepSmoothLyricsScroll(dt);
      }
    }
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}
function resizeCanvas(cv, scale = 1, maxW = 0, maxH = 0) {
  const r = cv.getBoundingClientRect();
  let w = Math.max(1, Math.round(r.width * scale)), h = Math.max(1, Math.round(r.height * scale));
  if (maxW > 0 && w > maxW) w = maxW;
  if (maxH > 0 && h > maxH) h = maxH;
  if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
  return [w, h];
}
function drawMiniMesh(now, ui) {
  const cv = $('miniMesh'); if (!cv) return;
  const [w, h] = resizeCanvas(cv, 0.5, 520, 64);
  const g = cv.getContext('2d');
  g.clearRect(0, 0, w, h);
  if (!ui.miniBackdrop || !track()) {
    if (lastTintKey !== 'default') {
      lastTintKey = 'default';
      document.documentElement.style.removeProperty('--mini-tint-a');
      document.documentElement.style.removeProperty('--mini-tint-b');
    }
    return;
  }
  const intensity = clamp((ui.miniIntensity || 78) / 100, 0.1, 1);
  const tintA = rgbaStr(lerpRgb(currentPalette.base, currentPalette.primary, 0.42 * intensity), 0.92);
  const tintB = rgbaStr(lerpRgb(currentPalette.base, currentPalette.secondary, 0.34 * intensity), 0.94);
  const tintKey = tintA + '|' + tintB;
  if (tintKey !== lastTintKey) {
    lastTintKey = tintKey;
    document.documentElement.style.setProperty('--mini-tint-a', tintA);
    document.documentElement.style.setProperty('--mini-tint-b', tintB);
  }
  const animate = ui.animateBackdrop && !media().paused;
  const t = animate ? now / 1000 : 1.4;
  const pA = (t * Math.PI * 2) / 9.5;
  const pB = (t * Math.PI * 2) / 13.8;
  const pC = (t * Math.PI * 2) / 18.2;
  const t1 = Math.sin(pA) * 0.5 + 0.5;
  const t2 = Math.cos(pB) * 0.5 + 0.5;
  const b1 = lerpRgb(currentPalette.primary, currentPalette.accent, t1 * 0.75);
  const b2 = lerpRgb(currentPalette.secondary, currentPalette.primary, t2 * 0.7);
  const grad = g.createLinearGradient(0, 0, w, 0);
  grad.addColorStop(0, rgbaStr(lerpRgb(currentPalette.base, b1, 0.48), 0.75 * intensity));
  grad.addColorStop(0.5, rgbaStr(lerpRgb(currentPalette.base, currentPalette.secondary, 0.3), 0.65 * intensity));
  grad.addColorStop(1, rgbaStr(lerpRgb(currentPalette.base, b2, 0.45), 0.75 * intensity));
  g.fillStyle = grad;
  g.fillRect(0, 0, w, h);

  const r1 = Math.max(w * 0.36, h * 1.6);
  const c1x = w * (0.45 + 0.38 * Math.cos(pA)), c1y = h * (0.48 + 0.35 * Math.sin(pB));
  const rg1 = g.createRadialGradient(c1x, c1y, 0, c1x, c1y, r1);
  rg1.addColorStop(0, rgbaStr(b1, 0.78 * intensity));
  rg1.addColorStop(1, rgbaStr(b1, 0));
  g.fillStyle = rg1; g.fillRect(0, 0, w, h);

  const r2 = Math.max(w * 0.32, h * 1.45);
  const c2x = w * (0.55 - 0.36 * Math.sin(pC)), c2y = h * (0.52 - 0.32 * Math.cos(pA));
  const rg2 = g.createRadialGradient(c2x, c2y, 0, c2x, c2y, r2);
  rg2.addColorStop(0, rgbaStr(b2, 0.72 * intensity));
  rg2.addColorStop(1, rgbaStr(b2, 0));
  g.fillStyle = rg2; g.fillRect(0, 0, w, h);

  g.fillStyle = 'rgba(10,9,14,0.22)';
  g.fillRect(0, 0, w, h);
}
function drawNpMesh(now, ui) {
  const cv = $('npMesh'); if (!cv) return;
  const [w, h] = resizeCanvas(cv, 0.35, 440, 260);
  const g = cv.getContext('2d');
  if (!ui.artworkBackdrop) {
    g.fillStyle = '#111017';
    g.fillRect(0, 0, w, h);
    return;
  }
  const animate = ui.animateBackdrop;
  const t = animate ? now / 1000 : 2.1;
  // Exact Takt periods: 18s, 25s, 33s
  const pA = (t * Math.PI * 2) / 18;
  const pB = (t * Math.PI * 2) / 25;
  const pC = (t * Math.PI * 2) / 33;
  const t1 = Math.sin(pA) * 0.5 + 0.5;
  const t2 = Math.sin(pB) * 0.5 + 0.5;
  const t3 = Math.cos(pC) * 0.5 + 0.5;

  const blob1 = lerpRgb(currentPalette.primary, currentPalette.accent, t1 * 0.65);
  const blob2 = lerpRgb(currentPalette.secondary, currentPalette.primary, t2 * 0.65);
  const blob3 = lerpRgb(currentPalette.accent, currentPalette.secondary, t3 * 0.65);
  const topTint = lerpRgb(currentPalette.base, blob1, 0.36);
  const botTint = lerpRgb(currentPalette.base, blob2, 0.24);

  const bgGrad = g.createLinearGradient(0, 0, 0, h);
  bgGrad.addColorStop(0, rgbaStr(topTint, 1));
  bgGrad.addColorStop(0.5, rgbaStr(currentPalette.base, 1));
  bgGrad.addColorStop(1, rgbaStr(botTint, 1));
  g.fillStyle = bgGrad;
  g.fillRect(0, 0, w, h);

  const rad = Math.max(w, h) * 0.84;
  const blobs = [
    [w * (0.22 + 0.24 * Math.cos(pA)), h * (0.18 + 0.14 * Math.sin(pB)), rad, blob1, 0.88],
    [w * (0.78 + 0.20 * Math.sin(pB)), h * (0.42 + 0.18 * Math.cos(pC)), rad * 0.95, blob2, 0.82],
    [w * (0.35 + 0.30 * Math.sin(pC)), h * (0.76 + 0.14 * Math.cos(pA)), rad * 0.90, blob3, 0.72]
  ];
  for (const [cx, cy, r, col, alpha] of blobs) {
    const rg = g.createRadialGradient(cx, cy, 0, cx, cy, r);
    rg.addColorStop(0, rgbaStr(col, alpha));
    rg.addColorStop(1, rgbaStr(col, 0));
    g.fillStyle = rg;
    g.fillRect(0, 0, w, h);
  }
  const scrim = g.createLinearGradient(0, 0, 0, h);
  scrim.addColorStop(0, 'rgba(0,0,0,0.16)');
  scrim.addColorStop(0.5, 'rgba(0,0,0,0.22)');
  scrim.addColorStop(1, 'rgba(0,0,0,0.44)');
  g.fillStyle = scrim;
  g.fillRect(0, 0, w, h);
}

// Smooth Wavy / Glow Progress Bar (Takt ProgressBars.kt inspired)
let waveAmplitude = 0;
function drawNpProgress(now, ui) {
  const style = ui.progressStyle || 'wavy';
  const wrap = $('npSeekWrap');
  if (!wrap) return;
  wrap.className = 'np-seek-wrap style-' + style;
  if (style === 'slider') return;
  const cv = $('npProgressCanvas'); if (!cv) return;
  const [w, h] = resizeCanvas(cv);
  const g = cv.getContext('2d');
  g.clearRect(0, 0, w, h);
  const dur = media().duration || track()?.seconds || 0;
  const cur = currentPlaybackSeconds();
  const frac = dur > 0 ? clamp(cur / dur, 0, 1) : 0;
  const playing = !media().paused;
  const targetAmp = (style === 'wavy' && playing) ? 3.4 : 0;
  waveAmplitude += (targetAmp - waveAmplitude) * 0.12;

  const pad = 7;
  const trackW = Math.max(1, w - pad * 2);
  const midY = h / 2;
  const fillX = pad + trackW * frac;

  // Remaining track
  g.lineCap = 'round';
  g.lineWidth = 4;
  g.strokeStyle = 'rgba(255,255,255,0.22)';
  g.beginPath();
  g.moveTo(fillX, midY);
  g.lineTo(w - pad, midY);
  g.stroke();

  // Passed portion
  if (style === 'glow') {
    const grad = g.createLinearGradient(pad, 0, fillX, 0);
    grad.addColorStop(0, rgbaStr(lerpRgb(currentPalette.accent, [255, 255, 255], 0.45), 0.9));
    grad.addColorStop(1, '#ffffff');
    g.save();
    g.shadowColor = 'rgba(255,255,255,0.55)';
    g.shadowBlur = playing ? 10 : 4;
    g.strokeStyle = grad;
    g.lineWidth = 5;
    g.beginPath();
    g.moveTo(pad, midY);
    g.lineTo(fillX, midY);
    g.stroke();
    g.restore();
  } else {
    // Expressive Wavy sine line
    const phase = (now / 1000) * 5.2;
    g.strokeStyle = '#ffffff';
    g.lineWidth = 3.8;
    g.beginPath();
    const steps = Math.max(2, Math.floor((fillX - pad) / 2.5));
    for (let i = 0; i <= steps; i++) {
      const px = pad + (fillX - pad) * (i / steps);
      const edgeFade = Math.min(1, (px - pad) / 14, (fillX - px) / 14);
      const py = midY + Math.sin(px * 0.14 - phase) * waveAmplitude * Math.max(0, edgeFade);
      if (i === 0) g.moveTo(px, py); else g.lineTo(px, py);
    }
    g.stroke();
  }

  // Crisp thumb pill
  g.fillStyle = '#ffffff';
  g.beginPath();
  g.arc(fillX, midY, 6.2, 0, Math.PI * 2);
  g.fill();
}
function refreshMeshPreferences() {
  ensureUiSettings();
  if ($('npLyricsScroll')) $('npLyricsScroll').classList.toggle('no-blur', !S.ui.lyricsBlur);
}

// =========================================================================
// FULL-SCREEN NOW PLAYING + ANIMATED TAKT LYRICS SWITCH
// =========================================================================
let npOpen = false, npLyricsMode = false, npQueueOpen = false;
let npLyricsData = null, npLyricsTrackKey = '', npLyricsLoading = false, npActiveLyricIdx = -1;
let npLyricsBrowsing = false, npLyricsBrowseTimer = 0;

function syncNpMorphOrigin() {
  const ov = $('npOverlay');
  if (!ov) return;
  const mp = $('miniPlayer');
  let ox, oy;
  if (mp && !mp.classList.contains('scroll-hidden') && !document.body.classList.contains('np-is-open')) {
    const r = mp.getBoundingClientRect();
    if (r.width > 120 && r.height > 40) {
      ox = Math.round(r.left + r.width / 2);
      oy = Math.round(r.top + r.height / 2);
    }
  }
  if (ox === undefined) {
    const sideW = document.body.classList.contains('sidebar-collapsed') ? 76 : 244;
    ox = Math.round(sideW + 18 + Math.max(200, innerWidth - sideW - 36) / 2);
    oy = Math.max(60, innerHeight - 56);
  }
  ov.style.setProperty('--np-ox', ox + 'px');
  ov.style.setProperty('--np-oy', oy + 'px');
}
function openNowPlaying(startWithLyrics = false) {
  const t = track();
  if (!t) return note('Play a song first');
  revealMiniPlayer();
  syncNpMorphOrigin();
  const ov = $('npOverlay');
  const ui = ensureUiSettings();
  drawNpMesh(performance.now(), ui);
  npAnimFreezeUntil = performance.now() + 270;
  npOpen = true;
  document.body.classList.add('np-is-open');
  ov.classList.add('open');
  ov.setAttribute('aria-hidden', 'false');
  setNpLyricsMode(startWithLyrics, false);
  refreshNowPlaying();
  ensureAnimLoop();
}
function closeNowPlaying() {
  if (!npOpen) return;
  syncNpMorphOrigin();
  npAnimFreezeUntil = performance.now() + 240;
  npOpen = false;
  npQueueOpen = false;
  npLyricsTargetScroll = null;
  document.body.classList.remove('np-is-open');
  $('npQueueDrawer').classList.remove('open');
  $('npOverlay').classList.remove('open');
  $('npOverlay').setAttribute('aria-hidden', 'true');
  if (appInfo.fullscreen) send('exitFullscreen');
  requestAnimationFrame(updateListJumpOverlay);
}
function setNpLyricsMode(enabled, loadIfNeeded = true) {
  npLyricsMode = !!enabled;
  $('npOverlay').classList.toggle('lyrics-mode', npLyricsMode);
  $('npLyricsToggle').classList.toggle('active', npLyricsMode);
  if (npLyricsMode && loadIfNeeded) ensureLyricsLoaded();
  refreshNpPills();
}
function toggleNpQueue() {
  npQueueOpen = !npQueueOpen;
  $('npQueueDrawer').classList.toggle('open', npQueueOpen);
  $('npQueueToggle').classList.toggle('active', npQueueOpen);
  if (npQueueOpen) renderNpQueue();
}
function updateNpFullscreenIcon() {
  if ($('npFsToggle')) $('npFsToggle').innerHTML = icon(appInfo.fullscreen ? 'compress' : 'expand');
}

async function ensureLyricsLoaded() {
  const t = track();
  if (!t) return;
  const key = t.song || t.id;
  if (npLyricsTrackKey === key && (npLyricsData !== null || npLyricsLoading)) return;
  npLyricsTrackKey = key;
  npLyricsData = null;
  npActiveLyricIdx = -1;
  npLyricsLoading = true;
  renderNpLyrics();
  const data = await fetchLyricsForTrack(t);
  if (npLyricsTrackKey !== key) return;
  npLyricsLoading = false;
  npLyricsData = data;
  renderNpLyrics();
  updateActiveLyricLine(true);
}

function renderNpLyrics() {
  const t = track();
  const banner = $('npLyricsBanner');
  const scroll = $('npLyricsScroll');
  if (!banner || !scroll) return;
  scroll.classList.toggle('no-blur', !ensureUiSettings().lyricsBlur);
  if (t) {
    banner.innerHTML = artHtml(t, 140) +
      '<div class="cut" style="flex:1"><b>' + esc(t.title) + '</b><span class="by" style="color:rgba(255,255,255,0.72)">' + esc(t.artist) + '</span></div>' +
      (npLyricsData ? '<span class="np-pill" style="pointer-events:none">' + esc(npLyricsData.source + (npLyricsData.isSynced ? ' · Synced' : '')) + '</span>' : '') +
      btn('heart', 'Favorite', 'favorite(current)', 'np-heart-btn' + (isTrackFavorited(current) ? ' loved' : ''));
  }
  if (npLyricsLoading) {
    scroll.innerHTML = '<div class="lyrics-empty">' + icon('lyrics') + '<h3>Loading synced lyrics…</h3><p style="color:rgba(255,255,255,0.62)">Checking cache, Apple Music &amp; LRCLIB</p></div>';
    return;
  }
  if (!npLyricsData || !npLyricsData.lines || !npLyricsData.lines.length) {
    scroll.innerHTML = '<div class="lyrics-empty">' + icon('lyrics') + '<h3>No lyrics available</h3>' +
      '<p style="color:rgba(255,255,255,0.62)">No synced or plain lyrics were found for this track. Local tracks also support matching .lrc files.</p></div>';
    return;
  }
  const synced = !!npLyricsData.isSynced;
  scroll.innerHTML = npLyricsData.lines.map((line, idx) => {
    const canSeek = synced && Number(line.startMs) >= 0;
    return '<button class="lyric-line' + (canSeek ? '' : ' plain') + '" data-lidx="' + idx + '" ' +
      (canSeek ? 'onclick="seekFromLyric(' + (Number(line.startMs) / 1000) + ')"' : '') + '>' +
      esc(line.text || '♪') + '</button>';
  }).join('') + '<div class="lyrics-source">Lyrics source: ' + esc(npLyricsData.source || 'Unknown') + (synced ? ' · Time-synced · Click any line to jump' : ' · Plain text (no timestamps)') + '</div>';
}

function seekFromLyric(seconds) {
  const target = Number(seconds);
  if (!Number.isFinite(target) || target < 0) return;
  npLyricsBrowsing = false;
  $('npLyricsScroll').classList.remove('browsing');
  const t = track();
  if (!t) return;
  if (isAM() && !remote.loaded) {
    cloudPlay(target);
  } else {
    seekTo(target);
    if (media().paused) resume();
  }
  updateActiveLyricLine(true);
}

// Takt progressive distance blur + spring scale + silky 60fps damped scroll
function updateActiveLyricLine(forceScroll = false) {
  if (!npOpen || !npLyricsMode || !npLyricsData || !npLyricsData.isSynced) return;
  const lines = npLyricsData.lines;
  const posMs = currentPlaybackSeconds() * 1000;
  let active = -1;
  for (let i = 0; i < lines.length; i++) {
    if (lines[i].startMs >= 0 && lines[i].startMs <= posMs + 160) active = i;
    else if (lines[i].startMs > posMs + 160) break;
  }
  if (active === npActiveLyricIdx && !forceScroll) return;
  npActiveLyricIdx = active;
  const scroll = $('npLyricsScroll');
  if (!scroll) return;
  const blurEnabled = !!ensureUiSettings().lyricsBlur;
  const kids = scroll.querySelectorAll('.lyric-line');
  kids.forEach((el, idx) => {
    if (active < 0) {
      el.classList.remove('active');
      el.style.filter = '';
      el.style.transform = '';
      el.style.opacity = '';
      return;
    }
    const dist = Math.abs(idx - active);
    const isAct = dist === 0;
    const isPast = idx < active;
    el.classList.toggle('active', isAct);
    if (isAct) {
      el.style.filter = 'blur(0px)';
      el.style.transform = 'translateY(-2px) scale(1)';
      el.style.opacity = '1';
    } else {
      const blurPx = blurEnabled ? Math.min(dist * 1.45, 6.2) : 0;
      const sc = dist === 1 ? 0.948 : 0.91;
      const op = isPast ? Math.max(0.20, 0.44 - (dist - 1) * 0.07) : Math.max(0.28, 0.62 - (dist - 1) * 0.08);
      el.style.filter = 'blur(' + blurPx.toFixed(1) + 'px)';
      el.style.transform = 'translateY(0px) scale(' + sc + ')';
      el.style.opacity = op.toFixed(2);
    }
  });
  if (active >= 0 && !npLyricsBrowsing && kids[active]) {
    const el = kids[active];
    const targetTop = Math.max(0, el.offsetTop - scroll.clientHeight * 0.34 + el.offsetHeight * 0.5);
    if (forceScroll) {
      npLyricsTargetScroll = null;
      scroll.scrollTop = targetTop;
    } else {
      npLyricsTargetScroll = targetTop;
    }
  }
}

// User manual scroll enters Takt browsing mode (smoothly removes blur) for 2.5s
function enterLyricsBrowseMode() {
  if (!npLyricsMode) return;
  npLyricsTargetScroll = null;
  npLyricsBrowsing = true;
  $('npLyricsScroll').classList.add('browsing');
  clearTimeout(npLyricsBrowseTimer);
  npLyricsBrowseTimer = setTimeout(() => {
    npLyricsBrowsing = false;
    $('npLyricsScroll').classList.remove('browsing');
    updateActiveLyricLine(false);
  }, 2500);
}
$('npLyricsScroll').addEventListener('wheel', enterLyricsBrowseMode, { passive: true });
$('npLyricsScroll').addEventListener('pointerdown', () => { npLyricsTargetScroll = null; }, { passive: true });

function renderNpQueue() {
  const body = $('npQueueBody');
  if (!body) return;
  const upcoming = S.queue.map((id, i) => ({ t: db.get(id), i })).filter(x => x.t);
  if (!upcoming.length) {
    body.innerHTML = '<p class="muted" style="padding:18px;text-align:center">Queue is empty.</p>';
    return;
  }
  body.innerHTML = upcoming.map(({ t, i }) =>
    '<div class="np-q-row ' + (i === S.idx ? 'active' : '') + '" onclick="load(' + i + ')">' +
    artHtml(t, 100) +
    '<div class="cut" style="flex:1"><b class="cut" style="font-size:13px">' + esc(t.title) + '</b><span class="by" style="color:rgba(255,255,255,0.68)">' + esc(t.artist) + '</span></div>' +
    (i === S.idx ? '<span class="eq-bars ' + (!media().paused ? 'anim' : '') + '"><i></i><i></i><i></i></span>' : '<span class="by">' + time(t.seconds) + '</span>') +
    '</div>'
  ).join('');
}

function refreshNpPills() {
  const pills = $('npPills');
  if (!pills) return;
  const t = track();
  if (!t) { pills.innerHTML = ''; return; }
  const qBadge = qualityBadgeShort();
  const eng = (t.apple && remote.quality?.output?.bitPerfect) ? 'Bit-perfect' : soundSummary();
  const dlInfo = getTrackDownloadState(t);
  pills.innerHTML =
    '<button class="np-pill ' + (npLyricsMode ? 'active' : '') + '" onclick="setNpLyricsMode(!npLyricsMode)">' + icon('lyrics') + 'Lyrics</button>' +
    '<button class="np-pill" onclick="openQualityInspector()">' + icon('wave') + esc(qBadge) + '</button>' +
    '<button class="np-pill" onclick="closeNowPlaying();openSettings(\'audio\')">' + icon('eq') + esc(eng) + '</button>' +
    (dlInfo.state === 'done'
      ? '<span class="np-pill" style="color:var(--green);border-color:rgba(74,222,128,0.35);pointer-events:none">' + icon('dlDone') + 'Offline</span>'
      : (t.apple && native.available ? '<button class="np-pill" onclick="downloadSong(current,S.downloadQuality||\'lossless\')">' + icon('download') + 'Download</button>' : ''));
}

function buildNpTransportHtml() {
  const playing = !media().paused;
  return btn('shuffle', 'Shuffle', 'toggleShuffle()', S.shuffle ? 'on' : '') +
    btn('prev', 'Previous', 'previous()', 'np-skip') +
    btn(playing ? 'pause' : 'play', playing ? 'Pause' : 'Play', 'toggle()', 'np-play' + (playing ? ' playing' : '')) +
    btn('next', 'Next', 'next()', 'np-skip') +
    btn('repeat', ['Repeat off', 'Repeat all', 'Repeat one'][S.repeat], 'S.repeat=(S.repeat+1)%3;save();player()', S.repeat ? 'on' : '', S.repeat === 2 ? '1' : '');
}

function refreshNowPlaying() {
  const t = track();
  if (!npOpen) return;
  if (!t) { closeNowPlaying(); return; }
  $('npOverlay').classList.toggle('is-playing', !media().paused);
  const srcSub = getDownloadedTrack(t) ? 'Offline Lossless · Music\\Vellune' : t.apple ? 'Apple Music · Native FairPlay' : 'Local Library';
  $('npSourceSub').textContent = srcSub;
  $('npArt').innerHTML = artHtml(t, 800);
  $('npTitle').textContent = t.title || 'Untitled';
  const loved = isTrackFavorited(current);
  $('npHeart').className = 'np-heart-btn' + (loved ? ' loved' : '');
  $('npHeart').innerHTML = icon('heart', loved);
  $('npArtistBtn').innerHTML = '<span class="cut">' + esc(t.artist || 'Unknown artist') + '</span>' + icon('fwd');
  $('npAlbumBtn').innerHTML = '<span class="cut">' + esc(t.album || '') + '</span>';
  const tHtml = buildNpTransportHtml();
  $('npTransport').innerHTML = tHtml;
  $('npLyricsTransport').innerHTML = tHtml;
  const locked = volumeLocked();
  $('npMute').innerHTML = icon(locked ? 'volume' : (a.muted || !a.volume ? 'mute' : 'volume'));
  $('npVol').disabled = locked;
  $('npVol').value = locked ? 100 : S.vol;
  paint($('npVol'));
  refreshNpPills();
  if (npLyricsMode) ensureLyricsLoaded();
  if (npQueueOpen) renderNpQueue();
  tick();
}

// ---- Bottom Docked Player & Tick ----
function player() {
  const t = track();
  updateArtworkPaletteForTrack(t);
  const showQ = t && (t.apple || t.nativeLocal);
  const qSub = showQ
    ? '<button class="mini-q-inline" title="Audio Quality & Signal Path" onclick="event.stopPropagation();openQualityInspector()">' +
      icon('wave') + '<span>' + esc(qualityBadgeShort()) + '</span></button>'
    : '';
  $('now').innerHTML = artHtml(t, 160) +
    '<div class="now-meta"><b class="cut">' + esc(t?.title || 'Nothing playing') + '</b>' +
    '<span class="by cut">' + esc(t?.artist || 'Choose a song to play') + '</span>' + qSub + '</div>' +
    (t ? btn('heart', 'Favorite', 'event.stopPropagation();favorite(current)', isTrackFavorited(t) ? 'on' : '') : '');

  const playing = !media().paused;
  $('transport').innerHTML =
    btn('shuffle', 'Shuffle', 'toggleShuffle()', S.shuffle ? 'on' : '') +
    btn('prev', 'Previous', 'previous()') +
    btn(playing ? 'pause' : 'play', playing ? 'Pause' : 'Play', 'toggle()', 'play-btn-morph' + (playing ? ' playing' : '')) +
    btn('next', 'Next', 'next()') +
    btn('repeat', ['Repeat off', 'Repeat all', 'Repeat one'][S.repeat], 'S.repeat=(S.repeat+1)%3;save();player()', S.repeat ? 'on' : '', S.repeat === 2 ? '1' : '');

  const locked = volumeLocked();
  $('mute').innerHTML = icon(locked ? 'volume' : (a.muted || !a.volume ? 'mute' : 'volume'));
  $('vol').disabled = locked;
  $('vol').value = locked ? 100 : S.vol;
  paint($('vol'));

  tick();
  syncPlayingRows();
  refreshNowPlaying();
}
function paint(el) { if (el) el.style.setProperty('--pct', (el.value / (el.max || 100) * 100) + '%'); }
function tick() {
  const cur = currentPlaybackSeconds();
  const dur = media().duration || track()?.seconds || 0;
  const sliderVal = dur ? clamp(1000 * cur / dur, 0, 1000) : 0;
  $('elapsed').textContent = time(cur);
  $('total').textContent = time(dur);
  if (scrubbingEl !== $('seek')) { $('seek').value = sliderVal; paint($('seek')); }

  if (npOpen) {
    $('npElapsed').textContent = time(cur);
    $('npTotal').textContent = time(dur);
    if (scrubbingEl !== $('npSeek')) { $('npSeek').value = sliderVal; paint($('npSeek')); }
    $('npLyricsElapsed').textContent = time(cur);
    $('npLyricsTotal').textContent = time(dur);
    if (scrubbingEl !== $('npLyricsSeek')) { $('npLyricsSeek').value = sliderVal; paint($('npLyricsSeek')); }
    if (npLyricsMode) updateActiveLyricLine(false);
  }
}

// ---- Web Audio Local DSP Chain ----
function applySound() {
  const d = ensureSound(), cfg = dspConfig(), active = cfg.mode !== 'off';
  if (ctx) {
    audioDry.gain.value = active ? 0 : 1;
    audioWet.gain.value = active ? 1 : 0;
    if (active) {
      pre.gain.value = Math.pow(10, cfg.preampDb / 20);
      const aurora = cfg.mode === 'aurora';
      bands.forEach((f, i) => {
        const b = cfg.bands[i];
        if (b) { f.frequency.value = b.frequency; f.Q.value = b.q; f.gain.value = b.gainDb; }
        else f.gain.value = 0;
      });
      if (audioComp) {
        audioComp.threshold.value = aurora ? -18 : 0;
        audioComp.knee.value = aurora ? 18 : 0;
        audioComp.ratio.value = aurora ? 1 + d.aurora.intensity * 0.02 : 1;
        audioComp.attack.value = 0.005;
        audioComp.release.value = 0.15;
      }
      const w = aurora ? cfg.width : 1, ka = 0.5 * (1 + w), kb = 0.5 * (1 - w);
      audioWidth.ll.gain.value = ka; audioWidth.rr.gain.value = ka;
      audioWidth.lr.gain.value = kb; audioWidth.rl.gain.value = kb;
    }
  }
  scheduleNativeDsp();
}
function setup() {
  if (!ctx) {
    ctx = new AudioContext();
    const src = ctx.createMediaElementSource(a);
    audioDry = ctx.createGain(); audioDry.gain.value = 1; src.connect(audioDry); audioDry.connect(ctx.destination);
    audioWet = ctx.createGain(); audioWet.gain.value = 0;
    pre = ctx.createGain(); pre.gain.value = 1; src.connect(pre);
    let prev = pre;
    bands = SOUND_AURORA_BANDS.map(hz => {
      const f = ctx.createBiquadFilter(); f.type = 'peaking'; f.frequency.value = hz; f.Q.value = 1.4; f.gain.value = 0;
      prev.connect(f); prev = f; return f;
    });
    if (ctx.createDynamicsCompressor) {
      audioComp = ctx.createDynamicsCompressor();
      audioComp.threshold.value = 0; audioComp.knee.value = 0; audioComp.ratio.value = 1; audioComp.attack.value = 0.005; audioComp.release.value = 0.15;
      prev.connect(audioComp); prev = audioComp;
    }
    const split = ctx.createChannelSplitter(2), merge = ctx.createChannelMerger(2), sumL = ctx.createGain(), sumR = ctx.createGain();
    audioWidth = { ll: ctx.createGain(), lr: ctx.createGain(), rl: ctx.createGain(), rr: ctx.createGain() };
    for (const g of [audioWidth.ll, audioWidth.lr, audioWidth.rl, audioWidth.rr, sumL, sumR]) {
      g.channelCount = 1; g.channelCountMode = 'explicit'; g.channelInterpretation = 'discrete';
    }
    prev.connect(split);
    split.connect(audioWidth.ll, 0); split.connect(audioWidth.rl, 0);
    split.connect(audioWidth.lr, 1); split.connect(audioWidth.rr, 1);
    audioWidth.ll.connect(sumL); audioWidth.lr.connect(sumL);
    audioWidth.rl.connect(sumR); audioWidth.rr.connect(sumR);
    sumL.connect(merge, 0, 0); sumR.connect(merge, 0, 1);
    merge.connect(audioWet); audioWet.connect(ctx.destination);
    applySound();
  }
  ctx.resume();
}

// ---- Playback Queue & Transport ----
function randomize(start) {
  for (let i = S.queue.length - 1; i > start; i--) {
    const j = start + Math.floor(Math.random() * (i - start + 1));
    [S.queue[i], S.queue[j]] = [S.queue[j], S.queue[i]];
  }
}
function toggleShuffle() { S.shuffle = !S.shuffle; if (S.shuffle) randomize(S.idx + 1); player(); if (page === 'queue') render(); save(); }
function mix() { if (!shown.length) return; S.queue = shown.map(t => t.id); S.shuffle = true; randomize(0); load(0); }
function playAt(i) {
  if (page !== 'queue' || $('q').value) {
    S.queue = shown.map(t => t.id);
    if (S.shuffle) { S.queue.unshift(...S.queue.splice(i, 1)); randomize(1); i = 0; }
  }
  load(i);
}
function load(i, play = true) {
  if (!db.has(S.queue[i])) return;
  pendingAutoPlay = false;
  pendingAutoPlayPos = 0;
  if (isAM()) { serial++; am('stop'); }
  a.pause();
  S.idx = i;
  current = S.queue[i];
  const t = track();
  if (t) S.lastTrack = { id: t.id, title: t.title, artist: t.artist, album: t.album, image: t.image || '', cover: !!t.cover, stamp: t.stamp || 0, seconds: t.seconds || 0, apple: !!t.apple, nativeLocal: !!t.nativeLocal, song: t.song || '', artistId: t.artistId || '', albumId: t.albumId || '' };
  if (t.apple || t.nativeLocal) {
    remote = {
      paused: true, loading: false, loaded: false, currentTime: 0, duration: t.seconds || 0, quality: null,
      _ts: 0, seekLockUntil: 0, seekTarget: 0, cmdLockUntil: 0, expectedPaused: null
    };
    if (play) cloudPlay(0);
  } else {
    a.src = '/audio/' + current;
    if (play) resume();
  }
  if ('mediaSession' in navigator) {
    navigator.mediaSession.metadata = new MediaMetadata({ title: t.title, artist: t.artist, album: t.album });
  }
  npLyricsTrackKey = '';
  npLyricsData = null;
  npActiveLyricIdx = -1;
  npLyricsTargetScroll = null;
  if ((t.apple || t.nativeLocal) && connected) refreshAppleFavorites([t], false);
  if (page === 'queue') render();
  else syncPlayingRows();
  player();
  save();
}
function resume() {
  const t = track();
  if (!t) return;
  if (isAM()) {
    if (!remote.loaded || remote.currentTime >= remote.duration || remote.duration === 0) {
      cloudPlay(0);
    } else {
      const now = performance.now();
      remote.paused = false;
      remote.expectedPaused = false;
      remote.cmdLockUntil = now + 700;
      remote._ts = now;
      am('resume');
      player();
    }
    return;
  }
  setup();
  a.play().catch(e => { if (e.name !== 'AbortError') note('Cannot play this file. Check its location or format.'); });
}
function toggle() {
  if (!media().paused) {
    if (isAM()) {
      pendingAutoPlay = false;
      remote.paused = true;
      remote.expectedPaused = true;
      remote.cmdLockUntil = performance.now() + 700;
      am('pause');
      player();
    } else {
      a.pause();
    }
  } else if (current) resume();
  else if (S.queue.length) load(0);
  else if (shown.length) playAt(0);
  else send('folder');
}
function next() { if (S.queue.length) load((S.idx + 1) % S.queue.length); }
function previous() { if (media().currentTime > 4) seekTo(0); else load(Math.max(0, S.idx - 1)); }

a.onended = () => { if (S.repeat === 2) load(S.idx); else if (S.idx + 1 < S.queue.length || S.repeat) next(); else player(); };
a.onplaying = () => { S.history = [current, ...S.history.filter(id => id !== current)].slice(0, 100); save(); player(); if (page === 'recent') render(); };
a.onpause = player;
a.ontimeupdate = a.ondurationchange = tick;

// ---- Wire Controls & Event Listeners ----
function bindSeekSlider(el) {
  if (!el) return;
  el.addEventListener('pointerdown', () => {
    const dur = media().duration || track()?.seconds || 0;
    scrubbingEl = el;
    scrubPreviewSec = dur ? (dur * el.value / 1000) : 0;
  });
  el.addEventListener('input', () => {
    const dur = media().duration || track()?.seconds || 0;
    if (!dur) return;
    const sec = dur * el.value / 1000;
    paint(el);
    if (scrubbingEl === el) {
      scrubPreviewSec = sec;
      tick();
    } else {
      seekTo(sec);
    }
  });
  el.addEventListener('change', () => {
    const dur = media().duration || track()?.seconds || 0;
    const wasScrub = scrubbingEl === el;
    scrubbingEl = null;
    if (!dur) return;
    const sec = dur * el.value / 1000;
    if (wasScrub) seekTo(sec);
    else paint(el);
  });
}
bindSeekSlider($('seek'));
bindSeekSlider($('npSeek'));
bindSeekSlider($('npLyricsSeek'));
const onVolInput = e => {
  if (volumeLocked()) return;
  S.vol = +e.target.value; a.volume = S.vol / 100; a.muted = false; cloudVolume(); player();
};
$('vol').oninput = onVolInput; $('vol').onchange = save;
$('npVol').oninput = onVolInput; $('npVol').onchange = save;
const onMuteClick = () => {
  if (volumeLocked()) { note('Bit-perfect output keeps digital volume at 100%. Use your output device volume.'); return; }
  a.muted = !a.muted; cloudVolume(); player();
};
$('mute').onclick = onMuteClick;
$('npMute').onclick = onMuteClick;

$('navBack').onclick = navBack;
$('navFwd').onclick = navForward;
$('queue').onclick = () => go('queue');
$('words').onclick = () => openNowPlaying(false);
$('lyricsQuick').onclick = () => openNowPlaying(true);
$('miniPlayer').addEventListener('dblclick', e => {
  if (e.target.closest('button, input, a, select')) return;
  openNowPlaying(false);
});
$('now').onkeydown = e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); e.stopPropagation(); openNowPlaying(false); } };
$('sound').onclick = () => openSettings('audio');
$('settingsBtn').onclick = () => openSettings();
$('newlist').onclick = () => editList();
$('importer').onclick = e => popup(e, [['Add music folder', () => send('folder')], ['Add audio files', () => send('files')]]);

$('npClose').onclick = closeNowPlaying;
$('npLyricsToggle').onclick = () => setNpLyricsMode(!npLyricsMode);
$('npQueueToggle').onclick = toggleNpQueue;
$('npQueueClose').onclick = toggleNpQueue;
$('npFsToggle').onclick = () => send('toggleFullscreen');
$('npHeart').onclick = () => favorite(current);
$('npArtistBtn').onclick = () => openArtistForTrack(track());
$('npAlbumBtn').onclick = () => openAlbumForTrack(track());
$('npMoreBtn').onclick = e => {
  const t = track(); if (!t) return;
  const dlEntry = getDownloadedTrack(t);
  const items = [
    [isTrackFavorited(t) ? 'Remove from Favorites' : 'Add to Favorites', () => favorite(current)],
    ['Go to Artist', () => openArtistForTrack(t)],
    ['Go to Album', () => openAlbumForTrack(t)],
    ['Audio Quality & Signal Path', () => openQualityInspector()],
    ['Sound & Equalizer Settings', () => { closeNowPlaying(); openSettings('audio'); }]
  ];
  if (t.apple && !dlEntry && native.available) {
    items.push('---', ['Download Lossless', () => downloadSong(current, 'lossless')], ['Download Hi-Res Lossless', () => downloadSong(current, 'hires')]);
  }
  if (dlEntry) items.push('---', ['Show downloaded file in Explorer', () => send('show:' + dlEntry.id)]);
  popup(e, items);
};

// Static Icon Initialization
$('brand').innerHTML =
  '<span class="brand-logo" title="Vellune" onclick="if(document.body.classList.contains(\'sidebar-collapsed\'))toggleSidebar(false)">' +
  '<img width="32" height="32" src="/icon.png" alt=""><span class="brand-name">Vellune</span></span>' +
  '<span class="ver-tag">0.8.4</span>' +
  '<button id="sidebarToggle" class="sidebar-toggle" title="Fold sidebar (Ctrl+B)" aria-label="Fold sidebar">' + icon('sidebar') + '</button>';
$('sidebarToggle').onclick = () => toggleSidebar();
updateSidebarToggleBtn();
$('glass').innerHTML = icon('search');
$('navBack').innerHTML = icon('back');
$('navFwd').innerHTML = icon('fwd');
$('sound').innerHTML = icon('eq');
$('settingsBtn').innerHTML = icon('settings');
$('newlist').innerHTML = icon('plus');
$('lyricsQuick').innerHTML = icon('lyrics');
$('words').innerHTML = icon('expand');
$('queue').innerHTML = icon('list');
$('importer').innerHTML = icon('plus') + 'Add music';
$('jumpCurrent').innerHTML = icon('wave');
$('jumpTop').innerHTML = icon('up');
$('jumpBottom').innerHTML = icon('down');
$('jumpCurrent').onclick = jumpListCurrent;
$('jumpTop').onclick = jumpListTop;
$('jumpBottom').onclick = jumpListBottom;
$('npClose').innerHTML = icon('down');
$('npLyricsToggle').innerHTML = icon('lyrics') + 'Lyrics';
$('npQueueToggle').innerHTML = icon('list') + 'Up Next';
$('npQueueClose').innerHTML = icon('close');
$('npMoreBtn').innerHTML = icon('more');
updateNpFullscreenIcon();

$('q').onkeydown = e => { if (e.key === 'Enter' && $('q').value.trim()) searchAM($('q').value.trim()); };
$('q').oninput = () => {
  if (['apple', 'settings', 'amsearch'].includes(page)) page = 'library';
  $('view').scrollTop = 0; render();
};
document.onkeydown = e => {
  if (e.key === 'Escape') {
    $('menu').hidden = true;
    if (!$('modal').open && npOpen) {
      if (npQueueOpen) toggleNpQueue();
      else if (npLyricsMode) setNpLyricsMode(false);
      else closeNowPlaying();
    }
  }
  if (e.key === 'F11') { e.preventDefault(); send('toggleFullscreen'); return; }
  if ($('modal').open) return;
  if (e.ctrlKey && e.key.toLowerCase() === 'k') { e.preventDefault(); if (npOpen) closeNowPlaying(); $('q').focus(); return; }
  if (e.ctrlKey && e.key.toLowerCase() === 'b') { e.preventDefault(); toggleSidebar(); return; }
  if (e.target.matches('input,select,textarea')) return;
  if (e.code === 'Space') { e.preventDefault(); toggle(); }
  if (e.ctrlKey && e.key === 'ArrowRight') next();
  if (e.ctrlKey && e.key === 'ArrowLeft') previous();
};
if ('mediaSession' in navigator) {
  for (const [k, fn] of Object.entries({ play: resume, pause: () => isAM() ? am('pause') : a.pause(), nexttrack: next, previoustrack: previous })) {
    navigator.mediaSession.setActionHandler(k, fn);
  }
}

// ---- Host Message Dispatcher ----
host.addEventListener('message', e => {
  const m = e.data;
  if (nativeEvent(m)) return;
  if (['response', 'connected', 'sessionResumed', 'sessionOffline', 'disconnected', 'authExpired', 'status', 'ended', 'appleError'].includes(m.kind)) {
    return cloudEvent(m);
  }
  if (m.kind === 'note') return note(m.text, m.timeout || 3200);
  if (m.kind === 'busy' || m.kind === 'idle') {
    scanning = m.kind === 'busy';
    $('importer').disabled = scanning;
    $('importer').innerHTML = icon('plus') + (scanning ? 'Importing…' : 'Add music');
    return;
  }
  if (m.rows) { m.rows.forEach(t => db.set(t.id, t)); rebuildDownloadIndex(); }
  if (m.kind === 'init') {
    configured = !!m.configured;
    resumingSession = !!configured;
    appInfo.version = m.version || '0.8.4';
    appInfo.downloadDir = m.downloadDir || '';
    appInfo.defaultDownloadDir = m.defaultDownloadDir || '';
    appInfo.dataDir = m.dataDir || '';
    if (m.sessionSavedAt) accountInfo.savedAt = m.sessionSavedAt;
    try { Object.assign(S, JSON.parse(m.state || '{}')); } catch {}
    ensureSound();
    ensureUiSettings();
    updateSidebarToggleBtn();
    updateSyncProgressBar();
    if (configured && m.appleCache) restoreAppleCache(m.appleCache);
    if (S.lastTrack && S.lastTrack.id && !db.has(S.lastTrack.id)) db.set(S.lastTrack.id, S.lastTrack);
    rebuildDownloadIndex();
    const known = id => db.has(id) || (configured && String(id).startsWith('am_'));
    S.idx = S.queue.slice(0, S.idx + 1).filter(known).length - 1;
    S.queue = S.queue.filter(known);
    a.volume = S.vol / 100;
    if (S.idx >= 0) load(S.idx, false);
    if (!S.queue.length && !db.size && !configured) page = 'home';
    else if (configured) { page = 'home'; loadHome(false, true); }
    else page = 'library';
    pushNavState(page, '', libraryTab, null);
    ensureAnimLoop();
    if (m.webFallback) note('The main web profile is busy. Vellune is using a fallback profile; reconnect Apple Music if needed.', 7000);
  }
  if (m.kind === 'added') {
    note(m.rows.length + ' tracks scanned');
    setLibraryTab('songs');
    if (m.testing) send('test:start');
  }
  if (m.kind === 'remove') {
    const id = m.id;
    db.delete(id);
    rebuildDownloadIndex();
    S.history = S.history.filter(x => x !== id);
    S.fav = S.fav.filter(x => x !== id);
    S.lists.forEach(l => l.ids = l.ids.filter(x => x !== id));
    if (current === id) { a.pause(); a.removeAttribute('src'); a.load(); current = ''; S.idx = -1; }
    if (S.idx >= 0) S.idx -= S.queue.slice(0, S.idx).filter(x => x === id).length;
    S.queue = S.queue.filter(x => x !== id);
    save();
    if (m.deletedFile) note('Deleted downloaded file.');
  }
  render();
  player();
});

// ---- Automated Self-Test ----
async function selfTest() {
  const wait = ms => new Promise(r => setTimeout(r, ms));
  send('test:rows ' + db.size);
  playAt(0);
  await wait(900);
  send('test:play ' + a.currentTime + ' ' + a.duration + ' ' + (ctx ? ctx.state : 'noctx') + ' ' + a.error?.message);
  a.currentTime = 2.2;
  favorite(current);
  // Seed rich fixture tracks + downloaded ALAC track + album + artist to test all screens
  const sampleArt = 'https://is1-ssl.mzstatic.com/image/thumb/Music115/v4/e8/43/5f/e8435ffa-b6b9-b171-40ab-4ff3959ab661/886443919266.jpg/{w}x{h}{c}.{f}';
  amSongs = importAM([
    { type: 'library-songs', id: 'i.t1', attributes: { name: 'Midnight City', artistName: 'M83', albumName: "Hurry Up, We're Dreaming", durationInMillis: 243000, trackNumber: 2, contentRating: 'explicit', audioTraits: ['hi-res-lossless', 'lossless'], artwork: { url: sampleArt }, playParams: { catalogId: '1001' } } },
    { type: 'library-songs', id: 'i.t2', attributes: { name: 'Instant Crush', artistName: 'Daft Punk', albumName: 'Random Access Memories', durationInMillis: 337000, trackNumber: 5, audioTraits: ['lossless'], artwork: { url: sampleArt }, playParams: { catalogId: '1002' } } },
    { type: 'library-songs', id: 'i.t3', attributes: { name: 'Starboy', artistName: 'The Weeknd', albumName: 'Starboy', durationInMillis: 230000, trackNumber: 1, audioTraits: ['atmos'], artwork: { url: sampleArt }, playParams: { catalogId: '1003' } } }
  ], true);
  amFavCatalogIds.add('1001'); // Simulate Apple Music synced favorite!
  db.set('dl_1001', { id: 'dl_1001', nativeLocal: true, song: '1001', title: 'Midnight City', artist: 'M83', album: "Hurry Up, We're Dreaming", seconds: 243, image: sizeAppleArtUrl(sampleArt, 300), codec: 'ALAC', actualQuality: 'hires', sampleRate: 96000, bitDepth: 24, bytes: 78500000 });
  db.set('dl_1002', { id: 'dl_1002', nativeLocal: true, song: '1002', title: 'Instant Crush', artist: 'Daft Punk', album: 'Random Access Memories', seconds: 337, image: sizeAppleArtUrl(sampleArt, 300), codec: 'ALAC', actualQuality: 'lossless', sampleRate: 44100, bitDepth: 16, bytes: 39200000 });
  rebuildDownloadIndex();
  native.available = true; native.loading = false; native.signedIn = true; native.name = 'demo@icloud.com'; native.region = 'US';
  connected = true; configured = true; resumingSession = false; accountInfo.signedIn = true; accountInfo.verified = true; accountInfo.storefront = 'us'; accountInfo.subscriptionActive = true; accountInfo.savedAt = Date.now();
  amLibrarySyncedAt = Date.now();
  // Configure Aurora 2.0 + 10-band EQ curve so Settings -> Audio renders the full studio console
  ensureSound();
  S.sound.enabled = true;
  S.sound.mode = 'aurora';
  S.sound.aurora.style = 'adaptive';
  S.sound.aurora.eq = [3, 2, 1, 0, -1, 0, 1, 2, 3, 2];
  amAlbums = [
    { id: 'l.alb1', catalogId: '501', isLibrary: true, title: "Hurry Up, We're Dreaming", artist: 'M83', artistId: '901', releaseDate: '2011-10-18', trackCount: 22, genre: 'Electronic', recordLabel: 'Mute', copyright: '℗ 2011 M83 Recording Inc.', audioTraits: ['hi-res-lossless', 'lossless'], image: sizeAppleArtUrl(sampleArt, 400) },
    { id: 'l.alb2', catalogId: '502', isLibrary: true, title: 'Random Access Memories', artist: 'Daft Punk', artistId: '902', releaseDate: '2013-05-17', trackCount: 13, genre: 'Electronic', recordLabel: 'Columbia', audioTraits: ['lossless', 'atmos'], image: sizeAppleArtUrl(sampleArt, 400) }
  ];
  amLists = [{ id: 'p.example', attributes: { name: 'Late Night Synth', artwork: { url: sampleArt } }, _count: 2, _songIds: ['1001', '1002'] }];
  amPlaylistCache.set('p.example', { id: 'p.example', name: 'Late Night Synth', artwork: sampleArt, tracks: [db.get('am_i.t1'), db.get('am_i.t2')], syncedAt: Date.now() });

  // Seed Home cache with personalized Listen Now shelf, Top Chart hero, Top Songs & Albums
  homeCache.set('us', {
    storefront: 'us',
    syncedAt: Date.now() - 120000,
    shelves: [{
      id: 'rec-1',
      title: 'Top Picks for You',
      items: [
        { kind: 'album', album: amAlbums[0] },
        { kind: 'album', album: amAlbums[1] },
        { kind: 'playlist', playlist: { id: 'p.example', isLibrary: true, attributes: { name: 'Late Night Synth', curatorName: 'Your Library', artwork: { url: sampleArt } } } }
      ]
    }],
    topSongs: [db.get('am_i.t1'), db.get('am_i.t2'), db.get('am_i.t3')],
    topAlbums: amAlbums,
    topPlaylists: [{ id: 'pl.chart1', isLibrary: false, attributes: { name: "Today's Hits", curatorName: 'Apple Music', artwork: { url: sampleArt } } }],
    recentlyPlayed: [db.get('am_i.t2'), db.get('am_i.t3')]
  });
  // Add extra playlists to test unified left-sidebar scroll
  for (let pIdx = 1; pIdx <= 6; pIdx++) {
    amLists.push({ id: 'p.extra' + pIdx, attributes: { name: 'Mix Vol. ' + pIdx }, _count: 10 + pIdx });
  }

  // 0) Screenshot Apple Music Home page + floating mini-player + Home button at top
  go('home');
  $('toast').hidden = true;
  await wait(1200);
  const loadedImgs = [...document.querySelectorAll('#view img')].filter(im => im.complete && im.naturalWidth > 0).length;
  send('test:art_loaded ' + loadedImgs);
  send('test:shot:shot_home');
  await wait(120);

  // Test scroll-hide animation on floating mini-player
  $('view').scrollTop = 180;
  $('view').dispatchEvent(new Event('scroll'));
  await wait(240);
  send('test:mini_hidden ' + $('miniPlayer').classList.contains('scroll-hidden'));
  send('test:shot:shot_mini_hidden');
  await wait(360);
  send('test:mini_reappeared ' + (!$('miniPlayer').classList.contains('scroll-hidden')));

  // 1) Screenshot Settings -> Appearance & Player (verify Expressive Wavy / Luminous Glow wrapping)
  openSettings('appearance');
  $('toast').hidden = true;
  await wait(280);
  send('test:shot:shot_appearance');
  await wait(120);

  // 2) Screenshot Full-Screen Now Playing Player
  openNowPlaying(false);
  await wait(450);
  send('test:shot:shot_np_player');
  await wait(120);

  // 2) Screenshot Full-Screen Now Playing Synced Lyrics (with Takt blur effect)
  setNpLyricsMode(true);
  await wait(500);
  send('test:shot:shot_np_lyrics');
  await wait(120);
  closeNowPlaying();
  await wait(450);

  // 3) Screenshot Settings Screen (Account, Audio & Storage — verify aligned icons, no Sign in again, Aurora 2.0 10-band EQ)
  openSettings('account');
  await wait(250);
  send('test:sidebar_no_songs ' + (!document.querySelector('#nav button[title="Songs"]')));
  send('test:no_signin_again ' + (!document.body.innerText.includes('Sign in again')));
  send('test:shot:shot_settings_account');
  await wait(120);
  openSettings('audio');
  await wait(320);
  send('test:aurora_eq_faders ' + document.querySelectorAll('.eq-faders-10 .eq-col').length);
  send('test:shot:shot_settings_audio');
  await wait(120);
  const eqEl = document.querySelector('.eq-console');
  if (eqEl) {
    $('view').scrollTop = Math.max(0, eqEl.offsetTop - 260);
    revealMiniPlayer();
    drawEqResponseGraph();
    await wait(240);
    send('test:shot:shot_settings_aurora');
    await wait(120);
  }
  openSettings('storage');
  await wait(250);
  send('test:shot:shot_settings_storage');
  await wait(120);

  // 4) Screenshot Album Detail View
  amAlbumCache.set('l.alb1', { album: amAlbums[0], tracks: [db.get('am_i.t1')], syncedAt: Date.now() });
  await openAlbumDetail(amAlbums[0]);
  await wait(250);
  send('test:shot:shot_album');
  await wait(120);

  // 5) Screenshot Artist Detail View
  amArtistCache.set('901', { artist: { id: '901', name: 'M83', genres: ['Electronic', 'Dream Pop'], origin: 'Antibes, France', bornOrFormed: '2001', bio: 'M83 is a French electronic music project formed in Antibes in 2001 by Anthony Gonzalez, renowned for cinematic synthscapes and lush atmospheric melodies.' }, topSongs: [db.get('am_i.t1')], albums: [amAlbums[0]], syncedAt: Date.now() });
  await openArtistDetail({ id: '901', name: 'M83' });
  await wait(250);
  send('test:shot:shot_artist');
  await wait(120);

  // 6) Playlist full-load (no pagination), zero-reload playback jump, Takt jump buttons & synced pink heart check
  const bigTracks = [db.get('am_i.t1'), db.get('am_i.t2'), db.get('am_i.t3')];
  for (let k = 4; k <= 125; k++) {
    const tid = 'am_i.bulk' + k;
    const rowObj = { id: tid, apple: true, song: String(2000 + k), title: 'Track #' + k, artist: 'Synth Artist', album: 'Big Playlist', seconds: 210, image: sizeAppleArtUrl(sampleArt, 300) };
    db.set(tid, rowObj);
    bigTracks.push(rowObj);
  }
  amPlaylistCache.set('p.example', { id: 'p.example', name: 'Late Night Synth', artwork: sampleArt, tracks: bigTracks, syncedAt: Date.now() });
  await openAMPlaylist(0);
  await wait(340);
  const renderedRowsCount = document.querySelectorAll('#rows .row').length;
  send('test:pl_full_count ' + renderedRowsCount);
  send('test:list_jump_visible ' + (!$('listJump').hidden));
  send('test:fav_synced ' + (!!document.querySelector('#rows .row[data-row-idx="0"] .row-heart.on')));
  send('test:inline_q_chip ' + (!!document.querySelector('#rows .row[data-row-idx="0"] .row-q-line .row-q-chip')));
  send('test:hover_play_overlay ' + (!!document.querySelector('#rows .row[data-row-idx="0"] .row-art-play')));
  $('view').scrollTop = 420;
  await wait(80);
  const rowsNodeBefore = $('rows');
  const scrollBefore = $('view').scrollTop;
  playAt(1);
  await wait(150);
  const noReloadJump = ($('rows') === rowsNodeBefore) && (Math.abs($('view').scrollTop - scrollBefore) <= 2) && document.querySelector('#rows .row[data-row-idx="1"]')?.classList.contains('playing');
  send('test:no_reload_jump ' + (!!noReloadJump) + ' sameNode=' + ($('rows') === rowsNodeBefore) + ' dScroll=' + Math.round($('view').scrollTop - scrollBefore));
  // Verify double-click on mini-player maximizes and dedicated expand button exists
  $('miniPlayer').dispatchEvent(new MouseEvent('dblclick', { bubbles: true }));
  await wait(80);
  send('test:dblclick_max ' + npOpen);
  closeNowPlaying();
  await wait(260);
  $('view').scrollTop = 0;
  revealMiniPlayer();
  await wait(240);
  send('test:playlist view ' + page + ' ' + shown[0]?.title);
  send('test:shot:shot_playlist');
  await wait(100);

  // 7) Test foldable/minimizable left sidebar
  toggleSidebar(true);
  await wait(280);
  send('test:sidebar_collapsed ' + document.body.classList.contains('sidebar-collapsed'));
  send('test:shot:shot_sidebar_collapsed');
  await wait(100);
  toggleSidebar(false);
  await wait(250);

  a.pause();
  editList(current);
  $('name').value = 'Test';
  $('create').requestSubmit();
  go(S.lists.length - 1);
  send('test:playlist ' + shown.length);

  go('library');
  $('toast').hidden = true;
  await wait(260);
  send('test:library ' + shown.length + ' ' + shown[0]?.song);
  setLibraryTab('albums');
  await wait(60);
  send('test:lib_tab_slide ' + (!!document.querySelector('.lib-tab-body.slide-from-right')));
  setLibraryTab('songs');
  await wait(160);
  S.queue = [db.get('am_i.t1').id];
  load(0, false);
  cloudEvent({ kind: 'status', serial: String(serial), playing: true, position: 23, duration: 243 });
  send('test:controls ' + $('elapsed').textContent + ' ' + $('total').textContent);
  cloudEvent({ kind: 'ended', serial: String(serial) });
  send('test:ended ' + remote.paused);
  go('library');
  $('toast').hidden = true;
  await wait(260);
  send('test:done');
}

addEventListener('error', e => send('test:error ' + e.message + ' ' + e.lineno));
addEventListener('unhandledrejection', e => send('test:error ' + e.reason));
send('ready');
