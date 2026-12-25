'use strict';

var COVER_BASE = 'https://api.xiaoesoft.top';
var SALT_SS = 'cD@b3@8^da9ge&*t0ctBa99$jc7c0KF252d605ca';
var SALT_ISBN = 'cD@b3@8^da9ge&*t0ctisbn$jc7c0KF252d605ca';

var MD5_S = new Uint8Array([
  7,12,17,22, 7,12,17,22, 7,12,17,22, 7,12,17,22,
  5,9,14,20, 5,9,14,20, 5,9,14,20, 5,9,14,20,
  4,11,16,23, 4,11,16,23, 4,11,16,23, 4,11,16,23,
  6,10,15,21, 6,10,15,21, 6,10,15,21, 6,10,15,21
]);
var MD5_K = new Uint32Array(64);
for (var ki = 0; ki < 64; ki++) {
  MD5_K[ki] = Math.floor(Math.abs(Math.sin(ki + 1)) * 0x100000000) >>> 0;
}

function md5(str) {
  var bytes = new TextEncoder().encode(String(str));
  var len = bytes.length;
  var paddedLen = Math.ceil((len + 9) / 64) * 64;
  var buf = new Uint8Array(paddedLen);
  buf.set(bytes);
  buf[len] = 0x80;
  var dv = new DataView(buf.buffer);
  var bitLen = len * 8;
  dv.setUint32(paddedLen - 8, bitLen >>> 0, true);
  dv.setUint32(paddedLen - 4, Math.floor(bitLen / 0x100000000) >>> 0, true);

  var a0 = 0x67452301, b0 = 0xefcdab89, c0 = 0x98badcfe, d0 = 0x10325476;
  var M = new Uint32Array(16);
  for (var off = 0; off < paddedLen; off += 64) {
    for (var j = 0; j < 16; j++) M[j] = dv.getUint32(off + j * 4, true);
    var A = a0, B = b0, C = c0, D = d0;
    for (var k = 0; k < 64; k++) {
      var F, g;
      if (k < 16)      { F = (B & C) | (~B & D);  g = k; }
      else if (k < 32) { F = (D & B) | (~D & C);  g = (5 * k + 1) % 16; }
      else if (k < 48) { F = B ^ C ^ D;           g = (3 * k + 5) % 16; }
      else             { F = C ^ (B | ~D);        g = (7 * k) % 16; }
      F = (F + A + MD5_K[k] + M[g]) >>> 0;
      A = D; D = C; C = B;
      B = (B + ((F << MD5_S[k]) | (F >>> (32 - MD5_S[k])))) >>> 0;
    }
    a0 = (a0 + A) >>> 0; b0 = (b0 + B) >>> 0;
    c0 = (c0 + C) >>> 0; d0 = (d0 + D) >>> 0;
  }
  var out = new Uint8Array(16);
  var odv = new DataView(out.buffer);
  odv.setUint32(0, a0, true); odv.setUint32(4, b0, true);
  odv.setUint32(8, c0, true); odv.setUint32(12, d0, true);
  return Array.from(out, function (b) { return b.toString(16).padStart(2, '0'); }).join('');
}

function coverUrl(ssid) {
  var id = String(ssid == null ? '' : ssid).trim();
  if (!id) return '';
  if (/^\d{8}$/.test(id)) {
    return COVER_BASE + '/coverNew?ss=' + id + '&key=' + md5(id + SALT_SS);
  }
  return COVER_BASE + '/cover/isbn?isbn=' + encodeURIComponent(id) + '&key=' + md5(id + SALT_ISBN);
}
