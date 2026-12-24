import { useMemo, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  Copy,
  Download,
  Film,
  Image as ImageIcon,
  Loader2,
  Mic,
  Plus,
  RefreshCw,
  Save,
  Scissors,
  Sparkles,
  Trash2,
  Upload,
  Video,
  Wand2,
} from 'lucide-react';
import type {
  AnimationType,
  AspectRatio,
  CameraMove,
  LanguageCode,
  MusicMood,
  SceneItem,
  SoundEffectType,
  SystemCapabilities,
  TransitionType,
  UserProfile,
  VideoProject,
  VideoResolution,
} from '../types';
import {
  CONTENT_TYPES,
  DURATION_OPTIONS,
  MOTION_PRESETS,
  MUSIC_LIBRARY,
  PLATFORMS,
  SCRIPT_TONES,
  VOICE_OPTIONS,
  getPresetById,
} from '../data/presets';
import { STUDIO_ASSETS } from '../data/assets';
import {
  generateAiImageApi,
  generateAiVideoApi,
  generateCaptionsApi,
  generateScriptApi,
  generateStoryboardApi,
  generateVoiceOverApi,
  transcodeWebmToMp4,
} from '../lib/apiClient';
import { recordVideoWebM } from '../lib/motionRenderer';
import {
  estimateCreditCost,
  exportSRT,
  exportVTT,
  formatDuration,
  triggerDownload,
} from '../lib/subtitleUtils';
import { VideoPreviewPlayer } from './VideoPreviewPlayer';

type EditorTab = 'idea' | 'script' | 'storyboard' | 'timeline' | 'export';

interface Props {
  project: VideoProject;
  onChangeProject: (next: VideoProject) => void;
  onSaveProject: (next?: VideoProject) => Promise<string | null>;
  onLogRender: (payload: {
    projectId: string;
    projectTitle: string;
    aspectRatio: AspectRatio;
    resolution: VideoResolution;
    format: 'mp4' | 'webm';
    duration: number;
    fileSizeBytes: number;
    creditsCharged: number;
    status: 'completed' | 'failed';
    errorMessage?: string;
  }) => Promise<void>;
  capabilities: SystemCapabilities;
  userProfile: UserProfile | null;
  savingProject: boolean;
}

const ANIMATION_TYPES: AnimationType[] = [
  'kinetic_pop',
  'slide_reveal',
  'zoom_focus',
  'stagger_lines',
  'type_pulse',
  'parallax_drift',
  'split_wipe',
  'geometric_orbit',
];

const TRANSITIONS: TransitionType[] = [
  'crossfade',
  'slide_left',
  'slide_up',
  'zoom_in',
  'wipe_right',
  'flash_soft',
];

const CAMERA_MOVES: CameraMove[] = [
  'slow_zoom_in',
  'slow_zoom_out',
  'pan_left',
  'pan_right',
  'tilt_up',
  'handheld_soft',
  'static_lock',
];

const SFX_LIST: SoundEffectType[] = [
  'none',
  'whoosh_soft',
  'pop_clean',
  'chime_warm',
  'riser_cinematic',
  'hit_subtle',
];

function makeId(prefix: string): string {
  return `${prefix}_${Math.random().toString(36).slice(2, 10)}${Date.now().toString(36).slice(-4)}`;
}

