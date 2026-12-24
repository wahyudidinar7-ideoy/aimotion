import 'dotenv/config';
import express, { type Request, type Response, type NextFunction } from 'express';
import { GoogleGenAI } from '@google/genai';
import { z } from 'zod';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import fsp from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import { createServer as createViteServer } from 'vite';

const PORT = Number(process.env.PORT || 3000);
const IS_PROD = process.env.NODE_ENV === 'production';

// Shared server-side Gemini clients (API key never sent to browser)
const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
});

const audioAi = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  apiVersion: 'v1beta',
  httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
});

const mediaBetaAi = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  apiVersion: 'v1beta',
  httpOptions: { timeout: 300_000, headers: { 'User-Agent': 'aistudio-build' } },
});

let ffmpegAvailable = false;
async function detectFfmpeg(): Promise<boolean> {
  return new Promise((resolve) => {
    const proc = spawn('ffmpeg', ['-version'], { shell: false });
    proc.on('error', () => resolve(false));
    proc.on('close', (code) => resolve(code === 0));
  });
}

function getApiErrorPayload(err: unknown, fallback: string) {
  const msg = err instanceof Error ? err.message : String(err);
  const lower = msg.toLowerCase();
  if (!process.env.GEMINI_API_KEY) {
    return {
      status: 503,
      body: {
        error: 'Layanan AI belum dikonfigurasi pada server. Pastikan kunci API tersedia di Settings > Secrets.',
        code: 'API_KEY_MISSING',
      },
    };
  }
  if (lower.includes('resource_exhausted') || lower.includes('429') || lower.includes('quota')) {
    return {
      status: 429,
      body: {
        error: 'Kuota API atau model berbayar mencapai batas. Gunakan kunci API berbayar di Settings > Secrets atau coba beberapa saat lagi.',
        code: 'QUOTA_EXCEEDED',
      },
    };
  }
  if (lower.includes('permission_denied') || lower.includes('api_key_invalid') || lower.includes('403')) {
    return {
      status: 403,
      body: {
        error: 'Kunci API tidak memiliki izin untuk model ini. Periksa kunci API di Settings > Secrets.',
        code: 'PERMISSION_DENIED',
      },
    };
  }
  return {
    status: 502,
    body: {
      error: `${fallback}: ${msg.slice(0, 300)}`,
      code: 'UPSTREAM_ERROR',
    },
  };
}

function parseJsonSafe<T>(text: string | undefined, fallbackErr: string): T {
  const raw = (text || '').trim();
  if (!raw) throw new Error(fallbackErr);
  const cleaned = raw.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '').trim();
  return JSON.parse(cleaned) as T;
}

const LANGUAGE_LABELS: Record<'id' | 'ms' | 'en', string> = {
  id: 'Bahasa Indonesia',
  ms: 'Bahasa Melayu',
  en: 'English',
};

const app = express();
app.disable('x-powered-by');
app.use(express.json({ limit: '12mb' }));

// ---- Health & Capabilities ----
app.get('/api/system/capabilities', (_req: Request, res: Response) => {
  res.json({
    ffmpegAvailable,
    geminiConfigured: Boolean(process.env.GEMINI_API_KEY),
    supportedFormats: ffmpegAvailable ? ['mp4', 'webm'] : ['webm'],
    maxRenderDurationSec: 300,
  });
});

// ---- 1. AI Script Writer ----
const scriptSchema = z.object({
  topic: z.string().min(2).max(500),
  ideaDescription: z.string().max(3000).optional().default(''),
  contentType: z.string().min(1).max(60),
  platform: z.string().min(1).max(60),
  duration: z.number().int().min(10).max(300),
  language: z.enum(['id', 'ms', 'en']).default('id'),
  tone: z.string().min(1).max(60).default('Storytelling'),
});

