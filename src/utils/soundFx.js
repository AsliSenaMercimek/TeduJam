/**
 * Aurora-26 Prosedürel Web Audio Ses Efektleri
 * Harici ses dosyası veya CDN kullanmaz; tüm sesler Web Audio API ile anlık sentezlenir.
 * Tarayıcı desteği yoksa veya sessiz moddaysa sessizce yoksayar (asla hata fırlatmaz).
 */

let audioCtx = null;
let muted = false;

function getCtx() {
  if (muted || typeof window === 'undefined') return null;
  const AudioContextCtor = window.AudioContext || window.webkitAudioContext;
  if (!AudioContextCtor) return null;
  try {
    if (!audioCtx) {
      audioCtx = new AudioContextCtor();
    }
    if (audioCtx.state === 'suspended') {
      audioCtx.resume().catch(() => {});
    }
    return audioCtx;
  } catch {
    return null;
  }
}

function playTone({
  freq = 440,
  endFreq = null,
  duration = 0.14,
  type = 'sine',
  gain = 0.08,
  delay = 0,
}) {
  const ctx = getCtx();
  if (!ctx) return;
  try {
    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const amp = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (endFreq !== null) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), now + duration);
    }

    amp.gain.setValueAtTime(0.0001, now);
    amp.gain.linearRampToValueAtTime(gain, now + Math.min(0.02, duration * 0.25));
    amp.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(amp);
    amp.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  } catch {
    // Ses oynatılamazsa sessizce geç
  }
}

export function setSoundMuted(nextMuted) {
  muted = Boolean(nextMuted);
}

export function isSoundMuted() {
  return muted;
}

export function playBotSelectSound() {
  playTone({ freq: 520, endFreq: 740, duration: 0.08, type: 'triangle', gain: 0.06 });
}

export function playRepairSound() {
  playTone({ freq: 290, endFreq: 660, duration: 0.18, type: 'sawtooth', gain: 0.045 });
  playTone({ freq: 580, endFreq: 880, duration: 0.16, type: 'sine', gain: 0.055, delay: 0.08 });
}

export function playNominalChime() {
  // Sıcak Noel / başarı akoru (C5 - E5 - G5 - C6)
  const notes = [523.25, 659.25, 783.99, 1046.5];
  notes.forEach((freq, idx) => {
    playTone({
      freq,
      duration: 0.28,
      type: 'triangle',
      gain: 0.065,
      delay: idx * 0.075,
    });
  });
}

export function playErrorSound() {
  playTone({ freq: 210, endFreq: 155, duration: 0.12, type: 'square', gain: 0.045 });
  playTone({ freq: 165, endFreq: 120, duration: 0.15, type: 'square', gain: 0.045, delay: 0.11 });
}

export function playLaunchSound() {
  // İtki yükselişi + Noel çan arpeji
  playTone({ freq: 95, endFreq: 260, duration: 0.65, type: 'sawtooth', gain: 0.05 });
  const bells = [523.25, 659.25, 783.99, 987.77, 1046.5];
  bells.forEach((freq, idx) => {
    playTone({
      freq,
      duration: 0.42,
      type: 'sine',
      gain: 0.07,
      delay: 0.18 + idx * 0.09,
    });
  });
}
