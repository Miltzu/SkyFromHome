// Muutosloki: mitä ilmiölistalla vaihtui edelliseen hakuun verrattuna. Sivu näyttää tämän Päivitykset-osiossa.
export const KIRKKAUS = .3, PAIVIA = 10, RIVEJA = 40, SIIRTO = 30 * 6e4;
const avain = e => e.id.replace(/^at(?=\d)/, ""); // AT 2026abc muuttuu SN 2026abc:ksi, kun tyyppi varmistuu
export const vertaa = (loki, vanhat, uudet, nyt, eka) => {
  const viite = {}, t = new Date(nyt).toISOString(), rivit = [], ennen = new Map(vanhat.map(e => [avain(e), e])), lisaa = (l, e, muu) => rivit.push({ t, l, k: e.k, id: e.id, n: e.n, ...muu }), nyky = new Set(uudet.map(avain));
  for (const e of uudet) {
    const a = avain(e), v = ennen.get(a); if (e.mag != null) viite[a] = loki?.viite?.[a] ?? v?.mag ?? e.mag; if (eka) continue;
    if (!v) { if (e.k !== "len") lisaa("uusi", e, { b: e.mag, c: e.c }); continue; }
    if (v.n !== e.n) lisaa("nimi", e, { a: v.n, b: e.n });
    if (v.wait && !e.wait) lisaa("purkaus", e, { b: e.mag });
    if (e.mag != null && Math.abs(e.mag - viite[a]) >= KIRKKAUS - 1e-6) { lisaa("kirkkaus", e, { a: viite[a], b: e.mag }); viite[a] = e.mag; } // verrataan viimeksi kerrottuun, joten hidaskin muutos näkyy
    if (e.k === "len" && e.t && v.t && e.tarkka && v.tarkka && Math.abs(Date.parse(e.t) - Date.parse(v.t)) > SIIRTO) lisaa("aika", e, { a: v.t, b: e.t });
  }
  if (!eka) for (const v of vanhat) if (["sn", "nova", "kom"].includes(v.k) && !nyky.has(avain(v))) lisaa("pois", v, { a: v.mag });
  return { viite, rivit: [...rivit, ...(loki?.rivit ?? [])].filter(r => nyt - Date.parse(r.t) < PAIVIA * 864e5).slice(0, RIVEJA) };
};
export const teksti = l => `{"viite":${JSON.stringify(l.viite)},"rivit":[\n${l.rivit.map(r => JSON.stringify(r)).join(",\n")}\n]}\n`;