app.post('/api/ai/script', async (req: Request, res: Response) => {
  const parsed = scriptSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Input naskah tidak valid.', details: parsed.error.flatten() });
    return;
  }
  const { topic, ideaDescription, contentType, platform, duration, language, tone } = parsed.data;
  const wordTarget = Math.max(28, Math.round((duration / 60) * 135));

  try {
    const interaction = await ai.interactions.create({
      model: 'gemini-helium',
      system_instruction:
        `Anda adalah penulis naskah video pendek dan sutradara motion graphic profesional. ` +
        `Tulis seluruh output dalam ${LANGUAGE_LABELS[language]}. ` +
        `Patuhi gaya bahasa "${tone}" untuk kategori "${contentType}" di platform "${platform}". ` +
        `Target durasi ${duration} detik (~${wordTarget} kata narasi alami). ` +
        `Struktur wajib: Hook kuat 3 detik pertama, isi narasi berirama, klimaks/poin puncak, closing dan Call To Action jelas.`,
      input:
        `Topik video: ${topic}\n` +
        (ideaDescription ? `Deskripsi ide: ${ideaDescription}\n` : '') +
        `Hasilkan objek JSON dengan field title, hook, fullScript, climax, cta, conceptSummary.`,
      store: false,
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            title: { type: 'string' },
            hook: { type: 'string' },
            fullScript: { type: 'string' },
            climax: { type: 'string' },
            cta: { type: 'string' },
            conceptSummary: { type: 'string' },
          },
          required: ['title', 'hook', 'fullScript', 'climax', 'cta', 'conceptSummary'],
        },
      },
    });

    const data = parseJsonSafe<{
      title: string;
      hook: string;
      fullScript: string;
      climax: string;
      cta: string;
      conceptSummary: string;
    }>(interaction.output_text, 'Model tidak mengembalikan naskah.');

    res.json(data);
  } catch (err) {
    const payload = getApiErrorPayload(err, 'Gagal membuat naskah AI');
    res.status(payload.status).json(payload.body);
  }
});

// ---- 2. AI Storyboard Generator ----
const storyboardSchema = z.object({
  topic: z.string().min(2).max(500),
  script: z.string().min(10).max(15000),
  contentType: z.string().min(1).max(60),
  visualStyle: z.string().min(1).max(120),
  duration: z.number().int().min(10).max(300),
  language: z.enum(['id', 'ms', 'en']).default('id'),
  aspectRatio: z.enum(['9:16', '16:9', '1:1']).default('9:16'),
});

