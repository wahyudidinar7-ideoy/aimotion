import type {
  AnimationType,
  CameraMove,
  MotionPreset,
  MusicMood,
  PlanId,
  SubtitleConfig,
  TransitionType,
} from '../types';

export const STUDIO_IMAGES = {
  heroShowcase: '/src/assets/images/hero_studio_showcase_1798140853892.jpg',
  cinematicLandscape: '/src/assets/images/template_cinematic_landscape_1798140853902.jpg',
  islamicMotion: '/src/assets/images/template_islamic_motion_1798140853688.jpg',
  businessLuxury: '/src/assets/images/template_business_luxury_1798140853979.jpg',
  educationExplainer: '/src/assets/images/template_education_explainer_1798140855262.jpg',
} as const;

export const CONTENT_TYPES = [
  'Edukasi',
  'Motivasi',
  'Agama dan dakwah',
  'Cerita inspiratif',
  'Promosi produk',
  'Berita dan informasi',
  'Tutorial',
  'Sejarah',
  'Hiburan',
  'Bisnis',
  'Pertanian',
  'Pendidikan',
  'Konten kreator',
] as const;

export const PLATFORMS = [
  'TikTok',
  'Instagram Reels',
  'YouTube Shorts',
  'YouTube Landscape',
  'Facebook Reels',
  'LinkedIn Video',
] as const;

export const SCRIPT_TONES = [
  'Formal',
  'Santai',
  'Persuasif',
  'Dramatis',
  'Inspiratif',
  'Edukatif',
  'Storytelling',
  'Profesional',
] as const;

export const DURATION_OPTIONS = [15, 30, 45, 60, 90, 180, 300] as const;

export const VOICE_OPTIONS = [
  { id: 'Kore', label: 'Wanita Dewasa (Hangat)', style: 'Warm, clear, articulate female Indonesian narrator', gender: 'Wanita' },
  { id: 'Charon', label: 'Pria Dewasa (Dokumenter)', style: 'Deep, calm, authoritative documentary male narrator', gender: 'Pria' },
  { id: 'Puck', label: 'Storytelling / Anak Muda', style: 'Expressive, friendly, energetic storytelling host', gender: 'Netral' },
  { id: 'Fenrir', label: 'Motivator / Berita', style: 'Strong, confident, crisp broadcast news and motivation anchor', gender: 'Pria' },
  { id: 'Zephyr', label: 'Suara Lembut / Anak & Edukasi', style: 'Gentle, bright, approachable educational voice', gender: 'Wanita' },
] as const;

export const MUSIC_LIBRARY: Array<{
  id: MusicMood;
  name: string;
  description: string;
  bpm: number;
  license: string;
}> = [
  { id: 'none', name: 'Tanpa Musik Latar', description: 'Fokus penuh pada suara narator', bpm: 0, license: 'Bebas' },
  { id: 'cinematic', name: 'Cinematic Horizon', description: 'Pad atmosferik & string hangat', bpm: 78, license: 'Lisensi Studio (Sintesis Asli)' },
  { id: 'motivational', name: 'Rising Pulse', description: 'Ritme progresif untuk inspirasi & bisnis', bpm: 112, license: 'Lisensi Studio (Sintesis Asli)' },
  { id: 'dramatic', name: 'Deep Tension', description: 'Bass dalam untuk berita & dokumenter', bpm: 84, license: 'Lisensi Studio (Sintesis Asli)' },
  { id: 'relaxing', name: 'Calm Breeze', description: 'Harmoni lembut untuk edukasi & cerita', bpm: 68, license: 'Lisensi Studio (Sintesis Asli)' },
  { id: 'corporate', name: 'Clean Growth', description: 'Akord modern untuk presentasi & promosi', bpm: 104, license: 'Lisensi Studio (Sintesis Asli)' },
  { id: 'documentary', name: 'Field Journal', description: 'Tekstur halus untuk sejarah & fakta', bpm: 80, license: 'Lisensi Studio (Sintesis Asli)' },
  { id: 'islamic', name: 'Serene Hijaz', description: 'Skala hijaz instrumental tenang untuk dakwah', bpm: 70, license: 'Lisensi Studio (Sintesis Asli)' },
  { id: 'happy', name: 'Bright Day', description: 'Arpeggio ceria untuk hiburan & kreator', bpm: 120, license: 'Lisensi Studio (Sintesis Asli)' },
  { id: 'emotional', name: 'Quiet Reflection', description: 'Piano lembut untuk cerita inspiratif', bpm: 64, license: 'Lisensi Studio (Sintesis Asli)' },
];

