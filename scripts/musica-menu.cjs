// Genera public/assets/musica/menu-loop.mp3 (la música del menú de la tele) con Web Audio en Chromium.
// Uso: node scripts/musica-menu.cjs && ffmpeg -y -i /tmp/menu/menu-loop.wav -b:a 160k public/assets/musica/menu-loop.mp3
// Se pintan tres vueltas y se guarda la del medio, para que el bucle empalme sin corte.
const { chromium } = require('playwright');
const fs = require('fs');
(async () => {
  const b = await chromium.launch(); const p = await b.newPage();
  const data = await p.evaluate(async () => {
    const SR = 44100, BPM = 104, spb = 60 / BPM, st = spb / 4, BARS = 16, LOOP = BARS * 16 * st;
    const ac = new OfflineAudioContext(2, Math.ceil(LOOP * 3 * SR), SR);
    const N = (n) => 440 * Math.pow(2, (n - 69) / 12);
    const bus = ac.createGain(); bus.gain.value = 0.5;
    const lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 4200; lp.connect(bus);
    // Eco suave
    const del = ac.createDelay(); del.delayTime.value = spb * 0.75; const fb = ac.createGain(); fb.gain.value = 0.28; const wet = ac.createGain(); wet.gain.value = 0.22;
    lp.connect(del); del.connect(fb).connect(del); del.connect(wet).connect(bus);
    bus.connect(ac.destination);
    const noise = ac.createBuffer(1, SR, SR); const nd = noise.getChannelData(0); let s = 7; for (let i = 0; i < SR; i++) { s = (s * 16807) % 2147483647; nd[i] = (s / 2147483647) * 2 - 1; }
    const osc = (type, f, t, dur, vol, pan = 0, att = 0.01, f2) => {
      const o = ac.createOscillator(), g = ac.createGain(), pn = ac.createStereoPanner(); o.type = type; o.frequency.setValueAtTime(f, t); if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + dur);
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + att); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      pn.pan.value = pan; o.connect(g).connect(pn).connect(lp); o.start(t); o.stop(t + dur + 0.05);
    };
    const nz = (t, dur, vol, type, f) => { const src = ac.createBufferSource(), fl = ac.createBiquadFilter(), g = ac.createGain(); src.buffer = noise; fl.type = type; fl.frequency.value = f;
      g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur); src.connect(fl).connect(g).connect(lp); src.start(t, Math.random() * 0.5); src.stop(t + dur + 0.02); };
    // C – Am – F – G, y en la parte B: F – G – Em – Am – F – G – C – G
    const A = [[60, 64, 67], [57, 60, 64], [53, 57, 60], [55, 59, 62]];
    const Bp = [[53, 57, 60], [55, 59, 62], [52, 55, 59], [57, 60, 64], [53, 57, 60], [55, 59, 62], [60, 64, 67], [55, 59, 62]];
    const chords = [...A, ...A, ...Bp];
    // Melodía (pasos de semicorchea: [paso, nota, duración en pasos]) por compás; null = silencio
    const melA = [[[0, 76, 4], [4, 79, 2], [6, 76, 2], [8, 74, 4], [12, 72, 4]], [[0, 72, 4], [4, 76, 4], [8, 74, 6]], [[0, 72, 2], [2, 74, 2], [4, 76, 4], [8, 77, 2], [10, 76, 2], [12, 74, 4]], [[0, 74, 6], [8, 71, 4], [12, 67, 4]]];
    const melA2 = [[[0, 76, 4], [4, 79, 2], [6, 81, 2], [8, 79, 4], [12, 76, 4]], [[0, 72, 4], [4, 76, 4], [8, 81, 6]], [[0, 77, 2], [2, 76, 2], [4, 74, 4], [8, 72, 2], [10, 74, 2], [12, 77, 4]], [[0, 79, 8], [12, 74, 4]]];
    const melB = [[[0, 72, 6], [8, 69, 4], [12, 72, 4]], [[0, 74, 6], [8, 71, 4], [12, 74, 4]], [[0, 76, 4], [4, 74, 4], [8, 71, 8]], [[0, 72, 12]], [[0, 69, 2], [2, 72, 2], [4, 77, 4], [8, 76, 4], [12, 74, 4]], [[0, 74, 2], [2, 76, 2], [4, 79, 4], [8, 77, 4], [12, 74, 4]], [[0, 76, 4], [4, 72, 4], [8, 79, 8]], [[0, 74, 8], [8, 71, 4], [12, 74, 4]]];
    const mel = [...melA, ...melA2, ...melB];
    const T0 = 0;
    for (let rep = 0; rep < 3; rep++) for (let bar = 0; bar < BARS; bar++) {
      const tb = T0 + (rep * BARS + bar) * 16 * st, ch = chords[bar];
      for (let i = 0; i < 16; i++) {
        const t = tb + i * st + (i % 2 ? st * 0.1 : 0);
        if (i === 0 || i === 8 || (i === 10 && bar % 2)) osc('sine', 140, t, 0.25, 0.55, 0, 0.005, 45);
        if (i === 4 || i === 12) nz(t, 0.12, 0.22, 'bandpass', 2200);
        if (i % 2 === 0) nz(t, 0.03, i % 4 === 2 ? 0.08 : 0.05, 'highpass', 8000);
        if (i % 4 === 0) osc('triangle', N(ch[0] - 24), t, spb * 0.9, 0.32, 0);
        if (i % 4 === 2) osc('triangle', N(ch[0] - 12), t, spb * 0.4, 0.14, 0);
        // arpegio suave
        const arp = [0, 1, 2, 1, 0, 2, 1, 2][(i / 2) % 8 | 0];
        if (i % 2 === 0) osc('square', N(ch[arp] + 12), t, spb * 0.28, 0.025, i % 4 ? 0.4 : -0.4);
      }
      ch.forEach((n, k) => osc('triangle', N(n), tb, spb * 3.9, 0.045, (k - 1) * 0.5, 0.08));
      for (const [i, n, d] of mel[bar]) { osc('square', N(n), tb + i * st, d * st * 0.95, 0.05, 0.1, 0.01); osc('triangle', N(n + 12), tb + i * st, d * st * 0.9, 0.03, -0.1, 0.01); }
    }
    const buf = await ac.startRendering();
    const a = Math.round(LOOP * SR), n = Math.round(LOOP * SR);
    return { L: Array.from(buf.getChannelData(0).subarray(a, a + n)), R: Array.from(buf.getChannelData(1).subarray(a, a + n)), SR, LOOP };
  });
  const n = data.L.length, out = Buffer.alloc(44 + n * 4);
  out.write('RIFF', 0); out.writeUInt32LE(36 + n * 4, 4); out.write('WAVEfmt ', 8); out.writeUInt32LE(16, 16); out.writeUInt16LE(1, 20); out.writeUInt16LE(2, 22);
  out.writeUInt32LE(data.SR, 24); out.writeUInt32LE(data.SR * 4, 28); out.writeUInt16LE(4, 32); out.writeUInt16LE(16, 34); out.write('data', 36); out.writeUInt32LE(n * 4, 40);
  let peak = 0; for (let i = 0; i < n; i++) peak = Math.max(peak, Math.abs(data.L[i]), Math.abs(data.R[i]));
  const k = 0.89 / peak;
  for (let i = 0; i < n; i++) { out.writeInt16LE(Math.round(Math.max(-1, Math.min(1, data.L[i] * k)) * 32767), 44 + i * 4); out.writeInt16LE(Math.round(Math.max(-1, Math.min(1, data.R[i] * k)) * 32767), 46 + i * 4); }
  fs.mkdirSync('/tmp/menu', { recursive: true }); fs.writeFileSync('/tmp/menu/menu-loop.wav', out); console.log('loop', data.LOOP, 'peak', peak);
  await b.close();
})();
