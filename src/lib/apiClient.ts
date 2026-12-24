import type { AspectRatio, DailyIdea, LanguageCode, SceneItem, SocialCaptions, SystemCapabilities } from '../types';

async function postJson<T>(url: string, body: unknown): Promise<T> {
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  const text = await res.text();
  let data: unknown = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = { error: text || `HTTP ${res.status}` };
  }
  if (!res.ok) {
    const errObj = data as { error?: string } | null;
    throw new Error(errObj?.error || `Permintaan gagal (HTTP ${res.status}).`);
  }
  return data as T;
}

export async function fetchCapabilities(): Promise<SystemCapabilities> {
  const res = await fetch('/api/system/capabilities');
  if (!res.ok) {
    return { ffmpegAvailable: false, geminiConfigured: false, supportedFormats: ['webm'], maxRenderDurationSec: 300 };
  }
  return (await res.json()) as SystemCapabilities;
}

export interface GeneratedScript {
  title: string;
  hook: string;
  fullScript: string;
  climax: string;
  cta: string;
  conceptSummary: string;
}

export function generateScriptApi(input: {
  topic: string;
  ideaDescription?: string;
  contentType: string;
  platform: string;
  duration: number;
  language: LanguageCode;
  tone: string;
}): Promise<GeneratedScript> {
  return postJson<GeneratedScript>('/api/ai/script', input);
}

export function generateStoryboardApi(input: {
  topic: string;
  script: string;
  contentType: string;
  visualStyle: string;
  duration: number;
  language: LanguageCode;
  aspectRatio: AspectRatio;
}): Promise<{ scenes: Omit<SceneItem, 'id' | 'visualSource' | 'hasVoiceOver'>[] }> {
  return postJson('/api/ai/storyboard', input);
}

export function generateCaptionsApi(input: {
  title: string;
  script: string;
  contentType: string;
  language: LanguageCode;
}): Promise<SocialCaptions> {
  return postJson<SocialCaptions>('/api/ai/captions', input);
}

export function generateIdeasApi(input: {
  category: string;
  language: LanguageCode;
  count?: number;
}): Promise<{ ideas: Omit<DailyIdea, 'id' | 'category'>[] }> {
  return postJson('/api/ai/ideas', input);
}

export function generateVoiceOverApi(input: {
  text: string;
  language: LanguageCode;
  voice: 'Puck' | 'Charon' | 'Kore' | 'Fenrir' | 'Zephyr';
  style?: string;
}): Promise<{ mimeType: string; audioBase64: string }> {
  return postJson('/api/ai/tts', input);
}

export function generateAiImageApi(input: {
  prompt: string;
  aspectRatio: AspectRatio;
}): Promise<{ mimeType: string; dataUrl: string }> {
  return postJson('/api/ai/image', input);
}

export async function generateAiVideoApi(input: {
  prompt: string;
  aspectRatio: '16:9' | '9:16';
  duration?: '3s' | '5s' | '7s' | '10s';
  resolution?: '720p' | '1080p';
}): Promise<Blob> {
  const res = await fetch('/api/ai/video', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(input),
  });
  if (!res.ok) {
    const err = (await res.json().catch(() => ({}))) as { error?: string };
    throw new Error(err.error || `Gagal menghasilkan video AI (HTTP ${res.status}).`);
  }
  return await res.blob();
}

export function transcribeAudioApi(input: {
  audioBase64: string;
  mimeType: 'audio/wav' | 'audio/mp3' | 'audio/mpeg' | 'audio/webm' | 'audio/ogg';
}): Promise<{ text: string }> {
  return postJson('/api/ai/transcribe', input);
}

export async function transcodeWebmToMp4(webmBlob: Blob, title: string): Promise<Blob> {
  const url = `/api/render/mp4?title=${encodeURIComponent(title.slice(0, 60))}`;
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'video/webm' },
    body: webmBlob,
  });
  if (!res.ok) {
    const err = (await res.json().catch(() => ({}))) as { error?: string };
    throw new Error(err.error || `Konversi MP4 gagal (HTTP ${res.status}).`);
  }
  return await res.blob();
}
