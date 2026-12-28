// Pikatesti: tulkitaanko lähteiden muodot oikein, ja kestääkö päivitys sen, että lähde on alhaalla. Ei verkkoa.
import assert from "node:assert/strict";
import { readFile, writeFile, mkdtemp, cp } from "node:fs/promises";
import { createServer } from "node:http";
import { createRequire } from "node:module";
import { spawn } from "node:child_process";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import * as L from "./lahteet.mjs";
import { vertaa, teksti as lokiksi } from "./muutokset.mjs";
import { merkitse } from "./versiot.mjs";
const n = f => readFile(new URL("./naytteet/" + f, import.meta.url), "utf8"), juuri = fileURLToPath(new URL("..", import.meta.url));

const html = await n("supernovat.html"), sn = L.supernovat(html);
assert.equal(sn.luotu, "2026-12-23"); assert.equal(sn.rivit.length, 28);
const q = sn.rivit[0]; assert.deepEqual([q.nimi, q.host, q.mag, q.nahty, q.tyyppi, q.max, q.loyd, q.kuka], ["2026sqf", "NGC 3310", 13.4, "2026-12-08", "Ia-CSM", 11.2, "2026-07-08", "Patrick Wiggins"]);
assert.ok(Math.abs(q.ra - 159.69984) < 1e-4 && Math.abs(q.dec - 53.50947) < 1e-4); assert.equal(L.tahdisto(q.ra, q.dec), "Iso karhu");
assert.ok(sn.rivit.find(r => r.nimi === "Nova M33 2026-12a?")); assert.ok(sn.rivit.every(r => r.nimi !== "2026ahvu" || r.dec < -47));
const auki = L.supernovat(html.replace(/<\/t[dhr]>/g, "")); assert.equal(auki.rivit.length, 28, "sulkemattomat solut");           // vanha HTML ilman lopputageja
const teksti = L.supernovat(html.replace(/<th>/g, "<td>x")); assert.ok(teksti.rivit.length >= 20, "varatulkinta"); assert.equal(teksti.rivit[0].mag, 13.4); // otsikot muuttuneet

const k = L.komeettahavainnot(JSON.parse(await n("cobs_havainnot.json")).objects); assert.equal(k.find(c => c.nimi === "2P").mag, 13.2); // mediaani ei seuraa kahta 12 mag havaintoa
assert.deepEqual(L.efemeridi(JSON.parse(await n("horizons.json"))["C/2026 A2"].result).slice(1, 2), [["2026-12-24", 341.58533, 18.3706]]);
assert.throws(() => L.efemeridi("No matches found."));
const t = L.tahtihavainnot(await n("aavso.txt")); assert.equal(t.mag, 10.3); assert.equal(t.nahty, "2026-12-23");                       // yksi virheellinen 4,8 mag havainto ei saa näyttää purkaukselta
for (const p of L.PARVET) assert.ok(L.tahdisto(p[5], p[6]));
{ const suomeksi = /const TAHDISTOT = (\{.*?\});/s.exec(await readFile(join(juuri, "tools", "lahteet.mjs"), "utf8"))[1], S = new Set(Object.values(new Function("return " + suomeksi)())), t = new Set(); for (let d = -89; d < 90; d++) for (let r = 0; r < 360; r += .75) t.add(L.tahdisto(r, d)); assert.deepEqual([...t].filter(x => !S.has(x)), [], "tähdistö ilman suomenkielistä nimeä"); assert.equal(t.size, 88); }

// Laukaisumalli toistaa Euroopassa oikeasti nähdyt ylilennot (sattrackcam.blogspot.com)
globalThis.Astro = createRequire(import.meta.url)("../site/astro.js"); const Lennot = createRequire(import.meta.url)("../site/lennot.js"), V = [34.632, -120.611];
const nahty = (t, inc, km, la, lo, klo) => { const T = Date.parse(t), r = Lennot.ylilennot({ t, pad: V, inc, km, etela: true }, la, lo, T, T + Lennot.SEURANTA); assert.ok(r.lista.some(p => klo > p.a - 10 * 6e4 && klo < p.b + 10 * 6e4), t + " " + JSON.stringify(r.lista)); };
nahty("2018-10-08T02:21:00Z", 97.9, 620, 60.2, 24.9, Date.parse("2018-10-08T03:40:00Z")); nahty("2021-09-27T18:12:00Z", 98.2, 680, 52.15, 4.49, Date.parse("2021-09-27T21:12:00Z"));
const issEl = JSON.parse(await n("iss.json"))[0], ISS = Lennot.rata({ gp: [Date.parse(issEl.EPOCH.slice(0, 23) + "Z"), issEl.MEAN_MOTION, issEl.ECCENTRICITY, issEl.INCLINATION, issEl.RA_OF_ASC_NODE, issEl.ARG_OF_PERICENTER, issEl.MEAN_ANOMALY, issEl.MEAN_MOTION_DOT] }), qi = ISS(Date.parse("2026-12-24T04:00:00Z")); assert.ok(qi.h > 400 && qi.h < 440 && Math.abs(qi.lat) < 51.9);