app.post('/api/ai/storyboard', async (req: Request, res: Response) => {
  const parsed = storyboardSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Input storyboard tidak valid.', details: parsed.error.flatten() });
    return;
  }
  const { topic, script, contentType, visualStyle, duration, language, aspectRatio } = parsed.data;
  const sceneCount = Math.min(12, Math.max(3, Math.round(duration / 7)));

  try {
    const interaction = await ai.interactions.create({
      model: 'gemini-helium',
      system_instruction:
        `Anda adalah Motion Graphic Director profesional. Pecah naskah menjadi tepat ${sceneCount} adegan storyboard ` +
        `dengan total durasi mendekati ${duration} detik. Gunakan ${LANGUAGE_LABELS[language]} untuk narration dan visualDescription. ` +
        `Untuk visualPrompt, tulis prompt sinematik bahasa Inggris yang detail untuk generator gambar/video tanpa teks di dalam gambar. ` +
        `Gunakan pilihan animationType dari: kinetic_pop, slide_reveal, zoom_focus, stagger_lines, type_pulse, parallax_drift, split_wipe, geometric_orbit. ` +
        `Gunakan transition dari: crossfade, slide_left, slide_up, zoom_in, wipe_right, flash_soft. ` +
        `Gunakan cameraMove dari: slow_zoom_in, slow_zoom_out, pan_left, pan_right, tilt_up, handheld_soft, static_lock. ` +
        `Gunakan soundEffect dari: none, whoosh_soft, pop_clean, chime_warm, riser_cinematic, hit_subtle.`,
      input:
        `Topik: ${topic}\nKategori: ${contentType}\nGaya Visual: ${visualStyle}\nRasio: ${aspectRatio}\n\nNaskah:\n${script}`,
      store: false,
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            scenes: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  order: { type: 'integer' },
                  duration: { type: 'number' },
                  narration: { type: 'string' },
                  visualDescription: { type: 'string' },
                  visualPrompt: { type: 'string' },
                  animationType: { type: 'string' },
                  transition: { type: 'string' },
                  cameraMove: { type: 'string' },
                  soundEffect: { type: 'string' },
                },
                required: [
                  'order',
                  'duration',
                  'narration',
                  'visualDescription',
                  'visualPrompt',
                  'animationType',
                  'transition',
                  'cameraMove',
                  'soundEffect',
                ],
              },
            },
          },
          required: ['scenes'],
        },
      },
    });

    const data = parseJsonSafe<{
      scenes: Array<{
        order: number;
        duration: number;
        narration: string;
        visualDescription: string;
        visualPrompt: string;
        animationType: string;
        transition: string;
        cameraMove: string;
        soundEffect: string;
      }>;
    }>(interaction.output_text, 'Model tidak mengembalikan storyboard.');

    res.json({
      scenes: (data.scenes || []).slice(0, 20).map((s, idx) => ({
        ...s,
        order: idx,
        duration: Math.max(2, Math.min(60, Math.round(Number(s.duration) || 5))),
      })),
    });
  } catch (err) {
    const payload = getApiErrorPayload(err, 'Gagal membuat storyboard AI');
    res.status(payload.status).json(payload.body);
  }
});

// ---- 3. AI Captions & Hashtags ----
const captionsSchema = z.object({
  title: z.string().min(1).max(200),
  script: z.string().min(5).max(15000),
  contentType: z.string().min(1).max(60),
  language: z.enum(['id', 'ms', 'en']).default('id'),
});

app.post('/api/ai/captions', async (req: Request, res: Response) => {
  const parsed = captionsSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Input caption tidak valid.' });
    return;
  }
  const { title, script, contentType, language } = parsed.data;
  try {
    const interaction = await ai.interactions.create({
      model: 'gemini-helium',
      system_instruction:
        `Anda adalah Social Media Strategist profesional. Tulis seluruh hasil dalam ${LANGUAGE_LABELS[language]}. ` +
        `Buat caption yang siap salin, spesifik per platform (Instagram, TikTok, YouTube Shorts, Facebook Reels), ` +
        `deskripsi singkat, CTA efektif, dan 12-18 hashtag relevan tanpa simbol duplikat.`,
      input: `Judul: ${title}\nKategori: ${contentType}\nNaskah:\n${script}`,
      store: false,
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            videoTitle: { type: 'string' },
            description: { type: 'string' },
            instagram: { type: 'string' },
            tiktok: { type: 'string' },
            youtube: { type: 'string' },
            facebook: { type: 'string' },
            cta: { type: 'string' },
            hashtags: { type: 'array', items: { type: 'string' } },
          },
          required: ['videoTitle', 'description', 'instagram', 'tiktok', 'youtube', 'facebook', 'cta', 'hashtags'],
        },
      },
    });
    const data = parseJsonSafe<Record<string, unknown>>(interaction.output_text, 'Model tidak mengembalikan caption.');
    res.json(data);
  } catch (err) {
    const payload = getApiErrorPayload(err, 'Gagal membuat caption & hashtag AI');
    res.status(payload.status).json(payload.body);
  }
});

// ---- 4. Daily Content Ideas ----
const ideasSchema = z.object({
  category: z.string().min(1).max(80),
  language: z.enum(['id', 'ms', 'en']).default('id'),
  count: z.number().int().min(3).max(10).default(6),
});

