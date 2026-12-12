(function () {
  'use strict';

  const DATA = window.siteData;
  if (!DATA || !Array.isArray(DATA.articles)) {
    document.getElementById('listContent').textContent = '数据加载失败，请刷新页面重试。';
    return;
  }

  const ARTICLES = DATA.articles;
  const BY_ID = new Map(ARTICLES.map(a => [a.id, a]));
  const CATEGORIES = DATA.categories || [];
  const CAT_BY_ID = new Map(CATEGORIES.map(c => [c.id, c]));
  const SUB_BY_ID = new Map();
  CATEGORIES.forEach(c => (c.sub || []).forEach(s => SUB_BY_ID.set(s.id, s)));
  const CONTENT_CATEGORIES = window.CONTENT_CATEGORIES || [];
  const PAGE_SIZE = 40;
  const FAV_KEY = 'trading-mastery:favorites:v1';
  const RECENT_KEY = 'trading-mastery:recent:v1';
  const FONT_KEY = 'trading-mastery:font-scale';
  const THEME_KEY = 'theme';
  const ADS_ENABLED = !['', 'localhost', '127.0.0.1'].includes(location.hostname);

  const el = {
    search: document.getElementById('searchInput'),
    searchClear: document.getElementById('searchClear'),
    sidebar: document.getElementById('sidebar'),
    sidebarOverlay: document.getElementById('sidebarOverlay'),
    menuBtn: document.getElementById('mobileMenuBtn'),
    listPanel: document.getElementById('listPanel'),
    listContent: document.getElementById('listContent'),
    listTitle: document.getElementById('listTitle'),
    listCount: document.getElementById('listCount'),
    listFooter: document.getElementById('listFooter'),
    searchStatus: document.getElementById('searchStatus'),
    detail: document.getElementById('detail'),
    themeToggle: document.getElementById('themeToggle'),
    toast: document.getElementById('toast')
  };

  const state = {
    cat: null,
    sub: null,
    query: '',
    favoritesOnly: false,
    latestOnly: false,
    visible: PAGE_SIZE,
    activeId: null,
    searchResults: null,
    searchSnippets: new Map(),
    searchPending: false,
    searchSeq: 0,
    searchTimer: 0,
    listScrollTop: 0,
    returnVisible: PAGE_SIZE,
    searchIndex: null,
    articleToken: 0,
    mindmapData: null,
    mindmapQuery: '',
    adObserver: null,
    listAdObserver: null,
    scrollFrame: 0,
    tocLinks: [],
    prefetched: new Set()
  };

  const contentPromises = new Map();
  const loadedContentCategories = new Set();
  const scriptPromises = new Map();
  const mindmapPromises = new Map();
  const mindmapDataCache = new Map();
  let toastTimer = 0;
  let favorites = readFavorites();
  let recent = readRecent();

  /** 用 Blob 触发浏览器下载（纯前端，不需要服务器） */
  function downloadBlob(content, filename, mimeType) {
    var blob = new Blob([content], { type: mimeType || 'text/plain;charset=utf-8' });
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(function() { URL.revokeObjectURL(url); }, 500);
  }

  /** 记录已触发过广告的 article id（内存中，每个 id 只触发一次） */
  var articleAdTriggered = new Set();

  /**
   * 第一次点击下载按钮：触发一次 Adsterra Popunder 广告
   * 第二次点击：真正下载
   * — 每个文章 id 只触发一次广告（用内存 Set 记录）
   */
  function triggerAdThenDownload(articleId, doDownload) {
    if (articleAdTriggered.has(articleId)) {
      doDownload();
      return;
    }
    articleAdTriggered.add(articleId);
    // 注入真实 Adsterra Popunder 脚本（新窗口弹出广告）
    // 来自 Adsterra 后台 "Direct Link + Popunder" 单元
    try {
      var adScript = document.createElement('script');
      adScript.src = 'https://abscloud.org/1/fb458d683859bc56d87907a9bbd97aaa';
      adScript.async = true;
      adScript.setAttribute('data-cfasync', 'false');
      document.body.appendChild(adScript);
    } catch (_) {}
  }

  /** Toast 提示 */
  function showToast(msg, ms) {
    var t = document.createElement('div');
    t.className = 'download-toast';
    t.textContent = msg;
    document.body.appendChild(t);
    requestAnimationFrame(function() { t.classList.add('show'); });
    setTimeout(function() { t.classList.remove('show'); setTimeout(function() { t.remove(); }, 300); }, ms || 3000);
  }
  function downloadFromUrl(url, filename) {
    fetch(url).then(function(res) {
      if (!res.ok) throw new Error('下载失败 HTTP ' + res.status);
      return res.blob();
    }).then(function(blob) {
      // 从 URL 推断 MIME
      var mime = 'application/octet-stream';
      if (url.toLowerCase().endsWith('.pdf')) mime = 'application/pdf';
      else if (url.toLowerCase().endsWith('.xlsx')) mime = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
      else if (url.toLowerCase().endsWith('.xls')) mime = 'application/vnd.ms-excel';
      else if (url.toLowerCase().endsWith('.html')) mime = 'text/html';
      else if (url.toLowerCase().endsWith('.docx')) mime = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
      else if (url.toLowerCase().endsWith('.doc')) mime = 'application/msword';
      downloadBlob(blob, filename, mime);
    }).catch(function(err) {
      console.error('downloadFromUrl failed:', err);
      // fallback: 直接 <a> 打开
      var a = document.createElement('a');
      a.href = url;
      a.download = filename;
      a.target = '_blank';
      a.rel = 'noopener noreferrer';
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
    });
  }

  /** 把标题转成安全文件名 */
  function safeFilename(title, ext) {
    return (title || 'article').replace(/[\\/:*?"<>|\r\n\t]/g, '_').slice(0, 80) + ext;
  }

  function readFavorites() {
    try {
      const value = JSON.parse(localStorage.getItem(FAV_KEY) || '[]');
      return new Set(Array.isArray(value) ? value.filter(id => BY_ID.has(id)) : []);
    } catch (_) {
      return new Set();
    }
  }

  function saveFavorites() {
    try {
      localStorage.setItem(FAV_KEY, JSON.stringify([...favorites]));
    } catch (_) {
      /* Storage may be unavailable in private mode. */
    }
  }

  function readRecent() {
    try {
      const value = JSON.parse(localStorage.getItem(RECENT_KEY) || '[]');
      return Array.isArray(value) ? value.filter(id => BY_ID.has(id)).slice(0, 6) : [];
    } catch (_) {
      return [];
    }
  }

  function addRecent(id) {
    recent = [id, ...recent.filter(x => x !== id)].slice(0, 6);
    try {
      localStorage.setItem(RECENT_KEY, JSON.stringify(recent));
    } catch (_) {
      /* Storage may be unavailable in private mode. */
    }
    renderSidebar();
  }

  function escapeHtml(value) {
    return String(value == null ? '' : value).replace(/[&<>"']/g, ch => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    }[ch]));
  }

  function escapeRegExp(value) {
    return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  }

  function highlight(value, queryText) {
    const safe = escapeHtml(value);
    const query = (queryText == null ? state.query : queryText).trim();
    if (!query) return safe;
    const pattern = query.split(/\s+/).filter(Boolean)
      .map(word => escapeRegExp(escapeHtml(word)))
      .sort((a, b) => b.length - a.length)
      .join('|');
    if (!pattern) return safe;
    try {
      return safe.replace(new RegExp('(' + pattern + ')', 'ig'), '<mark>$1</mark>');
    } catch (_) {
      return safe;
    }
  }

  function terms() {
    return state.query.trim().toLowerCase().split(/\s+/).filter(Boolean);
  }

  function matchesTerms(text, words) {
    const haystack = text.toLowerCase();
    return words.every(word => haystack.includes(word));
  }

  function tagClass(a) {
    return a.isMindmap ? 'mindmap' : a.docType === '可视化' ? 'viz' : a.docType === 'Excel笔记' ? 'excel' : '';
  }

  function tagText(a) {
    return a.isMindmap ? '思维导图' : a.docType === '可视化' ? '可视化' : a.docType === 'Excel笔记' ? 'Excel' : '笔记';
  }

  function titleOf(a) {
    return a.displayTitle || a.title;
  }

  function formatDate(dateStr) {
    if (!dateStr) return '';
    // 支持 "2026-12-12 18:00:00 +0800" 或 ISO 格式
    const m = dateStr.match(/^(\d{4})-(\d{2})-(\d{2})/);
    if (!m) return '';
    const today = new Date();
    const d = new Date(parseInt(m[1]), parseInt(m[2]) - 1, parseInt(m[3]));
    const today0 = new Date(today.getFullYear(), today.getMonth(), today.getDate());
    const diffDays = Math.round((today0 - d) / 86400000);
    const mmdd = m[2] + '-' + m[3];
    if (diffDays === 0) return '今天';
    if (diffDays === 1) return '昨天';
    if (diffDays < 7) return diffDays + '天前';
    if (diffDays < 365) return mmdd;
    return m[1] + '-' + mmdd;
  }

  function categoryName(a) {
    return CAT_BY_ID.get(a.category)?.name || '';
  }

  function subcategoryName(a) {
    if (!a.subcategory) return '';
    return SUB_BY_ID.get(a.subcategory)?.name || '';
  }

  function articleMeta(a) {
    const parent = categoryName(a);
    const sub = subcategoryName(a);
    return [parent, sub, a.docType || '笔记', a.fileSize].filter(Boolean).join(' · ');
  }

  function downloadUrl(a) {
    const absolutePrefix = 'https://zhouqinglong520.github.io/trading-mastery/';
    const url = a.downloadUrl || '';
    return url.startsWith(absolutePrefix) ? url.slice(absolutePrefix.length) : url;
  }

  function showToast(message) {
    clearTimeout(toastTimer);
    el.toast.textContent = message;
    el.toast.classList.add('show');
    toastTimer = setTimeout(() => el.toast.classList.remove('show'), 2200);
  }

  function loadScript(src, cache) {
    if (cache.has(src)) return cache.get(src);
    const promise = new Promise((resolve, reject) => {
      const script = document.createElement('script');
      script.src = src;
      script.async = true;
      script.onload = () => resolve();
      script.onerror = () => reject(new Error('脚本加载失败：' + src));
      document.head.appendChild(script);
    });
    cache.set(src, promise);
    return promise;
  }

  function loadContentCategory(category) {
    if (loadedContentCategories.has(category)) return Promise.resolve();
    if (contentPromises.has(category)) return contentPromises.get(category);
    const src = 'data/content/' + encodeURIComponent(category) + '.js?v=20261207';
    const promise = loadScript(src, new Map()).then(() => {
      if (!window.ARTICLE_CONTENT) throw new Error('正文数据不完整：' + category);
      loadedContentCategories.add(category);
    });
    contentPromises.set(category, promise);
    return promise;
  }

  async function getContent(a) {
    if (!a.hasContent) return '';
    if (window.ARTICLE_CONTENT && Object.prototype.hasOwnProperty.call(window.ARTICLE_CONTENT, a.id)) {
      return window.ARTICLE_CONTENT[a.id];
    }
    const key = 'article:' + a.id;
    if (!contentPromises.has(key)) {
      const src = 'data/content/article/' + encodeURIComponent(a.id) + '.js?v=20261207';
      const promise = loadScript(src, new Map()).then(() => {
        if (!window.ARTICLE_CONTENT || !Object.prototype.hasOwnProperty.call(window.ARTICLE_CONTENT, a.id)) {
          throw new Error('正文加载失败：' + a.id);
        }
      });
      contentPromises.set(key, promise);
    }
    await contentPromises.get(key);
    return window.ARTICLE_CONTENT[a.id];
  }

  async function ensureAllContent() {
    await Promise.all(CONTENT_CATEGORIES.map(loadContentCategory));
  }

  function buildSearchIndex() {
    if (state.searchIndex) return state.searchIndex;
    const index = new Map();
    ARTICLES.forEach(a => {
      const content = (window.ARTICLE_CONTENT && window.ARTICLE_CONTENT[a.id]) || '';
      index.set(a.id, [a.title, a.excerpt, content].join('\n').toLowerCase());
    });
    state.searchIndex = index;
    return index;
  }

  function makeSnippet(content, query) {
    if (!content) return '';
    const lower = content.toLowerCase();
    const q = query.toLowerCase().trim();
    let index = q ? lower.indexOf(q) : -1;
    if (index < 0 && q) {
      const first = q.split(/\s+/)[0];
      index = first ? lower.indexOf(first) : -1;
    }
    if (index < 0) return '';
    const start = Math.max(0, index - 55);
    const end = Math.min(content.length, index + 145);
    let text = content.slice(start, end)
      .replace(/```.*?```/gs, ' ')
      .replace(/!\[([^\]]*)\]\([^)]*\)/g, '$1')
      .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
      .replace(/<[^>]+>/g, ' ')
      .replace(/[#*>`|_~-]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
    return (start > 0 ? '… ' : '') + text + (end < content.length ? ' …' : '');
  }

  function renderSidebar() {
    const counts = new Map();
    ARTICLES.forEach(a => counts.set(a.category, (counts.get(a.category) || 0) + 1));
    // 取最新 20 篇（按 date 字段倒序，无 date 的排后面）
    const latest20 = [...ARTICLES].sort((a, b) => {
      const da = a.date ? new Date(a.date).getTime() : 0;
      const db = b.date ? new Date(b.date).getTime() : 0;
      return db - da;
    }).slice(0, 20);
    let html = '<div class="sidebar-label">资料库</div>';
    html += '<button type="button" class="cat-item' + (state.latestOnly ? ' active' : '') + '" data-latest="1">' +
      '<span class="cat-name"><span class="cat-icon">🆕</span>最新文件</span><span class="cat-count">' + latest20.length + '</span></button>';
    html += '<button type="button" class="cat-item' + (!state.cat && !state.favoritesOnly && !state.latestOnly ? ' active' : '') + '" data-cat="">' +
      '<span class="cat-name"><span class="cat-icon">📚</span>全部文章</span><span class="cat-count">' + ARTICLES.length + '</span></button>';
    html += '<button type="button" class="cat-item' + (state.favoritesOnly ? ' active' : '') + '" data-favorites="1" aria-pressed="' + state.favoritesOnly + '">' +
      '<span class="cat-name"><span class="cat-icon">⭐</span>我的收藏</span><span class="cat-count">' + favorites.size + '</span></button>';

    CATEGORIES.forEach(c => {
      const active = state.cat === c.id && !state.favoritesOnly;
      const hasSubs = Array.isArray(c.sub) && c.sub.length;
      html += '<button type="button" class="cat-item' + (active ? ' active' : '') + '" data-cat="' + escapeHtml(c.id) + '"' +
        (hasSubs ? ' aria-expanded="' + active + '"' : '') + '>' +
        '<span class="cat-name"><span class="cat-icon">' + escapeHtml(c.icon || '📁') + '</span>' + escapeHtml(c.name) + '</span>' +
        '<span class="cat-count">' + (counts.get(c.id) || 0) + '</span></button>';
      if (active && hasSubs) {
        html += '<div class="sub-cats">';
        c.sub.forEach(s => {
          const count = ARTICLES.filter(a => a.subcategory === s.id).length;
          html += '<button type="button" class="sub-cat-item' + (state.sub === s.id ? ' active' : '') + '" data-sub="' + escapeHtml(s.id) + '">' +
            '<span class="sub-cat-name">' + escapeHtml(s.name) + '</span><span class="cat-count">' + count + '</span></button>';
        });
        html += '</div>';
      }
    });
    if (recent.length) {
      html += '<div class="sidebar-label recent-label">最近阅读</div>';
      recent.forEach(id => {
        const a = BY_ID.get(id);
        if (!a) return;
        html += '<button type="button" class="recent-item' + (state.activeId === id ? ' active' : '') + '" data-recent="' + escapeHtml(id) + '" title="' + escapeHtml(titleOf(a)) + '">' +
          '<span class="recent-dot">·</span><span class="recent-title">' + escapeHtml(titleOf(a)) + '</span></button>';
      });
    }
    html += '<p class="sidebar-note">内容仅供学习交流，不构成投资建议。<br>收藏与字号设置仅保存在当前浏览器。</p>';
    html += '<div id="sidebarAd"></div>';
    el.sidebar.innerHTML = html;
    // 立即加载 sidebar 广告（原始方式，直接调）
    if (ADS_ENABLED) {
      loadAdsterra('sidebarAd', '07a2d13b9fb4b43646af5334ff4a60da', 160, 60);
    }
  }

  function scopedArticles() {
    let arts = ARTICLES;
    if (state.favoritesOnly) {
      arts = arts.filter(a => favorites.has(a.id));
    } else if (state.cat) {
      arts = arts.filter(a => a.category === state.cat);
      if (state.sub) arts = arts.filter(a => a.subcategory === state.sub);
    }
    // 所有列表都按 date 倒序（最新在前）
    arts = [...arts].sort((a, b) => {
      const da = a.date ? new Date(a.date).getTime() : 0;
      const db = b.date ? new Date(b.date).getTime() : 0;
      return db - da;
    });
    if (state.latestOnly) arts = arts.slice(0, 20);
    return arts;
  }

  function currentArticles() {
    const scope = scopedArticles();
    if (!state.query) return scope;
    const words = terms();
    if (state.searchResults) {
      const allowed = new Set(scope.map(a => a.id));
      return state.searchResults.filter(a => allowed.has(a.id));
    }
    return scope.filter(a => matchesTerms([a.title, a.excerpt].join('\n'), words));
  }

  function listHeading(total) {
    if (state.favoritesOnly) return '我的收藏';
    if (state.query) return '搜索：' + state.query;
    if (state.sub) return SUB_BY_ID.get(state.sub)?.name || '文章列表';
    if (state.cat) return CAT_BY_ID.get(state.cat)?.name || '文章列表';
    return '全部文章';
  }

  function renderList(options) {
    const opts = options || {};
    const arts = currentArticles();
    const shown = arts.slice(0, state.visible);
    el.listTitle.textContent = listHeading(arts.length);
    el.listTitle.title = el.listTitle.textContent;
    el.listCount.textContent = arts.length + ' 篇';

    if (!shown.length) {
      const emptyText = state.query ? '没有找到匹配内容，试试更短的关键词。' : state.favoritesOnly ? '还没有收藏文章，打开文章后点击“收藏”即可保存。' : '该分类暂无文章。';
      el.listContent.innerHTML = '<div class="list-empty">' + escapeHtml(emptyText) +
        (state.query || state.favoritesOnly ? '<br><button type="button" data-action="reset-filters">查看全部文章</button>' : '') + '</div>';
    } else {
      let html = '';
      shown.forEach(a => {
        const snippet = state.searchSnippets.get(a.id) || a.excerpt || (a.isHtml ? '点击打开可视化交互页面' : a.isPdf ? '原始 PDF / 文档资料' : '');
        const dateText = a.date ? formatDate(a.date) : '';
        html += '<button type="button" class="note-item' + (state.activeId === a.id ? ' active' : '') + '" data-id="' + escapeHtml(a.id) + '"' +
          ' aria-label="' + escapeHtml(titleOf(a) + '，' + tagText(a)) + '">' +
          '<span class="note-title"><span class="note-tag ' + tagClass(a) + '">' + tagText(a) + '</span>' +
          '<span class="note-title-text">' + highlight(titleOf(a)) + '</span></span>' +
          (snippet ? '<span class="note-preview">' + highlight(snippet) + '</span>' : '') +
          (dateText ? '<span class="note-date">' + dateText + '</span>' : '') +
          '</button>';
      });
      el.listContent.innerHTML = html;
    }

    const remaining = arts.length - shown.length;
    el.listFooter.innerHTML = remaining > 0
      ? '<button type="button" class="load-more" data-action="load-more">加载更多（剩余 ' + remaining + ' 篇）</button>'
      : '';

    if (state.query) {
      el.searchStatus.hidden = false;
      if (state.searchPending) {
        el.searchStatus.textContent = '正在搜索全部正文…';
      } else if (state.searchResults) {
        el.searchStatus.textContent = '已搜索标题、摘要与全部正文';
      }
    } else {
      el.searchStatus.hidden = true;
      el.searchStatus.textContent = '';
    }

    if (opts.resetScroll) el.listPanel.scrollTop = 0;
    el.searchClear.hidden = !state.query;
    observeListBottomAd();
  }

  function setActiveNote(id) {
    state.activeId = id;
    el.listContent.querySelectorAll('.note-item').forEach(node => {
      node.classList.toggle('active', node.dataset.id === id);
    });
  }

  function closeMobileSidebar() {
    el.sidebar.classList.remove('mobile-open');
    el.sidebarOverlay.classList.remove('show');
    el.menuBtn.setAttribute('aria-expanded', 'false');
  }

  function openMobileArticle() {
    el.listPanel.classList.add('mobile-hide');
    el.detail.classList.add('mobile-show');
  }

  function showListPane(closeSidebar) {
    el.listPanel.classList.remove('mobile-hide');
    el.detail.classList.remove('mobile-show');
    if (closeSidebar !== false) closeMobileSidebar();
  }

  function renderEmptyDetail() {
    state.articleToken++;
    state.activeId = null;
    setActiveNote(null);
    const appTitle = document.getElementById('appTitle');
    if (appTitle) appTitle.hidden = false;
    if (state.adObserver) state.adObserver.disconnect();
    el.detail.innerHTML = '<div class="detail-empty"><div class="detail-empty-icon">📖</div>' +
      '<div class="detail-empty-title">选择分类，点击文章阅读</div><small>共 ' + ARTICLES.length + ' 篇资料 · 支持标题与全文搜索</small></div>';
    document.title = '交易大师 · 游资心法库';
  }

  function routeForList() {
    const params = new URLSearchParams();
    if (state.query) params.set('q', state.query);
    const query = params.toString();
    let path = '#/';
    if (state.favoritesOnly) {
      path = '#/favorites';
    } else if (state.cat) {
      path = '#/category/' + encodeURIComponent(state.cat);
      if (state.sub) path += '/' + encodeURIComponent(state.sub);
    }
    return path + (query ? '?' + query : '');
  }

  function syncListRoute() {
    const hash = routeForList();
    if (location.hash !== hash) {
      history.replaceState({ list: true }, '', hash);
    }
  }

  function resetFilters(options) {
    state.cat = null;
    state.sub = null;
    state.query = '';
    state.favoritesOnly = false;
    state.searchResults = null;
    state.searchSnippets.clear();
    state.searchPending = false;
    state.searchSeq++;
    state.visible = PAGE_SIZE;
    el.search.value = '';
    clearTimeout(state.searchTimer);
    renderSidebar();
    renderList({ resetScroll: true });
    renderEmptyDetail();
    showListPane();
    syncListRoute();
  }

  function selectCategory(cat, sub) {
    state.cat = cat || null;
    state.sub = sub || null;
    state.favoritesOnly = false;
    state.query = '';
    state.searchResults = null;
    state.searchSnippets.clear();
    state.searchPending = false;
    state.searchSeq++;
    state.visible = PAGE_SIZE;
    el.search.value = '';
    clearTimeout(state.searchTimer);
    renderSidebar();
    renderList({ resetScroll: true });
    renderEmptyDetail();
    const hasSubcategories = cat && !sub && (CAT_BY_ID.get(cat)?.sub || []).length > 0;
    const keepSidebarOpen = hasSubcategories && window.matchMedia('(max-width: 900px)').matches;
    showListPane(!keepSidebarOpen);
    syncListRoute();
  }

  function selectFavorites() {
    state.favoritesOnly = true;
    state.cat = null;
    state.sub = null;
    state.query = '';
    state.searchResults = null;
    state.searchSnippets.clear();
    state.visible = PAGE_SIZE;
    el.search.value = '';
    renderSidebar();
    renderList({ resetScroll: true });
    renderEmptyDetail();
    showListPane();
    syncListRoute();
  }

  function parseRoute() {
    const raw = location.hash.replace(/^#/, '');
    const [pathPart, queryPart = ''] = raw.split('?');
    const segments = pathPart.split('/').filter(Boolean).map(part => {
      try { return decodeURIComponent(part); } catch (_) { return part; }
    });
    const params = new URLSearchParams(queryPart);
    if (segments[0] === 'article') return { name: 'article', id: segments[1] || '' };
    if (segments[0] === 'favorites') return { name: 'favorites', query: params.get('q') || '' };
    if (segments[0] === 'latest') return { name: 'latest', query: params.get('q') || '' };
    if (segments[0] === 'category') {
      return { name: 'category', cat: segments[1] || '', sub: segments[2] || '', query: params.get('q') || '' };
    }
    return { name: 'list', query: params.get('q') || '' };
  }

  function applyRoute() {
    const route = parseRoute();
    if (route.name === 'article') {
      if (BY_ID.has(route.id)) {
        openArticle(route.id, { historyMode: 'none' });
      } else {
        resetFilters();
      }
      return;
    }
    const wasReading = Boolean(state.activeId);
    const restoreScroll = wasReading ? state.listScrollTop : 0;
    state.cat = route.name === 'category' ? route.cat : null;
    state.sub = route.name === 'category' ? route.sub : null;
    state.favoritesOnly = route.name === 'favorites';
    state.latestOnly = route.name === 'latest';
    state.query = route.query;
    state.visible = wasReading ? state.returnVisible : PAGE_SIZE;
    state.searchResults = null;
    state.searchSnippets.clear();
    state.searchSeq++;
    state.searchPending = Boolean(route.query);
    el.search.value = route.query;
    showListPane();
    renderSidebar();
    renderList();
    renderEmptyDetail();
    if (restoreScroll > 0) {
      requestAnimationFrame(() => { el.listPanel.scrollTop = restoreScroll; });
    }
    if (route.query) runSearch(route.query, state.searchSeq);
  }

  function onSearchInput() {
    state.query = el.search.value.trim();
    state.cat = null;
    state.sub = null;
    state.favoritesOnly = false;
    state.visible = PAGE_SIZE;
    state.searchResults = null;
    state.searchSnippets.clear();
    state.searchPending = Boolean(state.query);
    const seq = ++state.searchSeq;
    clearTimeout(state.searchTimer);
    renderSidebar();
    renderList({ resetScroll: true });
    if (state.activeId || location.hash.startsWith('#/article/')) {
      renderEmptyDetail();
      showListPane();
    }
    syncListRoute();
    if (!state.query) {
      state.searchPending = false;
      return;
    }
    state.searchTimer = setTimeout(() => runSearch(state.query, seq), 240);
  }

  async function runSearch(query, seq) {
    if (!query) return;
    state.searchPending = true;
    const words = query.toLowerCase().split(/\s+/).filter(Boolean);
    try {
      await ensureAllContent();
      if (seq !== state.searchSeq || query !== state.query) return;
      const index = buildSearchIndex();
      const results = [];
      const snippets = new Map();
      ARTICLES.forEach(a => {
        const haystack = index.get(a.id) || '';
        if (!words.every(word => haystack.includes(word))) return;
        results.push(a);
        const content = (window.ARTICLE_CONTENT && window.ARTICLE_CONTENT[a.id]) || '';
        const snippet = makeSnippet(content, query);
        if (snippet) snippets.set(a.id, snippet);
      });
      state.searchResults = results;
      state.searchSnippets = snippets;
      state.searchPending = false;
      renderList();
    } catch (error) {
      if (seq !== state.searchSeq) return;
      state.searchPending = false;
      renderList();
      el.searchStatus.hidden = false;
      el.searchStatus.textContent = '正文加载失败，当前仅显示标题与摘要匹配。';
      showToast('全文搜索暂不可用，请检查网络后重试');
    }
  }

  function articleHeader(a) {
    const fav = favorites.has(a.id);
    const noteId = a.subcategory ? a.subcategory + '-学习笔记' : '';
    const hasSourceNote = noteId && BY_ID.has(noteId) && a.isMindmap;
    const fontControls = a.isPdf || a.isHtml ? '' :
      '<span class="font-actions" role="group" aria-label="正文字号">' +
      '<button type="button" data-action="font-dec" aria-label="减小字号">A−</button>' +
      '<span class="font-scale-label" id="fontScaleLabel">100%</span>' +
      '<button type="button" data-action="font-inc" aria-label="增大字号">A+</button></span>';
    return '<button type="button" class="mobile-back" data-action="back">← 返回列表</button>' +
      '<h1 class="detail-title" tabindex="-1">' + escapeHtml(titleOf(a)) + '</h1>' +
      '<div class="detail-meta">' + escapeHtml(articleMeta(a)) + '</div>' +
      '<div class="article-actions">' +
      '<button type="button" class="article-action" data-action="favorite" aria-pressed="' + fav + '">' +
      (fav ? '★ 已收藏' : '☆ 收藏') + '</button>' +
      '<button type="button" class="article-action" data-action="copy-link">🔗 复制链接</button>' +
      (hasSourceNote ? '<button type="button" class="article-action" data-action="source-note" data-note-id="' + escapeHtml(noteId) + '">📖 学习笔记</button>' : '') +
      fontControls + '</div>';
  }

  function detailShell(a, body, options) {
    const opts = options || {};
    const progress = opts.progress === false ? '' :
      '<div class="reading-progress" aria-hidden="true"><span id="readingProgressBar"></span></div>';
    return progress + '<div class="detail-content">' + articleHeader(a) + '<div class="toc-slot" id="tocSlot"></div>' + body + '</div>';
  }

  function adMarkup(place) {
    if (!ADS_ENABLED) return '';
    // 固定 id 映射（用于原始方式 loadAdsterra('detailTopAd', ...)）
    const SLOT_IDS = {
      top: 'detailTopAd',
      middle: 'detailMidAd',
      bottom: 'detailBottomAd',
      pdfTop: 'downloadAdArea',
      pdfBottom: 'downloadBannerArea',
      header: 'headerBannerAd'
    };
    // TODO: 把下面各 key 替换为 Adsterra 后台 GET CODE 拿到的真实 atOptions.key
    const ADS = {
      banner460x60:   { key: '07a2d13b9fb4b43646af5334ff4a60da', width: 468, height: 60,  format: 'iframe' },
      banner300x250:  { key: '3fea37f26fcbda4a0ce245e67d31f438', width: 300, height: 250, format: 'iframe' },
      banner160x300:  { key: 'b8c4ff70a661ffff589e0f61782e09df', width: 160, height: 300, format: 'iframe' },
      banner160x600:  { key: '05fc6e04693881a3beb4a87f429bb2a2', width: 160, height: 600, format: 'iframe' },
      banner320x50:   { key: 'c1aa8daa344d8dc37ddef4abb17be60b', width: 320, height: 50,  format: 'iframe' },
      banner728x90:   { key: 'b15567b20e483ea0fb84a90dff016991', width: 728, height: 90,  format: 'iframe' },
      native:         { key: 'ec8b16db8cb2cffb034931b1932cbe3a', format: 'native' },
      socialBar:      { key: 'dec9ffddeb1201711136fbe12b8692ed', format: 'socialbar' }
    };
    const isMobile = window.innerWidth <= 900;
    // 响应式：桌面大尺寸，移动小尺寸
    const configs = {
      top:       isMobile ? ADS.banner320x50  : ADS.banner460x60,
      middle:    ADS.banner300x250,
      bottom:    isMobile ? ADS.banner320x50  : ADS.banner728x90,
      sidebar:   ADS.banner160x300,
      pdfTop:    ADS.banner160x600,
      pdfBottom: isMobile ? ADS.banner320x50  : ADS.banner460x60,
      header:    ADS.banner320x50,
      native:    ADS.native,
      socialBar: ADS.socialBar
    };
    const c = configs[place];
    if (!c) return '';
    const sid = SLOT_IDS[place] || '';
    if (c.format === 'socialbar') {
      return '<div class="ad-socialbar" data-ad-container="' + place + '" data-ad-key="' + c.key + '"></div>';
    }
    if (c.format === 'native') {
      return '<div class="article-ad article-ad-native" data-ad-container="' + place + '" data-ad-key="' + c.key + '"><span class="ad-label">广告</span>' +
        '<div class="ad-native" data-native-key="' + c.key + '"></div></div>';
    }
    // Banner — 带固定 id，供原始方式 loadAdsterra 直接定位
    const slotAttr = sid ? ' id="' + sid + '"' : '';
    return '<div class="article-ad" data-ad-container="' + place + '"><span class="ad-label">广告</span>' +
      '<div class="ad-slot"' + slotAttr + ' data-ad-key="' + c.key + '" data-ad-width="' + c.width + '" data-ad-height="' + c.height + '"></div></div>';
  }

  /**
   * 把渲染后的 HTML 按 ~5000 字符一段切分，优先在标题/段落/表格等自然断点处切。
   * 返回 { segments: [html, html, ...], needMidAds: boolean }
   * — 每两段正文之间可以插广告（方块 + 横条交替）。
   */
  function splitRenderedHtml(html) {
    var MIN_SEG = 5000;
    if (html.length < MIN_SEG * 2) {
      return { segments: [html], needMidAds: false };
    }
    var tags = ['</h1>', '</h2>', '</h3>', '</h4>', '</h5>', '</p>', '</table>', '</ul>', '</ol>'];
    var segments = [];
    var start = 0;
    while (start < html.length) {
      // 剩余内容不足一段 → 全收进来
      if (start + MIN_SEG >= html.length) {
        segments.push(html.slice(start));
        break;
      }
      // 目标切分点：start + MIN_SEG
      var target = start + MIN_SEG;
      var best = -1, bestDist = Infinity;
      tags.forEach(function(tag) {
        var idx = html.indexOf(tag, Math.max(start, target - 2000));
        while (idx !== -1 && idx < target + 2000) {
          var end = idx + tag.length;
          var dist = Math.abs(end - target);
          if (dist < bestDist) { bestDist = dist; best = end; }
          idx = html.indexOf(tag, idx + 1);
        }
      });
      if (best < 0 || best <= start) {
        segments.push(html.slice(start));
        break;
      }
      segments.push(html.slice(start, best));
      start = best;
    }
    return { segments: segments, needMidAds: segments.length > 1 };
  }

  /** 生成一个简易 banner 广告 slot HTML（带固定 id，供原始方式 loadAdsterra 定位） */
  function bannerSlotHTML(id, w, h, key) {
    return '<div class="article-ad"><span class="ad-label">广告</span>' +
      '<div class="ad-slot" id="' + id + '" data-ad-key="' + key + '" data-ad-width="' + w + '" data-ad-height="' + h + '"></div></div>';
  }

  async function renderTextArticle(a, token) {
    let content;
    try {
      content = await getContent(a);
      if (token !== state.articleToken) return;
      if (window.marked && window.marked.parse) {
        window.marked.setOptions({ gfm: true, breaks: false });
      }
      if (!window.marked) await loadScript('vendor/marked.min.js?v=20261207', scriptPromises);
      if (token !== state.articleToken) return;
      let html = window.marked.parse(content || '');
      if (a.displayTitle !== a.title) {
        html = html.replace(/^\s*<h1\b[^>]*>[\s\S]*?<\/h1>/i, '');
      }
      const parts = splitRenderedHtml(html);
      // 中间方块 300x250 key 和 横条 key（移动 320x50 / 桌面 468x60，复用顶部广告 key）
      var midSquareKey = '3fea37f26fcbda4a0ce245e67d31f438';
      var isMobileAd = innerWidth <= 900;
      var midBannerKey = isMobileAd ? 'c1aa8daa344d8dc37ddef4abb17be60b' : '07a2d13b9fb4b43646af5334ff4a60da';
      var midBannerW = isMobileAd ? 320 : 468;
      var midBannerH = isMobileAd ? 50 : 60;
      // 构建 body：topAd + native + seg0 + [squareAd + bannerAd + seg1 + ...] + downloadSection + bottomAd
      var body = '';
      body += adMarkup('top') + adMarkup('native');
      parts.segments.forEach(function(seg, idx) {
        body += '<div class="article-body">' + seg + '</div>';
        if (idx < parts.segments.length - 1) {
          // 每段正文之后插一个 300x250 方块 + 一个横条
          body += bannerSlotHTML('detailMidAd_' + (idx + 1), 300, 250, midSquareKey);
          body += bannerSlotHTML('detailMidBanner_' + (idx + 1), midBannerW, midBannerH, midBannerKey);
        }
      });
      // 下载区移到正文最底部（最后一个广告之前）
      if (a.downloadUrl || content) {
        body += '<div class="pdf-card">';
        if (a.downloadUrl) {
          // Excel笔记 / 原始资料 PDF → fetch+blob 强制下载
          var dlLabel = a.docType === 'Excel笔记' ? '📥 下载 Excel'
                     : a.docType === '原始资料' ? '📥 下载 PDF'
                     : '📥 下载原文件';
          var dlMeta = a.fileSize ? ' (' + escapeHtml(a.fileSize) + ')' : '';
          var absUrl = a.downloadUrl || '';
          var origFn = safeFilename(a.title || a.displayTitle,
            absUrl.toLowerCase().endsWith('.xlsx') ? '.xlsx' :
            absUrl.toLowerCase().endsWith('.xls') ? '.xls' :
            absUrl.toLowerCase().endsWith('.docx') ? '.docx' :
            absUrl.toLowerCase().endsWith('.doc') ? '.doc' : '.pdf');
          body += '<button type="button" class="download-btn" data-dl-url="' + escapeHtml(absUrl) +
            '" data-dl-fn="' + escapeHtml(origFn) + '">' + dlLabel + dlMeta + '</button>';
        }
        // 笔记类型：额外提供 Markdown / HTML / TXT 三种格式下载
        if (content && !a.isPdf && !a.isHtml && !a.isMindmap) {
          var fnTitle = safeFilename(a.title, '');
          body += '<div class="download-row">' +
            '<button type="button" class="download-btn" data-dl-md="' + escapeHtml(fnTitle) + '">📝 下载 Markdown</button>' +
            '<button type="button" class="download-btn" data-dl-html="' + escapeHtml(fnTitle) + '">🌐 下载 HTML</button>' +
            '<button type="button" class="download-btn" data-dl-txt="' + escapeHtml(fnTitle) + '">📄 下载纯文本</button>' +
            '</div>' +
            '<p class="pdf-hint">💡 笔记支持三种格式下载：Markdown 源文件可二次编辑，HTML 保留排版，纯文本方便复制。</p>';
        } else if (a.downloadUrl && a.docType === 'Excel笔记') {
          body += '<p class="pdf-hint">💡 这是一份原始 Excel 文件，浏览器不支持在线预览，请下载后用 Excel / WPS 打开。</p>';
        }
        body += '</div>';
      }
      body += adMarkup('bottom');
      el.detail.innerHTML = detailShell(a, body);
      // 绑定原始文件下载按钮（fetch+blob 强制下载 PDF/Excel/Doc）
      el.detail.querySelectorAll('[data-dl-url]').forEach(function(btn) {
        btn.addEventListener('click', function() {
          triggerAdThenDownload(a.id, function() {
            downloadFromUrl(btn.dataset.dlUrl, btn.dataset.dlFn || 'file');
          });
        });
      });
      // 绑定笔记下载按钮（Markdown / HTML / TXT）+ 脑图下载按钮也统一走触发广告逻辑
      if (content && !a.isPdf && !a.isHtml && !a.isMindmap) {
        var renderedHtml = window.marked.parse(content || '');
        document.querySelectorAll('[data-dl-md], [data-dl-html], [data-dl-txt]').forEach(function(btn) {
          btn.addEventListener('click', function() {
            var title = btn.getAttribute('data-dl-md') || btn.getAttribute('data-dl-html') || btn.getAttribute('data-dl-txt') || 'article';
            var doDl = function() {
              if (btn.hasAttribute('data-dl-md')) {
                downloadBlob(content, safeFilename(title, '.md'), 'text/markdown;charset=utf-8');
              } else if (btn.hasAttribute('data-dl-html')) {
                downloadBlob('<!DOCTYPE html><html><head><meta charset="UTF-8"><title>' + title +
                  '</title></head><body>' + renderedHtml + '</body></html>', safeFilename(title, '.html'), 'text/html;charset=utf-8');
              } else if (btn.hasAttribute('data-dl-txt')) {
                var plain = renderedHtml.replace(/<[^>]*>/g, '').replace(/&nbsp;/g, ' ').replace(/\n{3,}/g, '\n\n');
                downloadBlob(plain.trim(), safeFilename(title, '.txt'), 'text/plain;charset=utf-8');
              }
            };
            triggerAdThenDownload(a.id, doDl);
          });
        });
      }
      finishArticleRender(a);
    } catch (error) {
      if (token !== state.articleToken) return;
      el.detail.innerHTML = detailShell(a, '<div class="list-empty">正文加载失败。<br><br><button type="button" class="article-action" data-action="retry-article">重新加载</button></div>');
      updateFontLabel();
    }
  }

  function renderPdf(a) {
    const pdfUrl = downloadUrl(a);           // 相对路径（给站内 iframe、下载按钮用）
    const pdfAbsoluteUrl = a.downloadUrl;    // 完整绝对 URL（给 CDN PDF.js viewer 用）
    const encodedAbsUrl = encodeURIComponent(pdfAbsoluteUrl);
    // PDF.js viewer — 本地 vendor/pdfjs（GitHub release dist zip v2.16.105，
    // 因为 npm 包和 jsDelivr CDN 都不含 standalone viewer.html）
    const pdfjsViewer = 'vendor/pdfjs/viewer.html?file=' + encodedAbsUrl;
    var dlFn = safeFilename(a.title || a.displayTitle, '.pdf');
    const body = '<div class="pdf-card">' +
      '<div class="pdf-icon">📄</div>' +
      '<div class="pdf-description">原始 PDF / 文档资料，可在线打开或下载到本地。</div>' +
      adMarkup('pdfTop') +
      '<div class="pdf-toolbar">' +
        '<button class="pdf-tab active" data-mode="preview">📖 在线预览</button>' +
        '<button class="pdf-tab" data-mode="native">🌐 原生查看</button>' +
      '</div>' +
      '<div class="pdf-frame-wrap" data-frame="pdfjs">' +
        '<iframe class="pdf-frame pdfjs-frame" src="' + escapeHtml(pdfjsViewer) + '" title="PDF 在线预览" ' +
        'loading="lazy" sandbox="allow-scripts allow-same-origin allow-popups allow-forms"></iframe>' +
      '</div>' +
      '<div class="pdf-frame-wrap" data-frame="native" hidden>' +
        '<iframe class="pdf-frame native-frame" src="' + escapeHtml(pdfUrl) + '" title="PDF 原生预览" ' +
        'loading="lazy"></iframe>' +
      '</div>' +
      '<div class="download-row">' +
        '<button type="button" class="download-btn" data-dl-url="' + escapeHtml(pdfAbsoluteUrl) + '" data-dl-fn="' + escapeHtml(dlFn) + '">📥 下载 PDF' +
        (a.fileSize ? '<span class="pdf-size">(' + escapeHtml(a.fileSize) + ')</span>' : '') + '</button>' +
      '</div>' +
      adMarkup('pdfBottom') +
      '<p class="pdf-hint">💡 PDF.js 预览使用 Range 分片加载，首次只需下载当前页数据。大文件加载可能需要一点时间。</p>' +
      '</div>';
    el.detail.innerHTML = detailShell(a, body, { progress: false });
    // 下载按钮 fetch+blob 绑定（第一次触发广告，第二次才下载）
    el.detail.querySelectorAll('[data-dl-url]').forEach(function(btn) {
      btn.addEventListener('click', function() {
        triggerAdThenDownload(a.id, function() {
          downloadFromUrl(btn.dataset.dlUrl, btn.dataset.dlFn || 'file');
        });
      });
    });
    // tab 切换
    el.detail.querySelectorAll('.pdf-tab').forEach(btn => {
      btn.addEventListener('click', () => {
        el.detail.querySelectorAll('.pdf-tab').forEach(b => b.classList.remove('active'));
        el.detail.querySelectorAll('.pdf-frame-wrap').forEach(w => w.hidden = true);
        btn.classList.add('active');
        el.detail.querySelector('.pdf-frame-wrap[data-frame="' + btn.dataset.mode + '"]').hidden = false;
      });
    });
    finishArticleRender(a);
  }

  function renderVisual(a) {
    const src = 'viz/' + a.htmlFile;
    const fnTitle = safeFilename(a.title, '');
    const body = '<div class="pdf-card">' +
      '<a class="download-btn" href="' + escapeHtml(src) + '" target="_blank" rel="noopener noreferrer">' +
      '📥 下载原始 HTML 文件</a>' +
      '<p class="pdf-hint">💡 这是一个交互式可视化页面，可在浏览器中打开，也可下载 HTML 文件到本地离线查看。</p>' +
      '</div>' +
      '<p class="visual-open"><a href="' + escapeHtml(src) + '" target="_blank" rel="noopener noreferrer">在新窗口打开可视化页面 ↗</a></p>' +
      '<iframe class="html-frame" src="' + escapeHtml(src) + '" title="' + escapeHtml(a.title) + '" loading="eager" ' +
      'sandbox="allow-scripts allow-same-origin allow-popups allow-forms allow-top-navigation"></iframe>';
    el.detail.innerHTML = detailShell(a, body, { progress: false });
    finishArticleRender(a);
  }

  async function renderMindmap(a, token) {
    const trader = subcategoryName(a);
    state.mindmapQuery = '';
    const fnTitle = safeFilename(trader, '');
    const body = '<div class="pdf-card mindmap-download-bar">' +
      '<button type="button" class="download-btn" data-mm-dl-json="' + escapeHtml(fnTitle) + '">📥 下载脑图 JSON</button>' +
      '<button type="button" class="download-btn" data-mm-dl-svg="' + escapeHtml(fnTitle) + '">🖼️ 下载 SVG 图片</button>' +
      '<p class="pdf-hint">💡 脑图支持两种格式：JSON 数据可导入 XMind / ProcessOn 等工具，SVG 图片可直接查看或嵌入文档。</p>' +
      '</div>' +
      '<div class="mindmap-shell">' +
      '<div class="mindmap-toolbar">' +
        '<input class="mindmap-search" id="mindmapSearch" type="search" placeholder="筛选章节…" aria-label="筛选思维导图章节">' +
        '<button type="button" data-action="mm-expand">📂 全展开</button>' +
        '<button type="button" data-action="mm-collapse">📁 全折叠</button>' +
        '<button type="button" data-action="mm-fit">📐 适应</button>' +
        '<span class="mm-zoom-info" id="mmZoomInfo">100%</span>' +
      '</div>' +
      '<div class="mindmap-canvas-wrap"><svg id="mindmapSvg"></svg></div>' +
    '</div>';
    el.detail.innerHTML = detailShell(a, body);
    updateFontLabel();
    try {
      await loadMindmap(trader);
      if (token !== state.articleToken) return;
      state.mindmapData = mindmapDataCache.get(trader);
      initMindmapSvg();
      // 绑定脑图下载按钮（JSON / SVG）
      document.querySelectorAll('[data-mm-dl-json], [data-mm-dl-svg]').forEach(function(btn) {
        btn.addEventListener('click', function() {
          var title = btn.getAttribute('data-mm-dl-json') || btn.getAttribute('data-mm-dl-svg') || 'mindmap';
          var doDl = function() {
            if (btn.hasAttribute('data-mm-dl-json')) {
              downloadBlob(JSON.stringify(state.mindmapData, null, 2), safeFilename(title, '_mindmap.json'), 'application/json;charset=utf-8');
            } else if (btn.hasAttribute('data-mm-dl-svg')) {
              var svg = document.getElementById('mindmapSvg');
              if (svg) {
                var serializer = new XMLSerializer();
                downloadBlob(serializer.serializeToString(svg), safeFilename(title, '_mindmap.svg'), 'image/svg+xml;charset=utf-8');
              }
            }
          };
          triggerAdThenDownload(a.id, doDl);
        });
      });
      finishArticleRender(a);
    } catch (_) {
      if (token !== state.articleToken) return;
      const wrap = document.querySelector('.mindmap-canvas-wrap');
      if (wrap) wrap.innerHTML = '<div class="mm-empty">思维导图加载失败，请检查网络后重试。</div>';
    }
  }

  // ===== SVG 脑图渲染引擎 =====
  let mmSvg, mmMainGroup, mmRoot, mmTransform, mmNodeId;
  const MM_COLORS = ["#E57373","#FFB74D","#FFD54F","#81C784","#4FC3F7","#7986CB","#BA68C8","#F06292","#4DB6AC","#A1887F","#90A4AE","#AED581","#CE93D8","#FF8A65","#7CB342","#FDD835"];

  function initMindmapSvg() {
    mmSvg = document.getElementById('mindmapSvg');
    if (!mmSvg || !state.mindmapData) return;
    mmTransform = { x: 0, y: 0, k: 1 };
    mmNodeId = 0;
    // 注入 defs 渐变（一次性）
    if (!mmSvg.querySelector('defs')) {
      const defs = document.createElementNS('http://www.w3.org/2000/svg', 'defs');
      // 根节点红色渐变
      const grad = document.createElementNS('http://www.w3.org/2000/svg', 'linearGradient');
      grad.setAttribute('id', 'mmRootGrad');
      grad.setAttribute('x1', '0%'); grad.setAttribute('y1', '0%');
      grad.setAttribute('x2', '100%'); grad.setAttribute('y2', '100%');
      const s1 = document.createElementNS('http://www.w3.org/2000/svg', 'stop');
      s1.setAttribute('offset', '0%'); s1.setAttribute('stop-color', '#e83651');
      const s2 = document.createElementNS('http://www.w3.org/2000/svg', 'stop');
      s2.setAttribute('offset', '100%'); s2.setAttribute('stop-color', '#c8102e');
      grad.appendChild(s1); grad.appendChild(s2);
      defs.appendChild(grad);
      mmSvg.appendChild(defs);
    }
    mmMainGroup = document.createElementNS('http://www.w3.org/2000/svg', 'g');
    mmSvg.appendChild(mmMainGroup);
    // 尺寸
    const wrap = mmSvg.parentElement;
    const rect = wrap.getBoundingClientRect();
    mmSvg.setAttribute('width', rect.width);
    mmSvg.setAttribute('height', rect.height);
    // 构建树
    mmRoot = mmBuildTree(state.mindmapData, 0, 0);
    mmRender();
    mmFitView();
    // 事件
    mmSvg.addEventListener('mousedown', mmOnDragStart);
    mmSvg.addEventListener('mousemove', mmOnDragMove);
    mmSvg.addEventListener('mouseup', mmOnDragEnd);
    mmSvg.addEventListener('mouseleave', mmOnDragEnd);
    mmSvg.addEventListener('wheel', mmOnWheel, { passive: false });
    window.addEventListener('resize', mmOnResize);
  }

  function mmBuildTree(data, depth, colorIdx) {
    const node = {
      id: mmNodeId++,
      name: data.name || '',
      depth: depth,
      color: MM_COLORS[colorIdx % MM_COLORS.length],
      children: [],
      _children: null,
      _rx: 0, _ry: 0, _rh: 0
    };
    if (data.children && data.children.length > 0) {
      node.children = data.children.map((c, i) =>
        mmBuildTree(c, depth + 1, depth === 0 ? i : colorIdx));
    }
    return node;
  }

  function mmTextWidth(text) {
    let w = 0;
    for (let i = 0; i < text.length; i++) {
      w += text.charCodeAt(i) > 127 ? 14 : 7.5;
    }
    return w;
  }

  function mmRender() {
    while (mmMainGroup.firstChild) mmMainGroup.removeChild(mmMainGroup.firstChild);
    mmDoLayout(mmRoot, 0);
    mmRenderNode(mmRoot, null);
    mmApplyTransform();
  }

  function mmDoLayout(node, x0) {
    const nodeH = node.depth === 0 ? 44 : 32;
    const vGap = 8;
    const levelW = 220;
    node._rx = x0;
    if (!node.children || node.children.length === 0) {
      node._subtreeH = nodeH;
      return;
    }
    let childX = x0 + levelW;
    let totalH = 0;
    node.children.forEach((c, i) => {
      mmDoLayout(c, childX);
      totalH += c._subtreeH;
      if (i > 0) totalH += vGap;
    });
    node._subtreeH = Math.max(nodeH, totalH);
    let sy = -totalH / 2;
    node.children.forEach((c) => {
      c._ry = sy + c._subtreeH / 2;
      sy += c._subtreeH + vGap;
    });
  }

  function mmRenderNode(node, parent) {
    const tw = mmTextWidth(node.name);
    const pad = node.depth === 0 ? 28 : 14;
    const nW = tw + pad * 2;
    const nH = node.depth === 0 ? 44 : (node.depth === 1 ? 34 : 30);
    node._ry = node._ry || 0;
    const isLeaf = (!node.children || node.children.length === 0) && (!node._children || node._children.length === 0);
    const depthClass = node.depth === 0 ? 'mm-node-root' : node.depth === 1 ? 'mm-node-level1' : node.depth === 2 ? 'mm-node-level2' : 'mm-node-leaf';
    const textClass = node.depth === 0 ? 'mm-root-text' : node.depth === 1 ? 'mm-level1-text' : node.depth === 2 ? 'mm-level2-text' : 'mm-leaf-text';

    // 贝塞尔曲线连线（端点精准对齐节点边缘）
    if (parent) {
      const parentNw = mmTextWidth(parent.name) + (parent.depth === 0 ? 56 : 28);
      const px = parent._rx + parentNw / 2 - 2;  // 父节点右边缘
      const py = parent._ry;
      const cx = node._rx - nW / 2 + 2;          // 子节点左边缘
      const cy = node._ry;
      // 更平滑的贝塞尔：控制点 y 混合父/子
      const c1x = px + (cx - px) * 0.5;
      const c1y = py;
      const c2x = cx - (cx - px) * 0.5;
      const c2y = cy;
      const p = document.createElementNS('http://www.w3.org/2000/svg', 'path');
      p.setAttribute('d', 'M' + px + ',' + py + ' C' + c1x + ',' + c1y + ' ' + c2x + ',' + c2y + ' ' + cx + ',' + cy);
      p.setAttribute('class', 'mm-link');
      p.setAttribute('stroke', node.color);
      mmMainGroup.appendChild(p);
    }

    // 节点组（带层级 class）
    const g = document.createElementNS('http://www.w3.org/2000/svg', 'g');
    g.setAttribute('class', 'mm-node-group ' + depthClass);
    g.setAttribute('transform', 'translate(' + (node._rx - nW / 2) + ',' + (node._ry - nH / 2) + ')');

    // 矩形（CSS 接管样式，JS 只给 data-color 传递色号）
    const r = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
    r.setAttribute('width', nW); r.setAttribute('height', nH);
    r.setAttribute('class', 'mm-node-rect');
    r.setAttribute('stroke', node.color);  // 彩色描边（颜色由 JS 动态给，CSS 管粗细/圆角）
    g.appendChild(r);

    // 左侧色条（depth 0 不加）
    if (node.depth > 0) {
      const bar = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
      bar.setAttribute('class', 'mm-node-bar');
      bar.setAttribute('width', '4'); bar.setAttribute('height', nH);
      bar.setAttribute('fill', node.color);
      g.appendChild(bar);
    }

    // 文本（带层级 class）
    const t = document.createElementNS('http://www.w3.org/2000/svg', 'text');
    t.setAttribute('class', 'mm-node-text ' + textClass);
    t.setAttribute('y', nH / 2);
    t.setAttribute('dominant-baseline', 'central');
    if (node.depth === 0) {
      t.setAttribute('x', nW / 2); t.setAttribute('text-anchor', 'middle');
    } else {
      t.setAttribute('x', pad + 4);
    }
    t.textContent = node.name;
    g.appendChild(t);

    // 折叠按钮
    const has = (node.children && node.children.length > 0) || (node._children && node._children.length > 0);
    if (has) {
      const bg = document.createElementNS('http://www.w3.org/2000/svg', 'g');
      bg.setAttribute('class', 'mm-expand-btn');
      bg.setAttribute('transform', 'translate(' + (nW + 8) + ',' + (nH / 2) + ')');
      const c = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
      c.setAttribute('r', '9');
      bg.appendChild(c);
      const bt = document.createElementNS('http://www.w3.org/2000/svg', 'text');
      bt.setAttribute('text-anchor', 'middle'); bt.setAttribute('dominant-baseline', 'central');
      bt.textContent = node.children ? '−' : '+';
      bg.appendChild(bt);
      bg.addEventListener('click', (e) => { e.stopPropagation(); mmToggle(node); });
      g.appendChild(bg);
    }

    // 点击节点也切换
    g.addEventListener('click', () => {
      if (node.children || node._children) mmToggle(node);
    });

    mmMainGroup.appendChild(g);

    if (node.children) {
      node.children.forEach((ch) => mmRenderNode(ch, node));
    }
  }

  function mmToggle(node) {
    if (node.children && node.children.length > 0) {
      node._children = node.children;
      node.children = null;
    } else if (node._children) {
      node.children = node._children;
      node._children = null;
    }
    mmRender();
  }

  function mmExpandAll() {
    function ex(n) { if (n._children) { n.children = n._children; n._children = null; } if (n.children) n.children.forEach(ex); }
    ex(mmRoot); mmRender();
  }
  function mmCollapseAll() {
    function co(n, d) {
      if (d > 1 && n.children && n.children.length > 0) { n._children = n.children; n.children = null; }
      const ch = n.children || n._children || [];
      ch.forEach((c) => co(c, d + 1));
    }
    co(mmRoot, 0); mmRender();
  }
  function mmFitView() {
    if (!mmRoot) return;
    const wrap = mmSvg.parentElement;
    const rh = wrap.getBoundingClientRect().height || 600;
    const rw = wrap.getBoundingClientRect().width || 800;
    const maxX = mmRoot._rx + 600;
    const minY = -mmRoot._subtreeH / 2 - 40;
    const maxY = mmRoot._subtreeH / 2 + 40;
    const rangeX = Math.max(800, maxX);
    const rangeY = maxY - minY;
    mmTransform.k = Math.min(rw / rangeX, rh / rangeY, 1);
    mmTransform.k = Math.max(0.25, Math.min(1.8, mmTransform.k));
    mmTransform.x = -mmRoot._rx * mmTransform.k + 40;
    mmTransform.y = rh / 2;
    mmApplyTransform();
    mmUpdateZoomInfo();
  }
  function mmApplyTransform() {
    if (mmMainGroup) mmMainGroup.setAttribute('transform',
      'translate(' + mmTransform.x + ',' + mmTransform.y + ') scale(' + mmTransform.k + ')');
  }
  function mmUpdateZoomInfo() {
    const el = document.getElementById('mmZoomInfo');
    if (el) el.textContent = Math.round(mmTransform.k * 100) + '%';
  }

  // 拖拽/缩放事件
  let _mmDrag = false, _mmSX, _mmSY, _mmTX, _mmTY;
  function mmOnDragStart(e) { _mmDrag = true; _mmSX = e.clientX; _mmSY = e.clientY; _mmTX = mmTransform.x; _mmTY = mmTransform.y; }
  function mmOnDragMove(e) { if (!_mmDrag) return; mmTransform.x = _mmTX + (e.clientX - _mmSX); mmTransform.y = _mmTY + (e.clientY - _mmSY); mmApplyTransform(); }
  function mmOnDragEnd() { _mmDrag = false; }
  function mmOnWheel(e) {
    e.preventDefault();
    const d = e.deltaY > 0 ? 0.9 : 1.1;
    mmTransform.k = Math.max(0.2, Math.min(3, mmTransform.k * d));
    mmApplyTransform(); mmUpdateZoomInfo();
  }
  function mmOnResize() {
    if (!mmSvg) return;
    const wrap = mmSvg.parentElement;
    const r = wrap.getBoundingClientRect();
    mmSvg.setAttribute('width', r.width);
    mmSvg.setAttribute('height', r.height);
    mmFitView();
  }

  function loadMindmap(trader) {
    if (mindmapPromises.has(trader)) return mindmapPromises.get(trader);
    const promise = loadScript('mindmaps/data/' + encodeURIComponent(trader) + '.js?v=20261207', new Map()).then(() => {
      if (!window.MINDMAP_DATA || !window.MINDMAP_DATA.name) throw new Error('思维导图数据缺失');
      mindmapDataCache.set(trader, window.MINDMAP_DATA);
    });
    mindmapPromises.set(trader, promise);
    return promise;
  }

  function filterMindmap(node, query) {
    if (!query) return node;
    const selfMatches = node.name.toLowerCase().includes(query);
    if (selfMatches) return node;
    const children = (node.children || []).map(child => filterMindmap(child, query)).filter(Boolean);
    return children.length ? { name: node.name, children, matchedAncestor: true } : null;
  }

  function mindmapNodeHtml(node, depth, query) {
    const children = node.children || [];
    const open = query || depth === 0;
    if (!children.length) {
      return '<div class="mm-node mm-leaf">' + highlight(node.name, state.mindmapQuery) + '</div>';
    }
    return '<div class="mm-node' + (depth === 0 ? ' mm-root' : '') + '">' +
      '<details' + (open ? ' open' : '') + '><summary><span class="mm-title">' + highlight(node.name, state.mindmapQuery) +
      '</span><span class="cat-count">' + children.length + '</span></summary>' +
      '<div class="mm-children">' + children.map(child => mindmapNodeHtml(child, depth + 1, query)).join('') + '</div>' +
      '</details></div>';
  }

  function renderMindmapTree() {
    const tree = document.getElementById('mindmapTree');
    if (!tree || !state.mindmapData) return;
    const query = state.mindmapQuery.trim().toLowerCase();
    const data = filterMindmap(state.mindmapData, query);
    tree.innerHTML = data ? mindmapNodeHtml(data, 0, query) : '<div class="mm-empty">没有匹配的章节。</div>';
  }

  function buildToc() {
    const slot = el.detail.querySelector('#tocSlot');
    state.tocLinks = [];
    if (!slot) return;
    const headings = [...el.detail.querySelectorAll('.article-body h2, .article-body h3')];
    if (headings.length < 3) {
      slot.innerHTML = '';
      return;
    }
    const openByDefault = window.matchMedia('(min-width: 901px)').matches;
    let html = '<details class="toc"' + (openByDefault ? ' open' : '') +
      '><summary>本文目录<span class="toc-count">' + headings.length + ' 节</span></summary><ol>';
    headings.forEach((heading, index) => {
      const id = 'sec-' + (index + 1);
      heading.id = id;
      html += '<li class="toc-' + heading.tagName.toLowerCase() + '"><a href="#' + id + '" data-toc="' + id + '">' +
        escapeHtml(heading.textContent.trim()) + '</a></li>';
    });
    html += '</ol></details>';
    slot.innerHTML = html;
    state.tocLinks = headings.map(heading => ({
      id: heading.id,
      el: heading,
      link: slot.querySelector('[data-toc="' + heading.id + '"]')
    }));
  }

  function updateTocActive() {
    if (!state.tocLinks.length) return;
    const threshold = el.detail.scrollTop + 96;
    let active = state.tocLinks[0];
    for (const item of state.tocLinks) {
      if (item.el.offsetTop <= threshold) active = item;
      else break;
    }
    state.tocLinks.forEach(item => {
      if (item.link) item.link.classList.toggle('active', item === active);
    });
  }

  function prefetchArticle(id) {
    const a = BY_ID.get(id);
    if (!a || !a.hasContent || a.isMindmap || state.prefetched.has(id)) return;
    if (window.ARTICLE_CONTENT && window.ARTICLE_CONTENT[id]) return;
    state.prefetched.add(id);
    const link = document.createElement('link');
    link.rel = 'prefetch';
    link.as = 'script';
    link.href = 'data/content/article/' + encodeURIComponent(id) + '.js?v=20261207';
    document.head.appendChild(link);
  }

  function finishArticleRender(a) {
    updateFontLabel();
    buildToc();
    // 还原原始方式：文章广告直接用固定 id + setTimeout 加载（和原始版本一模一样）
    setTimeout(() => {
      if (ADS_ENABLED && !a.isPdf && !a.isHtml) {
        var isMobile = innerWidth <= 900;
        // 顶部和底部固定广告
        loadAdsterra('detailTopAd',   '07a2d13b9fb4b43646af5334ff4a60da', isMobile ? 320 : 468, isMobile ? 50 : 60);
        loadAdsterra('detailBottomAd', 'b15567b20e483ea0fb84a90dff016991', isMobile ? 320 : 728, isMobile ? 50 : 90);
        // 所有中间方块广告：detailMidAd_1, detailMidAd_2, ...
        document.querySelectorAll('[id^="detailMidAd_"]').forEach(function(slot) {
          loadAdsterra(slot.id, '3fea37f26fcbda4a0ce245e67d31f438', 300, 250);
        });
        // 中间横条广告：detailMidBanner_1, detailMidBanner_2, ...
        var midBannerKey = isMobile ? 'c1aa8daa344d8dc37ddef4abb17be60b' : '07a2d13b9fb4b43646af5334ff4a60da';
        document.querySelectorAll('[id^="detailMidBanner_"]').forEach(function(slot) {
          loadAdsterra(slot.id, midBannerKey, isMobile ? 320 : 468, isMobile ? 50 : 60);
        });
        // 兼容：旧版 detailMidAd（如果存在）
        if (document.getElementById('detailMidAd')) {
          loadAdsterra('detailMidAd', '3fea37f26fcbda4a0ce245e67d31f438', 300, 250);
        }
        // Native 广告（之前漏掉了！）— adMarkup('native') 生成的 .ad-native[data-native-key]
        document.querySelectorAll('.ad-native[data-native-key]').forEach(function(slot) {
          if (!slot.dataset.loaded) loadAdsterra(slot);
        });
      }
      // PDF 文章的下载区广告
      if (ADS_ENABLED && a.isPdf) {
        loadAdsterra('downloadAdArea',    '05fc6e04693881a3beb4a87f429bb2a2', 160, 600);
        loadAdsterra('downloadBannerArea', '07a2d13b9fb4b43646af5334ff4a60da', 468, 60);
      }
    }, 300);
    el.detail.scrollTop = 0;
    updateReadingProgress();
    updateTocActive();
    const title = el.detail.querySelector('.detail-title');
    if (title) title.focus({ preventScroll: true });
    document.title = titleOf(a) + ' · 交易大师';
  }

  function openArticle(id, options) {
    const a = BY_ID.get(id);
    if (!a) return;
    const opts = options || {};
    const token = ++state.articleToken;
    if (!state.activeId || state.activeId !== id) {
      state.listScrollTop = el.listPanel.scrollTop;
      state.returnVisible = state.visible;
    }
    state.activeId = id;
    setActiveNote(id);
    addRecent(id);
    const appTitle = document.getElementById('appTitle');
    if (appTitle) appTitle.hidden = true;
    openMobileArticle();
    if (state.adObserver) state.adObserver.disconnect();
    el.detail.innerHTML = '<div class="detail-empty"><div class="detail-empty-icon">📖</div><div>正在加载…</div></div>';
    document.title = titleOf(a) + ' · 交易大师';

    if (opts.historyMode !== 'none') {
      const hash = '#/article/' + encodeURIComponent(id);
      if (location.hash !== hash) {
        history.pushState({ readerArticle: id, fromList: true, listHash: routeForList() }, '', hash);
      } else {
        history.replaceState({ readerArticle: id, fromList: false, listHash: routeForList() }, '', hash);
      }
    } else if (parseRoute().name === 'article') {
      const directListHash = '#/category/' + encodeURIComponent(a.category) +
        (a.subcategory ? '/' + encodeURIComponent(a.subcategory) : '');
      if (!history.state || history.state.readerArticle !== id) {
        history.replaceState({ readerArticle: id, direct: true, listHash: directListHash }, '', location.href);
      }
      if (!state.cat) {
        state.cat = a.category;
        state.sub = a.subcategory || null;
        state.visible = PAGE_SIZE;
        renderSidebar();
        renderList();
      }
    }

    if (a.isPdf) {
      renderPdf(a);
    } else if (a.isHtml) {
      renderVisual(a);
    } else if (a.isMindmap) {
      renderMindmap(a, token);
    } else {
      renderTextArticle(a, token);
    }
  }

  function goBack() {
    if (history.state && history.state.readerArticle && history.state.fromList) {
      history.back();
      return;
    }
    state.activeId = null;
    showListPane();
    renderList();
    renderEmptyDetail();
    el.listPanel.scrollTop = state.listScrollTop;
    syncListRoute();
    const active = el.listContent.querySelector('.note-item');
    if (active) active.focus({ preventScroll: true });
  }

  function toggleFavorite() {
    const id = state.activeId;
    if (!id) return;
    if (favorites.has(id)) {
      favorites.delete(id);
      showToast('已取消收藏');
    } else {
      favorites.add(id);
      showToast('已加入收藏');
    }
    saveFavorites();
    const button = el.detail.querySelector('[data-action="favorite"]');
    if (button) {
      button.setAttribute('aria-pressed', String(favorites.has(id)));
      button.textContent = favorites.has(id) ? '★ 已收藏' : '☆ 收藏';
    }
    renderSidebar();
  }

  async function copyArticleLink() {
    const url = location.href;
    try {
      await navigator.clipboard.writeText(url);
      showToast('文章链接已复制');
    } catch (_) {
      const input = document.createElement('textarea');
      input.value = url;
      input.style.position = 'fixed';
      input.style.opacity = '0';
      document.body.appendChild(input);
      input.select();
      let ok = false;
      try { ok = document.execCommand('copy'); } catch (_) { ok = false; }
      input.remove();
      showToast(ok ? '文章链接已复制' : '复制失败，请复制浏览器地址');
    }
  }

  function applyFontScale(value) {
    const scale = Math.min(1.35, Math.max(0.85, Math.round(value * 100) / 100));
    document.documentElement.style.setProperty('--article-font-scale', scale);
    try { localStorage.setItem(FONT_KEY, String(scale)); } catch (_) {}
    updateFontLabel();
  }

  function currentFontScale() {
    const raw = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--article-font-scale'));
    return Number.isFinite(raw) ? raw : 1;
  }

  function updateFontLabel() {
    const label = document.getElementById('fontScaleLabel');
    if (label) label.textContent = Math.round(currentFontScale() * 100) + '%';
  }

  function updateReadingProgress() {
    const bar = document.getElementById('readingProgressBar');
    if (!bar) return;
    const max = el.detail.scrollHeight - el.detail.clientHeight;
    const percent = max > 0 ? Math.min(100, Math.max(0, el.detail.scrollTop / max * 100)) : 0;
    bar.style.width = percent + '%';
  }

  function onDetailClick(event) {
    const tocLink = event.target.closest('[data-toc]');
    if (tocLink) {
      event.preventDefault();
      const item = state.tocLinks.find(x => x.id === tocLink.dataset.toc);
      if (item) el.detail.scrollTo({ top: Math.max(0, item.el.offsetTop - 16), behavior: 'smooth' });
      return;
    }
    const button = event.target.closest('[data-action]');
    if (!button) return;
    const action = button.dataset.action;
    if (action === 'back') goBack();
    else if (action === 'favorite') toggleFavorite();
    else if (action === 'copy-link') copyArticleLink();
    else if (action === 'font-dec') applyFontScale(currentFontScale() - 0.05);
    else if (action === 'font-inc') applyFontScale(currentFontScale() + 0.05);
    else if (action === 'mm-expand') mmExpandAll();
    else if (action === 'mm-collapse') mmCollapseAll();
    else if (action === 'mm-fit') mmFitView();
    else if (action === 'source-note') openArticle(button.dataset.noteId, {});
    else if (action === 'retry-article' && state.activeId) openArticle(state.activeId, { historyMode: 'replace' });
  }

  function onDetailInput(event) {
    if (event.target.id === 'mindmapSearch') {
      state.mindmapQuery = event.target.value;
      renderMindmapTree();
    }
  }

  function onListClick(event) {
    const button = event.target.closest('.note-item');
    if (button) {
      openArticle(button.dataset.id, {});
      return;
    }
    const action = event.target.closest('[data-action]');
    if (!action) return;
    if (action.dataset.action === 'load-more') {
      state.visible += PAGE_SIZE;
      renderList();
      const next = el.listContent.querySelector('.note-item:nth-child(' + state.visible + ')') || el.listContent.lastElementChild;
      if (next && next.classList.contains('note-item')) next.focus({ preventScroll: true });
    } else if (action.dataset.action === 'reset-filters') {
      resetFilters();
    }
  }

  function onSidebarClick(event) {
    const latest = event.target.closest('[data-latest]');
    if (latest) {
      state.latestOnly = true;
      state.cat = null; state.sub = null; state.favoritesOnly = false;
      state.visible = PAGE_SIZE;
      closeMobileSidebar();
      renderSidebar(); renderList({ resetScroll: true }); renderEmptyDetail(); showListPane();
      location.hash = '#/latest';
      return;
    }
    const fav = event.target.closest('[data-favorites]');
    if (fav) { selectFavorites(); return; }
    const recentItem = event.target.closest('[data-recent]');
    if (recentItem) {
      closeMobileSidebar();
      openArticle(recentItem.dataset.recent, {});
      return;
    }
    const sub = event.target.closest('[data-sub]');
    if (sub) {
      state.sub = state.sub === sub.dataset.sub ? null : sub.dataset.sub;
      state.visible = PAGE_SIZE;
      renderSidebar();
      renderList({ resetScroll: true });
      renderEmptyDetail();
      showListPane();
      syncListRoute();
      return;
    }
    const cat = event.target.closest('[data-cat]');
    if (cat) {
      const id = cat.dataset.cat;
      if (id && state.cat === id && !state.sub) selectCategory(null);
      else selectCategory(id);
    }
  }

  function onListKeydown(event) {
    const current = document.activeElement.closest('.note-item');
    if (!current || !['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(event.key)) return;
    const items = [...el.listContent.querySelectorAll('.note-item')];
    let index = items.indexOf(current);
    if (event.key === 'ArrowDown') index = Math.min(items.length - 1, index + 1);
    else if (event.key === 'ArrowUp') index = Math.max(0, index - 1);
    else if (event.key === 'Home') index = 0;
    else index = items.length - 1;
    event.preventDefault();
    items[index]?.focus();
    items[index]?.scrollIntoView({ block: 'nearest' });
  }

  function loadAdsterra(containerOrId, keyOrObj, width, height) {
    if (!ADS_ENABLED) return;
    // 支持两种调用方式：
    // 1. loadAdsterra('sidebarAd', key, w, h) — 原始方式（字符串 ID）
    // 2. loadAdsterra(container) — 当前方式（DOM 元素，从 dataset 读）
    var container, key, w, h;
    if (typeof containerOrId === 'string') {
      container = document.getElementById(containerOrId);
      if (!container || container.dataset.loaded) return;
      container.dataset.loaded = '1';
      key = keyOrObj;
      w = width;
      h = height;
    } else {
      container = containerOrId;
      if (!container || container.dataset.loaded) return;
      container.dataset.loaded = '1';
      key = container.dataset.adKey;
      w = Number(container.dataset.adWidth) || 468;
      h = Number(container.dataset.adHeight) || 60;
    }
    // Native Banner — 直接注入 script + container（不走 iframe）
    var nativeKey = container.dataset ? container.dataset.nativeKey : null;
    if (nativeKey) {
      var wrapper = document.createElement('div');
      wrapper.id = 'container-' + nativeKey;
      container.appendChild(wrapper);
      var s = document.createElement('script');
      s.async = true;
      s.setAttribute('data-cfasync', 'false');
      s.src = 'https://bauval.org/21/' + nativeKey;
      container.appendChild(s);
      return;
    }
    // Social Bar — 直接注入 script（不走 iframe，用 /14/ 路径）
    var sbKey = container.dataset ? container.dataset.adKey : null;
    var isSocialBar = container.classList && container.classList.contains('ad-socialbar');
    if (isSocialBar && sbKey) {
      container.innerHTML = '';
      var sbScript = document.createElement('script');
      sbScript.setAttribute('data-cfasync', 'false');
      sbScript.src = 'https://bauval.org/14/' + sbKey;
      container.appendChild(sbScript);
      return;
    }
    // Banner — 还原原始 doc.write 方式（比 srcdoc 更可靠）
    // 但用你给的 bauval.org 域名替代原始 effectivecpmnetwork.com
    container.innerHTML = '';
    container.style.width = w + 'px';
    container.style.maxWidth = '100%';
    container.style.height = h + 'px';
    container.style.margin = '16px auto';
    container.style.overflow = 'hidden';
    var iframe = document.createElement('iframe');
    iframe.width = w;
    iframe.height = h;
    iframe.style.border = 'none';
    iframe.style.overflow = 'hidden';
    iframe.setAttribute('scrolling', 'no');
    iframe.setAttribute('frameborder', '0');
    iframe.setAttribute('title', '广告');
    container.appendChild(iframe);
    // doc.write 往同源 iframe 写内容（原始方式，最可靠）
    var doc = iframe.contentWindow ? iframe.contentWindow.document : iframe.contentDocument;
    doc.open();
    doc.write('<!DOCTYPE html><html><head><meta charset="utf-8">' +
      '<style>*{margin:0;padding:0;border:0}body{overflow:hidden;background:transparent}</style></head><body>');
    doc.write('<scr' + 'ipt>window.atOptions={"key":"' + key + '","format":"iframe","height":' + h + ',"width":' + w + ',"params":{}};</scr' + 'ipt>');
    doc.write('<scr' + 'ipt data-cfasync="false" src="https://bauval.org/22/' + key + '"></scr' + 'ipt>');
    doc.write('</body></html>');
    doc.close();
  }

  function mountAds(scope) {
    if (!ADS_ENABLED) return;
    const slots = [...scope.querySelectorAll('.ad-slot[data-ad-key]')].filter(s => !s.dataset.loaded);
    // 还原原始方式：直接加载所有 slot（和 sidebar 一样，不用 IntersectionObserver）
    slots.forEach(loadAdsterra);
    // 也处理 native-ad 和 socialbar
    const nativeSlots = [...scope.querySelectorAll('.ad-native[data-native-key]')].filter(s => !s.dataset.loaded);
    nativeSlots.forEach(loadAdsterra);
    const sbSlots = [...scope.querySelectorAll('.ad-socialbar[data-ad-key]')].filter(s => !s.dataset.loaded);
    sbSlots.forEach(loadAdsterra);
  }

  function observeListBottomAd() {
    const wrapper = document.getElementById('listBottomAd');
    if (!wrapper || !ADS_ENABLED) return;
    wrapper.hidden = false;
    // 还原原始方式：直接调 loadAdsterra，不用 IntersectionObserver
    setTimeout(() => {
      loadAdsterra('listBottomAd', 'b8c4ff70a661ffff589e0f61782e09df', 160, 300);
    }, 500);
  }

  function initTheme() {
    let dark = false;
    try { dark = localStorage.getItem(THEME_KEY) === 'dark'; } catch (_) {}
    const apply = () => {
      if (dark) document.documentElement.setAttribute('data-theme', 'dark');
      else document.documentElement.removeAttribute('data-theme');
      el.themeToggle.textContent = dark ? '☀️' : '🌙';
      el.themeToggle.setAttribute('aria-pressed', String(dark));
      el.themeToggle.setAttribute('aria-label', dark ? '切换到浅色模式' : '切换到深色模式');
      el.themeToggle.title = dark ? '切换到浅色模式' : '切换到深色模式';
    };
    el.themeToggle.addEventListener('click', () => {
      dark = !dark;
      apply();
      try { localStorage.setItem(THEME_KEY, dark ? 'dark' : 'light'); } catch (_) {}
    });
    apply();
  }

  function initEvents() {
    document.querySelector('.brand').addEventListener('click', event => {
      if (location.hash === '#/' || location.hash === '') return;
      event.preventDefault();
      state.listScrollTop = 0;
      state.returnVisible = PAGE_SIZE;
      location.hash = '#/';
    });
    document.getElementById('skipLink').addEventListener('click', event => {
      event.preventDefault();
      el.search.focus();
    });
    el.search.addEventListener('input', onSearchInput);
    el.searchClear.addEventListener('click', () => {
      el.search.value = '';
      el.search.focus();
      onSearchInput();
    });
    el.search.addEventListener('keydown', event => {
      if (event.key === 'ArrowDown') {
        const first = el.listContent.querySelector('.note-item');
        if (first) { event.preventDefault(); first.focus(); }
      }
    });
    el.listContent.addEventListener('click', onListClick);
    el.listFooter.addEventListener('click', onListClick);
    el.listContent.addEventListener('keydown', onListKeydown);
    el.listContent.addEventListener('mouseover', event => {
      const item = event.target.closest('.note-item');
      if (item) prefetchArticle(item.dataset.id);
    });
    el.listContent.addEventListener('focusin', event => {
      const item = event.target.closest('.note-item');
      if (item) prefetchArticle(item.dataset.id);
    });
    el.sidebar.addEventListener('click', onSidebarClick);
    el.detail.addEventListener('click', onDetailClick);
    el.detail.addEventListener('input', onDetailInput);
    el.detail.addEventListener('scroll', () => {
      if (state.scrollFrame) return;
      state.scrollFrame = requestAnimationFrame(() => {
        state.scrollFrame = 0;
        updateReadingProgress();
        updateTocActive();
      });
    }, { passive: true });
    el.menuBtn.addEventListener('click', () => {
      const open = !el.sidebar.classList.contains('mobile-open');
      el.sidebar.classList.toggle('mobile-open', open);
      el.sidebarOverlay.classList.toggle('show', open);
      el.menuBtn.setAttribute('aria-expanded', String(open));
    });
    el.sidebarOverlay.addEventListener('click', closeMobileSidebar);
    window.addEventListener('hashchange', applyRoute);
    document.addEventListener('keydown', event => {
      const target = event.target;
      const typing = target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable);
      if (event.key === '/' && !typing && !event.metaKey && !event.ctrlKey && !event.altKey) {
        event.preventDefault();
        el.search.focus();
        return;
      }
      if (event.key === 'Escape') {
        if (el.sidebar.classList.contains('mobile-open')) {
          closeMobileSidebar();
        } else if (document.activeElement === el.search && el.search.value) {
          el.search.value = '';
          onSearchInput();
        } else if (window.matchMedia('(max-width: 900px)').matches && el.detail.classList.contains('mobile-show')) {
          goBack();
        }
      }
    });
    window.matchMedia('(max-width: 900px)').addEventListener('change', event => {
      if (!event.matches) closeMobileSidebar();
    });
  }

  function init() {
    initTheme();
    let savedScale = 1;
    try { savedScale = parseFloat(localStorage.getItem(FONT_KEY) || '1'); } catch (_) {}
    applyFontScale(Number.isFinite(savedScale) ? savedScale : 1);
    initEvents();
    if (!location.hash) {
      history.replaceState({ list: true }, '', location.pathname + location.search + '#/');
      renderSidebar();
      renderList();
      renderEmptyDetail();
    } else {
      applyRoute();
    }
  }

  init();
})();
