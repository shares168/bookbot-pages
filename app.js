'use strict';

const PAGE_STEP = 20;
const state = {
  rows: [],
  keyword: '',
  visible: PAGE_STEP
};

const $ = id => document.getElementById(id);

function setStatus(message, isError = false) {
  const el = $('status');
  el.textContent = message;
  el.classList.toggle('error', isError);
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
    } catch (e) { /* 隐私模式下忽略存储失败，详情页会兜底读 all.json */ }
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

function render() {
  const filtered = getFiltered();
  const slice = filtered.slice(0, state.visible);
  setStatus(`显示 ${slice.length.toLocaleString('zh-CN')} / ${filtered.length.toLocaleString('zh-CN')} 条`);

  const list = $('list');
  list.textContent = '';
  for (const r of slice) list.appendChild(makeCard(r));

  if (filtered.length === 0) {
    const empty = document.createElement('li');
    empty.className = 'empty';
    empty.textContent = '没有找到匹配的图书，试试更换关键词或年份';
    list.appendChild(empty);
  }

  const moreWrap = $('more-wrap');
  moreWrap.hidden = filtered.length === 0;
  $('more-btn').disabled = slice.length >= filtered.length;
  $('more-btn').textContent = slice.length >= filtered.length ? '已显示全部' : '加载更多';
}

async function init() {
  try {
    const res = await fetch('./data/all.json', { cache: 'no-cache' });
    if (!res.ok) throw new Error(`data/all.json HTTP ${res.status}`);
    state.rows = decodeBooks(await res.json());

    $('stat-total').textContent = state.rows.length.toLocaleString('zh-CN');
    render();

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
      state.visible += PAGE_STEP;
      render();
    });
    let savedScroll = 0;
    try { savedScroll = Number(sessionStorage.getItem('book_list_scroll') || 0); sessionStorage.removeItem('book_list_scroll'); } catch (e) {}
    if (savedScroll > 0) window.scrollTo(0, savedScroll);
  } catch (err) {
    setStatus(`加载失败：${err.message}。请通过 GitHub Pages 或本地 HTTP 服务打开，不要直接双击 index.html。`, true);
  }
}

init();
