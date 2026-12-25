'use strict';

const PAGE_STEP = 20;
const state = {
  rows: [],        // 当前可用的记录（先为 first.json 前 100 条，全量到达后替换）
  keyword: '',
  visible: PAGE_STEP,
  partial: false,  // true = 仅加载了 first.json 的前 100 条，全量仍在后台下载
  loading: false,  // 全量数据是否正在下载
  fullError: false,
  total: 0         // 全量总条数（来自 first.json 的 t，全量到达后用实际长度）
};

const $ = id => document.getElementById(id);

function setStatus(message, isError = false) {
  const el = $('status');
  el.textContent = message;
  el.classList.toggle('error', isError);
}

function setProgress(active) {
  $('loading-bar').hidden = !active;
}

function makeFallback(firstChar, cls) {
  const div = document.createElement('div');
  div.className = cls;
  div.textContent = (firstChar || '书').slice(0, 1);
  return div;
}

function getFiltered() {
  const words = state.keyword.toLowerCase().split(/\s+/).filter(Boolean);
  if (!words.length) return state.rows;
  return state.rows.filter(r => {
    const hay = [r.ss_id, r.isbn, r.book_name, r.author, r.pree].join(' ').toLowerCase();
    return words.every(w => hay.includes(w));
  });
}

function makeCard(r) {
  const li = document.createElement('li');
  li.className = 'card';

  const link = document.createElement('a');
  link.className = 'card-link';
  link.href = 'detail.html?id=' + encodeURIComponent(r.ss_id);
  link.addEventListener('click', () => {
    try {
      sessionStorage.setItem('book_detail_' + r.ss_id, JSON.stringify(r));
      sessionStorage.setItem('book_list_scroll', String(window.scrollY));
    } catch (e) { /* 隐私模式下忽略存储失败，详情页会兜底读数据文件 */ }
  });

  const coverBox = document.createElement('div');
  coverBox.className = 'cover-box';
  const showFallback = () => {
    coverBox.textContent = '';
    coverBox.appendChild(makeFallback(r.book_name, 'cover-fallback'));
  };
  const url = coverUrl(r.ss_id);
  if (url) {
    const img = document.createElement('img');
    img.className = 'cover';
    img.src = url;
    img.alt = r.book_name || '图书封面';
    img.loading = 'lazy';
    img.decoding = 'async';
    img.addEventListener('error', showFallback);
    coverBox.appendChild(img);
  } else {
    showFallback();
  }
  link.appendChild(coverBox);

  const body = document.createElement('div');
  body.className = 'card-body';

  const title = document.createElement('h2');
  title.className = 'card-title';
  title.textContent = r.book_name || '—';

  const excerpt = document.createElement('p');
  excerpt.className = 'card-excerpt';
  excerpt.textContent = [r.author, r.pree, r.year ? r.year + '出版' : '', r.isbn]
    .filter(Boolean).join(' | ') || '—';

  const tags = document.createElement('div');
  tags.className = 'card-tags';
  const more = document.createElement('span');
  more.className = 'card-more';
  more.textContent = '查看详情 ›';
  tags.appendChild(more);

  body.append(title, excerpt, tags);
  link.appendChild(body);
  li.appendChild(link);
  return li;
}

function updateMoreButton(slice, filtered) {
  const btn = $('more-btn');
  $('more-wrap').hidden = filtered.length === 0;

  if (state.partial) {
    // 前 100 条阶段：还能翻就翻，翻完提示正在加载全量（失败则给重试入口）
    if (slice.length < state.rows.length) {
      btn.disabled = false;
      btn.textContent = '加载更多';
    } else if (state.fullError && !state.loading) {
      btn.disabled = false;
      btn.textContent = '全量加载失败，点击重试';
    } else {
      btn.disabled = true;
      btn.textContent = '全量数据加载中…';
    }
    return;
  }

  const done = slice.length >= filtered.length;
  btn.disabled = done;
  btn.textContent = done ? '已显示全部' : '加载更多';
}

