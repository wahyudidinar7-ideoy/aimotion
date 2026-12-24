import { useEffect, useState } from 'react';
import { onAuthStateChanged, signOut, type User as FirebaseUser } from 'firebase/auth';
import {
  FolderKanban,
  Hash,
  History,
  LayoutDashboard,
  LayoutTemplate,
  Layers,
  Library,
  Lightbulb,
  Menu,
  Mic,
  Moon,
  Settings,
  Sparkles,
  Subtitles,
  Sun,
  Wand2,
  X,
} from 'lucide-react';
import type {
  AppRoute,
  DailyIdea,
  RenderRecord,
  SystemCapabilities,
  UserProfile,
  VideoProject,
} from './types';
import {
  DEFAULT_SUBTITLE_CONFIG,
  FEATURED_TEMPLATES,
  STUDIO_IMAGES,
} from './data/presets';
import { auth, testFirestoreConnection } from './lib/firebase';
import {
  deleteProjectFromFirestore,
  deleteSavedIdea,
  ensureUserProfile,
  listSavedIdeas,
  listUserProjects,
  listUserRenders,
  loadProjectWithScenes,
  logRenderHistory,
  saveContentIdea,
  saveProjectToFirestore,
  updateUserDisplayName,
} from './lib/firestoreRepo';
import { fetchCapabilities } from './lib/apiClient';
import { AuthGate } from './components/AuthGate';
import { AutoGeneratorView } from './components/AutoGeneratorView';
import {
  AssetLibraryView,
  CaptionsView,
  DashboardView,
  IdeasView,
  MotionPresetsView,
  ProjectsView,
  RenderHistoryView,
  SettingsView,
  SubtitleGeneratorView,
  TemplatesView,
  VoiceOverView,
} from './components/SecondaryViews';

function createEmptyProject(ownerId: string): VideoProject {
  return {
    id: '',
    ownerId,
    title: 'Video Motion Baru',
    topic: '',
    ideaDescription: '',
    contentType: 'Edukasi',
    platform: 'TikTok',
    targetDuration: 30,
    language: 'id',
    voiceStyle: 'Warm, clear, articulate female Indonesian narrator',
    voiceName: 'Kore',
    visualStyle: 'Cinematic',
    musicTrackId: 'cinematic',
    aspectRatio: '9:16',
    resolution: '720p',
    status: 'draft',
    script: '',
    hook: '',
    cta: '',
    presetId: 'cinematic_1',
    subtitleConfig: { ...DEFAULT_SUBTITLE_CONFIG },
    totalCreditsUsed: 0,
    sceneCount: 2,
    scenes: [
      {
        id: 'scn_intro_1',
        order: 0,
        duration: 5,
        narration: 'Tahukah kamu? Satu ide sederhana kini bisa menjadi video motion graphic profesional dalam hitungan menit.',
        visualDescription: 'Satu Ide Jadi Video Profesional',
        visualPrompt: 'Modern creative editing studio with clean kinetic motion graphics frames',
        visualSource: 'studio_asset',
        imageDataUrl: STUDIO_IMAGES.heroShowcase,
        animationType: 'zoom_focus',
        transition: 'crossfade',
        cameraMove: 'slow_zoom_in',
        soundEffect: 'whoosh_soft',
        hasVoiceOver: false,
      },
      {
        id: 'scn_intro_2',
        order: 1,
        duration: 5,
        narration: 'Masukkan topikmu, biarkan AI menyusun naskah, storyboard, suara narator, hingga ekspor MP4 siap unggah.',
        visualDescription: 'Otomatis dari Naskah hingga MP4',
        visualPrompt: 'Cinematic city skyline at golden hour sunset, warm editorial tones',
        visualSource: 'studio_asset',
        imageDataUrl: STUDIO_IMAGES.cinematicLandscape,
        animationType: 'slide_reveal',
        transition: 'crossfade',
        cameraMove: 'pan_right',
        soundEffect: 'chime_warm',
        hasVoiceOver: false,
      },
    ],
  };
}

const NAV_ITEMS: Array<{ id: AppRoute; label: string; icon: typeof LayoutDashboard }> = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'generator', label: 'Buat Video Otomatis', icon: Wand2 },
  { id: 'motion_studio', label: 'Studio Motion Graphic', icon: Layers },
  { id: 'templates', label: 'Template Video', icon: LayoutTemplate },
  { id: 'assets', label: 'Perpustakaan Aset', icon: Library },
  { id: 'voiceover', label: 'Voice Over AI', icon: Mic },
  { id: 'subtitles', label: 'Subtitle Generator', icon: Subtitles },
  { id: 'captions', label: 'Caption & Hashtag AI', icon: Hash },
  { id: 'ideas', label: 'Ide Konten Harian', icon: Lightbulb },
  { id: 'projects', label: 'Proyek Saya', icon: FolderKanban },
  { id: 'history', label: 'Riwayat Render', icon: History },
  { id: 'settings', label: 'Pengaturan', icon: Settings },
];

