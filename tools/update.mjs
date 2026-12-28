// Hakee ilmiöt ja kirjoittaa site/events.json. Jos jokin lähde on alhaalla, sen vanhat tiedot jäävät voimaan.
// Ajo: node tools/update.mjs
import { readFile, writeFile, appendFile } from "node:fs/promises";
import { createRequire } from "node:module";
import * as L from "./lahteet.mjs";
import { vertaa, teksti } from "./muutokset.mjs";
globalThis.Astro = createRequire(import.meta.url)("../site/astro.js"); const Lennot = createRequire(import.meta.url)("../site/lennot.js");

const TIEDOSTO = new URL("../site/events.json", import.meta.url), LOKI = new URL("../site/muutokset.json", import.meta.url), NYT = process.env.NYT ? Date.parse(process.env.NYT) : Date.now(), VRK = 864e5;
const RAJA = { sn: 16.5, uusiSn: 17.2, komeetta: 14.5, snPaivia: 60, enintaan: 40, komeettoja: 14 };
const iso = t => new Date(t).toISOString().slice(0, 10), ika = d => (NYT - Date.parse(d)) / VRK, dm = d => +d.slice(8, 10) + "." + +d.slice(5, 7) + ".", dmy = d => dm(d) + d.slice(0, 4), pilkku = x => x.toFixed(1).replace(".", ",");
const UA = "SkyFromHome (harrastajan taivassivu, haku 2 krt/vrk" + (process.env.GITHUB_REPOSITORY ? ", https://github.com/" + process.env.GITHUB_REPOSITORY : "") + ")";
// Virheilmoituksen kesto ja vastaaja kertovat, tuliko virhe itse palvelimelta vai sen edessä olevalta välittäjältä
const hae = async (url, json, uusintoja = 2, otsakkeet = {}) => {
  for (let i = 0; ; i++) try {
    const alku = Date.now(), r = await fetch(url, { headers: { "user-agent": UA, ...otsakkeet }, signal: AbortSignal.timeout(90000) }); if (!r.ok) throw Error("HTTP " + r.status + " (" + Math.round((Date.now() - alku) / 1000) + " s" + (r.headers.get("server") ? ", " + r.headers.get("server") : "") + ")"); return json ? await r.json() : await r.text();
  } catch (e) { if (i >= uusintoja) throw Error(new URL(url).host + ": " + (e.cause?.code ?? e.message)); await new Promise(k => setTimeout(k, process.env.NOPEA ? 5 : 4000 * (i + 1))); }
};

