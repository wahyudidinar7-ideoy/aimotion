import type { StudioAsset } from '../types';
import { STUDIO_IMAGES } from './presets';

const CATEGORIES: StudioAsset['category'][] = [
  'object',
  'icon',
  'illustration',
  'character',
  'background',
  'decorative',
];

const BASE_NAMES: Record<StudioAsset['category'], string[]> = {
  object: ['Prisma Cahaya', 'Lensa Kamera', 'Buku Strategi', 'Mikrofon Studio', 'Piala Prestasi', 'Jam Pasir', 'Kompas Arah', 'Kotak Paket', 'Layar Analitik', 'Cangkir Kopi'],
  icon: ['Kilat Energi', 'Bintang Fokus', 'Grafik Naik', 'Perisai Aman', 'Target Presisi', 'Jaringan Global', 'Hati Peduli', 'Lampu Ide', 'Centang Valid', 'Awan Data'],
  illustration: ['Cakrawala Kota', 'Puncak Gunung', 'Ombak Tenang', 'Kebun Subur', 'Kubah Arsitektur', 'Langit Fajar', 'Ruang Kerja', 'Jembatan Masa Depan', 'Garis Waktu', 'Orbita Sains'],
  character: ['Kreator Muda', 'Mentor Edukasi', 'Presenter Berita', 'Founder Startup', 'Guru Inspiratif', 'Peneliti Sains', 'Pelajar Aktif', 'Petani Modern', 'Desainer Visual', 'Pembicara Panggung'],
  background: ['Gradien Indigo', 'Kisi Arsitek', 'Lengkung Islami', 'Kabut Slate', 'Sinar Diagonal', 'Tekstur Kertas', 'Lingkaran Fokus', 'Horizon Emas', 'Gelombang Cyan', 'Bayangan Lembut'],
  decorative: ['Partikel Bokeh', 'Bingkai Sudut', 'Garis Ritme', 'Cincin Orbit', 'Titik Matriks', 'Aksen Prisma', 'Lengkungan Halus', 'Percik Bintang', 'Garis Potong', 'Jejak Gerak'],
};

const PALETTES: Array<[string, string]> = [
  ['#4f46e5', '#06b6d4'],
  ['#0f172a', '#38bdf8'],
  ['#1d4ed8', '#818cf8'],
  ['#0d9488', '#5eead4'],
  ['#d97706', '#fbbf24'],
  ['#7c3aed', '#22d3ee'],
  ['#334155', '#94a3b8'],
  ['#0284c7', '#67e8f9'],
  ['#4338ca', '#a5b4fc'],
];

const SHAPES = [
  'circle_ring',
  'prism',
  'waves',
  'grid_dots',
  'arch',
  'bars',
  'orbit',
  'diamonds',
  'hexagon',
  'rays',
  'layers',
  'ribbon',
];

const FEATURED_PHOTO_ASSETS: StudioAsset[] = [
  {
    id: 'photo_studio_hero',
    name: 'Studio Editing Modern',
    category: 'background',
    tags: ['studio', 'editing', 'dark', 'motion'],
    color: '#0f172a',
    secondaryColor: '#22d3ee',
    shapeKind: 'photo',
    imageUrl: STUDIO_IMAGES.heroShowcase,
  },
  {
    id: 'photo_jakarta_dusk',
    name: 'Horizon Jakarta Senja',
    category: 'background',
    tags: ['kota', 'cinematic', 'bisnis', 'senja'],
    color: '#1e293b',
    secondaryColor: '#d97706',
    shapeKind: 'photo',
    imageUrl: STUDIO_IMAGES.cinematicLandscape,
  },
  {
    id: 'photo_islamic_arch',
    name: 'Pelataran Masjid Fajar',
    category: 'background',
    tags: ['islami', 'dakwah', 'tenang', 'fajar'],
    color: '#134e4a',
    secondaryColor: '#fbbf24',
    shapeKind: 'photo',
    imageUrl: STUDIO_IMAGES.islamicMotion,
  },
  {
    id: 'photo_business_desk',
    name: 'Meja Eksekutif Minimalis',
    category: 'background',
    tags: ['bisnis', 'luxury', 'kantor', 'minimalis'],
    color: '#1f2937',
    secondaryColor: '#94a3b8',
    shapeKind: 'photo',
    imageUrl: STUDIO_IMAGES.businessLuxury,
  },
  {
    id: 'photo_edu_prism',
    name: 'Prisma Edukasi & Sketsa',
    category: 'illustration',
    tags: ['edukasi', 'belajar', 'sains', 'kreatif'],
    color: '#334155',
    secondaryColor: '#4f46e5',
    shapeKind: 'photo',
    imageUrl: STUDIO_IMAGES.educationExplainer,
  },
];

// 6 categories x 180 generated parametric assets = 1,080 + 5 studio photos = 1,085 real visual assets
const GENERATED_ASSETS: StudioAsset[] = CATEGORIES.flatMap((category, catIdx) => {
  const names = BASE_NAMES[category];
  return Array.from({ length: 180 }, (_, idx) => {
    const baseName = names[idx % names.length];
    const variantNum = Math.floor(idx / names.length) + 1;
    const palette = PALETTES[(idx + catIdx) % PALETTES.length];
    const shapeKind = SHAPES[(idx * 3 + catIdx) % SHAPES.length];
    return {
      id: `asset_${category}_${idx + 1}`,
      name: `${baseName} ${String(variantNum).padStart(2, '0')}`,
      category,
      tags: [category, baseName.toLowerCase(), shapeKind.replace('_', ' ')],
      color: palette[0],
      secondaryColor: palette[1],
      shapeKind,
    };
  });
});

export const STUDIO_ASSETS: StudioAsset[] = [...FEATURED_PHOTO_ASSETS, ...GENERATED_ASSETS];
export const TOTAL_ASSET_COUNT = STUDIO_ASSETS.length;
export const ASSET_CATEGORY_LABELS: Record<'all' | StudioAsset['category'], string> = {
  all: 'Semua',
  object: 'Objek',
  icon: 'Ikon',
  illustration: 'Ilustrasi',
  character: 'Karakter',
  background: 'Latar Belakang',
  decorative: 'Dekoratif',
};
