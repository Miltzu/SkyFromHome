# Paikkahaun nimilista sivulle: pip install geonamescache, sitten python3 tools/paikat.py. Paikat: GeoNames, CC BY 4.0.
# Suomen paikoista mukana ovat kaikki listalla olevat, muualta suurimmat kaupungit. Rivi: nimi, muut hakunimet, maa, leveys, pituus, asukkaita tuhansina.
import json, os, re, unicodedata
import geonamescache

SUOMEKSI = {"Stockholm": "Tukholma", "Gothenburg": "Göteborg", "Göteborg": "Göteborg", "Copenhagen": "Kööpenhamina", "Tallinn": "Tallinna", "Tartu": "Tartto", "Pärnu": "Pärnu", "Riga": "Riika", "Vilnius": "Vilna", "Warsaw": "Varsova", "Kraków": "Krakova", "Prague": "Praha", "Vienna": "Wien", "Berlin": "Berliini", "Hamburg": "Hampuri", "Frankfurt am Main": "Frankfurt", "Munich": "München", "Köln": "Köln", "Brussels": "Bryssel", "Antwerpen": "Antwerpen", "The Hague": "Haag", "Paris": "Pariisi", "Nice": "Nizza", "London": "Lontoo", "Edinburgh": "Edinburgh", "Geneva": "Geneve", "Rome": "Rooma", "Milan": "Milano", "Venice": "Venetsia", "Florence": "Firenze", "Naples": "Napoli", "Turin": "Torino", "Genoa": "Genova", "Athens": "Ateena", "Thessaloníki": "Thessaloniki", "Lisbon": "Lissabon", "Sevilla": "Sevilla", "Las Palmas de Gran Canaria": "Las Palmas, Gran Canaria", "Santa Cruz de Tenerife": "Santa Cruz, Teneriffa", "Moscow": "Moskova", "Saint Petersburg": "Pietari", "Petrozavodsk": "Petroskoi", "Vyborg": "Viipuri", "Murmansk": "Murmansk", "Kyiv": "Kiova", "Odesa": "Odessa", "Bucharest": "Bukarest", "Belgrade": "Belgrad", "Reykjavík": "Reykjavik", "Tromsø": "Tromssa", "Vadsø": "Vesisaari", "Kirkenes": "Kirkkoniemi", "Luleå": "Luulaja", "Umeå": "Uumaja", "Haparanda": "Haaparanta", "Kiruna": "Kiiruna", "Istanbul": "Istanbul", "Jerusalem": "Jerusalem", "Cairo": "Kairo", "Luxor": "Luxor", "Tangier": "Tanger", "Marrakesh": "Marrakech", "Cape Town": "Kapkaupunki", "Beijing": "Peking", "Tokyo": "Tokio", "Seoul": "Soul", "Singapore": "Singapore", "New Delhi": "New Delhi", "Bangkok": "Bangkok", "Jakarta": "Jakarta", "Mexico City": "México", "Chéngguān Qū": "Lhasa", "Chengguan Qu": "Lhasa", "Havana": "Havanna", "Rio de Janeiro": "Rio de Janeiro"}
SUOMESSA = {"Raseborg": "Raasepori", "Sibbo": "Sipoo", "Jakobstad": "Pietarsaari", "Korsholm": "Mustasaari", "Väståboland": "Länsi-Turunmaa", "Ekenäs": "Tammisaari", "Lovisa": "Loviisa", "Pargas": "Parainen", "Närpes": "Närpiö", "Karis": "Karjaa", "Nykarleby": "Uusikaarlepyy", "Kronoby": "Kruunupyy", "Vörå": "Vöyri", "Kristinestad": "Kristiinankaupunki", "Larsmo": "Luoto", "Malax": "Maalahti", "Ingå": "Inkoo", "Pojo": "Pohja", "Kimito": "Kemiö", "Nickby": "Nikkilä", "Pernå": "Pernaja", "Korsnäs": "Korsnäs", "Smedsby": "Sepänkylä", "Bennäs": "Pännäinen"}
PELKISTA = set("KW QA BH BD IN PK IR IQ SA YE OM AE SY JO LB IL PS EG LY MA DZ TN SD CN JP KR KP TH MM KH LA NP LK AF RU UA BY KZ UZ TM KG TJ GE AM MN ET ER ID MY PH MR SO TW".split())   # translitteroinnin apumerkit pois
IHMISET = 100_000
kaikki = geonamescache.GeonamesCache(min_city_population=500).get_cities().values()
norm = lambda s: "".join(c for c in unicodedata.normalize("NFD", s.lower()) if not unicodedata.combining(c))
lahi = {"SE": 5000, "NO": 5000, "EE": 3000, "DK": 20000, "IS": 1500, "LV": 15000, "LT": 20000, "ES": 60000, "GR": 40000, "PT": 40000, "DE": 60000, "GB": 70000, "US": 60000}
rivit, nahty = [], {}
for x in sorted(kaikki, key=lambda q: -q["population"]):
    maa, n = x["countrycode"], x["name"]
    if maa != "FI" and x["population"] < lahi.get(maa, IHMISET): continue
    fi = SUOMESSA.get(n) if maa == "FI" else SUOMEKSI.get(n)
    nimi = fi or n
    if not re.search(r"[a-zA-Z]", nimi): continue
    if maa in PELKISTA: nimi = "".join(c for c in unicodedata.normalize("NFD", nimi) if not unicodedata.combining(c)).replace("‘", "").replace("’", "'")
    avain = (norm(nimi), maa); la, lo = round(x["latitude"], 2), round(x["longitude"], 2)
    if any(abs(la - a) < .3 and abs(lo - o) < .6 for a, o in nahty.get(avain, [])): continue   # sama paikka kahdesti
    if maa != "FI" and avain in nahty: continue
    if maa in ("CN", "IN", "JP", "KR", "TW", "ID", "PH") and x["population"] < 400_000 and not fi: continue   # tiheissä maissa vain suuret
    nahty.setdefault(avain, []).append((la, lo))
    muut = {n} - {nimi}
    if maa == "FI": muut |= {a for a in x["alternatenames"] if re.fullmatch(r"[A-ZÅÄÖ][a-zåäöé\- ]{2,}", a) and norm(a) != norm(nimi) and a in ("Esbo", "Vasa", "Åbo", "Helsingfors", "Tammerfors", "Uleåborg", "Björneborg", "Mariehamn", "Karleby", "Jakobstad", "Pietarsaari", "Uusikaarlepyy", "Kristiinankaupunki", "Närpiö", "Sipoo", "Nikkilä", "Tammisaari", "Hanko", "Porvoo", "Loviisa", "Parainen", "Kemiö", "Karjaa", "Pohja", "Inkoo", "Siuntio", "Kirkkonummi", "Raasepori", "Maalahti", "Mustasaari", "Vöyri", "Maksamaa", "Kruunupyy", "Luoto", "Pedersöre")}
    rivit.append([nimi, ",".join(sorted(muut)), maa, la, lo, round(x["population"] / 1000)])
ulos = os.path.join(os.path.dirname(__file__), "..", "site", "paikat.js")
with open(ulos, "w", encoding="utf-8") as f:
    f.write("// Tiedoston tekee tools/paikat.py. Paikat: GeoNames (geonames.org), CC BY 4.0.\nconst PAIKKALISTA=" + json.dumps(rivit, ensure_ascii=False, separators=(",", ":")) + ";\nif (typeof module !== \"undefined\") module.exports = { PAIKKALISTA };\n")
print(len(rivit), "paikkaa, Suomessa", sum(r[2] == "FI" for r in rivit), os.path.getsize(ulos) // 1024, "kt")