const SELITE = [[/^Ia-CSM/, "Ia-CSM-tyypin supernova: räjähdys törmää tähteä ympäröivään kaasuun."], [/^Ia/, "Ia-tyypin supernova: valkoinen kääpiötähti räjähti kokonaan."], [/^(Ib|Ic)/, "$-tyypin supernova: ulkokerroksensa menettäneen raskaan tähden ydin romahti."], [/^IIn/, "IIn-tyypin supernova: raskas tähti räjähti itse aiemmin puhaltamansa kaasun sisällä."], [/^II/, "$-tyypin supernova: raskaan tähden ydin romahti."], [/^SLSN/, "Superkirkas supernova."], [/^(EGN|N|nova)/i, "Nova toisessa galaksissa: valkoisen kääpiön pinnalle kertynyt kaasu syttyi."], [/^LBV/, "Kirkas sininen muuttuja: raskaan tähden purkaus, joka muistuttaa supernovaa."], [/^LRN/, "Kirkas punainen nova, todennäköisesti kahden tähden yhteensulautuminen."], [/^TDE/, "Vuorovesirepeämä: musta aukko repi tähden hajalle."], [/^CV/, "Kataklysminen muuttuja: kaksoistähden purkaus Linnunradassa."]];
async function supernovat(vanhat) {
  let r, virhe; for (const u of ["https://www.rochesterastronomy.org/snimages/snactive.html", "https://www.physics.purdue.edu/brightsupernovae/snimages/snactive.html"]) try { r = L.supernovat(await hae(u)); if (r.rivit.length < 20) throw Error("vain " + r.rivit.length + " riviä"); if (r.luotu && ika(r.luotu) > 10) throw Error("lista on vanha (" + r.luotu + ")"); break; } catch (e) { virhe = e; r = null; }
  if (!r) throw virhe;
  const pois = /^(AGN|QSO|star|var|galaxy)/i, sopii = r.rivit.filter(s => s.nahty && !pois.test(s.tyyppi) && ((s.mag <= RAJA.sn && ika(s.nahty) <= RAJA.snPaivia) || (s.mag <= RAJA.uusiSn && s.loyd && ika(s.loyd) <= 7)));
  sopii.sort((a, b) => a.mag - b.mag);
  return { tuore: r.luotu, e: sopii.slice(0, RAJA.enintaan).map(s => {
    const koditon = !s.host || /^(none|anonymous)$/i.test(s.host), tuntematon = !s.tyyppi || /^unk/i.test(s.tyyppi), nova = /^(EGN|N$|nova|LBV|LRN|CV)/i.test(s.tyyppi) || (tuntematon && koditon), nimi = s.nimi.replace(/^(\d{4}[a-z]+)$/i, "SN $1").replace(/^AT(\d)/, "AT $1"), se = SELITE.find(q => q[0].test(s.tyyppi));
    const d = [tuntematon ? (koditon ? "Tunnistamaton purkaus ilman näkyvää emogalaksia." : "Todennäköinen supernova, tyyppiä ei ole vielä määritetty.") : se ? se[1].replace("$", s.tyyppi) : "Tyyppi " + s.tyyppi + "."];
    if (!nova && s.z >= .005 && s.z < .3) { const mly = s.z * 299792 / 70 * 3.2616, k = 10 ** Math.floor(Math.log10(mly) - 1); d.push("Etäisyys noin " + Math.round(mly / k) * k + " miljoonaa valovuotta."); }
    if (s.max && s.maxPvm && s.mag - s.max >= .3) d.push("Kirkkaimmillaan " + pilkku(s.max) + " mag (" + dmy(s.maxPvm) + "), nyt himmenemässä."); if (s.kuka) d.push("Löytäjä: " + s.kuka + ".");
    return { id: s.nimi.toLowerCase().replace(/[^a-z0-9]/g, ""), k: nova ? "nova" : "sn", n: nimi, h: koditon ? "ei emogalaksia" : s.host, c: L.tahdisto(s.ra, s.dec), ra: s.raTxt, de: s.deTxt, found: s.loyd, mag: s.mag, seen: s.nahty, d: d.join(" ") };
  }) };
}

async function komeetat() {
  const kaikki = []; for (let p = 1, n = 1; p <= n && p <= 5; p++) { const j = await hae(`https://cobs.si/api/obs_list.api?format=json&from_date=${iso(NYT - 24 * VRK)}%2000:00&page=${p}`, true); if (!Array.isArray(j.objects)) throw Error("COBS: odottamaton vastaus"); kaikki.push(...j.objects); n = j.info?.pages ?? 1; }
  const peri = new Map(); try { for (const o of (await hae("https://cobs.si/api/comet_list.api?is-observed=true&is-active=true&cur-mag=20", true)).objects) peri.set(o.name, o.perihelion_date?.slice(0, 10)); } catch (e) { console.log("COBS-lista ei vastannut, periheliajat jäävät pois:", e.message); }
  const v = L.komeettahavainnot(kaikki).filter(c => c.mag <= RAJA.komeetta && c.kpl >= 2 && ika(c.nahty) <= 14).sort((a, b) => a.mag - b.mag).slice(0, RAJA.komeettoja), out = [];
  if (!v.length) throw Error("COBS: ei yhtään kirkasta komeettaa");
  for (const c of v) { // Horizons pyytää hakemaan yhden kerrallaan
    const q = { format: "json", COMMAND: `'DES=${c.nimi};CAP;NOFRAG'`, OBJ_DATA: "'NO'", EPHEM_TYPE: "OBSERVER", CENTER: "'500@399'", START_TIME: `'${iso(NYT - VRK)}'`, STOP_TIME: `'${iso(NYT + 14 * VRK)}'`, STEP_SIZE: "'1d'", QUANTITIES: "'1'", ANG_FORMAT: "DEG", CSV_FORMAT: "YES" };
    try {
      const j = await hae("https://ssd.jpl.nasa.gov/api/horizons.api?" + Object.entries(q).map(([k, x]) => k + "=" + encodeURIComponent(x)).join("&"), true), eph = L.efemeridi(j.result ?? j.error ?? ""), nyt = eph[1] ?? eph[0], p = peri.get(c.nimi), d = [];
      if (c.muutos !== null && Math.abs(c.muutos) >= .4) d.push(c.muutos < 0 ? "Kirkastuu: " + pilkku(-c.muutos) + " mag parissa viikossa." : "Himmenee: " + pilkku(c.muutos) + " mag parissa viikossa.");
      if (p && Math.abs(ika(p)) < 900) d.push(ika(p) < 0 ? "Lähimpänä Aurinkoa " + dmy(p) + "." : "Ohitti Auringon " + dmy(p) + "."); d.push(`Kirkkaus on ${c.kpl} tuoreimman harrastajahavainnon mediaani.`);
      out.push({ id: "k" + c.nimi.toLowerCase().replace(/[^a-z0-9]/g, ""), k: "kom", n: c.koko, h: "komeetta", c: L.tahdisto(nyt[1], nyt[2]), mag: c.mag, seen: c.nahty, eph, d: d.join(" ") });
    } catch (e) { console.log("Ohitettiin", c.nimi + ":", e.message); }
  }
  if (!out.length) throw Error("Horizons: yhdellekään komeetalle ei saatu paikkaa"); return { tuore: iso(NYT), e: out };
}

