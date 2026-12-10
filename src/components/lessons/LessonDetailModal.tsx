import React, { useState } from 'react';
import {
  X,
  Video,
  Play,
  CheckCircle2,
  Circle,
  Plus,
  Trash2,
  Sparkles,
  BookOpen,
  FileText,
  ExternalLink,
  CheckSquare,
  Square,
  AlertCircle,
  Copy,
  ChevronRight,
  Brain,
  Layers,
  Calendar,
  Clock,
  CalendarCheck,
  Download,
  AlertTriangle,
} from 'lucide-react';
import { Lesson, Subject, LessonVideo, LessonActivity, LessonExercise, KnowledgeLevel, ScheduleSession } from '../../types/study';
import { YouTubePlayerModal } from './YouTubePlayerModal';
import { openGoogleCalendarEvent, downloadIcsFile } from '../../utils/calendarHelper';
import { googleDocsService } from '../../services/googleDocsService';
import { googleCalendarService } from '../../services/googleCalendarService';
import { googleTasksService } from '../../services/googleTasksService';

// Derives the lesson's effective status from its videos/activities/exercises progress.
// Mirrors the same manual-override-wins pattern already used for roadmap nodes and legal projects.
function deriveLessonStatus(lesson: Lesson): Lesson['status'] {
  const videos = lesson.videos || [];
  const activities = lesson.activities || [];
  const exercises = lesson.exercises || [];
  const total = videos.length + activities.length + exercises.length;
  if (total === 0) return 'a_assistir';

  const done =
    videos.filter((v) => v.watched).length +
    activities.filter((a) => a.completed).length +
    exercises.filter((ex) => ex.solved).length;

  if (done === 0) return 'a_assistir';
  if (done === total) return 'concluida';
  return 'em_andamento';
}

function withDerivedStatus(lesson: Lesson): Lesson {
  if (lesson.statusManuallySet) return lesson;
  return { ...lesson, status: deriveLessonStatus(lesson) };
}

interface Props {
  lesson: Lesson;
  subject?: Subject;
  isOpen: boolean;
  onClose: () => void;
  onUpdateLesson: (updated: Lesson) => void;
  onDeleteLesson: (lessonId: string) => void;
  userKnowledgeLevel?: KnowledgeLevel;
  schedule?: ScheduleSession[];
  onUpdateSchedule?: (newSchedule: ScheduleSession[]) => void;
  initialTab?: 'videos' | 'activities' | 'exercises' | 'references' | 'schedule';
}

