// Small Web Audio synth. Starts on the first tap, as phones require.
{
  let nb, ac, master, river, rainG, pad, padF;
  const tone = (f, at, len, type = 'triangle', vol = .12, to) => {
    const o = ac.createOscillator(), g = ac.createGain(), t = ac.currentTime + at;
    o.type = type; o.frequency.setValueAtTime(f, t); if (to) o.frequency.exponentialRampToValueAtTime(to, t + len);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + .008); g.gain.exponentialRampToValueAtTime(.0001, t + len);
    o.connect(g).connect(master); o.start(t); o.stop(t + len + .02);
  };
  // A burst of filtered noise: booms and whooshes.
  const puff = (at, len, f, to, vol) => { const n = ac.createBufferSource(), k = ac.createBiquadFilter(), g = ac.createGain(), t = ac.currentTime + at; n.buffer = nb; k.type = 'lowpass'; k.frequency.setValueAtTime(f, t); k.frequency.exponentialRampToValueAtTime(to, t + len); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.0001, t + len); n.connect(k).connect(g).connect(master); n.start(t, Math.random() * 2); n.stop(t + len + .05); };
  const fan = (notes, step, len) => notes.forEach((f, i) => { tone(f, i * step, len, 'triangle', .1); tone(f / 2, i * step, len, 'sine', .06); });
  let booms = 0;
  const SFX = {
    boom: () => { if (booms > 3) return; booms++; setTimeout(() => booms--, 160); puff(0, .5, 900 + Math.random() * 500, 90, .5); for (let i = 0; i < 4; i++) puff(.16 + Math.random() * .3, .04, 6000, 2500, .1); },
    sail: () => { puff(0, 1.5, 500, 1400, .5); puff(.7, 1.3, 1300, 260, .4); [392, 523, 659, 784].forEach((f, i) => tone(f, .25 + i * .16, .7, 'triangle', .07)); },
    whoosh: () => tone(380 + Math.random() * 120, 0, .5, 'sine', .022, 1500),
    party: () => fan([523, 659, 784, 1047, 784, 1047, 1319], .11, .4),
    bigparty: () => { fan([523, 523, 523, 698, 880, 784, 698, 880, 1047, 1397], .13, .5); [1047, 1319, 1568, 2093].forEach(f => tone(f, 1.4, 1.3, 'triangle', .06)); },
    cast: () => tone(320, 0, .25, 'sine', .1, 700),
    catch: () => { tone(420 + Math.random() * 60, 0, .1, 'sine', .1, 900); },
    plop: () => tone(520, 0, .16, 'sine', .12, 170),
    bite: () => { tone(300, 0, .07, 'sine', .12, 190); tone(300, .13, .07, 'sine', .12, 190); },
    miss: () => { tone(400, 0, .1, 'sine', .07, 210); tone(262, .1, .2, 'triangle', .045, 196); },
    count: () => tone(740, 0, .1, 'triangle', .08, 990),
    spin: () => { for (let i = 0; i < 7; i++) tone(620 + i * 45, i * i * .013 + i * .025, .035, 'square', .022); [1047, 1319, 1568].forEach((f, i) => tone(f, .92 + i * .05, .32, 'triangle', .08)); },
    ripple: () => { tone(880, 0, .18, 'sine', .09); tone(1174, .09, .3, 'sine', .09); },
    bonus: () => [659, 880, 1318].forEach((f, i) => tone(f, i * .06, .22)),
    hot: () => [523, 659, 784, 1046, 1318].forEach((f, i) => tone(f, i * .07, .3)),
    level: () => [523, 784, 1046].forEach((f, i) => tone(f, i * .1, .45)),
    buy: () => { tone(988, 0, .08, 'square', .04); tone(1318, .07, .22, 'square', .04); },
    no: () => tone(190, 0, .16, 'square', .04, 140),
    secret: () => [392, 466, 587, 740, 932].forEach((f, i) => tone(f, i * .16, .9, 'sine', .1)),
    talk: () => { for (let i = 0; i < 4; i++) tone(260 + Math.random() * 120, i * .06, .07, 'square', .025); },
  };
  let level = 0;
  Cozy.audio = {
    wake() {
      try {
        if (!ac) {
          ac = new (window.AudioContext || window.webkitAudioContext)(); master = ac.createGain(); master.gain.value = Cozy.state.mute ? 0 : .8; master.connect(ac.destination);
          const b = nb = ac.createBuffer(1, ac.sampleRate * 3, ac.sampleRate), d = b.getChannelData(0); let l = 0; for (let i = 0; i < d.length; i++) d[i] = (l = l * .97 + (Math.random() * 2 - 1) * .03) * 6;
          const noise = (f, type) => { const n = ac.createBufferSource(), k = ac.createBiquadFilter(), g = ac.createGain(); n.buffer = b; n.loop = true; k.type = type; k.frequency.value = f; g.gain.value = 0; n.connect(k).connect(g).connect(master); n.start(); return g; };
          river = noise(500, 'lowpass'); rainG = noise(1800, 'highpass'); river.gain.value = .1;
          pad = ac.createGain(); pad.gain.value = .02; padF = [130.8, 196, 329.6].map(f => { const o = ac.createOscillator(); o.type = 'sine'; o.frequency.value = f; o.connect(pad); o.start(); return o; }); pad.connect(master);
        }
        if (ac.state !== 'running') ac.resume().catch(() => {});
      } catch { ac = null; }
    },
    play(n) { if (ac && ac.state === 'running' && !Cozy.state.mute) SFX[n]?.(); },
    mute(m) { if (ac) master.gain.setTargetAtTime(m ? 0 : .8, ac.currentTime, .05); },
    // Rain gets louder; the pad drops in pitch when something is in the water.
    ambience(rain, spectral) { const k = (rain ? 1 : 0) + (spectral ? 2 : 0); if (!ac || k === level) return; level = k; const t = ac.currentTime; rainG.gain.setTargetAtTime(rain ? .35 : 0, t, .8); padF.forEach((o, i) => o.frequency.setTargetAtTime([130.8, 196, 329.6][i] * (spectral ? .667 : 1), t, 1)); pad.gain.setTargetAtTime(spectral ? .05 : .02, t, 1); river.gain.setTargetAtTime(spectral ? .04 : .1, t, 1); },
    sleep() { ac?.suspend().catch(() => {}); },
  };
}
