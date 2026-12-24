import type { MusicMood, SoundEffectType } from '../types';

const CHORD_PROGRESSIONS: Record<Exclude<MusicMood, 'none'>, { notes: number[][]; tempoMs: number; wave: OscillatorType; gain: number }> = {
  cinematic: { notes: [[130.8, 196, 261.6, 311.1], [103.8, 155.6, 207.7, 261.6], [116.5, 174.6, 233.1, 293.7], [98, 146.8, 196, 246.9]], tempoMs: 2600, wave: 'sine', gain: 0.09 },
  motivational: { notes: [[174.6, 220, 261.6, 349.2], [196, 246.9, 293.7, 392], [220, 261.6, 329.6, 440], [164.8, 196, 261.6, 329.6]], tempoMs: 1800, wave: 'triangle', gain: 0.075 },
  dramatic: { notes: [[110, 164.8, 220, 261.6], [87.3, 130.8, 174.6, 220], [98, 146.8, 196, 246.9], [82.4, 123.5, 164.8, 207.7]], tempoMs: 2800, wave: 'sawtooth', gain: 0.032 },
  relaxing: { notes: [[196, 246.9, 293.7, 370], [164.8, 196, 246.9, 329.6], [146.8, 185, 220, 293.7], [130.8, 164.8, 196, 246.9]], tempoMs: 3200, wave: 'sine', gain: 0.085 },
  corporate: { notes: [[196, 246.9, 293.7, 392], [146.8, 220, 293.7, 370], [164.8, 246.9, 329.6, 392], [130.8, 196, 261.6, 329.6]], tempoMs: 2000, wave: 'triangle', gain: 0.06 },
  documentary: { notes: [[146.8, 220, 261.6, 329.6], [130.8, 196, 246.9, 329.6], [116.5, 174.6, 220, 293.7], [110, 164.8, 220, 261.6]], tempoMs: 2700, wave: 'sine', gain: 0.075 },
  islamic: { notes: [[146.8, 220, 293.7, 311.1], [155.6, 233.1, 293.7, 370], [174.6, 220, 293.7, 349.2], [146.8, 220, 277.2, 293.7]], tempoMs: 3000, wave: 'sine', gain: 0.085 },
  happy: { notes: [[261.6, 329.6, 392, 523.3], [196, 246.9, 293.7, 392], [220, 261.6, 329.6, 440], [174.6, 220, 261.6, 349.2]], tempoMs: 1500, wave: 'triangle', gain: 0.065 },
  emotional: { notes: [[220, 261.6, 329.6, 392], [174.6, 220, 261.6, 329.6], [130.8, 196, 261.6, 329.6], [196, 246.9, 293.7, 349.2]], tempoMs: 3100, wave: 'sine', gain: 0.085 },
};

export interface MusicController {
  stop: () => void;
}

export function startBackgroundMusic(
  ctx: AudioContext,
  destination: AudioNode,
  mood: MusicMood,
  totalDurationSec: number,
  volume = 0.25
): MusicController {
  if (mood === 'none') {
    return { stop: () => undefined };
  }
  const spec = CHORD_PROGRESSIONS[mood];
  const master = ctx.createGain();
  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = mood === 'dramatic' ? 680 : 1200;

  master.gain.setValueAtTime(0.0001, ctx.currentTime);
  master.gain.exponentialRampToValueAtTime(Math.max(0.01, spec.gain * volume * 2.4), ctx.currentTime + 1.2);
  if (totalDurationSec > 2) {
    const fadeStart = ctx.currentTime + Math.max(1.5, totalDurationSec - 1.6);
    master.gain.setValueAtTime(Math.max(0.01, spec.gain * volume * 2.4), fadeStart);
    master.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + totalDurationSec);
  }

  filter.connect(master);
  master.connect(destination);

  let stopped = false;
  let step = 0;
  const activeOscs: OscillatorNode[] = [];

  const playChord = () => {
    if (stopped) return;
    const now = ctx.currentTime;
    const dur = spec.tempoMs / 1000;
    const chord = spec.notes[step % spec.notes.length];
    step += 1;

    chord.forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const noteGain = ctx.createGain();
      osc.type = i === 0 ? 'sine' : spec.wave;
      osc.frequency.setValueAtTime(freq, now);

      noteGain.gain.setValueAtTime(0.0001, now);
      noteGain.gain.linearRampToValueAtTime(i === 0 ? 0.45 : 0.22, now + 0.35);
      noteGain.gain.linearRampToValueAtTime(0.0001, now + dur + 0.25);

      osc.connect(noteGain);
      noteGain.connect(filter);
      osc.start(now);
      osc.stop(now + dur + 0.35);
      activeOscs.push(osc);
    });
  };

  playChord();
  const timer = window.setInterval(playChord, spec.tempoMs);

  return {
    stop: () => {
      stopped = true;
      window.clearInterval(timer);
      try {
        master.gain.cancelScheduledValues(ctx.currentTime);
        master.gain.linearRampToValueAtTime(0.0001, ctx.currentTime + 0.12);
      } catch {
        // ignore if context closed
      }
      activeOscs.forEach((osc) => {
        try {
          osc.stop();
        } catch {
          // already stopped
        }
      });
    },
  };
}

export function playSoundEffect(ctx: AudioContext, destination: AudioNode, sfx: SoundEffectType, volume = 0.25): void {
  if (sfx === 'none') return;
  const now = ctx.currentTime;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.connect(gain);
  gain.connect(destination);

  if (sfx === 'whoosh_soft') {
    osc.type = 'sine';
    osc.frequency.setValueAtTime(220, now);
    osc.frequency.exponentialRampToValueAtTime(60, now + 0.25);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.14 * volume, now + 0.05);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
    osc.start(now);
    osc.stop(now + 0.3);
  } else if (sfx === 'pop_clean') {
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(520, now);
    osc.frequency.exponentialRampToValueAtTime(240, now + 0.09);
    gain.gain.setValueAtTime(0.18 * volume, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.1);
    osc.start(now);
    osc.stop(now + 0.12);
  } else if (sfx === 'chime_warm') {
    osc.type = 'sine';
    osc.frequency.setValueAtTime(659.25, now);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.15 * volume, now + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.55);
    osc.start(now);
    osc.stop(now + 0.6);
  } else if (sfx === 'riser_cinematic') {
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(110, now);
    osc.frequency.exponentialRampToValueAtTime(340, now + 0.5);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.11 * volume, now + 0.42);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.58);
    osc.start(now);
    osc.stop(now + 0.6);
  } else if (sfx === 'hit_subtle') {
    osc.type = 'sine';
    osc.frequency.setValueAtTime(125, now);
    osc.frequency.exponentialRampToValueAtTime(42, now + 0.22);
    gain.gain.setValueAtTime(0.28 * volume, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.26);
    osc.start(now);
    osc.stop(now + 0.28);
  }
}

export function base64ToBlob(base64: string, mimeType: string): Blob {
  const binary = atob(base64);
  const len = binary.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new Blob([bytes], { type: mimeType });
}

export async function dataUrlToAudioBuffer(ctx: AudioContext, dataUrl: string): Promise<AudioBuffer | null> {
  try {
    const res = await fetch(dataUrl);
    const arr = await res.arrayBuffer();
    return await ctx.decodeAudioData(arr.slice(0));
  } catch {
    return null;
  }
}
