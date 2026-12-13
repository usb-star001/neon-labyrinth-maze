// Sound, synthesized live with WebAudio: no audio files to load. Short oscillator
// blips for pickups, doors, hits and power-ups, and a looping arpeggio whose scale
// and tempo change per world. Browsers require a user gesture before audio starts,
// so the context is created on the first interaction; M toggles mute.

export function createAudio() {
  let ctx = null;
  let master = null;
  let muted = false;
  let musicTimer = null;
  let musicStep = 0;
  let world = null;

  function ensure() {
    if (ctx) {
      if (ctx.state === 'suspended') ctx.resume();
      return true;
    }
    try {
      ctx = new (window.AudioContext || window.webkitAudioContext)();
      master = ctx.createGain();
      master.gain.value = 0.5;
      master.connect(ctx.destination);
      return true;
    } catch {
      return false;
    }
  }

  function tone(freq, seconds, type = 'square', volume = 0.12, slideTo = null, delay = 0) {
    if (!ctx || muted) return;
    const start = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, start);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), start + seconds);
    gain.gain.setValueAtTime(volume, start);
    gain.gain.exponentialRampToValueAtTime(0.001, start + seconds);
    osc.connect(gain);
    gain.connect(master);
    osc.start(start);
    osc.stop(start + seconds + 0.02);
  }

  function noise(seconds, volume = 0.15, delay = 0) {
    if (!ctx || muted) return;
    const start = ctx.currentTime + delay;
    const length = Math.floor(ctx.sampleRate * seconds);
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / length);
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    const gain = ctx.createGain();
    gain.gain.value = volume;
    source.connect(gain);
    gain.connect(master);
    source.start(start);
  }

  const sfx = {
    gem() { tone(880, 0.09, 'sine', 0.1, 1320); },
    key() { tone(660, 0.1, 'triangle', 0.14); tone(990, 0.14, 'triangle', 0.14, null, 0.08); },
    door() { tone(140, 0.25, 'sawtooth', 0.1, 70); noise(0.2, 0.06); },
    hit() { tone(220, 0.18, 'sawtooth', 0.16, 80); noise(0.12, 0.1); },
    shieldBlock() { tone(520, 0.12, 'sine', 0.12, 780); },
    powerup() { [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.1, 'square', 0.07, null, i * 0.06)); },
    mine() { noise(0.3, 0.2); tone(90, 0.3, 'sine', 0.2, 40); },
    dart() { tone(1200, 0.06, 'square', 0.05, 500); },
    rift() { tone(300, 0.3, 'sine', 0.12, 1400); },
    sealed() { tone(180, 0.15, 'square', 0.1); tone(160, 0.2, 'square', 0.1, null, 0.12); },
    exitOpen() { [392, 523, 659, 784].forEach((f, i) => tone(f, 0.16, 'triangle', 0.12, null, i * 0.09)); },
    complete() { [523, 659, 784, 1046, 1318].forEach((f, i) => tone(f, 0.22, 'triangle', 0.13, null, i * 0.11)); },
    dead() { [392, 330, 262, 196].forEach((f, i) => tone(f, 0.25, 'sawtooth', 0.09, null, i * 0.16)); },
    click() { tone(700, 0.05, 'square', 0.06); },
    step() { tone(180 + Math.random() * 40, 0.03, 'sine', 0.02); },
  };

  function playMusicStep() {
    if (!ctx || muted || !world) return;
    const beat = musicStep % 16;
    const scale = world.scale;
    const degree = scale[[0, 2, 4, 2, 1, 3, 4, 3, 0, 2, 4, 2, 1, 2, 0, 1][beat] % scale.length];
    const freq = world.baseNote * 2 ** (degree / 12);
    tone(freq, 0.16, 'triangle', 0.05);
    if (beat % 4 === 0) tone(world.baseNote / 2, 0.4, 'sine', 0.07);
    if (beat % 8 === 4) tone(freq * 1.5, 0.12, 'sine', 0.03);
    musicStep += 1;
  }

  return {
    unlock() { ensure(); },
    play(name) {
      if (!ensure()) return;
      if (name.startsWith('powerup:')) sfx.powerup();
      else if (sfx[name]) sfx[name]();
    },
    startMusic(worldInfo) {
      if (!ensure()) return;
      world = worldInfo;
      musicStep = 0;
      if (musicTimer) clearInterval(musicTimer);
      const intervalMs = 60000 / worldInfo.tempo / 2;
      musicTimer = setInterval(playMusicStep, intervalMs);
    },
    stopMusic() {
      if (musicTimer) clearInterval(musicTimer);
      musicTimer = null;
    },
    setMuted(value) {
      muted = value;
      if (master) master.gain.value = muted ? 0 : 0.5;
    },
    isMuted() { return muted; },
  };
}
