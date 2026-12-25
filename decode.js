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