// Kopioitavat koordinaatit: pyöristys ei saa tuottaa 60 sekuntia, ja JNow vastaa astronomy-enginen tulosta
const { Muoto } = createRequire(import.meta.url)("../site/kohde.js"), AE = createRequire(import.meta.url)("./vendor/astronomy.cjs"), JD = Date.parse("2026-12-24T18:00:00Z");
assert.deepEqual([Muoto.ra(159.699838), Muoto.dec(53.509472), Muoto.ra(0, "hms"), Muoto.dec(-.5, "hms"), Muoto.ra(359.99999999), Muoto.dec(-5.99999999), Muoto.ra(159.699838, "aste"), Muoto.dec(-.001, "aste")], ["10:38:47.96", "+53:30:34.1", "00h 00m 00.00s", "-00° 30' 00.0\"", "00:00:00.00", "-06:00:00.0", "159.69984", "-0.00100"]);
for (const [ra, dec] of [[159.7, 53.5], [23.6, 30.6], [337.7, -34], [10, 85], [80, -70]]) { const c = Math.cos(dec * Math.PI / 180), p = Math.PI / 180, J = Astro.jnow({ ra, dec }, JD), r = AE.RotateVector(AE.Rotation_EQJ_EQD(new Date(JD)), new AE.Vector(c * Math.cos(ra * p), c * Math.sin(ra * p), Math.sin(dec * p), AE.MakeTime(new Date(JD)))), jc = Math.cos(J.dec * p), ero = Math.acos(Math.min(1, r.x * jc * Math.cos(J.ra * p) + r.y * jc * Math.sin(J.ra * p) + r.z * Math.sin(J.dec * p))) / p * 3600; assert.ok(ero < 20, `JNow ${ra} ${dec}: ${ero}″`); }

// Komeetan paikka taulukon väliltä: jätetään joka toinen päivä pois ja verrataan Horizonsin arvoon (vuorokauden välein virhe on murto-osa tästä)
for (const [k, h] of Object.entries(JSON.parse(await n("horizons.json")))) { const q = L.efemeridi(h.result).map(r => ({ t: Date.parse(r[0]), ra: r[1], dec: r[2] })), z = q.filter((_, i) => i % 2 === 0); for (let i = 3; i < 12; i += 2) { const p = Astro.valissa(z, q[i].t), ero = Math.hypot((p.ra - q[i].ra) * Math.cos(p.dec * Math.PI / 180), p.dec - q[i].dec) * 3600; assert.ok(ero < 4, k + " " + ero.toFixed(1) + "″"); } }

// Sivun oma koodi on ehjää JavaScriptiä
for (const m of (await readFile(join(juuri, "site", "index.html"), "utf8")).matchAll(/<script>\n([\s\S]*?)<\/script>/g)) new Function(m[1]);

