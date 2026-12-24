import { useMemo, useRef, useState } from 'react';
import {
  ArrowUpRight,
  Bookmark,
  Check,
  Copy,
  Download,
  Loader2,
  Mic,
  Moon,
  Plus,
  Search,
  Sparkles,
  Sun,
  Trash2,
  Upload,
} from 'lucide-react';
import type {
  AppRoute,
  AspectRatio,
  DailyIdea,
  LanguageCode,
  RenderRecord,
  SocialCaptions,
  SystemCapabilities,
  UserProfile,
  VideoProject,
} from '../types';
import {
  CONTENT_TYPES,
  FEATURED_TEMPLATES,
  MOTION_PRESETS,
  PLAN_CATALOG,
  PRESET_CATEGORIES,
  VOICE_OPTIONS,
} from '../data/presets';
import { ASSET_CATEGORY_LABELS, STUDIO_ASSETS, TOTAL_ASSET_COUNT } from '../data/assets';
import {
  generateCaptionsApi,
  generateIdeasApi,
  generateVoiceOverApi,
  transcribeAudioApi,
} from '../lib/apiClient';
import { base64ToBlob } from '../lib/audioEngine';
import { exportSRT, exportVTT, formatDuration, triggerDownload } from '../lib/subtitleUtils';
import { AssetSvgGraphic } from './AssetSvgGraphic';

