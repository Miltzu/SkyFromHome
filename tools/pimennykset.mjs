// Auringonpimennysten taulukko sivulle: node tools/pimennykset.mjs. Pimennykset tunnetaan vuosiksi eteenpäin, joten tätä ei tarvitse ajaa päivittäin.
// Jokaisesta tallennetaan Kuun ja Auringon paikka Maan suhteen puolen tunnin välein. Sivu laskee niistä, mitä valitulla paikalla näkyy.
import { createRequire } from "node:module";
import { writeFile } from "node:fs/promises";
const vaadi = createRequire(import.meta.url), A = vaadi("./vendor/astronomy.cjs"), P = vaadi("../site/pimennys.js"), KM = 149597870.7, R = 6378.137, ALKU = "2026-12-01", LOPPU = "2037-01-01";
const ALUEET = { "2027-02-06": "Chile, Argentiina, Atlantti ja Länsi-Afrikan rannikko", "2027-08-02": "Etelä-Espanja, Pohjois-Afrikka, Egypti ja Arabian niemimaa", "2028-01-26": "Ecuador, Peru, Brasilia, Espanja ja Portugali", "2028-07-22": "Australia ja Uusi-Seelanti", "2029-01-14": "Kanada, Yhdysvallat ja Meksiko", "2029-06-12": "Grönlanti, Kanada, Alaska ja Pohjoismaat", "2029-07-11": "Etelä-Amerikan eteläkärki", "2029-12-05": "Etelämanner", "2030-06-01": "Tunisia, Kreikka, Turkki, Venäjä, Kazakstan, Kiina ja Japani", "2030-11-25": "Namibia, Botswana, Etelä-Afrikka ja Australia", "2031-05-21": "Angola, Kongo, Sambia, Tansania, Intia, Malesia ja Indonesia", "2031-11-14": "Tyynimeri", "2032-05-09": "Eteläinen Atlantti", "2032-11-03": "Venäjä, Kiina, Mongolia ja Japani", "2033-03-30": "Alaska ja Jäämeri", "2033-09-23": "Etelämanner ja Etelä-Amerikan eteläosat", "2034-03-20": "Nigeria, Tšad, Sudan, Egypti, Saudi-Arabia, Iran, Intia ja Kiina", "2034-09-12": "Chile, Bolivia, Argentiina, Paraguay ja Brasilia", "2035-03-09": "Uusi-Seelanti ja Tyynimeri", "2035-09-02": "Kiina, Pohjois-Korea, Japani ja Tyynimeri", "2036-02-27": "Etelämanner ja Uusi-Seelanti", "2036-07-23": "Etelämanner", "2036-08-21": "Pohjoismaat, Venäjä, Grönlanti ja Länsi-Eurooppa" }; // tarkistettu maiden rajoja vasten
const suunta = (body, t) => { // apparentti paikka Maahan kiinnitettynä: pituus, deklinaatio ja etäisyys Maan säteinä
  const v = A.RotateVector(A.Rotation_EQJ_EQD(t), A.GeoVector(body, t, true)), d = Math.hypot(v.x, v.y, v.z), lon = Math.atan2(v.y, v.x) * 180 / Math.PI - A.SiderealTime(t) * 15;
  return [+(((lon % 360) + 540) % 360 - 180).toFixed(5), +(Math.asin(v.z / d) * 180 / Math.PI).toFixed(5), +(d * KM / R).toFixed(4)];
};
const ulos = []; let e = A.SearchGlobalSolarEclipse(new Date(ALKU));
while (e.peak.date < new Date(LOPPU)) {
  const h = e.peak.date.getTime(), paiva = e.peak.date.toISOString().slice(0, 10), t0 = Math.round(h / 18e5) * 18e5 - 7 * 18e5, k = [], a = [];
  for (let i = 0; i < 15; i++) { const t = A.MakeTime(new Date(t0 + i * 18e5)), m = suunta("Moon", t), s = suunta("Sun", t); k.push(m); a.push(s); }
  if (!ALUEET[paiva]) throw Error("alue puuttuu: " + paiva);
  ulos.push({ id: "p" + paiva.replaceAll("-", ""), tyyppi: e.kind, huippu: new Date(h).toISOString().slice(0, 19) + "Z", lat: e.latitude === undefined ? null : +e.latitude.toFixed(2), lon: e.longitude === undefined ? null : +e.longitude.toFixed(2), alue: ALUEET[paiva], t0, kuu: k, aur: a.map(x => x.slice(0, 2)), ad: a[7][2] });
  if (e.kind !== "partial") { const p = ulos.at(-1), laji = new Set(P.rata(p).map(q => { const x = P.tila(p, q.t, q.lat, q.lon); return x.b > x.a; })); if (laji.size > 1) p.tyyppi = "hybrid"; } // renkaasta täydelliseksi ja takaisin
  e = A.NextGlobalSolarEclipse(e.peak);
}
await writeFile(new URL("../site/pimennykset.js", import.meta.url), "// Tiedoston tekee tools/pimennykset.mjs (astronomy-engine). Kuu ja Aurinko puolen tunnin välein: pituus, deklinaatio, etäisyys Maan säteinä.\nconst PIMENNYKSET=[\n" + ulos.map(x => JSON.stringify(x)).join(",\n") + "\n];\nif (typeof module !== \"undefined\") module.exports = { PIMENNYKSET };\n");
console.log(ulos.length, "pimennystä:", ulos.map(x => x.huippu.slice(0, 10) + " " + x.tyyppi).join(", "));