export function AutoGeneratorView({
  project,
  onChangeProject,
  onSaveProject,
  onLogRender,
  capabilities,
  userProfile,
  savingProject,
}: Props) {
  const [tab, setTab] = useState<EditorTab>('idea');
  const [tone, setTone] = useState<string>('Storytelling');
  const [activeSceneIdx, setActiveSceneIdx] = useState(0);
  const [pipelineRunning, setPipelineRunning] = useState(false);
  const [pipelineStep, setPipelineStep] = useState('');
  const [pipelineProgress, setPipelineProgress] = useState(0);
  const [errorMsg, setErrorMsg] = useState('');
  const [infoMsg, setInfoMsg] = useState('');

  const [sceneBusyId, setSceneBusyId] = useState<string | null>(null);
  const [rendering, setRendering] = useState(false);
  const [renderProgress, setRenderProgress] = useState(0);
  const [renderStage, setRenderStage] = useState('');
  const [lastRenderedUrl, setLastRenderedUrl] = useState<string | null>(null);
  const [lastRenderedBlob, setLastRenderedBlob] = useState<Blob | null>(null);
  const [lastRenderedFormat, setLastRenderedFormat] = useState<'mp4' | 'webm'>('mp4');
  const [lastThumbnailBlob, setLastThumbnailBlob] = useState<Blob | null>(null);
  const [selectedExportFormat, setSelectedExportFormat] = useState<'mp4' | 'webm'>(
    capabilities.ffmpegAvailable ? 'mp4' : 'webm'
  );
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const uploadTargetSceneId = useRef<string | null>(null);

  const activePreset = useMemo(() => getPresetById(project.presetId), [project.presetId]);
  const totalSceneDuration = useMemo(
    () => project.scenes.reduce((acc, s) => acc + Math.max(1, s.duration), 0),
    [project.scenes]
  );

  const costEstimate = useMemo(
    () =>
      estimateCreditCost(
        totalSceneDuration || project.targetDuration,
        project.resolution,
        true,
        0
      ),
    [totalSceneDuration, project.targetDuration, project.resolution]
  );

  const updateField = <K extends keyof VideoProject>(key: K, val: VideoProject[K]) => {
    onChangeProject({ ...project, [key]: val });
  };

  const updateScene = (idx: number, patch: Partial<SceneItem>) => {
    const nextScenes = project.scenes.map((s, i) => (i === idx ? { ...s, ...patch } : s));
    onChangeProject({ ...project, scenes: nextScenes, sceneCount: nextScenes.length });
  };

  const handleGenerateScriptOnly = async () => {
    if (!project.topic.trim()) {
      setErrorMsg('Masukkan judul atau topik video terlebih dahulu.');
      return;
    }
    setErrorMsg('');
    setInfoMsg('');
    setPipelineRunning(true);
    setPipelineStep('Menulis naskah & hook 3 detik pertama...');
    setPipelineProgress(35);
    try {
      const res = await generateScriptApi({
        topic: project.topic,
        ideaDescription: project.ideaDescription,
        contentType: project.contentType,
        platform: project.platform,
        duration: project.targetDuration,
        language: project.language,
        tone,
      });
      onChangeProject({
        ...project,
        title: res.title || project.topic,
        hook: res.hook,
        cta: res.cta,
        script: res.fullScript,
        status: 'scripted',
      });
      setInfoMsg('Naskah AI berhasil dibuat. Anda dapat mengeditnya sebelum membuat storyboard.');
      setTab('script');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : String(err));
    } finally {
      setPipelineRunning(false);
      setPipelineStep('');
      setPipelineProgress(0);
    }
  };

  const handleGenerateStoryboardOnly = async () => {
    if (!project.script.trim()) {
      setErrorMsg('Naskah masih kosong. Buat atau tulis naskah terlebih dahulu.');
      return;
    }
    setErrorMsg('');
    setInfoMsg('');
    setPipelineRunning(true);
    setPipelineStep('Membagi naskah menjadi adegan storyboard...');
    setPipelineProgress(60);
    try {
      const sb = await generateStoryboardApi({
        topic: project.topic || project.title,
        script: project.script,
        contentType: project.contentType,
        visualStyle: activePreset.category,
        duration: project.targetDuration,
        language: project.language,
        aspectRatio: project.aspectRatio,
      });
      const builtScenes: SceneItem[] = sb.scenes.map((s, idx) => ({
        ...s,
        id: makeId('scn'),
        order: idx,
        visualSource: 'motion_graphic',
        hasVoiceOver: false,
        animationType: (ANIMATION_TYPES.includes(s.animationType as AnimationType)
          ? s.animationType
          : activePreset.animationType) as AnimationType,
        transition: (TRANSITIONS.includes(s.transition as TransitionType)
          ? s.transition
          : activePreset.transition) as TransitionType,
        cameraMove: (CAMERA_MOVES.includes(s.cameraMove as CameraMove)
          ? s.cameraMove
          : activePreset.cameraMove) as CameraMove,
        soundEffect: (SFX_LIST.includes(s.soundEffect as SoundEffectType)
          ? s.soundEffect
          : 'whoosh_soft') as SoundEffectType,
      }));
      onChangeProject({
        ...project,
        scenes: builtScenes,
        sceneCount: builtScenes.length,
        status: 'storyboarded',
      });
      setActiveSceneIdx(0);
      setInfoMsg(`${builtScenes.length} adegan storyboard berhasil dibuat.`);
      setTab('storyboard');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : String(err));
    } finally {
      setPipelineRunning(false);
      setPipelineStep('');
      setPipelineProgress(0);
    }
  };

  // ONE-CLICK AUTO WORKFLOW: Idea -> Script -> Storyboard -> Voice Over -> Captions -> Ready!
  const handleOneClickGenerate = async () => {
    if (!project.topic.trim()) {
      setErrorMsg('Masukkan judul atau topik video terlebih dahulu.');
      return;
    }
    setErrorMsg('');
    setInfoMsg('');
    setPipelineRunning(true);
    try {
      setPipelineProgress(12);
      setPipelineStep('Tahap 1/4 · Menganalisis ide & menulis naskah AI...');
      const scriptRes = await generateScriptApi({
        topic: project.topic,
        ideaDescription: project.ideaDescription,
        contentType: project.contentType,
        platform: project.platform,
        duration: project.targetDuration,
        language: project.language,
        tone,
      });

      setPipelineProgress(38);
      setPipelineStep('Tahap 2/4 · Menyusun storyboard & pembagian adegan...');
      const sbRes = await generateStoryboardApi({
        topic: project.topic,
        script: scriptRes.fullScript,
        contentType: project.contentType,
        visualStyle: activePreset.category,
        duration: project.targetDuration,
        language: project.language,
        aspectRatio: project.aspectRatio,
      });

      const defaultPhotoAssets = STUDIO_ASSETS.filter((a) => Boolean(a.imageUrl));
      const scenes: SceneItem[] = sbRes.scenes.map((s, idx) => ({
        ...s,
        id: makeId('scn'),
        order: idx,
        visualSource: idx === 0 && defaultPhotoAssets.length > 0 ? 'studio_asset' : 'motion_graphic',
        imageDataUrl: idx === 0 ? defaultPhotoAssets[0]?.imageUrl : undefined,
        hasVoiceOver: false,
        animationType: (ANIMATION_TYPES.includes(s.animationType as AnimationType)
          ? s.animationType
          : activePreset.animationType) as AnimationType,
        transition: (TRANSITIONS.includes(s.transition as TransitionType)
          ? s.transition
          : activePreset.transition) as TransitionType,
        cameraMove: (CAMERA_MOVES.includes(s.cameraMove as CameraMove)
          ? s.cameraMove
          : activePreset.cameraMove) as CameraMove,
        soundEffect: (SFX_LIST.includes(s.soundEffect as SoundEffectType)
          ? s.soundEffect
          : 'whoosh_soft') as SoundEffectType,
      }));

      setPipelineProgress(64);
      setPipelineStep('Tahap 3/4 · Menghasilkan suara narator AI (Voice Over)...');
      const voiceSpec = VOICE_OPTIONS.find((v) => v.id === project.voiceName) || VOICE_OPTIONS[0];
      for (let i = 0; i < Math.min(scenes.length, 6); i++) {
        try {
          const vo = await generateVoiceOverApi({
            text: scenes[i].narration,
            language: project.language,
            voice: project.voiceName,
            style: voiceSpec.style,
          });
          scenes[i].audioDataUrl = `data:${vo.mimeType};base64,${vo.audioBase64}`;
          scenes[i].hasVoiceOver = true;
        } catch {
          // Keep pipeline resilient; user can retry individual scene TTS
        }
      }

      setPipelineProgress(86);
      setPipelineStep('Tahap 4/4 · Membuat caption & hashtag media sosial...');
      let captions = project.captions;
      try {
        captions = await generateCaptionsApi({
          title: scriptRes.title || project.topic,
          script: scriptRes.fullScript,
          contentType: project.contentType,
          language: project.language,
        });
      } catch {
        // Optional step
      }

      const nextProject: VideoProject = {
        ...project,
        title: scriptRes.title || project.topic,
        hook: scriptRes.hook,
        cta: scriptRes.cta,
        script: scriptRes.fullScript,
        scenes,
        sceneCount: scenes.length,
        captions,
        status: 'ready',
      };
      onChangeProject(nextProject);
      setActiveSceneIdx(0);
      setPipelineProgress(100);
      setInfoMsg('Video otomatis siap dipratinjau dan dirender ke MP4. Simpan proyek atau klik Export & Render.');
      setTab('storyboard');
      await onSaveProject(nextProject);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : String(err));
    } finally {
      setPipelineRunning(false);
      setPipelineStep('');
      window.setTimeout(() => setPipelineProgress(0), 600);
    }
  };

  const handleSceneVoiceOver = async (idx: number) => {
    const scene = project.scenes[idx];
    if (!scene?.narration.trim()) return;
    setSceneBusyId(`${scene.id}_vo`);
    setErrorMsg('');
    try {
      const voiceSpec = VOICE_OPTIONS.find((v) => v.id === project.voiceName) || VOICE_OPTIONS[0];
      const vo = await generateVoiceOverApi({
        text: scene.narration,
        language: project.language,
        voice: project.voiceName,
        style: voiceSpec.style,
      });
      updateScene(idx, {
        audioDataUrl: `data:${vo.mimeType};base64,${vo.audioBase64}`,
        hasVoiceOver: true,
      });
      setInfoMsg(`Voice Over adegan ${idx + 1} berhasil dihasilkan.`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : String(err));
    } finally {
      setSceneBusyId(null);
    }
  };

  const handleSceneAiImage = async (idx: number) => {
    const scene = project.scenes[idx];
    if (!scene) return;
    setSceneBusyId(`${scene.id}_img`);
    setErrorMsg('');
    try {
      const prompt = scene.visualPrompt || scene.visualDescription || project.topic;
      const res = await generateAiImageApi({
        prompt,
        aspectRatio: project.aspectRatio,
      });
      updateScene(idx, {
        visualSource: 'ai_image',
        imageDataUrl: res.dataUrl,
      });
      setInfoMsg(`Gambar AI adegan ${idx + 1} berhasil dibuat.`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : String(err));
    } finally {
      setSceneBusyId(null);
    }
  };

  const handleSceneAiVideo = async (idx: number) => {
    const scene = project.scenes[idx];
    if (!scene) return;
    setSceneBusyId(`${scene.id}_vid`);
    setErrorMsg('');
    try {
      const prompt = scene.visualPrompt || scene.visualDescription || project.topic;
      const blob = await generateAiVideoApi({
        prompt,
        aspectRatio: project.aspectRatio === '9:16' ? '9:16' : '16:9',
        duration: '5s',
        resolution: '720p',
      });
      triggerDownload(blob, `scene-${idx + 1}-ai-clip.mp4`);
      setInfoMsg(`Klip AI Video adegan ${idx + 1} berhasil diunduh.`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : String(err));
    } finally {
      setSceneBusyId(null);
    }
  };

  const handleUploadSceneImage = (file: File | null) => {
    if (!file || !uploadTargetSceneId.current) return;
    if (!file.type.startsWith('image/')) {
      setErrorMsg('Pilih file gambar (JPG, PNG, WebP).');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const idx = project.scenes.findIndex((s) => s.id === uploadTargetSceneId.current);
      if (idx >= 0 && typeof reader.result === 'string') {
        updateScene(idx, {
          visualSource: 'uploaded',
          imageDataUrl: reader.result,
        });
        setInfoMsg(`Gambar lokal dipasang ke adegan ${idx + 1}.`);
      }
    };
    reader.readAsDataURL(file);
  };

  const addScene = () => {
    const next: SceneItem = {
      id: makeId('scn'),
      order: project.scenes.length,
      duration: 5,
      narration: 'Tulis narasi adegan baru di sini.',
      visualDescription: 'Judul visual adegan',
      visualPrompt: 'Minimalist modern studio visual composition, clean lighting',
      visualSource: 'motion_graphic',
      animationType: activePreset.animationType,
      transition: activePreset.transition,
      cameraMove: activePreset.cameraMove,
      soundEffect: 'whoosh_soft',
      hasVoiceOver: false,
    };
    const nextScenes = [...project.scenes, next];
    onChangeProject({ ...project, scenes: nextScenes, sceneCount: nextScenes.length });
    setActiveSceneIdx(nextScenes.length - 1);
  };

  const duplicateScene = (idx: number) => {
    const orig = project.scenes[idx];
    if (!orig) return;
    const copy: SceneItem = { ...orig, id: makeId('scn'), order: idx + 1 };
    const nextScenes = [
      ...project.scenes.slice(0, idx + 1),
      copy,
      ...project.scenes.slice(idx + 1),
    ].map((s, i) => ({ ...s, order: i }));
    onChangeProject({ ...project, scenes: nextScenes, sceneCount: nextScenes.length });
    setActiveSceneIdx(idx + 1);
  };

  const splitScene = (idx: number) => {
    const orig = project.scenes[idx];
    if (!orig) return;
    const words = orig.narration.split(/\s+/).filter(Boolean);
    const mid = Math.max(1, Math.floor(words.length / 2));
    const halfDur = Math.max(2, Math.round(orig.duration / 2));
    const partA: SceneItem = { ...orig, duration: halfDur, narration: words.slice(0, mid).join(' ') };
    const partB: SceneItem = {
      ...orig,
      id: makeId('scn'),
      duration: Math.max(2, orig.duration - halfDur),
      narration: words.slice(mid).join(' ') || orig.narration,
    };
    const nextScenes = [
      ...project.scenes.slice(0, idx),
      partA,
      partB,
      ...project.scenes.slice(idx + 1),
    ].map((s, i) => ({ ...s, order: i }));
    onChangeProject({ ...project, scenes: nextScenes, sceneCount: nextScenes.length });
  };

  const moveScene = (idx: number, dir: -1 | 1) => {
    const target = idx + dir;
    if (target < 0 || target >= project.scenes.length) return;
    const arr = [...project.scenes];
    const [item] = arr.splice(idx, 1);
    arr.splice(target, 0, item);
    onChangeProject({
      ...project,
      scenes: arr.map((s, i) => ({ ...s, order: i })),
    });
    setActiveSceneIdx(target);
  };

  const deleteScene = (idx: number) => {
    if (project.scenes.length <= 1) return;
    const arr = project.scenes.filter((_, i) => i !== idx).map((s, i) => ({ ...s, order: i }));
    onChangeProject({ ...project, scenes: arr, sceneCount: arr.length });
    setActiveSceneIdx(Math.max(0, idx - 1));
  };

  const handleRenderFinal = async () => {
    if (project.scenes.length === 0) {
      setErrorMsg('Tambahkan minimal 1 adegan storyboard sebelum merender video.');
      return;
    }
    if (userProfile && userProfile.credits < costEstimate.total) {
      setErrorMsg(`Kredit tidak cukup (butuh ${costEstimate.total} kredit, tersedia ${userProfile.credits}).`);
      return;
    }

    setErrorMsg('');
    setInfoMsg('');
    setRendering(true);
    setRenderProgress(2);
    setRenderStage('Menyiapkan engine rendering...');

    try {
      const savedId = (await onSaveProject({ ...project, status: 'ready' })) || project.id || 'local_draft';
      const { blob: webmBlob, durationSec, thumbnailBlob } = await recordVideoWebM({
        scenes: project.scenes,
        preset: activePreset,
        aspectRatio: project.aspectRatio,
        resolution: project.resolution,
        musicMood: project.musicTrackId,
        subtitleConfig: project.subtitleConfig,
        projectTitle: project.title || project.topic || 'AI Motion Studio',
        onProgress: (pct, label) => {
          setRenderProgress(pct);
          setRenderStage(label);
        },
      });

      let finalBlob = webmBlob;
      let finalFormat: 'mp4' | 'webm' = 'webm';

      if (selectedExportFormat === 'mp4' && capabilities.ffmpegAvailable) {
        setRenderProgress(88);
        setRenderStage('Mengonversi ke MP4 H.264 melalui FFmpeg...');
        finalBlob = await transcodeWebmToMp4(webmBlob, project.title || project.topic || 'ai-motion-studio');
        finalFormat = 'mp4';
      }

      if (lastRenderedUrl) URL.revokeObjectURL(lastRenderedUrl);
      const url = URL.createObjectURL(finalBlob);
      setLastRenderedUrl(url);
      setLastRenderedBlob(finalBlob);
      setLastRenderedFormat(finalFormat);
      setLastThumbnailBlob(thumbnailBlob);
      setRenderProgress(100);
      setRenderStage(`Render ${finalFormat.toUpperCase()} selesai.`);

      onChangeProject({
        ...project,
        id: savedId,
        status: 'rendered',
        totalCreditsUsed: (project.totalCreditsUsed || 0) + costEstimate.total,
      });

      await onLogRender({
        projectId: savedId,
        projectTitle: project.title || project.topic || 'Proyek Video',
        aspectRatio: project.aspectRatio,
        resolution: project.resolution,
        format: finalFormat,
        duration: durationSec,
        fileSizeBytes: finalBlob.size,
        creditsCharged: costEstimate.total,
        status: 'completed',
      });

      setInfoMsg(`Video ${finalFormat.toUpperCase()} berhasil dirender (${(finalBlob.size / (1024 * 1024)).toFixed(2)} MB) dan siap diunduh.`);
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      setErrorMsg(`Render gagal: ${msg}`);
      if (project.id) {
        await onLogRender({
          projectId: project.id,
          projectTitle: project.title || project.topic || 'Proyek Video',
          aspectRatio: project.aspectRatio,
          resolution: project.resolution,
          format: selectedExportFormat,
          duration: totalSceneDuration,
          fileSizeBytes: 0,
          creditsCharged: 0,
          status: 'failed',
          errorMessage: msg.slice(0, 400),
        }).catch(() => undefined);
      }
    } finally {
      setRendering(false);
    }
  };

  const activeScene = project.scenes[activeSceneIdx] || project.scenes[0];

  return (
    <div className="space-y-6 animate-studio-fade">
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => {
          handleUploadSceneImage(e.target.files?.[0] || null);
          e.target.value = '';
        }}
      />

      {/* Top Toolbar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-4">
        <div className="min-w-0">
          <h1 className="font-display text-2xl font-semibold text-slate-900 dark:text-white truncate">
            {project.title || 'Buat Video Otomatis'}
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums">
            {project.aspectRatio} · {project.resolution} · {project.scenes.length} adegan · {formatDuration(totalSceneDuration || project.targetDuration)} · Estimasi {costEstimate.total} kredit
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <button
            type="button"
            onClick={() => onSaveProject()}
            disabled={savingProject}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-medium transition-colors whitespace-nowrap shrink-0"
          >
            {savingProject ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
            Simpan Proyek
          </button>
          <button
            type="button"
            onClick={handleOneClickGenerate}
            disabled={pipelineRunning || rendering}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 disabled:opacity-60 text-white text-xs font-medium transition-colors whitespace-nowrap shrink-0"
          >
            {pipelineRunning ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}
            Generate Video
          </button>
        </div>
      </div>

      {/* Pipeline Progress Banner */}
      {pipelineRunning && (
        <div className="bg-indigo-600/10 border border-indigo-500/30 rounded-xl p-4 space-y-2">
          <div className="flex items-center justify-between text-xs font-medium text-indigo-700 dark:text-cyan-300">
            <span>{pipelineStep}</span>
            <span className="font-mono tabular-nums">{pipelineProgress}%</span>
          </div>
          <div className="w-full h-1.5 bg-indigo-500/20 rounded-full overflow-hidden">
            <div
              className="h-full bg-indigo-600 dark:bg-cyan-400 transition-all duration-300"
              style={{ width: `${pipelineProgress}%` }}
            />
          </div>
        </div>
      )}

      {errorMsg && (
        <div className="bg-red-500/10 border border-red-500/25 rounded-xl px-4 py-3 text-xs text-red-700 dark:text-red-300 flex items-center justify-between gap-3">
          <span>{errorMsg}</span>
          <button
            type="button"
            onClick={() => setErrorMsg('')}
            className="text-xs font-medium underline whitespace-nowrap shrink-0"
          >
            Tutup
          </button>
        </div>
      )}

      {infoMsg && (
        <div className="bg-emerald-500/10 border border-emerald-500/25 rounded-xl px-4 py-3 text-xs text-emerald-700 dark:text-emerald-300 flex items-center justify-between gap-3">
          <span className="inline-flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            {infoMsg}
          </span>
          <button type="button" onClick={() => setInfoMsg('')} className="text-xs font-medium underline whitespace-nowrap shrink-0">
            Tutup
          </button>
        </div>
      )}

      {/* Main Split Layout: Large Preview Left + Workflow Panel Right */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* Left: Live Video Preview */}
        <div className="xl:col-span-5 xl:sticky xl:top-20 space-y-4">
          <VideoPreviewPlayer
            scenes={project.scenes}
            preset={activePreset}
            aspectRatio={project.aspectRatio}
            musicMood={project.musicTrackId}
            subtitleConfig={project.subtitleConfig}
            projectTitle={project.title || project.topic || 'AI Motion Studio'}
            activeSceneIndex={activeSceneIdx}
            onActiveSceneChange={setActiveSceneIdx}
          />
          <div className="text-xs text-slate-500 dark:text-slate-400 flex items-center justify-between px-1">
            <span>Preset aktif: {activePreset.name} ({activePreset.category})</span>
            <span>Musik: {MUSIC_LIBRARY.find((m) => m.id === project.musicTrackId)?.name}</span>
          </div>
        </div>

        {/* Right: Tabbed Studio Editor */}
        <div className="xl:col-span-7 space-y-5 min-w-0">
          <div className="flex items-center gap-1 p-1 bg-slate-200/70 dark:bg-slate-800/80 rounded-xl overflow-x-auto">
            {(
              [
                { id: 'idea', label: 'Ide & Pengaturan' },
                { id: 'script', label: 'Naskah AI' },
                { id: 'storyboard', label: 'Storyboard' },
                { id: 'timeline', label: 'Timeline Editor' },
                { id: 'export', label: 'Export & Render' },
              ] as const
            ).map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={`px-3.5 py-2 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  tab === item.id
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>

          {/* TAB 1: IDEA & SETTINGS */}
          {tab === 'idea' && (
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4">
              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                  Judul atau Topik Video
                </label>
                <input
                  type="text"
                  value={project.topic}
                  onChange={(e) => updateField('topic', e.target.value)}
                  placeholder="Contoh: 5 kebiasaan pagi produktif untuk kreator konten Indonesia"
                  className="w-full px-3.5 py-2.5 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/40"
                />
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                  Deskripsi Ide / Materi Tambahan (Opsional)
                </label>
                <textarea
                  rows={3}
                  value={project.ideaDescription}
                  onChange={(e) => updateField('ideaDescription', e.target.value)}
                  placeholder="Tempel ringkasan artikel, poin utama, atau pesan khusus yang wajib muncul dalam video..."
                  className="w-full px-3.5 py-2.5 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/40 resize-y"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">Jenis Konten</label>
                  <select
                    value={project.contentType}
                    onChange={(e) => updateField('contentType', e.target.value)}
                    className="w-full px-3 py-2.5 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-sm"
                  >
                    {CONTENT_TYPES.map((c) => (
                      <option key={c} value={c}>{c}</option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1.5">
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">Platform Tujuan</label>
                  <select
                    value={project.platform}
                    onChange={(e) => updateField('platform', e.target.value)}
                    className="w-full px-3 py-2.5 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-sm"
                  >
                    {PLATFORMS.map((p) => (
                      <option key={p} value={p}>{p}</option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1.5">
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">Durasi Target</label>
                  <select
                    value={project.targetDuration}
                    onChange={(e) => updateField('targetDuration', Number(e.target.value))}
                    className="w-full px-3 py-2.5 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-sm tabular-nums"
                  >
                    {DURATION_OPTIONS.map((d) => (
                      <option key={d} value={d}>{d < 60 ? `${d} detik` : `${d / 60} menit`}</option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1.5">
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">Gaya Bahasa Naskah</label>
                  <select
                    value={tone}
                    onChange={(e) => setTone(e.target.value)}
                    className="w-full px-3 py-2.5 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-sm"
                  >
                    {SCRIPT_TONES.map((t) => (
                      <option key={t} value={t}>{t}</option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1.5">
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">Bahasa Narasi</label>
                  <select
                    value={project.language}
                    onChange={(e) => updateField('language', e.target.value as LanguageCode)}
                    className="w-full px-3 py-2.5 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-sm"
                  >
                    <option value="id">Bahasa Indonesia</option>
                    <option value="ms">Bahasa Melayu</option>
                    <option value="en">English</option>
                  </select>
                </div>

                <div className="space-y-1.5">
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">Suara Narator AI</label>
                  <select
                    value={project.voiceName}
                    onChange={(e) => updateField('voiceName', e.target.value as VideoProject['voiceName'])}
                    className="w-full px-3 py-2.5 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-sm"
                  >
                    {VOICE_OPTIONS.map((v) => (
                      <option key={v.id} value={v.id}>{v.label}</option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1.5">
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">Gaya Visual (Preset)</label>
                  <select
                    value={project.presetId}
                    onChange={(e) => updateField('presetId', e.target.value)}
                    className="w-full px-3 py-2.5 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-sm"
                  >
                    {MOTION_PRESETS.slice(0, 60).map((p) => (
                      <option key={p.id} value={p.id}>{p.category} — {p.name}</option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1.5">
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">Musik Latar</label>
                  <select
                    value={project.musicTrackId}
                    onChange={(e) => updateField('musicTrackId', e.target.value as MusicMood)}
                    className="w-full px-3 py-2.5 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-sm"
                  >
                    {MUSIC_LIBRARY.map((m) => (
                      <option key={m.id} value={m.id}>{m.name}</option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Format & Resolution */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
                <div className="space-y-1.5">
                  <span className="block text-xs font-medium text-slate-700 dark:text-slate-300">Format Rasio</span>
                  <div className="grid grid-cols-3 gap-2">
                    {(['9:16', '16:9', '1:1'] as AspectRatio[]).map((r) => (
                      <button
                        key={r}
                        type="button"
                        onClick={() => updateField('aspectRatio', r)}
                        className={`py-2 rounded-lg border text-xs font-medium transition-colors tabular-nums ${
                          project.aspectRatio === r
                            ? 'border-indigo-500 bg-indigo-600 text-white'
                            : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
                        }`}
                      >
                        {r}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="space-y-1.5">
                  <span className="block text-xs font-medium text-slate-700 dark:text-slate-300">Resolusi Render</span>
                  <div className="grid grid-cols-3 gap-2">
                    {(['720p', '1080p', '4k'] as VideoResolution[]).map((res) => (
                      <button
                        key={res}
                        type="button"
                        onClick={() => updateField('resolution', res)}
                        className={`py-2 rounded-lg border text-xs font-medium transition-colors ${
                          project.resolution === res
                            ? 'border-indigo-500 bg-indigo-600 text-white'
                            : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
                        }`}
                      >
                        {res.toUpperCase()}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div className="pt-3 flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 dark:border-slate-800">
                <span className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                  Estimasi biaya: {costEstimate.total} kredit ({costEstimate.renderCredits} render + {costEstimate.voiceCredits} suara)
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleGenerateScriptOnly}
                    disabled={pipelineRunning}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                  >
                    <Wand2 className="w-3.5 h-3.5" />
                    Buat Naskah Saja
                  </button>
                  <button
                    type="button"
                    onClick={handleOneClickGenerate}
                    disabled={pipelineRunning}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-medium transition-colors"
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    Generate Video Otomatis
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* TAB 2: SCRIPT WRITER */}
          {tab === 'script' && (
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">Judul Video</label>
                  <input
                    type="text"
                    value={project.title}
                    onChange={(e) => updateField('title', e.target.value)}
                    className="w-full px-3 py-2 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-sm"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">Hook 3 Detik Pertama</label>
                  <input
                    type="text"
                    value={project.hook}
                    onChange={(e) => updateField('hook', e.target.value)}
                    className="w-full px-3 py-2 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-sm"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-medium text-slate-700 dark:text-slate-300">Naskah Narasi Lengkap</label>
                  <span className="text-xs text-slate-500 tabular-nums">
                    {project.script.trim() ? project.script.trim().split(/\s+/).length : 0} kata
                  </span>
                </div>
                <textarea
                  rows={10}
                  value={project.script}
                  onChange={(e) => updateField('script', e.target.value)}
                  placeholder="Klik Buat Naskah AI atau ketik naskah Anda di sini..."
                  className="w-full px-3.5 py-3 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-sm leading-relaxed focus:outline-none focus:ring-2 focus:ring-indigo-500/40"
                />
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">Call to Action (Closing)</label>
                <input
                  type="text"
                  value={project.cta}
                  onChange={(e) => updateField('cta', e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-sm"
                />
              </div>

              <div className="flex flex-wrap justify-between gap-2 pt-3 border-t border-slate-200 dark:border-slate-800">
                <button
                  type="button"
                  onClick={handleGenerateScriptOnly}
                  disabled={pipelineRunning}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  Tulis Ulang Naskah AI
                </button>
                <button
                  type="button"
                  onClick={handleGenerateStoryboardOnly}
                  disabled={pipelineRunning || !project.script.trim()}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 disabled:opacity-60 text-white text-xs font-medium"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  Pecah ke Storyboard Otomatis
                </button>
              </div>
            </div>
          )}

          {/* TAB 3: STORYBOARD */}
          {tab === 'storyboard' && (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                  {project.scenes.length} adegan · Total {formatDuration(totalSceneDuration)}
                </span>
                <button
                  type="button"
                  onClick={addScene}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-medium"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Tambah Adegan
                </button>
              </div>

              {project.scenes.length === 0 ? (
                <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-10 text-center space-y-3">
                  <p className="text-sm font-medium text-slate-700 dark:text-slate-300">Belum ada adegan storyboard</p>
                  <p className="text-xs text-slate-500">Gunakan tombol Generate Video Otomatis atau tambah adegan manual.</p>
                </div>
              ) : (
                project.scenes.map((scene, idx) => {
                  const isActive = idx === activeSceneIdx;
                  return (
                    <div
                      key={scene.id}
                      onClick={() => setActiveSceneIdx(idx)}
                      className={`bg-white dark:bg-slate-900 border rounded-xl p-4 space-y-3 transition-colors ${
                        isActive
                          ? 'border-indigo-500/70'
                          : 'border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 flex-wrap">
                        <div className="flex items-center gap-2 text-xs">
                          <span className="font-mono font-semibold text-indigo-600 dark:text-cyan-400 tabular-nums">
                            Scene {String(idx + 1).padStart(2, '0')}
                          </span>
                          <span aria-hidden="true" className="text-slate-400">·</span>
                          <span className="text-slate-500 tabular-nums">{scene.duration} dtk</span>
                          <span aria-hidden="true" className="text-slate-400">·</span>
                          <span className="text-slate-500">{scene.visualSource.replace('_', ' ')}</span>
                          {scene.audioDataUrl && (
                            <>
                              <span aria-hidden="true" className="text-slate-400">·</span>
                              <span className="text-emerald-600 dark:text-emerald-400 font-medium">Audio siap</span>
                            </>
                          )}
                        </div>
                        <div className="flex items-center gap-1">
                          <button type="button" onClick={(e) => { e.stopPropagation(); moveScene(idx, -1); }} disabled={idx === 0} className="p-1.5 rounded hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-30" title="Naikkan"><ArrowUp className="w-3.5 h-3.5" /></button>
                          <button type="button" onClick={(e) => { e.stopPropagation(); moveScene(idx, 1); }} disabled={idx === project.scenes.length - 1} className="p-1.5 rounded hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-30" title="Turunkan"><ArrowDown className="w-3.5 h-3.5" /></button>
                          <button type="button" onClick={(e) => { e.stopPropagation(); duplicateScene(idx); }} className="p-1.5 rounded hover:bg-slate-100 dark:hover:bg-slate-800" title="Duplikat"><Copy className="w-3.5 h-3.5" /></button>
                          <button type="button" onClick={(e) => { e.stopPropagation(); deleteScene(idx); }} disabled={project.scenes.length <= 1} className="p-1.5 rounded hover:bg-red-500/10 text-red-500 disabled:opacity-30" title="Hapus"><Trash2 className="w-3.5 h-3.5" /></button>
                        </div>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
                        <div className="sm:col-span-8 space-y-2">
                          <textarea
                            rows={2}
                            value={scene.narration}
                            onChange={(e) => updateScene(idx, { narration: e.target.value })}
                            placeholder="Narasi adegan..."
                            className="w-full px-3 py-2 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-xs leading-relaxed"
                          />
                          <input
                            type="text"
                            value={scene.visualDescription}
                            onChange={(e) => updateScene(idx, { visualDescription: e.target.value })}
                            placeholder="Deskripsi visual / judul adegan"
                            className="w-full px-3 py-1.5 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-xs"
                          />
                        </div>
                        <div className="sm:col-span-4 space-y-2">
                          {scene.imageDataUrl ? (
                            <div className="relative h-20 rounded-lg overflow-hidden border border-slate-200 dark:border-slate-800">
                              <img src={scene.imageDataUrl} alt={`Visual adegan ${idx + 1}`} referrerPolicy="no-referrer" className="w-full h-full object-cover" />
                              <button
                                type="button"
                                onClick={(e) => { e.stopPropagation(); updateScene(idx, { imageDataUrl: undefined, visualSource: 'motion_graphic' }); }}
                                className="absolute top-1 right-1 px-1.5 py-0.5 rounded bg-slate-900/80 text-[10px] text-white"
                              >
                                Hapus
                              </button>
                            </div>
                          ) : (
                            <div className="h-20 rounded-lg border border-dashed border-slate-300 dark:border-slate-700 flex items-center justify-center text-[11px] text-slate-500 px-2 text-center">
                              Motion graphic otomatis
                            </div>
                          )}
                          <div className="flex items-center gap-1.5">
                            <input
                              type="number"
                              min={1}
                              max={60}
                              value={scene.duration}
                              onChange={(e) => updateScene(idx, { duration: Math.max(1, Math.min(60, Number(e.target.value) || 4)) })}
                              className="w-16 px-2 py-1 rounded bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-xs tabular-nums"
                            />
                            <span className="text-[11px] text-slate-500">detik</span>
                          </div>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-slate-100 dark:border-slate-800">
                        <button
                          type="button"
                          onClick={(e) => { e.stopPropagation(); handleSceneVoiceOver(idx); }}
                          disabled={sceneBusyId === `${scene.id}_vo`}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-[11px] font-medium hover:bg-slate-100 dark:hover:bg-slate-800"
                        >
                          {sceneBusyId === `${scene.id}_vo` ? <Loader2 className="w-3 h-3 animate-spin" /> : <Mic className="w-3 h-3" />}
                          Suara AI
                        </button>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            uploadTargetSceneId.current = scene.id;
                            fileInputRef.current?.click();
                          }}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-[11px] font-medium hover:bg-slate-100 dark:hover:bg-slate-800"
                        >
                          <Upload className="w-3 h-3" />
                          Unggah Gambar
                        </button>
                        <button
                          type="button"
                          onClick={(e) => { e.stopPropagation(); handleSceneAiImage(idx); }}
                          disabled={sceneBusyId === `${scene.id}_img`}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-[11px] font-medium hover:bg-slate-100 dark:hover:bg-slate-800"
                        >
                          {sceneBusyId === `${scene.id}_img` ? <Loader2 className="w-3 h-3 animate-spin" /> : <ImageIcon className="w-3 h-3" />}
                          Gambar AI
                        </button>
                        <button
                          type="button"
                          onClick={(e) => { e.stopPropagation(); handleSceneAiVideo(idx); }}
                          disabled={sceneBusyId === `${scene.id}_vid`}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-[11px] font-medium hover:bg-slate-100 dark:hover:bg-slate-800"
                        >
                          {sceneBusyId === `${scene.id}_vid` ? <Loader2 className="w-3 h-3 animate-spin" /> : <Video className="w-3 h-3" />}
                          Video AI
                        </button>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          )}

          {/* TAB 4: TIMELINE EDITOR */}
          {tab === 'timeline' && (
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-5">
              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs text-slate-500">
                  <span>Jalur Timeline Video</span>
                  <span className="font-mono tabular-nums">Total: {formatDuration(totalSceneDuration)}</span>
                </div>
                <div className="flex items-stretch gap-1.5 overflow-x-auto pb-2">
                  {project.scenes.map((s, idx) => (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => setActiveSceneIdx(idx)}
                      style={{ minWidth: `${Math.max(76, s.duration * 18)}px` }}
                      className={`px-3 py-3 rounded-lg text-left border transition-colors shrink-0 ${
                        idx === activeSceneIdx
                          ? 'bg-indigo-600 border-indigo-500 text-white'
                          : 'bg-slate-50 dark:bg-slate-950 border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-200 hover:border-indigo-400'
                      }`}
                    >
                      <div className="text-[11px] font-mono font-semibold tabular-nums">S{idx + 1} · {s.duration}s</div>
                      <div className="text-[11px] opacity-80 truncate max-w-[120px] mt-0.5">{s.visualDescription || s.narration}</div>
                    </button>
                  ))}
                </div>
              </div>

              {activeScene && (
                <div className="space-y-4 pt-4 border-t border-slate-200 dark:border-slate-800">
                  <div className="flex items-center justify-between flex-wrap gap-2">
                    <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                      Pengaturan Adegan {activeSceneIdx + 1}
                    </h3>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => splitScene(activeSceneIdx)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium hover:bg-slate-100 dark:hover:bg-slate-800"
                      >
                        <Scissors className="w-3.5 h-3.5" />
                        Bagi Adegan
                      </button>
                      <button
                        type="button"
                        onClick={() => duplicateScene(activeSceneIdx)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium hover:bg-slate-100 dark:hover:bg-slate-800"
                      >
                        <Copy className="w-3.5 h-3.5" />
                        Duplikat
                      </button>
                      <button
                        type="button"
                        onClick={() => deleteScene(activeSceneIdx)}
                        disabled={project.scenes.length <= 1}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-red-200 dark:border-red-900/60 text-red-600 dark:text-red-400 text-xs font-medium disabled:opacity-40"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        Hapus
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="space-y-1.5">
                      <label className="block text-xs font-medium text-slate-600 dark:text-slate-400">Durasi ({activeScene.duration} detik)</label>
                      <input
                        type="range"
                        min={1}
                        max={30}
                        value={activeScene.duration}
                        onChange={(e) => updateScene(activeSceneIdx, { duration: Number(e.target.value) })}
                        className="w-full accent-indigo-600"
                      />
                    </div>
                    <div className="space-y-1.5">
                      <label className="block text-xs font-medium text-slate-600 dark:text-slate-400">Animasi Teks / Layer</label>
                      <select
                        value={activeScene.animationType}
                        onChange={(e) => updateScene(activeSceneIdx, { animationType: e.target.value as AnimationType })}
                        className="w-full px-3 py-2 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-xs"
                      >
                        {ANIMATION_TYPES.map((a) => <option key={a} value={a}>{a.replace(/_/g, ' ')}</option>)}
                      </select>
                    </div>
                    <div className="space-y-1.5">
                      <label className="block text-xs font-medium text-slate-600 dark:text-slate-400">Transisi Masuk</label>
                      <select
                        value={activeScene.transition}
                        onChange={(e) => updateScene(activeSceneIdx, { transition: e.target.value as TransitionType })}
                        className="w-full px-3 py-2 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-xs"
                      >
                        {TRANSITIONS.map((t) => <option key={t} value={t}>{t.replace(/_/g, ' ')}</option>)}
                      </select>
                    </div>
                    <div className="space-y-1.5">
                      <label className="block text-xs font-medium text-slate-600 dark:text-slate-400">Gerakan Kamera</label>
                      <select
                        value={activeScene.cameraMove}
                        onChange={(e) => updateScene(activeSceneIdx, { cameraMove: e.target.value as CameraMove })}
                        className="w-full px-3 py-2 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-xs"
                      >
                        {CAMERA_MOVES.map((c) => <option key={c} value={c}>{c.replace(/_/g, ' ')}</option>)}
                      </select>
                    </div>
                    <div className="space-y-1.5 sm:col-span-2">
                      <label className="block text-xs font-medium text-slate-600 dark:text-slate-400">Efek Suara Adegan</label>
                      <select
                        value={activeScene.soundEffect}
                        onChange={(e) => updateScene(activeSceneIdx, { soundEffect: e.target.value as SoundEffectType })}
                        className="w-full px-3 py-2 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-xs"
                      >
                        {SFX_LIST.map((fx) => <option key={fx} value={fx}>{fx.replace(/_/g, ' ')}</option>)}
                      </select>
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* TAB 5: EXPORT & RENDER */}
          {tab === 'export' && (
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-5">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
                <div className="space-y-1">
                  <span className="text-slate-500">Format Keluaran</span>
                  <select
                    value={selectedExportFormat}
                    onChange={(e) => setSelectedExportFormat(e.target.value as 'mp4' | 'webm')}
                    className="w-full px-3 py-2 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-xs font-medium"
                  >
                    <option value="mp4" disabled={!capabilities.ffmpegAvailable}>
                      MP4 H.264 {capabilities.ffmpegAvailable ? '(FFmpeg siap)' : '(FFmpeg tidak aktif)'}
                    </option>
                    <option value="webm">WebM (Render langsung)</option>
                  </select>
                </div>
                <div className="space-y-1">
                  <span className="text-slate-500">Resolusi</span>
                  <div className="px-3 py-2 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 font-medium tabular-nums">
                    {project.resolution.toUpperCase()} · {project.aspectRatio}
                  </div>
                </div>
                <div className="space-y-1">
                  <span className="text-slate-500">Estimasi Kredit</span>
                  <div className="px-3 py-2 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 font-medium font-mono tabular-nums">
                    {costEstimate.total} kredit
                  </div>
                </div>
              </div>

              {rendering && (
                <div className="space-y-2">
                  <div className="flex justify-between text-xs font-medium text-indigo-600 dark:text-cyan-400">
                    <span>{renderStage}</span>
                    <span className="font-mono tabular-nums">{renderProgress}%</span>
                  </div>
                  <div className="w-full h-2 bg-slate-200 dark:bg-slate-800 rounded-full overflow-hidden">
                    <div className="h-full bg-indigo-600 dark:bg-cyan-400 transition-all duration-200" style={{ width: `${renderProgress}%` }} />
                  </div>
                </div>
              )}

              <button
                type="button"
                onClick={handleRenderFinal}
                disabled={rendering || project.scenes.length === 0}
                className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-60 text-white text-sm font-medium transition-colors"
              >
                {rendering ? <Loader2 className="w-4 h-4 animate-spin" /> : <Film className="w-4 h-4" />}
                {rendering ? 'Sedang Merender Video...' : `Render Video Final (${selectedExportFormat.toUpperCase()})`}
              </button>

              {lastRenderedUrl && (
                <div className="space-y-3 pt-4 border-t border-slate-200 dark:border-slate-800">
                  <video src={lastRenderedUrl} controls className="w-full max-h-[380px] rounded-xl bg-black" />
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        if (lastRenderedBlob) {
                          triggerDownload(
                            lastRenderedBlob,
                            `${(project.title || 'ai-motion-studio').toLowerCase().replace(/[^a-z0-9]+/g, '-')}.${lastRenderedFormat}`
                          );
                        }
                      }}
                      className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-slate-900 dark:bg-white text-white dark:text-slate-900 text-xs font-medium"
                    >
                      <Download className="w-3.5 h-3.5" />
                      Unduh {lastRenderedFormat.toUpperCase()}
                    </button>
                    <button
                      type="button"
                      onClick={() => triggerDownload(new Blob([exportSRT(project.scenes, project.subtitleConfig.mode)], { type: 'text/plain;charset=utf-8' }), 'subtitle.srt')}
                      className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium"
                    >
                      <Download className="w-3.5 h-3.5" />
                      SRT
                    </button>
                    <button
                      type="button"
                      onClick={() => triggerDownload(new Blob([exportVTT(project.scenes, project.subtitleConfig.mode)], { type: 'text/vtt;charset=utf-8' }), 'subtitle.vtt')}
                      className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium"
                    >
                      <Download className="w-3.5 h-3.5" />
                      VTT
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        if (lastThumbnailBlob) {
                          triggerDownload(lastThumbnailBlob, 'thumbnail.png');
                        }
                      }}
                      disabled={!lastThumbnailBlob}
                      className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium disabled:opacity-40"
                    >
                      <Download className="w-3.5 h-3.5" />
                      Thumbnail
                    </button>
                  </div>
                </div>
              )}

              <div className="pt-3 border-t border-slate-200 dark:border-slate-800 flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => {
                    const text = project.captions
                      ? `${project.captions.videoTitle}\n\n${project.captions.description}\n\nInstagram:\n${project.captions.instagram}\n\nTikTok:\n${project.captions.tiktok}\n\n${project.captions.hashtags.join(' ')}`
                      : `${project.title}\n\n${project.script}`;
                    triggerDownload(new Blob([text], { type: 'text/plain;charset=utf-8' }), 'caption-media-sosial.txt');
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium"
                >
                  <Download className="w-3.5 h-3.5" />
                  Unduh Caption (.txt)
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const firstAudio = project.scenes.find((s) => s.audioDataUrl);
                    if (firstAudio?.audioDataUrl) {
                      fetch(firstAudio.audioDataUrl)
                        .then((r) => r.blob())
                        .then((b) => triggerDownload(b, 'voiceover-scene-1.wav'));
                    } else {
                      setErrorMsg('Belum ada audio voice over yang dihasilkan pada proyek ini.');
                    }
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium"
                >
                  <Download className="w-3.5 h-3.5" />
                  Unduh Audio Narator
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
