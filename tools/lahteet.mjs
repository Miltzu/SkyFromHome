// Lähteiden tulkinta: jokainen funktio saa raakatekstin ja palauttaa siistit rivit. Ei verkkoa, joten nämä voi testata.
import { createRequire } from "node:module";
const Astronomy = createRequire(import.meta.url)("./vendor/astronomy.cjs");

const TAHDISTOT = { Andromeda: "Andromeda", Antlia: "Ilmapumppu", Apus: "Paratiisilintu", Aquarius: "Vesimies", Aquila: "Kotka", Ara: "Alttari", Aries: "Oinas", Auriga: "Ajomies", Bootes: "Karhunvartija", Caelum: "Kaiverrin", Camelopardalis: "Kirahvi", Cancer: "Krapu", "Canes Venatici": "Ajokoirat", "Canis Major": "Iso koira", "Canis Minor": "Pieni koira", Capricornus: "Kauris", Carina: "Köli", Cassiopeia: "Kassiopeia", Centaurus: "Kentauri", Cepheus: "Kefeus", Cetus: "Valaskala", Chamaeleon: "Kameleontti", Circinus: "Harppi", Columba: "Kyyhkynen", "Coma Berenices": "Bereniken hiukset", "Corona Australis": "Etelän kruunu", "Corona Borealis": "Pohjan kruunu", Corvus: "Korppi", Crater: "Malja", Crux: "Etelän risti", Cygnus: "Joutsen", Delphinus: "Delfiini", Dorado: "Kultakala", Draco: "Lohikäärme", Equuleus: "Pieni hevonen", Eridanus: "Eridanus", Fornax: "Sulatusuuni", Gemini: "Kaksoset", Grus: "Kurki", Hercules: "Herkules", Horologium: "Heilurikello", Hydra: "Vesikäärme", Hydrus: "Etelän vesikäärme", Indus: "Intiaani", Lacerta: "Sisilisko", Leo: "Leijona", "Leo Minor": "Pieni leijona", Lepus: "Jänis", Libra: "Vaaka", Lupus: "Susi", Lynx: "Ilves", Lyra: "Lyyra", Mensa: "Pöytävuori", Microscopium: "Mikroskooppi", Monoceros: "Yksisarvinen", Musca: "Kärpänen", Norma: "Kulmaviivain", Octans: "Oktantti", Ophiuchus: "Käärmeenkantaja", Orion: "Orion", Pavo: "Riikinkukko", Pegasus: "Pegasus", Perseus: "Perseus", Phoenix: "Feeniks", Pictor: "Maalari", Pisces: "Kalat", "Piscis Austrinus": "Etelän kala", Puppis: "Peräkeula", Pyxis: "Kompassi", Reticulum: "Verkko", Sagitta: "Nuoli", Sagittarius: "Jousimies", Scorpius: "Skorpioni", Sculptor: "Kuvanveistäjä", Scutum: "Kilpi", Serpens: "Käärme", Sextans: "Sekstantti", Taurus: "Härkä", Telescopium: "Kaukoputki", Triangulum: "Kolmio", "Triangulum Australe": "Etelän kolmio", Tucana: "Tukaani", "Ursa Major": "Iso karhu", "Ursa Minor": "Pieni karhu", Vela: "Purje", Virgo: "Neitsyt", Volans: "Lentokala", Vulpecula: "Kettu" };
const KIRJASTON_NIMI = { Antila: "Antlia", Camelopardis: "Camelopardalis", "Pisces Austrinus": "Piscis Austrinus" }; // astronomy-engine kirjoittaa nämä omalla tavallaan
export const tahdisto = (ra, dec) => { const n = Astronomy.Constellation(ra / 15, dec).name; return TAHDISTOT[KIRJASTON_NIMI[n] ?? n] ?? n; };

export const mediaani = a => { const s = [...a].sort((x, y) => x - y), n = s.length; return n ? (s[(n - 1) >> 1] + s[n >> 1]) / 2 : NaN; };
const kulma = s => { const m = /^([+-]?)(\d+):(\d+)(?::([\d.]+))?$/.exec(s); if (!m) return NaN; const v = +m[2] + m[3] / 60 + (m[4] ?? 0) / 3600; return m[1] === "-" ? -v : v; };
export const astetta = (ra, de) => [kulma(ra) * 15, kulma(de)];
const siisti = h => h.replace(/<[^>]*>/g, " ").replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(+n)).replace(/\s+/g, " ").trim();
const pvm = s => /^\d{4}\/\d\d\/\d\d/.test(s ?? "") ? s.slice(0, 10).replaceAll("/", "-") : null;

