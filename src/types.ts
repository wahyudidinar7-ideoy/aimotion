export type AppRoute =
  | 'dashboard'
  | 'generator'
  | 'motion_studio'
  | 'templates'
  | 'assets'
  | 'voiceover'
  | 'subtitles'
  | 'captions'
  | 'ideas'
  | 'projects'
  | 'history'
  | 'settings';

export type AspectRatio = '9:16' | '16:9' | '1:1';
export type VideoResolution = '720p' | '1080p' | '4k';
export type LanguageCode = 'id' | 'ms' | 'en';
export type UserRole = 'user' | 'admin' | 'super_admin';
export type PlanId = 'free_trial' | 'starter' | 'creator' | 'professional' | 'business';

export type VisualSource = 'motion_graphic' | 'studio_asset' | 'ai_image' | 'ai_video' | 'uploaded';

export type AnimationType =
  | 'kinetic_pop'
  | 'slide_reveal'
  | 'zoom_focus'
  | 'stagger_lines'
  | 'type_pulse'
  | 'parallax_drift'
  | 'split_wipe'
  | 'geometric_orbit';

export type TransitionType =
  | 'crossfade'
  | 'slide_left'
  | 'slide_up'
  | 'zoom_in'
  | 'wipe_right'
  | 'flash_soft';

export type CameraMove =
  | 'slow_zoom_in'
  | 'slow_zoom_out'
  | 'pan_left'
  | 'pan_right'
  | 'tilt_up'
  | 'handheld_soft'
  | 'static_lock';

export type SoundEffectType =
  | 'none'
  | 'whoosh_soft'
  | 'pop_clean'
  | 'chime_warm'
  | 'riser_cinematic'
  | 'hit_subtle';

export type MusicMood =
  | 'none'
  | 'cinematic'
  | 'motivational'
  | 'dramatic'
  | 'relaxing'
  | 'corporate'
  | 'documentary'
  | 'islamic'
  | 'happy'
  | 'emotional';

export interface SubtitleConfig {
  enabled: boolean;
  mode: 'word' | 'sentence';
  fontFamily: string;
  fontSize: number;
  textColor: string;
  highlightColor: string;
  strokeColor: string;
  backgroundBox: boolean;
  position: 'bottom' | 'middle' | 'top';
  animation: 'pop' | 'fade' | 'karaoke' | 'none';
}

export interface SocialCaptions {
  videoTitle: string;
  description: string;
  instagram: string;
  tiktok: string;
  youtube: string;
  facebook: string;
  cta: string;
  hashtags: string[];
}

export interface MotionPreset {
  id: string;
  name: string;
  category: string;
  palette: [string, string, string];
  accentColor: string;
  textColor: string;
  animationType: AnimationType;
  cameraMove: CameraMove;
  transition: TransitionType;
  particleStyle: 'none' | 'dust' | 'bokeh' | 'grid' | 'stars' | 'geometric';
  lightEffect: 'soft_glow' | 'rim_light' | 'vignette' | 'gradient_sweep' | 'clean';
  shadowDepth: 'flat' | 'soft' | 'deep';
  backgroundPattern: 'gradient' | 'grid' | 'radial' | 'arch' | 'waves' | 'horizon' | 'lines';
  previewTag: string;
}

export interface StudioAsset {
  id: string;
  name: string;
  category: 'object' | 'icon' | 'illustration' | 'character' | 'background' | 'decorative';
  tags: string[];
  color: string;
  secondaryColor: string;
  shapeKind: string;
  imageUrl?: string;
}

export interface SceneItem {
  id: string;
  order: number;
  duration: number;
  narration: string;
  visualDescription: string;
  visualPrompt: string;
  visualSource: VisualSource;
  assetId?: string;
  imageDataUrl?: string;
  audioDataUrl?: string;
  audioDuration?: number;
  animationType: AnimationType;
  transition: TransitionType;
  cameraMove: CameraMove;
  soundEffect: SoundEffectType;
  hasVoiceOver: boolean;
}

export interface VideoProject {
  id: string;
  ownerId: string;
  title: string;
  topic: string;
  ideaDescription: string;
  contentType: string;
  platform: string;
  targetDuration: number;
  language: LanguageCode;
  voiceStyle: string;
  voiceName: 'Puck' | 'Charon' | 'Kore' | 'Fenrir' | 'Zephyr';
  visualStyle: string;
  musicTrackId: MusicMood;
  aspectRatio: AspectRatio;
  resolution: VideoResolution;
  status: 'draft' | 'scripted' | 'storyboarded' | 'ready' | 'rendered';
  script: string;
  hook: string;
  cta: string;
  presetId: string;
  subtitleConfig: SubtitleConfig;
  captions?: SocialCaptions;
  totalCreditsUsed: number;
  sceneCount: number;
  scenes: SceneItem[];
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface RenderRecord {
  id: string;
  ownerId: string;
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
  createdAt?: unknown;
}

export interface DailyIdea {
  id: string;
  category: string;
  title: string;
  theme: string;
  hook: string;
  summary: string;
  targetAudience: string;
  suggestedFormat: AspectRatio;
}

export interface UserProfile {
  uid: string;
  email: string;
  displayName: string;
  photoURL?: string;
  role: UserRole;
  plan: PlanId;
  credits: number;
  storageUsedMB: number;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface SystemCapabilities {
  ffmpegAvailable: boolean;
  geminiConfigured: boolean;
  supportedFormats: ('mp4' | 'webm')[];
  maxRenderDurationSec: number;
}
