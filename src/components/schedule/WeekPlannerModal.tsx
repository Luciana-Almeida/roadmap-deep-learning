import React, { useState, useMemo, useEffect } from 'react';
import {
  Calendar,
  Clock,
  CheckCircle2,
  Circle,
  ExternalLink,
  Trash2,
  X,
  BookOpen,
  Layers,
  CalendarCheck,
  Download,
  ArrowRight,
  ChevronDown,
  ChevronUp,
  CheckSquare,
  Video,
  Brain,
  ListTodo,
  Compass,
  Check,
  ShieldCheck,
  AlertCircle,
  LogIn,
} from 'lucide-react';
import { ScheduleSession, Subject, Lesson } from '../../types/study';
import { RoadmapItemStatus, RoadmapNode } from '../../types/roadmap';
import { openGoogleCalendarEvent, downloadIcsFile, generateGoogleCalendarUrl } from '../../utils/calendarHelper';
import { MACHINE_LEARNING_ROADMAP } from '../../data/roadmapData';
import { getNodeStatus } from '../../utils/roadmapStatus';
import { googleCalendarService, GoogleCalendarEvent } from '../../services/googleCalendarService';
import { initAuth, googleSignIn, getAccessToken, AuthUser } from '../../services/googleAuthService';
import { ConfirmDialog, ConfirmDialogState, INITIAL_CONFIRM_DIALOG_STATE } from '../common/ConfirmDialog';

interface Props {
  isOpen: boolean;
  onClose: () => void;
  schedule: ScheduleSession[];
  subjects: Subject[];
  lessons: Lesson[];
  onUpdateSchedule: (newSchedule: ScheduleSession[]) => void;
  defaultLessonId?: string;
  defaultSubjectId?: string;
  onOpenLesson?: (lesson: Lesson) => void;
  onOpenRoadmapNode?: (nodeId: string) => void;
  roadmapProgress?: Record<string, RoadmapItemStatus>;
}

export interface LessonTopicItem {
  id: string;
  title: string;
  type: 'concept' | 'video' | 'activity' | 'exercise';
  label: string;
  estimatedMinutes: number;
}

/**
 * Extracts discrete study topics from a lesson:
 * - Specific topics / concepts (parsed if multiple are comma/semicolon separated)
 * - Video lectures
 * - Hands-on activities
 * - Practice exercises
 */
export function getLessonTopics(lesson: Lesson): LessonTopicItem[] {
  const items: LessonTopicItem[] = [];

  // Parse specificTopic into distinct conceptual topics
  if (lesson.specificTopic) {
    const raw = lesson.specificTopic.trim();
    let parts: string[] = [];

    if (raw.includes(';') || raw.includes('•') || raw.includes('\n')) {
      parts = raw.split(/[;\n•]+/).map((s) => s.trim()).filter((s) => s.length > 2);
    } else if (raw.includes(',')) {
      const cleaned = raw.replace(/\s+e\s+/g, ', ');
      parts = cleaned.split(',').map((s) => s.trim()).filter((s) => s.length > 2);
    }

    if (parts.length > 1) {
      parts.forEach((part, idx) => {
        items.push({
          id: `top_${lesson.id}_c${idx}`,
          title: part,
          type: 'concept',
          label: `Tópico ${idx + 1}`,
          estimatedMinutes: 45,
        });
      });
    } else {
      items.push({
        id: `top_${lesson.id}_main`,
        title: raw,
        type: 'concept',
        label: 'Tema Central',
        estimatedMinutes: 60,
      });
    }
  }

  // Videos
  (lesson.videos || []).forEach((v, idx) => {
    items.push({
      id: `vid_${v.id || idx}`,
      title: v.title,
      type: 'video',
      label: v.duration ? `Vídeo (${v.duration})` : 'Vídeo Aula',
      estimatedMinutes: 30,
    });
  });

  // Activities
  (lesson.activities || []).forEach((act, idx) => {
    items.push({
      id: `act_${act.id || idx}`,
      title: act.title,
      type: 'activity',
      label: 'Atividade Prática',
      estimatedMinutes: act.estimatedMinutes || 45,
    });
  });

  // Exercises
  (lesson.exercises || []).forEach((ex, idx) => {
    items.push({
      id: `ex_${ex.id || idx}`,
      title: ex.title,
      type: 'exercise',
      label: `Exercício (${ex.difficulty || 'médio'})`,
      estimatedMinutes: 45,
    });
  });

  return items;
}