const huomiot = []; // näkyvät events.json-tiedostossa, jotta puuttuvan radan syyn näkee ilman ajolokia
const ohita = s => { console.log("Ohitettiin", s); huomiot.push(s); };
const ryhmat = {}; // Starlink-ryhmien kaltevuudet opitaan todellisista radoista
async function lennot() {
  const LL = "https://ll.thespacedevs.com/2.3.0/launches/", CT = "https://celestrak.org/NORAD/elements/gp.php?FORMAT=json&", gp = o => [Date.parse(o.EPOCH.slice(0, 23) + "Z"), +o.MEAN_MOTION, +o.ECCENTRICITY, +o.INCLINATION, +o.RA_OF_ASC_NODE, +o.ARG_OF_PERICENTER, +o.MEAN_ANOMALY, +o.MEAN_MOTION_DOT], e = [];
  try { for (const l of (await hae(LL + "previous/?limit=20&mode=list&format=json", true)).results) {
    const g = /Starlink Group (\d+)-\d+/.exec(l.name), ikaT = (NYT - Date.parse(l.net)) / VRK; if (!g || !l.launch_designator || ikaT > 6 || ikaT < 0) continue;
    try {
      const j = await hae(CT + "INTDES=" + l.launch_designator, true), s = j.filter(o => /^STARLINK/i.test(o.OBJECT_NAME) && o.MEAN_MOTION > 15.2).map(o => ({ o, u: (o.ARG_OF_PERICENTER + o.MEAN_ANOMALY + (NYT - Date.parse(o.EPOCH.slice(0, 23) + "Z")) / VRK * o.MEAN_MOTION * 360) % 360 })); if (s.length < 5) { ohita(g[0] + ": CelesTrakissa vasta " + s.length + " sopivaa satelliittia, yhteensä " + j.length); continue; }
      ryhmat[g[1]] = +(+s[0].o.INCLINATION).toFixed(1); const k0 = s[0].u, d = s.map(q => ({ ...q, d: ((q.u - k0 + 540) % 360) - 180 })).sort((a, b) => a.d - b.d), pit = (d.at(-1).d - d[0].d) / 360 * 1440 / d[0].o.MEAN_MOTION; if (pit > 25) { ohita(g[0] + ": jono on jo hajonnut, ohitus kestäisi " + Math.round(pit) + " min"); continue; }
      e.push({ id: "s" + l.launch_designator, k: "len", n: "Starlink-juna " + g[0].slice(15), h: s.length + " satelliittia", found: l.net.slice(0, 10), gp: gp(d[d.length >> 1].o), d: "Juuri laukaistut Starlink-satelliitit kulkevat vielä jonona. Jono ylittää taivaan noin " + Math.max(1, Math.round(pit)) + " minuutissa, ja ajat ovat sen keskikohdalle. Jono hajoaa ja himmenee muutamassa päivässä." });
    } catch (x) { ohita(g[0] + " (" + l.launch_designator + "): " + x.message); }
  } } catch (x) { console.log("Edellisiä laukaisuja ei saatu:", x.message); }
  const tulevat = Lennot.tulkitse(await hae(LL + "upcoming/?limit=30&mode=normal&format=json", true), NYT, { ...vanha.ryhmat, ...ryhmat }); if (!tulevat.length) throw Error("Launch Library: ei yhtään laukaisua");
  try { const i = (await hae(CT + "CATNR=25544", true))[0]; e.push({ id: "iss", k: "len", n: "ISS", h: "Kansainvälinen avaruusasema", gp: gp(i), d: "Kirkkain tekokuu, jossa on ihmisiä kyydissä. Näkyy tasaisesti liikkuvana, vilkkumattomana valona." }); } catch (x) { console.log("ISS:n rataa ei saatu:", x.message); const v = (vanha.events ?? []).find(q => q.id === "iss"); if (v) e.push(v); }
  return { tuore: iso(NYT), e: [...tulevat, ...e] };
}