export const PRESET_CATEGORIES = [
  'Cinematic',
  '3D Animation',
  'Cartoon',
  'Kinetic Typography',
  'Infographic',
  'Modern Business',
  'News Motion',
  'Islamic Motion',
  'Education Motion',
  'Luxury Promotion',
  'Minimalist',
  'Futuristic',
  'Documentary',
  'Explainer',
  'Dynamic Social Media',
] as const;

interface CategorySeed {
  category: string;
  slug: string;
  palettes: Array<[string, string, string]>;
  accent: string;
  text: string;
  animation: AnimationType;
  camera: CameraMove;
  transition: TransitionType;
  pattern: MotionPreset['backgroundPattern'];
  particles: MotionPreset['particleStyle'];
  light: MotionPreset['lightEffect'];
  shadow: MotionPreset['shadowDepth'];
  variants: string[];
}

const CATEGORY_SEEDS: CategorySeed[] = [
  {
    category: 'Cinematic',
    slug: 'cinematic',
    palettes: [['#0f172a', '#1e293b', '#334155'], ['#141824', '#1d2b44', '#0e7490'], ['#1c1917', '#292524', '#92400e'], ['#0b132b', '#1c2541', '#3a506b']],
    accent: '#38bdf8',
    text: '#f8fafc',
    animation: 'zoom_focus',
    camera: 'slow_zoom_in',
    transition: 'crossfade',
    pattern: 'horizon',
    particles: 'bokeh',
    light: 'rim_light',
    shadow: 'deep',
    variants: ['Golden Anamorphic', 'Midnight Slate', 'Noir Horizon', 'Amber Dusk', 'Velvet Cinema', 'Nordic Mist', 'Storm Contrast', 'Wide Letterbox'],
  },
  {
    category: '3D Animation',
    slug: '3d',
    palettes: [['#0f172a', '#312e81', '#4f46e5'], ['#111827', '#1e3a8a', '#06b6d4'], ['#1e1b4b', '#3b0764', '#7c3aed'], ['#091529', '#164e63', '#0ea5e9']],
    accent: '#22d3ee',
    text: '#f8fafc',
    animation: 'geometric_orbit',
    camera: 'pan_right',
    transition: 'zoom_in',
    pattern: 'radial',
    particles: 'geometric',
    light: 'soft_glow',
    shadow: 'deep',
    variants: ['Isometric Depth', 'Studio Glass', 'Orbit Prism', 'Sculpted Matte', 'Floating Planes', 'Refracted Blue', 'Voxel Shift', 'Parallax Stage'],
  },
  {
    category: 'Cartoon',
    slug: 'cartoon',
    palettes: [['#fff7ed', '#ffedd5', '#fdba74'], ['#eff6ff', '#dbeafe', '#93c5fd'], ['#f0fdf4', '#dcfce7', '#86efac'], ['#faf5ff', '#f3e8ff', '#d8b4fe']],
    accent: '#4f46e5',
    text: '#0f172a',
    animation: 'kinetic_pop',
    camera: 'handheld_soft',
    transition: 'slide_up',
    pattern: 'waves',
    particles: 'dust',
    light: 'clean',
    shadow: 'soft',
    variants: ['Sunny Pop', 'Comic Ink', 'Playful Bounce', 'Sticker Burst', 'Notebook Sketch', 'Pastel Bounce', 'Storybook Soft', 'Bright Frame'],
  },
  {
    category: 'Kinetic Typography',
    slug: 'kinetic',
    palettes: [['#09090b', '#18181b', '#27272a'], ['#0f172a', '#1e1b4b', '#4338ca'], ['#f8fafc', '#e2e8f0', '#cbd5e1'], ['#020617', '#0f172a', '#0284c7']],
    accent: '#6366f1',
    text: '#f8fafc',
    animation: 'stagger_lines',
    camera: 'static_lock',
    transition: 'wipe_right',
    pattern: 'lines',
    particles: 'none',
    light: 'gradient_sweep',
    shadow: 'flat',
    variants: ['Swiss Beat', 'Bold Pulse', 'Editorial Split', 'Monolith Type', 'Punchline Snap', 'Rapid Rhythm', 'Clean Stagger', 'Headline Drive'],
  },
  {
    category: 'Infographic',
    slug: 'infographic',
    palettes: [['#f8fafc', '#eff6ff', '#e0f2fe'], ['#0f172a', '#1e293b', '#0c4a6e'], ['#f1f5f9', '#e2e8f0', '#cbd5e1'], ['#ecfeff', '#cffafe', '#a5f3fc']],
    accent: '#0284c7',
    text: '#0f172a',
    animation: 'slide_reveal',
    camera: 'pan_left',
    transition: 'slide_left',
    pattern: 'grid',
    particles: 'grid',
    light: 'clean',
    shadow: 'soft',
    variants: ['Blueprint Grid', 'Data Story', 'Metric Flow', 'Axis Precision', 'Clean Diagram', 'Step Matrix', 'Ratio Focus', 'Chart Brief'],
  },
  {
    category: 'Modern Business',
    slug: 'business',
    palettes: [['#0f172a', '#1e293b', '#334155'], ['#f8fafc', '#f1f5f9', '#e2e8f0'], ['#172554', '#1e3a8a', '#2563eb'], ['#111827', '#1f2937', '#374151']],
    accent: '#3b82f6',
    text: '#f8fafc',
    animation: 'slide_reveal',
    camera: 'slow_zoom_out',
    transition: 'crossfade',
    pattern: 'lines',
    particles: 'dust',
    light: 'soft_glow',
    shadow: 'soft',
    variants: ['Executive Slate', 'Boardroom Clean', 'Venture Brief', 'Growth Deck', 'Corporate Line', 'Capital Navy', 'Quarterly Pulse', 'Summit Keynote'],
  },
  {
    category: 'News Motion',
    slug: 'news',
    palettes: [['#0c1222', '#172554', '#b91c1c'], ['#0f172a', '#1e293b', '#dc2626'], ['#111827', '#1d4ed8', '#0284c7'], ['#18181b', '#27272a', '#2563eb']],
    accent: '#38bdf8',
    text: '#f8fafc',
    animation: 'split_wipe',
    camera: 'pan_right',
    transition: 'wipe_right',
    pattern: 'grid',
    particles: 'none',
    light: 'rim_light',
    shadow: 'deep',
    variants: ['Prime Bulletin', 'Headline Bar', 'World Wire', 'Briefing Room', 'Live Update', 'Anchor Desk', 'Data Report', 'Flash Digest'],
  },
  {
    category: 'Islamic Motion',
    slug: 'islamic',
    palettes: [['#0f2a2e', '#134e4a', '#b45309'], ['#f8f5ef', '#ede7d9', '#d6c7ad'], ['#0b1f24', '#115e59', '#0d9488'], ['#1c2826', '#264653', '#d97706']],
    accent: '#d97706',
    text: '#f8fafc',
    animation: 'parallax_drift',
    camera: 'slow_zoom_in',
    transition: 'crossfade',
    pattern: 'arch',
    particles: 'stars',
    light: 'soft_glow',
    shadow: 'soft',
    variants: ['Dawn Archway', 'Warm Travertine', 'Emerald Geometric', 'Ramadan Calm', 'Golden Mihrab', 'Quiet Tasbih', 'Starlight Dome', 'Minaret Mist'],
  },
  {
    category: 'Education Motion',
    slug: 'education',
    palettes: [['#f8fafc', '#eef2ff', '#e0e7ff'], ['#0f172a', '#1e3a5f', '#0d9488'], ['#fffbeb', '#fef3c7', '#fde68a'], ['#f0f9ff', '#e0f2fe', '#bae6fd']],
    accent: '#4f46e5',
    text: '#0f172a',
    animation: 'stagger_lines',
    camera: 'slow_zoom_in',
    transition: 'slide_up',
    pattern: 'grid',
    particles: 'geometric',
    light: 'clean',
    shadow: 'soft',
    variants: ['Study Prism', 'Chalk Slate', 'Concept Board', 'Academy Clean', 'Lesson Cards', 'Science Glass', 'Recall Focus', 'Clear Syllabus'],
  },
  {
    category: 'Luxury Promotion',
    slug: 'luxury',
    palettes: [['#0a0a0c', '#18181b', '#78350f'], ['#111113', '#27272a', '#a16207'], ['#1c1917', '#292524', '#b45309'], ['#0f172a', '#1e1b4b', '#a855f7']],
    accent: '#eab308',
    text: '#fafaf9',
    animation: 'zoom_focus',
    camera: 'slow_zoom_in',
    transition: 'crossfade',
    pattern: 'radial',
    particles: 'bokeh',
    light: 'rim_light',
    shadow: 'deep',
    variants: ['Obsidian Gold', 'Atelier Velvet', 'Marble Noir', 'Champagne Edge', 'Quiet Maison', 'Signature Edit', 'Bronze Light', 'Collector Cut'],
  },
  {
    category: 'Minimalist',
    slug: 'minimal',
    palettes: [['#ffffff', '#f8fafc', '#e2e8f0'], ['#0f172a', '#111827', '#1e293b'], ['#f5f5f4', '#e7e5e4', '#d6d3d1'], ['#f1f5f9', '#e2e8f0', '#cbd5e1']],
    accent: '#4f46e5',
    text: '#0f172a',
    animation: 'type_pulse',
    camera: 'static_lock',
    transition: 'crossfade',
    pattern: 'gradient',
    particles: 'none',
    light: 'clean',
    shadow: 'flat',
    variants: ['Pure Sheet', 'Hairline Frame', 'Mono Quiet', 'Airy Margin', 'Soft Paper', 'Slate Whisper', 'Gallery White', 'Grid Silence'],
  },
  {
    category: 'Futuristic',
    slug: 'futuristic',
    palettes: [['#030712', '#0f172a', '#06b6d4'], ['#090d1f', '#1e1b4b', '#6366f1'], ['#020617', '#164e63', '#0ea5e9'], ['#0c0a20', '#2e1065', '#4f46e5']],
    accent: '#22d3ee',
    text: '#f8fafc',
    animation: 'geometric_orbit',
    camera: 'tilt_up',
    transition: 'flash_soft',
    pattern: 'grid',
    particles: 'stars',
    light: 'gradient_sweep',
    shadow: 'deep',
    variants: ['Signal Horizon', 'Quantum Grid', 'Optical Pulse', 'Cyber Navy', 'Vector Vector', 'Orbital Frame', 'Core Telemetry', 'Prism Arc'],
  },
  {
    category: 'Documentary',
    slug: 'documentary',
    palettes: [['#1c1917', '#292524', '#57534e'], ['#0f172a', '#1e293b', '#475569'], ['#1f2937', '#374151', '#6b7280'], ['#14211f', '#263834', '#4b635e']],
    accent: '#f59e0b',
    text: '#f8fafc',
    animation: 'parallax_drift',
    camera: 'slow_zoom_out',
    transition: 'crossfade',
    pattern: 'horizon',
    particles: 'dust',
    light: 'vignette',
    shadow: 'soft',
    variants: ['Archive Grain', 'Field Notes', 'Chronicle Sepia', 'Atlas Slate', 'History Frame', 'Journal Quiet', 'Oral Story', 'Still Essay'],
  },
  {
    category: 'Explainer',
    slug: 'explainer',
    palettes: [['#eff6ff', '#e0e7ff', '#c7d2fe'], ['#0f172a', '#1d4ed8', '#0284c7'], ['#f8fafc', '#f0fdfa', '#ccfbf1'], ['#faf5ff', '#ede9fe', '#ddd6fe']],
    accent: '#4f46e5',
    text: '#0f172a',
    animation: 'kinetic_pop',
    camera: 'pan_left',
    transition: 'slide_left',
    pattern: 'waves',
    particles: 'geometric',
    light: 'soft_glow',
    shadow: 'soft',
    variants: ['Step Flow', 'Visual Guide', 'Quick Breakdown', 'Smart Canvas', 'Clarity Deck', 'Module Strip', 'Diagram Pop', 'Key Takeaway'],
  },
  {
    category: 'Dynamic Social Media',
    slug: 'social',
    palettes: [['#1e1b4b', '#4f46e5', '#06b6d4'], ['#0f172a', '#2563eb', '#0ea5e9'], ['#312e81', '#6d28d9', '#ec4899'], ['#09090b', '#4338ca', '#22d3ee']],
    accent: '#22d3ee',
    text: '#f8fafc',
    animation: 'kinetic_pop',
    camera: 'handheld_soft',
    transition: 'zoom_in',
    pattern: 'radial',
    particles: 'bokeh',
    light: 'gradient_sweep',
    shadow: 'deep',
    variants: ['Hook Rush', 'Scroll Stopper', 'Reels Pulse', 'Shorts Snap', 'Creator Flash', 'Viral Cadence', 'Bold Vertical', 'Beat Drop'],
  },
];