app.post('/api/ai/ideas', async (req: Request, res: Response) => {
  const parsed = ideasSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Input ide konten tidak valid.' });
    return;
  }
  const { category, language, count } = parsed.data;
  try {
    const interaction = await ai.interactions.create({
      model: 'gemini-helium',
      system_instruction:
        `Anda adalah Creative Strategist konten pendek viral. Hasilkan tepat ${count} ide konten harian segar ` +
        `dalam ${LANGUAGE_LABELS[language]} untuk kategori "${category}". Pastikan tiap ide punya hook kuat 3 detik pertama.`,
      input: `Buat ${count} ide konten video pendek terbaru untuk kategori ${category}.`,
      store: false,
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            ideas: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  title: { type: 'string' },
                  theme: { type: 'string' },
                  hook: { type: 'string' },
                  summary: { type: 'string' },
                  targetAudience: { type: 'string' },
                  suggestedFormat: { type: 'string', enum: ['9:16', '16:9', '1:1'] },
                },
                required: ['title', 'theme', 'hook', 'summary', 'targetAudience', 'suggestedFormat'],
              },
            },
          },
          required: ['ideas'],
        },
      },
    });
    const data = parseJsonSafe<{ ideas: unknown[] }>(interaction.output_text, 'Model tidak mengembalikan ide konten.');
    res.json(data);
  } catch (err) {
    const payload = getApiErrorPayload(err, 'Gagal menghasilkan ide konten AI');
    res.status(payload.status).json(payload.body);
  }
});

// ---- 5. AI Voice Over (Gemini 3.8 Flash Lite TTS on v1beta) ----
const ttsSchema = z.object({
  text: z.string().min(1).max(3000),
  language: z.enum(['id', 'ms', 'en']).default('id'),
  voice: z.enum(['Puck', 'Charon', 'Kore', 'Fenrir', 'Zephyr']).default('Kore'),
  style: z.string().max(200).optional().default('Clear, natural narrator'),
});

const TTS_LANG_CODES: Record<'id' | 'ms' | 'en', string> = {
  id: 'id-ID',
  ms: 'ms-MY',
  en: 'en-US',
};

app.post('/api/ai/tts', async (req: Request, res: Response) => {
  const parsed = ttsSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Input voice over tidak valid.' });
    return;
  }
  const { text, language, voice, style } = parsed.data;
  try {
    const interaction = await audioAi.interactions.create({
      model: 'gemini-3.8-flash-lite-tts',
      input: [
        {
          type: 'text',
          text,
          annotations: [
            {
              type: 'speech_metadata',
              style: style || 'Clear, engaging Indonesian narrator',
            },
          ],
        },
      ],
      response_format: { type: 'audio' },
      generation_config: {
        speech_config: [
          {
            language: TTS_LANG_CODES[language],
            voice,
          },
        ],
      },
      store: false,
    });

    const audio = interaction.output_audio;
    if (!audio?.data) {
      res.status(502).json({ error: 'Layanan TTS tidak mengembalikan audio. Coba ulangi beberapa saat lagi.' });
      return;
    }

    res.json({
      mimeType: audio.mime_type || 'audio/wav',
      audioBase64: audio.data,
    });
  } catch (err) {
    const payload = getApiErrorPayload(err, 'Gagal menghasilkan Voice Over AI');
    res.status(payload.status).json(payload.body);
  }
});

// ---- 6. Audio Transcription (Gemini 3.5 Transcribe on v1beta) ----
const transcribeSchema = z.object({
  audioBase64: z.string().min(10).max(14_000_000),
  mimeType: z.enum(['audio/wav', 'audio/mp3', 'audio/mpeg', 'audio/webm', 'audio/ogg']).default('audio/wav'),
});

app.post('/api/ai/transcribe', async (req: Request, res: Response) => {
  const parsed = transcribeSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Input audio transkripsi tidak valid.' });
    return;
  }
  const { audioBase64, mimeType } = parsed.data;
  try {
    const interaction = await audioAi.interactions.create({
      model: 'gemini-3.5-transcribe',
      input: [
        { type: 'audio', data: audioBase64, mime_type: mimeType },
        { type: 'text', text: 'Transcribe this audio accurately with proper punctuation.' },
      ],
      store: false,
    });
    res.json({ text: interaction.output_text || '' });
  } catch (err) {
    const payload = getApiErrorPayload(err, 'Gagal mentranskripsikan audio');
    res.status(payload.status).json(payload.body);
  }
});