// Avaruusmeduusa: malli antaa hyvän arvion oikeasti nähdyille laukaisuille ja nollan keskipäivälle ja syvälle yölle
{ const L = createRequire(import.meta.url)("../site/lennot.js"), V = [34.632, -120.611], F = [28.56, -80.58], K = [28.608, -80.604], e = (t, pad, inc, etela = false) => ({ t, pad, inc, etela, c: "", tarkka: true });
  for (const [nimi, x, la, lo] of [["Iridium-4, Los Angeles", e("2017-12-23T01:27:00Z", V, 86.7, true), 34.05, -118.24], ["Iridium-4, San Diego", e("2017-12-23T01:27:00Z", V, 86.7, true), 32.72, -117.16], ["SAOCOM 1A, Los Angeles", e("2018-10-08T02:21:00Z", V, 97.9, true), 34.05, -118.24], ["Starlink 4-17, Jacksonville", e("2022-05-06T09:42:00Z", K, 53.2), 30.33, -81.66], ["Starlink 4-17, Pawleys Island", e("2022-05-06T09:42:00Z", K, 53.2), 33.43, -79.12], ["Inspiration4, Orlando", e("2021-09-16T00:02:56Z", K, 51.6), 28.54, -81.38], ["Starlink 17-14, Los Angeles", e("2026-04-23T03:23:00Z", V, L.RYHMAT[17], true), 34.05, -118.24], ["Crew-2, Orlando", e("2021-04-23T09:49:00Z", K, 51.6), 28.54, -81.38]]) {
    const M = L.meduusaArvio(x); assert.equal(M.taso, 2, nimi); assert.ok(L.meduusaPaikassa(M, la, lo).arvo >= L.HYVA, nimi); assert.ok(L.meduusaPaikassa(M, 60.17, 24.94).arvo === 0, nimi + ": ei näy Helsinkiin"); }
  const p = L.meduusaArvio(e("2027-03-20T20:00:00Z", V, 70, true)), y = L.meduusaArvio(e("2027-12-20T05:15:00Z", F, 28.5)); assert.deepEqual([p.taso, p.syy], [0, "paiva"]); assert.deepEqual([y.taso, y.syy], [0, "yo"]);
  const u = L.meduusaArvio({ ...e("2026-12-30T01:20:00Z", V, null), c: "Vandenberg, Kalifornia", t2: "2026-12-30T05:20:00Z" }); assert.equal(u.suuntaTiedossa, false); assert.ok(u.P.length <= 48, "varjostimeen mahtuu 48 pistettä"); assert.ok(u.ikkuna && u.ikkuna[1] < Date.parse("2026-12-30T04:00:00Z")); assert.equal(L.meduusaArvio({ ...e("2027-01-01T00:00:00Z", V, 70), tarkka: false }), null); }
// Paikkahaun lista: suomenkieliset nimet, ei kahta samaa paikkaa vierekkäin, ei kenenkään omaa sijaintia tarkempaa kuin kunnan tai kaupungin keskusta
{ const { PAIKKALISTA: P } = createRequire(import.meta.url)("../site/paikat.js"), on = (n, m) => P.find(p => p[0] === n && p[2] === m); for (const [n, m] of [["Helsinki", "FI"], ["Utsjoki", "FI"], ["Närpiö", "FI"], ["Tukholma", "SE"], ["Los Angeles", "US"], ["Orlando", "US"], ["Luxor", "EG"]]) assert.ok(on(n, m), n);
  assert.ok(P.length > 5000 && P.every(p => p.length === 6 && Math.abs(p[3]) <= 90 && Math.abs(p[4]) <= 180 && +p[3].toFixed(2) === p[3])); }

// Koko ajo valepalvelinta vasten
// Auringonpimennykset: sivun oma laskenta vastaa astronomy-enginen paikallista laskentaa, ja taulukko riittää vielä yli vuodeksi
{ const vaadi = createRequire(import.meta.url), A = vaadi("./vendor/astronomy.cjs"), P = vaadi("../site/pimennys.js"), { PIMENNYKSET } = vaadi("../site/pimennykset.js"); let n = 0; assert.ok(Date.parse(PIMENNYKSET.at(-1).huippu) > Date.now() + 366 * 864e5, "aja node tools/pimennykset.mjs uudella LOPPU-päivällä");
  for (const p of PIMENNYKSET) for (const [la, lo] of [[60.17, 24.94], [69.91, 27.03], [25.7, 32.64], [36.72, -4.42], [-33.87, 151.21], [43.06, 141.35], [-33.45, -70.67], [40.71, -74.01]]) {
    const e = A.SearchLocalSolarEclipse(new Date(p.t0 - 864e5), new A.Observer(la, lo, 0)), sama = Math.abs(e.peak.time.date - Date.parse(p.huippu)) < 6 * 36e5, m = P.paikalla(p, la, lo), mika = p.id + " " + la; if (!sama) { assert.ok(!m.nakyy, mika); continue; }
    n++; assert.ok(m.nakyy, mika); assert.ok(Math.abs(e.peak.time.date - m.huippu) < 3e4 && Math.abs(e.partial_begin.time.date - m.t1) < 3e4 && Math.abs(e.partial_end.time.date - m.t4) < 3e4, mika); assert.ok(Math.abs(P.tila(p, m.huippu, la, lo).peitto - e.obscuration) < .003, mika); assert.equal(!!e.total_begin, m.t2 !== null, mika);
  } assert.ok(n > 25);
  for (const [id, s] of Object.entries({ p20270206: 471, p20270802: 383, p20280126: 627, p20280722: 310, p20300601: 321, p20320509: 22, p20330330: 157, p20340320: 249 })) { const p = PIMENNYKSET.find(q => q.id === id), r = P.paikalla(p, p.lat, p.lon); assert.ok(Math.abs((r.t3 - r.t2) / 1e3 - s) < 1.6, "kesto NASAn taulukossa " + id); }
  for (const p of PIMENNYKSET.filter(q => q.tyyppi !== "partial")) { assert.ok(p.paikat.length > 3 || ["p20311114", "p20320509"].includes(p.id), p.id + " paikkoja"); let ed = Infinity; for (const [n, maa, la, lo, pilvi, s] of p.paikat) { const r = P.paikalla(p, la, lo), v = s * (100 - pilvi) * Math.min(1, r.suurin.alt / 15); assert.equal(r.keski, p.tyyppi === "annular" ? "annular" : "total", n); assert.ok(maa && pilvi > 0 && pilvi < 100 && Math.abs((r.t3 - r.t2) / 1e3 - s) < 1 && v <= ed, n); ed = v; } } } // eclipse.gsfc.nasa.gov/SEgoogle/SEgoogle2021.html