/* ---------------- 1. DASHBOARD ---------------- */
export function DashboardView({
  projects,
  renders,
  userProfile,
  onNavigate,
  onUseTemplate,
  onOpenProject,
}: {
  projects: VideoProject[];
  renders: RenderRecord[];
  userProfile: UserProfile | null;
  onNavigate: (r: AppRoute) => void;
  onUseTemplate: (tpl: (typeof FEATURED_TEMPLATES)[number]) => void;
  onOpenProject: (p: VideoProject) => void;
}) {
  const completedRenders = renders.filter((r) => r.status === 'completed');
  const totalProducedSec = completedRenders.reduce((acc, r) => acc + (r.duration || 0), 0);

  return (
    <div className="space-y-8 animate-studio-fade">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="space-y-1">
          <h1 className="font-display text-2xl sm:text-3xl font-semibold text-slate-900 dark:text-white text-balance">
            Selamat datang, {userProfile?.displayName || 'Kreator'}
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            Ubah satu ide menjadi naskah, storyboard, visual motion graphic, voice over, dan video MP4 siap unggah.
          </p>
        </div>
        <button
          type="button"
          onClick={() => onNavigate('generator')}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-sm font-medium transition-colors whitespace-nowrap shrink-0"
        >
          <Plus className="w-4 h-4" />
          Buat Video Baru
        </button>
      </div>

      {/* KPI Strip — Flat Hairline Grid */}
      <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-5 border border-slate-200 dark:border-slate-800 rounded-xl bg-white dark:bg-slate-900 divide-y md:divide-y-0 md:divide-x divide-slate-200 dark:divide-slate-800 overflow-hidden">
        {[
          { label: 'Total Video Dibuat', value: String(renders.length) },
          { label: 'Berhasil Dirender', value: String(completedRenders.length) },
          { label: 'Jumlah Proyek', value: String(projects.length) },
          { label: 'Durasi Diproduksi', value: formatDuration(totalProducedSec) },
          { label: 'Penyimpanan Aset', value: `${(userProfile?.storageUsedMB || 0).toFixed(1)} MB` },
        ].map((stat) => (
          <div key={stat.label} className="p-4 sm:p-5 space-y-1">
            <div className="text-xs text-slate-500 dark:text-slate-400">{stat.label}</div>
            <div className="font-display text-2xl font-semibold text-slate-900 dark:text-white tabular-nums">
              {stat.value}
            </div>
          </div>
        ))}
      </div>

      {/* Featured Templates */}
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-white">
            Template Unggulan
          </h2>
          <button
            type="button"
            onClick={() => onNavigate('templates')}
            className="text-xs font-medium text-indigo-600 dark:text-cyan-400 hover:underline inline-flex items-center gap-1"
          >
            Lihat semua template <ArrowUpRight className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {FEATURED_TEMPLATES.map((tpl) => (
            <button
              key={tpl.id}
              type="button"
              onClick={() => onUseTemplate(tpl)}
              className="group text-left bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden hover:border-indigo-500/60 transition-colors flex flex-col"
            >
              <div className="aspect-[4/3] w-full bg-slate-900 overflow-hidden">
                <img
                  src={tpl.imageUrl}
                  alt={tpl.title}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                />
              </div>
              <div className="p-4 space-y-1">
                <div className="text-xs text-slate-500 dark:text-slate-400">
                  {tpl.category} · {tpl.aspectRatio} · {tpl.duration} dtk
                </div>
                <div className="font-medium text-sm text-slate-900 dark:text-white">{tpl.title}</div>
              </div>
            </button>
          ))}
        </div>
      </section>

      {/* Recent Projects Table */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-white">
            Proyek Terbaru
          </h2>
          <button
            type="button"
            onClick={() => onNavigate('projects')}
            className="text-xs font-medium text-indigo-600 dark:text-cyan-400 hover:underline"
          >
            Kelola proyek
          </button>
        </div>

        {projects.length === 0 ? (
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-8 text-center space-y-2">
            <p className="text-sm font-medium text-slate-700 dark:text-slate-300">Belum ada proyek tersimpan</p>
            <p className="text-xs text-slate-500">Mulai dari satu ide konten atau pilih template unggulan di atas.</p>
          </div>
        ) : (
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-xs text-slate-500">
                  <th className="px-4 py-3 font-medium">Judul Proyek</th>
                  <th className="px-4 py-3 font-medium">Kategori</th>
                  <th className="px-4 py-3 font-medium">Format</th>
                  <th className="px-4 py-3 font-medium text-right">Adegan</th>
                  <th className="px-4 py-3 font-medium">Status</th>
                  <th className="px-4 py-3 font-medium text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {projects.slice(0, 6).map((p) => (
                  <tr key={p.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/50">
                    <td className="px-4 py-3 font-medium text-slate-900 dark:text-white">{p.title}</td>
                    <td className="px-4 py-3 text-slate-500">{p.contentType}</td>
                    <td className="px-4 py-3 text-slate-500 font-mono text-xs tabular-nums">{p.aspectRatio} · {p.resolution}</td>
                    <td className="px-4 py-3 text-right font-mono tabular-nums text-slate-600 dark:text-slate-300">{p.sceneCount}</td>
                    <td className="px-4 py-3 text-xs text-slate-600 dark:text-slate-300 capitalize">{p.status}</td>
                    <td className="px-4 py-3 text-right">
                      <button
                        type="button"
                        onClick={() => onOpenProject(p)}
                        className="text-xs font-medium text-indigo-600 dark:text-cyan-400 hover:underline"
                      >
                        Buka Editor
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}

/* ---------------- 2. MOTION GRAPHIC STUDIO (120 PRESETS) ---------------- */
export function MotionPresetsView({
  activePresetId,
  onSelectPreset,
}: {
  activePresetId: string;
  onSelectPreset: (id: string) => void;
}) {
  const [cat, setCat] = useState<string>('Semua');
  const [search, setSearch] = useState('');

  const filtered = useMemo(
    () =>
      MOTION_PRESETS.filter((p) => {
        if (cat !== 'Semua' && p.category !== cat) return false;
        if (search.trim()) {
          const q = search.toLowerCase();
          return p.name.toLowerCase().includes(q) || p.category.toLowerCase().includes(q);
        }
        return true;
      }),
    [cat, search]
  );

  return (
    <div className="space-y-6 animate-studio-fade">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-semibold text-slate-900 dark:text-white">
            Studio Motion Graphic
          </h1>
          <p className="text-xs text-slate-500 mt-0.5 tabular-nums">
            {MOTION_PRESETS.length} preset animasi dalam {PRESET_CATEGORIES.length} kategori produksi
          </p>
        </div>
        <div className="relative w-full sm:w-64">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari preset animasi..."
            className="w-full pl-9 pr-3 py-2 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs"
          />
        </div>
      </div>

      <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
        {['Semua', ...PRESET_CATEGORIES].map((c) => (
          <button
            key={c}
            type="button"
            onClick={() => setCat(c)}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
              cat === c
                ? 'bg-indigo-600 text-white'
                : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:border-indigo-400'
            }`}
          >
            {c}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
        {filtered.map((preset) => {
          const isSelected = preset.id === activePresetId;
          return (
            <div
              key={preset.id}
              className={`rounded-xl border overflow-hidden bg-white dark:bg-slate-900 transition-colors ${
                isSelected ? 'border-indigo-500' : 'border-slate-200 dark:border-slate-800'
              }`}
            >
              <div
                className="h-28 p-4 flex flex-col justify-between"
                style={{
                  background: `linear-gradient(135deg, ${preset.palette[0]} 0%, ${preset.palette[1]} 55%, ${preset.palette[2]} 100%)`,
                  color: preset.textColor,
                }}
              >
                <div className="text-[11px] opacity-80">{preset.category}</div>
                <div className="font-display text-lg font-semibold leading-tight">{preset.name}</div>
              </div>
              <div className="p-3.5 space-y-3">
                <div className="text-[11px] text-slate-500 dark:text-slate-400">
                  {preset.animationType.replace('_', ' ')} · {preset.cameraMove.replace(/_/g, ' ')} · {preset.transition.replace('_', ' ')}
                </div>
                <button
                  type="button"
                  onClick={() => onSelectPreset(preset.id)}
                  className={`w-full py-1.5 rounded-lg text-xs font-medium transition-colors ${
                    isSelected
                      ? 'bg-emerald-600 text-white'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-200 hover:bg-indigo-600 hover:text-white'
                  }`}
                >
                  {isSelected ? 'Sedang Digunakan' : 'Terapkan ke Proyek'}
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

/* ---------------- 3. TEMPLATES ---------------- */
export function TemplatesView({
  onUseTemplate,
}: {
  onUseTemplate: (tpl: (typeof FEATURED_TEMPLATES)[number]) => void;
}) {
  return (
    <div className="space-y-6 animate-studio-fade">
      <div>
        <h1 className="font-display text-2xl font-semibold text-slate-900 dark:text-white">
          Template Video Siap Pakai
        </h1>
        <p className="text-xs text-slate-500 mt-0.5">
          Pilih struktur visual awal lalu biarkan AI menulis naskah dan merancang adegan sesuai topik Anda.
        </p>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        {FEATURED_TEMPLATES.map((tpl) => (
          <div key={tpl.id} className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden flex flex-col">
            <div className="aspect-video w-full overflow-hidden bg-slate-950">
              <img src={tpl.imageUrl} alt={tpl.title} referrerPolicy="no-referrer" className="w-full h-full object-cover" />
            </div>
            <div className="p-5 flex-1 flex flex-col justify-between gap-4">
              <div className="space-y-1">
                <div className="text-xs text-slate-500">{tpl.category} · {tpl.aspectRatio} · {tpl.duration} detik</div>
                <h3 className="font-display text-lg font-semibold text-slate-900 dark:text-white">{tpl.title}</h3>
                <p className="text-xs text-slate-600 dark:text-slate-400">Contoh topik: {tpl.topic}</p>
              </div>
              <button
                type="button"
                onClick={() => onUseTemplate(tpl)}
                className="w-full py-2.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-medium transition-colors"
              >
                Gunakan Template Ini
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

/* ---------------- 4. ASSET LIBRARY (1,085 ASSETS) ---------------- */
export function AssetLibraryView({
  onAttachAsset,
}: {
  onAttachAsset: (assetId: string, name: string, imageUrl?: string) => void;
}) {
  const [cat, setCat] = useState<'all' | (typeof STUDIO_ASSETS)[number]['category']>('all');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const pageSize = 24;

  const filtered = useMemo(
    () =>
      STUDIO_ASSETS.filter((a) => {
        if (cat !== 'all' && a.category !== cat) return false;
        if (search.trim()) {
          const q = search.toLowerCase();
          return a.name.toLowerCase().includes(q) || a.tags.some((t) => t.includes(q));
        }
        return true;
      }),
    [cat, search]
  );

  const visible = filtered.slice(0, page * pageSize);

  return (
    <div className="space-y-6 animate-studio-fade">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-semibold text-slate-900 dark:text-white">
            Perpustakaan Aset Visual
          </h1>
          <p className="text-xs text-slate-500 mt-0.5 tabular-nums">
            {TOTAL_ASSET_COUNT.toLocaleString('id-ID')} aset tersedia · foto editorial & elemen grafis vektor
          </p>
        </div>
        <div className="relative w-full sm:w-64">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => { setSearch(e.target.value); setPage(1); }}
            placeholder="Cari objek, latar, ikon..."
            className="w-full pl-9 pr-3 py-2 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs"
          />
        </div>
      </div>

      <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
        {(Object.keys(ASSET_CATEGORY_LABELS) as Array<keyof typeof ASSET_CATEGORY_LABELS>).map((key) => (
          <button
            key={key}
            type="button"
            onClick={() => { setCat(key); setPage(1); }}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
              cat === key
                ? 'bg-indigo-600 text-white'
                : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300'
            }`}
          >
            {ASSET_CATEGORY_LABELS[key]}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-6 gap-3">
        {visible.map((asset) => (
          <button
            key={asset.id}
            type="button"
            onClick={() => onAttachAsset(asset.id, asset.name, asset.imageUrl)}
            className="group text-left bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden hover:border-indigo-500 transition-colors"
          >
            <div className="aspect-[4/3] w-full overflow-hidden bg-slate-900">
              <AssetSvgGraphic asset={asset} className="w-full h-full" />
            </div>
            <div className="p-2.5">
              <div className="text-xs font-medium text-slate-900 dark:text-white truncate">{asset.name}</div>
              <div className="text-[11px] text-slate-500">{ASSET_CATEGORY_LABELS[asset.category]}</div>
            </div>
          </button>
        ))}
      </div>

      {visible.length < filtered.length && (
        <div className="text-center pt-2">
          <button
            type="button"
            onClick={() => setPage((p) => p + 1)}
            className="px-5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium hover:bg-slate-100 dark:hover:bg-slate-800 tabular-nums"
          >
            Muat Lebih Banyak ({filtered.length - visible.length} tersisa)
          </button>
        </div>
      )}
    </div>
  );
}

/* ---------------- 5. VOICE OVER AI ---------------- */
export function VoiceOverView({
  defaultLanguage,
}: {
  defaultLanguage: LanguageCode;
}) {
  const [text, setText] = useState('Selamat datang di AI Motion Studio. Dari satu ide sederhana, kini Anda dapat memproduksi video motion graphic profesional lengkap dengan narasi suara yang jernih.');
  const [language, setLanguage] = useState<LanguageCode>(defaultLanguage);
  const [voice, setVoice] = useState<'Puck' | 'Charon' | 'Kore' | 'Fenrir' | 'Zephyr'>('Kore');
  const [style, setStyle] = useState('Warm, clear, articulate narrator');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const [audioBlob, setAudioBlob] = useState<Blob | null>(null);

  const handleGenerate = async () => {
    if (!text.trim()) return;
    setLoading(true);
    setError('');
    try {
      const res = await generateVoiceOverApi({ text, language, voice, style });
      const blob = base64ToBlob(res.audioBase64, res.mimeType);
      if (audioUrl) URL.revokeObjectURL(audioUrl);
      setAudioBlob(blob);
      setAudioUrl(URL.createObjectURL(blob));
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-3xl space-y-6 animate-studio-fade">
      <div>
        <h1 className="font-display text-2xl font-semibold text-slate-900 dark:text-white">
          Voice Over AI
        </h1>
        <p className="text-xs text-slate-500 mt-0.5">
          Hasilkan audio narasi WAV natural dalam Bahasa Indonesia, Melayu, dan Inggris.
        </p>
      </div>

      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4">
        <textarea
          rows={5}
          value={text}
          onChange={(e) => setText(e.target.value)}
          className="w-full px-3.5 py-3 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-sm"
        />

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400">Bahasa</label>
            <select value={language} onChange={(e) => setLanguage(e.target.value as LanguageCode)} className="w-full px-3 py-2 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-sm">
              <option value="id">Bahasa Indonesia</option>
              <option value="ms">Bahasa Melayu</option>
              <option value="en">English</option>
            </select>
          </div>
          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400">Karakter Suara</label>
            <select
              value={voice}
              onChange={(e) => {
                const v = e.target.value as typeof voice;
                setVoice(v);
                const found = VOICE_OPTIONS.find((o) => o.id === v);
                if (found) setStyle(found.style);
              }}
              className="w-full px-3 py-2 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-sm"
            >
              {VOICE_OPTIONS.map((v) => <option key={v.id} value={v.id}>{v.label}</option>)}
            </select>
          </div>
        </div>

        <div className="space-y-1.5">
          <label className="block text-xs font-medium text-slate-600 dark:text-slate-400">Arahan Intonasi & Emosi</label>
          <input
            type="text"
            value={style}
            onChange={(e) => setStyle(e.target.value)}
            className="w-full px-3 py-2 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-sm"
          />
        </div>

        {error && <div className="text-xs text-red-600 dark:text-red-400 bg-red-500/10 rounded-lg px-3 py-2">{error}</div>}

        <div className="flex flex-wrap items-center gap-2 pt-2">
          <button
            type="button"
            onClick={handleGenerate}
            disabled={loading || !text.trim()}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 disabled:opacity-60 text-white text-xs font-medium"
          >
            {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Mic className="w-4 h-4" />}
            Generate Preview Suara
          </button>
          {audioBlob && (
            <button
              type="button"
              onClick={() => triggerDownload(audioBlob, `voiceover-${voice.toLowerCase()}.wav`)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium"
            >
              <Download className="w-4 h-4" />
              Unduh WAV
            </button>
          )}
        </div>

        {audioUrl && (
          <div className="pt-3 border-t border-slate-200 dark:border-slate-800">
            <audio src={audioUrl} controls className="w-full" />
          </div>
        )}
      </div>
    </div>
  );
}

/* ---------------- 6. SUBTITLE GENERATOR ---------------- */
export function SubtitleGeneratorView({
  project,
  onChangeProject,
}: {
  project: VideoProject;
  onChangeProject: (p: VideoProject) => void;
}) {
  const fileRef = useRef<HTMLInputElement | null>(null);
  const [transcribing, setTranscribing] = useState(false);
  const [transcript, setTranscript] = useState('');
  const [errMsg, setErrMsg] = useState('');

  const sc = project.subtitleConfig;
  const updateSc = (patch: Partial<typeof sc>) => {
    onChangeProject({ ...project, subtitleConfig: { ...sc, ...patch } });
  };

  const handleTranscribe = async (file: File | null) => {
    if (!file) return;
    setTranscribing(true);
    setErrMsg('');
    try {
      const reader = new FileReader();
      const base64 = await new Promise<string>((resolve, reject) => {
        reader.onload = () => {
          const s = String(reader.result || '');
          resolve(s.includes(',') ? s.split(',')[1] : s);
        };
        reader.onerror = () => reject(new Error('Gagal membaca file audio.'));
        reader.readAsDataURL(file);
      });
      const mime = (['audio/wav', 'audio/mp3', 'audio/mpeg', 'audio/webm', 'audio/ogg'].includes(file.type)
        ? file.type
        : 'audio/wav') as 'audio/wav';
      const res = await transcribeAudioApi({ audioBase64: base64, mimeType: mime });
      setTranscript(res.text);
    } catch (err) {
      setErrMsg(err instanceof Error ? err.message : String(err));
    } finally {
      setTranscribing(false);
    }
  };

  return (
    <div className="max-w-4xl space-y-6 animate-studio-fade">
      <div>
        <h1 className="font-display text-2xl font-semibold text-slate-900 dark:text-white">
          Subtitle Generator & Ekspor SRT / VTT
        </h1>
        <p className="text-xs text-slate-500 mt-0.5">
          Atur gaya subtitle otomatis per kata atau per kalimat yang langsung disinkronkan pada video.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <span className="text-sm font-medium">Aktifkan Subtitle</span>
            <input
              type="checkbox"
              checked={sc.enabled}
              onChange={(e) => updateSc({ enabled: e.target.checked })}
              className="w-4 h-4 accent-indigo-600"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="text-xs text-slate-500">Mode Tampilan</label>
              <select value={sc.mode} onChange={(e) => updateSc({ mode: e.target.value as 'word' | 'sentence' })} className="w-full px-3 py-2 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-xs">
                <option value="word">Per Kata (Highlight)</option>
                <option value="sentence">Per Kalimat</option>
              </select>
            </div>
            <div className="space-y-1">
              <label className="text-xs text-slate-500">Posisi</label>
              <select value={sc.position} onChange={(e) => updateSc({ position: e.target.value as 'bottom' | 'middle' | 'top' })} className="w-full px-3 py-2 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-xs">
                <option value="bottom">Bawah</option>
                <option value="middle">Tengah</option>
                <option value="top">Atas</option>
              </select>
            </div>
            <div className="space-y-1">
              <label className="text-xs text-slate-500">Font</label>
              <select value={sc.fontFamily} onChange={(e) => updateSc({ fontFamily: e.target.value })} className="w-full px-3 py-2 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-xs">
                <option value="Outfit">Outfit</option>
                <option value="Plus Jakarta Sans">Plus Jakarta Sans</option>
                <option value="JetBrains Mono">JetBrains Mono</option>
              </select>
            </div>
            <div className="space-y-1">
              <label className="text-xs text-slate-500">Animasi</label>
              <select value={sc.animation} onChange={(e) => updateSc({ animation: e.target.value as 'karaoke' | 'pop' | 'fade' | 'none' })} className="w-full px-3 py-2 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-xs">
                <option value="karaoke">Highlight Karaoke</option>
                <option value="pop">Pop</option>
                <option value="fade">Fade</option>
                <option value="none">Statis</option>
              </select>
            </div>
          </div>
          <div className="grid grid-cols-3 gap-3">
            <label className="space-y-1 text-xs text-slate-500">
              <span>Warna Teks</span>
              <input type="color" value={sc.textColor} onChange={(e) => updateSc({ textColor: e.target.value })} className="w-full h-9 rounded cursor-pointer" />
            </label>
            <label className="space-y-1 text-xs text-slate-500">
              <span>Highlight</span>
              <input type="color" value={sc.highlightColor} onChange={(e) => updateSc({ highlightColor: e.target.value })} className="w-full h-9 rounded cursor-pointer" />
            </label>
            <label className="space-y-1 text-xs text-slate-500">
              <span>Stroke</span>
              <input type="color" value={sc.strokeColor} onChange={(e) => updateSc({ strokeColor: e.target.value })} className="w-full h-9 rounded cursor-pointer" />
            </label>
          </div>
          <div className="space-y-1">
            <label className="text-xs text-slate-500">Ukuran Teks ({sc.fontSize}px)</label>
            <input type="range" min={26} max={64} value={sc.fontSize} onChange={(e) => updateSc({ fontSize: Number(e.target.value) })} className="w-full accent-indigo-600" />
          </div>
          <div className="flex gap-2 pt-2">
            <button
              type="button"
              onClick={() => triggerDownload(new Blob([exportSRT(project.scenes, sc.mode)], { type: 'text/plain;charset=utf-8' }), 'subtitle.srt')}
              className="flex-1 inline-flex items-center justify-center gap-1.5 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-medium"
            >
              <Download className="w-3.5 h-3.5" />
              Ekspor SRT
            </button>
            <button
              type="button"
              onClick={() => triggerDownload(new Blob([exportVTT(project.scenes, sc.mode)], { type: 'text/vtt;charset=utf-8' }), 'subtitle.vtt')}
              className="flex-1 inline-flex items-center justify-center gap-1.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium"
            >
              <Download className="w-3.5 h-3.5" />
              Ekspor VTT
            </button>
          </div>
        </div>

        {/* Live Box + Transcribe Audio */}
        <div className="space-y-4">
          <div className="bg-slate-950 rounded-xl p-8 flex items-center justify-center min-h-[190px] border border-slate-800">
            <div
              className={`px-4 py-2 rounded-xl text-center font-bold ${sc.backgroundBox ? 'bg-slate-900/80' : ''}`}
              style={{ fontFamily: sc.fontFamily, fontSize: Math.min(28, sc.fontSize * 0.62) }}
            >
              <span style={{ color: sc.textColor }}>Satu ide </span>
              <span style={{ color: sc.highlightColor }}>menjadi</span>
              <span style={{ color: sc.textColor }}> video</span>
            </div>
          </div>

          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-3">
            <h3 className="text-sm font-semibold">Transkripsi Audio Otomatis (AI)</h3>
            <input ref={fileRef} type="file" accept="audio/*" className="hidden" onChange={(e) => handleTranscribe(e.target.files?.[0] || null)} />
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              disabled={transcribing}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              {transcribing ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Upload className="w-3.5 h-3.5" />}
              {transcribing ? 'Mentranskripsikan...' : 'Unggah Audio untuk Transkrip'}
            </button>
            {errMsg && <p className="text-xs text-red-500">{errMsg}</p>}
            {transcript && (
              <textarea
                rows={4}
                readOnly
                value={transcript}
                className="w-full px-3 py-2 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-xs"
              />
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

/* ---------------- 7. CAPTION & HASHTAG AI ---------------- */
export function CaptionsView({
  project,
  onChangeProject,
}: {
  project: VideoProject;
  onChangeProject: (p: VideoProject) => void;
}) {
  const [loading, setLoading] = useState(false);
  const [errMsg, setErrMsg] = useState('');
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const handleGenerate = async () => {
    setLoading(true);
    setErrMsg('');
    try {
      const res: SocialCaptions = await generateCaptionsApi({
        title: project.title || project.topic || 'Video Pendek',
        script: project.script || project.ideaDescription || project.topic || 'Konten edukasi singkat.',
        contentType: project.contentType,
        language: project.language,
      });
      onChangeProject({ ...project, captions: res });
    } catch (err) {
      setErrMsg(err instanceof Error ? err.message : String(err));
    } finally {
      setLoading(false);
    }
  };

  const copy = (key: string, text: string) => {
    navigator.clipboard.writeText(text).then(() => {
      setCopiedKey(key);
      window.setTimeout(() => setCopiedKey(null), 1600);
    });
  };

  const cap = project.captions;

  return (
    <div className="max-w-4xl space-y-6 animate-studio-fade">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-semibold text-slate-900 dark:text-white">
            Caption & Hashtag AI
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Siap salin satu klik untuk Instagram, TikTok, YouTube Shorts, dan Facebook Reels.
          </p>
        </div>
        <button
          type="button"
          onClick={handleGenerate}
          disabled={loading}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-medium whitespace-nowrap shrink-0"
        >
          {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
          Generate Caption & Hashtag
        </button>
      </div>

      {errMsg && <div className="text-xs text-red-500 bg-red-500/10 rounded-lg p-3">{errMsg}</div>}

      {!cap ? (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-10 text-center text-sm text-slate-500">
          Klik tombol Generate Caption & Hashtag untuk membuat teks promosi dari proyek aktif Anda.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {[
            { key: 'instagram', label: 'Instagram Reels', text: cap.instagram },
            { key: 'tiktok', label: 'TikTok', text: cap.tiktok },
            { key: 'youtube', label: 'YouTube Shorts', text: cap.youtube },
            { key: 'facebook', label: 'Facebook Reels', text: cap.facebook },
          ].map((item) => (
            <div key={item.key} className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-900 dark:text-white">{item.label}</span>
                <button
                  type="button"
                  onClick={() => copy(item.key, item.text)}
                  className="inline-flex items-center gap-1 text-xs text-indigo-600 dark:text-cyan-400"
                >
                  {copiedKey === item.key ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                  {copiedKey === item.key ? 'Tersalin' : 'Salin'}
                </button>
              </div>
              <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed whitespace-pre-wrap">{item.text}</p>
            </div>
          ))}
          <div className="md:col-span-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold">Hashtag Relevan</span>
              <button
                type="button"
                onClick={() => copy('tags', cap.hashtags.join(' '))}
                className="inline-flex items-center gap-1 text-xs text-indigo-600 dark:text-cyan-400"
              >
                {copiedKey === 'tags' ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                Salin Semua
              </button>
            </div>
            <p className="text-xs text-indigo-600 dark:text-cyan-300 leading-relaxed">
              {cap.hashtags.join(' ')}
            </p>
          </div>
        </div>
      )}
    </div>
  );
}

/* ---------------- 8. DAILY CONTENT IDEAS ---------------- */
export function IdeasView({
  savedIdeas,
  onSaveIdea,
  onDeleteIdea,
  onTurnIntoVideo,
}: {
  savedIdeas: DailyIdea[];
  onSaveIdea: (idea: DailyIdea) => Promise<void>;
  onDeleteIdea: (id: string) => Promise<void>;
  onTurnIntoVideo: (idea: DailyIdea) => void;
}) {
  const [category, setCategory] = useState<string>(CONTENT_TYPES[0]);
  const [generated, setGenerated] = useState<DailyIdea[]>([]);
  const [loading, setLoading] = useState(false);
  const [errMsg, setErrMsg] = useState('');

  const handleGenerate = async () => {
    setLoading(true);
    setErrMsg('');
    try {
      const res = await generateIdeasApi({ category, language: 'id', count: 6 });
      setGenerated(
        res.ideas.map((item, idx) => ({
          id: `gen_${Date.now()}_${idx}`,
          category,
          title: item.title,
          theme: item.theme,
          hook: item.hook,
          summary: item.summary,
          targetAudience: item.targetAudience,
          suggestedFormat: item.suggestedFormat as AspectRatio,
        }))
      );
    } catch (err) {
      setErrMsg(err instanceof Error ? err.message : String(err));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6 animate-studio-fade">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-semibold text-slate-900 dark:text-white">
            Ide Konten Harian AI
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Pilih kategori untuk mendapatkan inspirasi konten siap diproduksi.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <select value={category} onChange={(e) => setCategory(e.target.value)} className="px-3 py-2 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs">
            {CONTENT_TYPES.map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
          <button
            type="button"
            onClick={handleGenerate}
            disabled={loading}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-medium whitespace-nowrap shrink-0"
          >
            {loading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}
            Buat Ide
          </button>
        </div>
      </div>

      {errMsg && <div className="text-xs text-red-500 bg-red-500/10 rounded-lg p-3">{errMsg}</div>}

      {generated.length > 0 && (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {generated.map((idea) => (
            <div key={idea.id} className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 flex flex-col justify-between gap-4">
              <div className="space-y-2">
                <div className="text-xs text-slate-500">{idea.theme} · {idea.suggestedFormat}</div>
                <h3 className="font-display text-base font-semibold text-slate-900 dark:text-white">{idea.title}</h3>
                <p className="text-xs font-medium text-indigo-600 dark:text-cyan-400">Hook: {idea.hook}</p>
                <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">{idea.summary}</p>
                <div className="text-[11px] text-slate-500">Audiens: {idea.targetAudience}</div>
              </div>
              <div className="flex items-center gap-2 pt-3 border-t border-slate-100 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => onTurnIntoVideo(idea)}
                  className="flex-1 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-medium"
                >
                  Buat Video
                </button>
                <button
                  type="button"
                  onClick={() => onSaveIdea(idea)}
                  className="p-2 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800"
                  title="Simpan ide"
                >
                  <Bookmark className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {savedIdeas.length > 0 && (
        <section className="space-y-3 pt-4">
          <h2 className="font-display text-lg font-semibold">Ide Tersimpan</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {savedIdeas.map((idea) => (
              <div key={idea.id} className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 flex items-start justify-between gap-3">
                <div className="space-y-1 min-w-0">
                  <div className="text-xs text-slate-500">{idea.category} · {idea.suggestedFormat}</div>
                  <div className="text-sm font-medium truncate">{idea.title}</div>
                  <div className="text-xs text-slate-500 line-clamp-2">{idea.hook}</div>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  <button type="button" onClick={() => onTurnIntoVideo(idea)} className="px-3 py-1.5 rounded-lg bg-indigo-600 text-white text-xs font-medium">
                    Pakai
                  </button>
                  <button type="button" onClick={() => onDeleteIdea(idea.id)} className="p-1.5 rounded-lg text-red-500 hover:bg-red-500/10">
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}

/* ---------------- 9. PROJECTS LIST ---------------- */
export function ProjectsView({
  projects,
  onOpenProject,
  onDeleteProject,
  onNewProject,
}: {
  projects: VideoProject[];
  onOpenProject: (p: VideoProject) => void;
  onDeleteProject: (id: string) => void;
  onNewProject: () => void;
}) {
  return (
    <div className="space-y-6 animate-studio-fade">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-semibold text-slate-900 dark:text-white">Proyek Saya</h1>
          <p className="text-xs text-slate-500 mt-0.5 tabular-nums">{projects.length} proyek tersimpan</p>
        </div>
        <button type="button" onClick={onNewProject} className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-medium">
          <Plus className="w-4 h-4" />
          Proyek Baru
        </button>
      </div>

      {projects.length === 0 ? (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-10 text-center space-y-2">
          <p className="text-sm font-medium">Belum ada proyek tersimpan</p>
          <p className="text-xs text-slate-500">Buat video baru lalu klik Simpan Proyek untuk menyimpannya di akun Anda.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {projects.map((p) => (
            <div key={p.id} className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 flex flex-col justify-between gap-4">
              <div className="space-y-1.5">
                <div className="text-xs text-slate-500">{p.contentType} · {p.aspectRatio} · {p.resolution}</div>
                <h3 className="font-display text-base font-semibold text-slate-900 dark:text-white">{p.title}</h3>
                <p className="text-xs text-slate-500 tabular-nums">{p.sceneCount} adegan · status {p.status}</p>
              </div>
              <div className="flex items-center gap-2 pt-3 border-t border-slate-100 dark:border-slate-800">
                <button type="button" onClick={() => onOpenProject(p)} className="flex-1 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-medium">
                  Edit Kembali
                </button>
                <button type="button" onClick={() => onDeleteProject(p.id)} className="p-2 rounded-lg border border-slate-200 dark:border-slate-700 text-red-500 hover:bg-red-500/10">
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

/* ---------------- 10. RENDER HISTORY ---------------- */
export function RenderHistoryView({ renders }: { renders: RenderRecord[] }) {
  return (
    <div className="space-y-6 animate-studio-fade">
      <div>
        <h1 className="font-display text-2xl font-semibold text-slate-900 dark:text-white">Riwayat Render</h1>
        <p className="text-xs text-slate-500 mt-0.5 tabular-nums">{renders.length} proses render tercatat</p>
      </div>
      {renders.length === 0 ? (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-10 text-center text-sm text-slate-500">
          Belum ada riwayat rendering video.
        </div>
      ) : (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 text-xs text-slate-500">
                <th className="px-4 py-3 font-medium">Judul Video</th>
                <th className="px-4 py-3 font-medium">Format</th>
                <th className="px-4 py-3 font-medium text-right">Durasi</th>
                <th className="px-4 py-3 font-medium text-right">Ukuran</th>
                <th className="px-4 py-3 font-medium text-right">Kredit</th>
                <th className="px-4 py-3 font-medium">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {renders.map((r) => (
                <tr key={r.id}>
                  <td className="px-4 py-3 font-medium">{r.projectTitle}</td>
                  <td className="px-4 py-3 font-mono text-xs">{r.format.toUpperCase()} · {r.resolution} · {r.aspectRatio}</td>
                  <td className="px-4 py-3 text-right font-mono text-xs tabular-nums">{formatDuration(r.duration)}</td>
                  <td className="px-4 py-3 text-right font-mono text-xs tabular-nums">{(r.fileSizeBytes / (1024 * 1024)).toFixed(2)} MB</td>
                  <td className="px-4 py-3 text-right font-mono text-xs tabular-nums">{r.creditsCharged}</td>
                  <td className="px-4 py-3 text-xs capitalize">{r.status === 'completed' ? 'Selesai' : 'Gagal'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

/* ---------------- 11. SETTINGS & PLANS ---------------- */
export function SettingsView({
  userProfile,
  darkMode,
  onToggleDark,
  onUpdateName,
  onSignOut,
  capabilities,
}: {
  userProfile: UserProfile | null;
  darkMode: boolean;
  onToggleDark: () => void;
  onUpdateName: (name: string) => Promise<void>;
  onSignOut: () => void;
  capabilities: SystemCapabilities;
}) {
  const [name, setName] = useState(userProfile?.displayName || '');
  const [saved, setSaved] = useState(false);

  return (
    <div className="max-w-5xl space-y-8 animate-studio-fade">
      <div>
        <h1 className="font-display text-2xl font-semibold text-slate-900 dark:text-white">Pengaturan & Paket Kredit</h1>
        <p className="text-xs text-slate-500 mt-0.5">Kelola profil, tampilan studio, serta informasi kuota paket.</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4">
          <h2 className="font-display text-base font-semibold">Profil Akun</h2>
          <div className="space-y-1.5">
            <label className="text-xs text-slate-500">Nama Tampilan</label>
            <input type="text" value={name} onChange={(e) => setName(e.target.value)} className="w-full px-3 py-2 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-sm" />
          </div>
          <div className="text-xs text-slate-500 space-y-1">
            <p>Email: {userProfile?.email || 'Mode tamu'}</p>
            <p>Peran: {userProfile?.role || 'user'}</p>
            <p className="tabular-nums">Saldo Kredit: {userProfile?.credits ?? 0} kredit</p>
          </div>
          <div className="flex items-center gap-2">
            {userProfile && (
              <button
                type="button"
                onClick={async () => {
                  await onUpdateName(name);
                  setSaved(true);
                  window.setTimeout(() => setSaved(false), 1800);
                }}
                className="px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-medium"
              >
                {saved ? 'Tersimpan' : 'Simpan Profil'}
              </button>
            )}
            <button
              type="button"
              onClick={onSignOut}
              className="px-4 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium"
            >
              Keluar Akun
            </button>
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4">
          <h2 className="font-display text-base font-semibold">Preferensi & Kesiapan Layanan</h2>
          <div className="flex items-center justify-between">
            <span className="text-sm">Tema Antarmuka</span>
            <button
              type="button"
              onClick={onToggleDark}
              className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium"
            >
              {darkMode ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
              {darkMode ? 'Mode Terang' : 'Mode Gelap'}
            </button>
          </div>
          <div className="text-xs text-slate-600 dark:text-slate-400 space-y-2 pt-2 border-t border-slate-200 dark:border-slate-800">
            <div className="flex justify-between">
              <span>Server AI Gemini</span>
              <span className="font-medium">{capabilities.geminiConfigured ? 'Tersambung' : 'Belum dikonfigurasi'}</span>
            </div>
            <div className="flex justify-between">
              <span>Mesin MP4 FFmpeg</span>
              <span className="font-medium">{capabilities.ffmpegAvailable ? 'Tersedia (H.264)' : 'Tidak aktif (WebM)'}</span>
            </div>
            <div className="flex justify-between">
              <span>Penyimpanan Cloud</span>
              <span className="font-medium">Firebase Firestore</span>
            </div>
          </div>
        </div>
      </div>

      {/* Transparent Plan Comparison */}
      <section className="space-y-3">
        <h2 className="font-display text-lg font-semibold">Paket Kredit Transparan</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          {PLAN_CATALOG.map((plan) => {
            const active = userProfile?.plan === plan.id;
            return (
              <div
                key={plan.id}
                className={`rounded-xl border p-4 bg-white dark:bg-slate-900 space-y-2 ${
                  active ? 'border-indigo-500' : 'border-slate-200 dark:border-slate-800'
                }`}
              >
                <div className="text-xs text-slate-500">{plan.audience}</div>
                <div className="font-display text-base font-semibold">{plan.name}</div>
                <div className="font-mono text-sm font-semibold tabular-nums text-indigo-600 dark:text-cyan-400">{plan.priceMonthly}</div>
                <div className="text-xs text-slate-600 dark:text-slate-400 space-y-1 pt-2 border-t border-slate-100 dark:border-slate-800 tabular-nums">
                  <p>{plan.credits.toLocaleString('id-ID')} kredit / bln</p>
                  <p>Maks {plan.maxResolution.toUpperCase()}</p>
                  <p>{plan.storageLimit}</p>
                </div>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
