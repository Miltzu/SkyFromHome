// Auringonpimennys valitulta paikalta: Auringon ja Kuun kiekkojen etäisyys havaitsijasta katsottuna, Maa ellipsoidina.
const Pimennys = (() => {
  const R = Math.PI / 180, MIN = 6e4, KUU = .2725076, AUR = 109.1223, UMBRA = .272281 / KUU, F = 1 / 298.257, vek = (lo, la, d = 1) => [d * Math.cos(la * R) * Math.cos(lo * R), d * Math.cos(la * R) * Math.sin(lo * R), d * Math.sin(la * R)], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], pit = a => Math.hypot(a[0], a[1], a[2]);
  const arvo = (q, j, x, kulma) => { // neljän pisteen Lagrange, pituuskulma 360 asteen yli
    const i = Math.min(Math.max(Math.floor(x) - 1, 0), q.length - 4), r0 = q[i][j]; let v = 0; for (let a = i; a < i + 4; a++) { let w = 1; for (let b = i; b < i + 4; b++) if (b !== a) w *= (x - b) / (a - b); v += w * (kulma ? ((q[a][j] - r0 + 540) % 360 + 360) % 360 - 180 : q[a][j]); } return kulma ? r0 + v : v;
  };
  const taivas = (p, t) => { const x = Math.min(Math.max((t - p.t0) / 18e5, 0), p.kuu.length - 1); return { m: vek(arvo(p.kuu, 0, x, true), arvo(p.kuu, 1, x), arvo(p.kuu, 2, x)), s: vek(arvo(p.aur, 0, x, true), arvo(p.aur, 1, x), p.ad) }; };
  const maa = (la, lo) => { const C = 1 / Math.sqrt(Math.cos(la * R) ** 2 + (1 - F) ** 2 * Math.sin(la * R) ** 2); return [C * Math.cos(la * R) * Math.cos(lo * R), C * Math.cos(la * R) * Math.sin(lo * R), (1 - F) ** 2 * C * Math.sin(la * R)]; };
  const tila = (p, t, la, lo) => { // yhden hetken tilanne: a ja b ovat Auringon ja Kuun näennäiset säteet, d kiekkojen väli, kaikki asteina
    const { m, s } = taivas(p, t), O = maa(la, lo), M = m.map((x, i) => x - O[i]), S = s.map((x, i) => x - O[i]), dm = pit(M), ds = pit(S), u = vek(lo, la), i = [-Math.sin(lo * R), Math.cos(lo * R), 0], n = [-Math.sin(la * R) * Math.cos(lo * R), -Math.sin(la * R) * Math.sin(lo * R), Math.cos(la * R)];
    const a = Math.asin(AUR / ds) / R, b = Math.asin(KUU / dm) / R, x = [M[1] * S[2] - M[2] * S[1], M[2] * S[0] - M[0] * S[2], M[0] * S[1] - M[1] * S[0]], d = Math.atan2(pit(x), dot(M, S)) / R, alt = Math.asin(dot(S, u) / ds) / R;
    const kohti = [dot(M, u) / dm - dot(S, u) / ds, dot(M, i) / dm - dot(S, i) / ds, dot(M, n) / dm - dot(S, n) / ds], az = Math.atan2(dot(S, i), dot(S, n)); // Kuun suunta Auringosta: ylös ja oikealle taivaalla
    return { a, b, d, alt, az: ((az / R) % 360 + 360) % 360, suuruus: Math.max(0, (a + b - d) / (2 * a)), peitto: peitto(a, b, d), ylos: kohti[0] / R / Math.max(.02, Math.cos(alt * R)), oik: (kohti[1] * Math.cos(az) - kohti[2] * Math.sin(az)) / R };
  };
  const peitto = (a, b, d) => { if (d >= a + b) return 0; if (d <= b - a) return 1; if (d <= a - b) return (b / a) ** 2; const x = (d * d + a * a - b * b) / (2 * d), y = Math.sqrt(Math.max(0, a * a - x * x)); return (a * a * Math.acos(x / a) + b * b * Math.acos((d - x) / b) - d * y) / (Math.PI * a * a); };
  const HOR = -.83; // Aurinko on näkyvissä, kun sen yläreuna on horisontin yläpuolella
  const paikalla = (p, la, lo) => { // koko pimennys yhdeltä paikalta
    const A = p.t0, B = p.t0 + (p.kuu.length - 1) * 18e5, f = t => { const q = tila(p, t, la, lo); return q.a + q.b - q.d; }, raja = (x, y, g) => { const plus = g(x) > 0; for (let i = 0; i < 30; i++) { const m = (x + y) / 2; if ((g(m) > 0) === plus) x = m; else y = m; } return (x + y) / 2; };
    let t1 = null, t4 = null, huippu = null, paras = -9; for (let t = A; t <= B; t += 2 * MIN) { const v = f(t); if (v > paras) { paras = v; huippu = t; } } for (let s = MIN; s > 500; s /= 2) for (const x of [huippu - s, huippu + s]) if (f(x) > paras) { paras = f(x); huippu = x; }
    if (paras <= 0) return { nakyy: false, osuu: false }; t1 = raja(huippu, A, f); t4 = raja(huippu, B, f);
    const c = t => { const q = tila(p, t, la, lo); return Math.abs(q.a - q.b * UMBRA) - q.d; }; // pienempi säde, koska valo pääsee Kuun reunan laaksoista (Espenak)
    let t2 = null, t3 = null; if (c(huippu) > 0) { t2 = raja(huippu, t1, c); t3 = raja(huippu, t4, c); }
    let alku = null, loppu = null, suurin = null; for (let t = t1; t <= t4 + 1; t += (t4 - t1) / 240) { const q = tila(p, t, la, lo); if (q.alt < HOR) continue; alku ??= t; loppu = t; if (!suurin || q.peitto > suurin.peitto) suurin = { ...q, t }; } if (tila(p, huippu, la, lo).alt >= HOR) suurin = { ...tila(p, huippu, la, lo), t: huippu };
    return { osuu: true, nakyy: !!suurin && suurin.peitto > .001, t1, t2, t3, t4, huippu, alku, loppu, suurin, keski: t2 !== null && tila(p, huippu, la, lo).alt >= HOR ? (tila(p, huippu, la, lo).b >= tila(p, huippu, la, lo).a ? "total" : "annular") : null };
  };
  const akseli = (p, t) => { // Kuun varjon keskikohta Maan pinnalla, tai null
    const { m, s } = taivas(p, t), k = 1 / (1 - F), M = [m[0], m[1], m[2] * k], v = [m[0] - s[0], m[1] - s[1], (m[2] - s[2]) * k], a = dot(v, v), b = dot(M, v), D = b * b - a * (dot(M, M) - 1); if (D < 0) return null; const q = (-b - Math.sqrt(D)) / a, P = M.map((x, i) => x + q * v[i]); return { lat: Math.atan2(P[2], Math.hypot(P[0], P[1]) * (1 - F)) / R, lon: Math.atan2(P[1], P[0]) / R };
  };
  const syvin = (p, t) => { // varjon keskikohta tai sitä lähin kohta Maan reunalla
    const q = akseli(p, t); if (q) return { ...q, keski: true }; const { m, s } = taivas(p, t), v = [m[0] - s[0], m[1] - s[1], m[2] - s[2]], l = pit(v), u = v.map(x => x / l), z = -dot(m, u), P = m.map((x, i) => x + z * u[i]), n = pit(P); return { lat: Math.asin(P[2] / n) / R, lon: Math.atan2(P[1], P[0]) / R, keski: false };
  };
  const rata = p => { const o = []; for (let t = p.t0; t <= p.t0 + (p.kuu.length - 1) * 18e5; t += MIN) { const q = akseli(p, t); if (q) o.push({ t, ...q }); } return o; };
  const kesto = p => { // milloin puolivarjo koskee Maata
    const osuu = t => { const { m, s } = taivas(p, t), v = [m[0] - s[0], m[1] - s[1], m[2] - s[2]], l = pit(v), u = v.map(x => x / l), z = -dot(m, u), P = m.map((x, i) => x + z * u[i]), r = KUU + z * Math.tan(Math.asin((AUR + KUU) / l)); return z > 0 && pit(P) < 1 + r; }; let a = null, b = null; for (let t = p.t0; t <= p.t0 + (p.kuu.length - 1) * 18e5; t += MIN) if (osuu(t)) { a ??= t; b = t; } return [a, b];
  };
  return { taivas, tila, paikalla, akseli, syvin, rata, kesto };
})();
if (typeof module !== "undefined") module.exports = Pimennys;
