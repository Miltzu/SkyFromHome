// Taivaanmekaniikka: Aurinko, Kuu, tähtiaika ja kohteen korkeus. Kulmat asteina, aika millisekunteina (UTC).
const Astro = (() => {
  const R = Math.PI / 180, S = d => Math.sin(d * R), C = d => Math.cos(d * R);
  const mod = (x, n) => ((x % n) + n) % n;
  const days = ms => ms / 864e5 + 2440587.5 - 2451545;           // vrk epookista J2000
  const gmst = ms => mod(280.46061837 + 360.98564736629 * days(ms), 360);
  const ecl = (lam, beta, d) => {                                  // ekliptika -> ekvaattori
    const e = 23.439 - 4e-7 * d;
    return {
      ra: mod(Math.atan2(S(lam) * C(e) - Math.tan(beta * R) * S(e), C(lam)) / R, 360),
      dec: Math.asin(S(beta) * C(e) + C(beta) * S(e) * S(lam)) / R
    };
  };
  const sun = ms => {
    const d = days(ms), g = 357.528 + .9856003 * d;
    return ecl(280.46 + .9856474 * d + 1.915 * S(g) + .02 * S(2 * g), 0, d);
  };
  const moon = ms => {
    const d = days(ms), T = d / 36525;
    const lam = 218.32 + 481267.881 * T + 6.29 * S(135 + 477198.87 * T) - 1.27 * S(259.3 - 413335.36 * T)
      + .66 * S(235.7 + 890534.22 * T) + .21 * S(269.9 + 954397.74 * T) - .19 * S(357.5 + 35999.05 * T) - .11 * S(186.5 + 966404.03 * T);
    const beta = 5.13 * S(93.3 + 483202.02 * T) + .28 * S(228.2 + 960400.89 * T) - .28 * S(318.3 + 6003.15 * T) - .17 * S(217.6 - 407332.21 * T);
    return ecl(lam, beta, d);
  };
  const precess = (p, ms) => {                                     // J2000 -> tämä päivä
    const y = days(ms) / 365.25;
    return { ra: mod(p.ra + (.0128123 + .0055675 * S(p.ra) * Math.tan(p.dec * R)) * y, 360), dec: p.dec + .0055675 * C(p.ra) * y };
  };
  const valissa = (q, t) => {                                      // liikkuvan kohteen paikka taulukon [{t, ra, dec}] välistä, neljän pisteen Lagrange
    const c = Math.min(Math.max(t, q[0].t), q[q.length - 1].t), n = Math.min(4, q.length); let i = 0; while (i < q.length - 2 && c > q[i + 1].t) i++;
    const k = Math.min(Math.max(0, i - 1), q.length - n), r0 = q[i].ra; let ra = 0, dec = 0;
    for (let a = k; a < k + n; a++) { let w = 1; for (let b = k; b < k + n; b++) if (b !== a) w *= (c - q[b].t) / (q[a].t - q[b].t); ra += w * (mod(q[a].ra - r0 + 180, 360) - 180); dec += w * q[a].dec; }
    return { ra: mod(r0 + ra, 360), dec };
  };
  const jnow = (p, ms) => {                                        // J2000 -> tämän päivän koordinaatisto tarkasti (IAU 1976), teleskoopin ohjaukseen
    const T = days(ms) / 36525, z1 = (2306.2181 * T + .30188 * T * T + .017998 * T ** 3) / 3600, z2 = (2306.2181 * T + 1.09468 * T * T + .018203 * T ** 3) / 3600, t = (2004.3109 * T - .42665 * T * T - .041833 * T ** 3) / 3600;
    const A = C(p.dec) * S(p.ra + z1), B = C(t) * C(p.dec) * C(p.ra + z1) - S(t) * S(p.dec), D = S(t) * C(p.dec) * C(p.ra + z1) + C(t) * S(p.dec);
    return { ra: mod(Math.atan2(A, B) / R + z2, 360), dec: Math.asin(D) / R };
  };
  const altaz = (p, ms, lat, lon) => {
    const H = gmst(ms) + lon - p.ra;
    const alt = Math.asin(S(lat) * S(p.dec) + C(lat) * C(p.dec) * C(H)) / R;
    const az = mod(Math.atan2(-C(p.dec) * S(H), S(p.dec) * C(lat) - C(p.dec) * S(lat) * C(H)) / R, 360);
    return { alt, az };
  };
  const sep = (a, b) => Math.acos(Math.min(1, Math.max(-1, S(a.dec) * S(b.dec) + C(a.dec) * C(b.dec) * C(a.ra - b.ra)))) / R;
  const lit = ms => (1 - C(sep(sun(ms), moon(ms)))) / 2;           // Kuun valaistu osuus 0..1
  const under = (p, ms) => ({ lat: p.dec, lon: mod(p.ra - gmst(ms) + 180, 360) - 180 }); // piste, jossa kohde on zeniitissä
  const hms = s => { const [h, m, x = 0] = s.split(':').map(Number); return 15 * (h + m / 60 + x / 3600); };
  const dms = s => { const n = s[0] === '-', [d, m, x = 0] = s.slice(1).split(':').map(Number), v = d + m / 60 + x / 3600; return n ? -v : v; };
  return { R, mod, gmst, sun, moon, precess, jnow, valissa, altaz, sep, lit, under, hms, dms };
})();
if (typeof module !== 'undefined') module.exports = Astro;
