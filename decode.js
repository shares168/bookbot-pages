'use strict';

// 把 export_data.py 导出的列式短键数据还原为前端使用的对象数组
// 兼容旧版对象数组格式（直接返回）
const LINK_PREFIX = 'https://pan.baidu.com/s/';
const SHARE_TEMPLATE = '通过网盘分享的文件： 链接: {link} 提取码: {code} 复制这段内容后打开百度网盘手机App，操作更方便哦';

function decodeBooks(payload) {
  if (!payload || Array.isArray(payload)) return payload || [];

  const total = (payload.i || []).length;
  const out = new Array(total);
  for (let idx = 0; idx < total; idx++) {
    const token = payload.l ? (payload.l[idx] || '') : '';
    const code = payload.k ? (payload.k[idx] || '') : '';
    let link = '';
    if (token) {
      link = token.startsWith('http') ? token : LINK_PREFIX + token + (code ? '?pwd=' + code : '');
    }
    const shareUrl = link
      ? SHARE_TEMPLATE.replace('{link}', link).replace('{code}', code)
      : '';
    out[idx] = {
      ss_id: payload.i[idx] || '',
      isbn: payload.b ? (payload.b[idx] || '') : '',
      book_name: payload.n ? (payload.n[idx] || '') : '',
      author: payload.a ? (payload.a[idx] || '') : '',
      pree: payload.p ? (payload.p[idx] || '') : '',
      year: payload.y ? (payload.y[idx] || '') : '',
      share_url: shareUrl
    };
  }
  return out;
}

// ---- 数据文件加载 ----
// 导出文件带日期后缀：all-YYYYMMDD.json / first-YYYYMMDD.json，日期由页面内联的 window.DATA_DATE 提供。
// 先用 jsDelivr 取（快）；失败再回退同源 ./data/（GitHub Pages）。
const DATA_CDN_BASE = 'https://cdn.jsdelivr.net/gh/shares168/bookbot-pages@main/data/';

function dataFileUrls(name) {
  const date = String(window.DATA_DATE || '');
  const file = date ? name + '-' + date + '.json' : name + '.json';
  return [DATA_CDN_BASE + file, './data/' + file];
}

async function fetchBooksPayload(name) {
  let lastErr = null;
  for (const url of dataFileUrls(name)) {
    try {
      const res = await fetch(url, { cache: 'no-cache' });
      if (!res.ok) throw new Error('HTTP ' + res.status);
      return await res.json();
    } catch (err) {
      lastErr = err;
    }
  }
  throw new Error((lastErr && lastErr.message) || '数据加载失败');
}