// ---- 7. AI Visual Generator: Image (paid model - real upstream error surfaced honestly) ----
const imageGenSchema = z.object({
  prompt: z.string().min(3).max(1500),
  aspectRatio: z.enum(['9:16', '16:9', '1:1', '4:3', '3:4']).default('9:16'),
});

app.post('/api/ai/image', async (req: Request, res: Response) => {
  const parsed = imageGenSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Prompt gambar tidak valid.' });
    return;
  }
  const { prompt, aspectRatio } = parsed.data;
  try {
    const interaction = await mediaBetaAi.interactions.create({
      model: 'gemini-3.1-flash-lite-image',
      input: `${prompt}. High-craft editorial lighting, crisp composition, no text overlays, no watermarks.`,
      response_format: {
        type: 'image',
        aspect_ratio: aspectRatio,
      },
      store: false,
    });
    const img = interaction.output_image;
    if (!img?.data) {
      res.status(502).json({ error: 'Layanan AI Image tidak mengembalikan gambar.' });
      return;
    }
    res.json({
      mimeType: img.mime_type || 'image/png',
      dataUrl: `data:${img.mime_type || 'image/png'};base64,${img.data}`,
    });
  } catch (err) {
    const payload = getApiErrorPayload(err, 'Gagal menghasilkan gambar AI (memerlukan kunci API berbayar)');
    res.status(payload.status).json(payload.body);
  }
});

// ---- 8. AI Visual Generator: Video (gemini-omni-1.2-flash on v1beta) ----
const videoGenSchema = z.object({
  prompt: z.string().min(3).max(1500),
  aspectRatio: z.enum(['16:9', '9:16']).default('9:16'),
  duration: z.enum(['3s', '5s', '7s', '10s']).default('5s'),
  resolution: z.enum(['720p', '1080p']).default('720p'),
});

app.post('/api/ai/video', async (req: Request, res: Response) => {
  const parsed = videoGenSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Prompt video tidak valid.' });
    return;
  }
  const { prompt, aspectRatio, duration, resolution } = parsed.data;
  try {
    const interaction = await mediaBetaAi.interactions.create(
      {
        model: 'gemini-omni-1.2-flash',
        input: prompt,
        background: false,
        store: false,
        stream: false,
        response_format: {
          type: 'video',
          aspect_ratio: aspectRatio,
          duration,
          resolution,
        },
      },
      { timeout: 300_000 }
    );
    const videoPart = interaction.output_video;
    let videoBuffer: Buffer | null = null;
    if (videoPart?.data) {
      videoBuffer = Buffer.from(videoPart.data, 'base64');
    } else if (videoPart?.uri) {
      const parsedUri = new URL(videoPart.uri);
      if (parsedUri.protocol === 'https:' && parsedUri.hostname === 'generativelanguage.googleapis.com') {
        const upstream = await fetch(parsedUri, {
          headers: { 'x-goog-api-key': process.env.GEMINI_API_KEY || '' },
        });
        if (!upstream.ok) {
          throw new Error(`Video download failed: HTTP ${upstream.status}`);
        }
        videoBuffer = Buffer.from(await upstream.arrayBuffer());
      }
    }
    if (!videoBuffer) {
      res.status(502).json({ error: 'Layanan AI Video tidak mengembalikan video.' });
      return;
    }
    res.setHeader('Content-Type', videoPart?.mime_type || 'video/mp4');
    res.send(videoBuffer);
  } catch (err) {
    const payload = getApiErrorPayload(err, 'Gagal menghasilkan video AI (memerlukan kunci API berbayar)');
    res.status(payload.status).json(payload.body);
  }
});

