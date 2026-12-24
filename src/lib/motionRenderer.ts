import type {
  AspectRatio,
  MotionPreset,
  MusicMood,
  SceneItem,
  SubtitleConfig,
  VideoResolution,
} from '../types';
import { dataUrlToAudioBuffer, playSoundEffect, startBackgroundMusic } from './audioEngine';

export function getCanvasDimensions(aspectRatio: AspectRatio, resolution: VideoResolution): { width: number; height: number } {
  const shortSide = resolution === '4k' ? 1440 : resolution === '1080p' ? 1080 : 720;
  if (aspectRatio === '9:16') return { width: shortSide, height: Math.round((shortSide * 16) / 9) };
  if (aspectRatio === '16:9') return { width: Math.round((shortSide * 16) / 9), height: shortSide };
  return { width: shortSide, height: shortSide };
}

function easeOutCubic(t: number): number {
  const clamped = Math.max(0, Math.min(1, t));
  return 1 - Math.pow(1 - clamped, 3);
}

function wrapText(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string[] {
  const words = text.split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let line = '';
  for (const w of words) {
    const test = line ? `${line} ${w}` : w;
    if (ctx.measureText(test).width > maxWidth && line) {
      lines.push(line);
      line = w;
    } else {
      line = test;
    }
  }
  if (line) lines.push(line);
  return lines;
}

function drawPattern(ctx: CanvasRenderingContext2D, w: number, h: number, preset: MotionPreset, t: number): void {
  const [c1, c2, c3] = preset.palette;
  const grad = ctx.createLinearGradient(0, 0, w, h);
  grad.addColorStop(0, c1);
  grad.addColorStop(0.55, c2);
  grad.addColorStop(1, c3);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  ctx.save();
  if (preset.backgroundPattern === 'radial') {
    const rx = w * (0.5 + Math.sin(t * 0.4) * 0.08);
    const ry = h * (0.4 + Math.cos(t * 0.35) * 0.06);
    const rg = ctx.createRadialGradient(rx, ry, w * 0.02, rx, ry, Math.max(w, h) * 0.65);
    rg.addColorStop(0, `${preset.accentColor}44`);
    rg.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = rg;
    ctx.fillRect(0, 0, w, h);
  } else if (preset.backgroundPattern === 'grid') {
    ctx.strokeStyle = preset.textColor === '#0f172a' ? 'rgba(15,23,42,0.08)' : 'rgba(255,255,255,0.07)';
    ctx.lineWidth = Math.max(1, w / 720);
    const step = Math.round(Math.min(w, h) / 10);
    const shift = (t * 14) % step;
    for (let x = -step + shift; x < w + step; x += step) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, h);
      ctx.stroke();
    }
    for (let y = -step + shift; y < h + step; y += step) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
      ctx.stroke();
    }
  } else if (preset.backgroundPattern === 'waves') {
    ctx.strokeStyle = `${preset.accentColor}30`;
    ctx.lineWidth = Math.max(2, w / 280);
    for (let row = 0; row < 5; row++) {
      ctx.beginPath();
      const baseY = h * (0.28 + row * 0.14);
      for (let x = 0; x <= w; x += 24) {
        const y = baseY + Math.sin(x * 0.008 + t * 1.1 + row) * (h * 0.025);
        if (x === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
  } else if (preset.backgroundPattern === 'arch') {
    ctx.strokeStyle = `${preset.accentColor}40`;
    ctx.lineWidth = Math.max(2, w / 300);
    const cx = w / 2;
    for (let i = 1; i <= 4; i++) {
      const r = Math.min(w, h) * (0.18 + i * 0.11);
      ctx.beginPath();
      ctx.arc(cx, h * 0.56, r, Math.PI, 0);
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.moveTo(cx, h * 0.08);
    ctx.lineTo(cx, h * 0.92);
    ctx.globalAlpha = 0.2;
    ctx.stroke();
  } else if (preset.backgroundPattern === 'lines') {
    ctx.strokeStyle = preset.textColor === '#0f172a' ? 'rgba(15,23,42,0.06)' : 'rgba(255,255,255,0.08)';
    ctx.lineWidth = Math.max(1.5, w / 500);
    for (let i = 0; i < 8; i++) {
      const offset = ((t * 25 + i * 90) % (w + h)) - h * 0.4;
      ctx.beginPath();
      ctx.moveTo(offset, 0);
      ctx.lineTo(offset + h * 0.45, h);
      ctx.stroke();
    }
  } else if (preset.backgroundPattern === 'horizon') {
    const hz = ctx.createLinearGradient(0, h * 0.55, 0, h);
    hz.addColorStop(0, `${preset.accentColor}00`);
    hz.addColorStop(1, `${preset.accentColor}30`);
    ctx.fillStyle = hz;
    ctx.fillRect(0, h * 0.55, w, h * 0.45);
  }
  ctx.restore();
}

function drawParticles(ctx: CanvasRenderingContext2D, w: number, h: number, preset: MotionPreset, t: number): void {
  if (preset.particleStyle === 'none') return;
  ctx.save();
  const count = preset.particleStyle === 'bokeh' ? 14 : 24;
  for (let i = 0; i < count; i++) {
    const seed = i * 73.17;
    const x = ((Math.sin(seed) * 0.5 + 0.5) * w + Math.sin(t * 0.35 + i) * 28 + w) % w;
    const y = ((Math.cos(seed * 1.3) * 0.5 + 0.5) * h - (t * (12 + (i % 5) * 6)) + h * 4) % h;
    if (preset.particleStyle === 'bokeh') {
      const r = (Math.min(w, h) * 0.018) * (1 + (i % 4) * 0.6);
      ctx.fillStyle = `${preset.accentColor}1f`;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    } else if (preset.particleStyle === 'geometric') {
      const sz = Math.min(w, h) * 0.014 * (1 + (i % 3) * 0.4);
      ctx.strokeStyle = `${preset.accentColor}44`;
      ctx.lineWidth = Math.max(1.5, w / 640);
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(t * 0.4 + i);
      ctx.strokeRect(-sz / 2, -sz / 2, sz, sz);
      ctx.restore();
    } else if (preset.particleStyle === 'stars') {
      const alpha = 0.25 + 0.55 * Math.abs(Math.sin(t * 1.4 + i));
      ctx.fillStyle = `rgba(255,255,255,${alpha.toFixed(2)})`;
      ctx.beginPath();
      ctx.arc(x, y, Math.max(1.5, w / 360), 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.fillStyle = preset.textColor === '#0f172a' ? 'rgba(15,23,42,0.12)' : 'rgba(255,255,255,0.22)';
      ctx.beginPath();
      ctx.arc(x, y, Math.max(1.5, w / 420), 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();
}

function drawCoverImage(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  w: number,
  h: number,
  cameraMove: SceneItem['cameraMove'],
  progress: number
): void {
  const iw = img.naturalWidth || img.width || w;
  const ih = img.naturalHeight || img.height || h;
  const imgRatio = iw / ih;
  const boxRatio = w / h;

  let drawW = w;
  let drawH = h;
  if (imgRatio > boxRatio) {
    drawH = h;
    drawW = h * imgRatio;
  } else {
    drawW = w;
    drawH = w / imgRatio;
  }

  let scale = 1.05;
  let tx = 0;
  let ty = 0;
  const p = easeOutCubic(progress);

  if (cameraMove === 'slow_zoom_in') scale = 1.02 + p * 0.14;
  else if (cameraMove === 'slow_zoom_out') scale = 1.16 - p * 0.12;
  else if (cameraMove === 'pan_left') {
    scale = 1.14;
    tx = (0.5 - p) * (w * 0.06);
  } else if (cameraMove === 'pan_right') {
    scale = 1.14;
    tx = (p - 0.5) * (w * 0.06);
  } else if (cameraMove === 'tilt_up') {
    scale = 1.14;
    ty = (0.5 - p) * (h * 0.05);
  } else if (cameraMove === 'handheld_soft') {
    scale = 1.08;
    tx = Math.sin(progress * Math.PI * 2) * (w * 0.012);
    ty = Math.cos(progress * Math.PI * 2) * (h * 0.01);
  }

  ctx.save();
  ctx.translate(w / 2 + tx, h / 2 + ty);
  ctx.scale(scale, scale);
  ctx.drawImage(img, -drawW / 2, -drawH / 2, drawW, drawH);
  ctx.restore();
}

function drawMotionVisualBadge(ctx: CanvasRenderingContext2D, w: number, h: number, preset: MotionPreset, t: number, sceneIndex: number): void {
  const cx = w * 0.5;
  const cy = h * 0.36;
  const r = Math.min(w, h) * 0.16;

  ctx.save();
  ctx.translate(cx, cy);

  // Outer rotating orbital ring
  ctx.save();
  ctx.rotate(t * 0.35 + sceneIndex);
  ctx.strokeStyle = `${preset.accentColor}66`;
  ctx.lineWidth = Math.max(2, w / 280);
  ctx.setLineDash([r * 0.4, r * 0.25]);
  ctx.beginPath();
  ctx.arc(0, 0, r * 1.18, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();

  // Inner kinetic polygon / prism
  ctx.save();
  ctx.rotate(-t * 0.22);
  const sides = 3 + (sceneIndex % 4);
  ctx.fillStyle = `${preset.accentColor}22`;
  ctx.strokeStyle = preset.accentColor;
  ctx.lineWidth = Math.max(2, w / 260);
  ctx.beginPath();
  for (let i = 0; i < sides; i++) {
    const angle = (i * Math.PI * 2) / sides;
    const px = Math.cos(angle) * r * 0.82;
    const py = Math.sin(angle) * r * 0.82;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  // Subtle scene number center marker
  ctx.fillStyle = preset.textColor;
  ctx.font = `600 ${Math.round(r * 0.46)}px "Outfit", sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(sceneIndex + 1).padStart(2, '0'), 0, 0);

  ctx.restore();
}

export interface RenderFrameParams {
  ctx: CanvasRenderingContext2D;
  width: number;
  height: number;
  preset: MotionPreset;
  scene: SceneItem;
  sceneIndex: number;
  totalScenes: number;
  sceneElapsedSec: number;
  globalTimeSec: number;
  subtitleConfig: SubtitleConfig;
  projectTitle: string;
  imageCache: Map<string, HTMLImageElement>;
}

export function renderSceneFrame({
  ctx,
  width: w,
  height: h,
  preset,
  scene,
  sceneIndex,
  totalScenes,
  sceneElapsedSec,
  globalTimeSec,
  subtitleConfig,
  projectTitle,
  imageCache,
}: RenderFrameParams): void {
  const dur = Math.max(1, scene.duration);
  const progress = Math.max(0, Math.min(1, sceneElapsedSec / dur));
  const enterEase = easeOutCubic(Math.min(1, sceneElapsedSec / 0.55));
  const exitAlpha = sceneElapsedSec > dur - 0.35 ? Math.max(0, (dur - sceneElapsedSec) / 0.35) : 1;

  ctx.save();
  ctx.clearRect(0, 0, w, h);

  // Background pattern
  drawPattern(ctx, w, h, preset, globalTimeSec);

  // Scene photo if present
  const imgKey = scene.imageDataUrl;
  const img = imgKey ? imageCache.get(imgKey) : undefined;
  if (img && img.complete && img.naturalWidth > 0) {
    drawCoverImage(ctx, img, w, h, scene.cameraMove, progress);
    // Contrast scrim for crisp typography legibility
    const scrim = ctx.createLinearGradient(0, 0, 0, h);
    scrim.addColorStop(0, 'rgba(2,6,23,0.48)');
    scrim.addColorStop(0.5, 'rgba(2,6,23,0.34)');
    scrim.addColorStop(1, 'rgba(2,6,23,0.82)');
    ctx.fillStyle = scrim;
    ctx.fillRect(0, 0, w, h);
  } else {
    drawParticles(ctx, w, h, preset, globalTimeSec);
    drawMotionVisualBadge(ctx, w, h, preset, globalTimeSec, sceneIndex);
  }

  // Lighting effect
  if (preset.lightEffect === 'vignette') {
    const vig = ctx.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.25, w / 2, h / 2, Math.max(w, h) * 0.72);
    vig.addColorStop(0, 'rgba(0,0,0,0)');
    vig.addColorStop(1, 'rgba(0,0,0,0.45)');
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, w, h);
  }

  // Quiet top progress hairline bar
  const padX = Math.round(w * 0.08);
  const barY = Math.round(h * 0.045);
  const barW = w - padX * 2;
  const segW = barW / Math.max(1, totalScenes);
  for (let i = 0; i < totalScenes; i++) {
    ctx.fillStyle = 'rgba(255,255,255,0.22)';
    ctx.fillRect(padX + i * segW + 2, barY, Math.max(4, segW - 4), Math.max(3, Math.round(h * 0.004)));
    if (i < sceneIndex) {
      ctx.fillStyle = preset.accentColor;
      ctx.fillRect(padX + i * segW + 2, barY, Math.max(4, segW - 4), Math.max(3, Math.round(h * 0.004)));
    } else if (i === sceneIndex) {
      ctx.fillStyle = preset.accentColor;
      ctx.fillRect(padX + i * segW + 2, barY, Math.max(4, (segW - 4) * progress), Math.max(3, Math.round(h * 0.004)));
    }
  }

  // Subtle scene kicker & title (scene 0 shows project title prominently)
  const hasPhoto = Boolean(img && img.complete && img.naturalWidth > 0);
  const fgColor = hasPhoto ? '#f8fafc' : preset.textColor;

  ctx.save();
  ctx.globalAlpha = enterEase * exitAlpha;
  const headlineYOffset = (1 - enterEase) * Math.round(h * 0.03);

  ctx.fillStyle = fgColor;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  // Project brand/kicker
  const kickerSize = Math.max(14, Math.round(Math.min(w, h) * 0.025));
  ctx.font = `600 ${kickerSize}px "Plus Jakarta Sans", sans-serif`;
  ctx.globalAlpha = 0.78 * enterEase * exitAlpha;
  ctx.fillText(`Adegan ${sceneIndex + 1} dari ${totalScenes} · ${preset.category}`, w / 2, h * 0.1 + headlineYOffset);

  ctx.globalAlpha = enterEase * exitAlpha;
  if (sceneIndex === 0 && projectTitle) {
    const titleSize = Math.max(24, Math.round(Math.min(w, h) * 0.062));
    ctx.font = `700 ${titleSize}px "Outfit", sans-serif`;
    const titleLines = wrapText(ctx, projectTitle, w * 0.82).slice(0, 3);
    const startY = hasPhoto ? h * 0.56 : h * 0.6;
    titleLines.forEach((line, idx) => {
      ctx.fillText(line, w / 2, startY + idx * (titleSize * 1.18) + headlineYOffset);
    });
  } else if (scene.visualDescription) {
    const descSize = Math.max(18, Math.round(Math.min(w, h) * 0.038));
    ctx.font = `600 ${descSize}px "Outfit", sans-serif`;
    const descLines = wrapText(ctx, scene.visualDescription, w * 0.8).slice(0, 2);
    const startY = hasPhoto ? h * 0.57 : h * 0.59;
    descLines.forEach((line, idx) => {
      ctx.fillText(line, w / 2, startY + idx * (descSize * 1.24) + headlineYOffset);
    });
  }
  ctx.restore();

  // ---- Synchronized Subtitle Renderer (Word Highlight / Sentence) ----
  if (subtitleConfig.enabled && scene.narration.trim()) {
    const words = scene.narration.trim().split(/\s+/).filter(Boolean);
    const activeWordIdx = Math.min(words.length - 1, Math.floor(progress * words.length));
    const subScale = Math.min(w, h) / 720;
    const subSize = Math.max(16, Math.round(subtitleConfig.fontSize * subScale * (w < h ? 0.88 : 0.76)));

    ctx.save();
    ctx.font = `700 ${subSize}px "${subtitleConfig.fontFamily}", "Outfit", sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    let displayWords: string[] = [];
    let highlightLocalIdx = -1;

    if (subtitleConfig.mode === 'word') {
      const chunkSize = 4;
      const chunkStart = Math.floor(activeWordIdx / chunkSize) * chunkSize;
      displayWords = words.slice(chunkStart, chunkStart + chunkSize);
      highlightLocalIdx = activeWordIdx - chunkStart;
    } else {
      const text = scene.narration.trim();
      const lines = wrapText(ctx, text, w * 0.82);
      const maxLines = 2;
      const chunkCount = Math.max(1, Math.ceil(lines.length / maxLines));
      const cIdx = Math.min(chunkCount - 1, Math.floor(progress * chunkCount));
      displayWords = lines.slice(cIdx * maxLines, (cIdx + 1) * maxLines);
    }

    const baseY =
      subtitleConfig.position === 'top'
        ? h * 0.19
        : subtitleConfig.position === 'middle'
        ? h * 0.5
        : h * 0.82;

    if (subtitleConfig.mode === 'word') {
      const lineStr = displayWords.join(' ');
      const metricsWidth = ctx.measureText(lineStr).width;
      const boxPadX = Math.round(subSize * 0.6);
      const boxPadY = Math.round(subSize * 0.36);

      if (subtitleConfig.backgroundBox) {
        ctx.fillStyle = 'rgba(11,15,26,0.78)';
        const rx = w / 2 - metricsWidth / 2 - boxPadX;
        const ry = baseY - subSize / 2 - boxPadY;
        const rw = metricsWidth + boxPadX * 2;
        const rh = subSize + boxPadY * 2;
        ctx.beginPath();
        ctx.roundRect(rx, ry, rw, rh, Math.round(subSize * 0.28));
        ctx.fill();
      }

      // Draw words individually for karaoke highlight
      const totalWidth = metricsWidth;
      let cursorX = w / 2 - totalWidth / 2;
      ctx.textAlign = 'left';
      displayWords.forEach((word, idx) => {
        const piece = idx < displayWords.length - 1 ? `${word} ` : word;
        const isCurrent = idx === highlightLocalIdx && subtitleConfig.animation !== 'none';
        ctx.lineWidth = Math.max(3, Math.round(subSize * 0.14));
        ctx.strokeStyle = subtitleConfig.strokeColor;
        ctx.strokeText(word, cursorX, baseY);
        ctx.fillStyle = isCurrent ? subtitleConfig.highlightColor : subtitleConfig.textColor;
        ctx.fillText(word, cursorX, baseY);
        cursorX += ctx.measureText(piece).width;
      });
    } else {
      const lineGap = subSize * 1.3;
      const totalH = displayWords.length * lineGap;
      const maxW = Math.max(...displayWords.map((l) => ctx.measureText(l).width), 80);

      if (subtitleConfig.backgroundBox) {
        ctx.fillStyle = 'rgba(11,15,26,0.76)';
        const rx = w / 2 - maxW / 2 - subSize * 0.55;
        const ry = baseY - totalH / 2 - subSize * 0.25;
        ctx.beginPath();
        ctx.roundRect(rx, ry, maxW + subSize * 1.1, totalH + subSize * 0.5, Math.round(subSize * 0.28));
        ctx.fill();
      }

      displayWords.forEach((line, idx) => {
        const ly = baseY - totalH / 2 + lineGap * (idx + 0.5);
        ctx.lineWidth = Math.max(3, Math.round(subSize * 0.12));
        ctx.strokeStyle = subtitleConfig.strokeColor;
        ctx.strokeText(line, w / 2, ly);
        ctx.fillStyle = subtitleConfig.textColor;
        ctx.fillText(line, w / 2, ly);
      });
    }
    ctx.restore();
  }

  // Transition flash on scene entry
  if (scene.transition === 'flash_soft' && sceneElapsedSec < 0.22) {
    ctx.fillStyle = `rgba(255,255,255,${((1 - sceneElapsedSec / 0.22) * 0.35).toFixed(2)})`;
    ctx.fillRect(0, 0, w, h);
  }

  ctx.restore();
}

export async function preloadSceneImages(scenes: SceneItem[]): Promise<Map<string, HTMLImageElement>> {
  const map = new Map<string, HTMLImageElement>();
  const uniqueUrls = Array.from(new Set(scenes.map((s) => s.imageDataUrl).filter((u): u is string => Boolean(u))));
  await Promise.all(
    uniqueUrls.map(
      (url) =>
        new Promise<void>((resolve) => {
          const img = new Image();
          img.crossOrigin = 'anonymous';
          img.onload = () => {
            map.set(url, img);
            resolve();
          };
          img.onerror = () => resolve();
          img.src = url;
        })
    )
  );
  return map;
}

export interface ExportVideoOptions {
  scenes: SceneItem[];
  preset: MotionPreset;
  aspectRatio: AspectRatio;
  resolution: VideoResolution;
  musicMood: MusicMood;
  subtitleConfig: SubtitleConfig;
  projectTitle: string;
  onProgress: (pct: number, stageLabel: string) => void;
}

export async function recordVideoWebM(opts: ExportVideoOptions): Promise<{
  blob: Blob;
  durationSec: number;
  thumbnailBlob: Blob | null;
}> {
  const { scenes, preset, aspectRatio, resolution, musicMood, subtitleConfig, projectTitle, onProgress } = opts;
  const dims = getCanvasDimensions(aspectRatio, resolution);
  const canvas = document.createElement('canvas');
  canvas.width = dims.width;
  canvas.height = dims.height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Browser tidak mendukung rendering Canvas 2D.');

  onProgress(4, 'Memuat visual adegan...');
  const imageCache = await preloadSceneImages(scenes);

  const totalDurationSec = scenes.reduce((acc, s) => acc + Math.max(1, s.duration), 0);
  const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  const audioCtx = new AudioCtx();
  const dest = audioCtx.createMediaStreamDestination();

  // Pre-decode TTS audio clips per scene
  onProgress(10, 'Menyiapkan trek audio & narator...');
  const audioBuffers = new Map<string, AudioBuffer>();
  for (const scene of scenes) {
    if (scene.audioDataUrl) {
      const buf = await dataUrlToAudioBuffer(audioCtx, scene.audioDataUrl);
      if (buf) audioBuffers.set(scene.id, buf);
    }
  }

  const canvasStream = canvas.captureStream(30);
  const combinedStream = new MediaStream([
    ...canvasStream.getVideoTracks(),
    ...dest.stream.getAudioTracks(),
  ]);

  const mimeType = MediaRecorder.isTypeSupported('video/webm;codecs=vp9,opus')
    ? 'video/webm;codecs=vp9,opus'
    : MediaRecorder.isTypeSupported('video/webm;codecs=vp8,opus')
    ? 'video/webm;codecs=vp8,opus'
    : 'video/webm';

  const recorder = new MediaRecorder(combinedStream, {
    mimeType,
    videoBitsPerSecond: resolution === '4k' ? 8_000_000 : resolution === '1080p' ? 4_500_000 : 2_600_000,
  });

  const chunks: BlobPart[] = [];
  recorder.ondataavailable = (ev) => {
    if (ev.data && ev.data.size > 0) chunks.push(ev.data);
  };

  let thumbnailBlob: Blob | null = null;
  const musicCtrl = startBackgroundMusic(audioCtx, dest, musicMood, totalDurationSec, 0.25);

  recorder.start(250);
  if (audioCtx.state === 'suspended') {
    await audioCtx.resume().catch(() => undefined);
  }

  const startMs = performance.now();
  let lastSceneIdx = -1;

  await new Promise<void>((resolve) => {
    const tick = () => {
      const elapsedSec = (performance.now() - startMs) / 1000;
      if (elapsedSec >= totalDurationSec) {
        resolve();
        return;
      }

      let cursor = 0;
      let activeIdx = 0;
      let sceneElapsed = 0;
      for (let i = 0; i < scenes.length; i++) {
        const dur = Math.max(1, scenes[i].duration);
        if (elapsedSec < cursor + dur || i === scenes.length - 1) {
          activeIdx = i;
          sceneElapsed = Math.max(0, elapsedSec - cursor);
          break;
        }
        cursor += dur;
      }

      const activeScene = scenes[activeIdx];
      if (activeIdx !== lastSceneIdx) {
        lastSceneIdx = activeIdx;
        playSoundEffect(audioCtx, dest, activeScene.soundEffect, 0.3);
        const voBuf = audioBuffers.get(activeScene.id);
        if (voBuf) {
          const src = audioCtx.createBufferSource();
          src.buffer = voBuf;
          const g = audioCtx.createGain();
          g.gain.value = 1;
          src.connect(g);
          g.connect(dest);
          src.start(0);
        }
      }

      renderSceneFrame({
        ctx,
        width: dims.width,
        height: dims.height,
        preset,
        scene: activeScene,
        sceneIndex: activeIdx,
        totalScenes: scenes.length,
        sceneElapsedSec: sceneElapsed,
        globalTimeSec: elapsedSec,
        subtitleConfig,
        projectTitle,
        imageCache,
      });

      if (!thumbnailBlob && elapsedSec > 0.45) {
        canvas.toBlob((b) => {
          if (b) thumbnailBlob = b;
        }, 'image/png');
      }

      const pct = Math.min(84, 12 + Math.round((elapsedSec / totalDurationSec) * 72));
      onProgress(pct, `Merender adegan ${activeIdx + 1}/${scenes.length}...`);
      window.requestAnimationFrame(tick);
    };
    window.requestAnimationFrame(tick);
  });

  musicCtrl.stop();
  const webmBlob = await new Promise<Blob>((resolve) => {
    recorder.onstop = () => resolve(new Blob(chunks, { type: 'video/webm' }));
    recorder.stop();
  });

  await audioCtx.close().catch(() => undefined);
  return { blob: webmBlob, durationSec: totalDurationSec, thumbnailBlob };
}
