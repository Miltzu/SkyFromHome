// Laukaisut ja satelliitit: missä kohde on, ja näkyykö se paikalta. Kulmat asteina, korkeus kilometreinä.
const Lennot = (() => {
  const R = Math.PI / 180, S = d => Math.sin(d * R), C = d => Math.cos(d * R), RE = 6371, MU = 398600.4418, AE = 6378.137, J2 = 1.08262668e-3, mod = (x, n) => ((x % n) + n) % n;
  const NOUSU = 540, SEURANTA = 190 * 60e3, ALARAJA = 10, HAMARA = -6;
  const suunta = (la, lo, la2, lo2) => mod(Math.atan2(S(lo2 - lo) * C(la2), C(la) * S(la2) - S(la) * C(la2) * C(lo2 - lo)) / R, 360);

  // Laukaisun arvioitu rata: nousu 9 minuutissa, sitten ympyrärata annetussa korkeudessa ja kaltevuudessa.
  // e: { t, pad: [lat, lon], inc, km, etela } - etela = lähtö kaakkoon tai etelään
  const laukaisu = e => {
    const [la, lo] = e.pad, k = Math.min(1, Math.max(-1, C(e.inc) / C(la))), a = Math.asin(k) / R, az = e.etela ? 180 - a : a, T0 = Date.parse(e.t), KM = e.km || 290, KIERTO = 2 * Math.PI * Math.sqrt((RE + KM) ** 3 / MU);
    return t => {
      const s = (t - T0) / 1000; if (s < 0 || t > T0 + SEURANTA) return null;
      const u = Math.min(1, s / NOUSU), th = s < NOUSU ? 15 * u * u : 15 + (s - NOUSU) * 360 / KIERTO, h = KM * Math.min(1, 1.6 * u - .6 * u * u);
      const lat = Math.asin(S(la) * C(th) + C(la) * S(th) * C(az)) / R, dl = Math.atan2(S(az) * S(th) * C(la), C(th) - S(la) * S(lat)) / R;
      return { lat, lon: mod(lo + dl - s * 360.9856 / 86400 + 180, 360) - 180, h };
    };
  };
  // Satelliitti ratatiedoista (CelesTrak GP). Kepler ja J2:n hidas kiertymä riittävät muutamaksi vuorokaudeksi.
  // e.gp: [epookki ms, kierrosta/vrk, eksentrisyys, kaltevuus, nouseva solmu, perigeum, keskianomalia, muutos kierrosta/vrk²]
  const satelliitti = e => {
    const [ep, n0, ec, inc, om, w, M, nd] = e.gp, n = n0 * 2 * Math.PI / 86400, a1 = Math.cbrt(MU / (n * n)), c = 1.5 * J2 * (AE / a1) ** 2 / (1 - ec * ec) ** 1.5 * (3 * C(inc) ** 2 - 1) / 2, a = a1 * (1 - c / 3), p = a * (1 - ec * ec), f = 1.5 * J2 * (AE / p) ** 2 * n0 * 360;
    return t => {
      const d = (t - ep) / 864e5, O = om - f * C(inc) * d, W = w + f * (2 - 2.5 * S(inc) ** 2) * d, m = mod(M + (n0 * d + nd * d * d) * 360, 360) * R;
      let E = m; for (let i = 0; i < 4; i++) E = m + ec * Math.sin(E); const v = 2 * Math.atan2(Math.sqrt(1 + ec) * Math.sin(E / 2), Math.sqrt(1 - ec) * Math.cos(E / 2)) / R, u = W + v, r = a * (1 - 2 / 3 * nd * d / n0) * (1 - ec * Math.cos(E));
      const x = C(O) * C(u) - S(O) * S(u) * C(inc), y = S(O) * C(u) + C(O) * S(u) * C(inc), z = S(u) * S(inc);
      return { lat: Math.asin(z) / R, lon: mod(Math.atan2(y, x) / R - Astro.gmst(t) + 180, 360) - 180, h: r - RE };
    };
  };
  const rata = e => e.gp ? satelliitti(e) : e.inc != null && e.t ? laukaisu(e) : () => null;
  const kulma = (q, la, lo) => { const c = S(la) * S(q.lat) + C(la) * C(q.lat) * C(q.lon - lo), g = Math.acos(Math.min(1, Math.max(-1, c))); return { alt: Math.atan2(Math.cos(g) - RE / (RE + q.h), Math.sin(g)) / R, az: suunta(la, lo, q.lat, q.lon) }; };
  const valossa = (q, t) => { const s = Astro.under(Astro.sun(t), t), c = S(q.lat) * S(s.lat) + C(q.lat) * C(s.lat) * C(q.lon - s.lon); return c > 0 || (RE + q.h) * Math.sqrt(1 - c * c) > RE + 15; };
  // Näkyvät ylilennot aikaväliltä: korkeus vähintään 10°, kohde auringonvalossa ja taivas vähintään hämärä
  const ylilennot = (e, la, lo, a, b) => {
    const f = rata(e), out = []; let cur = null, max = -90, pimea = false, ylla = false, valo = false;
    for (let t = a, dt = 15e3; t <= b; t += dt) {
      const q = f(t); let hyva = false; dt = 15e3;
      if (q) { const k = kulma(q, la, lo); if (k.alt > max) max = k.alt; if (k.alt < -25 && e.gp) dt = 9e4;
        if (k.alt >= ALARAJA) { ylla = true; const p = Astro.altaz(Astro.sun(t), t, la, lo).alt < HAMARA, v = valossa(q, t); if (p) pimea = true; if (p && v) valo = true; hyva = p && v; if (hyva) { if (!cur) cur = { a: t, az: k.az, top: { t, ...k } }; if (k.alt > cur.top.alt) cur.top = { t, ...k }; cur.b = t; cur.az2 = k.az; } } }
      if (!hyva && cur) { if (cur.b > cur.a) out.push(cur); cur = null; }
    }
    if (cur && cur.b > cur.a) out.push(cur); return { lista: out, max, ylla, pimea, valo };
  };
  // Alueen säde asteina, jolta kohde näkyy vähintään 10° korkeudella
  const nakoala = h => Math.max(0, Math.acos(RE * C(ALARAJA) / (RE + h)) / R - ALARAJA);
  // Launch Library 2 -> ilmiölistan rivit. Sama tulkinta sekä päivitysajossa että selaimessa.
  const RYHMAT = { 2: 70, 5: 43, 6: 43, 7: 53, 8: 53, 9: 53, 10: 53.2, 11: 53, 12: 43, 15: 70, 17: 97.6 };          // Starlink-ryhmän radan kaltevuus
  const PAIKAT = [[/Vandenberg|Complex 4E/, "Vandenberg, Kalifornia"], [/Canaveral|Kennedy/, "Cape Canaveral, Florida"], [/Starbase|Boca/, "Starbase, Texas"], [/Mahia/, "Mahia, Uusi-Seelanti"], [/Guiana|Kourou/, "Kourou, Ranskan Guayana"], [/Baikonur/, "Baikonur, Kazakstan"], [/Plesetsk/, "Plesetsk, Venäjä"], [/Vostochny/, "Vostotšnyi, Venäjä"], [/And[øo]ya/, "Andøya, Norja"], [/Esrange/, "Esrange, Ruotsi"], [/SaxaVord/, "SaxaVord, Shetland"], [/Jiuquan/, "Jiuquan, Kiina"], [/Xichang/, "Xichang, Kiina"], [/Taiyuan/, "Taiyuan, Kiina"], [/Wenchang|Hainan/, "Wenchang, Kiina"], [/Haiyang/, "Haiyang, Kiina"], [/Tanegashima/, "Tanegashima, Japani"], [/Satish|Sriharikota/, "Sriharikota, Intia"], [/Wallops/, "Wallops, Virginia"]];
  const radat = (nimi, orbit, lat, ryhmat = {}) => {
    const g = /Starlink Group (\d+)-/.exec(nimi)?.[1]; if (g) { const i = ryhmat[g] ?? RYHMAT[g]; return i ? [i, 290] : null; }
    if (orbit === "ISS" || /Crew-\d|CRS|Cygnus|Progress MS|Soyuz MS|Axiom|Starliner|HTV/.test(nimi)) return [51.6, 210]; if (/Shenzhou|Tianzhou/.test(nimi)) return [41.5, 300];
    if (/Transporter|SSO/.test(nimi) || orbit === "SSO" || orbit === "PO") return [97.6, 560]; if (/Amazon Leo|Kuiper/.test(nimi)) return [51.9, 450]; if (/OneWeb/.test(nimi)) return [87.9, 450];
    return ["GTO", "GEO"].includes(orbit) ? [Math.max(6, Math.abs(lat)), 200] : null;
  };
  const tulkitse = (json, nyt, ryhmat) => (json.results ?? []).filter(l => { const t = Date.parse(l.net); return l.pad && Number.isFinite(t) && t > nyt - SEURANTA && t < nyt + 10 * 864e5 && (l.net_precision?.id ?? 9) <= 5 && ![3, 4, 7].includes(l.status?.id); }).map(l => {
    const [raketti, ...osat] = l.name.split(" | "), nimi = osat.join(" | ") || raketti, lat = +l.pad.latitude, lon = +l.pad.longitude, sijainti = l.pad.location?.name + " " + l.pad.name, r = radat(l.name, l.mission?.orbit?.abbrev, lat, ryhmat);
    const etela = !!r && (/Vandenberg|Complex 4E/.test(sijainti) || (r[0] > 90 && !/Guiana|Kourou|Baikonur|Plesetsk|Vostochny|And[øo]ya|Esrange|SaxaVord/.test(sijainti)) || (r[0] < 45 && /Canaveral|Kennedy/.test(sijainti)));
    return { id: "l" + l.id.slice(0, 8), k: "len", n: /Unknown Payload/.test(nimi) ? "Tuntematon hyötykuorma" : nimi, h: raketti.replace(" Block 5", "") + (l.launch_service_provider?.name && !/^(China A|Russian)/.test(l.launch_service_provider.name) ? ", " + l.launch_service_provider.name : ""), c: PAIKAT.find(p => p[0].test(sijainti))?.[1] ?? l.pad.location?.name ?? "", t: l.net, ...(l.window_end && l.window_end !== l.net ? { t2: l.window_end } : {}), tarkka: (l.net_precision?.id ?? 9) <= 2, pad: [lat, lon], inc: r ? r[0] : null, ...(r ? { km: r[1], etela } : {}) };
  });
  // Avaruusmeduusa (space jellyfish): raketin suihku laajenee ohuessa ilmassa ja osuu auringonvaloon, vaikka katsojalla on jo hämärää.
  // Nousu on tyypillinen Falcon 9: sekuntia lähdöstä, korkeus km, matka maan pinnalla km. Muut raketit eroavat tästä jonkin verran.
  const PROFIILI = [[0, 0, 0], [60, 8, 2], [90, 22, 12], [120, 42, 38], [150, 66, 85], [180, 90, 155], [240, 122, 330], [300, 143, 545], [360, 156, 810], [420, 163, 1120], [480, 166, 1480], [525, 167, 1790]], PALO = 525;
  const TYYPILLINEN = [[/Vandenberg/, 180], [/Canaveral/, 65], [/Starbase/, 95], [/Wallops/, 115], [/Kourou/, 25], [/Mahia/, 150], [/Baikonur/, 60], [/Plesetsk/, 25], [/Vostot/, 20], [/Andøya|Esrange|SaxaVord/, 350], [/Tanegashima|Xichang|Wenchang/, 110], [/Kiina/, 185], [/Intia/, 140]]; // atsimuutti, kun rataa ei ole kerrottu
  const SIVU = .45; // kun lentosuuntaa ei ole kerrottu, tavallisesta poikkeava suunta on vain heikko mahdollisuus
  const pehmea = (a, b, x) => { const u = Math.min(1, Math.max(0, (x - a) / (b - a))); return u * u * (3 - 2 * u); };
  const suunnat = e => { if (e.inc != null) { const a = Math.asin(Math.min(1, Math.max(-1, C(e.inc) / C(e.pad[0])))) / R; return [e.etela ? 180 - a : a]; } const a = TYYPILLINEN.find(q => q[0].test(e.c))?.[1] ?? 90; return [a - 35, a, a + 35]; };
  const nousu = (e, s, az = suunnat(e)[e.inc != null ? 0 : 1]) => {
    if (s < 0 || s > PALO) return null; const i = Math.max(1, PROFIILI.findIndex(p => p[0] >= s)), [a, b] = [PROFIILI[i - 1], PROFIILI[i]], f = (s - a[0]) / (b[0] - a[0]), h = a[1] + (b[1] - a[1]) * f, th = (a[2] + (b[2] - a[2]) * f) / RE / R, [la, lo] = e.pad;
    const lat = Math.asin(S(la) * C(th) + C(la) * S(th) * C(az)) / R; return { lat, lon: mod(lo + Math.atan2(S(az) * S(th) * C(la), C(th) - S(la) * S(lat)) / R + 180, 360) - 180, h };
  };
  const loisto = h => pehmea(55, 105, h); // suihku alkaa levitä kunnolla vasta ohuessa ilmassa
  // Kuinka suuri osa suihkusta on valossa: raketti itse, tai vain yli sata kilometriä leviävän suihkun yläosa
  const valo = (q, t) => { if (valossa(q, t)) return 1; const s = Astro.under(Astro.sun(t), t), c = S(q.lat) * S(s.lat) + C(q.lat) * C(s.lat) * C(q.lon - s.lon), n = Math.sqrt(1 - c * c); return .75 * pehmea(0, 1, 1 - (RE + 15 - (RE + q.h) * n) / (n * 65 * loisto(q.h) + 1e-6)); };
  // Laukaisun auringossa olevat nousun hetket, kun lähtö on hetkellä T
  const meduusa = (e, T = Date.parse(e.t)) => {
    const P = [], S0 = Astro.under(Astro.sun(T + 25e4), T + 25e4); const S3 = suunnat(e); for (const [i, az] of S3.entries()) for (let s = 140; s <= PALO; s += 28) { const q = nousu(e, s, az), t = T + s * 1e3, v = loisto(q.h) * valo(q, t) * (S3.length > 1 && i !== 1 ? SIVU : 1); if (v > .02) P.push({ ...q, t, w: v }); }
    return { P, T, aur: S0, padAlt: Astro.altaz(Astro.sun(T), T, e.pad[0], e.pad[1]).alt };
  };
  const pimeys = a => 1 - pehmea(-9, -3, a), nousuKulma = a => pehmea(2, 15, a);
  // Arvio yhdestä paikasta 0–1: kuinka tummaa siellä on ja kuinka korkealla valaistu suihku käy. Sama kaava on pallon varjostimessa.
  const meduusaPaikassa = (M, la, lo) => {
    const d = pimeys(Math.asin(S(la) * S(M.aur.lat) + C(la) * C(M.aur.lat) * C(lo - M.aur.lon)) / R); let arvo = 0, top = null, a = null, b = null; if (d <= 0) return { arvo: 0 };
    for (const q of M.P) { const k = kulma(q, la, lo), v = q.w * nousuKulma(k.alt) * d; if (v > arvo) { arvo = v; top = { t: q.t, ...k }; } if (v > .1) { a = Math.min(a ?? q.t, q.t); b = Math.max(b ?? q.t, q.t); } } return { arvo, top, a, b };
  };
  const meduusaMax = M => { let m = 0; for (const q of M.P) for (let k = 0; k < 360; k += 45) for (const d of [.5, 3, 6, 9]) { const la = Math.asin(Math.max(-1, Math.min(1, S(q.lat) * C(d) + C(q.lat) * S(d) * C(k)))) / R, lo = q.lon + Math.atan2(S(k) * S(d) * C(q.lat), C(d) - S(q.lat) * S(la)) / R; m = Math.max(m, meduusaPaikassa(M, la, lo).arvo); } return m; };
  const HYVA = .5, HEIKKO = .15;
  // Koko laukaisun arvio, myös laukaisuikkunan muille hetkille, koska lähtö siirtyy usein
  const meduusaArvio = e => {
    if (e.gp || !e.t || !e.tarkka) return null; const M = meduusa(e), max = meduusaMax(M), T2 = Math.min(Date.parse(e.t2 ?? e.t), M.T + 6 * 36e5), sopii = []; let par = { max, T: M.T };
    for (let T = M.T; T <= T2; T += 6e5) { const m = T === M.T ? max : meduusaMax(meduusa(e, T)); if (m > par.max + .02) par = { max: m, T }; if (m >= HYVA) sopii.push(T); }
    return { ...M, max, suuntaTiedossa: e.inc != null, taso: max >= HYVA ? 2 : max >= HEIKKO ? 1 : 0, syy: max >= HEIKKO ? null : M.padAlt > -4 ? "paiva" : "yo", paras: par, ikkuna: sopii.length ? [sopii[0], sopii.at(-1)] : null };
  };
  return { rata, ylilennot, kulma, nakoala, tulkitse, nousu, meduusa, meduusaPaikassa, meduusaArvio, loisto, valo, suunnat, PALO, HYVA, HEIKKO, RYHMAT, ALARAJA, HAMARA, SEURANTA };
})();
if (typeof module !== "undefined") module.exports = Lennot;