function render() {
  const filtered = getFiltered();
  const slice = filtered.slice(0, state.visible);

  // 未搜索时分母用总条数（首屏即可知道 38,013）；搜索时用当前匹配数
  const denom = state.keyword ? filtered.length : (state.total || filtered.length);
  const suffix = state.partial ? (state.fullError ? ' · 全量未加载' : ' · 加载中') : '';
  setStatus(`显示 ${slice.length.toLocaleString('zh-CN')} / ${denom.toLocaleString('zh-CN')} 条${suffix}`);

  const list = $('list');
  list.textContent = '';
  for (const r of slice) list.appendChild(makeCard(r));

  if (filtered.length === 0) {
    const empty = document.createElement('li');
    empty.className = 'empty';
    empty.textContent = '没有找到匹配的图书，试试更换关键词';
    list.appendChild(empty);
  }

  updateMoreButton(slice, filtered);
}

function setTotal(total) {
  state.total = total;
  $('stat-total').textContent = total.toLocaleString('zh-CN');
}

async function fetchAllRows() {
  const res = await fetch('./data/all.json', { cache: 'no-cache' });
  if (!res.ok) throw new Error(`data/all.json HTTP ${res.status}`);
  return decodeBooks(await res.json());
}

// 后台静默下载全量数据；成功后无缝替换前 100 条，不重置搜索词与已加载条数
async function loadFull() {
  if (state.loading) return;
  state.loading = true;
  state.fullError = false;
  setProgress(true);
  render();
  try {
    const rows = await fetchAllRows();
    state.rows = rows;
    state.partial = false;
    setTotal(rows.length);
  } catch (err) {
    state.fullError = true;
  } finally {
    state.loading = false;
    setProgress(false);
    render();
  }
}

function restoreScroll() {
  let savedScroll = 0;
  try {
    savedScroll = Number(sessionStorage.getItem('book_list_scroll') || 0);
    sessionStorage.removeItem('book_list_scroll');
  } catch (e) { /* 忽略 */ }
  if (savedScroll > 0) window.scrollTo(0, savedScroll);
}

function bindEvents() {
  let timer = null;
  $('search').addEventListener('input', e => {
    clearTimeout(timer);
    timer = setTimeout(() => {
      state.keyword = e.target.value.trim();
      state.visible = PAGE_STEP;
      render();
    }, 180);
  });
  $('search-form').addEventListener('submit', e => {
    e.preventDefault();
    clearTimeout(timer);
    state.keyword = $('search').value.trim();
    state.visible = PAGE_STEP;
    render();
    $('search').blur();
  });
  $('more-btn').addEventListener('click', () => {
    // 已翻完 100 条且全量下载失败时，这个按钮用于重试
    if (state.partial && state.fullError && state.visible >= state.rows.length) {
      loadFull();
      return;
    }
    state.visible += PAGE_STEP;
    render();
  });
}

async function init() {
  bindEvents();
  try {
    const res = await fetch('./data/first.json', { cache: 'no-cache' });
    if (!res.ok) throw new Error(`data/first.json HTTP ${res.status}`);
    const payload = await res.json();
    const rows = decodeBooks(payload);

    state.rows = rows;
    state.partial = true;
    setTotal(Number(payload.t) || rows.length);
    restoreScroll();
    render();

    // 首屏已经渲染完成，不阻塞用户操作，后台继续拉全量
    loadFull();
  } catch (err) {
    // first.json 不可用时退回直接整包加载
    setStatus('正在加载数据...');
    setProgress(true);
    try {
      const rows = await fetchAllRows();
      state.rows = rows;
      state.partial = false;
      setTotal(rows.length);
      restoreScroll();
      render();
    } catch (err2) {
      setStatus(`加载失败：${err2.message}。请通过 GitHub Pages 或本地 HTTP 服务打开，不要直接双击 index.html。`, true);
    } finally {
      setProgress(false);
    }
  }
}

init();
