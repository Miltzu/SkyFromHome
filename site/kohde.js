// Kohdenäkymä: kotitaivas, tähtikartta ja kameran kuvakenttä samassa stereografisessa projektiossa, sekä kopioitavat koordinaatit.
const Muoto = (() => {
  const p2 = n => String(n).padStart(2, "0"), osat = (v, d) => { const k = 10 ** d, t = Math.round(v * 3600 * k); return [Math.floor(t / 3600 / k), Math.floor(t / 60 / k) % 60, (t / k % 60).toFixed(d).padStart(d ? 3 + d : 2, "0")]; };
  // karkea: liikkuvan kohteen paikka kokonaisina sekunteina
  const ra = (x, m, karkea) => { if (m === "aste") return (((x % 360) + 360) % 360).toFixed(karkea ? 4 : 5); let [h, a, s] = osat((((x % 360) + 360) % 360) / 15, karkea ? 0 : 2); h %= 24; return m === "hms" ? `${p2(h)}h ${p2(a)}m ${s}s` : `${p2(h)}:${p2(a)}:${s}`; };
  const dec = (x, m, karkea) => { const e = x < 0 ? "-" : "+"; if (m === "aste") return e + Math.abs(x).toFixed(karkea ? 4 : 5); const [d, a, s] = osat(Math.abs(x), karkea ? 0 : 1); return m === "hms" ? `${e}${p2(d)}° ${p2(a)}' ${s}"` : `${e}${p2(d)}:${p2(a)}:${s}`; };
  return { ra, dec };
})();
const Kohdenakyma = A => {
  const { $, esc, num, calm } = A, R = Math.PI / 180, dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], unit = a => { const l = Math.hypot(...a) || 1; return a.map(x => x / l); }, vek = (ra, dec) => [Math.cos(dec * R) * Math.cos(ra * R), Math.cos(dec * R) * Math.sin(ra * R), Math.sin(dec * R)], add = (a, x, b, y) => [0, 1, 2].map(i => a[i] * x + b[i] * y);
  // kenno: [nimi, leveys mm, korkeus mm, pikseli µm]
  const KENNOT = [["IMX571, APS-C", 23.5, 15.7, 3.76], ["IMX455, täysi kenno", 36, 24, 3.76], ["IMX533, neliö", 11.3, 11.3, 3.76], ["IMX585", 11.2, 6.3, 2.9], ["IMX678", 7.7, 4.4, 2], ["Järjestelmäkamera, APS-C", 23.6, 15.6, 4.78], ["Järjestelmäkamera, täysi kenno", 36, 24, 4.35]];
  const cam = { mm: 1000, kenno: 0, kierto: 0, muoto: "kaksoispiste" }; try { Object.assign(cam, JSON.parse(localStorage.getItem("kohdemaapallo-kamera") || "{}")); } catch (e) {} if (!KENNOT[cam.kenno]) cam.kenno = 0;
  const muista = () => { try { localStorage.setItem("kohdemaapallo-kamera", JSON.stringify(cam)); } catch (e) {} };
  const cv = $("taivas2"), c2 = cv.getContext("2d"), dss = $("dss"), dss0 = $("dss0"); let auki = false, tila = "koti", fov = 95, keski = null, likainen = true, tahdet = null, kuvaAvain = "", kuvaFov = 0, kuvaP = null, ladataan = false;
  const kentta = () => { const k = KENNOT[cam.kenno]; return [2 * Math.atan(k[1] / 2 / cam.mm) / R, 2 * Math.atan(k[2] / 2 / cam.mm) / R, 206.265 * k[3] / cam.mm]; };
  const pura = () => { const s = atob(KARTTA.tahdet), n = s.length / 8; tahdet = { n, v: new Float32Array(n * 3), m: new Float32Array(n), b: new Float32Array(n) }; for (let i = 0; i < n; i++) { const q = k => s.charCodeAt(i * 8 + k), ra = (q(0) + q(1) * 256 + q(2) * 65536) / 0xFFFFFF * 360, de = (q(3) + q(4) * 256 + q(5) * 65536) / 0xFFFFFF * 180 - 90, v = vek(ra, de); tahdet.v.set(v, i * 3); tahdet.m[i] = q(6) / 25 - 1.6; tahdet.b[i] = q(7) / 80 - .5; } };
  const lataa = () => { if (tahdet || ladataan) return; ladataan = true; const s = document.createElement("script"); s.src = "tahtikartta.js"; s.onload = () => { pura(); likainen = true; }; document.body.append(s); };
  const paikka = (e, t) => A.at(e, t);                              // J2000
  const zen = t => { const [, la, lo] = A.place(), g = Astro.gmst(t) + lo; return unit(vek(g, la)); };
  const altaz = (v, t) => { const dec = Math.asin(v[2]) / R, ra = Math.atan2(v[1], v[0]) / R, [, la, lo] = A.place(); return Astro.altaz({ ra, dec }, t, la, lo); };
  const suuntaan = (alt, az, t) => { const u = zen(t), n = unit(add([0, 0, 1], 1, u, -u[2])), e = cross(n, u); return add(add(n, Math.cos(az * R) * Math.cos(alt * R), e, Math.sin(az * R) * Math.cos(alt * R)), 1, u, Math.sin(alt * R)); };
  const NOW = () => { // kuvan koko ja keskipiste; leveällä paneeli jää oikealle
    const w = cv.clientWidth, h = cv.clientHeight, lev = innerWidth >= 860, x = lev ? (w - 390) / 2 : w / 2; return { w, h, x, y: lev ? (h - 130) / 2 : h / 2, M: Math.min(lev ? w - 390 : w, lev ? h - 130 : h) };
  };
  const kohti = () => { // näkymän oletuskeskipiste
    const t = A.time(), p = paikka(A.cur(), t), v = vek(p.ra, p.dec); if (tila !== "koti") return v; const a = altaz(v, t); return fov < 45 ? v : suuntaan(Math.min(90 - fov * .28, Math.max(fov * .3, a.alt)), a.az, t);
  };
  const taivasVari = (a, k) => { const m = A.sky(a).match(/\d+/g).map(Number); return `rgb(${m.map(x => Math.round(x * k)).join()})`; };

  const piirra = () => {
    const N = NOW(), { w, h } = N; if (!w) return; const d = Math.min(devicePixelRatio || 1, 2); if (cv.width !== Math.round(w * d) || cv.height !== Math.round(h * d)) { cv.width = Math.round(w * d); cv.height = Math.round(h * d); }
    const t = A.time(), e = A.cur(), p = paikka(e, t), T = vek(p.ra, p.dec), K = keski || kohti(), Y = tila === "koti" ? zen(t) : [0, 0, 1], U = unit(add(Y, 1, K, -dot(Y, K))), O = cross(K, U), S = N.M / 2 / (2 * Math.tan(fov * R / 4));
    const pr = v => { const z = dot(v, K); if (z < -.75) return null; const k = 2 / (1 + z) * S; return [N.x + k * dot(v, O), N.y - k * dot(v, U)]; }, sis = q => q && q[0] > -40 && q[1] > -40 && q[0] < w + 40 && q[1] < h + 40;
    const auri = altaz(vek(...Object.values(Astro.sun(t))), t).alt, kuvaa = asetaKuva(e, p, N, S, pr); c2.setTransform(d, 0, 0, d, 0, 0); c2.clearRect(0, 0, w, h); c2.lineCap = "round"; c2.lineJoin = "round"; c2.textBaseline = "middle"; const F = (px, wt = 500) => { c2.font = `${wt} ${px}px "Familjen Grotesk",system-ui,sans-serif`; };
    let nakyvyys = 1; if (tila === "koti") { const g = c2.createLinearGradient(0, 0, 0, h), y0 = pr(suuntaan(0, altaz(K, t).az, t)), q = y0 ? Math.min(1, Math.max(.15, y0[1] / h)) : 1; g.addColorStop(0, taivasVari(auri, auri < -12 ? 1 : .62)); g.addColorStop(q, taivasVari(Math.min(14, auri + 3), auri < -12 ? 2.4 : 1.15)); c2.fillStyle = g; c2.fillRect(0, 0, w, h); nakyvyys = Math.min(1, Math.max(0, (-auri - 1) / 9)); }
    const kayta = [], teksti = (x, y, s, { px = 14, c = "#fff", wt = 500, dx = 0, pakko = false } = {}) => { F(px, wt); const l = c2.measureText(s).width; let X = dx ? (x + dx + l > (innerWidth >= 860 ? w - 380 : w - 6) ? x - dx - l : x + dx) : x - l / 2; if (!pakko && kayta.some(q => X < q[0] + q[2] + 6 && X + l + 6 > q[0] && Math.abs(y - q[1]) < px + 3)) return false; kayta.push([X, y, l]); c2.lineWidth = 3.5; c2.strokeStyle = "rgba(4,6,8,.75)"; c2.strokeText(s, X, y); c2.fillStyle = c; c2.fillText(s, X, y); return true; };
    const viiva = (a, b, dx = 0) => { if (a && b && Math.hypot(a[0] - b[0], a[1] - b[1]) < Math.max(w, h) * 1.6) { c2.moveTo(...a); c2.lineTo(...b); } };
    // koordinaattiverkko
    if (tila === "kartta" && fov < 70) { const st = [15, 10, 5, 2, 1, .5, .25].find(x => x < fov / 3) || .25, D = Math.asin(K[2]) / R, H = Math.atan2(K[1], K[0]) / R, rs = st / Math.max(.12, Math.cos(D * R)), rr = [90, 60, 30, 15, 10, 5, 2.5, 1.25, .5, .25].filter(x => x >= rs).at(-1) || rs; c2.strokeStyle = "rgba(160,190,205,.17)"; c2.lineWidth = 1; c2.beginPath();
      for (let k = Math.max(-90 + st, Math.ceil((D - fov) / st) * st); k <= Math.min(90 - st, D + fov); k += st) for (let i = -30; i < 30; i++) viiva(pr(vek(H + i * rr / 6, k)), pr(vek(H + (i + 1) * rr / 6, k)));
      for (let k = -6; k <= 6; k++) { const r0 = (Math.round(H / rr) + k) * rr; for (let i = -12; i < 12; i++) viiva(pr(vek(r0, Math.max(-90, Math.min(90, D + i * fov / 12)))), pr(vek(r0, Math.max(-90, Math.min(90, D + (i + 1) * fov / 12))))); } c2.stroke(); }
    // tähtikuviot ja nimet
    if (fov > 7) { c2.strokeStyle = `rgba(150,180,205,${.34 * nakyvyys})`; c2.lineWidth = 1.2; c2.beginPath(); const L = SKY.lines; for (let i = 0; i < L.length; i += 4) { const a = vek(L[i], L[i + 1]); if (dot(a, K) > Math.cos(Math.min(150, fov * 1.5) * R)) viiva(pr(a), pr(vek(L[i + 2], L[i + 3]))); } c2.stroke(); }
    // tähdet
    const raja = fov > 60 ? 5.4 : fov > 28 ? 6.4 : 8, kos = Math.cos(Math.min(120, fov * 1.3) * R), suuri = fov > 60 ? 1.02 : fov > 28 ? 1 : 1.15, vari = b => b < .1 ? "#c4d8ff" : b < .6 ? "#f5f7ff" : b < 1.1 ? "#fff0d6" : "#ffd3a3";
    if (!kuvaa) { const tee = (v, m, b) => { const q = pr(v); if (!sis(q)) return; const r = Math.max(.55, (raja + .8 - m) * .52 * suuri); c2.globalAlpha = Math.min(1, .45 + (raja - m) * .22) * nakyvyys; c2.fillStyle = vari(b); c2.beginPath(); c2.arc(q[0], q[1], r, 0, 7); c2.fill(); };
      if (nakyvyys > .02) if (tahdet) for (let i = 0; i < tahdet.n; i++) { if (tahdet.m[i] > raja) continue; const x = tahdet.v[i * 3], y = tahdet.v[i * 3 + 1], z = tahdet.v[i * 3 + 2]; if (x * K[0] + y * K[1] + z * K[2] > kos) tee([x, y, z], tahdet.m[i], tahdet.b[i]); } else for (let i = 0; i < SKY.stars.length; i += 4) tee(vek(SKY.stars[i], SKY.stars[i + 1]), SKY.stars[i + 2], SKY.stars[i + 3]); c2.globalAlpha = 1; }
    // maanpinta, ilmansuunnat ja oma esteraja
    if (tila === "koti") { const az0 = altaz(K, t).az, reuna = [], rj = []; for (let a = -125; a <= 125; a += 2.5) { reuna.push(pr(suuntaan(0, az0 + a, t))); rj.push(pr(suuntaan(A.raja(), az0 + a, t))); } const ok = reuna.filter(Boolean);
      if (ok.length > 2) { c2.beginPath(); ok.forEach((q, i) => i ? c2.lineTo(...q) : c2.moveTo(...q)); c2.lineTo(ok.at(-1)[0] + w * 3, h * 4); c2.lineTo(ok[0][0] - w * 3, h * 4); c2.closePath(); c2.fillStyle = "rgba(6,9,11,.93)"; c2.fill(); c2.strokeStyle = "rgba(255,255,255,.22)"; c2.lineWidth = 1; c2.stroke(); }
      c2.setLineDash([2, 7]); c2.strokeStyle = "rgba(255,255,255,.5)"; c2.beginPath(); for (let i = 1; i < rj.length; i++) viiva(rj[i - 1], rj[i]); c2.stroke(); c2.setLineDash([]); const lq = pr(suuntaan(A.raja(), az0 - fov * .3, t)); if (sis(lq)) teksti(lq[0], lq[1] - 11, "taivas auki yli " + A.raja() + "°", { px: 13, c: "#c9d4d9" });
      ["pohjoinen", "koillinen", "itä", "kaakko", "etelä", "lounas", "länsi", "luode"].forEach((n, i) => { const q = pr(suuntaan(-1, i * 45, t)); if (sis(q) && Math.abs(((i * 45 - az0 + 540) % 360) - 180) < 100) teksti(q[0], q[1] + 16, n, { px: i % 2 ? 14 : 16, c: i % 2 ? "#98a7b0" : "#f0f4f5" }); }); }
    // Kuu
    const mo = Astro.moon(t), mv = vek(mo.ra - (Astro.jnow({ ra: 0, dec: 0 }, t).ra + 180) % 360 + 180, mo.dec), mq = pr(mv); if (sis(mq) && dot(mv, K) > 0) { const r = Math.max(8, S * .26 * R); c2.fillStyle = "#e9ecec"; c2.beginPath(); c2.arc(mq[0], mq[1], r, 0, 7); c2.fill(); teksti(mq[0], mq[1], "Kuu, " + Math.round(Astro.lit(t) * 100) + " %", { dx: r + 8, c: "#dbe4e8" }); }
    // galaksit ja sumut
    if (tahdet && fov < 50 && tila !== "koti" || tahdet && fov < 30) { const mr = fov > 32 ? 8.2 : fov > 20 ? 9.4 : fov > 12 ? 10 : fov > 5 ? 11.4 : 12.3, ko = Math.cos(fov * R); let n = 0; for (const o of KARTTA.kohteet) { if (o[3] > mr) continue; const v = vek(o[1], o[2]); if (dot(v, K) < ko) continue; const q = pr(v); if (!sis(q) || n++ > 60) continue; const r = Math.max(4.5, S * o[4] / 120 * R), k = Math.max(.45, o[5] / o[4]); if (r > N.M) continue; if (!kuvaa) { c2.strokeStyle = o[6] ? "rgba(255,214,165,.75)" : "rgba(165,215,255,.7)"; c2.lineWidth = 1.3; c2.beginPath(); o[6] && r < 12 ? c2.ellipse(q[0], q[1], r, r * k, -.5, 0, 7) : c2.arc(q[0], q[1], r, 0, 7); c2.stroke(); } if (Math.hypot(q[0] - N.x, q[1] - N.y) > 34 || !e.found) teksti(q[0], q[1] - Math.min(r, 60) - 11, o[0], { px: 13, c: o[6] ? "#ffdcb0" : "#bfe0ff" }); } }
    if (fov > 12 && nakyvyys > .3 && tahdet) for (const n of KARTTA.nimet) { const v = vek(n[1], n[2]); if (dot(v, K) < Math.cos(Math.min(75, fov * .8) * R) || (tila === "koti" && altaz(v, t).alt < 4)) continue; const q = pr(v); if (sis(q)) teksti(q[0], q[1], n[0], { px: 14, c: "rgba(170,195,212,.85)" }); }
    // komeetan reitti
    if (e.tab && fov < 50) { c2.strokeStyle = "rgba(155,231,208,.7)"; c2.lineWidth = 1.5; c2.beginPath(); for (let i = 1; i < e.tab.length; i++) viiva(pr(vek(e.tab[i - 1].ra, e.tab[i - 1].dec)), pr(vek(e.tab[i].ra, e.tab[i].dec))); c2.stroke(); for (const r of e.tab) { const q = pr(vek(r.ra, r.dec)); if (!sis(q)) continue; c2.fillStyle = "#9be7d0"; c2.beginPath(); c2.arc(q[0], q[1], 2.5, 0, 7); c2.fill(); if (Math.hypot(q[0] - N.x, q[1] - N.y) > 40) teksti(q[0], q[1] + 14, A.dm(r.t + 1), { px: 13, c: "#bfeee0" }); } }
    // kuvakenttä
    const q = pr(T); if (tila !== "koti" && q) { const k = kentta(), a = S * k[0] * R / 2, b = S * k[1] * R / 2; if (a > 5) { c2.save(); c2.translate(...q); c2.rotate(-cam.kierto * R); c2.strokeStyle = "#fff"; c2.lineWidth = 1.6; c2.strokeRect(-a, -b, 2 * a, 2 * b); if (tila === "kentta") { c2.strokeStyle = "rgba(255,255,255,.28)"; c2.lineWidth = 1; c2.beginPath(); c2.moveTo(-a / 3, -b); c2.lineTo(-a / 3, b); c2.moveTo(a / 3, -b); c2.lineTo(a / 3, b); c2.moveTo(-a, -b / 3); c2.lineTo(a, -b / 3); c2.moveTo(-a, b / 3); c2.lineTo(a, b / 3); c2.stroke(); } c2.restore(); } }
    // kohde
    if (sis(q)) { const r = tila === "kentta" ? 17 : 15; c2.strokeStyle = "#9be7d0"; c2.lineWidth = 2; c2.beginPath(); for (const [x, y] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { c2.moveTo(q[0] + x * r * .6, q[1] + y * r * .6); c2.lineTo(q[0] + x * r * 1.7, q[1] + y * r * 1.7); } c2.stroke(); if (tila !== "kentta") { c2.beginPath(); c2.arc(q[0], q[1], r, 0, 7); c2.stroke(); } teksti(q[0], q[1] - (tila === "kentta" ? 30 : 0), e.n, { px: 16, wt: 600, dx: tila === "kentta" ? 14 : 32, c: "#c5f5e6", pakko: true }); }
    // pohjoinen ylhäällä, itä vasemmalla
    if (tila !== "koti") { const x = 54, y = h - (innerWidth >= 860 ? 222 : 22); c2.strokeStyle = "#c9d4d9"; c2.lineWidth = 1.5; c2.beginPath(); c2.moveTo(x, y); c2.lineTo(x, y - 26); c2.moveTo(x, y); c2.lineTo(x - 24, y); c2.stroke(); teksti(x, y - 36, "P", { px: 13, c: "#c9d4d9" }); teksti(x - 33, y, "I", { px: 13, c: "#c9d4d9" }); }
    $("kTieto").textContent = tila === "koti" ? (auri > -6 ? "Taivas on vielä valoisa. Siirrä aikaa liukusäätimellä." : "Näin kohde näkyy valitulta paikalta klo " + A.hm(t) + ".") : kuvaa ? (e.wait ? "Taivaskuva: Digitized Sky Survey, STScI ja CDS" : "Vanha arkistokuva, jossa " + ({ kom: "komeetta", nova: "purkaus" }[e.k] || "supernova") + " ei vielä näy. Kuva: Digitized Sky Survey, STScI ja CDS") : fov < 5 ? "Taivaskuvaa ei ole tästä kohdasta tässä versiossa. Tähdet näkyvät 8 magnitudiin." : "Tähdet 8 magnitudiin. Valkoinen kehys on kameran kuvakenttä.";
  };
  // Taivaskuva kankaan alle: mukana tullut kuva, tai verkossa CDS:n palvelusta
  const asetaKuva = (e, p, N, S, pr) => { // laajempi oma kuva jää tarkemman alle, jotta reunat eivät jää tyhjiksi
    const oma = A.DATA.kuvat?.[e.id], o = oma?.at(-1), nay = tila !== "koti" && fov <= 5.5 && o, l = S * (o?.[0] ?? 0) * R, q = pr(vek(p.ra, p.dec)); dss0.style.display = nay && q ? "block" : "none"; if (nay && q) { if (dss0.dataset.s !== o[1]) { dss0.dataset.s = o[1]; dss0.src = o[1]; } Object.assign(dss0.style, { width: l + "px", height: l + "px", left: q[0] - l / 2 + "px", top: q[1] - l / 2 + "px" }); }
    if (tila === "koti" || fov > 5.5) { dss.style.display = "none"; return false; } const tarve = fov * Math.max(N.w, N.h) / N.M; let avain = "", src = "", f = 0;
    if (oma) { const o = oma.find(x => x[0] >= fov * .8) || oma.at(-1); f = o[0]; src = o[1]; avain = src; }
    else if (A.DATA.auto) { f = [.25, .5, 1, 2, 4, 8].find(x => x >= tarve * .8) || 8; const ra = e.tab ? p.ra.toFixed(2) : p.ra.toFixed(5), de = e.tab ? p.dec.toFixed(2) : p.dec.toFixed(5); avain = [ra, de, f].join(); src = `https://alasky.cds.unistra.fr/hips-image-services/hips2fits?hips=CDS%2FP%2FDSS2%2Fcolor&ra=${ra}&dec=${de}&fov=${f}&width=1200&height=1200&projection=STG&format=jpg`; }
    if (!avain) { dss.style.display = "none"; return false; }
    if (avain !== kuvaAvain) { kuvaAvain = avain; dss.dataset.ok = ""; dss.onload = () => { if (kuvaAvain === avain) { dss.dataset.ok = "1"; kuvaFov = f; kuvaP = e.tab && !oma ? { ra: +p.ra.toFixed(2), dec: +p.dec.toFixed(2) } : { ...p }; likainen = true; } }; dss.onerror = () => { dss.dataset.ok = ""; likainen = true; }; dss.src = src; }
    if (dss.dataset.ok !== "1") { dss.style.display = "none"; return false; } const m = pr(vek(kuvaP.ra, kuvaP.dec)), L = S * kuvaFov * R; if (!m) { dss.style.display = "none"; return false; } dss.style.display = "block"; Object.assign(dss.style, { width: L + "px", height: L + "px", left: m[0] - L / 2 + "px", top: m[1] - L / 2 + "px" }); return true;
  };

  // --- paneeli
  const koord = () => { const t = A.time(), e = A.cur(), jn = cam.muoto === "jnow", p = jn ? Astro.jnow(paikka(e, t), t) : paikka(e, t); return [Muoto.ra(p.ra, cam.muoto, !e.p), Muoto.dec(p.dec, cam.muoto, !e.p)]; };
  const kopioi = async (s, b) => {
    let ok = true; try { await navigator.clipboard.writeText(s); } catch (e) { const a = document.createElement("textarea"); a.value = s; a.style.cssText = "position:fixed;opacity:0"; document.body.append(a); a.select(); try { ok = document.execCommand("copy"); } catch (e) { ok = false; } a.remove(); }
    if (!b) return ok; if (!b.dataset.v) b.dataset.v = b.innerHTML; b.textContent = ok ? "Kopioitu" : "Ei onnistunut"; clearTimeout(b._t); b._t = setTimeout(() => { b.innerHTML = b.dataset.v; delete b.dataset.v; A.paivitaNappi(); }, 1300); return ok;
  };
  const liike = (e, t) => { if (!e.tab) return ""; const a = A.at(e, t - 432e5), b = A.at(e, t + 432e5), dx = ((b.ra - a.ra + 540) % 360 - 180) * Math.cos(b.dec * R), dy = b.dec - a.dec, v = Math.hypot(dx, dy) * 3600 / 1440, pa = (Math.atan2(dx, dy) / R + 360) % 360; return v < .005 ? "" : num(v, v < 1 ? 2 : 1) + "″ minuutissa " + ["pohjoiseen", "koilliseen", "itään", "kaakkoon", "etelään", "lounaaseen", "länteen", "luoteeseen"][Math.round(pa / 45) % 8]; };
  const paneeli = () => {
    const e = A.cur(), r = A.plans()[e.id], t = A.time(), p = paikka(e, t), a = altaz(vek(p.ra, p.dec), t), [x, y] = koord(), k = kentta(), f = [];
    $("kNimi").textContent = e.n; $("kVerdict").textContent = r.v; $("kVerdict").className = r.ok ? "yes" : ""; $("kValinta").value = e.id; $("kRa").textContent = x; $("kDec").textContent = y; $("kMuoto").value = cam.muoto;
    if (r.mag != null) f.push(["Kirkkaus", num(r.mag) + " mag"]); f.push([A.off() ? "Klo " + A.hm(t) : "Nyt", a.alt < 0 ? "horisontin alapuolella" : Math.round(a.alt) + "° " + A.dir(a.az)]); if (r.best) f.push(["Paras hetki", A.when(r.best.t) + " klo " + A.hm(r.best.t) + ", " + Math.round(r.best.alt) + "°"]); const l = liike(e, t); if (l) f.push(["Liike", l]); $("kFaktat").innerHTML = f.map(q => `<dt>${q[0]}</dt><dd>${esc(q[1])}</dd>`).join("");
    $("kKentta").textContent = `${num(k[0], 2)}° × ${num(k[1], 2)}°, ${num(k[2], 2)}″ pikselille`; $("kPar").hidden = e.k === "met";
    const g = p.ra.toFixed(5) + " " + (p.dec < 0 ? "" : "+") + p.dec.toFixed(5), tns = /^(SN|AT) (\d{4}\w+)$/.exec(e.n); $("kLinkit").innerHTML = `<a href="https://aladin.cds.unistra.fr/AladinLite/?target=${encodeURIComponent(g)}&amp;fov=${Math.max(.2, k[0]).toFixed(2)}">Avaa Aladinissa</a>` + (tns ? `<a href="https://www.wis-tns.org/object/${tns[2]}">TNS-tiedot</a>` : "");
    $("kAika").textContent = (A.off() ? A.dm(t) + " klo " : "Nyt klo ") + A.hm(t); $("kSlide").value = Math.min(1440, A.off()); for (const b of $("kTilat").children) { b.setAttribute("aria-pressed", b.dataset.m === tila); b.hidden = b.dataset.m === "kentta" && e.k === "met"; }
  };
  const Z = [.15, 115], zoomiin = () => { $("kZoom").value = Math.round(1000 * (1 - Math.log(fov / Z[0]) / Math.log(Z[1] / Z[0]))); }, asetaFov = v => { fov = Math.min(Z[1], Math.max(Z[0], v)); if (!keski) keski = null; zoomiin(); likainen = true; };
  const vaihda = m => { tila = m; keski = null; const k = kentta(); asetaFov(m === "koti" ? 95 : m === "kartta" ? 28 : Math.max(.22, Math.max(k[0], k[1]) * 1.35)); paneeli(); };
  const virkista = () => { if (auki) { paneeli(); likainen = true; } };
  const avaa = m => { const e = A.cur(); if (e.k === "len" || e.k === "pim") return; auki = true; lataa(); $("kohde").hidden = false; document.documentElement.style.overflow = "hidden"; $("kValinta").innerHTML = A.valikko(); $("kMm").value = cam.mm; $("kKenno").value = cam.kenno; $("kKierto").value = cam.kierto; vaihda(m || (A.plans()[e.id].ok && e.k !== "met" ? "kentta" : "koti")); $("kSulje").focus({ preventScroll: true }); requestAnimationFrame(silmukka); };
  const sulje = () => { if (!auki) return; auki = false; $("kohde").hidden = true; document.documentElement.style.overflow = ""; A.palaa(); };
  const silmukka = () => { if (!auki) return; if (likainen) { likainen = false; piirra(); } requestAnimationFrame(silmukka); };

  $("kKenno").innerHTML = KENNOT.map((k, i) => `<option value="${i}">${k[0]}</option>`).join("");
  $("kSulje").onclick = sulje; $("kTilat").onclick = ev => { const b = ev.target.closest("button"); if (b) vaihda(b.dataset.m); };
  $("kValinta").onchange = ev => { A.valitse(ev.target.value); keski = null; if (A.cur().k === "met" && tila === "kentta") vaihda("koti"); virkista(); };
  $("kZoom").oninput = ev => { fov = Z[0] * (Z[1] / Z[0]) ** (1 - ev.target.value / 1000); likainen = true; };
  $("kSlide").oninput = ev => { A.setOff(+ev.target.value); virkista(); }; $("kNyt").onclick = () => { A.setOff(0); virkista(); };
  $("kMuoto").onchange = ev => { cam.muoto = ev.target.value; muista(); paneeli(); A.paivitaNappi(); };
  $("kohde").addEventListener("click", ev => { const b = ev.target.closest("[data-c]"); if (b) { const [x, y] = koord(); kopioi(b.dataset.c === "ra" ? x : b.dataset.c === "dec" ? y : x + " " + y, b); } });
  const kamera = () => { const m = +$("kMm").value; if (m >= 10 && m <= 20000) cam.mm = m; cam.kenno = +$("kKenno").value; cam.kierto = +$("kKierto").value; muista(); if (tila === "kentta") { const k = kentta(); asetaFov(Math.max(.22, Math.max(k[0], k[1]) * 1.35)); } paneeli(); likainen = true; }; for (const i of ["kMm", "kKenno", "kKierto"]) $(i).oninput = kamera;
  const pts = new Map(); let nip = 0; cv.onpointerdown = ev => { cv.setPointerCapture(ev.pointerId); pts.set(ev.pointerId, [ev.clientX, ev.clientY]); nip = 0; }; cv.onpointerup = cv.onpointercancel = ev => pts.delete(ev.pointerId);
  cv.onpointermove = ev => { const a = pts.get(ev.pointerId); if (!a) return; const dx = ev.clientX - a[0], dy = ev.clientY - a[1]; pts.set(ev.pointerId, [ev.clientX, ev.clientY]); if (pts.size === 2) { const [p, q] = [...pts.values()], l = Math.hypot(p[0] - q[0], p[1] - q[1]); if (nip) asetaFov(fov * nip / l); nip = l; return; }
    const N = NOW(), S = N.M / 2 / (2 * Math.tan(fov * R / 4)), K = keski || kohti(), Y = tila === "koti" ? zen(A.time()) : [0, 0, 1], U = unit(add(Y, 1, K, -dot(Y, K))), O = cross(K, U), n = unit(add(add(K, 1, O, -dx / S), 1, U, dy / S)); if (Math.abs(dot(n, Y)) < .998) keski = n; likainen = true; };
  cv.addEventListener("wheel", ev => { ev.preventDefault(); asetaFov(fov * Math.exp(ev.deltaY * (ev.ctrlKey ? .008 : .0014))); }, { passive: false });
  const ro = new ResizeObserver(() => { likainen = true; }); ro.observe(cv); addEventListener("keydown", ev => { if (ev.key === "Escape" && auki) { ev.stopImmediatePropagation(); sulje(); } }, true);
  return { avaa, sulje, virkista, koord, kopioi, get auki() { return auki; } };
};
if (typeof module !== "undefined") module.exports = { Muoto };
