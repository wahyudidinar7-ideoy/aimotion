import { useState } from 'react';
import { signInWithPopup } from 'firebase/auth';
import { ArrowRight, Film, Layers, Mic, Sparkles } from 'lucide-react';
import { auth, googleProvider } from '../lib/firebase';
import { STUDIO_IMAGES } from '../data/presets';

interface Props {
  onContinueGuest?: () => void;
}

export function AuthGate({ onContinueGuest }: Props) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [heroErr, setHeroErr] = useState(false);

  const handleGoogleSignIn = async () => {
    setLoading(true);
    setError('');
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      setError(`Gagal masuk dengan Google: ${msg}`);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-[#0B0F1A] text-slate-900 dark:text-slate-100 flex items-center justify-center p-4 sm:p-8">
      <div className="max-w-5xl w-full grid grid-cols-1 lg:grid-cols-2 rounded-2xl overflow-hidden bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 items-stretch">
        {/* Left Editorial Hero Image */}
        <div className="relative min-h-[240px] lg:min-h-[540px] bg-slate-950 overflow-hidden">
          {!heroErr ? (
            <img
              src={STUDIO_IMAGES.heroShowcase}
              alt="AI Motion Studio workstation"
              referrerPolicy="no-referrer"
              onError={() => setHeroErr(true)}
              className="w-full h-full object-cover"
            />
          ) : (
            <div className="w-full h-full bg-gradient-to-br from-indigo-950 via-slate-900 to-cyan-950" />
          )}
          <div className="absolute inset-0 bg-gradient-to-t from-slate-950/90 via-slate-950/40 to-transparent flex flex-col justify-end p-6 sm:p-8 text-white">
            <p className="text-xs font-medium text-cyan-300 mb-2">
              Satu ide · Satu klik · Siap unggah
            </p>
            <h2 className="font-display text-2xl sm:text-3xl font-semibold leading-tight text-balance">
              Produksi video pendek dan motion graphic otomatis dengan alur kerja studio profesional.
            </h2>
            <div className="mt-5 flex flex-wrap gap-x-5 gap-y-2 text-xs text-slate-200">
              <span className="inline-flex items-center gap-1.5">
                <Layers className="w-3.5 h-3.5 text-cyan-300" />
                120+ preset animasi
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Mic className="w-3.5 h-3.5 text-cyan-300" />
                Voice over Bahasa Indonesia
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Film className="w-3.5 h-3.5 text-cyan-300" />
                Render MP4 H.264 nyata
              </span>
            </div>
          </div>
        </div>

        {/* Right Sign-In Surface */}
        <div className="p-6 sm:p-10 flex flex-col justify-between gap-8">
          <div className="space-y-2">
            <div className="inline-flex items-center gap-2 text-indigo-600 dark:text-cyan-400 font-display font-bold text-xl tracking-tight">
              <Sparkles className="w-5 h-5" />
              AI Motion Studio
            </div>
            <h1 className="font-display text-2xl sm:text-3xl font-semibold text-slate-900 dark:text-white pt-4 text-balance">
              Masuk ke ruang produksi Anda
            </h1>
            <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
              Simpan proyek video, storyboard, riwayat render, dan kredit produksi secara otomatis di akun Anda.
            </p>
          </div>

          <div className="space-y-4">
            {error && (
              <div className="text-xs text-red-600 dark:text-red-400 bg-red-500/10 border border-red-500/20 rounded-lg px-3.5 py-2.5">
                {error}
              </div>
            )}

            <button
              type="button"
              onClick={handleGoogleSignIn}
              disabled={loading}
              className="w-full inline-flex items-center justify-center gap-2.5 px-5 py-3 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-60 text-white text-sm font-medium transition-colors"
            >
              {loading ? 'Menghubungkan akun...' : 'Masuk dengan Google'}
              {!loading && <ArrowRight className="w-4 h-4" />}
            </button>

            {onContinueGuest && (
              <button
                type="button"
                onClick={onContinueGuest}
                className="w-full px-5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 text-sm font-medium transition-colors"
              >
                Jelajahi Studio Tanpa Menyimpan
              </button>
            )}
          </div>

          <div className="pt-4 border-t border-slate-200 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400 space-y-1">
            <p>Login menggunakan autentikasi Google Firebase.</p>
            <p>Untuk login email/kata sandi tambahan, aktifkan penyedia Email/Password pada konsol Firebase.</p>
          </div>
        </div>
      </div>
    </div>
  );
}