const kansio = await mkdtemp(join(tmpdir(), "kohde-")); await cp(join(juuri, "tools"), join(kansio, "tools"), { recursive: true }); for (const f of ["events.json", "astro.js", "lennot.js"]) await cp(join(juuri, "site", f), join(kansio, "site", f));
const rajapinta = { count: 6, next: null, results: [[2461402.9, "10.31", "2"], [2461402.7, "10.3", "2"], [2461402.5, "10.2", "0"], [2461402.8, "4.9", "0", true], [2461402.95, "11.8", "3"], [2461390.1, "9.9", "2"]].map(([jd_dbl, magnitude, band, fainterthan = false], id) => ({ id, name: "T CrB", obscode: "X", jd_dbl, magnitude, uncertainty: "0.01", band, obstype: "V", auid: "000-BBW-825", fainterthan })) };
const rikki = new Set(), pyynnot = [], palvelin = createServer(async (r, v) => {
  const u = decodeURIComponent(decodeURIComponent(r.url)); pyynnot.push(u); const loppu = (c, b) => { v.statusCode = c; v.end(b); };
  if ([...rikki].some(x => u.includes(x))) return loppu(503, "alhaalla");
  if (u.includes("snactive")) return loppu(200, html); if (u.includes("obs_list")) return loppu(200, await n("cobs_havainnot.json")); if (u.includes("comet_list")) return loppu(200, await n("cobs_lista.json")); if (u.includes("api.delim")) return loppu(200, await n("aavso.txt")); if (u.includes("apps.aavso.org")) return r.headers.authorization === "Token koeavain" ? loppu(200, JSON.stringify(rajapinta)) : loppu(401, "");
  if (u.includes("launches/upcoming")) return loppu(200, await n("laukaisut.json")); if (u.includes("launches/previous")) return loppu(200, await n("edelliset.json")); if (u.includes("CATNR=25544")) return loppu(200, await n("iss.json")); if (u.includes("INTDES=2026-291")) return loppu(200, await n("juna.json"));
  if (u.includes("horizons")) { const m = /DES=(.*?);/.exec(u)[1]; return loppu(200, JSON.stringify(JSON.parse(await n("horizons.json"))[m] ?? { result: "No matches found." })); } loppu(404, "");
}).listen(0); await new Promise(x => palvelin.on("listening", x));
await writeFile(join(kansio, "vale.mjs"), `const f=globalThis.fetch;globalThis.fetch=(u,o)=>f("http://127.0.0.1:${palvelin.address().port}/"+encodeURIComponent(String(u)),o);`);
const aja = async (nyt, tyhja, ymparisto = {}) => { if (tyhja) await writeFile(join(kansio, "site", "events.json"), '{"events":[]}'); await new Promise((ok, ei) => { let o = ""; const p = spawn(process.execPath, ["--import", "./vale.mjs", "tools/update.mjs"], { cwd: kansio, env: { ...process.env, NYT: nyt, NOPEA: "1", GITHUB_OUTPUT: "", AAVSO_AVAIN: "", ...ymparisto } }); p.stdout.on("data", d => o += d); p.stderr.on("data", d => o += d); p.on("close", c => { if (process.env.PUHU) console.log(o); c ? ei(Error(o)) : ok(); }); }); return JSON.parse(await readFile(join(kansio, "site", "events.json"), "utf8")); };
const a = await aja("2026-12-24T16:20:00Z", true), id = (j, x) => j.events.find(e => e.id === x);
assert.ok(Object.values(a.sources).every(s => s.ok), JSON.stringify(a.sources)); assert.equal(id(a, "2026sqf").n, "SN 2026sqf"); assert.equal(id(a, "at2026ammh").k, "nova"); assert.equal(id(a, "at2026apjr").k, "sn"); assert.equal(id(a, "k2p").mag, 13.2); assert.equal(id(a, "tcrb").wait, true); assert.ok(id(a, "mkvadrantidit")); assert.ok(a.events.every(e => !e.added)); assert.ok(!id(a, "k123p"), "liian himmeä komeetta");
assert.ok(!id(a, "2026afsg"), "yli 60 päivää vanha havainto");
const f9 = a.events.find(e => e.n === "Starlink Group 15-21"); assert.deepEqual([f9.inc, f9.etela, f9.h, f9.c, f9.tarkka], [70, true, "Falcon 9, SpaceX", "Vandenberg, Kalifornia", true]); assert.equal(a.events.find(e => e.n === "USSF-494").inc, null); assert.ok(!a.events.some(e => /Kosmos|LOXSAT/.test(e.n)), "epätarkat ja jo lentäneet pois");
assert.equal(id(a, "s2026-291").n, "Starlink-juna 31-3"); assert.ok(Math.abs(a.ryhmat["31"] - 53.05) < .06); assert.ok(id(a, "iss"));
rikki.add("snactive"); rikki.add("cobs"); const b = await aja("2026-12-25T04:20:00Z"); assert.equal(b.sources.sn.ok, false); assert.equal(b.sources.sn.at, a.sources.sn.at); const osa = j => j.events.filter(e => ["sn", "nova", "kom"].includes(e.k)).length; assert.equal(osa(b), osa(a), "vanhat tiedot säilyvät"); assert.ok(b.sources.tcrb.ok);
const lue = async () => JSON.parse(await readFile(join(kansio, "site", "muutokset.json"), "utf8")); assert.deepEqual((await lue()).rivit.filter(r => ["sn", "nova", "kom"].includes(r.k)), [], "alhaalla oleva lähde ei tuota muutoksia");
rikki.clear(); { const e = b.events.find(x => x.id === "2026sqf"), l = await lue(); e.mag = 14; l.viite["2026sqf"] = 14; await writeFile(join(kansio, "site", "muutokset.json"), JSON.stringify(l)); b.events.push({ ...e, id: "2026zzz", n: "SN 2026zzz" }); } b.events = b.events.filter(e => e.id !== "at2026apjr"); await writeFile(join(kansio, "site", "events.json"), JSON.stringify(b)); const c = await aja("2026-12-25T16:20:00Z"); assert.equal(id(c, "at2026apjr").added, "2026-12-25"); assert.ok(c.sources.sn.ok);
{ const r = (await lue()).rivit, x = id => r.find(q => q.id === id); assert.equal(x("at2026apjr").l, "uusi"); assert.equal(x("2026zzz").l, "pois"); assert.deepEqual([x("2026sqf").l, x("2026sqf").a, x("2026sqf").b], ["kirkkaus", 14, 13.4]); }

