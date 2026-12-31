/* RULLIN · pulizia delle quote (30/12/2026)
   L'altimetro del ciclocomputer fa scalini falsi: si assesta nei primi metri, alla fine, o dopo una sosta. Diventano rampe che non esistono.
   Qui si correggono solo gli scalini corti e isolati: un tratto di 30-40 m molto più ripido della strada prima e dopo. Salite vere, muri lunghi e sottopassi non si toccano.
   raw = [[metri, lat, lon, quota], ...] ogni 10 m circa. Restituisce una copia; l'originale resta com'è. */
(function(){
  'use strict';
  function pulisci(raw){
    var n = raw.length, out = raw.map(function(p){ return p.slice(); }), D = raw.map(function(p){ return p[0]; }), E = raw.map(function(p){ return p[3]; }), L = n ? D[n - 1] : 0, fatti = [];
    if (n < 40 || L < 600) return { raw: out, fatti: fatti };
    var q = function(x){ x = Math.max(0, Math.min(L, x)); var a = 0, b = n - 2; while (a < b) { var m = (a + b + 1) >> 1; if (D[m] <= x) a = m; else b = m - 1; } return E[a] + (E[a + 1] - E[a]) * (x - D[a]) / ((D[a + 1] - D[a]) || 1); };
    var pend = function(a, b){ return (q(b) - q(a)) / (b - a) * 100; };
    var tra = function(a, b, f){ for (var i = 0; i < n; i++) if (D[i] >= a && D[i] <= b) E[i] = f(D[i]); };
    // 1) partenza e arrivo: i primi e gli ultimi 60 m seguono la pendenza dei 200 m vicini, se se ne staccano di oltre il 3%
    [[0, 60, 260, 1], [L, L - 60, L - 260, -1]].forEach(function(z){ var picco = 0, g = pend(Math.min(z[1], z[2]), Math.max(z[1], z[2]));
      for (var x = 0; x <= 40; x += 10) { var a = z[0] + z[3] * x, b = a + z[3] * 20; picco = Math.max(picco, Math.abs(pend(Math.min(a, b), Math.max(a, b)) - g)); }
      if (picco > 3) { var q0 = q(z[1]); tra(Math.min(z[0], z[1]), Math.max(z[0], z[1]), function(d){ return q0 + (d - z[1]) * g / 100; }); fatti.push([Math.round(z[0]), Math.round(picco)]); } });
    // 2) scalini in mezzo: 30 m oltre il 12% più ripidi dei 100 m prima e dopo; si spalmano su 150 m
    for (var k = 0; k < 400; k++) { var best = 0, bx = 0; for (var i = 0; i < n; i++) { var c = D[i]; if (c < 160 || c > L - 160) continue;
        var g0 = pend(c - 15, c + 15); if (Math.abs(g0) < 12) continue; var p = pend(c - 125, c - 25), s = pend(c + 25, c + 125), lo = Math.min(p, s), hi = Math.max(p, s), e = g0 > hi ? g0 - hi : g0 < lo ? lo - g0 : 0; if (e > best) { best = e; bx = c; } }
      if (best <= 12) break; var A = bx - 75, B = bx + 75, qa = q(A), qb = q(B); tra(A, B, function(d){ return qa + (qb - qa) * (d - A) / (B - A); }); fatti.push([Math.round(bx), Math.round(best)]); }
    for (var j = 0; j < n; j++) out[j][3] = Math.round(E[j] * 100) / 100;
    return { raw: out, fatti: fatti };
  }
  var api = { pulisci: pulisci }; if (typeof window !== 'undefined') window.CicloQuote = api; if (typeof module !== 'undefined') module.exports = api;
})();