// T CrB: ensin AAVSO:n virallinen rajapinta, jos repossa on salaisuus AAVSO_AVAIN (https://docs.aavso.org/overview-1), sitten avoin VSX.
// VSX:ltä pyydetään ensin vain parin päivän havainnot, koska tähdellä on lähes miljoona havaintoa ja pitkä vastaus kuormittaa palvelinta.
async function tcrb(vanhat) {
  const jd = NYT / VRK + 2440587.5, avain = process.env.AAVSO_AVAIN?.trim(), vsx = pv => async () => L.tahtihavainnot(await hae(`https://vsx.aavso.org/index.php?view=api.delim&ident=T+CrB&fromjd=${(jd - pv).toFixed(1)}&tojd=${(jd + 1).toFixed(1)}&delimiter=@@@`, false, 0));
  const reitit = [...(avain ? [async () => { const r = L.tahtirajapinta(await hae("https://apps.aavso.org/v2/api/observations/photometry/?target=000-BBW-825&band=0&band=2", true, 0, { authorization: "Token " + avain, accept: "application/json" })); if (ika(r.nahty) > 10) throw Error("apps.aavso.org: uusin havainto " + r.nahty); return r; }] : []), vsx(2.5), vsx(6)];
  let h, virheita = []; for (const reitti of reitit) try { h = await reitti(); break; } catch (e) { virheita.push(e.message); console.log("T CrB:", e.message); } if (!h) throw Error([...new Set(virheita)].join(", "));
  const purkaus = h.mag < 8.5, ennen = vanhat[0], loyd = purkaus ? ennen?.found ?? h.nahty : null;
  return { tuore: h.nahty, e: [{ id: "tcrb", k: "nova", n: "T CrB", h: "Linnunrata", c: "Pohjan kruunu", ra: "15:59:30.16", de: "+25:55:12.6", found: loyd, ...(purkaus ? {} : { wait: true }), mag: h.mag, seen: h.nahty, d: purkaus ? "T CrB on purkautunut! Edellinen purkaus oli vuonna 1946. Tähti himmenee muutamassa päivässä, joten katso heti." : "Toistuva nova, joka purkautuu noin 80 vuoden välein. Purkausta odotetaan yhä. Kun se tapahtuu, tähti voi kirkastua noin Pohjantähden tasolle. Kirkkaus on AAVSO-havaintojen mediaani." }] };
}

async function parvet() {
  const e = [], v = new Date(NYT).getUTCFullYear();
  for (const [n, a, b, , huippu, ra, dec, zhr] of L.PARVET) for (const y of [v - 1, v, v + 1]) {
    const from = y + "-" + a, to = (b < a ? y + 1 : y) + "-" + b; if (NYT > Date.parse(to) + VRK || NYT < Date.parse(from) - 14 * VRK) continue;
    const h = ra / 15, p = x => String(x).padStart(2, "0"); e.push({ id: "m" + n.toLowerCase().replace(/[^a-z]/g, ""), k: "met", n, h: "tähdenlentoparvi", c: L.tahdisto(ra, dec), ra: p(Math.floor(h)) + ":" + p(Math.round(h % 1 * 60) % 60) + ":00", de: (dec < 0 ? "-" : "+") + p(Math.abs(dec)) + ":00:00", from, to, peak: huippu, d: `Aktiivinen ${dm(from)}–${dm(to)} Huipun aikaan parhaimmillaan noin ${zhr} lentoa tunnissa, jos taivas on pimeä ja säteilypiste korkealla.` });
  }
  return { tuore: iso(NYT), e };
}