export const WeekPlannerModal: React.FC<Props> = ({
  isOpen,
  onClose,
  schedule,
  subjects,
  lessons,
  onUpdateSchedule,
  onOpenLesson,
  onOpenRoadmapNode,
  roadmapProgress,
}) => {
  // View mode: 'both' (side-by-side on desktop), 'queue' (upcoming roadmap lessons), or 'scheduled' (already scheduled)
  const [activeView, setActiveView] = useState<'both' | 'queue' | 'scheduled'>('both');

  // Fast scheduling date and time configuration
  const [date, setDate] = useState(() => {
    const d = new Date();
    return d.toISOString().split('T')[0];
  });
  const [startTime, setStartTime] = useState('19:00');
  const [endTime, setEndTime] = useState('21:00');
  const [filterStatus, setFilterStatus] = useState<'all' | 'pending' | 'completed' | 'overdue'>('all');

  // User available time preset filter ('all' | 1 | 2 | 3)
  const [availableTimePreset, setAvailableTimePreset] = useState<number | 'custom'>('custom');

  // Track which lesson cards are expanded to show topics
  const [expandedLessonIds, setExpandedLessonIds] = useState<Record<string, boolean>>({});

  // Track user-selected topics for each lesson: lessonId -> array of topic IDs
  const [selectedTopicsByLesson, setSelectedTopicsByLesson] = useState<Record<string, string[]>>({});

  // Track which roadmap node cards are expanded to show subtopics
  const [expandedRoadmapNodeIds, setExpandedRoadmapNodeIds] = useState<Record<string, boolean>>({});

  // Track user-selected subtopics for each roadmap node: nodeId -> array of subtopic IDs
  const [selectedTopicsByRoadmapNode, setSelectedTopicsByRoadmapNode] = useState<Record<string, string[]>>({});

  // Banner for when calendar was generated (handles popup blocker cases seamlessly)
  const [calendarNotice, setCalendarNotice] = useState<{
    url: string;
    title: string;
  } | null>(null);

  // Google Calendar API integration state
  const [currentUser, setCurrentUser] = useState<AuthUser | null>(null);
  const [isGoogleAuthed, setIsGoogleAuthed] = useState<boolean>(false);
  const [isAuthenticating, setIsAuthenticating] = useState<boolean>(false);
  const [statusToast, setStatusToast] = useState<{ message: string; type: 'success' | 'error' | 'info' } | null>(null);
  const [isSyncingApi, setIsSyncingApi] = useState<boolean>(false);

  // Confirmation modal state for creating/deleting events
  const [confirmModal, setConfirmModal] = useState<ConfirmDialogState>(INITIAL_CONFIRM_DIALOG_STATE);

  const showToast = (message: string, type: 'success' | 'error' | 'info' = 'success') => {
    setStatusToast({ message, type });
    setTimeout(() => {
      setStatusToast((curr) => (curr?.message === message ? null : curr));
    }, 4500);
  };

  // Google Auth listener
  useEffect(() => {
    const unsubscribe = initAuth(
      (user, _token) => {
        setCurrentUser(user);
        setIsGoogleAuthed(true);
      },
      () => {
        setCurrentUser(null);
        setIsGoogleAuthed(false);
      }
    );
    return () => unsubscribe();
  }, []);

  const handleConnectGoogle = async () => {
    setIsAuthenticating(true);
    try {
      await googleSignIn();
      showToast('Conta Google conectada com sucesso! Sincronização em segundo plano ativada.');
    } catch (err: any) {
      showToast(`Erro ao conectar conta Google: ${err.message}`, 'error');
    } finally {
      setIsAuthenticating(false);
    }
  };

  // Next topics from the roadmap: in-progress first, then pending, in roadmap.sh order
  const nextRoadmapTopics = useMemo(() => {
    const flattened = MACHINE_LEARNING_ROADMAP.flatMap((section) =>
      section.nodes.map((node) => ({ node, sectionName: section.name.replace(/^\d+\.\s*/, '') }))
    );
    const withStatus = flattened
      .map((item) => ({ ...item, status: getNodeStatus(item.node, lessons, subjects, roadmapProgress) }))
      .filter((item) => item.status !== 'completed');

    const inProgress = withStatus.filter((item) => item.status === 'in_progress');
    const pending = withStatus.filter((item) => item.status === 'pending');

    return [...inProgress, ...pending].slice(0, 6);
  }, [lessons, subjects, roadmapProgress]);

  // Lessons that are in queue to study (pending or in-progress)
  const queueLessons = useMemo(() => {
    return lessons.filter((l) => l.status !== 'concluida');
  }, [lessons]);

  if (!isOpen) return null;

  const toggleExpandLesson = (lessonId: string) => {
    setExpandedLessonIds((prev) => ({
      ...prev,
      [lessonId]: !prev[lessonId],
    }));
  };

  // Perform Google Calendar event creation (silent API in background or URL intent fallback)
  const executeCreateCalendarEvent = async (payload: {
    title: string;
    description: string;
    dateVal: string;
    startVal: string;
    endVal: string;
  }) => {
    setIsSyncingApi(true);
    try {
      const token = await getAccessToken();
      if (token) {
        await googleCalendarService.createEvent({
          summary: `[Estudo DL] ${payload.title}`,
          description: payload.description,
          date: payload.dateVal,
          startTime: payload.startVal,
          endTime: payload.endVal,
          location: 'CIn/UFPE · Deep Learning',
        });
        showToast(`Sessão "${payload.title}" adicionada diretamente ao seu Google Agenda oficial em segundo plano!`, 'success');
        setCalendarNotice(null);
        return;
      }
    } catch (err: any) {
      console.warn('Silent Google Calendar API failed, falling back to URL intent:', err);
    } finally {
      setIsSyncingApi(false);
    }

    // Fallback: open Google Calendar event in browser
    const calPayload = {
      title: payload.title,
      description: payload.description,
      date: payload.dateVal,
      startTime: payload.startVal,
      endTime: payload.endVal,
      location: 'CIn / UFPE - Estudos Deep Learning',
    };
    const url = openGoogleCalendarEvent(calPayload);
    setCalendarNotice({
      url,
      title: payload.title,
    });
  };

  // Direct trigger to schedule with mandatory confirmation dialog
  const triggerOpenCalendar = (payload: {
    title: string;
    description: string;
    dateVal: string;
    startVal: string;
    endVal: string;
  }) => {
    setConfirmModal({
      isOpen: true,
      title: 'Confirmar Agendamento no Google Agenda',
      description: `Deseja agendar a sessão "${payload.title}" para o dia ${payload.dateVal} das ${payload.startVal} às ${payload.endVal}? O evento será sincronizado automaticamente no seu Google Agenda.`,
      confirmLabel: 'Sim, Agendar no Google Agenda',
      onConfirm: async () => {
        await executeCreateCalendarEvent(payload);
      },
    });
  };

  // Preset available study hours: sets start and end times automatically
  const handleSelectTimePreset = (hours: number) => {
    setAvailableTimePreset(hours);
    const startHour = parseInt(startTime.split(':')[0], 10) || 19;
    const startMin = startTime.split(':')[1] || '00';
    const endHour = (startHour + hours) % 24;
    const formattedEnd = `${String(endHour).padStart(2, '0')}:${startMin}`;
    setEndTime(formattedEnd);
  };

  // Toggle selection of a single topic within a lesson
  const handleToggleTopic = (lessonId: string, topicId: string) => {
    setSelectedTopicsByLesson((prev) => {
      const current = prev[lessonId] || [];
      if (current.includes(topicId)) {
        return { ...prev, [lessonId]: current.filter((id) => id !== topicId) };
      }
      return { ...prev, [lessonId]: [...current, topicId] };
    });
  };

  // Quick preset: Select 1 topic, 2 topics, or all topics for a lesson
  const handleSelectTopicCountPreset = (lesson: Lesson, count: number | 'all') => {
    const allTopics = getLessonTopics(lesson);
    const selectedIds = count === 'all'
      ? allTopics.map((t) => t.id)
      : allTopics.slice(0, count).map((t) => t.id);

    setSelectedTopicsByLesson((prev) => ({
      ...prev,
      [lesson.id]: selectedIds,
    }));

    // Auto-adjust study duration based on topic count if user requested 1 or 2
    if (typeof count === 'number') {
      handleSelectTimePreset(count);
    } else {
      handleSelectTimePreset(Math.min(Math.max(allTopics.length, 2), 4));
    }

    // Auto-expand so user can see what was chosen
    setExpandedLessonIds((prev) => ({
      ...prev,
      [lesson.id]: true,
    }));
  };

  // Schedule selected topics of a lesson as a single session, regardless of how many topics
  const handleScheduleSelectedTopics = (
    lesson: Lesson,
    topicIdsToSchedule?: string[]
  ) => {
    const allTopics = getLessonTopics(lesson);
    const chosenIds = topicIdsToSchedule || selectedTopicsByLesson[lesson.id] || allTopics.map((t) => t.id);
    const chosenTopics = allTopics.filter((t) => chosenIds.includes(t.id));

    if (chosenTopics.length === 0) return;

    const sub = subjects.find((s) => s.id === lesson.subjectId);

    // Single study session with the selected topics
    const topicTitles = chosenTopics.map((t) => t.title);
    let sessionTitle = '';
    if (chosenTopics.length === 1) {
      sessionTitle = `${sub?.code ? `[${sub.code}] ` : ''}${lesson.title}: ${chosenTopics[0].title}`;
    } else if (chosenTopics.length === 2) {
      sessionTitle = `${sub?.code ? `[${sub.code}] ` : ''}${lesson.title}: ${chosenTopics[0].title} + ${chosenTopics[1].title}`;
    } else if (chosenTopics.length === allTopics.length) {
      sessionTitle = `${sub?.code ? `[${sub.code}] ` : ''}${lesson.title} (Estudo Completo - Todos os ${chosenTopics.length} Tópicos)`;
    } else {
      sessionTitle = `${sub?.code ? `[${sub.code}] ` : ''}${lesson.title} (${chosenTopics.length} Tópicos Selecionados)`;
    }

    const detailedDescription = [
      sub ? `Matéria: ${sub.name} (${sub.code || ''})` : '',
      `Aula: ${lesson.title}`,
      `Tópicos agendados para este horário (${chosenTopics.length} de ${allTopics.length}):`,
      ...chosenTopics.map((t, i) => `  ${i + 1}. [${t.label}] ${t.title}`),
      lesson.bookReferences ? `Bibliografia: ${lesson.bookReferences}` : '',
    ].filter(Boolean).join('\n');

    const newSession: ScheduleSession = {
      id: `sched_${Date.now()}`,
      title: sessionTitle,
      subjectId: lesson.subjectId,
      lessonId: lesson.id,
      topic: topicTitles.join(' + '),
      date,
      startTime,
      endTime,
      completed: false,
      notes: `Tópicos escolhidos (${chosenTopics.length}): ${topicTitles.join(' • ')}`,
    };

    onUpdateSchedule([newSession, ...schedule]);

    triggerOpenCalendar({
      title: sessionTitle,
      description: detailedDescription,
      dateVal: date,
      startVal: startTime,
      endVal: endTime,
    });

    setActiveView('scheduled');
  };

  // Toggle expansion of a roadmap topic card
  const toggleExpandRoadmapNode = (nodeId: string) => {
    setExpandedRoadmapNodeIds((prev) => {
      const isNowExpanded = !prev[nodeId];
      // If opening and nothing is selected yet, preselect the first subtopic
      if (isNowExpanded && (!selectedTopicsByRoadmapNode[nodeId] || selectedTopicsByRoadmapNode[nodeId].length === 0)) {
        const targetNode = nextRoadmapTopics.find((t) => t.node.id === nodeId)?.node;
        if (targetNode && targetNode.subtopics.length > 0) {
          setSelectedTopicsByRoadmapNode((sPrev) => ({
            ...sPrev,
            [nodeId]: [targetNode.subtopics[0].id],
          }));
        }
      }
      return {
        ...prev,
        [nodeId]: isNowExpanded,
      };
    });
  };

  // Toggle selection of a subtopic for a roadmap node
  const handleToggleRoadmapTopic = (nodeId: string, subtopicId: string) => {
    setSelectedTopicsByRoadmapNode((prev) => {
      const current = prev[nodeId] || [];
      if (current.includes(subtopicId)) {
        return { ...prev, [nodeId]: current.filter((id) => id !== subtopicId) };
      }
      return { ...prev, [nodeId]: [...current, subtopicId] };
    });
  };

  // Quick preset: Select 1, 2, or all subtopics for a roadmap node
  const handleSelectRoadmapTopicCountPreset = (node: RoadmapNode, count: number | 'all') => {
    const allSubs = node.subtopics;
    const selectedIds =
      count === 'all'
        ? allSubs.map((s) => s.id)
        : allSubs.slice(0, count).map((s) => s.id);

    setSelectedTopicsByRoadmapNode((prev) => ({
      ...prev,
      [node.id]: selectedIds,
    }));

    if (typeof count === 'number') {
      handleSelectTimePreset(count);
    } else {
      handleSelectTimePreset(Math.min(Math.max(allSubs.length, 2), 4));
    }

    setExpandedRoadmapNodeIds((prev) => ({
      ...prev,
      [node.id]: true,
    }));
  };

  // Schedule selected subtopics of a roadmap node
  const handleScheduleSelectedRoadmapTopics = (
    node: RoadmapNode,
    sectionName: string
  ) => {
    const chosenIds = selectedTopicsByRoadmapNode[node.id] || (node.subtopics[0] ? [node.subtopics[0].id] : []);
    const chosenSubtopics = node.subtopics.filter((s) => chosenIds.includes(s.id));

    if (chosenSubtopics.length === 0) return;

    const matchedSubject = node.suggestedSubjectCode
      ? subjects.find((s) => s.code?.toUpperCase() === node.suggestedSubjectCode!.toUpperCase())
      : undefined;

    // Single session with chosen subtopics
    const subtopicNames = chosenSubtopics.map((s) => s.name);
    let sessionTitle = '';
    if (chosenSubtopics.length === 1) {
      sessionTitle = `${matchedSubject?.code ? `[${matchedSubject.code}] ` : ''}${node.title}: ${chosenSubtopics[0].name}`;
    } else if (chosenSubtopics.length === 2) {
      sessionTitle = `${matchedSubject?.code ? `[${matchedSubject.code}] ` : ''}${node.title}: ${chosenSubtopics[0].name} + ${chosenSubtopics[1].name}`;
    } else if (chosenSubtopics.length === node.subtopics.length) {
      sessionTitle = `${matchedSubject?.code ? `[${matchedSubject.code}] ` : ''}${node.title} (Estudo Completo - Todos os ${chosenSubtopics.length} Tópicos)`;
    } else {
      sessionTitle = `${matchedSubject?.code ? `[${matchedSubject.code}] ` : ''}${node.title} (${chosenSubtopics.length} Tópicos Selecionados)`;
    }

    const detailedDescription = [
      `Módulo do Roadmap: ${node.title}`,
      `Seção: ${sectionName}`,
      matchedSubject ? `Matéria sugerida: ${matchedSubject.name} (${matchedSubject.code || ''})` : '',
      `Tópicos agendados para este horário (${chosenSubtopics.length} de ${node.subtopics.length}):`,
      ...chosenSubtopics.map((s, i) => `  ${i + 1}. ${s.name}`),
      `Descrição do Módulo: ${node.description}`,
    ].filter(Boolean).join('\n');

    const newSession: ScheduleSession = {
      id: `sched_${Date.now()}`,
      title: sessionTitle,
      subjectId: matchedSubject?.id,
      topic: subtopicNames.join(' + '),
      date,
      startTime,
      endTime,
      completed: false,
      roadmapNodeId: node.id,
      roadmapSubtopicIds: chosenSubtopics.map((s) => s.id),
      notes: `Tópicos escolhidos (${chosenSubtopics.length}): ${subtopicNames.join(' • ')}`,
    };

    onUpdateSchedule([newSession, ...schedule]);

    triggerOpenCalendar({
      title: sessionTitle,
      description: detailedDescription,
      dateVal: date,
      startVal: startTime,
      endVal: endTime,
    });

    setActiveView('scheduled');
  };

  const handleToggleComplete = (sessionId: string) => {
    const updated = schedule.map((s) =>
      s.id === sessionId ? { ...s, completed: !s.completed } : s
    );
    onUpdateSchedule(updated);
  };

  const handleDeleteSession = (sessionId: string) => {
    onUpdateSchedule(schedule.filter((s) => s.id !== sessionId));
  };

  // A session is overdue if its planned date has passed and it's still not marked completed
  const todayDateString = new Date().toISOString().split('T')[0];
  const isOverdue = (s: ScheduleSession) => !s.completed && s.date < todayDateString;

  // Filtered schedule list
  const filteredSchedule = schedule.filter((s) => {
    if (filterStatus === 'pending') return !s.completed;
    if (filterStatus === 'completed') return s.completed;
    if (filterStatus === 'overdue') return isOverdue(s);
    return true;
  });

  const totalSessions = schedule.length;
  const completedSessions = schedule.filter((s) => s.completed).length;
  const overdueSessions = schedule.filter(isOverdue).length;

  // Render content for Upcoming Lessons and Roadmap Topics
  const renderQueueContent = () => (
    <div className="space-y-4">
      {/* Roadmap Fast Track Section */}
      {nextRoadmapTopics.length > 0 && (
        <div className="bg-[#f8f9fa] p-3.5 rounded-lg border border-[#eaecf0] space-y-3">
          <div className="flex items-center justify-between">
            <span className="font-heading font-semibold text-xs text-[#101828] flex items-center gap-1.5">
              <Compass className="w-3.5 h-3.5 text-[#4a6b94]" />
              Próximos Tópicos Recomendados no Roadmap
            </span>
            <span className="text-[11px] text-[#667085]">
              Selecione 1, 2 ou todos os tópicos antes de agendar
            </span>
          </div>

          <div className="space-y-2.5">
            {nextRoadmapTopics.map(({ node, sectionName }) => {
              const isExpanded = !!expandedRoadmapNodeIds[node.id];
              const selectedSubIds = selectedTopicsByRoadmapNode[node.id] || [];
              const selectedCount = selectedSubIds.length;
              const hasSelection = selectedCount > 0;
              const matchedSubject = node.suggestedSubjectCode
                ? subjects.find((s) => s.code?.toUpperCase() === node.suggestedSubjectCode!.toUpperCase())
                : undefined;

              return (
                <div
                  key={node.id}
                  className="rounded-lg bg-white border border-[#eaecf0] overflow-hidden shadow-2xs hover:border-[#b3cce2] transition"
                >
                  {/* Card Summary Header */}
                  <div className="p-3 bg-white border-b border-[#f2f4f7] space-y-2">
                    <div className="flex items-start justify-between gap-2.5">
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2 flex-wrap mb-1">
                          <span className="px-1.5 py-0.5 rounded text-[10px] font-semibold bg-[#e8eef5] text-[#4a6b94]">
                            {sectionName}
                          </span>
                          {matchedSubject && (
                            <span className="px-1.5 py-0.5 rounded text-[10px] font-semibold bg-[#edf3f8] text-[#344d6c]">
                              [{matchedSubject.code}] {matchedSubject.name}
                            </span>
                          )}
                          <span className="text-[11px] text-[#667085] font-medium">
                            {node.subtopics.length} tópicos
                          </span>
                          {hasSelection && (
                            <span className="px-1.5 py-0.5 rounded text-[10px] font-semibold bg-[#e0f2fe] text-[#0369a1]">
                              {selectedCount} de {node.subtopics.length} selecionado(s)
                            </span>
                          )}
                        </div>

                        <h4
                          className="text-xs sm:text-sm font-semibold text-[#101828] cursor-pointer hover:text-[#4a6b94] transition flex items-center gap-1.5"
                          onClick={() => toggleExpandRoadmapNode(node.id)}
                          title="Clique para selecionar tópicos e agendar"
                        >
                          <span>{node.title}</span>
                          <span className="text-[10px] text-[#667085] font-normal hidden sm:inline">
                            ({node.subtopics.map((s) => s.name).slice(0, 2).join(', ')}...)
                          </span>
                        </h4>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        {onOpenRoadmapNode && (
                          <button
                            type="button"
                            onClick={() => onOpenRoadmapNode(node.id)}
                            className="px-2 py-1 rounded text-[11px] text-[#667085] hover:text-[#101828] hover:bg-[#f2f4f7] transition flex items-center gap-1"
                            title="Ver este módulo no mapa completo"
                          >
                            <ExternalLink className="w-3 h-3" />
                            <span className="hidden sm:inline">Ver Mapa</span>
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => toggleExpandRoadmapNode(node.id)}
                          className="p-1 rounded text-[#98a2b3] hover:text-[#101828]"
                          title={isExpanded ? 'Recolher tópicos' : 'Expandir tópicos para agendar'}
                        >
                          {isExpanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                        </button>
                      </div>
                    </div>

                    {/* Quick Presets Row */}
                    <div className="flex items-center justify-between gap-2 pt-1 border-t border-[#f8f9fa] flex-wrap">
                      <div className="flex items-center gap-1.5">
                        <span className="text-[10px] text-[#667085] font-semibold uppercase tracking-wider">
                          Tempo:
                        </span>
                        <button
                          type="button"
                          onClick={() => handleSelectRoadmapTopicCountPreset(node, 1)}
                          className={`px-2 py-0.5 rounded text-[11px] font-medium transition ${
                            selectedCount === 1
                              ? 'bg-[#344d6c] text-white shadow-xs'
                              : 'bg-[#f2f4f7] hover:bg-[#e4e7ec] text-[#344054]'
                          }`}
                          title="Seleciona 1 tópico para estudo de 1 hora"
                        >
                          1 Tópico (~1h)
                        </button>

                        {node.subtopics.length >= 2 && (
                          <button
                            type="button"
                            onClick={() => handleSelectRoadmapTopicCountPreset(node, 2)}
                            className={`px-2 py-0.5 rounded text-[11px] font-medium transition ${
                              selectedCount === 2
                                ? 'bg-[#344d6c] text-white shadow-xs'
                                : 'bg-[#f2f4f7] hover:bg-[#e4e7ec] text-[#344054]'
                            }`}
                            title="Seleciona 2 tópicos para estudo de 2 horas"
                          >
                            2 Tópicos (~2h)
                          </button>
                        )}

                        <button
                          type="button"
                          onClick={() => handleSelectRoadmapTopicCountPreset(node, 'all')}
                          className={`px-2 py-0.5 rounded text-[11px] font-medium transition ${
                            selectedCount === node.subtopics.length
                              ? 'bg-[#344d6c] text-white shadow-xs'
                              : 'bg-[#f2f4f7] hover:bg-[#e4e7ec] text-[#344054]'
                          }`}
                          title="Seleciona todos os tópicos deste módulo"
                        >
                          Todos ({node.subtopics.length})
                        </button>
                      </div>

                      <button
                        type="button"
                        onClick={() => toggleExpandRoadmapNode(node.id)}
                        className="text-[11px] text-[#4a6b94] font-medium hover:underline flex items-center gap-1"
                      >
                        <span>{isExpanded ? 'Recolher detalhes' : 'Escolher tópicos específicos'}</span>
                        {isExpanded ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
                      </button>
                    </div>
                  </div>

                  {/* Expanded Subtopics Checklist & Scheduling */}
                  {isExpanded && (
                    <div className="p-3 bg-[#fafbfc] border-t border-[#eaecf0] space-y-3">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-heading font-semibold text-[#101828]">
                          Selecione quais tópicos você quer estudar neste agendamento:
                        </span>
                        <span className="text-[11px] text-[#667085]">
                          {selectedCount} de {node.subtopics.length} marcados
                        </span>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        {node.subtopics.map((subtopic) => {
                          const isChecked = selectedSubIds.includes(subtopic.id);
                          const isRoadmapDone = roadmapProgress && roadmapProgress[subtopic.id];

                          return (
                            <label
                              key={subtopic.id}
                              className={`flex items-center gap-2.5 p-2 rounded-md border cursor-pointer transition ${
                                isChecked
                                  ? 'bg-[#f0f9ff] border-[#b9e6fe] shadow-2xs'
                                  : 'bg-white border-[#eaecf0] hover:border-[#d0d5dd]'
                              }`}
                            >
                              <input
                                type="checkbox"
                                checked={isChecked}
                                onChange={() => handleToggleRoadmapTopic(node.id, subtopic.id)}
                                className="w-4 h-4 rounded text-[#4a6b94] focus:ring-[#4a6b94] accent-[#4a6b94] shrink-0"
                              />
                              <div className="min-w-0 flex-1">
                                <span
                                  className={`text-xs block truncate ${
                                    isChecked ? 'text-[#026aa2] font-semibold' : 'text-[#344054]'
                                  }`}
                                >
                                  {subtopic.name}
                                </span>
                                {isRoadmapDone && (
                                  <span className="text-[10px] text-[#027a48] font-medium flex items-center gap-1 mt-0.5">
                                    <CheckCircle2 className="w-3 h-3" />
                                    Já dominado no roadmap
                                  </span>
                                )}
                              </div>
                            </label>
                          );
                        })}
                      </div>

                      {/* Scheduling Confirmation Action Bar */}
                      <div className="pt-2 border-t border-[#eaecf0] flex items-center justify-between gap-2 flex-wrap">
                        <div className="text-[11px] text-[#667085]">
                          {hasSelection ? (
                            <span>
                              Sessão em <strong>{date}</strong> das <strong>{startTime}</strong> às <strong>{endTime}</strong>
                            </span>
                          ) : (
                            <span className="text-[#b42318] font-medium">
                              Selecione ao menos 1 tópico acima para liberar o agendamento.
                            </span>
                          )}
                        </div>

                        <div className="flex items-center gap-2 flex-wrap">
                          <button
                            type="button"
                            disabled={!hasSelection}
                            onClick={() => handleScheduleSelectedRoadmapTopics(node, sectionName)}
                            className={`px-3 py-1.5 rounded text-xs font-semibold flex items-center gap-1.5 transition ${
                              hasSelection
                                ? 'bg-[#344d6c] hover:bg-[#25374d] text-white shadow-xs cursor-pointer'
                                : 'bg-[#eaecf0] text-[#98a2b3] cursor-not-allowed'
                            }`}
                          >
                            <CalendarCheck className="w-3.5 h-3.5" />
                            <span>
                              {selectedCount === 1
                                ? `Agendar 1 Tópico no Google Agenda`
                                : selectedCount > 1
                                ? `Agendar ${selectedCount} Tópicos Juntos no Google Agenda`
                                : `Selecione ao menos 1 Tópico`}
                            </span>
                          </button>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Queue Lessons List - Multi-Topic Selector */}
      <div className="space-y-3">
        <div className="flex items-center justify-between text-xs text-[#667085]">
          <span className="font-heading font-semibold text-[#344054] flex items-center gap-1.5">
            <ListTodo className="w-3.5 h-3.5 text-[#4a6b94]" />
            Aulas na Fila & Escolha de Tópicos
          </span>
          <span className="text-[11px] text-[#667085]">
            Escolha 1, 2 ou todos os tópicos conforme seu tempo disponível
          </span>
        </div>

        {queueLessons.length === 0 ? (
          <div className="p-8 rounded-lg border border-dashed border-[#eaecf0] text-center text-xs text-[#667085] bg-[#f8f9fa]">
            Todas as suas aulas já foram concluídas! Adicione novas aulas na aba principal.
          </div>
        ) : (
          queueLessons.map((lesson) => {
            const isExpanded = !!expandedLessonIds[lesson.id];
            const sub = subjects.find((s) => s.id === lesson.subjectId);
            const allTopics = getLessonTopics(lesson);
            const selectedTopicIds = selectedTopicsByLesson[lesson.id] || [];
            const selectedCount = selectedTopicIds.length;
            const hasSelection = selectedCount > 0;

            return (
              <div
                key={lesson.id}
                className="rounded-lg border border-[#eaecf0] bg-white transition hover:border-[#b3cce2] overflow-hidden shadow-2xs"
              >
                {/* Lesson Card Header */}
                <div className="p-3.5 bg-white border-b border-[#f2f4f7] space-y-2.5">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2 flex-wrap mb-1">
                        {sub && (
                          <span className="px-1.5 py-0.5 rounded text-[10px] font-semibold bg-[#edf3f8] text-[#344d6c]">
                            {sub.name} {sub.code ? `(${sub.code})` : ''}
                          </span>
                        )}
                        <span className="text-[11px] text-[#667085] font-medium">
                          {allTopics.length} tópico{allTopics.length > 1 ? 's' : ''} nesta aula
                        </span>
                        {hasSelection && (
                          <span className="px-1.5 py-0.5 rounded text-[10px] font-semibold bg-[#e0f2fe] text-[#0369a1]">
                            {selectedCount} de {allTopics.length} selecionado(s)
                          </span>
                        )}
                      </div>

                      <h4 className="text-sm font-semibold text-[#101828] leading-snug">
                        {lesson.title}
                      </h4>

                      {lesson.specificTopic && (
                        <p className="text-xs text-[#475467] mt-1 line-clamp-2">
                          <span className="font-medium text-[#667085]">Conteúdo:</span> {lesson.specificTopic}
                        </p>
                      )}
                    </div>

                    <button
                      type="button"
                      onClick={() => toggleExpandLesson(lesson.id)}
                      className="p-1 rounded text-[#98a2b3] hover:text-[#101828] shrink-0"
                      title={isExpanded ? 'Recolher detalhes dos tópicos' : 'Expandir tópicos'}
                    >
                      {isExpanded ? (
                        <ChevronUp className="w-4 h-4" />
                      ) : (
                        <ChevronDown className="w-4 h-4" />
                      )}
                    </button>
                  </div>

                  {/* Quick topic selection presets according to user time availability */}
                  <div className="flex items-center justify-between gap-2 pt-1 border-t border-[#f8f9fa] flex-wrap">
                    <div className="flex items-center gap-1.5">
                      <span className="text-[10px] text-[#667085] font-semibold uppercase tracking-wider">
                        Tempo disponível:
                      </span>
                      <button
                        type="button"
                        onClick={() => handleSelectTopicCountPreset(lesson, 1)}
                        className={`px-2 py-0.5 rounded text-[11px] font-medium transition ${
                          selectedCount === 1
                            ? 'bg-[#344d6c] text-white shadow-xs'
                            : 'bg-[#f2f4f7] hover:bg-[#e4e7ec] text-[#344054]'
                        }`}
                        title="Seleciona 1 tópico para estudo rápido de 1 hora"
                      >
                        1 Tópico (~1h)
                      </button>

                      {allTopics.length >= 2 && (
                        <button
                          type="button"
                          onClick={() => handleSelectTopicCountPreset(lesson, 2)}
                          className={`px-2 py-0.5 rounded text-[11px] font-medium transition ${
                            selectedCount === 2
                              ? 'bg-[#344d6c] text-white shadow-xs'
                              : 'bg-[#f2f4f7] hover:bg-[#e4e7ec] text-[#344054]'
                          }`}
                          title="Seleciona 2 tópicos para sessão de 2 horas"
                        >
                          2 Tópicos (~2h)
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={() => handleSelectTopicCountPreset(lesson, 'all')}
                        className={`px-2 py-0.5 rounded text-[11px] font-medium transition ${
                          selectedCount === allTopics.length
                            ? 'bg-[#344d6c] text-white shadow-xs'
                            : 'bg-[#f2f4f7] hover:bg-[#e4e7ec] text-[#344054]'
                        }`}
                        title="Seleciona todos os tópicos desta aula"
                      >
                        Todos ({allTopics.length})
                      </button>

                      {hasSelection && (
                        <button
                          type="button"
                          onClick={() =>
                            setSelectedTopicsByLesson((prev) => ({
                              ...prev,
                              [lesson.id]: [],
                            }))
                          }
                          className="text-[10px] text-[#98a2b3] hover:text-rose-600 underline ml-1"
                        >
                          Limpar
                        </button>
                      )}
                    </div>

                    <button
                      type="button"
                      onClick={() => toggleExpandLesson(lesson.id)}
                      className="text-[11px] text-[#4a6b94] hover:text-[#344d6c] font-semibold flex items-center gap-1"
                    >
                      <span>{isExpanded ? 'Recolher lista' : `Ver ${allTopics.length} tópicos`}</span>
                      {isExpanded ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
                    </button>
                  </div>
                </div>

                {/* Topics Selection Checklist (Visible or Expanded) */}
                {isExpanded && (
                  <div className="p-3 bg-[#f8f9fa] border-b border-[#eaecf0] space-y-2">
                    <div className="flex items-center justify-between text-[11px] text-[#667085] pb-1">
                      <span>Marque os tópicos que deseja incluir no agendamento:</span>
                      <span>{selectedCount} de {allTopics.length} marcados</span>
                    </div>

                    <div className="space-y-1.5">
                      {allTopics.map((topic, idx) => {
                        const isSelected = selectedTopicIds.includes(topic.id);

                        return (
                          <div
                            key={topic.id}
                            className={`p-2.5 rounded-lg border transition flex items-center justify-between gap-2.5 ${
                              isSelected
                                ? 'bg-white border-[#4a6b94] shadow-xs'
                                : 'bg-white border-[#eaecf0] hover:border-[#d0d5dd]'
                            }`}
                          >
                            <label className="flex items-start gap-2.5 min-w-0 flex-1 cursor-pointer select-none">
                              <input
                                type="checkbox"
                                checked={isSelected}
                                onChange={() => handleToggleTopic(lesson.id, topic.id)}
                                className="mt-0.5 rounded border-[#d0d5dd] text-[#344d6c] focus:ring-[#344d6c] cursor-pointer"
                              />

                              <div className="min-w-0">
                                <div className="flex items-center gap-1.5 mb-0.5">
                                  <span className="text-[10px] font-semibold text-[#4a6b94] uppercase tracking-wider bg-[#edf3f8] px-1.5 py-0.2 rounded">
                                    {topic.label}
                                  </span>
                                  <span className="text-[10px] text-[#98a2b3]">
                                    ~{topic.estimatedMinutes} min
                                  </span>
                                </div>
                                <span
                                  className={`text-xs block ${
                                    isSelected ? 'font-semibold text-[#101828]' : 'text-[#344054]'
                                  }`}
                                >
                                  {topic.title}
                                </span>
                              </div>
                            </label>

                            {/* Quick 1-click schedule for this single individual topic */}
                            <button
                              type="button"
                              onClick={() => handleScheduleSelectedTopics(lesson, [topic.id])}
                              className="px-2 py-1 rounded bg-[#edf3f8] hover:bg-[#d6e3f0] text-[#344d6c] text-[10px] font-semibold flex items-center gap-1 shrink-0 transition"
                              title="Agendar horário apenas para este tópico individual"
                            >
                              <Calendar className="w-3 h-3 text-[#4a6b94]" />
                              <span>Agendar Só Este</span>
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* Card Action Footer: Schedule selected topics */}
                <div className="p-3 bg-white flex items-center justify-between gap-2 flex-wrap">
                  <div className="text-xs text-[#667085]">
                    {hasSelection ? (
                      <span className="font-semibold text-[#101828] flex items-center gap-1">
                        <Check className="w-3.5 h-3.5 text-[#039855]" />
                        {selectedCount} tópico{selectedCount > 1 ? 's' : ''} selecionado{selectedCount > 1 ? 's' : ''} para agendar
                      </span>
                    ) : (
                      <span>Nenhum tópico selecionado (clique em 1, 2 ou Todos acima)</span>
                    )}
                  </div>

                  <div className="flex items-center gap-2">
                    {/* Schedule in single session */}
                    <button
                      type="button"
                      disabled={!hasSelection}
                      onClick={() => handleScheduleSelectedTopics(lesson, undefined)}
                      className={`px-3 py-1.5 rounded text-xs font-semibold flex items-center gap-1.5 transition shadow-xs ${
                        hasSelection
                          ? 'bg-[#344d6c] hover:bg-[#25374e] text-white cursor-pointer'
                          : 'bg-[#eaecf0] text-[#98a2b3] cursor-not-allowed'
                      }`}
                      title={hasSelection ? 'Agendar tópicos selecionados no Google Agenda' : 'Selecione tópicos primeiro'}
                    >
                      <Calendar className="w-3.5 h-3.5" />
                      <span>
                        {hasSelection
                          ? `Agendar ${selectedCount} Tópico${selectedCount > 1 ? 's' : ''} no Google Agenda`
                          : 'Selecione Tópicos'}
                      </span>
                    </button>
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );

  // Render content for Already Scheduled Lessons
  const renderScheduledContent = () => (
    <div className="space-y-3">
      {/* Overdue Sessions Warning */}
      {overdueSessions > 0 && (
        <div className="flex items-center gap-2 p-2.5 rounded-lg border border-amber-300 bg-amber-50 text-amber-800 text-[11px] font-medium">
          <AlertCircle className="w-3.5 h-3.5 shrink-0" />
          <span>
            {overdueSessions} {overdueSessions === 1 ? 'sessão atrasada' : 'sessões atrasadas'} — marque como
            concluída ou remarque a data.
          </span>
        </div>
      )}

      {/* Stats and Filter Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 bg-[#f8f9fa] p-3 rounded-lg border border-[#eaecf0]">
        <div>
          <span className="font-heading font-semibold text-xs text-[#101828] flex items-center gap-1.5">
            <Calendar className="w-3.5 h-3.5 text-[#4a6b94]" />
            Aulas Já Agendadas
          </span>
          <p className="text-[11px] text-[#667085]">
            {completedSessions} de {totalSessions} sessões concluídas
          </p>
        </div>

        {/* Status filter buttons */}
        <div className="flex items-center gap-1 bg-[#e4e7ec] p-0.5 rounded text-[11px]">
          <button
            type="button"
            onClick={() => setFilterStatus('all')}
            className={`px-2.5 py-1 rounded transition font-heading font-semibold ${
              filterStatus === 'all'
                ? 'bg-white text-[#101828] shadow-xs'
                : 'text-[#475467] hover:text-[#101828]'
            }`}
          >
            Todas ({schedule.length})
          </button>
          <button
            type="button"
            onClick={() => setFilterStatus('pending')}
            className={`px-2.5 py-1 rounded transition font-heading font-semibold ${
              filterStatus === 'pending'
                ? 'bg-white text-[#101828] shadow-xs'
                : 'text-[#475467] hover:text-[#101828]'
            }`}
          >
            Pendentes ({schedule.filter((s) => !s.completed).length})
          </button>
          <button
            type="button"
            onClick={() => setFilterStatus('completed')}
            className={`px-2.5 py-1 rounded transition font-heading font-semibold ${
              filterStatus === 'completed'
                ? 'bg-white text-[#101828] shadow-xs'
                : 'text-[#475467] hover:text-[#101828]'
            }`}
          >
            Concluídas ({completedSessions})
          </button>
          <button
            type="button"
            onClick={() => setFilterStatus('overdue')}
            className={`px-2.5 py-1 rounded transition font-heading font-semibold ${
              filterStatus === 'overdue'
                ? 'bg-white text-rose-700 shadow-xs'
                : 'text-[#475467] hover:text-[#101828]'
            }`}
          >
            Atrasadas ({overdueSessions})
          </button>
        </div>
      </div>

      {/* Sessions List */}
      <div className="space-y-2.5">
        {filteredSchedule.length === 0 ? (
          <div className="p-8 rounded-lg border border-dashed border-[#eaecf0] text-center space-y-2 bg-[#f8f9fa]">
            <Calendar className="w-8 h-8 text-[#98a2b3] mx-auto" />
            <p className="text-xs font-semibold text-[#344054]">
              Nenhum horário de estudo agendado nesta categoria
            </p>
            <p className="text-[11px] text-[#667085] max-w-xs mx-auto">
              Selecione 1, 2 ou todos os tópicos de uma aula para agendar horários de acordo com seu tempo disponível.
            </p>
          </div>
        ) : (
          filteredSchedule.map((session) => {
            const sub = subjects.find((s) => s.id === session.subjectId);
            const les = lessons.find((l) => l.id === session.lessonId);
            const gcalUrl = generateGoogleCalendarUrl({
              title: session.title,
              description: `${sub ? `Matéria: ${sub.name}\n` : ''}${les ? `Aula: ${les.title}\n` : ''}${session.topic ? `Tópicos: ${session.topic}\n` : ''}${session.notes || ''}`,
              date: session.date,
              startTime: session.startTime || '19:00',
              endTime: session.endTime || '21:00',
              location: 'CIn / UFPE - Estudos Deep Learning',
            });

            return (
              <div
                key={session.id}
                className={`p-3 rounded-lg transition flex flex-col gap-2 shadow-xs border ${
                  session.completed
                    ? 'bg-[#fcfcfd] opacity-75 border-[#eaecf0]'
                    : 'bg-white border-[#eaecf0] hover:border-[#d0d5dd]'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  {/* Checkbox to Mark Completed */}
                  <div className="flex items-start gap-2.5 min-w-0 flex-1">
                    <button
                      type="button"
                      onClick={() => handleToggleComplete(session.id)}
                      className="mt-0.5 text-[#98a2b3] hover:text-[#039855] transition shrink-0"
                      title={session.completed ? 'Marcar como pendente' : 'Marcar como concluído'}
                    >
                      {session.completed ? (
                        <CheckCircle2 className="w-4 h-4 text-[#039855]" />
                      ) : (
                        <Circle className="w-4 h-4 text-[#98a2b3] hover:text-[#4a6b94]" />
                      )}
                    </button>

                    <div className="min-w-0">
                      <h4
                        className={`text-xs font-semibold leading-snug ${
                          session.completed
                            ? 'line-through text-[#98a2b3]'
                            : 'text-[#101828]'
                        }`}
                      >
                        {session.title}
                      </h4>

                      {sub && (
                        <span className="inline-block text-[11px] text-[#4a6b94] font-medium mt-0.5">
                          {sub.name} {sub.code ? `(${sub.code})` : ''}
                        </span>
                      )}

                      {session.topic && (
                        <p className="text-[11px] text-[#475467] mt-0.5">
                          <span className="font-semibold text-[#667085]">Foco:</span> {session.topic}
                        </p>
                      )}

                      {session.notes && (
                        <p className="text-[11px] text-[#475467] mt-1 italic bg-[#f2f4f7] px-2 py-0.5 rounded">
                          {session.notes}
                        </p>
                      )}
                    </div>
                  </div>

                  {/* Delete button */}
                  <button
                    type="button"
                    onClick={() => handleDeleteSession(session.id)}
                    className="p-1 rounded text-[#98a2b3] hover:text-rose-600 hover:bg-[#fee4e2] transition shrink-0"
                    title="Remover agendamento"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>

                {/* Bottom row with Date, Time and Google Agenda Action */}
                <div className="pt-2 border-t border-[#f2f4f7] flex items-center justify-between gap-2 text-[11px] flex-wrap">
                  <div className="flex items-center gap-2.5 text-[#344054]">
                    <span className="flex items-center gap-1 font-medium">
                      <Calendar className="w-3 h-3 text-[#4a6b94]" />
                      {session.date}
                    </span>
                    <span className="flex items-center gap-1 text-[#667085] font-mono">
                      <Clock className="w-3 h-3 text-[#98a2b3]" />
                      {session.startTime || '19:00'} - {session.endTime || '21:00'}
                    </span>
                    {isOverdue(session) && (
                      <span className="flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-semibold bg-rose-100 text-rose-700">
                        <AlertCircle className="w-3 h-3" />
                        Atrasada
                      </span>
                    )}
                  </div>

                  <div className="flex items-center gap-2">
                    {/* Open direct Google Agenda link */}
                    <a
                      href={gcalUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="px-2.5 py-1 rounded bg-[#edf3f8] hover:bg-[#d6e3f0] text-[#344d6c] flex items-center gap-1.5 text-[11px] font-semibold transition border border-[#b3cce2]"
                      title="Abrir diretamente no Google Agenda"
                    >
                      <Calendar className="w-3.5 h-3.5 text-[#4a6b94]" />
                      <span>Google Agenda</span>
                      <ExternalLink className="w-3 h-3 text-[#4a6b94]" />
                    </a>

                    {/* Download .ics */}
                    <button
                      type="button"
                      onClick={() =>
                        downloadIcsFile({
                          title: session.title,
                          description: session.notes,
                          date: session.date,
                          startTime: session.startTime || '19:00',
                          endTime: session.endTime || '21:00',
                        })
                      }
                      className="p-1 rounded text-[#98a2b3] hover:text-[#101828] hover:bg-[#f2f4f7] transition"
                      title="Baixar arquivo .ics"
                    >
                      <Download className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );

  return (
    <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-2 sm:p-4 overflow-y-auto font-sans">
      <div className="bg-white w-full max-w-6xl rounded-lg shadow-xl flex flex-col max-h-[94vh] overflow-hidden text-[#1d2939]">
        {/* Modal Header */}
        <div className="px-5 py-3.5 border-b border-[#f2f4f7] flex items-center justify-between bg-white shrink-0">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded bg-[#edf3f8] text-[#4a6b94]">
              <CalendarCheck className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="font-heading !text-base sm:!text-xl font-semibold text-[#101828]">
                  Programação de Estudos & Google Agenda
                </h2>
                {isGoogleAuthed ? (
                  <span className="hidden sm:inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
                    <ShieldCheck className="w-3 h-3 text-emerald-600" />
                    Google Calendar API Ativa
                  </span>
                ) : (
                  <button
                    type="button"
                    onClick={handleConnectGoogle}
                    disabled={isAuthenticating}
                    className="hidden sm:inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-semibold bg-[#eff8ff] hover:bg-[#d1e9ff] text-[#175cd3] border border-[#b2ddff] transition"
                    title="Conectar com Google Workspace para sincronização automática em segundo plano"
                  >
                    <LogIn className="w-3 h-3" />
                    <span>{isAuthenticating ? 'Conectando...' : 'Conectar Conta Google'}</span>
                  </button>
                )}
              </div>
              <p className="hidden sm:block text-xs text-[#667085]">
                {isGoogleAuthed
                  ? 'Os eventos são criados silenciosamente em segundo plano na sua conta oficial do Google Agenda.'
                  : 'Escolha se vai agendar 1 tópico, 2 tópicos ou a aula completa. Conecte sua conta para sincronizar direto sem redirecionar.'}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            {!isGoogleAuthed && (
              <button
                type="button"
                onClick={handleConnectGoogle}
                disabled={isAuthenticating}
                className="sm:hidden px-2 py-1 rounded bg-[#eff8ff] text-[#175cd3] text-[11px] font-semibold border border-[#b2ddff] flex items-center gap-1"
              >
                <LogIn className="w-3 h-3" />
                <span>{isAuthenticating ? '...' : 'Conectar Google'}</span>
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 text-[#98a2b3] hover:text-[#101828] rounded transition"
              title="Fechar"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Status Toast Banner */}
        {statusToast && (
          <div
            className={`px-4 py-2 border-b flex items-center justify-between gap-3 text-xs animate-fadeIn shrink-0 ${
              statusToast.type === 'success'
                ? 'bg-[#f6fef9] border-[#a6f4c5] text-[#027a48]'
                : statusToast.type === 'error'
                ? 'bg-[#fef3f2] border-[#fecdca] text-[#b42318]'
                : 'bg-[#eff8ff] border-[#b2ddff] text-[#175cd3]'
            }`}
          >
            <div className="flex items-center gap-2 min-w-0">
              {statusToast.type === 'success' ? (
                <CheckCircle2 className="w-4 h-4 shrink-0 text-[#12b76a]" />
              ) : statusToast.type === 'error' ? (
                <AlertCircle className="w-4 h-4 shrink-0 text-[#f04438]" />
              ) : (
                <Calendar className="w-4 h-4 shrink-0 text-[#175cd3]" />
              )}
              <span className="font-medium truncate">{statusToast.message}</span>
            </div>
            <button
              type="button"
              onClick={() => setStatusToast(null)}
              className="p-1 hover:opacity-75 transition shrink-0"
              title="Dispensar"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* Notice Banner when calendar URL is generated */}
        {calendarNotice && (
          <div className="bg-[#eff8ff] border-b border-[#b2ddff] px-4 py-2.5 flex items-center justify-between gap-3 text-xs text-[#175cd3] animate-fadeIn shrink-0">
            <div className="flex items-center gap-2 min-w-0">
              <Calendar className="w-4 h-4 text-[#175cd3] shrink-0" />
              <span className="truncate">
                <strong>Google Agenda preparado:</strong> &quot;{calendarNotice.title}&quot;
              </span>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <a
                href={calendarNotice.url}
                target="_blank"
                rel="noopener noreferrer"
                className="px-3 py-1 bg-[#175cd3] hover:bg-[#155eef] text-white rounded font-semibold flex items-center gap-1.5 shadow-xs transition"
              >
                <span>Abrir Google Agenda</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
              <button
                type="button"
                onClick={() => setCalendarNotice(null)}
                className="text-[#667085] hover:text-[#101828] p-1"
                title="Dispensar aviso"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}

        {/* Subheader Control Bar: View Switcher and Quick Schedule Date/Time */}
        <div className="bg-[#f8f9fa] border-b border-[#eaecf0] px-4 sm:px-5 py-2 sm:py-2.5 flex flex-wrap items-center justify-between gap-2 sm:gap-3 text-xs shrink-0">
          {/* View Mode Toggle */}
          <div className="flex items-center gap-1.5 bg-[#eaecf0] p-0.5 rounded">
            <button
              type="button"
              onClick={() => setActiveView('both')}
              className={`px-2.5 py-1 rounded text-xs font-semibold flex items-center gap-1.5 transition ${
                activeView === 'both'
                  ? 'bg-white text-[#101828] shadow-xs'
                  : 'text-[#475467] hover:text-[#101828]'
              }`}
            >
              <Layers className="w-3.5 h-3.5 text-[#4a6b94]" />
              <span className="hidden sm:inline">Lado a Lado (Ambos)</span>
              <span className="sm:hidden">Ambos</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveView('queue')}
              className={`px-2.5 py-1 rounded text-xs font-semibold flex items-center gap-1.5 transition ${
                activeView === 'queue'
                  ? 'bg-white text-[#101828] shadow-xs'
                  : 'text-[#475467] hover:text-[#101828]'
              }`}
            >
              <Compass className="w-3.5 h-3.5 text-[#4a6b94]" />
              <span className="hidden sm:inline">Próximas no Roadmap ({queueLessons.length})</span>
              <span className="sm:hidden">Roadmap ({queueLessons.length})</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveView('scheduled')}
              className={`px-2.5 py-1 rounded text-xs font-semibold flex items-center gap-1.5 transition ${
                activeView === 'scheduled'
                  ? 'bg-white text-[#101828] shadow-xs'
                  : 'text-[#475467] hover:text-[#101828]'
              }`}
            >
              <Calendar className="w-3.5 h-3.5 text-[#039855]" />
              <span className="hidden sm:inline">Já Agendadas ({schedule.length})</span>
              <span className="sm:hidden">Agendadas ({schedule.length})</span>
            </button>
          </div>
        </div>

        {/* Modal Main Content */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-5">
          {activeView === 'both' && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
              {/* Left: Next Lessons in Roadmap & Queue */}
              <div className="space-y-3 min-w-0">
                {renderQueueContent()}
              </div>

              {/* Right: Already Scheduled Sessions */}
              <div className="space-y-3 min-w-0">
                {renderScheduledContent()}
              </div>
            </div>
          )}

          {activeView === 'queue' && (
            <div className="max-w-4xl mx-auto w-full">
              {renderQueueContent()}
            </div>
          )}

          {activeView === 'scheduled' && (
            <div className="max-w-4xl mx-auto w-full">
              {renderScheduledContent()}
            </div>
          )}
        </div>
      </div>

      {/* Confirmation Dialog for Creating Events in Google Agenda (MANDATORY REQUIREMENT) */}
      <ConfirmDialog state={confirmModal} onChange={setConfirmModal} icon={<Calendar className="w-5 h-5" />} />
    </div>
  );
};