export const LessonDetailModal: React.FC<Props> = ({
  lesson,
  subject,
  isOpen,
  onClose,
  onUpdateLesson,
  onDeleteLesson,
  userKnowledgeLevel = 'intermediario',
  schedule = [],
  onUpdateSchedule,
  initialTab = 'videos',
}) => {
  const [activeTab, setActiveTab] = useState<'videos' | 'activities' | 'exercises' | 'references' | 'schedule'>(initialTab);

  // Video adding state
  const [newVideoTitle, setNewVideoTitle] = useState('');
  const [newVideoUrl, setNewVideoUrl] = useState('');
  const [playingVideo, setPlayingVideo] = useState<LessonVideo | null>(null);

  // Activity adding state
  const [newActivityTitle, setNewActivityTitle] = useState('');

  // AI video suggestion state
  const [isSuggestingVideo, setIsSuggestingVideo] = useState(false);
  const [suggestedVideos, setSuggestedVideos] = useState<LessonVideo[]>([]);
  const [suggestVideoError, setSuggestVideoError] = useState<string | null>(null);

  // AI topic checklist suggestion state
  const [isSuggestingTopics, setIsSuggestingTopics] = useState(false);
  const [suggestedTopics, setSuggestedTopics] = useState<LessonActivity[]>([]);
  const [suggestTopicsError, setSuggestTopicsError] = useState<string | null>(null);

  // Manual exercise adding state
  const [showManualExerciseForm, setShowManualExerciseForm] = useState(false);
  const [manualTitle, setManualTitle] = useState('');
  const [manualDifficulty, setManualDifficulty] = useState<KnowledgeLevel>(userKnowledgeLevel);
  const [manualDescription, setManualDescription] = useState('');
  const [manualCode, setManualCode] = useState('');

  // Schedule Session State
  const [schedDate, setSchedDate] = useState(() => new Date().toISOString().split('T')[0]);
  const [schedStartTime, setSchedStartTime] = useState('19:00');
  const [schedEndTime, setSchedEndTime] = useState('21:00');
  const [schedFocus, setSchedFocus] = useState('');

  // AI Suggestion State
  const [suggestLevel, setSuggestLevel] = useState<KnowledgeLevel>(userKnowledgeLevel);
  const [suggestNotebookLm, setSuggestNotebookLm] = useState(lesson.notebookLmNotes || '');
  const [suggestBooks, setSuggestBooks] = useState(lesson.bookReferences || subject?.defaultBookReferences || '');
  const [isGenerating, setIsGenerating] = useState(false);
  const [suggestedExercises, setSuggestedExercises] = useState<LessonExercise[]>([]);
  const [suggestError, setSuggestError] = useState<string | null>(null);
  const [suggestFallbackNotice, setSuggestFallbackNotice] = useState<string | null>(null);
  const [copiedNotebookPrompt, setCopiedNotebookPrompt] = useState(false);

  // References editing state
  const [notebookLmNotes, setNotebookLmNotes] = useState(lesson.notebookLmNotes || '');
  const [bookReferences, setBookReferences] = useState(
    lesson.bookReferences || subject?.defaultBookReferences || ''
  );
  const [generalNotes, setGeneralNotes] = useState(lesson.generalNotes || '');
  const [docLink, setDocLink] = useState(lesson.docLink || '');

  // Google Workspace direct action state
  const [isCreatingDoc, setIsCreatingDoc] = useState(false);
  const [googleDocFeedback, setGoogleDocFeedback] = useState<string | null>(null);
  const [isExportingToTasks, setIsExportingToTasks] = useState(false);
  const [tasksFeedback, setTasksFeedback] = useState<string | null>(null);
  const [calendarSyncSuccess, setCalendarSyncSuccess] = useState(false);

  if (!isOpen) return null;

  // Applies the auto-derived status (unless manually overridden) before persisting any lesson change.
  const updateLesson = (updated: Lesson) => onUpdateLesson(withDerivedStatus(updated));

  // Status handler — clicking the already-active status reverts to automatic (derived from progress)
  const handleStatusChange = (status: Lesson['status']) => {
    const effectiveCurrent = lesson.statusManuallySet ? lesson.status : deriveLessonStatus(lesson);
    if (status === effectiveCurrent) {
      onUpdateLesson(withDerivedStatus({ ...lesson, statusManuallySet: false }));
    } else {
      onUpdateLesson({ ...lesson, status, statusManuallySet: true });
    }
  };

  // Video handlers
  const handleAddVideo = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newVideoUrl.trim()) return;

    const newVideo: LessonVideo = {
      id: `v_${Date.now()}`,
      title: newVideoTitle.trim() || 'Vídeo da Aula',
      url: newVideoUrl.trim(),
      watched: false,
    };

    updateLesson({
      ...lesson,
      videos: [...lesson.videos, newVideo],
    });

    setNewVideoTitle('');
    setNewVideoUrl('');
  };

  const handleToggleVideoWatched = (videoId: string) => {
    const updatedVideos = lesson.videos.map((v) =>
      v.id === videoId ? { ...v, watched: !v.watched } : v
    );
    updateLesson({ ...lesson, videos: updatedVideos });
  };

  const handleDeleteVideo = (videoId: string) => {
    const updatedVideos = lesson.videos.filter((v) => v.id !== videoId);
    updateLesson({ ...lesson, videos: updatedVideos });
  };

  // AI video suggestion handler — real YouTube search, not a Gemini-invented link
  const handleSuggestVideo = async () => {
    setIsSuggestingVideo(true);
    setSuggestVideoError(null);
    try {
      const response = await fetch('/api/suggest-video', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ query: `${lesson.title} ${lesson.specificTopic}` }),
      });

      if (!response.ok) {
        const errData = await response.json().catch(() => ({}));
        throw new Error(errData.details || errData.error || `Erro ao buscar vídeo: status ${response.status}`);
      }

      const data = await response.json();
      if (data.videos && Array.isArray(data.videos)) {
        const mapped: LessonVideo[] = data.videos.map((item: any, idx: number) => ({
          id: `ai_v_${Date.now()}_${idx}`,
          title: item.title,
          url: item.url,
          channel: item.channel,
          watched: false,
        }));
        setSuggestedVideos(mapped);
      } else {
        throw new Error('Nenhum vídeo retornado');
      }
    } catch (err: any) {
      console.error(err);
      setSuggestVideoError(err.message || 'Não foi possível buscar vídeos agora.');
    } finally {
      setIsSuggestingVideo(false);
    }
  };

  const handleAddSuggestedVideoToLesson = (video: LessonVideo) => {
    updateLesson({
      ...lesson,
      videos: [...lesson.videos, video],
    });
    setSuggestedVideos(suggestedVideos.filter((v) => v.id !== video.id));
  };

  const handleAddAllSuggestedVideos = () => {
    updateLesson({
      ...lesson,
      videos: [...lesson.videos, ...suggestedVideos],
    });
    setSuggestedVideos([]);
  };

  // Activity handlers
  const handleAddActivity = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newActivityTitle.trim()) return;

    const newActivity: LessonActivity = {
      id: `act_${Date.now()}`,
      title: newActivityTitle.trim(),
      completed: false,
    };

    updateLesson({
      ...lesson,
      activities: [...lesson.activities, newActivity],
    });

    setNewActivityTitle('');
  };

  const handleToggleActivity = (activityId: string) => {
    const updated = lesson.activities.map((a) =>
      a.id === activityId ? { ...a, completed: !a.completed } : a
    );
    updateLesson({ ...lesson, activities: updated });
  };

  const handleDeleteActivity = (activityId: string) => {
    const updated = lesson.activities.filter((a) => a.id !== activityId);
    updateLesson({ ...lesson, activities: updated });
  };

  // AI topic checklist suggestion handler — lists what to study, doesn't generate the content
  const handleSuggestTopics = async () => {
    setIsSuggestingTopics(true);
    setSuggestTopicsError(null);
    try {
      const response = await fetch('/api/suggest-topics', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          subjectName: subject?.name,
          lessonTitle: lesson.title,
          specificTopic: lesson.specificTopic,
          userKnowledgeLevel: suggestLevel,
        }),
      });

      if (!response.ok) {
        throw new Error(`Erro ao consultar IA: status ${response.status}`);
      }

      const data = await response.json();
      if (data.topics && Array.isArray(data.topics)) {
        const mapped: LessonActivity[] = data.topics.map((title: string, idx: number) => ({
          id: `ai_topic_${Date.now()}_${idx}`,
          title,
          completed: false,
        }));
        setSuggestedTopics(mapped);
      } else {
        throw new Error('Nenhum tópico retornado');
      }
    } catch (err: any) {
      console.error(err);
      setSuggestTopicsError('Não foi possível gerar a lista de tópicos agora.');
    } finally {
      setIsSuggestingTopics(false);
    }
  };

  const handleAddSuggestedTopicToLesson = (topic: LessonActivity) => {
    updateLesson({
      ...lesson,
      activities: [...lesson.activities, topic],
    });
    setSuggestedTopics(suggestedTopics.filter((t) => t.id !== topic.id));
  };

  const handleAddAllSuggestedTopics = () => {
    updateLesson({
      ...lesson,
      activities: [...lesson.activities, ...suggestedTopics],
    });
    setSuggestedTopics([]);
  };

  // Exercise handlers
  const handleToggleExerciseSolved = (exerciseId: string) => {
    const updated = lesson.exercises.map((ex) =>
      ex.id === exerciseId ? { ...ex, solved: !ex.solved } : ex
    );
    updateLesson({ ...lesson, exercises: updated });
  };

  const handleDeleteExercise = (exerciseId: string) => {
    const updated = lesson.exercises.filter((ex) => ex.id !== exerciseId);
    updateLesson({ ...lesson, exercises: updated });
  };

  const handleAddManualExercise = (e: React.FormEvent) => {
    e.preventDefault();
    if (!manualTitle.trim()) return;

    const newEx: LessonExercise = {
      id: `ex_${Date.now()}`,
      title: manualTitle.trim(),
      difficulty: manualDifficulty,
      solved: false,
      description: manualDescription.trim() || undefined,
      promptOrCode: manualCode.trim() || undefined,
    };

    updateLesson({
      ...lesson,
      exercises: [...lesson.exercises, newEx],
    });

    setManualTitle('');
    setManualDescription('');
    setManualCode('');
    setShowManualExerciseForm(false);
  };

  // AI Suggestion Handler
  const handleGenerateAISuggestions = async () => {
    setIsGenerating(true);
    setSuggestError(null);
    setSuggestFallbackNotice(null);
    try {
      const response = await fetch('/api/suggest-exercises', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          subjectName: subject?.name,
          lessonTitle: lesson.title,
          specificTopic: lesson.specificTopic,
          userKnowledgeLevel: suggestLevel,
          notebookLmContent: suggestNotebookLm,
          bookReferences: suggestBooks,
        }),
      });

      if (!response.ok) {
        throw new Error(`Erro ao consultar IA: status ${response.status}`);
      }

      const data = await response.json();
      if (data.fallbackUsed) {
        setSuggestFallbackNotice(
          'Aviso de Cota: A chave primária gratuita atingiu o limite. Os desafios foram gerados utilizando a chave reserva (fallback) com consumo de créditos.'
        );
      }
      if (data.exercises && Array.isArray(data.exercises)) {
        const mapped: LessonExercise[] = data.exercises.map((item: any, idx: number) => ({
          id: `ai_ex_${Date.now()}_${idx}`,
          title: item.title,
          difficulty: item.difficulty || suggestLevel,
          solved: false,
          description: item.description,
          promptOrCode: item.promptOrCode,
          objective: item.objective,
          suggestedByAI: true,
        }));
        setSuggestedExercises(mapped);
      } else {
        throw new Error('Nenhum exercício retornado');
      }
    } catch (err: any) {
      console.error(err);
      setSuggestError('Não foi possível gerar sugestões agora. Verifique a conexão com o servidor.');
    } finally {
      setIsGenerating(false);
    }
  };

  const handleAddSuggestedExerciseToLesson = (ex: LessonExercise) => {
    updateLesson({
      ...lesson,
      exercises: [...lesson.exercises, ex],
    });
    setSuggestedExercises(suggestedExercises.filter((item) => item.id !== ex.id));
  };

  const handleAddAllSuggestedExercises = () => {
    updateLesson({
      ...lesson,
      exercises: [...lesson.exercises, ...suggestedExercises],
    });
    setSuggestedExercises([]);
  };

  // Save References Notes
  const handleSaveReferences = () => {
    updateLesson({
      ...lesson,
      notebookLmNotes: notebookLmNotes.trim() || undefined,
      bookReferences: bookReferences.trim() || undefined,
      generalNotes: generalNotes.trim() || undefined,
      docLink: docLink.trim() || undefined,
    });
  };

  const handleCreateGoogleDoc = async () => {
    setIsCreatingDoc(true);
    setGoogleDocFeedback(null);
    try {
      const doc = await googleDocsService.createStudySummaryDoc({
        subjectTitle: subject?.name || 'Deep Learning CIn/UFPE',
        lessonTitle: lesson.title,
        topic: lesson.specificTopic,
        notes: generalNotes,
        notebookLmNotes: notebookLmNotes,
      });
      setDocLink(doc.docUrl);
      updateLesson({
        ...lesson,
        docLink: doc.docUrl,
        notebookLmNotes: notebookLmNotes.trim() || undefined,
        bookReferences: bookReferences.trim() || undefined,
        generalNotes: generalNotes.trim() || undefined,
      });
      setGoogleDocFeedback('Documento Google Docs criado com sucesso!');
      window.open(doc.docUrl, '_blank', 'noopener,noreferrer');
    } catch (err: any) {
      setGoogleDocFeedback(`Erro: ${err.message}`);
    } finally {
      setIsCreatingDoc(false);
    }
  };

  const handleExportLessonToGoogleTasks = async () => {
    setIsExportingToTasks(true);
    setTasksFeedback(null);
    try {
      const listId = await googleTasksService.getOrCreateStudyTaskList();
      let count = 0;
      for (const act of lesson.activities.filter((a) => !a.completed)) {
        await googleTasksService.createTask(listId, {
          title: `[Atividade] ${act.title}`,
          notes: `Aula: ${lesson.title}\nDisciplina: ${subject?.name || ''}`,
        });
        count++;
      }
      for (const ex of lesson.exercises.filter((e) => !e.solved)) {
        await googleTasksService.createTask(listId, {
          title: `[Exercício] ${ex.title}`,
          notes: `Aula: ${lesson.title}\nNível: ${ex.difficulty}\nObjetivo: ${ex.objective || ''}`,
        });
        count++;
      }
      setTasksFeedback(`${count} itens exportados para o Google Tasks!`);
      setTimeout(() => setTasksFeedback(null), 3500);
    } catch (err: any) {
      setTasksFeedback(`Erro: ${err.message}`);
    } finally {
      setIsExportingToTasks(false);
    }
  };

  const copyNotebookLMPrompt = () => {
    const textToCopy = `Tema da Aula: ${lesson.title} - ${lesson.specificTopic}\nMatéria: ${subject?.name || ''}\nPor favor, forneça um resumo executivo dos pontos-chave, conceitos fundamentais e possíveis casos práticos de acordo com os materiais carregados.`;
    navigator.clipboard.writeText(textToCopy);
    setCopiedNotebookPrompt(true);
    setTimeout(() => setCopiedNotebookPrompt(false), 2000);
  };

  const videos = lesson.videos || [];
  const activities = lesson.activities || [];
  const exercises = lesson.exercises || [];

  const videosWatchedCount = videos.filter((v) => v.watched).length;
  const activitiesDoneCount = activities.filter((a) => a.completed).length;
  const exercisesSolvedCount = exercises.filter((e) => e.solved).length;
  const lessonSessions = (schedule || []).filter((s) => s.lessonId === lesson.id);

  const handleScheduleSession = (openCalendar = true) => {
    if (!onUpdateSchedule) return;
    const title = schedFocus.trim()
      ? `${lesson.title} - ${schedFocus.trim()}`
      : `Estudo: ${lesson.title}`;

    const detailedDescription = [
      subject ? `Matéria: ${subject.name} (${subject.code || ''})` : '',
      subject?.instructor ? `Docente: ${subject.instructor}` : '',
      `Aula: ${lesson.title}`,
      `Tema Específico: ${lesson.specificTopic}`,
      schedFocus ? `Foco / Exercício: ${schedFocus}` : '',
    ]
      .filter(Boolean)
      .join('\n');

    const newSession: ScheduleSession = {
      id: `sched_${Date.now()}`,
      title,
      subjectId: subject?.id,
      lessonId: lesson.id,
      topic: schedFocus.trim() || lesson.specificTopic,
      date: schedDate,
      startTime: schedStartTime,
      endTime: schedEndTime,
      completed: false,
      notes: schedFocus.trim() || undefined,
    };

    onUpdateSchedule([newSession, ...(schedule || [])]);

    if (openCalendar) {
      // First attempt real Google Calendar API sync
      googleCalendarService
        .syncStudySession(newSession)
        .then(() => {
          setCalendarSyncSuccess(true);
          setTimeout(() => setCalendarSyncSuccess(false), 3500);
        })
        .catch(() => {
          // Fallback to web calendar url intent
          openGoogleCalendarEvent({
            title,
            description: detailedDescription,
            date: schedDate,
            startTime: schedStartTime,
            endTime: schedEndTime,
            location: 'CIn / UFPE - Estudos Deep Learning',
          });
        });
    }

    setSchedFocus('');
  };

  const handleToggleSessionComplete = (sessionId: string) => {
    if (!onUpdateSchedule || !schedule) return;
    onUpdateSchedule(
      schedule.map((s) => (s.id === sessionId ? { ...s, completed: !s.completed } : s))
    );
  };

  const handleDeleteSession = (sessionId: string) => {
    if (!onUpdateSchedule || !schedule) return;
    onUpdateSchedule(schedule.filter((s) => s.id !== sessionId));
  };

  return (
    <>
      <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/40 p-2 sm:p-4 overflow-y-auto font-sans">
        <div className="w-full max-w-4xl rounded bg-white shadow-md text-[#1d2939] flex flex-col max-h-[92vh] overflow-hidden">
          {/* Header */}
          <div className="px-5 py-4 border-b border-[#f2f4f7] flex flex-col sm:flex-row sm:items-center justify-between gap-3 shrink-0">
            <div className="min-w-0">
              <div className="flex items-center gap-2 mb-1 flex-wrap">
                {subject && (
                  <span className="px-2.5 py-0.5 rounded text-xs font-semibold bg-[#e8eef5] text-[#4a6b94]">
                    {subject.name} {subject.code ? `(${subject.code})` : ''}
                  </span>
                )}
                {lesson.date && (
                  <span className="flex items-center gap-1 text-xs text-[#667085]">
                    <Calendar className="w-3 h-3 text-[#98a2b3]" />
                    {lesson.date}
                  </span>
                )}
              </div>
              <h2 className="font-heading text-xl font-semibold text-[#101828] leading-tight">
                {lesson.title}
              </h2>
              <p className="text-xs sm:text-sm text-[#475467] mt-0.5">
                <span className="text-[#667085] font-medium">Tema Específico:</span>{' '}
                {lesson.specificTopic}
              </p>
            </div>

            <div className="flex items-center gap-3 shrink-0">
              {/* Status Selector */}
              <div className="flex flex-col items-end gap-1">
                <div
                  className="flex items-center bg-[#e4e7ec] rounded p-0.5 text-xs"
                  title="Clique no status já ativo para voltar ao modo automático (deriva de vídeos, atividades e exercícios)"
                >
                <button
                  type="button"
                  onClick={() => handleStatusChange('a_assistir')}
                  className={`px-2.5 py-1 rounded font-heading font-semibold transition ${
                    lesson.status === 'a_assistir'
                      ? 'bg-white text-[#101828] shadow-xs'
                      : 'text-[#475467] hover:text-[#101828]'
                  }`}
                >
                  A Assistir
                </button>
                <button
                  type="button"
                  onClick={() => handleStatusChange('em_andamento')}
                  className={`px-2.5 py-1 rounded font-heading font-semibold transition ${
                    lesson.status === 'em_andamento'
                      ? 'bg-white text-[#101828] shadow-xs'
                      : 'text-[#475467] hover:text-[#101828]'
                  }`}
                >
                  Em Andamento
                </button>
                <button
                  type="button"
                  onClick={() => handleStatusChange('concluida')}
                  className={`px-2.5 py-1 rounded font-heading font-semibold transition ${
                    lesson.status === 'concluida'
                      ? 'bg-white text-[#101828] shadow-xs'
                      : 'text-[#475467] hover:text-[#101828]'
                  }`}
                >
                  Concluída
                </button>
                </div>
                <span className="text-[10px] text-[#98a2b3]">
                  {lesson.statusManuallySet ? 'Definido manualmente' : 'Automático (por progresso)'}
                </span>
              </div>

              <button
                onClick={onClose}
                className="p-1.5 rounded text-[#98a2b3] hover:text-[#101828] hover:bg-[#f2f4f7] transition"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
          </div>

          {/* Navigation Sub-Tabs */}
          <div className="flex items-center px-5 border-b border-[#f2f4f7] bg-white overflow-x-auto text-xs shrink-0 gap-1">
            <button
              onClick={() => setActiveTab('videos')}
              className={`flex items-center gap-2 py-3 px-3 border-b-2 font-heading transition whitespace-nowrap ${
                activeTab === 'videos'
                  ? 'border-[#101828] text-[#101828] font-semibold'
                  : 'border-transparent text-[#667085] hover:text-[#101828]'
              }`}
            >
              <Video className="w-4 h-4 text-[#4a6b94]" />
              <span>Vídeos & Aulas ({videosWatchedCount}/{videos.length})</span>
            </button>
            <button
              onClick={() => setActiveTab('activities')}
              className={`flex items-center gap-2 py-3 px-3 border-b-2 font-heading transition whitespace-nowrap ${
                activeTab === 'activities'
                  ? 'border-[#101828] text-[#101828] font-semibold'
                  : 'border-transparent text-[#667085] hover:text-[#101828]'
              }`}
            >
              <CheckSquare className="w-4 h-4 text-[#4a6b94]" />
              <span>Atividades a Fazer ({activitiesDoneCount}/{activities.length})</span>
            </button>
            <button
              onClick={() => setActiveTab('exercises')}
              className={`flex items-center gap-2 py-3 px-3 border-b-2 font-heading transition whitespace-nowrap ${
                activeTab === 'exercises'
                  ? 'border-[#101828] text-[#101828] font-semibold'
                  : 'border-transparent text-[#667085] hover:text-[#101828]'
              }`}
            >
              <Brain className="w-4 h-4 text-[#4a6b94]" />
              <span>Exercícios & Desafios ({exercisesSolvedCount}/{exercises.length})</span>
            </button>
            <button
              onClick={() => setActiveTab('references')}
              className={`flex items-center gap-2 py-3 px-3 border-b-2 font-heading transition whitespace-nowrap ${
                activeTab === 'references'
                  ? 'border-[#101828] text-[#101828] font-semibold'
                  : 'border-transparent text-[#667085] hover:text-[#101828]'
              }`}
            >
              <BookOpen className="w-4 h-4 text-[#4a6b94]" />
              <span>NotebookLM & Livros</span>
            </button>
            <button
              onClick={() => setActiveTab('schedule')}
              className={`flex items-center gap-2 py-3 px-3 border-b-2 font-heading transition whitespace-nowrap ${
                activeTab === 'schedule'
                  ? 'border-[#101828] text-[#101828] font-semibold'
                  : 'border-transparent text-[#667085] hover:text-[#101828]'
              }`}
            >
              <CalendarCheck className="w-4 h-4 text-[#4a6b94]" />
              <span>Agendar & Google Agenda ({lessonSessions.length})</span>
            </button>
          </div>

          {/* Content Area */}
          <div className="p-5 overflow-y-auto space-y-5 flex-1">
            {/* TAB 1: VÍDEOS & AULAS */}
            {activeTab === 'videos' && (
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <div>
                    <h3 className="font-heading text-sm font-semibold text-[#101828] flex items-center gap-2">
                      <Video className="w-4 h-4 text-[#4a6b94]" />
                      Vídeos e Aulas para Assistir
                    </h3>
                    <p className="text-xs text-[#667085] mt-0.5">
                      Links de vídeos do YouTube ou materiais audiovisuais sobre este tema.
                    </p>
                  </div>
                </div>

                {/* AI Video Suggestion Box — real YouTube search, not a Gemini-invented link */}
                <div className="p-4 sm:p-5 rounded bg-[#f8f9fa] border border-[#eaecf0] space-y-3">
                  <div className="flex items-center gap-2 text-[#4a6b94] font-heading font-semibold text-sm">
                    <Sparkles className="w-4 h-4 text-[#4a6b94]" />
                    <span>Sugerir Vídeo com IA</span>
                  </div>

                  <p className="text-xs text-[#475467] leading-relaxed">
                    Busca vídeos reais no YouTube sobre <strong className="text-[#101828]">"{lesson.title}"</strong> ({lesson.specificTopic}) para dar um bom start antes de você estudar pelos livros.
                  </p>

                  <div className="flex items-center justify-between pt-1">
                    <span className="text-[11px] text-[#667085]">
                      Retorna até 5 vídeos para você escolher.
                    </span>
                    <button
                      type="button"
                      disabled={isSuggestingVideo}
                      onClick={handleSuggestVideo}
                      className="ds-btn-primary py-2 px-3.5 text-xs flex items-center gap-2"
                    >
                      {isSuggestingVideo ? (
                        <>
                          <div className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                          <span>Buscando Vídeos...</span>
                        </>
                      ) : (
                        <>
                          <Sparkles className="w-3.5 h-3.5" />
                          <span>Sugerir Vídeo</span>
                        </>
                      )}
                    </button>
                  </div>

                  {suggestVideoError && (
                    <div className="p-3 rounded bg-[#fef3f2] border border-[#fecdca] text-[#b42318] text-xs flex items-center gap-2">
                      <AlertCircle className="w-4 h-4 shrink-0" />
                      <span>{suggestVideoError}</span>
                    </div>
                  )}

                  {suggestedVideos.length > 0 && (
                    <div className="mt-4 pt-3 border-t border-[#eaecf0] space-y-3">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-heading font-semibold text-[#101828]">
                          Vídeos Encontrados ({suggestedVideos.length}):
                        </span>
                        <button
                          type="button"
                          onClick={handleAddAllSuggestedVideos}
                          className="ds-btn-secondary py-1 px-2.5 text-[11px]"
                        >
                          Adicionar Todos
                        </button>
                      </div>

                      <div className="space-y-2">
                        {suggestedVideos.map((sv) => (
                          <div
                            key={sv.id}
                            className="p-3 rounded bg-white border border-[#eaecf0] flex items-center justify-between gap-3"
                          >
                            <div className="min-w-0">
                              <h4 className="text-xs font-heading font-semibold text-[#101828] truncate">{sv.title}</h4>
                              <p className="text-[11px] text-[#667085] truncate">{sv.channel}</p>
                            </div>
                            <button
                              type="button"
                              onClick={() => handleAddSuggestedVideoToLesson(sv)}
                              className="ds-btn-primary py-1.5 px-2.5 text-xs shrink-0 flex items-center gap-1"
                            >
                              <Plus className="w-3.5 h-3.5" />
                              <span>Adicionar</span>
                            </button>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>

                {/* Video list */}
                {videos.length === 0 ? (
                  <div className="p-6 rounded border border-dashed border-[#eaecf0] text-center text-[#667085] text-xs bg-[#f8f9fa]">
                    Nenhum vídeo cadastrado para esta aula ainda. Adicione o link abaixo!
                  </div>
                ) : (
                  <div className="space-y-2">
                    {videos.map((v) => (
                      <div
                        key={v.id}
                        className={`p-3 rounded border transition flex items-center justify-between gap-3 ${
                          v.watched
                            ? 'bg-[#f8f9fa] border-[#eaecf0] text-[#98a2b3]'
                            : 'bg-white border-[#eaecf0] text-[#1d2939] hover:border-[#d0d5dd]'
                        }`}
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <button
                            type="button"
                            onClick={() => handleToggleVideoWatched(v.id)}
                            className="text-[#98a2b3] hover:text-[#039855] transition shrink-0"
                            title={v.watched ? 'Marcar como não assistido' : 'Marcar como assistido'}
                          >
                            {v.watched ? (
                              <CheckCircle2 className="w-5 h-5 text-[#039855]" />
                            ) : (
                              <Circle className="w-5 h-5" />
                            )}
                          </button>
                          <div className="min-w-0">
                            <h4
                              className={`text-xs sm:text-sm font-medium truncate ${
                                v.watched ? 'line-through text-[#98a2b3]' : 'text-[#101828]'
                              }`}
                            >
                              {v.title}
                            </h4>
                            <div className="flex items-center gap-2 text-[11px] text-[#667085] mt-0.5">
                              {v.channel && <span>{v.channel}</span>}
                              {v.duration && <span>· {v.duration}</span>}
                              <span className="truncate max-w-[200px] text-[#98a2b3]">{v.url}</span>
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          <button
                            type="button"
                            onClick={() => setPlayingVideo(v)}
                            className="ds-btn-secondary py-1 px-2.5 text-xs flex items-center gap-1.5"
                          >
                            <Play className="w-3.5 h-3.5 fill-current text-[#4a6b94]" />
                            <span>Assistir</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteVideo(v.id)}
                            className="p-1.5 rounded text-[#98a2b3] hover:text-[#d92d20] hover:bg-[#fee4e2] transition"
                            title="Remover vídeo"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                {/* Add Video Form */}
                <form
                  onSubmit={handleAddVideo}
                  className="p-4 rounded bg-[#f8f9fa] border border-[#eaecf0] space-y-3"
                >
                  <h4 className="font-heading text-xs font-semibold text-[#101828] flex items-center gap-1.5">
                    <Plus className="w-3.5 h-3.5 text-[#4a6b94]" />
                    Adicionar Novo Vídeo ou Link de Aula
                  </h4>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                    <input
                      type="text"
                      placeholder="Título / Identificação do vídeo"
                      value={newVideoTitle}
                      onChange={(e) => setNewVideoTitle(e.target.value)}
                      className="ds-input"
                    />
                    <input
                      type="url"
                      required
                      placeholder="URL do YouTube ou link do vídeo"
                      value={newVideoUrl}
                      onChange={(e) => setNewVideoUrl(e.target.value)}
                      className="ds-input"
                    />
                  </div>
                  <div className="flex justify-end">
                    <button
                      type="submit"
                      className="ds-btn-primary py-1.5 px-3 text-xs flex items-center gap-1.5"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      Adicionar Vídeo
                    </button>
                  </div>
                </form>
              </div>
            )}

            {/* TAB 2: ATIVIDADES A FAZER */}
            {activeTab === 'activities' && (
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <div>
                    <h3 className="font-heading text-sm font-semibold text-[#101828] flex items-center gap-2">
                      <CheckSquare className="w-4 h-4 text-[#4a6b94]" />
                      Atividades que Quero Fazer nesta Aula
                    </h3>
                    <p className="text-xs text-[#667085] mt-0.5">
                      Checklist das ações práticas, leitura e tarefas que você definiu para fixar esta aula.
                    </p>
                  </div>
                </div>

                {/* AI Topic Checklist Box — lists what to study, doesn't generate the content itself */}
                <div className="p-4 sm:p-5 rounded bg-[#f8f9fa] border border-[#eaecf0] space-y-3">
                  <div className="flex items-center gap-2 text-[#4a6b94] font-heading font-semibold text-sm">
                    <Sparkles className="w-4 h-4 text-[#4a6b94]" />
                    <span>Sugerir Tópicos a Estudar com IA</span>
                  </div>

                  <p className="text-xs text-[#475467] leading-relaxed">
                    Gera uma lista curta dos conceitos que você precisa estudar em <strong className="text-[#101828]">"{lesson.title}"</strong> — sem gerar o conteúdo em si, você busca cada um nos seus livros e no NotebookLM.
                  </p>

                  <div className="flex items-center justify-between pt-1">
                    <span className="text-[11px] text-[#667085]">
                      Gera de 4 a 8 tópicos como checklist de estudo.
                    </span>
                    <button
                      type="button"
                      disabled={isSuggestingTopics}
                      onClick={handleSuggestTopics}
                      className="ds-btn-primary py-2 px-3.5 text-xs flex items-center gap-2"
                    >
                      {isSuggestingTopics ? (
                        <>
                          <div className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                          <span>Gerando Lista...</span>
                        </>
                      ) : (
                        <>
                          <Sparkles className="w-3.5 h-3.5" />
                          <span>Sugerir Tópicos</span>
                        </>
                      )}
                    </button>
                  </div>

                  {suggestTopicsError && (
                    <div className="p-3 rounded bg-[#fef3f2] border border-[#fecdca] text-[#b42318] text-xs flex items-center gap-2">
                      <AlertCircle className="w-4 h-4 shrink-0" />
                      <span>{suggestTopicsError}</span>
                    </div>
                  )}

                  {suggestedTopics.length > 0 && (
                    <div className="mt-4 pt-3 border-t border-[#eaecf0] space-y-3">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-heading font-semibold text-[#101828]">
                          Tópicos Sugeridos ({suggestedTopics.length}):
                        </span>
                        <button
                          type="button"
                          onClick={handleAddAllSuggestedTopics}
                          className="ds-btn-secondary py-1 px-2.5 text-[11px]"
                        >
                          Adicionar Todos
                        </button>
                      </div>

                      <div className="space-y-2">
                        {suggestedTopics.map((topic) => (
                          <div
                            key={topic.id}
                            className="p-3 rounded bg-white border border-[#eaecf0] flex items-center justify-between gap-3"
                          >
                            <span className="text-xs font-medium text-[#101828]">{topic.title}</span>
                            <button
                              type="button"
                              onClick={() => handleAddSuggestedTopicToLesson(topic)}
                              className="ds-btn-primary py-1.5 px-2.5 text-xs shrink-0 flex items-center gap-1"
                            >
                              <Plus className="w-3.5 h-3.5" />
                              <span>Adicionar</span>
                            </button>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>

                <div className="flex items-center justify-between pt-1">
                  <span className="text-xs font-semibold text-[#344054]">Minhas Atividades</span>
                  {activities.length > 0 && (
                    <button
                      type="button"
                      onClick={handleExportLessonToGoogleTasks}
                      disabled={isExportingToTasks}
                      className="ds-btn-secondary text-[11px] py-1 px-2.5 flex items-center gap-1.5"
                      title="Exportar pendências desta aula para a sua lista no Google Tasks"
                    >
                      <CheckSquare className="w-3 h-3 text-[#4a6b94]" />
                      <span>{isExportingToTasks ? 'Exportando...' : 'Exportar para Google Tasks'}</span>
                    </button>
                  )}
                </div>

                {tasksFeedback && (
                  <div className="p-2 text-xs bg-[#edf3f8] text-[#1c2a3b] rounded border border-[#b3cce2]">
                    {tasksFeedback}
                  </div>
                )}

                {activities.length === 0 ? (
                  <div className="p-6 rounded border border-dashed border-[#eaecf0] text-center text-[#667085] text-xs bg-[#f8f9fa]">
                    Nenhum atividade cadastrada. Digite abaixo o que você quer fazer!
                  </div>
                ) : (
                  <div className="space-y-2">
                    {activities.map((a) => (
                      <div
                        key={a.id}
                        className={`p-3 rounded border transition flex items-center justify-between gap-3 ${
                          a.completed
                            ? 'bg-[#f8f9fa] border-[#eaecf0] text-[#98a2b3]'
                            : 'bg-white border-[#eaecf0] text-[#1d2939] hover:border-[#d0d5dd]'
                        }`}
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <button
                            type="button"
                            onClick={() => handleToggleActivity(a.id)}
                            className="text-[#98a2b3] hover:text-[#039855] transition shrink-0"
                          >
                            {a.completed ? (
                              <CheckSquare className="w-5 h-5 text-[#039855]" />
                            ) : (
                              <Square className="w-5 h-5" />
                            )}
                          </button>
                          <span
                            className={`text-xs sm:text-sm font-medium ${
                              a.completed ? 'line-through text-[#98a2b3]' : 'text-[#101828]'
                            }`}
                          >
                            {a.title}
                          </span>
                        </div>

                        <button
                          type="button"
                          onClick={() => handleDeleteActivity(a.id)}
                          className="p-1.5 rounded text-[#98a2b3] hover:text-[#d92d20] hover:bg-[#fee4e2] transition shrink-0"
                          title="Excluir atividade"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}

                {/* Add Activity Input */}
                <form onSubmit={handleAddActivity} className="flex gap-2">
                  <input
                    type="text"
                    required
                    placeholder="Digite uma atividade (ex: Fazer resumo de 1 página sobre a fórmula, testar script...)"
                    value={newActivityTitle}
                    onChange={(e) => setNewActivityTitle(e.target.value)}
                    className="ds-input flex-1"
                  />
                  <button
                    type="submit"
                    className="ds-btn-primary py-2 px-3 text-xs flex items-center gap-1.5 shrink-0"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Adicionar
                  </button>
                </form>
              </div>
            )}

            {/* TAB 3: EXERCÍCIOS & DESAFIOS */}
            {activeTab === 'exercises' && (
              <div className="space-y-6">
                {/* AI Suggestion Box */}
                <div className="p-4 sm:p-5 rounded bg-[#f8f9fa] border border-[#eaecf0] space-y-3">
                  <div className="flex items-center gap-2 text-[#4a6b94] font-heading font-semibold text-sm">
                    <Sparkles className="w-4 h-4 text-[#4a6b94]" />
                    <span>Sugerir Exercícios & Desafios Práticos com IA</span>
                  </div>

                  <p className="text-xs text-[#475467] leading-relaxed">
                    A IA vai calibrar desafios com código em Python/PyTorch para a aula <strong className="text-[#101828]">"{lesson.title}"</strong> ({lesson.specificTopic}), levando em consideração as referências dos livros e NotebookLM do cronograma.
                  </p>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                    <div>
                      <label className="block text-[#475467] font-medium mb-1">
                        Conteúdo / Notas do NotebookLM (Opcional):
                      </label>
                      <input
                        type="text"
                        placeholder="Ex: Cole citações ou termos chave do seu caderno..."
                        value={suggestNotebookLm}
                        onChange={(e) => setSuggestNotebookLm(e.target.value)}
                        className="ds-input"
                      />
                    </div>
                    <div>
                      <label className="block text-[#475467] font-medium mb-1">
                        Livros / Capítulos de Referência (Opcional):
                      </label>
                      <input
                        type="text"
                        placeholder="Ex: Jurafsky & Martin Cap. 6..."
                        value={suggestBooks}
                        onChange={(e) => setSuggestBooks(e.target.value)}
                        className="ds-input"
                      />
                    </div>
                  </div>

                  <div className="flex items-center justify-between pt-1">
                    <span className="text-[11px] text-[#667085]">
                      Gera 3 a 4 exercícios práticos prontos para incorporar à aula.
                    </span>
                    <button
                      type="button"
                      disabled={isGenerating}
                      onClick={handleGenerateAISuggestions}
                      className="ds-btn-primary py-2 px-3.5 text-xs flex items-center gap-2"
                    >
                      {isGenerating ? (
                        <>
                          <div className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                          <span>Gerando Desafios...</span>
                        </>
                      ) : (
                        <>
                          <Sparkles className="w-3.5 h-3.5" />
                          <span>Gerar Desafios da Aula</span>
                        </>
                      )}
                    </button>
                  </div>

                  {suggestError && (
                    <div className="p-3 rounded bg-[#fef3f2] border border-[#fecdca] text-[#b42318] text-xs flex items-center gap-2">
                      <AlertCircle className="w-4 h-4 shrink-0" />
                      <span>{suggestError}</span>
                    </div>
                  )}

                  {suggestFallbackNotice && (
                    <div className="p-3 rounded-lg bg-amber-500/15 border border-amber-500/30 text-amber-900 dark:text-amber-200 text-xs flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <AlertTriangle className="w-4 h-4 text-amber-500 shrink-0" />
                        <span>{suggestFallbackNotice}</span>
                      </div>
                      <button
                        type="button"
                        onClick={() => setSuggestFallbackNotice(null)}
                        className="text-amber-600 hover:text-amber-800 dark:text-amber-300 px-1.5 py-0.5 rounded text-xs shrink-0"
                      >
                        ✕
                      </button>
                    </div>
                  )}

                  {/* AI Output preview */}
                  {suggestedExercises.length > 0 && (
                    <div className="mt-4 pt-3 border-t border-[#eaecf0] space-y-3">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-heading font-semibold text-[#101828]">
                          Exercícios Sugeridos para seu Nível ({suggestedExercises.length}):
                        </span>
                        <button
                          type="button"
                          onClick={handleAddAllSuggestedExercises}
                          className="ds-btn-secondary py-1 px-2.5 text-[11px]"
                        >
                          Adicionar Todos à Aula
                        </button>
                      </div>

                      <div className="space-y-2.5">
                        {suggestedExercises.map((sug) => (
                          <div
                            key={sug.id}
                            className="p-3.5 rounded bg-white border border-[#eaecf0] space-y-2 shadow-xs"
                          >
                            <div className="flex items-start justify-between gap-2">
                              <div>
                                <div className="flex items-center gap-2">
                                  <span className="px-2 py-0.5 rounded text-[10px] font-bold uppercase bg-[#eaecf0] text-[#344054]">
                                    {sug.difficulty}
                                  </span>
                                  <h4 className="text-xs font-heading font-semibold text-[#101828]">{sug.title}</h4>
                                </div>
                                {sug.description && (
                                  <p className="text-xs text-[#475467] mt-1 leading-relaxed">
                                    {sug.description}
                                  </p>
                                )}
                              </div>
                              <button
                                type="button"
                                onClick={() => handleAddSuggestedExerciseToLesson(sug)}
                                className="ds-btn-primary py-1.5 px-2.5 text-xs shrink-0 flex items-center gap-1"
                              >
                                <Plus className="w-3.5 h-3.5" />
                                <span>Adicionar</span>
                              </button>
                            </div>

                            {sug.promptOrCode && (
                              <pre className="p-2.5 rounded bg-[#f8f9fa] border border-[#eaecf0] text-[11px] text-[#344054] overflow-x-auto font-mono">
                                {sug.promptOrCode}
                              </pre>
                            )}

                            {sug.objective && (
                              <p className="text-[11px] text-[#4a6b94] italic">
                                🎯 Objetivo de aprendizagem: {sug.objective}
                              </p>
                            )}
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>

                {/* Defined Exercises List */}
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <div>
                      <h3 className="font-heading text-sm font-semibold text-[#101828] flex items-center gap-2">
                        <Brain className="w-4 h-4 text-[#4a6b94]" />
                        Exercícios Definidos para Esta Aula
                      </h3>
                      <p className="text-xs text-[#667085] mt-0.5">
                        Lista de exercícios práticos e desafios programados para resolver.
                      </p>
                    </div>

                    <button
                      type="button"
                      onClick={() => setShowManualExerciseForm(!showManualExerciseForm)}
                      className="ds-btn-secondary py-1.5 px-3 text-xs flex items-center gap-1.5"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>{showManualExerciseForm ? 'Fechar Formulário' : 'Novo Exercício Manual'}</span>
                    </button>
                  </div>

                  {/* Manual exercise form */}
                  {showManualExerciseForm && (
                    <form
                      onSubmit={handleAddManualExercise}
                      className="p-4 rounded bg-[#f8f9fa] border border-[#eaecf0] space-y-3 text-xs"
                    >
                      <h4 className="font-heading font-semibold text-[#101828]">Cadastrar Exercício Manualmente</h4>
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                        <div className="sm:col-span-2">
                          <input
                            type="text"
                            required
                            placeholder="Título do exercício"
                            value={manualTitle}
                            onChange={(e) => setManualTitle(e.target.value)}
                            className="ds-input"
                          />
                        </div>
                        <div>
                          <select
                            value={manualDifficulty}
                            onChange={(e) => setManualDifficulty(e.target.value as KnowledgeLevel)}
                            className="ds-input"
                          >
                            <option value="iniciante">Iniciante</option>
                            <option value="intermediario">Intermediário</option>
                            <option value="avancado">Avançado</option>
                          </select>
                        </div>
                      </div>

                      <textarea
                        rows={2}
                        placeholder="Enunciado ou descrição do problema..."
                        value={manualDescription}
                        onChange={(e) => setManualDescription(e.target.value)}
                        className="ds-input"
                      />

                      <textarea
                        rows={2}
                        placeholder="Código de exemplo ou prompt (opcional)..."
                        value={manualCode}
                        onChange={(e) => setManualCode(e.target.value)}
                        className="ds-input font-mono"
                      />

                      <div className="flex justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => setShowManualExerciseForm(false)}
                          className="ds-btn-ghost py-1.5 px-3 text-xs"
                        >
                          Cancelar
                        </button>
                        <button
                          type="submit"
                          className="ds-btn-primary py-1.5 px-4 text-xs"
                        >
                          Salvar Exercício
                        </button>
                      </div>
                    </form>
                  )}

                  {exercises.length === 0 ? (
                    <div className="p-6 rounded border border-dashed border-[#eaecf0] text-center text-[#667085] text-xs bg-[#f8f9fa]">
                      Nenhum exercício cadastrado para esta aula ainda. Use a caixa de IA acima para sugerir ou adicione manualmente!
                    </div>
                  ) : (
                    <div className="space-y-3">
                      {exercises.map((ex) => (
                        <div
                          key={ex.id}
                          className={`p-4 rounded border transition space-y-2.5 ${
                            ex.solved
                              ? 'bg-[#f8f9fa] border-[#eaecf0] text-[#98a2b3]'
                              : 'bg-white border-[#eaecf0] text-[#1d2939]'
                          }`}
                        >
                          <div className="flex items-start justify-between gap-3">
                            <div className="flex items-start gap-3 min-w-0">
                              <button
                                type="button"
                                onClick={() => handleToggleExerciseSolved(ex.id)}
                                className="mt-0.5 text-[#98a2b3] hover:text-[#039855] transition shrink-0"
                                title={ex.solved ? 'Marcar como não resolvido' : 'Marcar como resolvido'}
                              >
                                {ex.solved ? (
                                  <CheckCircle2 className="w-5 h-5 text-[#039855]" />
                                ) : (
                                  <Circle className="w-5 h-5" />
                                )}
                              </button>
                              <div>
                                <div className="flex items-center gap-2 flex-wrap">
                                  <h4
                                    className={`text-xs sm:text-sm font-heading font-semibold ${
                                      ex.solved ? 'line-through text-[#98a2b3]' : 'text-[#101828]'
                                    }`}
                                  >
                                    {ex.title}
                                  </h4>
                                  <span
                                    className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase ${
                                      ex.difficulty === 'avancado'
                                        ? 'bg-[#fee4e2] text-[#d92d20]'
                                        : ex.difficulty === 'intermediario'
                                        ? 'bg-[#fef0c7] text-[#b54708]'
                                        : 'bg-[#d1fadf] text-[#027a48]'
                                    }`}
                                  >
                                    {ex.difficulty}
                                  </span>
                                  {ex.suggestedByAI && (
                                    <span className="px-1.5 py-0.5 rounded text-[10px] bg-[#e8eef5] text-[#4a6b94] flex items-center gap-1 font-medium">
                                      <Sparkles className="w-2.5 h-2.5" /> IA
                                    </span>
                                  )}
                                </div>
                                {ex.description && (
                                  <p className="text-xs text-[#475467] mt-1 leading-relaxed">
                                    {ex.description}
                                  </p>
                                )}
                              </div>
                            </div>

                            <button
                              type="button"
                              onClick={() => handleDeleteExercise(ex.id)}
                              className="p-1.5 rounded text-[#98a2b3] hover:text-[#d92d20] hover:bg-[#fee4e2] transition shrink-0"
                              title="Excluir exercício"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>

                          {ex.promptOrCode && (
                            <pre className="p-3 rounded bg-[#f8f9fa] border border-[#eaecf0] text-[11px] text-[#344054] overflow-x-auto font-mono">
                              {ex.promptOrCode}
                            </pre>
                          )}

                          <div className="flex items-center justify-between pt-2 border-t border-[#f2f4f7] text-xs flex-wrap gap-2">
                            {ex.objective ? (
                              <p className="text-[11px] text-[#667085] italic">
                                🎯 {ex.objective}
                              </p>
                            ) : <div />}

                            <button
                              type="button"
                              onClick={() => {
                                setSchedFocus(`Exercício: ${ex.title}`);
                                setActiveTab('schedule');
                              }}
                              className="ds-btn-secondary py-1 px-2.5 text-[11px] flex items-center gap-1.5 ml-auto"
                              title="Definir horário de início e fim no Google Agenda para este exercício"
                            >
                              <Calendar className="w-3 h-3 text-[#4a6b94]" />
                              <span>Agendar no Calendário</span>
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* TAB 4: NOTEBOOKLM & LIVROS */}
            {activeTab === 'references' && (
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <div>
                    <h3 className="font-heading text-sm font-semibold text-[#101828] flex items-center gap-2">
                      <BookOpen className="w-4 h-4 text-[#4a6b94]" />
                      Apoio: NotebookLM e Livros de Referência
                    </h3>
                    <p className="text-xs text-[#667085] mt-0.5">
                      Vincule aqui suas notas sintetizadas do NotebookLM e os capítulos de livros indicados para esta aula.
                    </p>
                  </div>

                  <div className="flex items-center gap-2">
                    {subject?.notebookLmUrl && (
                      <a
                        href={subject.notebookLmUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="ds-btn-secondary py-1.5 px-3 text-xs flex items-center gap-1.5"
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                        <span>Abrir NotebookLM</span>
                      </a>
                    )}
                  </div>
                </div>

                {/* NotebookLM Box */}
                <div className="p-4 rounded bg-[#f8f9fa] border border-[#eaecf0] space-y-2">
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-heading font-semibold text-[#101828] flex items-center gap-1.5">
                      <Sparkles className="w-3.5 h-3.5 text-[#4a6b94]" />
                      Conteúdo & Resumos do NotebookLM
                    </label>
                    <button
                      type="button"
                      onClick={copyNotebookLMPrompt}
                      className="text-[11px] text-[#4a6b94] hover:text-[#324b68] flex items-center gap-1 transition font-medium"
                    >
                      <Copy className="w-3 h-3" />
                      <span>{copiedNotebookPrompt ? 'Prompt Copiado!' : 'Copiar Prompt para NotebookLM'}</span>
                    </button>
                  </div>
                  <textarea
                    rows={4}
                    placeholder="Cole aqui transcrições, citações ou respostas que você gerou no NotebookLM a partir dos seus PDFs e livros..."
                    value={notebookLmNotes}
                    onChange={(e) => setNotebookLmNotes(e.target.value)}
                    className="ds-input leading-relaxed"
                  />
                </div>

                {/* Books Reference Box */}
                <div className="p-4 rounded bg-[#f8f9fa] border border-[#eaecf0] space-y-2">
                  <label className="text-xs font-heading font-semibold text-[#101828] flex items-center gap-1.5">
                    <BookOpen className="w-3.5 h-3.5 text-[#4a6b94]" />
                    Livros de Apoio (Capítulos, Seções e Páginas)
                  </label>
                  <textarea
                    rows={3}
                    placeholder="Ex: Jurafsky & Martin (3ª ed.), Capítulo 6 (Vector Semantics), seções 6.1 a 6.5; Goodfellow, Cap. 6..."
                    value={bookReferences}
                    onChange={(e) => setBookReferences(e.target.value)}
                    className="ds-input leading-relaxed"
                  />
                </div>

                {/* General Notes Box */}
                <div className="p-4 rounded bg-[#f8f9fa] border border-[#eaecf0] space-y-2">
                  <label className="text-xs font-heading font-semibold text-[#101828] flex items-center gap-1.5">
                    <FileText className="w-3.5 h-3.5 text-[#4a6b94]" />
                    Minhas Anotações & Observações da Aula
                  </label>
                  <textarea
                    rows={3}
                    placeholder="Observações pessoais, dúvidas a tirar com professor, lembretes de implementação..."
                    value={generalNotes}
                    onChange={(e) => setGeneralNotes(e.target.value)}
                    className="ds-input leading-relaxed"
                  />
                </div>

                {/* Doc Link Box — where she wrote the lesson content herself (Google Docs, etc.) */}
                <div className="p-4 rounded bg-[#f8f9fa] border border-[#eaecf0] space-y-2">
                  <label className="text-xs font-heading font-semibold text-[#101828] flex items-center gap-1.5">
                    <ExternalLink className="w-3.5 h-3.5 text-[#4a6b94]" />
                    Link do Meu Material Escrito (Google Docs, etc.)
                  </label>
                  <div className="flex items-center gap-2">
                    <input
                      type="url"
                      placeholder="Cole aqui o link do documento onde você escreveu o conteúdo desta aula"
                      value={docLink}
                      onChange={(e) => setDocLink(e.target.value)}
                      className="ds-input flex-1"
                    />
                    {docLink && (
                      <a
                        href={docLink}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="ds-btn-secondary py-2 px-3 text-xs flex items-center gap-1.5 shrink-0"
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                        <span>Abrir</span>
                      </a>
                    )}
                  </div>

                  {/* Google Docs 1-click generator */}
                  <div className="pt-2 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 border-t border-[#f0f2f5] mt-2">
                    <span className="text-[11px] text-[#667085]">
                      Quer redigir a explicação conceitual para o setor jurídico no Google Docs?
                    </span>
                    <button
                      type="button"
                      onClick={handleCreateGoogleDoc}
                      disabled={isCreatingDoc}
                      className="ds-btn-secondary text-xs py-1.5 px-3 flex items-center gap-1.5 shrink-0"
                      title="Gera um Google Doc formatado com o Ciclo de 4 Passos e transcrições"
                    >
                      <FileText className="w-3.5 h-3.5 text-[#4a6b94]" />
                      <span>{isCreatingDoc ? 'Gerando Documento...' : 'Gerar Google Doc desta Aula'}</span>
                    </button>
                  </div>

                  {googleDocFeedback && (
                    <div className="p-2.5 rounded bg-[#edf3f8] text-[#1c2a3b] text-xs border border-[#b3cce2]">
                      {googleDocFeedback}
                    </div>
                  )}
                </div>

                <div className="flex justify-end pt-2">
                  <button
                    type="button"
                    onClick={handleSaveReferences}
                    className="ds-btn-primary py-2 px-4 text-xs"
                  >
                    Salvar Notas e Referências
                  </button>
                </div>
              </div>
            )}

            {/* TAB 5: AGENDAR & GOOGLE AGENDA */}
            {activeTab === 'schedule' && (
              <div className="space-y-6">
                {/* Form to Schedule */}
                <div className="p-4 sm:p-5 rounded bg-[#f8f9fa] border border-[#eaecf0] space-y-4">
                  <div className="flex items-center gap-3">
                    <div className="p-2 rounded bg-[#e8eef5] text-[#4a6b94]">
                      <CalendarCheck className="w-5 h-5" />
                    </div>
                    <div>
                      <h3 className="font-heading text-sm font-semibold text-[#101828]">
                        Programar Horário de Estudo & Bloquear no Google Agenda
                      </h3>
                      <p className="text-xs text-[#667085]">
                        Defina data, horário de início e término desta aula ou de um exercício para salvar na sua lista e sincronizar com seu Google Agenda.
                      </p>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                    <div>
                      <label className="block text-[#475467] font-medium mb-1">Data do Estudo</label>
                      <input
                        type="date"
                        value={schedDate}
                        onChange={(e) => setSchedDate(e.target.value)}
                        className="ds-input"
                      />
                    </div>
                    <div>
                      <label className="block text-[#475467] font-medium mb-1 flex items-center gap-1">
                        <Clock className="w-3 h-3 text-[#4a6b94]" />
                        <span>Horário de Início</span>
                      </label>
                      <input
                        type="time"
                        value={schedStartTime}
                        onChange={(e) => setSchedStartTime(e.target.value)}
                        className="ds-input font-mono"
                      />
                    </div>
                    <div>
                      <label className="block text-[#475467] font-medium mb-1 flex items-center gap-1">
                        <Clock className="w-3 h-3 text-[#4a6b94]" />
                        <span>Horário de Término</span>
                      </label>
                      <input
                        type="time"
                        value={schedEndTime}
                        onChange={(e) => setSchedEndTime(e.target.value)}
                        className="ds-input font-mono"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-[#475467] mb-1">
                      Foco ou Assunto Específico (Opcional)
                    </label>
                    <input
                      type="text"
                      placeholder={`Ex: Estudo da aula ou resolução de exercício: ${lesson.title}`}
                      value={schedFocus}
                      onChange={(e) => setSchedFocus(e.target.value)}
                      className="ds-input"
                    />
                  </div>

                  <div className="flex flex-col sm:flex-row items-center gap-2.5 pt-1">
                    <button
                      type="button"
                      onClick={() => handleScheduleSession(true)}
                      className="ds-btn-primary w-full sm:w-auto py-2 px-4 text-xs flex items-center justify-center gap-2"
                    >
                      <Calendar className="w-4 h-4" />
                      <span>Bloquear no Google Agenda & Salvar</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => handleScheduleSession(false)}
                      className="ds-btn-secondary w-full sm:w-auto py-2 px-3.5 text-xs"
                    >
                      Salvar Apenas na Lista
                    </button>
                  </div>

                  {calendarSyncSuccess && (
                    <div className="p-2.5 rounded bg-emerald-50 text-emerald-800 border border-emerald-300 text-xs flex items-center gap-2 animate-fadeIn">
                      <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                      <span>Sessão agendada e sincronizada diretamente na sua Google Agenda!</span>
                    </div>
                  )}
                </div>

                {/* List of sessions for this lesson */}
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <h4 className="font-heading text-xs font-semibold text-[#667085] uppercase tracking-wider flex items-center gap-2">
                      <Calendar className="w-3.5 h-3.5 text-[#4a6b94]" />
                      <span>Horários Agendados para Esta Aula</span>
                      <span className="text-[#98a2b3]">({lessonSessions.length})</span>
                    </h4>
                  </div>

                  {lessonSessions.length === 0 ? (
                    <div className="p-6 rounded border border-dashed border-[#eaecf0] text-center text-[#667085] text-xs bg-[#f8f9fa]">
                      Nenhum horário agendado para esta aula ainda. Preencha os horários acima para bloquear no seu Google Agenda!
                    </div>
                  ) : (
                    <div className="space-y-2">
                      {lessonSessions.map((session) => (
                        <div
                          key={session.id}
                          className={`p-3.5 rounded border transition flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                            session.completed
                              ? 'bg-[#f8f9fa] border-[#eaecf0] text-[#98a2b3]'
                              : 'bg-white border-[#eaecf0] text-[#1d2939] hover:border-[#d0d5dd]'
                          }`}
                        >
                          <div className="flex items-start gap-3 min-w-0">
                            <button
                              type="button"
                              onClick={() => handleToggleSessionComplete(session.id)}
                              className="mt-0.5 text-[#98a2b3] hover:text-[#039855] transition shrink-0"
                              title={session.completed ? 'Marcar como pendente' : 'Marcar como concluído'}
                            >
                              {session.completed ? (
                                <CheckCircle2 className="w-5 h-5 text-[#039855]" />
                              ) : (
                                <Circle className="w-5 h-5 text-[#98a2b3] hover:text-[#4a6b94]" />
                              )}
                            </button>

                            <div className="min-w-0">
                              <span
                                className={`text-xs font-heading font-semibold block ${
                                  session.completed ? 'line-through text-[#98a2b3]' : 'text-[#101828]'
                                }`}
                              >
                                {session.title}
                              </span>
                              <div className="flex items-center gap-2 text-[11px] text-[#667085] mt-0.5 flex-wrap">
                                <span className="flex items-center gap-1 font-medium text-[#344054]">
                                  <Calendar className="w-3 h-3 text-[#4a6b94]" />
                                  {session.date}
                                </span>
                                <span>•</span>
                                <span className="flex items-center gap-1 font-mono text-[#475467]">
                                  <Clock className="w-3 h-3 text-[#98a2b3]" />
                                  {session.startTime} às {session.endTime}
                                </span>
                                {session.completed && (
                                  <span className="px-1.5 py-0.2 rounded bg-[#d1fadf] text-[#027a48] text-[10px] font-bold">
                                    Concluído
                                  </span>
                                )}
                              </div>
                            </div>
                          </div>

                          <div className="flex items-center gap-2 self-end sm:self-center">
                            <button
                              type="button"
                              onClick={() =>
                                openGoogleCalendarEvent({
                                  title: session.title,
                                  description: `Aula: ${lesson.title}\nTema: ${lesson.specificTopic}`,
                                  date: session.date,
                                  startTime: session.startTime || '19:00',
                                  endTime: session.endTime || '21:00',
                                })
                              }
                              className="ds-btn-secondary py-1 px-2.5 text-xs flex items-center gap-1.5"
                              title="Abrir no Google Agenda"
                            >
                              <Calendar className="w-3 h-3 text-[#4a6b94]" />
                              <span>Google Agenda</span>
                              <ExternalLink className="w-3 h-3 text-[#98a2b3]" />
                            </button>

                            <button
                              type="button"
                              onClick={() => handleDeleteSession(session.id)}
                              className="p-1.5 rounded text-[#98a2b3] hover:text-[#d92d20] hover:bg-[#fee4e2] transition"
                              title="Remover agendamento"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>

          {/* Footer */}
          <div className="px-5 py-3 border-t border-[#f2f4f7] bg-white flex items-center justify-between text-xs text-[#667085] shrink-0">
            <button
              type="button"
              onClick={() => {
                if (window.confirm('Tem certeza que deseja excluir esta aula?')) {
                  onDeleteLesson(lesson.id);
                  onClose();
                }
              }}
              className="text-[#d92d20] hover:underline font-medium transition"
            >
              Excluir Aula
            </button>
            <button
              type="button"
              onClick={onClose}
              className="ds-btn-secondary py-1.5 px-4 text-xs font-semibold"
            >
              Concluir
            </button>
          </div>
        </div>
      </div>

      {/* Embedded YouTube Player Modal */}
      {playingVideo && (
        <YouTubePlayerModal
          video={playingVideo}
          onClose={() => setPlayingVideo(null)}
        />
      )}
    </>
  );
};
