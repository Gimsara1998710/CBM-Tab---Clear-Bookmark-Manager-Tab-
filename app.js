const defaultWallpaper = "https://images.unsplash.com/photo-1518709268805-4e9042af9f23?q=80&w=1600&auto=format&fit=crop";
const defaultAppearance = {
  brightnessPct: 65,
  accentHex: "#e0533c",
  secColorHex: "#141013",
  secOpacityPct: 86
};
const defaultClockConfig = {
  showClock: true,
  use24Hour: false,
  showSeconds: false,
  showDate: true,
  sizePx: 54
};
const searchEngines = {
  google: { label: "Google", action: "https://www.google.com/search", param: "q", defaultPlaceholder: "Search Google..." },
  duckduckgo: { label: "DuckDuckGo", action: "https://duckduckgo.com/", param: "q", defaultPlaceholder: "Search DuckDuckGo..." },
  brave: { label: "Brave", action: "https://search.brave.com/search", param: "q", defaultPlaceholder: "Search Brave..." },
  bing: { label: "Bing", action: "https://www.bing.com/search", param: "q", defaultPlaceholder: "Search Bing..." },
  youtube: { label: "YouTube", action: "https://www.youtube.com/results", param: "search_query", defaultPlaceholder: "Search YouTube..." }
};
const defaultSearchConfig = {
  showSearch: true,
  engine: "google",
  placeholder: "Search Google...",
  widthPx: 520,
  opacityPct: 86
};

const defaultSections = [
  {
    title: "Section 1",
    links: [
      { name: "TradingView", url: "https://www.tradingview.com" },
      { name: "GitHub", url: "https://github.com" },
      { name: "YouTube", url: "https://www.youtube.com" }
    ]
  },
  {
    title: "Section 2",
    links: [
      { name: "Google Gemini", url: "https://gemini.google.com" },
      { name: "ChatGPT", url: "https://chatgpt.com" }
    ]
  },
  {
    title: "Section 3",
    links: [
      { name: "Gmail", url: "https://mail.google.com" },
      { name: "Reddit", url: "https://www.reddit.com" },
      { name: "Arch Linux", url: "https://archlinux.org" },
      { name: "Claude AI", url: "https://claude.ai" }
    ]
  },
  {
    title: "Section 4",
    links: [
      { name: "Speedtest", url: "https://www.speedtest.net" }
    ]
  },
  {
    title: "Section 5",
    links: [
      { name: "Proton", url: "https://proton.me" }
    ]
  }
];

