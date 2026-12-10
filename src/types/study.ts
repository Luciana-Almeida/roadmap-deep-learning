export type KnowledgeLevel = 'iniciante' | 'intermediario' | 'avancado';

export interface LessonVideo {
  id: string;
  title: string;
  url: string;
  watched: boolean;
  duration?: string;
  channel?: string;
  notes?: string;
}

export interface LessonActivity {
  id: string;
  title: string;
  completed: boolean;
  notes?: string;
  estimatedMinutes?: number;
}

export interface LessonExercise {
  id: string;
  title: string;
  difficulty: KnowledgeLevel;
  solved: boolean;
  description?: string;
  promptOrCode?: string;
  objective?: string;
  suggestedByAI?: boolean;
}

export interface Lesson {
  id: string;
  subjectId: string;
  title: string; // Ex: Aula 1: Fundamentos de Vetorização
  specificTopic: string; // Ex: Representação vetorial de petições e similaridade cosseno
  orderIndex: number;
  date?: string;
  status: 'a_assistir' | 'em_andamento' | 'concluida';
  videos: LessonVideo[];
  activities: LessonActivity[];
  exercises: LessonExercise[];
  notebookLmNotes?: string;
  bookReferences?: string;
  generalNotes?: string;
  docLink?: string;
  statusManuallySet?: boolean;
}

export interface Subject {
  id: string;
  name: string;
  code?: string;
  instructor?: string;
  description: string;
  color: string;
  iconName?: string;
  defaultBookReferences?: string;
  notebookLmUrl?: string;
}

export interface AppStudyState {
  version: number;
  subjects: Subject[];
  lessons: Lesson[];
  activeSubjectId: string | 'all';
  selectedLessonId: string | null;
  userKnowledgeLevel: KnowledgeLevel;
  syncKey: string;
  lastSyncedAt?: string;
  roadmapProgress?: Record<string, 'pending' | 'in_progress' | 'completed'>;
  roadmapSubtopicProgress?: Record<string, boolean>;
  legalProjectsProgress?: Record<string, 'pending' | 'in_progress' | 'completed'>;
  legalProjectStepsProgress?: Record<string, boolean>;
  schedule?: ScheduleSession[];
  errorLogs?: ErrorLogEntry[];
  activeAccount?: WorkspaceAccountType;
  tabletSplitMode?: boolean;
}

export type WorkspaceAccountType = 'accountA' | 'accountB';

export interface ScheduleSession {
  id: string;
  title: string;
  date: string; // YYYY-MM-DD
  startTime?: string; // HH:mm
  endTime?: string; // HH:mm
  completed: boolean;
  subjectId?: string;
  lessonId?: string;
  exerciseId?: string;
  topic?: string;
  notes?: string;
  category?: 'micro_20min' | 'theory_implementation' | 'weekend_project' | 'weekly_review' | 'aula' | 'exercicio' | 'estudo';
  time?: string;
  durationMinutes?: number;
  targetAccount?: WorkspaceAccountType;
  projectId?: string;
  roadmapNodeId?: string;
  roadmapSubtopicIds?: string[];
}

export interface ErrorLogEntry {
  id: string;
  date: string;
  whatBroke: string;
  timeSpentMinutes: number;
  rootCause: string;
  solution: string;
  relatedProject?: string;
  account: WorkspaceAccountType;
}

