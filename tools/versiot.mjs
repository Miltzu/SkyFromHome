// Lisää sivun omiin skripteihin sisällöstä lasketun tunnisteen (lennot.js?v=1a2b3c4d). Ilman sitä selain voi käyttää
// uuden sivun kanssa vanhaa tiedostoa välimuistista, ja sivu hajoaa. Ajetaan julkaisussa, muutosta ei tallenneta repoon.
import { createHash } from "node:crypto"; import { readFile, writeFile } from "node:fs/promises"; import { pathToFileURL } from "node:url";
export const merkitse = async (html, lue) => { const osat = html.split(/(<script src="[\w-]+\.js(?:\?v=\w+)?">)/); for (let i = 1; i < osat.length; i += 2) { const f = /src="([\w-]+\.js)/.exec(osat[i])[1]; osat[i] = `<script src="${f}?v=${createHash("sha256").update(await lue(f)).digest("hex").slice(0, 8)}">`; } return osat.join(""); };
if (import.meta.url === pathToFileURL(process.argv[1]).href) { const s = new URL("../site/", import.meta.url), k = new URL("kohde.js", s), t = createHash("sha256").update(await readFile(new URL("tahtikartta.js", s))).digest("hex").slice(0, 8);
  await writeFile(k, (await readFile(k, "utf8")).replace(/"tahtikartta\.js(\?v=\w+)?"/, `"tahtikartta.js?v=${t}"`)); // kohdenäkymä lataa tähtikartan itse
  const h = await merkitse(await readFile(new URL("index.html", s), "utf8"), f => readFile(new URL(f, s))); await writeFile(new URL("index.html", s), h); console.log(h.match(/[\w-]+\.js\?v=\w+/g).join(", ")); }
