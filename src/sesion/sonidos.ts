// Pitidos cortos para los checks del menú de la tele, hechos con Web Audio (casi sin coste).

let ac: AudioContext | undefined;

/** Hay que llamarlo tras una tecla o un clic: sin eso el navegador no deja sonar. */
export function activarSonido() {
  try {
    ac ??= new AudioContext();
    if (ac.state === 'suspended') ac.resume();
  } catch { /* sin sonido */ }
}

/** Notas (Hz) que suenan seguidas. */
export function pitido(notas: number[], dur = 0.12) {
  if (!ac) return;
  const t0 = ac.currentTime + 0.02;
  notas.forEach((f, i) => {
    const o = ac!.createOscillator(), g = ac!.createGain(), t = t0 + i * dur;
    o.type = 'triangle';
    o.frequency.value = f;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.3, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur * 1.6);
    o.connect(g).connect(ac!.destination);
    o.start(t);
    o.stop(t + dur * 1.8);
  });
}