function isLightHex(hex: string): boolean {
  const clean = hex.replace('#', '');
  const r = parseInt(clean.substring(0, 2), 16);
  const g = parseInt(clean.substring(2, 4), 16);
  const b = parseInt(clean.substring(4, 6), 16);
  return (r * 299 + g * 587 + b * 114) / 1000 > 155;
}

export const MOTION_PRESETS: MotionPreset[] = CATEGORY_SEEDS.flatMap((seed) =>
  seed.variants.map((variant, idx) => {
    const palette = seed.palettes[idx % seed.palettes.length];
    const lightBg = isLightHex(palette[0]);
    return {
      id: `${seed.slug}_${idx + 1}`,
      name: variant,
      category: seed.category,
      palette,
      accentColor: seed.accent,
      textColor: lightBg ? '#0f172a' : '#f8fafc',
      animationType: seed.animation,
      cameraMove: seed.camera,
      transition: seed.transition,
      particleStyle: seed.particles,
      lightEffect: seed.light,
      shadowDepth: seed.shadow,
      backgroundPattern: seed.pattern,
      previewTag: `${seed.category} · ${seed.animation.replace('_', ' ')}`,
    };
  })
);

export const DEFAULT_SUBTITLE_CONFIG: SubtitleConfig = {
  enabled: true,
  mode: 'word',
  fontFamily: 'Outfit',
  fontSize: 42,
  textColor: '#ffffff',
  highlightColor: '#22d3ee',
  strokeColor: '#0f172a',
  backgroundBox: true,
  position: 'bottom',
  animation: 'karaoke',
};

