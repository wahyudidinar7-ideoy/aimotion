import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import type { User as FirebaseUser } from 'firebase/auth';
import {
  BOOTSTRAPPED_ADMIN_EMAIL,
  db,
  handleFirestoreError,
  OperationType,
} from './firebase';
import type {
  DailyIdea,
  RenderRecord,
  SceneItem,
  UserProfile,
  VideoProject,
} from '../types';
import { DEFAULT_SUBTITLE_CONFIG } from '../data/presets';

function makeSafeId(prefix: string): string {
  const rand = typeof crypto !== 'undefined' && crypto.randomUUID
    ? crypto.randomUUID().replace(/-/g, '').slice(0, 16)
    : Math.random().toString(36).slice(2, 14);
  return `${prefix}_${rand}`;
}

export async function ensureUserProfile(user: FirebaseUser): Promise<UserProfile> {
  const path = `users/${user.uid}`;
  try {
    const ref = doc(db, 'users', user.uid);
    const snap = await getDoc(ref);
    if (snap.exists()) {
      return snap.data() as UserProfile;
    }
    const isAdminEmail = user.emailVerified && user.email === BOOTSTRAPPED_ADMIN_EMAIL;
    const profilePayload = {
      uid: user.uid,
      email: (user.email || '').slice(0, 254),
      displayName: (user.displayName || user.email?.split('@')[0] || 'Kreator').slice(0, 120),
      photoURL: (user.photoURL || '').slice(0, 500),
      role: isAdminEmail ? 'super_admin' : 'user',
      plan: isAdminEmail ? 'business' : 'free_trial',
      credits: isAdminEmail ? 5000 : 100,
      storageUsedMB: 0,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    await setDoc(ref, profilePayload);
    return {
      uid: profilePayload.uid,
      email: profilePayload.email,
      displayName: profilePayload.displayName,
      photoURL: profilePayload.photoURL,
      role: profilePayload.role as UserProfile['role'],
      plan: profilePayload.plan as UserProfile['plan'],
      credits: profilePayload.credits,
      storageUsedMB: 0,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function listUserProjects(uid: string): Promise<VideoProject[]> {
  const path = 'projects';
  try {
    const q = query(collection(db, path), where('ownerId', '==', uid), limit(50));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({
      id: d.id,
      ...(d.data() as Omit<VideoProject, 'id' | 'scenes'>),
      scenes: [],
    }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function loadProjectWithScenes(projectId: string, uid: string): Promise<VideoProject | null> {
  const path = `projects/${projectId}`;
  try {
    const snap = await getDoc(doc(db, 'projects', projectId));
    if (!snap.exists()) return null;
    const base = snap.data() as Omit<VideoProject, 'id' | 'scenes'>;

    const scenesPath = `projects/${projectId}/scenes`;
    const sq = query(collection(db, scenesPath), where('ownerId', '==', uid), limit(100));
    const sSnap = await getDocs(sq);
    const scenes: SceneItem[] = sSnap.docs
      .map((d) => ({
        id: d.id,
        ...(d.data() as Omit<SceneItem, 'id'>),
      }))
      .sort((a, b) => a.order - b.order);

    return {
      id: snap.id,
      ...base,
      subtitleConfig: { ...DEFAULT_SUBTITLE_CONFIG, ...(base.subtitleConfig || {}) },
      scenes,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function saveProjectToFirestore(project: VideoProject, uid: string): Promise<string> {
  const projectId = project.id && /^[a-zA-Z0-9_\-]+$/.test(project.id) ? project.id : makeSafeId('proj');
  const path = `projects/${projectId}`;
  try {
    const ref = doc(db, 'projects', projectId);
    const existingSnap = await getDoc(ref);

    const commonFields = {
      title: (project.title || 'Proyek Tanpa Judul').slice(0, 200),
      topic: (project.topic || '').slice(0, 500),
      ideaDescription: (project.ideaDescription || '').slice(0, 3000),
      contentType: (project.contentType || 'Edukasi').slice(0, 60),
      platform: (project.platform || 'TikTok').slice(0, 60),
      targetDuration: Math.max(5, Math.min(600, Math.round(project.targetDuration || 30))),
      language: project.language || 'id',
      voiceStyle: (project.voiceStyle || '').slice(0, 80),
      voiceName: (project.voiceName || 'Kore').slice(0, 40),
      visualStyle: (project.visualStyle || '').slice(0, 120),
      musicTrackId: (project.musicTrackId || 'cinematic').slice(0, 80),
      aspectRatio: project.aspectRatio || '9:16',
      resolution: project.resolution || '720p',
      status: project.status || 'draft',
      script: (project.script || '').slice(0, 15000),
      hook: (project.hook || '').slice(0, 500),
      cta: (project.cta || '').slice(0, 500),
      presetId: (project.presetId || 'cinematic_1').slice(0, 80),
      subtitleConfig: { ...project.subtitleConfig },
      ...(project.captions ? { captions: { ...project.captions } } : {}),
      totalCreditsUsed: Math.max(0, Number(project.totalCreditsUsed || 0)),
      sceneCount: Math.min(100, project.scenes.length),
      updatedAt: serverTimestamp(),
    };

    if (!existingSnap.exists()) {
      await setDoc(ref, {
        ownerId: uid,
        ...commonFields,
        createdAt: serverTimestamp(),
      });
    } else {
      await updateDoc(ref, commonFields);
    }

    // Sync scenes subcollection via batch (no base64 blobs stored in Firestore!)
    const scenesCol = collection(db, 'projects', projectId, 'scenes');
    const currentScenesSnap = await getDocs(query(scenesCol, where('ownerId', '==', uid), limit(100)));
    const keepIds = new Set(project.scenes.map((s) => s.id));

    const batch = writeBatch(db);
    currentScenesSnap.docs.forEach((d) => {
      if (!keepIds.has(d.id)) {
        batch.delete(d.ref);
      }
    });

    project.scenes.slice(0, 100).forEach((s, idx) => {
      const sid = s.id && /^[a-zA-Z0-9_\-]+$/.test(s.id) ? s.id : makeSafeId('scn');
      const sRef = doc(db, 'projects', projectId, 'scenes', sid);
      batch.set(sRef, {
        ownerId: uid,
        order: idx,
        duration: Math.max(1, Math.min(120, Math.round(s.duration || 5))),
        narration: (s.narration || '').slice(0, 2000),
        visualDescription: (s.visualDescription || '').slice(0, 1500),
        visualPrompt: (s.visualPrompt || '').slice(0, 1500),
        visualSource: s.visualSource || 'motion_graphic',
        assetId: (s.assetId || '').slice(0, 200),
        animationType: (s.animationType || 'kinetic_pop').slice(0, 80),
        transition: (s.transition || 'crossfade').slice(0, 80),
        cameraMove: (s.cameraMove || 'slow_zoom_in').slice(0, 80),
        soundEffect: (s.soundEffect || 'none').slice(0, 80),
        hasVoiceOver: Boolean(s.hasVoiceOver || s.audioDataUrl),
        updatedAt: serverTimestamp(),
      });
    });

    await batch.commit();
    return projectId;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteProjectFromFirestore(projectId: string, uid: string): Promise<void> {
  const path = `projects/${projectId}`;
  try {
    const scenesSnap = await getDocs(
      query(collection(db, 'projects', projectId, 'scenes'), where('ownerId', '==', uid), limit(100))
    );
    const batch = writeBatch(db);
    scenesSnap.docs.forEach((d) => batch.delete(d.ref));
    batch.delete(doc(db, 'projects', projectId));
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function logRenderHistory(
  uid: string,
  payload: Omit<RenderRecord, 'id' | 'ownerId' | 'createdAt'>,
  currentCredits: number,
  currentStorageMB: number
): Promise<{ renderId: string; remainingCredits: number; newStorageMB: number }> {
  const renderId = makeSafeId('rnd');
  const path = `renders/${renderId}`;
  try {
    await setDoc(doc(db, 'renders', renderId), {
      ownerId: uid,
      projectId: payload.projectId,
      projectTitle: payload.projectTitle.slice(0, 200),
      aspectRatio: payload.aspectRatio,
      resolution: payload.resolution,
      format: payload.format,
      duration: Math.max(0, Math.min(600, Math.round(payload.duration))),
      fileSizeBytes: Math.max(0, Math.round(payload.fileSizeBytes)),
      creditsCharged: Math.max(0, Math.round(payload.creditsCharged)),
      status: payload.status,
      ...(payload.errorMessage ? { errorMessage: payload.errorMessage.slice(0, 500) } : {}),
      createdAt: serverTimestamp(),
    });

    const addedMB = Math.round((payload.fileSizeBytes / (1024 * 1024)) * 100) / 100;
    const remainingCredits = Math.max(0, currentCredits - Math.max(0, Math.round(payload.creditsCharged)));
    const newStorageMB = Math.round((currentStorageMB + addedMB) * 100) / 100;

    if (payload.status === 'completed') {
      await updateDoc(doc(db, 'users', uid), {
        credits: remainingCredits,
        storageUsedMB: newStorageMB,
        updatedAt: serverTimestamp(),
      });
    }

    return { renderId, remainingCredits, newStorageMB };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function listUserRenders(uid: string): Promise<RenderRecord[]> {
  const path = 'renders';
  try {
    const q = query(collection(db, path), where('ownerId', '==', uid), limit(50));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({
      id: d.id,
      ...(d.data() as Omit<RenderRecord, 'id'>),
    }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function saveContentIdea(uid: string, idea: DailyIdea): Promise<string> {
  const id = makeSafeId('idea');
  const path = `contentIdeas/${id}`;
  try {
    await setDoc(doc(db, 'contentIdeas', id), {
      ownerId: uid,
      category: idea.category.slice(0, 80),
      title: idea.title.slice(0, 200),
      theme: (idea.theme || '').slice(0, 200),
      hook: idea.hook.slice(0, 500),
      summary: idea.summary.slice(0, 1500),
      targetAudience: (idea.targetAudience || '').slice(0, 300),
      suggestedFormat: idea.suggestedFormat,
      createdAt: serverTimestamp(),
    });
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function listSavedIdeas(uid: string): Promise<DailyIdea[]> {
  const path = 'contentIdeas';
  try {
    const q = query(collection(db, path), where('ownerId', '==', uid), limit(30));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({
      id: d.id,
      ...(d.data() as Omit<DailyIdea, 'id'>),
    }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function deleteSavedIdea(ideaId: string): Promise<void> {
  const path = `contentIdeas/${ideaId}`;
  try {
    await deleteDoc(doc(db, 'contentIdeas', ideaId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function updateUserDisplayName(uid: string, displayName: string): Promise<void> {
  const path = `users/${uid}`;
  try {
    await updateDoc(doc(db, 'users', uid), {
      displayName: displayName.trim().slice(0, 120),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}
