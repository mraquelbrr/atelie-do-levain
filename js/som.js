// Som do timer. O iPhone só deixa tocar depois de um toque na tela, por isso o som é preparado ao ligar o timer.
let ctx;
export function prepararSom() { try { ctx ||= new (window.AudioContext || window.webkitAudioContext)(); ctx.resume?.(); } catch { /* sem som neste aparelho */ } }
export function tocarSom() {
  navigator.vibrate?.([300, 150, 300]); if (!ctx) return; ctx.resume?.();
  for (let i = 0; i < 6; i++) {
    const o = ctx.createOscillator(), g = ctx.createGain(), t = ctx.currentTime + i * .45;
    o.frequency.value = i % 2 ? 880 : 660; g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(.35, t + .03); g.gain.exponentialRampToValueAtTime(.0001, t + .4);
    o.connect(g).connect(ctx.destination); o.start(t); o.stop(t + .42);
  }
}
