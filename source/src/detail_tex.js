(function () {
  'use strict';

  function wrap(i, per) {
    var r = i % per;
    return r < 0 ? r + per : r;
  }

  function hp(ix, iy, per) {
    var x = wrap(ix | 0, per);
    var y = wrap(iy | 0, per);
    var h = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(per, 1274126177);
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
  }

  function tn(u, v, per) {
    var x = u * per;
    var y = v * per;
    var ix = Math.floor(x);
    var iy = Math.floor(y);
    var fx = x - ix;
    var fy = y - iy;
    fx = fx * fx * (3 - 2 * fx);
    fy = fy * fy * (3 - 2 * fy);
    var a = hp(ix, iy, per);
    var b = hp(ix + 1, iy, per);
    var c = hp(ix, iy + 1, per);
    var d = hp(ix + 1, iy + 1, per);
    var ab = a + (b - a) * fx;
    var cd = c + (d - c) * fx;
    return ab + (cd - ab) * fy;
  }

  function tf(u, v, per, octaves) {
    var sum = 0;
    var norm = 0;
    var amp = 0.5;
    var pr = per;
    for (var i = 0; i < octaves; i++) {
      var off = i * 0.37;
      sum += amp * tn(u + off, v + off * 0.71, pr);
      norm += amp;
      pr *= 2;
      amp *= 0.5;
    }
    return norm > 0 ? sum / norm : 0;
  }

  function clamp01(x) {
    return x < 0 ? 0 : x > 1 ? 1 : x;
  }

  function heightAt(u, v) {
    var wx = u + 0.11 * (tf(u, v, 3, 3) - 0.5);
    var wy = v + 0.11 * (tf(u + 0.5, v + 0.5, 3, 3) - 0.5);
    var f = tf(wx, wy, 3, 5);
    var r1 = 1 - Math.abs(tf(wx + 0.17, wy + 0.31, 5, 3) * 2 - 1);
    var cr = Math.min(Math.abs(tf(wx + 0.41, wy + 0.13, 4, 3) * 2 - 1) * 7, 1);
    var cr2 = Math.min(Math.abs(tf(wy + 0.23, wx + 0.61, 8, 2) * 2 - 1) * 9, 1);
    return clamp01(f * 0.50 + r1 * r1 * 0.24 + cr * cr2 * 0.26);
  }

  function mottlingAt(u, v) {
    return clamp01(tf(u + 0.37, v + 0.19, 3, 4));
  }

  function buildDetailRGBA(size) {
    var sz = (size === 64 || size === 128 || size === 256 || size === 512) ? size : 256;
    var data = new Uint8Array(sz * sz * 4);
    var inv = 1 / sz;
    var scale = sz * 0.5 * 0.08;

    // S1 (D2 Claude): alturas uma vez em Float32Array; gradiente sai
    // dos vizinhos (wrap = tileavel) em vez de 5x heightAt por texel.
    var alturas = new Float32Array(sz * sz);
    for (var y0 = 0; y0 < sz; y0++)
      for (var x0 = 0; x0 < sz; x0++)
        alturas[y0 * sz + x0] = heightAt(x0 * inv, y0 * inv);
    for (var y = 0; y < sz; y++) {
      var v = y * inv;
      for (var x = 0; x < sz; x++) {
        var u = x * inv;
        var h = alturas[y * sz + x];
        var gx = (alturas[y * sz + wrap(x + 1, sz)]
          - alturas[y * sz + wrap(x - 1, sz)]) * scale;
        var gy = (alturas[wrap(y + 1, sz) * sz + x]
          - alturas[wrap(y - 1, sz) * sz + x]) * scale;
        if (gx < -1) gx = -1; else if (gx > 1) gx = 1;
        if (gy < -1) gy = -1; else if (gy > 1) gy = 1;
        var idx = (y * sz + x) * 4;
        data[idx] = Math.round((-gx * 0.5 + 0.5) * 255);
        data[idx + 1] = Math.round((-gy * 0.5 + 0.5) * 255);
        data[idx + 2] = Math.round(h * 255);
        data[idx + 3] = Math.round(mottlingAt(u, v) * 255);
      }
    }
    return data;
  }

  var TalaroaDetailTex = {
    buildDetailRGBA: buildDetailRGBA,
    heightAt: heightAt,
    mottlingAt: mottlingAt
  };

  if (typeof globalThis !== 'undefined') {
    globalThis.TalaroaDetailTex = TalaroaDetailTex;
  }
})();