export const PLAN_CATALOG: Array<{
  id: PlanId;
  name: string;
  audience: string;
  priceMonthly: string;
  credits: number;
  maxResolution: '720p' | '1080p' | '4k';
  storageLimit: string;
  note: string;
}> = [
  { id: 'free_trial', name: 'Free Trial', audience: 'Uji coba alur ide ke video', priceMonthly: 'Rp0', credits: 100, maxResolution: '720p', storageLimit: '500 MB', note: 'Sudah termasuk akses naskah, storyboard, voice over & render' },
  { id: 'starter', name: 'Starter', audience: 'Kreator pemula & UMKM', priceMonthly: 'Rp99.000/bln', credits: 600, maxResolution: '1080p', storageLimit: '5 GB', note: 'Hingga ~40 video 30 detik Full HD' },
  { id: 'creator', name: 'Creator', audience: 'Kreator rutin harian', priceMonthly: 'Rp249.000/bln', credits: 2000, maxResolution: '1080p', storageLimit: '25 GB', note: 'Hingga ~130 video 30 detik Full HD' },
  { id: 'professional', name: 'Professional', audience: 'Studio & agensi konten', priceMonthly: 'Rp599.000/bln', credits: 6000, maxResolution: '4k', storageLimit: '100 GB', note: 'Prioritas antrean render & dukungan 4K' },
  { id: 'business', name: 'Business', audience: 'Tim produksi skala besar', priceMonthly: 'Rp1.499.000/bln', credits: 18000, maxResolution: '4k', storageLimit: '500 GB', note: 'Kuota tim, konfigurasi kredit & peran admin' },
];

