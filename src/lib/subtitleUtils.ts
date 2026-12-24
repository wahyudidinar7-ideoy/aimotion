import type { SceneItem, VideoResolution } from '../types';

export interface SubtitleCue {
  index: number;
  startSec: number;
  endSec: number;
  text: string;
}

function pad(n: number, size = 2): string {
  return String(Math.floor(n)).padStart(size, '0');
}

function formatSrtTime(sec: number): string {
  const safe = Math.max(0, sec);
  const hrs = Math.floor(safe / 3600);
  const mins = Math.floor((safe % 3600) / 60);
  const secs = Math.floor(safe % 60);
  const ms = Math.round((safe - Math.floor(safe)) * 1000);
  return `${pad(hrs)}:${pad(mins)}:${pad(secs)},${pad(Math.min(999, ms), 3)}`;
}

function formatVttTime(sec: number): string {
  return formatSrtTime(sec).replace(',', '.');
}

export function buildSubtitleCues(scenes: SceneItem[], mode: 'word' | 'sentence'): SubtitleCue[] {
  const cues: SubtitleCue[] = [];
  let cursor = 0;
  let index = 1;

  for (const scene of scenes) {
    const dur = Math.max(1, scene.duration);
    const text = scene.narration.trim();
    if (!text) {
      cursor += dur;
      continue;
    }

    if (mode === 'sentence') {
      const sentences = text.match(/[^.!?]+[.!?]*/g)?.map((s) => s.trim()).filter(Boolean) || [text];
      const totalChars = Math.max(1, sentences.reduce((acc, s) => acc + s.length, 0));
      let sCursor = cursor;
      for (const s of sentences) {
        const share = (s.length / totalChars) * dur;
        cues.push({ index: index++, startSec: sCursor, endSec: sCursor + share, text: s });
        sCursor += share;
      }
    } else {
      const words = text.split(/\s+/).filter(Boolean);
      const chunkSize = 4;
      const chunks: string[] = [];
      for (let i = 0; i < words.length; i += chunkSize) {
        chunks.push(words.slice(i, i + chunkSize).join(' '));
      }
      const perChunk = dur / Math.max(1, chunks.length);
      chunks.forEach((chunk, ci) => {
        cues.push({
          index: index++,
          startSec: cursor + ci * perChunk,
          endSec: cursor + (ci + 1) * perChunk,
          text: chunk,
        });
      });
    }
    cursor += dur;
  }

  return cues;
}

export function exportSRT(scenes: SceneItem[], mode: 'word' | 'sentence' = 'sentence'): string {
  const cues = buildSubtitleCues(scenes, mode);
  return cues
    .map((c) => `${c.index}\n${formatSrtTime(c.startSec)} --> ${formatSrtTime(c.endSec)}\n${c.text}\n`)
    .join('\n');
}

export function exportVTT(scenes: SceneItem[], mode: 'word' | 'sentence' = 'sentence'): string {
  const cues = buildSubtitleCues(scenes, mode);
  return `WEBVTT\n\n` + cues
    .map((c) => `${c.index}\n${formatVttTime(c.startSec)} --> ${formatVttTime(c.endSec)}\n${c.text}\n`)
    .join('\n');
}

export function estimateCreditCost(durationSec: number, resolution: VideoResolution, withVoiceOver: boolean, aiImageCount = 0): {
  renderCredits: number;
  voiceCredits: number;
  imageCredits: number;
  total: number;
} {
  const blocks = Math.max(1, Math.ceil(durationSec / 15));
  const rate = resolution === '4k' ? 12 : resolution === '1080p' ? 6 : 3;
  const renderCredits = blocks * rate;
  const voiceCredits = withVoiceOver ? blocks * 2 : 0;
  const imageCredits = aiImageCount * 4;
  return {
    renderCredits,
    voiceCredits,
    imageCredits,
    total: renderCredits + voiceCredits + imageCredits,
  };
}

export function triggerDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.setTimeout(() => URL.revokeObjectURL(url), 4000);
}

export function formatDuration(seconds: number): string {
  const s = Math.max(0, Math.round(seconds));
  const mins = Math.floor(s / 60);
  const rem = s % 60;
  if (mins === 0) return `${rem} dtk`;
  return `${mins} mnt ${rem} dtk`;
}