const vanha = await readFile(TIEDOSTO, "utf8").then(JSON.parse).catch(() => ({ events: [], sources: {} })), nimet = { sn: "Latest Supernovae", kom: "COBS ja JPL Horizons", tcrb: "AAVSO", len: "Launch Library 2 ja CelesTrak", met: "IMO-kalenteri" }, lahde = {}, events = [], virheet = [];
const oma = { sn: e => e.id !== "tcrb" && (e.k === "sn" || e.k === "nova"), kom: e => e.k === "kom", tcrb: e => e.id === "tcrb", len: e => e.k === "len", met: e => e.k === "met" };
const LAHTEET = { sn: supernovat, kom: komeetat, tcrb, len: lennot, met: parvet }, tulos = {}, virhe = {}, ennenK = k => (vanha.events ?? []).filter(oma[k]);
const KIERROKSIA = process.env.GITHUB_EVENT_NAME === "schedule" || process.env.NOPEA ? 3 : 1; // ajastettu haku yrittää vastaamatta jääneitä vielä 2 ja 4 minuutin päästä, omaa päivitystä ei viivytetä
for (let kierros = 0; kierros < KIERROKSIA; kierros++) {
  const puuttuu = Object.keys(LAHTEET).filter(k => !tulos[k]); if (kierros && puuttuu.length) await new Promise(ok => setTimeout(ok, process.env.NOPEA ? 5 : 120000 * kierros));
  for (const k of puuttuu) { if (k === "len") huomiot.length = 0; try { tulos[k] = await LAHTEET[k](ennenK(k)); } catch (e) { virhe[k] = e; } }
}
for (const k of Object.keys(LAHTEET)) {
  const ennen = ennenK(k), r = tulos[k];
  if (r) { events.push(...r.e); lahde[k] = { name: nimet[k], ok: true, at: new Date(NYT).toISOString(), data: r.tuore, ...(k === "len" && huomiot.length ? { huom: huomiot } : {}) }; console.log("OK    ", nimet[k] + ":", r.e.length, "ilmiötä, tiedot", r.tuore); }
  else { const e = virhe[k]; events.push(...ennen); lahde[k] = { ...vanha.sources?.[k], name: nimet[k], ok: false, error: e.message }; virheet.push(nimet[k] + " (" + e.message + ")"); console.log("VIRHE ", nimet[k] + ":", e.message, "- vanhat", ennen.length, "tietoa jäivät voimaan"); }
}
const tutut = new Map((vanha.events ?? []).map(e => [e.id, e.added ?? null])), eka = !vanha.auto; // ensimmäisellä ajolla mikään ei ole "uusi"
for (const e of events) { const a = tutut.has(e.id) ? tutut.get(e.id) : eka ? null : iso(NYT); if (a && ika(a) < 5) e.added = a; }
const uudet = events.filter(e => e.k !== "len" && e.added === iso(NYT) && !tutut.has(e.id)).map(e => e.n);
await writeFile(TIEDOSTO, `{"auto":true,"updated":${JSON.stringify(new Date(NYT).toISOString())},"ryhmat":${JSON.stringify({ ...vanha.ryhmat, ...ryhmat })},"sources":${JSON.stringify(lahde)},"events":[\n${events.map(e => JSON.stringify(e)).join(",\n")}\n]}\n`);
const loki = vertaa(await readFile(LOKI, "utf8").then(JSON.parse).catch(() => null), vanha.events ?? [], events, NYT, eka); await writeFile(LOKI, teksti(loki));
console.log("Yhteensä", events.length, "ilmiötä. Uusia:", uudet.join(", ") || "ei yhtään");
const vanhentunut = Object.entries(lahde).filter(([k, s]) => k !== "tcrb" && !s.ok && (!s.at || NYT - Date.parse(s.at) > 3 * VRK)).map(([, s]) => s.name); // T CrB on yksi tähti, joten sen puuttuminen näkyy varoituksena eikä kaada ajoa
if (process.env.GITHUB_OUTPUT) await appendFile(process.env.GITHUB_OUTPUT, `virheet=${virheet.join("; ").replace(/\n/g, " ")}\nvanhentunut=${vanhentunut.join(", ")}\nuudet=${uudet.join(", ")}\n`);