export default function App() {
  const [darkMode, setDarkMode] = useState(true);
  const [route, setRoute] = useState<AppRoute>('dashboard');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [authReady, setAuthReady] = useState(false);
  const [firebaseUser, setFirebaseUser] = useState<FirebaseUser | null>(null);
  const [guestMode, setGuestMode] = useState(false);
  const [userProfile, setUserProfile] = useState<UserProfile | null>(null);

  const [projects, setProjects] = useState<VideoProject[]>([]);
  const [renders, setRenders] = useState<RenderRecord[]>([]);
  const [savedIdeas, setSavedIdeas] = useState<DailyIdea[]>([]);
  const [activeProject, setActiveProject] = useState<VideoProject>(() => createEmptyProject('guest'));
  const [savingProject, setSavingProject] = useState(false);
  const [toast, setToast] = useState('');

  const [capabilities, setCapabilities] = useState<SystemCapabilities>({
    ffmpegAvailable: false,
    geminiConfigured: false,
    supportedFormats: ['webm'],
    maxRenderDurationSec: 300,
  });

  useEffect(() => {
    const root = document.documentElement;
    if (darkMode) root.classList.add('dark');
    else root.classList.remove('dark');
  }, [darkMode]);

  useEffect(() => {
    testFirestoreConnection().catch(() => undefined);
    fetchCapabilities().then(setCapabilities).catch(() => undefined);

    const unsub = onAuthStateChanged(auth, async (user) => {
      setFirebaseUser(user);
      if (user) {
        setGuestMode(false);
        try {
          const profile = await ensureUserProfile(user);
          setUserProfile(profile);
          setActiveProject((prev) => ({ ...prev, ownerId: user.uid }));
          const [projList, renderList, ideaList] = await Promise.all([
            listUserProjects(user.uid),
            listUserRenders(user.uid),
            listSavedIdeas(user.uid),
          ]);
          setProjects(projList);
          setRenders(renderList);
          setSavedIdeas(ideaList);
        } catch (err) {
          console.error('Failed loading user data:', err);
        }
      } else {
        setUserProfile(null);
        setProjects([]);
        setRenders([]);
        setSavedIdeas([]);
      }
      setAuthReady(true);
    });
    return () => unsub();
  }, []);

  const showToast = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast(''), 2800);
  };

  const handleSaveProject = async (override?: VideoProject): Promise<string | null> => {
    const target = override || activeProject;
    if (!firebaseUser) {
      showToast('Masuk dengan Google untuk menyimpan proyek ke cloud.');
      return null;
    }
    setSavingProject(true);
    try {
      const id = await saveProjectToFirestore(target, firebaseUser.uid);
      const updated = { ...target, id };
      setActiveProject(updated);
      const freshList = await listUserProjects(firebaseUser.uid);
      setProjects(freshList);
      showToast('Proyek tersimpan ke akun Anda.');
      return id;
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal menyimpan proyek.');
      return null;
    } finally {
      setSavingProject(false);
    }
  };

  const handleOpenProject = async (summary: VideoProject) => {
    if (!firebaseUser) return;
    try {
      const full = await loadProjectWithScenes(summary.id, firebaseUser.uid);
      if (full) {
        setActiveProject(full);
        setRoute('generator');
      }
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal membuka proyek.');
    }
  };

  const handleDeleteProject = async (id: string) => {
    if (!firebaseUser) return;
    try {
      await deleteProjectFromFirestore(id, firebaseUser.uid);
      setProjects((prev) => prev.filter((p) => p.id !== id));
      if (activeProject.id === id) {
        setActiveProject(createEmptyProject(firebaseUser.uid));
      }
      showToast('Proyek berhasil dihapus.');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal menghapus proyek.');
    }
  };

  const handleLogRender = async (payload: {
    projectId: string;
    projectTitle: string;
    aspectRatio: VideoProject['aspectRatio'];
    resolution: VideoProject['resolution'];
    format: 'mp4' | 'webm';
    duration: number;
    fileSizeBytes: number;
    creditsCharged: number;
    status: 'completed' | 'failed';
    errorMessage?: string;
  }) => {
    if (!firebaseUser || !userProfile) return;
    try {
      const res = await logRenderHistory(
        firebaseUser.uid,
        payload,
        userProfile.credits,
        userProfile.storageUsedMB
      );
      setUserProfile({
        ...userProfile,
        credits: res.remainingCredits,
        storageUsedMB: res.newStorageMB,
      });
      const updatedRenders = await listUserRenders(firebaseUser.uid);
      setRenders(updatedRenders);
    } catch (err) {
      console.error('Render log failed:', err);
    }
  };

  const handleUseTemplate = (tpl: (typeof FEATURED_TEMPLATES)[number]) => {
    const uid = firebaseUser?.uid || 'guest';
    const base = createEmptyProject(uid);
    setActiveProject({
      ...base,
      title: tpl.title,
      topic: tpl.topic,
      contentType: tpl.contentType,
      aspectRatio: tpl.aspectRatio,
      targetDuration: tpl.duration,
      presetId: tpl.presetId,
      scenes: [
        {
          ...base.scenes[0],
          imageDataUrl: tpl.imageUrl,
          visualDescription: tpl.title,
          narration: tpl.topic,
        },
        {
          ...base.scenes[1],
          imageDataUrl: tpl.imageUrl,
          visualDescription: 'Siap Diedit & Dirender',
          narration: 'Klik Generate Video untuk membuat naskah, storyboard, dan suara narator lengkap.',
        },
      ],
    });
    setRoute('generator');
    showToast(`Template "${tpl.title}" diterapkan.`);
  };

  const handleTurnIdeaIntoVideo = (idea: DailyIdea) => {
    const uid = firebaseUser?.uid || 'guest';
    const base = createEmptyProject(uid);
    setActiveProject({
      ...base,
      title: idea.title,
      topic: idea.title,
      ideaDescription: `${idea.summary}\nHook: ${idea.hook}\nAudiens: ${idea.targetAudience}`,
      contentType: idea.category,
      aspectRatio: idea.suggestedFormat,
      hook: idea.hook,
    });
    setRoute('generator');
    showToast('Ide diterapkan ke generator video.');
  };

  const handleAttachAsset = (assetId: string, name: string, imageUrl?: string) => {
    setActiveProject((prev) => {
      if (prev.scenes.length === 0) return prev;
      const nextScenes = prev.scenes.map((s, idx) =>
        idx === 0
          ? {
              ...s,
              assetId,
              visualSource: imageUrl ? ('studio_asset' as const) : ('motion_graphic' as const),
              imageDataUrl: imageUrl || s.imageDataUrl,
            }
          : s
      );
      return { ...prev, scenes: nextScenes };
    });
    showToast(`Aset "${name}" dipasang ke proyek aktif.`);
    setRoute('generator');
  };

  if (!authReady) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-[#0B0F1A] text-slate-600 dark:text-slate-400 text-sm">
        Memuat AI Motion Studio...
      </div>
    );
  }

  if (!firebaseUser && !guestMode) {
    return <AuthGate onContinueGuest={() => setGuestMode(true)} />;
  }

  const currentNav = NAV_ITEMS.find((n) => n.id === route) || NAV_ITEMS[0];

  return (
    <div className="min-h-screen flex bg-slate-50 dark:bg-[#0B0F1A] text-slate-900 dark:text-slate-100">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex flex-col w-60 shrink-0 border-r border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1322] sticky top-0 h-screen">
        <div className="h-16 px-5 flex items-center gap-2 border-b border-slate-200 dark:border-slate-800">
          <Sparkles className="w-5 h-5 text-indigo-600 dark:text-cyan-400 shrink-0" />
          <span className="font-display font-bold text-base tracking-tight whitespace-nowrap shrink-0">
            AI Motion Studio
          </span>
        </div>

        <nav className="flex-1 overflow-y-auto p-3 space-y-0.5">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = route === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setRoute(item.id)}
                className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-medium transition-colors text-left ${
                  active
                    ? 'bg-indigo-600 text-white'
                    : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800/70 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-slate-200 dark:border-slate-800 text-xs space-y-1">
          <div className="font-medium text-slate-900 dark:text-white truncate">
            {userProfile?.displayName || 'Mode Tamu'}
          </div>
          <div className="text-slate-500 tabular-nums">
            {userProfile ? `${userProfile.credits} kredit · ${userProfile.plan.replace('_', ' ')}` : 'Belum masuk akun'}
          </div>
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="fixed inset-0 bg-black/50" onClick={() => setMobileMenuOpen(false)} />
          <div className="relative w-64 max-w-[80vw] bg-white dark:bg-[#0D1322] h-full flex flex-col border-r border-slate-200 dark:border-slate-800">
            <div className="h-14 px-4 flex items-center justify-between border-b border-slate-200 dark:border-slate-800">
              <span className="font-display font-bold text-sm">AI Motion Studio</span>
              <button type="button" onClick={() => setMobileMenuOpen(false)} className="p-1.5 rounded-lg">
                <X className="w-4 h-4" />
              </button>
            </div>
            <nav className="flex-1 overflow-y-auto p-3 space-y-0.5">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const active = route === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setRoute(item.id);
                      setMobileMenuOpen(false);
                    }}
                    className={`w-full flex items-center gap-2.5 px-3 py-2.5 rounded-lg text-xs font-medium text-left ${
                      active ? 'bg-indigo-600 text-white' : 'text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    <Icon className="w-4 h-4 shrink-0" />
                    <span className="truncate">{item.label}</span>
                  </button>
                );
              })}
            </nav>
          </div>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="sticky top-0 z-30 h-14 px-4 sm:px-6 bg-white/90 dark:bg-[#0B0F1A]/90 backdrop-blur border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden p-1.5 rounded-lg border border-slate-200 dark:border-slate-800 shrink-0"
              aria-label="Buka menu"
            >
              <Menu className="w-4 h-4" />
            </button>
            <span className="text-sm font-medium text-slate-900 dark:text-white truncate">
              {currentNav.label}
            </span>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            {userProfile && (
              <span className="hidden sm:inline font-mono text-xs tabular-nums text-slate-500 dark:text-slate-400 whitespace-nowrap">
                {userProfile.credits} kredit
              </span>
            )}
            <button
              type="button"
              onClick={() => setDarkMode((d) => !d)}
              className="p-2 rounded-lg border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
              aria-label="Ganti tema"
            >
              {darkMode ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
            </button>
            <button
              type="button"
              onClick={() => setRoute('generator')}
              className="px-3.5 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-medium whitespace-nowrap shrink-0"
            >
              Buat Video
            </button>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1440px] w-full mx-auto">
          {route === 'dashboard' && (
            <DashboardView
              projects={projects}
              renders={renders}
              userProfile={userProfile}
              onNavigate={setRoute}
              onUseTemplate={handleUseTemplate}
              onOpenProject={handleOpenProject}
            />
          )}
          {route === 'generator' && (
            <AutoGeneratorView
              project={activeProject}
              onChangeProject={setActiveProject}
              onSaveProject={handleSaveProject}
              onLogRender={handleLogRender}
              capabilities={capabilities}
              userProfile={userProfile}
              savingProject={savingProject}
            />
          )}
          {route === 'motion_studio' && (
            <MotionPresetsView
              activePresetId={activeProject.presetId}
              onSelectPreset={(presetId) => {
                setActiveProject((prev) => ({ ...prev, presetId }));
                showToast('Preset animasi diterapkan ke proyek aktif.');
                setRoute('generator');
              }}
            />
          )}
          {route === 'templates' && <TemplatesView onUseTemplate={handleUseTemplate} />}
          {route === 'assets' && <AssetLibraryView onAttachAsset={handleAttachAsset} />}
          {route === 'voiceover' && <VoiceOverView defaultLanguage={activeProject.language} />}
          {route === 'subtitles' && (
            <SubtitleGeneratorView project={activeProject} onChangeProject={setActiveProject} />
          )}
          {route === 'captions' && (
            <CaptionsView project={activeProject} onChangeProject={setActiveProject} />
          )}
          {route === 'ideas' && (
            <IdeasView
              savedIdeas={savedIdeas}
              onSaveIdea={async (idea) => {
                if (!firebaseUser) {
                  showToast('Masuk akun Google untuk menyimpan ide.');
                  return;
                }
                await saveContentIdea(firebaseUser.uid, idea);
                setSavedIdeas(await listSavedIdeas(firebaseUser.uid));
                showToast('Ide konten disimpan.');
              }}
              onDeleteIdea={async (id) => {
                await deleteSavedIdea(id);
                setSavedIdeas((prev) => prev.filter((i) => i.id !== id));
              }}
              onTurnIntoVideo={handleTurnIdeaIntoVideo}
            />
          )}
          {route === 'projects' && (
            <ProjectsView
              projects={projects}
              onOpenProject={handleOpenProject}
              onDeleteProject={handleDeleteProject}
              onNewProject={() => {
                setActiveProject(createEmptyProject(firebaseUser?.uid || 'guest'));
                setRoute('generator');
              }}
            />
          )}
          {route === 'history' && <RenderHistoryView renders={renders} />}
          {route === 'settings' && (
            <SettingsView
              userProfile={userProfile}
              darkMode={darkMode}
              onToggleDark={() => setDarkMode((d) => !d)}
              onUpdateName={async (newName) => {
                if (!firebaseUser || !userProfile) return;
                await updateUserDisplayName(firebaseUser.uid, newName);
                setUserProfile({ ...userProfile, displayName: newName });
              }}
              onSignOut={() => {
                setGuestMode(false);
                signOut(auth).catch(() => undefined);
              }}
              capabilities={capabilities}
            />
          )}
        </main>
      </div>

      {toast && (
        <div className="fixed bottom-4 right-4 z-50 bg-slate-900 dark:bg-white text-white dark:text-slate-900 px-4 py-2.5 rounded-xl text-xs font-medium shadow-lg">
          {toast}
        </div>
      )}
    </div>
  );
}