// ---- 9. Real FFmpeg MP4 H.264 Transcoding Endpoint ----
app.post(
  '/api/render/mp4',
  express.raw({ type: ['video/webm', 'application/octet-stream'], limit: '150mb' }),
  async (req: Request, res: Response) => {
    if (!ffmpegAvailable) {
      res.status(503).json({
        error: 'FFmpeg tidak tersedia di server. Gunakan ekspor WebM langsung dari browser.',
        code: 'FFMPEG_UNAVAILABLE',
      });
      return;
    }
    const bodyBuf = req.body as Buffer;
    if (!Buffer.isBuffer(bodyBuf) || bodyBuf.length < 100) {
      res.status(400).json({ error: 'Data video kosong atau tidak valid.' });
      return;
    }

    const rawTitle = typeof req.query.title === 'string' ? req.query.title : 'ai-motion-studio';
    const safeTitle = rawTitle.replace(/[^a-zA-Z0-9_\- ]+/g, '').trim().slice(0, 60).replace(/\s+/g, '-') || 'ai-motion-studio';

    const tmpRoot = path.resolve(os.tmpdir(), 'ai-motion-studio-renders');
    await fsp.mkdir(tmpRoot, { recursive: true });
    const jobDir = path.resolve(tmpRoot, crypto.randomUUID());
    if (!jobDir.startsWith(tmpRoot + path.sep)) {
      res.status(400).json({ error: 'Direktori kerja tidak valid.' });
      return;
    }
    await fsp.mkdir(jobDir, { recursive: true });

    const inputPath = path.resolve(jobDir, 'input.webm');
    const outputPath = path.resolve(jobDir, 'output.mp4');

    try {
      await fsp.writeFile(inputPath, bodyBuf);
      await new Promise<void>((resolve, reject) => {
        const args = [
          '-y',
          '-i', inputPath,
          '-c:v', 'libx264',
          '-preset', 'fast',
          '-crf', '22',
          '-pix_fmt', 'yuv420p',
          '-c:a', 'aac',
          '-b:a', '128k',
          '-movflags', '+faststart',
          '-vf', 'scale=trunc(iw/2)*2:trunc(ih/2)*2',
          outputPath,
        ];
        const proc = spawn('ffmpeg', args, { shell: false });
        let stderr = '';
        proc.stderr.on('data', (chunk: Buffer) => {
          stderr += chunk.toString().slice(-1200);
        });
        proc.on('error', reject);
        proc.on('close', (code) => {
          if (code === 0) resolve();
          else reject(new Error(`FFmpeg exit ${code}: ${stderr.slice(-400)}`));
        });
      });

      const stat = await fsp.stat(outputPath);
      res.setHeader('Content-Type', 'video/mp4');
      res.setHeader('Content-Length', String(stat.size));
      res.setHeader('Content-Disposition', `attachment; filename="${safeTitle}.mp4"`);
      const stream = fs.createReadStream(outputPath);
      await new Promise<void>((resolve, reject) => {
        stream.on('end', resolve);
        stream.on('error', reject);
        stream.pipe(res);
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      if (!res.headersSent) {
        res.status(500).json({ error: `Gagal mengonversi ke MP4 H.264: ${msg.slice(0, 300)}` });
      }
    } finally {
      await fsp.rm(jobDir, { recursive: true, force: true }).catch(() => undefined);
    }
  }
);

// Global error guard for JSON routes
app.use((err: Error, _req: Request, res: Response, _next: NextFunction) => {
  res.status(500).json({ error: err.message || 'Terjadi kesalahan server internal.' });
});

async function startServer() {
  ffmpegAvailable = await detectFfmpeg();
  if (!IS_PROD) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.resolve(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`AI Motion Studio server ready on http://localhost:${PORT} (FFmpeg: ${ffmpegAvailable ? 'yes' : 'no'})`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start AI Motion Studio server:', err);
  process.exit(1);
});