function safeParseJson(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

function safeSetStorage(key, val) {
  try {
    localStorage.setItem(key, val);
    return true;
  } catch {
    return false;
  }
}

function openWallpaperDb() {
  return new Promise((resolve) => {
    if (!('indexedDB' in window)) return resolve(null);
    try {
      const req = indexedDB.open('NewTabWallpaperDB', 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains('media')) {
          db.createObjectStore('media');
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

async function saveWallpaperToDb(blobOrDataUrl, mediaType) {
  const db = await openWallpaperDb();
  if (!db) return;
  try {
    const tx = db.transaction('media', 'readwrite');
    tx.objectStore('media').put({ data: blobOrDataUrl, type: mediaType }, 'current');
  } catch {}
}

async function loadWallpaperFromDb() {
  const db = await openWallpaperDb();
  if (!db) return null;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction('media', 'readonly');
      const req = tx.objectStore('media').get('current');
      req.onsuccess = () => resolve(req.result || null);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

async function clearWallpaperFromDb() {
  const db = await openWallpaperDb();
  if (!db) return;
  try {
    const tx = db.transaction('media', 'readwrite');
    tx.objectStore('media').delete('current');
  } catch {}
}

let sections = safeParseJson('customStartpageSections', defaultSections);
if (!Array.isArray(sections)) sections = defaultSections;

let appearance = { ...defaultAppearance, ...safeParseJson('customStartpageAppearance', {}) };
let savedAppearanceSnapshot = { ...appearance };

let clockConfig = { ...defaultClockConfig, ...safeParseJson('customStartpageClock', {}) };
let savedClockSnapshot = { ...clockConfig };

let searchConfig = { ...defaultSearchConfig, ...safeParseJson('customStartpageSearch', {}) };
let savedSearchSnapshot = { ...searchConfig };

let showBookmarkIcons = localStorage.getItem('customStartpageShowIcons') !== 'false';
let compactMode = localStorage.getItem('customStartpageCompactMode') === 'true';
let groupRightTools = localStorage.getItem('customStartpageGroupRightTools') === 'true';
let parsedBookmarks = [];
let isEditMode = false;
let draggedSectionIndex = null;
let editingLinkTarget = null;
let pendingDeleteLinkTarget = null;
let activeObjectUrl = null;

function hexToRgbTuple(hex) {
  const clean = (hex || '').replace('#', '').trim();
  if (clean.length !== 6) return '20, 16, 19';
  const r = parseInt(clean.substring(0, 2), 16);
  const g = parseInt(clean.substring(2, 4), 16);
  const b = parseInt(clean.substring(4, 6), 16);
  if ([r, g, b].some(Number.isNaN)) return '20, 16, 19';
  return `${r}, ${g}, ${b}`;
}

function applyAppearance(cfg) {
  const brightness = Math.max(10, Math.min(150, Number(cfg.brightnessPct) || 65));
  const accent = cfg.accentHex || defaultAppearance.accentHex;
  const secRgb = hexToRgbTuple(cfg.secColorHex || defaultAppearance.secColorHex);
  const opacity = Math.max(0.05, Math.min(1, (Number(cfg.secOpacityPct) || 86) / 100));

  document.documentElement.style.setProperty('--bg-brightness', String(brightness / 100));
  document.documentElement.style.setProperty('--accent', accent);
  document.documentElement.style.setProperty('--accent-soft', `rgba(${hexToRgbTuple(accent)}, 0.22)`);
  document.documentElement.style.setProperty('--sec-color-rgb', secRgb);
  document.documentElement.style.setProperty('--sec-opacity', String(opacity));
}

function updateClockDisplay() {
  const box = document.getElementById('clockBox');
  const timeEl = document.getElementById('clockTime');
  const dateEl = document.getElementById('clockDate');
  const hintEl = document.getElementById('clockModeHint');

  if (hintEl) {
    hintEl.textContent = clockConfig.showClock ? (clockConfig.use24Hour ? '24h' : '12h') : 'Off';
  }

  document.documentElement.style.setProperty('--clock-size', `${clockConfig.sizePx || 54}px`);
  box.classList.toggle('hidden', !clockConfig.showClock);
  dateEl.classList.toggle('hidden', !clockConfig.showDate);

  if (!clockConfig.showClock) return;

  const now = new Date();
  let hours = now.getHours();
  const mins = String(now.getMinutes()).padStart(2, '0');
  const secs = String(now.getSeconds()).padStart(2, '0');
  let periodHtml = '';

  if (!clockConfig.use24Hour) {
    const ampm = hours >= 12 ? 'PM' : 'AM';
    hours = hours % 12;
    if (hours === 0) hours = 12;
    periodHtml = `<span class="clock-period">${ampm}</span>`;
  }

  const hourStr = clockConfig.use24Hour ? String(hours).padStart(2, '0') : String(hours);
  const secPart = clockConfig.showSeconds ? `:${secs}` : '';
  timeEl.innerHTML = `${hourStr}:${mins}${secPart}${periodHtml}`;

  if (clockConfig.showDate) {
    dateEl.textContent = now.toLocaleDateString(undefined, {
      weekday: 'long',
      year: 'numeric',
      month: 'long',
      day: 'numeric'
    });
  }
}

let clockTimerId = null;
function restartClockTimer() {
  if (clockTimerId) clearInterval(clockTimerId);
  clockTimerId = setInterval(updateClockDisplay, clockConfig.showSeconds ? 1000 : 15000);
}

function applySearchConfig(cfg) {
  const engineKey = searchEngines[cfg.engine] ? cfg.engine : 'google';
  const engineMeta = searchEngines[engineKey];
  const formEl = document.getElementById('searchForm');
  const inputEl = document.getElementById('googleQuery');
  const hintEl = document.getElementById('searchEngineHint');

  formEl.action = engineMeta.action;
  inputEl.name = engineMeta.param;
  inputEl.placeholder = (cfg.placeholder !== undefined && cfg.placeholder !== '')
    ? cfg.placeholder
    : engineMeta.defaultPlaceholder;

  formEl.classList.toggle('hidden', !cfg.showSearch);
  document.documentElement.style.setProperty('--search-max-width', `${Math.max(240, Math.min(960, Number(cfg.widthPx) || 520))}px`);
  document.documentElement.style.setProperty('--search-opacity', String(Math.max(0.05, Math.min(1, (Number(cfg.opacityPct) || 86) / 100))));

  if (hintEl) hintEl.textContent = cfg.showSearch ? engineMeta.label : 'Off';
}

function applySwitchState(id, isOn) {
  const el = document.getElementById(id);
  if (el) el.classList.toggle('on', Boolean(isOn));
}

function applyTogglePreferences() {
  document.body.classList.toggle('hide-icons', !showBookmarkIcons);
  document.body.classList.toggle('compact-mode', compactMode);
  applySwitchState('iconVisSwitch', showBookmarkIcons);
  applySwitchState('compactSwitch', compactMode);
  applySwitchState('groupToolsSwitch', groupRightTools);
}

function toggleCompactMode() {
  compactMode = !compactMode;
  safeSetStorage('customStartpageCompactMode', String(compactMode));
  applyTogglePreferences();
  render();
}

function toggleGroupRightTools() {
  groupRightTools = !groupRightTools;
  safeSetStorage('customStartpageGroupRightTools', String(groupRightTools));
  applyTogglePreferences();
  render();
}

function toggleIconVisibility() {
  showBookmarkIcons = !showBookmarkIcons;
  safeSetStorage('customStartpageShowIcons', String(showBookmarkIcons));
  applyTogglePreferences();
}

function isVideoWallpaper(source, explicitType) {
  if (explicitType === 'video') return true;
  if (explicitType === 'image') return false;
  const clean = (source || '').trim().toLowerCase();
  if (clean.startsWith('data:video/') || clean.startsWith('blob:')) return true;
  const withoutQuery = clean.split('?')[0].split('#')[0];
  return /\.(mp4|webm|ogg|ogv|mov|m4v)(\s|$)/i.test(withoutQuery);
}

function normalizeMediaSrc(val) {
  const clean = (val || '').trim();
  if (!clean) return '';
  if (
    clean.startsWith('data:') ||
    clean.startsWith('blob:') ||
    clean.startsWith('http://') ||
    clean.startsWith('https://') ||
    clean.startsWith('file://')
  ) {
    return clean;
  }
  return `file://${clean.replace(/^\/+/, '/')}`;
}

function applyBackground(val, explicitType, isBlobObj) {
  const layer = document.getElementById('wallpaperLayer');
  const videoEl = document.getElementById('wallpaperVideo');

  if (activeObjectUrl) {
    URL.revokeObjectURL(activeObjectUrl);
    activeObjectUrl = null;
  }

  let src = '';
  if (isBlobObj && val instanceof Blob) {
    src = URL.createObjectURL(val);
    activeObjectUrl = src;
  } else {
    src = normalizeMediaSrc(val);
  }

  if (!src) return;

  const asVideo = isVideoWallpaper(src, explicitType);
  if (asVideo) {
    layer.classList.add('video-active');
    if (videoEl.getAttribute('src') !== src) {
      videoEl.src = src;
      videoEl.load();
    }
    videoEl.play().catch(() => {});
  } else {
    layer.classList.remove('video-active');
    if (videoEl.getAttribute('src')) {
      videoEl.pause();
      videoEl.removeAttribute('src');
      videoEl.load();
    }
    document.documentElement.style.setProperty('--bg-image', `url("${src}")`);
  }
}

async function initSavedWallpaper() {
  const savedBg = localStorage.getItem('customStartpageBg');
  const savedBgType = localStorage.getItem('customStartpageBgType');
  if (savedBg && !savedBg.startsWith('blob:')) {
    applyBackground(savedBg, savedBgType);
    return;
  }
  const dbRecord = await loadWallpaperFromDb();
  if (dbRecord && dbRecord.data) {
    applyBackground(dbRecord.data, dbRecord.type, dbRecord.data instanceof Blob);
    return;
  }
  applyBackground(defaultWallpaper, 'image');
}

function save() {
  safeSetStorage('customStartpageSections', JSON.stringify(sections));
  render();
}

function getFavicon(url) {
  try {
    const domain = new URL(url).hostname;
    return `https://www.google.com/s2/favicons?domain=${domain}&sz=32`;
  } catch {
    return '';
  }
}

function getColumnCount() {
  const w = window.innerWidth;
  if (w <= 560) return 1;
  if (w <= 820) return 2;
  return 3;
}

function closeAllSectionToolsMenus() {
  document.querySelectorAll('.sec-menu-dropdown.open').forEach(m => m.classList.remove('open'));
}

function createSectionCard(sec, sIndex) {
  const card = document.createElement('div');
  card.className = 'section-card';
  card.dataset.index = sIndex;

  if (isEditMode) {
    card.draggable = true;
    card.addEventListener('dragstart', handleDragStart);
    card.addEventListener('dragover', handleDragOver);
    card.addEventListener('dragleave', handleDragLeave);
    card.addEventListener('drop', handleDropOnCard);
    card.addEventListener('dragend', handleDragEnd);
  }

  const headerEl = document.createElement('div');
  headerEl.className = 'section-header';

  const titleEl = document.createElement('span');
  titleEl.className = 'section-title';
  titleEl.textContent = sec.title;

  const handleEl = document.createElement('span');
  handleEl.className = 'drag-handle-pill';
  handleEl.textContent = '☰ Move';

  const actionsEl = document.createElement('div');
  actionsEl.className = 'section-actions';

  if (groupRightTools) {
    const menuBtn = document.createElement('button');
    menuBtn.className = 'icon-action-btn';
    menuBtn.title = 'Section tools';
    menuBtn.textContent = '⋮';

    const dropdown = document.createElement('div');
    dropdown.className = 'sec-menu-dropdown';
    dropdown.id = `secMenu-${sIndex}`;

    const addItem = document.createElement('button');
    addItem.className = 'sec-menu-item';
    addItem.textContent = '+ Add link';
    addItem.addEventListener('click', (e) => {
      e.stopPropagation();
      closeAllSectionToolsMenus();
      addLink(sIndex);
    });

    const renItem = document.createElement('button');
    renItem.className = 'sec-menu-item';
    renItem.textContent = '✎ Rename';
    renItem.addEventListener('click', (e) => {
      e.stopPropagation();
      closeAllSectionToolsMenus();
      renameSection(sIndex);
    });

    const delItem = document.createElement('button');
    delItem.className = 'sec-menu-item danger';
    delItem.textContent = '🗑 Delete';
    delItem.addEventListener('click', (e) => {
      e.stopPropagation();
      closeAllSectionToolsMenus();
      deleteSection(sIndex);
    });

    menuBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      document.querySelectorAll('.sec-menu-dropdown').forEach(m => {
        if (m.id !== dropdown.id) m.classList.remove('open');
      });
      dropdown.classList.toggle('open');
    });

    dropdown.append(addItem, renItem, delItem);
    actionsEl.append(menuBtn, dropdown);
  } else {
    const addBtn = document.createElement('button');
    addBtn.className = 'icon-action-btn';
    addBtn.title = 'Add link';
    addBtn.textContent = '+';
    addBtn.addEventListener('click', () => addLink(sIndex));

    const renBtn = document.createElement('button');
    renBtn.className = 'icon-action-btn';
    renBtn.title = 'Rename section';
    renBtn.textContent = '✎';
    renBtn.addEventListener('click', () => renameSection(sIndex));

    const delBtn = document.createElement('button');
    delBtn.className = 'icon-action-btn del-sec';
    delBtn.title = 'Delete section';
    delBtn.textContent = '🗑';
    delBtn.addEventListener('click', () => deleteSection(sIndex));

    actionsEl.append(addBtn, renBtn, delBtn);
  }

  headerEl.append(titleEl, handleEl, actionsEl);

  const listEl = document.createElement('ul');
  listEl.className = 'links-list';

  if (!sec.links.length) {
    const hint = document.createElement('div');
    hint.className = 'empty-section-hint';
    hint.textContent = 'Click + to add links';
    listEl.appendChild(hint);
  } else {
    sec.links.forEach((link, lIndex) => {
      const li = document.createElement('li');
      li.className = 'link-row';
      li.title = 'Right-click to edit';
      li.addEventListener('contextmenu', (e) => openEditBookmarkModal(e, sIndex, lIndex));

      const a = document.createElement('a');
      a.href = link.url;
      a.target = '_self';

      const img = document.createElement('img');
      img.className = 'bm-icon';
      img.src = getFavicon(link.url);
      img.alt = '';
      img.loading = 'lazy';
      img.decoding = 'async';

      const span = document.createElement('span');
      span.textContent = link.name;

      a.append(img, span);

      const delLinkBtn = document.createElement('button');
      delLinkBtn.className = 'del-link-btn';
      delLinkBtn.title = 'Remove link';
      delLinkBtn.textContent = '✕';
      delLinkBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        requestDeleteLink(sIndex, lIndex);
      });

      li.append(a, delLinkBtn);
      listEl.appendChild(li);
    });
  }

  card.append(headerEl, listEl);
  return card;
}

function createEmptySlot(colIndex) {
  const slot = document.createElement('div');
  slot.className = 'empty-slot-zone';
  slot.dataset.colIndex = colIndex;
  slot.textContent = 'Drop section into empty space';

  slot.addEventListener('dragover', (e) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
    slot.classList.add('drag-over');
  });

  slot.addEventListener('dragleave', () => slot.classList.remove('drag-over'));

  slot.addEventListener('drop', (e) => {
    e.preventDefault();
    slot.classList.remove('drag-over');
    if (draggedSectionIndex === null) return;

    const [movedItem] = sections.splice(draggedSectionIndex, 1);
    const insertPos = Math.min(colIndex + Math.floor(sections.length / getColumnCount()) * getColumnCount(), sections.length);
    sections.splice(insertPos, 0, movedItem);
    draggedSectionIndex = null;
    save();
  });

  return slot;
}

function render() {
  const wrapper = document.getElementById('masonryWrapper');
  const colCount = getColumnCount();
  const cols = [];
  const colItems = Array.from({ length: colCount }, () => []);

  wrapper.innerHTML = '';
  for (let i = 0; i < colCount; i++) {
    const col = document.createElement('div');
    col.className = 'masonry-col';
    wrapper.appendChild(col);
    cols.push(col);
  }

  const colHeights = Array.from({ length: colCount }, () => 0);
  const rowStep = compactMode ? 26 : 36;

  sections.forEach((sec, sIndex) => {
    const card = createSectionCard(sec, sIndex);
    let targetColIdx = 0;
    for (let i = 1; i < colCount; i++) {
      if (colHeights[i] < colHeights[targetColIdx]) targetColIdx = i;
    }
    cols[targetColIdx].appendChild(card);
    colItems[targetColIdx].push(sec);
    colHeights[targetColIdx] += (sec.links.length || 1) * rowStep + 80;
  });

  if (isEditMode && sections.length > 0) {
    const maxH = Math.max(...colHeights);
    for (let i = 0; i < colCount; i++) {
      if (colHeights[i] + 80 < maxH || colItems[i].length === 0) {
        cols[i].appendChild(createEmptySlot(i));
      }
    }
  }
}

function syncClockModalInputs(cfg) {
  applySwitchState('draftShowClockSwitch', cfg.showClock);
  applySwitchState('draft24hSwitch', cfg.use24Hour);
  applySwitchState('draftSecondsSwitch', cfg.showSeconds);
  applySwitchState('draftDateSwitch', cfg.showDate);
  document.getElementById('clockSizeSlider').value = cfg.sizePx;
  document.getElementById('clockSizeVal').textContent = `${cfg.sizePx}px`;
}

function openClockSettingsModal() {
  closeSettingsMenu();
  savedClockSnapshot = { ...clockConfig };
  syncClockModalInputs(clockConfig);
  openModal('clockSettingsModal');
}

function toggleClockDraftProp(prop) {
  clockConfig[prop] = !clockConfig[prop];
  syncClockModalInputs(clockConfig);
  updateClockDisplay();
}

function previewClockSettings() {
  clockConfig.sizePx = Number(document.getElementById('clockSizeSlider').value);
  document.getElementById('clockSizeVal').textContent = `${clockConfig.sizePx}px`;
  updateClockDisplay();
}

function resetClockDefaults() {
  clockConfig = { ...defaultClockConfig };
  syncClockModalInputs(clockConfig);
  updateClockDisplay();
}

function saveClockSettingsModal() {
  safeSetStorage('customStartpageClock', JSON.stringify(clockConfig));
  savedClockSnapshot = { ...clockConfig };
  updateClockDisplay();
  restartClockTimer();
  closeModal('clockSettingsModal');
}

function cancelClockSettingsModal() {
  clockConfig = { ...savedClockSnapshot };
  updateClockDisplay();
  restartClockTimer();
  closeModal('clockSettingsModal');
}

function syncSearchModalInputs(cfg) {
  applySwitchState('draftShowSearchSwitch', cfg.showSearch);
  document.getElementById('searchEngineSelect').value = cfg.engine;
  document.getElementById('searchPlaceholderInput').value = cfg.placeholder;
  document.getElementById('searchWidthSlider').value = cfg.widthPx;
  document.getElementById('searchWidthVal').textContent = `${cfg.widthPx}px`;
  document.getElementById('searchOpacitySlider').value = cfg.opacityPct;
  document.getElementById('searchOpacityVal').textContent = `${cfg.opacityPct}%`;
}

function openSearchSettingsModal() {
  closeSettingsMenu();
  savedSearchSnapshot = { ...searchConfig };
  syncSearchModalInputs(searchConfig);
  openModal('searchSettingsModal');
}

function toggleSearchDraftVisible() {
  searchConfig.showSearch = !searchConfig.showSearch;
  syncSearchModalInputs(searchConfig);
  applySearchConfig(searchConfig);
}

function previewSearchSettings() {
  const prevEngine = searchConfig.engine;
  const nextEngine = document.getElementById('searchEngineSelect').value;
  const placeholderInputEl = document.getElementById('searchPlaceholderInput');

  if (prevEngine !== nextEngine) {
    const oldDefault = searchEngines[prevEngine]?.defaultPlaceholder;
    if (!placeholderInputEl.value.trim() || placeholderInputEl.value === oldDefault) {
      placeholderInputEl.value = searchEngines[nextEngine].defaultPlaceholder;
    }
  }

  searchConfig.engine = nextEngine;
  searchConfig.placeholder = placeholderInputEl.value;
  searchConfig.widthPx = Number(document.getElementById('searchWidthSlider').value);
  searchConfig.opacityPct = Number(document.getElementById('searchOpacitySlider').value);

  document.getElementById('searchWidthVal').textContent = `${searchConfig.widthPx}px`;
  document.getElementById('searchOpacityVal').textContent = `${searchConfig.opacityPct}%`;
  applySearchConfig(searchConfig);
}

function resetSearchDefaults() {
  searchConfig = { ...defaultSearchConfig };
  syncSearchModalInputs(searchConfig);
  applySearchConfig(searchConfig);
}

function saveSearchSettingsModal() {
  safeSetStorage('customStartpageSearch', JSON.stringify(searchConfig));
  savedSearchSnapshot = { ...searchConfig };
  applySearchConfig(searchConfig);
  closeModal('searchSettingsModal');
}

function cancelSearchSettingsModal() {
  searchConfig = { ...savedSearchSnapshot };
  applySearchConfig(searchConfig);
  closeModal('searchSettingsModal');
}

function syncAppearanceInputs(cfg) {
  document.getElementById('brightnessSlider').value = cfg.brightnessPct;
  document.getElementById('brightnessVal').textContent = `${cfg.brightnessPct}%`;
  document.getElementById('themeColorInput').value = cfg.accentHex;
  document.getElementById('secColorInput').value = cfg.secColorHex;
  document.getElementById('secOpacitySlider').value = cfg.secOpacityPct;
  document.getElementById('secOpacityVal').textContent = `${cfg.secOpacityPct}%`;
}

function openEditAppearanceModal() {
  closeSettingsMenu();
  savedAppearanceSnapshot = { ...appearance };
  syncAppearanceInputs(appearance);
  openModal('appearanceModal');
}

function previewAppearance() {
  const brightnessPct = Number(document.getElementById('brightnessSlider').value);
  const accentHex = document.getElementById('themeColorInput').value;
  const secColorHex = document.getElementById('secColorInput').value;
  const secOpacityPct = Number(document.getElementById('secOpacitySlider').value);

  document.getElementById('brightnessVal').textContent = `${brightnessPct}%`;
  document.getElementById('secOpacityVal').textContent = `${secOpacityPct}%`;

  appearance = { brightnessPct, accentHex, secColorHex, secOpacityPct };
  applyAppearance(appearance);
}

function pickThemeSwatch(hex) {
  document.getElementById('themeColorInput').value = hex;
  previewAppearance();
}

function pickSecSwatch(hex) {
  document.getElementById('secColorInput').value = hex;
  previewAppearance();
}

function resetAppearanceDefaults() {
  appearance = { ...defaultAppearance };
  syncAppearanceInputs(appearance);
  applyAppearance(appearance);
}

function saveAppearanceModal() {
  safeSetStorage('customStartpageAppearance', JSON.stringify(appearance));
  savedAppearanceSnapshot = { ...appearance };
  closeModal('appearanceModal');
}

function cancelAppearanceModal() {
  appearance = { ...savedAppearanceSnapshot };
  applyAppearance(appearance);
  closeModal('appearanceModal');
}

function openEditBookmarkModal(event, sIndex, lIndex) {
  if (isEditMode) return;
  event.preventDefault();
  event.stopPropagation();

  const link = sections[sIndex].links[lIndex];
  if (!link) return;

  editingLinkTarget = { sIndex, lIndex };
  document.getElementById('editBmName').value = link.name;
  document.getElementById('editBmUrl').value = link.url;
  openModal('editBookmarkModal');
  setTimeout(() => document.getElementById('editBmName').focus(), 20);
}

function saveEditedBookmark() {
  if (!editingLinkTarget) return;
  const { sIndex, lIndex } = editingLinkTarget;
  const newName = document.getElementById('editBmName').value.trim();
  let newUrl = document.getElementById('editBmUrl').value.trim();

  if (!newName || !newUrl) {
    alert("Both name and URL are required.");
    return;
  }

  if (!newUrl.startsWith('http://') && !newUrl.startsWith('https://')) {
    newUrl = 'https://' + newUrl;
  }

  sections[sIndex].links[lIndex] = { name: newName, url: newUrl };
  editingLinkTarget = null;
  closeModal('editBookmarkModal');
  save();
}

function requestDeleteLink(sIndex, lIndex) {
  const link = sections[sIndex]?.links?.[lIndex];
  if (!link) return;
  pendingDeleteLinkTarget = { sIndex, lIndex };
  document.getElementById('deleteBookmarkMessage').textContent =
    `Delete "${link.name}" from "${sections[sIndex].title}"?`;
  openModal('deleteBookmarkModal');
}

function confirmDeleteLink() {
  if (!pendingDeleteLinkTarget) return;
  const { sIndex, lIndex } = pendingDeleteLinkTarget;
  pendingDeleteLinkTarget = null;
  closeModal('deleteBookmarkModal');
  if (sections[sIndex]?.links?.[lIndex]) {
    sections[sIndex].links.splice(lIndex, 1);
    save();
  }
}

function handleDragStart(e) {
  draggedSectionIndex = Number(this.dataset.index);
  this.classList.add('dragging');
  e.dataTransfer.effectAllowed = 'move';
}

function handleDragOver(e) {
  e.preventDefault();
  e.dataTransfer.dropEffect = 'move';
  if (Number(this.dataset.index) !== draggedSectionIndex) {
    this.classList.add('drag-over');
  }
}

function handleDragLeave() {
  this.classList.remove('drag-over');
}

function handleDropOnCard(e) {
  e.preventDefault();
  e.stopPropagation();
  this.classList.remove('drag-over');
  const targetIndex = Number(this.dataset.index);
  if (draggedSectionIndex === null || draggedSectionIndex === targetIndex) return;

  const [movedItem] = sections.splice(draggedSectionIndex, 1);
  sections.splice(targetIndex, 0, movedItem);
  draggedSectionIndex = null;
  save();
}

function handleDragEnd() {
  this.classList.remove('dragging');
  document.querySelectorAll('.section-card, .empty-slot-zone').forEach(el => el.classList.remove('drag-over'));
  draggedSectionIndex = null;
}

function toggleEditMode(forceState) {
  closeSettingsMenu();
  closeAllSectionToolsMenus();
  isEditMode = typeof forceState === 'boolean' ? forceState : !isEditMode;
  document.body.classList.toggle('edit-mode', isEditMode);
  document.getElementById('editModeMenuBtn').firstElementChild.textContent = isEditMode ? 'Done editing' : 'Edit sections';
  render();
}

function addSection() {
  const nextNum = sections.length + 1;
  const title = prompt("Section Name:", `Section ${nextNum}`);
  if (title && title.trim()) {
    sections.push({ title: title.trim(), links: [] });
    save();
  }
}

function renameSection(sIndex) {
  const currentTitle = sections[sIndex].title;
  const newTitle = prompt("New Section Name:", currentTitle);
  if (newTitle && newTitle.trim()) {
    sections[sIndex].title = newTitle.trim();
    save();
  }
}

function deleteSection(sIndex) {
  if (confirm(`Delete "${sections[sIndex].title}"?`)) {
    sections.splice(sIndex, 1);
    save();
  }
}

function deleteAllSections() {
  closeSettingsMenu();
  if (confirm("Delete ALL sections and bookmarks?")) {
    sections = [];
    save();
  }
}

function addLink(sIndex) {
  const name = prompt("Site Name:");
  if (!name || !name.trim()) return;
  let url = prompt("URL (e.g. https://example.com):");
  if (!url || !url.trim()) return;
  url = url.trim();
  if (!url.startsWith('http://') && !url.startsWith('https://')) {
    url = 'https://' + url;
  }
  sections[sIndex].links.push({ name: name.trim(), url });
  save();
}

function closeSettingsMenu() {
  document.getElementById('settingsPopover').classList.remove('open');
}

function openModal(id) {
  document.getElementById(id).classList.add('active');
}

function closeModal(id) {
  document.getElementById(id).classList.remove('active');
  if (id === 'wallpaperModal') document.getElementById('wallpaperFile').value = '';
  if (id === 'bookmarkModal') document.getElementById('bookmarkHtmlFile').value = '';
  if (id === 'editBookmarkModal') editingLinkTarget = null;
  if (id === 'deleteBookmarkModal') pendingDeleteLinkTarget = null;
}

function openWallpaperModal() {
  closeSettingsMenu();
  const currentBg = localStorage.getItem('customStartpageBg') || '';
  document.getElementById('wallpaperUrl').value = (currentBg.startsWith('data:') || currentBg.startsWith('blob:')) ? '' : currentBg;
  openModal('wallpaperModal');
  setTimeout(() => document.getElementById('wallpaperUrl').focus(), 20);
}

async function handleWallpaperFile(event) {
  const file = event.target.files[0];
  if (!file) return;
  const isVid = file.type.startsWith('video/') || isVideoWallpaper(file.name);
  const mediaType = isVid ? 'video' : 'image';

  applyBackground(file, mediaType, true);
  safeSetStorage('customStartpageBgType', mediaType);
  await saveWallpaperToDb(file, mediaType);

  if (!isVid && file.size <= 3 * 1024 * 1024) {
    const reader = new FileReader();
    reader.onload = e => safeSetStorage('customStartpageBg', e.target.result);
    reader.readAsDataURL(file);
  } else {
    try { localStorage.removeItem('customStartpageBg'); } catch {}
  }

  closeModal('wallpaperModal');
}

async function applyWallpaperUrl() {
  const rawUrl = document.getElementById('wallpaperUrl').value.trim();
  if (!rawUrl) return;
  const normalized = normalizeMediaSrc(rawUrl);
  const mediaType = isVideoWallpaper(normalized) ? 'video' : 'image';
  safeSetStorage('customStartpageBg', normalized);
  safeSetStorage('customStartpageBgType', mediaType);
  await saveWallpaperToDb(normalized, mediaType);
  applyBackground(normalized, mediaType);
  closeModal('wallpaperModal');
}

async function resetWallpaper() {
  try {
    localStorage.removeItem('customStartpageBg');
    localStorage.removeItem('customStartpageBgType');
  } catch {}
  await clearWallpaperFromDb();
  applyBackground(defaultWallpaper, 'image');
  closeModal('wallpaperModal');
}

function exportBackupJson() {
  closeSettingsMenu();
  const savedBg = localStorage.getItem('customStartpageBg');
  const payload = {
    sections,
    appearance,
    clockConfig,
    searchConfig,
    showBookmarkIcons,
    compactMode,
    groupRightTools,
    wallpaper: (savedBg && !savedBg.startsWith('blob:')) ? savedBg : null,
    wallpaperType: localStorage.getItem('customStartpageBgType') || 'image'
  };
  const dataStr = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify(payload, null, 2));
  const a = document.createElement('a');
  a.href = dataStr;
  a.download = "startpage-backup.json";
  a.click();
}

function importBackupJson() {
  closeSettingsMenu();
  document.getElementById('backupJsonFile').click();
}

function handleBackupJsonFile(event) {
  const file = event.target.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = async e => {
    try {
      const parsed = JSON.parse(e.target.result);
      if (Array.isArray(parsed)) {
        sections = parsed;
      } else if (parsed && Array.isArray(parsed.sections)) {
        sections = parsed.sections;
        if (parsed.appearance && typeof parsed.appearance === 'object') {
          appearance = { ...defaultAppearance, ...parsed.appearance };
          safeSetStorage('customStartpageAppearance', JSON.stringify(appearance));
          applyAppearance(appearance);
        }
        if (parsed.clockConfig && typeof parsed.clockConfig === 'object') {
          clockConfig = { ...defaultClockConfig, ...parsed.clockConfig };
          safeSetStorage('customStartpageClock', JSON.stringify(clockConfig));
          updateClockDisplay();
          restartClockTimer();
        }
        if (parsed.searchConfig && typeof parsed.searchConfig === 'object') {
          searchConfig = { ...defaultSearchConfig, ...parsed.searchConfig };
          safeSetStorage('customStartpageSearch', JSON.stringify(searchConfig));
          applySearchConfig(searchConfig);
        }
        if (typeof parsed.showBookmarkIcons === 'boolean') {
          showBookmarkIcons = parsed.showBookmarkIcons;
          safeSetStorage('customStartpageShowIcons', String(showBookmarkIcons));
        }
        if (typeof parsed.compactMode === 'boolean') {
          compactMode = parsed.compactMode;
          safeSetStorage('customStartpageCompactMode', String(compactMode));
        }
        if (typeof parsed.groupRightTools === 'boolean') {
          groupRightTools = parsed.groupRightTools;
          safeSetStorage('customStartpageGroupRightTools', String(groupRightTools));
        }
        applyTogglePreferences();
        if (parsed.wallpaper) {
          const mediaType = parsed.wallpaperType || (isVideoWallpaper(parsed.wallpaper) ? 'video' : 'image');
          safeSetStorage('customStartpageBg', parsed.wallpaper);
          safeSetStorage('customStartpageBgType', mediaType);
          await saveWallpaperToDb(parsed.wallpaper, mediaType);
          applyBackground(parsed.wallpaper, mediaType);
        }
      } else {
        alert("Invalid backup file.");
        return;
      }
      save();
    } catch {
      alert("Could not read JSON file.");
    }
    event.target.value = '';
  };
  reader.readAsText(file);
}

function triggerBookmarkHtmlImport() {
  closeSettingsMenu();
  document.getElementById('bookmarkHtmlFile').click();
}

function extractBookmarksWithFolders(doc) {
  const results = [];

  function walkNode(node, folderStack) {
    if (!node || !node.children) return;
    for (const child of Array.from(node.children)) {
      const tag = child.tagName;
      if (tag === 'DT') {
        const h3 = Array.from(child.children).find(el => el.tagName === 'H3');
        const a = Array.from(child.children).find(el => el.tagName === 'A');
        const dl = Array.from(child.children).find(el => el.tagName === 'DL');

        if (h3) {
          const folderName = (h3.textContent || '').trim() || 'Bookmarks';
          const nextStack = [...folderStack, folderName];
          if (dl) walkNode(dl, nextStack);
        } else if (a) {
          const href = a.getAttribute('href') || '';
          if (href.startsWith('http://') || href.startsWith('https://')) {
            const title = (a.textContent || '').trim() || href;
            const immediateFolder = folderStack.length ? folderStack[folderStack.length - 1] : 'Imported';
            results.push({
              name: title,
              url: href,
              folder: immediateFolder,
              path: folderStack.join(' / ') || 'Imported'
            });
          }
        }
      } else {
        walkNode(child, folderStack);
      }
    }
  }

  walkNode(doc.body, []);
  return results;
}

function handleBookmarkFile(event) {
  const file = event.target.files[0];
  if (!file) return;

  const reader = new FileReader();
  reader.onload = e => {
    const parser = new DOMParser();
    const doc = parser.parseFromString(e.target.result, 'text/html');
    parsedBookmarks = extractBookmarksWithFolders(doc);

    if (!parsedBookmarks.length) {
      alert("No bookmarks found in this HTML file.");
      event.target.value = '';
      return;
    }

    renderBookmarkImportModal();
    openModal('bookmarkModal');
  };
  reader.readAsText(file);
}

function toggleTargetSectionVisibility() {
  const mode = document.getElementById('importModeSelect').value;
  document.getElementById('targetSectionField').style.display =
    mode === 'SINGLE_SECTION' ? 'block' : 'none';
}

function renderBookmarkImportModal() {
  const modeSelect = document.getElementById('importModeSelect');
  modeSelect.value = 'FOLDERS_AS_SECTIONS';
  toggleTargetSectionVisibility();

  const select = document.getElementById('targetSectionSelect');
  select.innerHTML = `<option value="__NEW_SECTION__">+ Create New Section ("Imported")</option>`;
  sections.forEach((sec, idx) => {
    const opt = document.createElement('option');
    opt.value = idx;
    opt.textContent = `Section: ${sec.title}`;
    select.appendChild(opt);
  });

  const uniqueFolders = [...new Set(parsedBookmarks.map(b => b.folder))];
  document.getElementById('bookmarkSummary').textContent =
    `Found ${parsedBookmarks.length} bookmarks across ${uniqueFolders.length} folder(s).`;

  const listEl = document.getElementById('importBookmarkList');
  listEl.innerHTML = parsedBookmarks.map((bm, i) => `
    <label class="import-row">
      <input type="checkbox" class="bm-checkbox" data-index="${i}" checked>
      <img src="${getFavicon(bm.url)}" alt="" loading="lazy" decoding="async" style="width:15px;height:15px;border-radius:4px;flex-shrink:0;">
      <span class="import-title" title="${bm.url}">${bm.name}</span>
      <span class="import-folder" title="${bm.path}">${bm.folder}</span>
    </label>
  `).join('');

  listEl.querySelectorAll('.bm-checkbox').forEach(cb => {
    cb.addEventListener('change', updateSelectedCount);
  });

  updateSelectedCount();
}

function toggleAllBookmarks(checked) {
  document.querySelectorAll('.bm-checkbox').forEach(cb => { cb.checked = checked; });
  updateSelectedCount();
}

function updateSelectedCount() {
  const count = document.querySelectorAll('.bm-checkbox:checked').length;
  document.getElementById('selectedCount').textContent = `${count} selected`;
}

function confirmBookmarkImport() {
  const selectedIndices = Array.from(document.querySelectorAll('.bm-checkbox:checked'))
    .map(cb => Number(cb.dataset.index));

  if (!selectedIndices.length) {
    alert("Select at least one bookmark.");
    return;
  }

  const mode = document.getElementById('importModeSelect').value;

  if (mode === 'FOLDERS_AS_SECTIONS') {
    const folderMap = new Map();
    selectedIndices.forEach(idx => {
      const bm = parsedBookmarks[idx];
      const folderTitle = (bm.folder || 'Imported').trim();
      if (!folderMap.has(folderTitle)) folderMap.set(folderTitle, []);
      folderMap.get(folderTitle).push({ name: bm.name, url: bm.url });
    });

    folderMap.forEach((links, folderTitle) => {
      const existingSection = sections.find(s => s.title.toLowerCase() === folderTitle.toLowerCase());
      if (existingSection) existingSection.links.push(...links);
      else sections.push({ title: folderTitle, links });
    });
  } else {
    const targetVal = document.getElementById('targetSectionSelect').value;
    const targetSec = targetVal === '__NEW_SECTION__'
      ? (() => { const s = { title: "Imported", links: [] }; sections.push(s); return s; })()
      : sections[Number(targetVal)];

    selectedIndices.forEach(idx => {
      const bm = parsedBookmarks[idx];
      targetSec.links.push({ name: bm.name, url: bm.url });
    });
  }

  save();
  closeModal('bookmarkModal');
}

function bindEvents() {
  document.getElementById('settingsBtn').addEventListener('click', (e) => {
    e.stopPropagation();
    closeAllSectionToolsMenus();
    document.getElementById('settingsPopover').classList.toggle('open');
  });

  document.addEventListener('click', (e) => {
    const anchor = document.getElementById('settingsAnchor');
    if (anchor && !anchor.contains(e.target)) closeSettingsMenu();
    closeAllSectionToolsMenus();
  });

  document.getElementById('addSectionFab').addEventListener('click', addSection);
  document.getElementById('bannerCustomizeBtn').addEventListener('click', openEditAppearanceModal);
  document.getElementById('bannerDoneBtn').addEventListener('click', () => toggleEditMode(false));

  document.getElementById('compactModeBtn').addEventListener('click', toggleCompactMode);
  document.getElementById('groupToolsBtn').addEventListener('click', toggleGroupRightTools);
  document.getElementById('iconVisBtn').addEventListener('click', toggleIconVisibility);
  document.getElementById('openAppearanceBtn').addEventListener('click', openEditAppearanceModal);
  document.getElementById('openClockBtn').addEventListener('click', openClockSettingsModal);
  document.getElementById('openSearchBtn').addEventListener('click', openSearchSettingsModal);
  document.getElementById('editModeMenuBtn').addEventListener('click', () => toggleEditMode());
  document.getElementById('importBookmarksBtn').addEventListener('click', triggerBookmarkHtmlImport);
  document.getElementById('openWallpaperBtn').addEventListener('click', openWallpaperModal);
  document.getElementById('exportBackupBtn').addEventListener('click', exportBackupJson);
  document.getElementById('importBackupBtn').addEventListener('click', importBackupJson);
  document.getElementById('deleteAllBtn').addEventListener('click', deleteAllSections);

  document.getElementById('bookmarkHtmlFile').addEventListener('change', handleBookmarkFile);
  document.getElementById('backupJsonFile').addEventListener('change', handleBackupJsonFile);

  // Clock modal
  document.getElementById('clockSettingsModal').addEventListener('click', () => closeModal('clockSettingsModal'));
  document.getElementById('clockSettingsDialog').addEventListener('click', (e) => e.stopPropagation());
  document.getElementById('toggleShowClockRow').addEventListener('click', () => toggleClockDraftProp('showClock'));
  document.getElementById('toggle24hRow').addEventListener('click', () => toggleClockDraftProp('use24Hour'));
  document.getElementById('toggleSecondsRow').addEventListener('click', () => toggleClockDraftProp('showSeconds'));
  document.getElementById('toggleDateRow').addEventListener('click', () => toggleClockDraftProp('showDate'));
  document.getElementById('clockSizeSlider').addEventListener('input', previewClockSettings);
  document.getElementById('resetClockBtn').addEventListener('click', resetClockDefaults);
  document.getElementById('cancelClockBtn').addEventListener('click', cancelClockSettingsModal);
  document.getElementById('saveClockBtn').addEventListener('click', saveClockSettingsModal);

  // Search modal
  document.getElementById('searchSettingsModal').addEventListener('click', () => closeModal('searchSettingsModal'));
  document.getElementById('searchSettingsDialog').addEventListener('click', (e) => e.stopPropagation());
  document.getElementById('toggleShowSearchRow').addEventListener('click', toggleSearchDraftVisible);
  document.getElementById('searchEngineSelect').addEventListener('change', previewSearchSettings);
  document.getElementById('searchPlaceholderInput').addEventListener('input', previewSearchSettings);
  document.getElementById('searchWidthSlider').addEventListener('input', previewSearchSettings);
  document.getElementById('searchOpacitySlider').addEventListener('input', previewSearchSettings);
  document.getElementById('resetSearchBtn').addEventListener('click', resetSearchDefaults);
  document.getElementById('cancelSearchBtn').addEventListener('click', cancelSearchSettingsModal);
  document.getElementById('saveSearchBtn').addEventListener('click', saveSearchSettingsModal);

  // Appearance modal
  document.getElementById('appearanceModal').addEventListener('click', () => closeModal('appearanceModal'));
  document.getElementById('appearanceDialog').addEventListener('click', (e) => e.stopPropagation());
  document.getElementById('brightnessSlider').addEventListener('input', previewAppearance);
  document.getElementById('themeColorInput').addEventListener('input', previewAppearance);
  document.getElementById('secColorInput').addEventListener('input', previewAppearance);
  document.getElementById('secOpacitySlider').addEventListener('input', previewAppearance);
  document.querySelectorAll('[data-theme-swatch]').forEach(btn => {
    btn.addEventListener('click', () => pickThemeSwatch(btn.dataset.themeSwatch));
  });
  document.querySelectorAll('[data-sec-swatch]').forEach(btn => {
    btn.addEventListener('click', () => pickSecSwatch(btn.dataset.secSwatch));
  });
  document.getElementById('resetAppearanceBtn').addEventListener('click', resetAppearanceDefaults);
  document.getElementById('cancelAppearanceBtn').addEventListener('click', cancelAppearanceModal);
  document.getElementById('saveAppearanceBtn').addEventListener('click', saveAppearanceModal);

  // Edit bookmark modal
  document.getElementById('editBookmarkModal').addEventListener('click', () => closeModal('editBookmarkModal'));
  document.getElementById('editBookmarkDialog').addEventListener('click', (e) => e.stopPropagation());
  document.getElementById('editBmName').addEventListener('keydown', (e) => { if (e.key === 'Enter') saveEditedBookmark(); });
  document.getElementById('editBmUrl').addEventListener('keydown', (e) => { if (e.key === 'Enter') saveEditedBookmark(); });
  document.getElementById('cancelEditBmBtn').addEventListener('click', () => closeModal('editBookmarkModal'));
  document.getElementById('saveEditBmBtn').addEventListener('click', saveEditedBookmark);

  // Delete bookmark confirmation modal
  document.getElementById('deleteBookmarkModal').addEventListener('click', () => closeModal('deleteBookmarkModal'));
  document.getElementById('deleteBookmarkDialog').addEventListener('click', (e) => e.stopPropagation());
  document.getElementById('cancelDeleteBmBtn').addEventListener('click', () => closeModal('deleteBookmarkModal'));
  document.getElementById('confirmDeleteBmBtn').addEventListener('click', confirmDeleteLink);

  // Wallpaper modal
  document.getElementById('wallpaperModal').addEventListener('click', () => closeModal('wallpaperModal'));
  document.getElementById('wallpaperDialog').addEventListener('click', (e) => e.stopPropagation());
  document.getElementById('wallpaperFile').addEventListener('change', handleWallpaperFile);
  document.getElementById('chooseWallpaperFileBtn').addEventListener('click', () => document.getElementById('wallpaperFile').click());
  document.getElementById('wallpaperUrl').addEventListener('keydown', (e) => { if (e.key === 'Enter') applyWallpaperUrl(); });
  document.getElementById('resetWallpaperBtn').addEventListener('click', resetWallpaper);
  document.getElementById('cancelWallpaperBtn').addEventListener('click', () => closeModal('wallpaperModal'));
  document.getElementById('applyWallpaperBtn').addEventListener('click', applyWallpaperUrl);

  // Import modal
  document.getElementById('bookmarkModal').addEventListener('click', () => closeModal('bookmarkModal'));
  document.getElementById('bookmarkDialog').addEventListener('click', (e) => e.stopPropagation());
  document.getElementById('importModeSelect').addEventListener('change', toggleTargetSectionVisibility);
  document.getElementById('selectAllBmBtn').addEventListener('click', () => toggleAllBookmarks(true));
  document.getElementById('unselectAllBmBtn').addEventListener('click', () => toggleAllBookmarks(false));
  document.getElementById('cancelImportBmBtn').addEventListener('click', () => closeModal('bookmarkModal'));
  document.getElementById('confirmImportBmBtn').addEventListener('click', confirmBookmarkImport);

  let resizeTimer;
  let lastColCount = getColumnCount();
  window.addEventListener('resize', () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => {
      const nextColCount = getColumnCount();
      if (nextColCount !== lastColCount) {
        lastColCount = nextColCount;
        render();
      }
    }, 150);
  });
}

bindEvents();
initSavedWallpaper();
applyAppearance(appearance);
applySearchConfig(searchConfig);
applyTogglePreferences();
updateClockDisplay();
restartClockTimer();
render();