// Latest Supernovae, ohjelmille tarkoitettu lista aktiivisista kohteista. Sarakkeet tunnistetaan otsikoista.
export function supernovat(html) {
  const luotu = pvm(/re-generated at:?\s*(\d{4}\/\d\d\/\d\d)/i.exec(siisti(html.slice(0, 20000)))?.[1]);
  let sar = null; const out = [];
  for (const osa of html.split(/<tr\b[^>]*>/i).slice(1)) {
    const c = osa.split(/<t[dh]\b[^>]*>/i).slice(1).map(siisti);
    if (!sar) { const o = c.map(x => x.toLowerCase().replace(/[^a-z]/g, "")), i = n => o.findIndex(x => x === n); if (i("ra") >= 0 && i("latestmag") >= 0) sar = { nimi: i("sn"), host: i("hostgalaxy"), ra: i("ra"), de: i("decl"), mag: i("latestmag"), nahty: i("lastobserved"), tyyppi: i("type"), z: i("z"), max: i("maxmag"), maxPvm: i("maxmagdate"), loyd: i("firstobserved"), kuka: i("discoverers") }; continue; }
    const g = k => sar[k] >= 0 ? c[sar[k]] ?? "" : "", [ra, dec] = astetta(g("ra"), g("de")), mag = parseFloat(g("mag"));
    if (!g("nimi") || !Number.isFinite(ra + dec) || !Number.isFinite(mag)) continue;
    out.push({ nimi: g("nimi"), host: g("host"), raTxt: g("ra"), deTxt: g("de"), ra, dec, mag, nahty: pvm(g("nahty")), tyyppi: g("tyyppi"), z: parseFloat(g("z")) || null, max: parseFloat(g("max")) || null, maxPvm: pvm(g("maxPvm")), loyd: pvm(g("loyd")), kuka: g("kuka") });
  }
  if (out.length < 5) { // varalla: sama tieto pelkästä tekstistä, jos taulukon merkintä joskus muuttuu
    const P = "\\d{4}/\\d\\d/\\d\\d", re = new RegExp(`^(AT\\S+|\\d{4}\\S+|\\S+)\\s+(.+?)\\s+(\\d\\d:\\d\\d:\\d\\d(?:\\.\\d+)?)\\s*([+-]\\d\\d:\\d\\d:\\d\\d(?:\\.\\d+)?)\\s.*?(\\d{1,2}\\.\\d+)\\*?\\s+(${P})\\s+(\\S+)\\s+(\\S+)\\s+(\\d{1,2}\\.\\d+)\\*?\\s+(${P})\\s+(${P})`);
    out.length = 0; for (const osa of html.split(/<tr\b[^>]*>|<br\s*\/?>|\n/i)) { const m = re.exec(siisti(osa)); if (!m) continue; const [ra, dec] = astetta(m[3], m[4]); out.push({ nimi: m[1], host: m[2], raTxt: m[3], deTxt: m[4], ra, dec, mag: +m[5], nahty: pvm(m[6]), tyyppi: m[7], z: parseFloat(m[8]) || null, max: +m[9], maxPvm: pvm(m[10]), loyd: pvm(m[11]), kuka: "" }); }
  }
  return { luotu, rivit: out };
}

// COBS: harrastajien komeettahavainnot. Kirkkaus on tuoreimpien havaintojen mediaani, ei mallin ennuste.
export function komeettahavainnot(objects) {
  const m = new Map();
  for (const o of objects) { const mag = parseFloat(o.magnitude), t = Date.parse(o.obs_date.replace(" ", "T") + "Z"); if (o.comet?.component || !Number.isFinite(mag + t) || o.comet_visibility) continue; const k = o.comet.name; if (!m.has(k)) m.set(k, { nimi: k, koko: o.comet.fullname, h: [] }); m.get(k).h.push([t, mag]); }
  return [...m.values()].map(c => {
    c.h.sort((a, b) => b[0] - a[0]); const uusin = c.h[0][0], tuore = c.h.filter(q => uusin - q[0] < 6 * 864e5).slice(0, 9).map(q => q[1]), vanha = c.h.filter(q => uusin - q[0] >= 10 * 864e5).map(q => q[1]);
    return { nimi: c.nimi, koko: c.koko, mag: +mediaani(tuore).toFixed(1), kpl: tuore.length, nahty: new Date(uusin).toISOString().slice(0, 10), muutos: vanha.length >= 3 && tuore.length >= 3 ? +(mediaani(tuore) - mediaani(vanha)).toFixed(1) : null };
  });
}

