// Taustamusiikki: selain syntetisoi sen itse, ja joka kerta siitä tulee vähän erilainen. Ei kelloja eikä kilkatusta:
// äänet ovat matalia tai keskikorkeita (alle 600 Hz), alkavat pehmeästi ja kulkevat alipäästösuotimen läpi.
//   revontulet - soinnut, jotka avautuvat ja sulkeutuvat, sekä hidas liukuva melodia
//   kiertorata - pehmeä pulssi, joka kulkee ja vähitellen kirkastuu ja tummuu
//   tyyni      - lähes liikkumaton matto
const Musiikki = (() => {
  // Soinnut: [basso, muut äänet]. Kaikki F-duurin ja D-mollin sävelistöä.
  const S = { dm: [38, 53, 57, 60, 64], bb: [34, 53, 57, 60, 62], f: [41, 52, 57, 60, 67], c: [36, 52, 55, 62, 64], gm: [43, 53, 58, 62, 65], am: [45, 52, 55, 60, 64] };
  const KULKU = { dm: ["bb", "gm", "f"], bb: ["f", "c", "gm"], f: ["c", "am", "dm"], c: ["dm", "am", "bb"], gm: ["dm", "c", "bb"], am: ["bb", "dm", "f"] }, ASTEIKKO = [0, 2, 4, 5, 7, 9, 10];
  const hz = m => 440 * 2 ** ((m - 69) / 12), r = (a, b) => a + Math.random() * (b - a), yksi = a => a[Math.floor(Math.random() * a.length)], raja = (x, a, b) => Math.min(b, Math.max(a, x));
  const kohina = (ctx, s, tee) => { const b = ctx.createBuffer(2, Math.floor(ctx.sampleRate * s), ctx.sampleRate); for (let c = 0; c < 2; c++) tee(b.getChannelData(c), b.length); return b; };

  const rakenna = (ctx, tyyli = "revontulet") => {
    const solmu = (n, arvot = {}) => { const x = ctx["create" + n](); for (const k in arvot) x[k] instanceof AudioParam ? x[k].value = arvot[k] : x[k] = arvot[k]; return x; };
    const ulos = solmu("Gain", { gain: 0 }), avaus = solmu("BiquadFilter", { type: "lowpass", frequency: 2600, Q: .2 }), alas = solmu("BiquadFilter", { type: "highpass", frequency: 45 }), tasaus = solmu("Gain", { gain: 2.5 }), puristin = solmu("DynamicsCompressor", { threshold: -14, ratio: 3, attack: .12, release: .9 });
    const kuiva = solmu("Gain", { gain: .55 }), kaiku = solmu("Convolver"), kaikuG = solmu("Gain", { gain: .8 });
    kaiku.buffer = kohina(ctx, 6, (d, n) => { let y = 0; for (let i = 0; i < n; i++) { const t = i / n; y += (Math.random() * 2 - 1 - y) * (.4 - .34 * t); d[i] = y * Math.min(1, i / (ctx.sampleRate * .05)) * (1 - t) ** 2.8; } });
    kuiva.connect(alas); kaiku.connect(kaikuG).connect(alas); alas.connect(avaus).connect(tasaus).connect(puristin).connect(ulos).connect(ctx.destination);
    // kaksi eripituista viivettä oikealle ja vasemmalle: hännät liikkuvat
    const viive = solmu("Gain", { gain: 1 }); for (const [s, p] of [[.62, -.7], [.93, .7]]) { const d = ctx.createDelay(2), f = solmu("BiquadFilter", { type: "lowpass", frequency: 1300 }), g = solmu("Gain", { gain: .42 }), q = solmu("StereoPanner", { pan: p }); d.delayTime.value = s; viive.connect(d); d.connect(f).connect(g).connect(d); f.connect(q); q.connect(kuiva); q.connect(kaiku); }
    const jaa = (x, k, e, v = 0) => { for (const [mihin, m] of [[kuiva, k], [kaiku, e], [viive, v]]) if (m) { const g = solmu("Gain", { gain: m }); x.connect(g).connect(mihin); } };
    const osk = (type, f, vire, a, b, mihin, voima) => { const o = solmu("Oscillator", { type, frequency: f, detune: vire }), g = solmu("Gain", { gain: voima }); o.connect(g).connect(mihin); o.start(a); o.stop(b); return o; };
    const aalto = (f, maara, a, b, param) => { const o = solmu("Oscillator", { frequency: f }), g = solmu("Gain", { gain: maara }); o.connect(g).connect(param); o.start(a); o.stop(b); };

    // Sointu: jokainen ääni nousee eri aikaan, hengittää omaa tahtiaan, ja sen suodin avautuu ja sulkeutuu
    const matto = (t, kesto, nuotit, taso, { nousu = 4, lasku = 6, tumma = 260, kirkas = 1500 } = {}) => nuotit.forEach((m, k) => {
      const a = t + (k ? r(0, kesto * .28) : 0), b = t + kesto, c = b + lasku * 1.8, f = solmu("BiquadFilter", { type: "lowpass", Q: .7, frequency: tumma }), g = solmu("Gain", { gain: 0 }), h = solmu("Gain", { gain: .72 }), p = solmu("StereoPanner"), huippu = a + (b - a) * r(.4, .7);
      f.frequency.setValueAtTime(tumma, a); f.frequency.exponentialRampToValueAtTime(kirkas * r(.65, 1.15) * (k ? 1 : .35), huippu); f.frequency.exponentialRampToValueAtTime(tumma, c);
      g.gain.setValueAtTime(0, a); g.gain.setTargetAtTime(taso * (k ? [.2, .2, .19, .15][k - 1] : .17), a, nousu / 3); g.gain.setTargetAtTime(0, b, lasku / 4);
      aalto(r(.09, .24), .28, a, c, h.gain); aalto(r(.04, .11), .6, a, c, p.pan);
      osk("sawtooth", hz(m), -7 + r(-2, 2), a, c, f, .5); osk("sawtooth", hz(m), 7 + r(-2, 2), a, c, f, .5); osk("triangle", hz(m), 0, a, c, f, .7); f.connect(g).connect(h).connect(p); jaa(p, k ? .8 : 1.1, k ? .55 : .12);
    });
    // Melodia: jousimainen, liukuu nuotista toiseen, vibrato herää vasta pitkällä äänellä
    let edellinen = 65; const melodia = (t, sointu, taso, n = 3 + Math.floor(r(0, 4))) => {
      const luokat = sointu.map(x => x % 12), alue = Array.from({ length: 20 }, (_, i) => 55 + i).filter(x => ASTEIKKO.includes(x % 12)), lahin = (x, ehto) => alue.filter(ehto).reduce((a, b) => Math.abs(b - x) < Math.abs(a - x) ? b : a), savel = [];
      let x = lahin(raja(edellinen + yksi([-4, 0, 3, 5]), 57, 72), y => luokat.includes(y % 12)); for (let i = 0; i < n; i++) { savel.push(x); const vika = i >= n - 2, askel = yksi([-5, -3, -2, 2, 2, 3, 5]); x = lahin(raja(x + askel, 56, 73), y => y !== x && (!vika || luokat.includes(y % 12))); } edellinen = savel.at(-1);
      const pit = savel.map((_, i) => i === n - 1 ? r(3.4, 5) : yksi([1.2, 1.8, 2.4, 3])), loppu = t + pit.reduce((a, b) => a + b, 0), f = solmu("BiquadFilter", { type: "lowpass", Q: .9, frequency: 500 }), g = solmu("Gain", { gain: 0 }), v = solmu("Gain", { gain: 0 }), w = solmu("Oscillator", { frequency: r(4.3, 5.1) }), z = loppu + 4, O = [["sawtooth", -4, .5], ["sawtooth", 5, .4], ["triangle", 0, .8]].map(q => osk(q[0], hz(savel[0]), q[1], t, z, f, q[2]));
      w.connect(v); w.start(t); w.stop(z); for (const o of O) v.connect(o.detune); let a = t; g.gain.setValueAtTime(0, t);
      savel.forEach((m, i) => { const kaari = Math.sin(Math.PI * (i + .8) / (n + .6)); if (i) for (const o of O) { o.frequency.setValueAtTime(hz(savel[i - 1]), a); o.frequency.exponentialRampToValueAtTime(hz(m), a + r(.16, .34)); }
        g.gain.setTargetAtTime(taso * .55 * (.5 + .5 * kaari), a, .16); g.gain.setTargetAtTime(taso * (.6 + .4 * kaari), a + .3, .45); f.frequency.setTargetAtTime(700 + 1100 * kaari, a, .7); v.gain.setTargetAtTime(0, a, .12); v.gain.setTargetAtTime(pit[i] > 2 ? 13 : 5, a + pit[i] * .4, .6); a += pit[i]; });
      g.gain.setTargetAtTime(0, loppu - .6, .9); f.connect(g); jaa(g, .5, .7, .45); return loppu - t;
    };
    // Aurinkotuuli: kohinan pyyhkäisy, joka nousee, kulkee kaiuttimesta toiseen ja häipyy
    const tuuliP = kohina(ctx, 5, (d, n) => { let y = 0; for (let i = 0; i < n; i++) { y = .93 * y + .07 * (Math.random() * 2 - 1); d[i] = y * 3; } });
    const tuuli = (t, kesto, taso) => { const s = solmu("BufferSource", { buffer: tuuliP, loop: true }), f = solmu("BiquadFilter", { type: "bandpass", Q: 1.1, frequency: 180 }), g = solmu("Gain", { gain: 0 }), p = solmu("StereoPanner"), A = yksi([-1, 1]) * .8, h = t + kesto * r(.45, .65); f.frequency.setValueAtTime(180, t); f.frequency.exponentialRampToValueAtTime(r(700, 1500), h); f.frequency.exponentialRampToValueAtTime(200, t + kesto); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(taso * .5, h); g.gain.linearRampToValueAtTime(0, t + kesto); p.pan.setValueAtTime(-A, t); p.pan.linearRampToValueAtTime(A, t + kesto); s.connect(f).connect(g).connect(p); jaa(p, .6, .8); s.start(t); s.stop(t + kesto + .1); };

    let nimi = yksi(["dm", "f", "bb"]), n = 0, kuvio = [0, 2, 1, 3, 0, 4, 2, 3]; const alkuvaihe = r(0, 1);
    const seuraavaSointu = () => { const s = S[nimi]; nimi = yksi(KULKU[nimi]); return s; };
    const osat = {
      revontulet(t) { // voima nousee ja laskee noin kahden minuutin kaarena
        const s = seuraavaSointu(), kaari = .5 - .5 * Math.cos(2 * Math.PI * (n / 8 + .12)), kesto = r(11, 17); matto(t, kesto, kaari < .25 ? s.slice(0, 4) : s, .75 + .45 * kaari, { kirkas: 700 + 1500 * kaari, nousu: r(2.6, 4.5) });
        if (n % 4 !== 3) melodia(t + r(1.5, 4), s, .1 + .05 * kaari); if (n % 3 === 1) tuuli(t + r(0, 4), r(9, 14), .16 + .12 * kaari); if (kaari > .7) matto(t + kesto * .35, kesto * .5, [s[0] + 12, s[2] + 12], .34, { nousu: 3, kirkas: 1300 }); return kesto;
      },
      kiertorata(t) {
        const s = seuraavaSointu(), isku = 60 / 74, kesto = isku * 16, vaihe = 2 * Math.PI * (n / 9 + alkuvaihe * .2), kaari = .5 - .5 * Math.cos(vaihe), sav = [s[0] + 12, s[1], s[2], s[3], s[1] + 12].map(m => m > 66 ? m - 12 : m);
        if (n) kuvio[Math.floor(r(0, 8))] = Math.floor(r(0, 5)); // kuvio muuttuu yhden askeleen kerrallaan
        for (let i = 0; i < 32; i++) { if (i % 8 && Math.random() < .14 - .1 * kaari) continue;
          const a = t + i * isku / 2 + r(0, .012), m = sav[kuvio[i % 8]], f = solmu("BiquadFilter", { type: "lowpass", Q: 1.6 }), g = solmu("Gain", { gain: 0 }), p = solmu("StereoPanner", { pan: .45 * Math.sin(i * .7 + n) }), k = .5 - .5 * Math.cos(2 * Math.PI * (n + i / 32) / 9 + alkuvaihe), paino = (i % 8 === 0 ? 1 : i % 4 === 0 ? .82 : r(.5, .72)) * (.55 + .45 * k);
          f.frequency.setValueAtTime(230 + 260 * k, a); f.frequency.linearRampToValueAtTime(380 + 1250 * k * paino, a + .07); f.frequency.setTargetAtTime(230 + 200 * k, a + .07, .2); g.gain.setValueAtTime(0, a); g.gain.linearRampToValueAtTime(.25 * paino, a + .045); g.gain.setTargetAtTime(0, a + .1, .17); osk("sawtooth", hz(m), -4, a, a + 1.2, f, .6); osk("triangle", hz(m), 4, a, a + 1.2, f, .8); f.connect(g).connect(p); jaa(p, .8, .28, .38); }
        for (let i = 0; i < 4; i++) matto(t + i * isku * 4, isku * 3, [s[0]], .5 + .3 * kaari, { nousu: .7, lasku: 1.6, tumma: 120, kirkas: 700 }); // hengittävä basso
        matto(t, kesto, s.slice(1), .38 + .4 * kaari, { nousu: 3.5, kirkas: 600 + 900 * kaari }); if (n % 3 === 2) melodia(t + isku * yksi([2, 4]), s, .1, 4); if (n % 4 === 1) tuuli(t + kesto * .4, kesto * .6, .2); return kesto;
      },
      tyyni(t) { const s = seuraavaSointu(); matto(t, 24, s, .85, { nousu: 9, lasku: 11, tumma: 300, kirkas: 650 }); if (n % 3 === 1) tuuli(t + 4, 16, .1); return 24; }
    };
    let seuraava = 0; return { ulos, avaus, ajasta(mihin) { if (seuraava < ctx.currentTime) seuraava = ctx.currentTime + .1; while (seuraava < mihin) { seuraava += osat[tyyli](seuraava); n++; } } };
  };

  let ctx = null, m = null, nyky = "revontulet", kello = 0, voima = .5, soi = false, lepo = 0, auki = false;
  const taso = (v, s) => { const g = m.ulos.gain, t = ctx.currentTime; g.cancelScheduledValues(t); g.setValueAtTime(g.value, t); g.linearRampToValueAtTime(.62 * v ** 1.25, t + s); }, savy = s => m.avaus.frequency.setTargetAtTime(auki ? 4200 : 2600, ctx.currentTime, s);
  return {
    rakenna,
    get soi() { return soi; },
    async paalle(v, tyyli) {
      voima = v ?? voima; if (!ctx) ctx = new (window.AudioContext || window.webkitAudioContext)(); clearTimeout(lepo); soi = true; await ctx.resume(); if (!soi) return;
      if (!m || (tyyli && tyyli !== nyky)) { if (m) { const vanha = m.ulos; taso(0, 1.8); setTimeout(() => vanha.disconnect(), 2000); } nyky = tyyli ?? nyky; m = rakenna(ctx, nyky); savy(.1); }
      const M = m; M.ajasta(ctx.currentTime + 30); clearInterval(kello); kello = setInterval(() => M.ajasta(ctx.currentTime + 30), 6000); taso(voima, 3);
    },
    pois(s = 2) { if (!ctx || !m) return; soi = false; clearInterval(kello); taso(0, s); clearTimeout(lepo); lepo = setTimeout(() => { if (!soi) ctx.suspend(); }, s * 1000 + 200); },
    voimakkuus(v) { voima = v; if (soi) taso(v, .3); },
    avaruus(on) { auki = on; if (m) savy(3); }   // 3D-näkymässä sointi avautuu
  };
})();