export const FEATURED_TEMPLATES = [
  {
    id: 'tpl_jakarta_cinematic',
    title: 'Narasi Kota & Bisnis Cinematic',
    category: 'Cinematic',
    presetId: 'cinematic_1',
    aspectRatio: '16:9' as const,
    imageUrl: STUDIO_IMAGES.cinematicLandscape,
    topic: 'Masa depan ekonomi kreatif digital di kota besar Indonesia',
    contentType: 'Bisnis',
    duration: 45,
  },
  {
    id: 'tpl_islamic_dawn',
    title: 'Renungan & Dakwah Pagi',
    category: 'Islamic Motion',
    presetId: 'islamic_1',
    aspectRatio: '9:16' as const,
    imageUrl: STUDIO_IMAGES.islamicMotion,
    topic: 'Tiga kebiasaan sederhana di waktu subuh yang menenangkan hati',
    contentType: 'Agama dan dakwah',
    duration: 45,
  },
  {
    id: 'tpl_luxury_brand',
    title: 'Presentasi Produk & Eksekutif',
    category: 'Luxury Promotion',
    presetId: 'luxury_1',
    aspectRatio: '16:9' as const,
    imageUrl: STUDIO_IMAGES.businessLuxury,
    topic: 'Membangun kepercayaan brand lokal agar tampil berkelas global',
    contentType: 'Promosi produk',
    duration: 30,
  },
  {
    id: 'tpl_edu_prism',
    title: 'Explainer Edukasi Visual',
    category: 'Education Motion',
    presetId: 'education_1',
    aspectRatio: '1:1' as const,
    imageUrl: STUDIO_IMAGES.educationExplainer,
    topic: 'Cara kerja otak saat belajar fokus menggunakan teknik Pomodoro',
    contentType: 'Edukasi',
    duration: 30,
  },
];

export function getPresetById(id: string): MotionPreset {
  return MOTION_PRESETS.find((p) => p.id === id) || MOTION_PRESETS[0];
}