// JPL Horizons, CSV-muotoinen efemeridi asteina
export function efemeridi(result) {
  const m = /\$\$SOE([\s\S]*?)\$\$EOE/.exec(result); if (!m) throw Error("Horizons: ei efemeridiä (" + result.trim().slice(0, 160).replace(/\s+/g, " ") + ")");
  const KK = { Jan: "01", Feb: "02", Mar: "03", Apr: "04", May: "05", Jun: "06", Jul: "07", Aug: "08", Sep: "09", Oct: "10", Nov: "11", Dec: "12" };
  return m[1].trim().split("\n").map(r => { const c = r.split(",").map(x => x.trim()), d = /^(\d{4})-(\w{3})-(\d\d)/.exec(c[0]), n = c.slice(1).filter(x => /^[+-]?\d+\.\d+$/.test(x)).map(Number); if (!d || n.length < 2) throw Error("Horizons: outo rivi " + r); return [`${d[1]}-${KK[d[2]]}-${d[3]}`, n[0], n[1]]; });
}

// AAVSO: tähden visuaaliset ja V-havainnot. Mediaani sietää yksittäiset virhehavainnot.
const kirkkaus = h => {
  h.sort((a, b) => b[0] - a[0]); if (h.length < 3) throw Error("AAVSO: liian vähän havaintoja"); const t = h.filter(q => h[0][0] - q[0] < 1.5), q = (t.length >= 3 ? t : h.slice(0, 5)).slice(0, 25).map(x => x[1]);
  return { mag: +mediaani(q).toFixed(1), kpl: q.length, nahty: new Date((h[0][0] - 2440587.5) * 864e5).toISOString().slice(0, 10) };
};
// Varareitti: AAVSO:n hakusivun taulukko, uusin ensin. Sarakkeet: #, tähti, havaitsija, JD, UTC, mag, virhe, suodin, tapa.
export const havaintorivit = html => [...html.matchAll(/<tr\b[^>]*>([\s\S]*?)<\/tr>/gi)].map(r => [...r[1].matchAll(/<td\b[^>]*>([\s\S]*?)<\/td>/gi)].map(c => c[1].replace(/<[^>]*>/g, " ").replace(/&nbsp;/g, " ").replace(/\s+/g, " ").trim())).filter(c => c.length >= 9 && c[1].toUpperCase() === "T CRB" && ["Johnson V", "Visual"].includes(c[7])).map(c => [Number(c[3] || NaN), Number(c[5] || NaN)]).filter(q => q[0] > 2.4e6 && q[1] > -5 && q[1] < 20);
export const tahtisivulta = kirkkaus;
export function tahtihavainnot(teksti) {
  const r = teksti.trim().split(/\r?\n/).map(x => x.split("@@@")), o = r[0], i = n => o.indexOf(n); if (i("JD") < 0 || i("mag") < 0) throw Error("AAVSO: otsikkorivi puuttuu");
  const h = r.slice(1).filter(c => ["V", "Vis."].includes(c[i("band")]) && c[i("fainterThan")] !== "1").map(c => [+c[i("JD")], +c[i("mag")]]).filter(q => Number.isFinite(q[0] + q[1]));
  return kirkkaus(h);
}

// Vuosittaiset tähdenlentoparvet: kk-pp, säteilypiste, lentoja tunnissa ihanneoloissa (IMO)
export const PARVET = [
  ["Kvadrantidit", "12-28", "01-12", "01-04", "3.–4.1.", 230, 49, 80], ["Lyridit", "04-14", "04-30", "04-22", "22.4.", 271, 34, 18], ["Eta-akvaridit", "04-19", "05-28", "05-06", "6.5.", 338, -1, 50],
  ["Etelän delta-akvaridit", "07-12", "08-23", "07-31", "31.7.", 340, -16, 25], ["Perseidit", "07-17", "08-24", "08-13", "12.–13.8.", 48, 58, 100], ["Drakonidit", "10-06", "10-10", "10-09", "8.–9.10.", 263, 56, 5],
  ["Orionidit", "10-02", "11-07", "10-21", "21.10.", 95, 16, 20], ["Leonidit", "11-06", "11-30", "11-17", "17.11.", 152, 22, 10], ["Geminidit", "12-04", "12-20", "12-14", "13.–14.12.", 112, 33, 150], ["Ursidit", "12-17", "12-26", "12-22", "22.–23.12.", 217, 76, 10]
];
