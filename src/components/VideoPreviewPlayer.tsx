import { useEffect, useMemo, useRef, useState } from 'react';
import { Camera, Pause, Play, RotateCcw, Volume2, VolumeX } from 'lucide-react';
import type {
  AspectRatio,
  MotionPreset,
  MusicMood,
  SceneItem,
  SubtitleConfig,
} from '../types';
import { preloadSceneImages, renderSceneFrame } from '../lib/motionRenderer';
import { dataUrlToAudioBuffer, playSoundEffect, startBackgroundMusic, type MusicController } from '../lib/audioEngine';
import { triggerDownload } from '../lib/subtitleUtils';

interface Props {
  scenes: SceneItem[];
  preset: MotionPreset;
  aspectRatio: AspectRatio;
  musicMood: MusicMood;
  subtitleConfig: SubtitleConfig;
  projectTitle: string;
  activeSceneIndex: number;
  onActiveSceneChange?: (idx: number) => void;
}

function formatClock(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}`;
}

export function VideoPreviewPlayer({
  scenes,
  preset,
  aspectRatio,
  musicMood,
  subtitleConfig,
  projectTitle,
  activeSceneIndex,
  onActiveSceneChange,
}: Props) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [muted, setMuted] = useState(false);
  const [playheadSec, setPlayheadSec] = useState(0);
  const imageCacheRef = useRef<Map<string, HTMLImageElement>>(new Map());
  const audioCtxRef = useRef<AudioContext | null>(null);
  const musicCtrlRef = useRef<MusicController | null>(null);
  const activeVoSourceRef = useRef<AudioBufferSourceNode | null>(null);
  const lastPlayedSceneRef = useRef<number>(-1);

  const totalDuration = useMemo(
    () => Math.max(1, scenes.reduce((acc, s) => acc + Math.max(1, s.duration), 0)),
    [scenes]
  );

  const dims = aspectRatio === '9:16'
    ? { width: 450, height: 800, boxClass: 'aspect-[9/16] max-h-[540px]' }
    : aspectRatio === '16:9'
    ? { width: 800, height: 450, boxClass: 'aspect-video w-full max-w-[760px]' }
    : { width: 640, height: 640, boxClass: 'aspect-square max-h-[480px]' };

  const fallbackScene: SceneItem = useMemo(
    () => ({
      id: 'preview_empty',
      order: 0,
      duration: 5,
      narration: 'Masukkan ide konten lalu klik Generate Video untuk melihat pratinjau animasi.',
      visualDescription: projectTitle || 'AI Motion Studio',
      visualPrompt: '',
      visualSource: 'motion_graphic',
      animationType: preset.animationType,
      transition: preset.transition,
      cameraMove: preset.cameraMove,
      soundEffect: 'none',
      hasVoiceOver: false,
    }),
    [preset, projectTitle]
  );

  // Preload images whenever scene image URLs change
  useEffect(() => {
    let mounted = true;
    preloadSceneImages(scenes).then((cache) => {
      if (mounted) {
        imageCacheRef.current = cache;
        drawAt(playheadSec);
      }
    });
    return () => {
      mounted = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [scenes.map((s) => s.imageDataUrl || '').join('|')]);

  const resolveSceneAt = (sec: number): { scene: SceneItem; index: number; sceneElapsed: number } => {
    if (scenes.length === 0) {
      return { scene: fallbackScene, index: 0, sceneElapsed: sec % 5 };
    }
    let cursor = 0;
    for (let i = 0; i < scenes.length; i++) {
      const dur = Math.max(1, scenes[i].duration);
      if (sec < cursor + dur || i === scenes.length - 1) {
        return { scene: scenes[i], index: i, sceneElapsed: Math.max(0, sec - cursor) };
      }
      cursor += dur;
    }
    return { scene: scenes[0], index: 0, sceneElapsed: 0 };
  };

  const drawAt = (sec: number) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const { scene, index, sceneElapsed } = resolveSceneAt(sec);
    renderSceneFrame({
      ctx,
      width: dims.width,
      height: dims.height,
      preset,
      scene,
      sceneIndex: index,
      totalScenes: Math.max(1, scenes.length),
      sceneElapsedSec: sceneElapsed,
      globalTimeSec: sec,
      subtitleConfig,
      projectTitle: projectTitle || 'AI Motion Studio',
      imageCache: imageCacheRef.current,
    });
  };

  // Sync playhead when user selects a scene externally while paused
  useEffect(() => {
    if (isPlaying || scenes.length === 0) return;
    let offset = 0;
    for (let i = 0; i < Math.min(activeSceneIndex, scenes.length); i++) {
      offset += Math.max(1, scenes[i].duration);
    }
    setPlayheadSec(offset + 0.6);
    drawAt(offset + 0.6);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeSceneIndex, scenes.length]);

  // Redraw when visual settings change while paused
  useEffect(() => {
    if (!isPlaying) {
      drawAt(playheadSec);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [preset, aspectRatio, subtitleConfig, projectTitle, scenes]);

  const stopAudio = () => {
    if (musicCtrlRef.current) {
      musicCtrlRef.current.stop();
      musicCtrlRef.current = null;
    }
    if (activeVoSourceRef.current) {
      try {
        activeVoSourceRef.current.stop();
      } catch {
        // ignore
      }
      activeVoSourceRef.current = null;
    }
    lastPlayedSceneRef.current = -1;
  };

  useEffect(() => {
    if (!isPlaying) {
      stopAudio();
      return;
    }

    const startTime = performance.now();
    const startOffset = playheadSec >= totalDuration - 0.1 ? 0 : playheadSec;

    if (!muted) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      const ctx = audioCtxRef.current || new AudioCtx();
      audioCtxRef.current = ctx;
      ctx.resume().catch(() => undefined);
      musicCtrlRef.current = startBackgroundMusic(ctx, ctx.destination, musicMood, Math.max(2, totalDuration - startOffset), 0.22);
    }

    let rafId = 0;
    const loop = () => {
      const elapsed = startOffset + (performance.now() - startTime) / 1000;
      if (elapsed >= totalDuration) {
        setPlayheadSec(totalDuration);
        drawAt(totalDuration - 0.05);
        setIsPlaying(false);
        return;
      }

      const { scene, index } = resolveSceneAt(elapsed);
      if (index !== lastPlayedSceneRef.current) {
        lastPlayedSceneRef.current = index;
        onActiveSceneChange?.(index);
        if (!muted && audioCtxRef.current) {
          playSoundEffect(audioCtxRef.current, audioCtxRef.current.destination, scene.soundEffect, 0.25);
          if (scene.audioDataUrl) {
            dataUrlToAudioBuffer(audioCtxRef.current, scene.audioDataUrl).then((buf) => {
              if (!buf || !audioCtxRef.current || !isPlaying) return;
              if (activeVoSourceRef.current) {
                try {
                  activeVoSourceRef.current.stop();
                } catch {
                  // ignore
                }
              }
              const src = audioCtxRef.current.createBufferSource();
              src.buffer = buf;
              src.connect(audioCtxRef.current.destination);
              src.start(0);
              activeVoSourceRef.current = src;
            });
          }
        }
      }

      setPlayheadSec(elapsed);
      drawAt(elapsed);
      rafId = window.requestAnimationFrame(loop);
    };

    rafId = window.requestAnimationFrame(loop);
    return () => {
      window.cancelAnimationFrame(rafId);
      stopAudio();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isPlaying, muted, musicMood, totalDuration]);

  const handleSnapshot = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    canvas.toBlob((blob) => {
      if (blob) {
        triggerDownload(blob, `${(projectTitle || 'thumbnail').toLowerCase().replace(/[^a-z0-9]+/g, '-')}.png`);
      }
    }, 'image/png');
  };

  return (
    <div className="flex flex-col gap-3 w-full">
      <div className="w-full flex items-center justify-center bg-slate-950/90 dark:bg-black/60 rounded-xl p-3 sm:p-4 border border-slate-200 dark:border-slate-800 min-h-[280px]">
        <canvas
          ref={canvasRef}
          width={dims.width}
          height={dims.height}
          className={`${dims.boxClass} rounded-lg shadow-xl object-contain`}
        />
      </div>

      {/* Controls Bar */}
      <div className="flex flex-col gap-2.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl px-3.5 py-2.5">
        <div className="flex items-center gap-3">
          <input
            type="range"
            min={0}
            max={totalDuration}
            step={0.1}
            value={Math.min(playheadSec, totalDuration)}
            onChange={(e) => {
              const v = Number(e.target.value);
              setIsPlaying(false);
              setPlayheadSec(v);
              drawAt(v);
            }}
            aria-label="Timeline preview"
            className="w-full accent-indigo-600 cursor-pointer h-1.5"
          />
          <span className="font-mono text-xs tabular-nums text-slate-600 dark:text-slate-400 whitespace-nowrap shrink-0">
            {formatClock(playheadSec)} / {formatClock(totalDuration)}
          </span>
        </div>

        <div className="flex items-center justify-between gap-2 flex-wrap">
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => {
                if (playheadSec >= totalDuration - 0.1) setPlayheadSec(0);
                setIsPlaying((p) => !p);
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-medium transition-colors whitespace-nowrap shrink-0"
            >
              {isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
              {isPlaying ? 'Jeda' : 'Putar Pratinjau'}
            </button>
            <button
              type="button"
              onClick={() => {
                setIsPlaying(false);
                setPlayheadSec(0);
                drawAt(0);
              }}
              title="Ulangi dari awal"
              className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setMuted((m) => !m)}
              title={muted ? 'Nyalakan suara' : 'Bisukan'}
              className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            >
              {muted ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
            </button>
          </div>

          <button
            type="button"
            onClick={handleSnapshot}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-medium transition-colors whitespace-nowrap shrink-0"
          >
            <Camera className="w-3.5 h-3.5" />
            Simpan Thumbnail
          </button>
        </div>
      </div>
    </div>
  );
}
