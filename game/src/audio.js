// Procedural WebAudio: engine note tied to speed, skid noise while
// drifting, countdown beeps and a finish chime. No audio files needed.
export function makeAudio() {
  let ctx = null, engine = null, engineGain = null, skid = null, skidGain = null;
  function ensure() {
    if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return true; }
    try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch { return false; }
    engine = ctx.createOscillator(); engine.type = 'sawtooth';
    const filter = ctx.createBiquadFilter(); filter.type = 'lowpass'; filter.frequency.value = 900;
    engineGain = ctx.createGain(); engineGain.gain.value = 0;
    engine.connect(filter).connect(engineGain).connect(ctx.destination);
    engine.start();
    const noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const data = noise.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    skid = ctx.createBufferSource(); skid.buffer = noise; skid.loop = true;
    const band = ctx.createBiquadFilter(); band.type = 'bandpass'; band.frequency.value = 1400;
    skidGain = ctx.createGain(); skidGain.gain.value = 0;
    skid.connect(band).connect(skidGain).connect(ctx.destination);
    skid.start();
    return true;
  }
  function beep(freq, seconds = 0.16, gain = 0.16) {
    if (!ensure()) return;
    const osc = ctx.createOscillator(), g = ctx.createGain();
    osc.type = 'sine'; osc.frequency.value = freq;
    g.gain.setValueAtTime(gain, ctx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + seconds);
    osc.connect(g).connect(ctx.destination);
    osc.start(); osc.stop(ctx.currentTime + seconds);
  }
  return {
    unlock: ensure,
    countdownBeep: (go) => beep(go ? 880 : 440, go ? 0.4 : 0.16),
    finishChime: () => { beep(660, 0.2); setTimeout(() => beep(880, 0.2), 140); setTimeout(() => beep(1320, 0.34), 280); },
    update(speedRatio, drifting, racing) {
      if (!ctx) return;
      const t = ctx.currentTime;
      engine.frequency.setTargetAtTime(70 + Math.abs(speedRatio) * 240, t, 0.06);
      engineGain.gain.setTargetAtTime(racing ? 0.028 + Math.abs(speedRatio) * 0.03 : 0, t, 0.09);
      skidGain.gain.setTargetAtTime(drifting ? 0.05 : 0, t, 0.05);
    },
  };
}
