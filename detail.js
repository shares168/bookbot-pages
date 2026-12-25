'use strict';

const $ = id => document.getElementById(id);
const FIELDS = [
  ['ss_id', '图书编号'],
  ['isbn', 'ISBN'],
  ['book_name', '书名'],
  ['author', '作者'],
  ['pree', '出版社'],
  ['year', '出版年份']
];

function parseShareUrl(raw) {
  if (!raw) return { link: '', code: '' };
  const link = (raw.match(/https?:\/\/\S+/g) || [])[0] || '';
  const code = (raw.match(/提取码[:：]\s*([A-Za-z0-9]{4})/) || [])[1] || '';
  return { link, code };
}

async function copyText(text) {
  if (navigator.clipboard && window.isSecureContext) {
    await navigator.clipboard.writeText(text);
    return;
  }
  const ta = document.createElement('textarea');
  ta.value = text;
  ta.style.position = 'fixed';
  ta.style.opacity = '0';
  document.body.appendChild(ta);
  ta.select();
  const ok = document.execCommand('copy');
  ta.remove();
  if (!ok) throw new Error('copy failed');
}

function makeCoverFallback(name, cls) {
  const div = document.createElement('div');
  div.className = cls + '-fallback';
  div.textContent = (name || '书').slice(0, 1);
  return div;
}

function renderCover(url, name, cls) {
  const box = $('cover-box');
  box.textContent = '';
  const wrap = document.createElement('div');
  wrap.className = 'detail-cover-wrap';
  if (!url) {
    wrap.appendChild(makeCoverFallback(name, cls));
  } else {
    const img = document.createElement('img');
    img.className = cls;
    img.src = url;
    img.alt = name || '图书封面';
    img.addEventListener('error', () => img.replaceWith(makeCoverFallback(name, cls)));
    wrap.appendChild(img);
  }
  box.appendChild(wrap);
}

function showNotFound(message) {
  $('cover-box').textContent = '';
  $('title').textContent = '未找到该图书';
  $('info').textContent = message;
  $('info').className = 'empty';
  $('share-val').textContent = '—';
  $('copy-btn').disabled = true;
}

function renderBook(r) {
  document.title = (r.book_name || '图书详情') + ' - 图书目录查询';
  renderCover(coverUrl(r.ss_id), r.book_name, 'detail-cover');
  $('title').textContent = r.book_name || '—';

  const info = $('info');
  info.textContent = '';
  info.className = '';
  for (const [key, label] of FIELDS) {
    const row = document.createElement('div');
    row.className = 'info-row';
    const k = document.createElement('div');
    k.className = 'info-key';
    k.textContent = label;
    const v = document.createElement('div');
    v.className = 'info-val';
    v.textContent = r[key] || '—';
    row.append(k, v);
    info.appendChild(row);
  }

  const raw = r.share_url || '';
  const shareVal = $('share-val');
  shareVal.textContent = '';
  if (!raw) {
    shareVal.textContent = '—';
    $('copy-btn').disabled = true;
    return;
  }

  const { link, code } = parseShareUrl(raw);
  if (link) {
    const a = document.createElement('a');
    a.className = 'share-link';
    a.href = link;
    a.target = '_blank';
    a.rel = 'noopener noreferrer';
    a.textContent = link;
    shareVal.appendChild(a);
  }
  if (code) {
    const badge = document.createElement('div');
    badge.className = 'share-code';
    badge.textContent = '提取码 ' + code;
    shareVal.appendChild(badge);
  }
  const btn = $('copy-btn');
  btn.disabled = false;
  btn.textContent = '复制分享原文';
  btn.onclick = async () => {
    try {
      await copyText(raw);
      btn.textContent = '已复制';
      setTimeout(() => { btn.textContent = '复制分享原文'; }, 1500);
    } catch {
      btn.textContent = '复制失败';
    }
  };
}

async function init() {
  const id = new URLSearchParams(location.search).get('id');
  if (!id) {
    showNotFound('缺少图书编号参数，请从列表页进入');
    return;
  }

  let record = null;
  try {
    const cached = sessionStorage.getItem('book_detail_' + id);
    if (cached) record = JSON.parse(cached);
  } catch (e) { /* 存储不可用时走全量兜底 */ }

  if (!record) {
    // 先用 first.json（前 100 条，几十 KB）快速命中，避免直链一进来就等整包
    try {
      const res = await fetch('./data/first.json', { cache: 'no-cache' });
      if (res.ok) {
        const rows = decodeBooks(await res.json());
        record = rows.find(r => String(r.ss_id) === String(id)) || null;
      }
    } catch (e) { /* 忽略，继续走全量兜底 */ }
  }

  if (!record) {
    try {
      const res = await fetch('./data/all.json', { cache: 'no-cache' });
      if (!res.ok) throw new Error(`data/all.json HTTP ${res.status}`);
      const rows = decodeBooks(await res.json());
      record = rows.find(r => String(r.ss_id) === String(id)) || null;
    } catch (err) {
      showNotFound('加载失败：' + err.message);
      return;
    }
  }

  if (!record) {
    showNotFound('没有找到 ss_id 为 ' + id + ' 的图书');
    return;
  }
  renderBook(record);
}

function goBack() {
  if (history.length > 1) history.back();
  else location.href = 'index.html';
}
$('back').addEventListener('click', goBack);
$('back2').addEventListener('click', goBack);

init();