// Julkaistavan sivun skripteissä on sisällöstä laskettu tunniste, joka vaihtuu vain, kun tiedosto muuttuu
{ const h = await readFile(join(juuri, "site", "index.html"), "utf8"), lue = f => readFile(join(juuri, "site", f)), v = await merkitse(h, lue), m = v.match(/<script src="[^"]+"/g); assert.ok(m.length > 7 && m.every(x => /\.js\?v=[0-9a-f]{8}"$/.test(x)), m.join()); assert.equal(await merkitse(v, lue), v); assert.notEqual(await merkitse(h, async f => f === "lennot.js" ? "x" : lue(f)), v); }

// T CrB: kun AAVSO on alhaalla, vanha arvo ja sen aika jäävät voimaan, ja haku yrittää kolmella kierroksella
{ rikki.add("api.delim"); const ennen = pyynnot.length, d = await aja("2026-12-25T18:20:00Z"); assert.equal(d.sources.tcrb.ok, false); assert.equal(d.sources.tcrb.at, c.sources.tcrb.at); assert.equal(id(d, "tcrb").mag, id(c, "tcrb").mag); assert.equal(pyynnot.slice(ennen).filter(u => u.includes("api.delim")).length, 6); rikki.clear(); }

// Pitkä katko: T CrB:n puuttuminen on vain varoitus, mutta päälähteen katko yli kolme päivää hälyttää
{ const ulos = join(kansio, "ulos.txt"), katko = async (nyt, ...pois) => { for (const x of pois) rikki.add(x); await writeFile(ulos, ""); const j = await aja(nyt, false, { GITHUB_OUTPUT: ulos }); rikki.clear(); return [j, Object.fromEntries((await readFile(ulos, "utf8")).trim().split("\n").map(r => [r.slice(0, r.indexOf("=")), r.slice(r.indexOf("=") + 1)]))]; };
  const [x, u] = await katko("2026-12-31T04:20:00Z", "api.delim"); assert.equal(x.sources.tcrb.ok, false); assert.equal(u.vanhentunut, "", "T CrB ei kaada ajoa"); assert.match(u.virheet, /AAVSO \(vsx\.aavso\.org: HTTP 503 \(\d+ s/);
  const [, v] = await katko("2027-01-05T04:20:00Z", "api.delim", "snactive"); assert.ok(v.vanhentunut.includes("Latest Supernovae") && !v.vanhentunut.includes("AAVSO"), v.vanhentunut); }
// AAVSO:n virallinen rajapinta: avain riittää, vaikka VSX on alhaalla; väärällä avaimella käytetään VSX:ää; avain ei jää tiedostoihin
{ rikki.add("api.delim"); const x = await aja("2026-12-28T13:20:00Z", false, { AAVSO_AVAIN: "koeavain" }); rikki.clear(); assert.deepEqual([x.sources.tcrb.ok, x.sources.tcrb.data, id(x, "tcrb").mag, id(x, "tcrb").wait], [true, "2026-12-28", 10.3, true]); assert.ok(!JSON.stringify(x).includes("koeavain"));
  const y = await aja("2026-12-25T04:20:00Z", false, { AAVSO_AVAIN: "vaara" }); assert.equal(y.sources.tcrb.ok, true); assert.equal(id(y, "tcrb").mag, id(c, "tcrb").mag); }

// Muutosloki yksinään: uusi nimi, siirtynyt lähtö, hidas himmeneminen, ensimmäinen ajo ja vanhojen rivien poistuminen
{ const T = Date.parse("2026-12-25T04:20:00Z"), sn = (id, n, mag, muu) => ({ id, k: "sn", n, mag, ...muu }), len = t => ({ id: "l1", k: "len", n: "Starlink", t, tarkka: true });
  assert.deepEqual(vertaa(null, [], [sn("a", "A", 15)], T, true).rivit, []);
  const l = vertaa(null, [sn("at2026abc", "AT 2026abc", 16), len("2026-12-26T10:00:00Z")], [sn("2026abc", "SN 2026abc", 15.8), len("2026-12-27T10:00:00Z")], T); assert.deepEqual(l.rivit.map(r => r.l), ["nimi", "aika"]); assert.equal(l.viite["2026abc"], 16);
  const m = vertaa(l, [sn("2026abc", "SN 2026abc", 15.8)], [sn("2026abc", "SN 2026abc", 15.7)], T + 432e5); assert.deepEqual([m.rivit[0].l, m.rivit[0].a, m.rivit[0].b, m.viite["2026abc"]], ["kirkkaus", 16, 15.7, 15.7]);
  assert.equal(vertaa(m, [], [], T + 11 * 864e5).rivit.length, 0); assert.deepEqual(JSON.parse(lokiksi(m)).rivit, m.rivit); }
palvelin.close(); if (process.env.TALLENNA) await writeFile(process.env.TALLENNA, JSON.stringify(a)); console.log("Testit kunnossa:", a.events.length, "ilmiötä,", new Set(pyynnot).size, "erilaista hakua");
