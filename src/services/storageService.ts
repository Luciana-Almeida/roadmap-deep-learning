import { AppStudyState, Lesson } from '../types/study';
import { INITIAL_STUDY_STATE } from '../data/initialPlanData';

const STORAGE_KEY = 'acompanhamento_cin_ufpe_dl_v4';
const LEGACY_STORAGE_KEY = 'acompanhamento_cin_ufpe_dl_v3';

/**
 * Zera 100% de todo o progresso (todas as aulas, atividades, vídeos, exercícios e roadmap voltam a pendente)
 */
export function resetAllProgress(currentState: AppStudyState): AppStudyState {
  const resetLessons: Lesson[] = (currentState.lessons || []).map((l) => ({
    ...l,
    status: 'a_assistir',
    statusManuallySet: false,
    videos: (l.videos || []).map((v) => ({ ...v, watched: false })),
    activities: (l.activities || []).map((a) => ({ ...a, completed: false })),
    exercises: (l.exercises || []).map((e) => ({ ...e, solved: false })),
  }));

  return {
    ...currentState,
    version: 4,
    lessons: resetLessons,
    roadmapProgress: {},
    roadmapSubtopicProgress: {},
    legalProjectsProgress: {},
    legalProjectStepsProgress: {},
  };
}

export function sanitizeStudyState(raw: any): AppStudyState {
  if (!raw || typeof raw !== 'object') {
    return INITIAL_STUDY_STATE;
  }

  const rawSubjects = Array.isArray(raw.subjects) && raw.subjects.length > 0
    ? raw.subjects
    : INITIAL_STUDY_STATE.subjects;

  const rawLessons = Array.isArray(raw.lessons) && raw.lessons.length > 0
    ? raw.lessons
    : INITIAL_STUDY_STATE.lessons;

  const sanitizedLessons: Lesson[] = rawLessons.map((l: any, idx: number) => ({
    id: l.id || `lesson-${idx}`,
    subjectId: l.subjectId || rawSubjects[0]?.id || 'subject-1',
    title: l.title || `Aula ${idx + 1}`,
    specificTopic: l.specificTopic || '',
    orderIndex: typeof l.orderIndex === 'number' ? l.orderIndex : idx,
    date: l.date || '',
    status: l.status === 'concluida' || l.status === 'em_andamento' ? l.status : 'a_assistir',
    videos: Array.isArray(l.videos) ? l.videos : [],
    activities: Array.isArray(l.activities) ? l.activities : [],
    exercises: Array.isArray(l.exercises) ? l.exercises : [],
    notebookLmNotes: l.notebookLmNotes || '',
    bookReferences: l.bookReferences || '',
    generalNotes: l.generalNotes || '',
    docLink: l.docLink || '',
    statusManuallySet: !!l.statusManuallySet,
  }));

  return {
    ...INITIAL_STUDY_STATE,
    ...raw,
    version: 4,
    subjects: rawSubjects,
    lessons: sanitizedLessons,
    schedule: Array.isArray(raw.schedule) ? raw.schedule : (INITIAL_STUDY_STATE.schedule || []),
    errorLogs: Array.isArray(raw.errorLogs) ? raw.errorLogs : (INITIAL_STUDY_STATE.errorLogs || []),
    userKnowledgeLevel: raw.userKnowledgeLevel || 'intermediario',
    activeSubjectId: raw.activeSubjectId || 'all',
  };
}

export const storageService = {
  loadState(): AppStudyState {
    try {
      let saved = localStorage.getItem(STORAGE_KEY);
      if (!saved) {
        const legacy = localStorage.getItem(LEGACY_STORAGE_KEY);
        if (legacy) {
          saved = legacy;
          localStorage.setItem(STORAGE_KEY, legacy);
          localStorage.removeItem(LEGACY_STORAGE_KEY);
        }
      }
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed && typeof parsed === 'object') {
          return sanitizeStudyState(parsed);
        }
      }
    } catch (e) {
      console.warn('Erro ao carregar do LocalStorage, usando grade oficial:', e);
    }
    // Return the fresh official CIn/UFPE 14 subjects state
    return INITIAL_STUDY_STATE;
  },

  resetToOfficialCurriculum(): AppStudyState {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(INITIAL_STUDY_STATE));
    } catch (e) {
      console.error(e);
    }
    return INITIAL_STUDY_STATE;
  },

  saveState(state: AppStudyState): void {
    try {
      if (!state || !Array.isArray(state.subjects) || !Array.isArray(state.lessons)) {
        return;
      }
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (e) {
      console.error('Erro ao salvar no LocalStorage:', e);
    }
  },

  async syncWithCloud(state: AppStudyState): Promise<{ success: boolean; message: string; updatedAt?: string }> {
    try {
      const sanitized = sanitizeStudyState(state);
      const response = await fetch(`/api/sync/${encodeURIComponent(sanitized.syncKey || 'cin-ufpe-deep-learning-2026')}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ data: sanitized, lastSyncedAt: sanitized.lastSyncedAt }),
      });

      if (response.status === 409) {
        return {
          success: false,
          message: 'Existe uma versão mais recente na nuvem (de outro dispositivo). Recarregue a página para buscá-la antes de sincronizar de novo, para não sobrescrevê-la.',
        };
      }

      if (!response.ok) {
        throw new Error(`Servidor respondeu com status ${response.status}`);
      }

      const resData = await response.json();
      return {
        success: true,
        message: 'Sincronizado na nuvem com sucesso!',
        updatedAt: resData.updatedAt,
      };
    } catch (err: any) {
      return {
        success: false,
        message: 'Modo Offline: Dados salvos localmente. Sincronização em nuvem pendente.',
      };
    }
  },

  async fetchFromCloud(syncKey: string = 'cin-ufpe-deep-learning-2026'): Promise<{ success: boolean; data?: AppStudyState; message: string; updatedAt?: string }> {
    try {
      const response = await fetch(`/api/sync/${encodeURIComponent(syncKey)}`);
      if (!response.ok) {
        if (response.status === 404) {
          return { success: false, message: 'Nenhum backup em nuvem encontrado.' };
        }
        throw new Error(`Status ${response.status}`);
      }
      const resData = await response.json();
      if (resData.data && typeof resData.data === 'object') {
        const sanitized = sanitizeStudyState(resData.data);
        if (sanitized.subjects.length >= 10 && sanitized.lessons.length > 0) {
          return {
            success: true,
            data: sanitized,
            updatedAt: resData.updatedAt,
            message: 'Dados recuperados da nuvem!',
          };
        }
      }
      return { success: false, message: 'Formato inválido retornado.' };
    } catch (err: any) {
      return { success: false, message: 'Não foi possível buscar da nuvem.' };
    }
  },

  exportBackupJson(state: AppStudyState): void {
    const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `backup-aulas-materias-${new Date().toISOString().split('T')[0]}.json`;
    a.click();
    URL.revokeObjectURL(url);
  },

  importBackupJson(file: File): Promise<AppStudyState> {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = (e) => {
        try {
          const parsed = JSON.parse(e.target?.result as string);
          if (!parsed.subjects || !parsed.lessons) {
            throw new Error('Arquivo de backup inválido: campos subjects ou lessons ausentes');
          }
          resolve({
            ...INITIAL_STUDY_STATE,
            ...parsed,
          });
        } catch (err) {
          reject(err);
        }
      };
      reader.onerror = () => reject(new Error('Erro ao ler arquivo'));
      reader.readAsText(file);
    });
  },
};
