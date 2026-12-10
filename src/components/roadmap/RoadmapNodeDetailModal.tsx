import React, { useState, useEffect } from 'react';
import {
  X,
  CheckCircle2,
  Clock,
  Circle,
  BookOpen,
  Plus,
  ExternalLink,
  GraduationCap,
  Sparkles,
  Layers,
  ArrowRight,
  Calendar,
  CalendarCheck,
  AlertCircle,
  ShieldCheck,
  LogIn,
} from 'lucide-react';
import { RoadmapNode, RoadmapItemStatus } from '../../types/roadmap';
import { Lesson, Subject, ScheduleSession } from '../../types/study';
import { openGoogleCalendarEvent } from '../../utils/calendarHelper';
import { googleCalendarService } from '../../services/googleCalendarService';
import { getAccessToken, initAuth, googleSignIn, AuthUser } from '../../services/googleAuthService';
import { ConfirmDialog, ConfirmDialogState, INITIAL_CONFIRM_DIALOG_STATE } from '../common/ConfirmDialog';

interface Props {
  node: RoadmapNode | null;
  onClose: () => void;
  status: RoadmapItemStatus;
  subtopicProgress: Record<string, boolean>;
  onToggleSubtopic: (subtopicId: string) => void;
  onSetStatus: (status: RoadmapItemStatus) => void;
  linkedLessons: Lesson[];
  subjects: Subject[];
  onOpenLesson: (lesson: Lesson) => void;
  onCreateLessonForNode: (node: RoadmapNode) => void;
  schedule: ScheduleSession[];
  onUpdateSchedule: (newSchedule: ScheduleSession[]) => void;
}

export const RoadmapNodeDetailModal: React.FC<Props> = ({
  node,
  onClose,
  status,
  subtopicProgress,
  onToggleSubtopic,
  onSetStatus,
  linkedLessons,
  subjects,
  onOpenLesson,
  onCreateLessonForNode,
  schedule,
  onUpdateSchedule,
}) => {
  const [showScheduler, setShowScheduler] = useState(false);
  const [selectedSubtopicIds, setSelectedSubtopicIds] = useState<string[]>([]);
  const [schedDate, setSchedDate] = useState(() => new Date().toISOString().split('T')[0]);
  const [schedStartTime, setSchedStartTime] = useState('19:00');
  const [schedEndTime, setSchedEndTime] = useState('21:00');
  const [justScheduled, setJustScheduled] = useState(false);
  const [isSyncingApi, setIsSyncingApi] = useState(false);
  const [statusToast, setStatusToast] = useState<{ message: string; type: 'success' | 'error' | 'info' } | null>(null);
  const [currentUser, setCurrentUser] = useState<AuthUser | null>(null);
  const [isGoogleAuthed, setIsGoogleAuthed] = useState(false);
  const [isAuthenticating, setIsAuthenticating] = useState(false);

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
      showToast('Conta Google conectada com sucesso! Eventos serão sincronizados em segundo plano.');
    } catch (err: any) {
      showToast(`Erro ao conectar conta Google: ${err.message}`, 'error');
    } finally {
      setIsAuthenticating(false);
    }
  };

  // Mandatory confirmation dialog for mutation
  const [confirmModal, setConfirmModal] = useState<ConfirmDialogState>(INITIAL_CONFIRM_DIALOG_STATE);

  const showToast = (message: string, type: 'success' | 'error' | 'info' = 'success') => {
    setStatusToast({ message, type });
    setTimeout(() => {
      setStatusToast((curr) => (curr?.message === message ? null : curr));
    }, 4500);
  };

  if (!node) return null;

  // "Available" = not yet marked done; falls back to the full list if everything is already done
  const availableForScheduling = node.subtopics.filter((s) => !subtopicProgress[s.id]);

  const toggleSubtopicSelection = (subtopicId: string) => {
    setSelectedSubtopicIds((prev) =>
      prev.includes(subtopicId) ? prev.filter((id) => id !== subtopicId) : [...prev, subtopicId]
    );
  };

  const handleSelectCountPreset = (count: number | 'all') => {
    const list = availableForScheduling.length > 0 ? availableForScheduling : node.subtopics;
    const selected = count === 'all' ? list.map((s) => s.id) : list.slice(0, count).map((s) => s.id);
    setSelectedSubtopicIds(selected);

    const duration = typeof count === 'number' ? count : Math.min(Math.max(list.length, 2), 4);
    const startHour = parseInt(schedStartTime.split(':')[0], 10) || 19;
    const startMin = schedStartTime.split(':')[1] || '00';
    const endHour = (startHour + duration) % 24;
    setSchedEndTime(`${String(endHour).padStart(2, '0')}:${startMin}`);

    setShowScheduler(true);
  };

  // Perform event creation silently via Google Calendar API or URL intent
  const executeCreateCalendarEvent = async (title: string, description: string) => {
    setIsSyncingApi(true);
    try {
      const token = await getAccessToken();
      if (token) {
        await googleCalendarService.createEvent({
          summary: `[Estudo DL] ${title}`,
          description,
          date: schedDate,
          startTime: schedStartTime,
          endTime: schedEndTime,
          location: 'CIn/UFPE · Deep Learning',
        });
        showToast(`Sessão agendada silenciosamente no seu Google Agenda!`, 'success');
        return;
      }
    } catch (err: any) {
      console.warn('Silent Google Calendar API failed, falling back to URL intent:', err);
    } finally {
      setIsSyncingApi(false);
    }

    // Fallback: open Google Calendar in browser
    openGoogleCalendarEvent({
      title,
      description,
      date: schedDate,
      startTime: schedStartTime,
      endTime: schedEndTime,
      location: 'CIn / UFPE - Estudos Deep Learning',
    });
  };

  const handleScheduleSelectedSubtopics = () => {
    const selectedNames = node.subtopics
      .filter((s) => selectedSubtopicIds.includes(s.id))
      .map((s) => s.name);
    if (selectedNames.length === 0) return;

    const title = `${node.title}: ${selectedNames.join(', ')}`;
    const description = [
      `Módulo do Roadmap: ${node.title}`,
      `Habilidades selecionadas (${selectedNames.length}):`,
      ...selectedNames.map((n, i) => `  ${i + 1}. ${n}`),
      `Descrição do Módulo: ${node.description}`,
    ].join('\n');

    setConfirmModal({
      isOpen: true,
      title: 'Confirmar Agendamento no Google Agenda',
      description: `Deseja agendar o estudo de "${title}" para ${schedDate} das ${schedStartTime} às ${schedEndTime}? O evento será sincronizado diretamente com seu Google Agenda.`,
      confirmLabel: 'Sim, Agendar no Google Agenda',
      onConfirm: async () => {
        const newSession: ScheduleSession = {
          id: `sched_${Date.now()}`,
          title,
          topic: selectedNames.join(', '),
          date: schedDate,
          startTime: schedStartTime,
          endTime: schedEndTime,
          completed: false,
          category: 'estudo',
          roadmapNodeId: node.id,
          roadmapSubtopicIds: [...selectedSubtopicIds],
        };

        onUpdateSchedule([newSession, ...schedule]);
        await executeCreateCalendarEvent(title, description);

        setSelectedSubtopicIds([]);
        setShowScheduler(false);
        setJustScheduled(true);
        setTimeout(() => setJustScheduled(false), 3000);
      },
    });
  };

  const suggestedSubject = subjects.find(
    (s) => s.code?.toUpperCase() === node.suggestedSubjectCode?.toUpperCase()
  );

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-xs p-3 sm:p-6 overflow-y-auto">
      <div className="relative w-full max-w-2xl rounded bg-white border border-[#eaecf0] shadow-xl overflow-hidden flex flex-col max-h-[90vh]">
        {/* Header */}
        <div className="flex items-start justify-between px-5 py-4 border-b border-[#eaecf0] bg-white">
          <div className="min-w-0 pr-4">
            <div className="flex items-center gap-2 flex-wrap mb-1">
              <span className="px-2 py-0.5 rounded text-[11px] font-semibold bg-[#e8eef5] text-[#4a6b94]">
                {node.group}
              </span>
              <span
                className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase ${
                  node.importance === 'fundamental'
                    ? 'bg-[#fee4e2] text-[#d92d20]'
                    : node.importance === 'essencial'
                    ? 'bg-[#fef0c7] text-[#b54708]'
                    : 'bg-[#eaecf0] text-[#344054]'
                }`}
              >
                {node.importance}
              </span>
            </div>
            <h3 className="font-heading text-lg sm:text-xl font-semibold text-[#101828]">
              {node.title}
            </h3>
            <p className="text-xs text-[#667085] font-mono mt-0.5">
              Original: {node.titleEn}
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {isGoogleAuthed ? (
              <span className="hidden sm:inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
                <ShieldCheck className="w-3 h-3 text-emerald-600" />
                Google Calendar Sync
              </span>
            ) : (
              <button
                type="button"
                onClick={handleConnectGoogle}
                disabled={isAuthenticating}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded text-[11px] font-semibold bg-[#eff8ff] hover:bg-[#d1e9ff] text-[#175cd3] border border-[#b2ddff] transition"
                title="Conectar com o Google Agenda para agendar sem redirecionar"
              >
                <LogIn className="w-3 h-3" />
                <span>{isAuthenticating ? 'Conectando...' : 'Conectar Google'}</span>
              </button>
            )}

            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded text-[#98a2b3] hover:text-[#344054] hover:bg-[#f2f4f7] transition"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Status Toast Notification */}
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

        {/* Content Body */}
        <div className="p-5 overflow-y-auto space-y-5 text-xs text-[#344054] flex-1">
          {/* Status Changer Bar */}
          <div className="p-3 rounded bg-[#f8f9fa] border border-[#eaecf0] flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
            <div>
              <span className="text-[11px] text-[#667085] font-medium block">
                Status no seu Aprendizado:
              </span>
              <div className="flex items-center gap-1.5 mt-0.5">
                {status === 'completed' && (
                  <span className="flex items-center gap-1 font-semibold text-[#027a48]">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>Concluído / Dominado</span>
                  </span>
                )}
                {status === 'in_progress' && (
                  <span className="flex items-center gap-1 font-semibold text-[#175cd3]">
                    <Clock className="w-3.5 h-3.5" />
                    <span>Em Andamento</span>
                  </span>
                )}
                {status === 'pending' && (
                  <span className="flex items-center gap-1 font-semibold text-[#667085]">
                    <Circle className="w-3.5 h-3.5" />
                    <span>A Estudar / Pendente</span>
                  </span>
                )}
              </div>
            </div>

            <div className="flex items-center gap-1.5 flex-wrap">
              <button
                type="button"
                onClick={() => onSetStatus('pending')}
                className={`px-2.5 py-1 rounded text-xs font-medium border transition ${
                  status === 'pending'
                    ? 'bg-white border-[#d0d5dd] text-[#101828] shadow-xs'
                    : 'bg-transparent border-transparent text-[#667085] hover:bg-[#eaecf0]'
                }`}
              >
                A Estudar
              </button>
              <button
                type="button"
                onClick={() => onSetStatus('in_progress')}
                className={`px-2.5 py-1 rounded text-xs font-medium border transition ${
                  status === 'in_progress'
                    ? 'bg-[#eff8ff] border-[#b2ddff] text-[#175cd3] shadow-xs'
                    : 'bg-transparent border-transparent text-[#667085] hover:bg-[#eaecf0]'
                }`}
              >
                Em Andamento
              </button>
              <button
                type="button"
                onClick={() => onSetStatus('completed')}
                className={`px-2.5 py-1 rounded text-xs font-medium border transition ${
                  status === 'completed'
                    ? 'bg-[#ecfdf3] border-[#a6f4c5] text-[#027a48] shadow-xs'
                    : 'bg-transparent border-transparent text-[#667085] hover:bg-[#eaecf0]'
                }`}
              >
                Concluído
              </button>
            </div>
          </div>

          {/* Description */}
          <div>
            <h4 className="font-heading font-semibold text-[#101828] mb-1">
              Sobre este Conteúdo
            </h4>
            <p className="text-xs text-[#475467] leading-relaxed">
              {node.description}
            </p>
          </div>

          {/* Suggested Subject in CIn/UFPE */}
          {suggestedSubject && (
            <div className="p-3 rounded bg-[#f8f9fa] border border-[#eaecf0] flex items-center justify-between gap-3">
              <div className="flex items-center gap-2 min-w-0">
                <div className="p-1.5 rounded bg-[#e8eef5] text-[#4a6b94]">
                  <GraduationCap className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <span className="text-[10px] uppercase font-bold text-[#667085] tracking-wider block">
                    Matéria Correspondente no CIn/UFPE:
                  </span>
                  <p className="text-xs font-heading font-semibold text-[#101828] truncate">
                    [{suggestedSubject.code}] {suggestedSubject.name}
                  </p>
                </div>
              </div>
            </div>
          )}

          {/* Subtopics Checklist */}
          {node.subtopics && node.subtopics.length > 0 && (
            <div>
              <div className="flex items-center justify-between mb-2 gap-2 flex-wrap">
                <h4 className="font-heading font-semibold text-[#101828]">
                  Tópicos e Habilidades ({node.subtopics.length})
                </h4>
                <button
                  type="button"
                  onClick={() => {
                    if (!showScheduler && selectedSubtopicIds.length === 0) {
                      const list = availableForScheduling.length > 0 ? availableForScheduling : node.subtopics;
                      if (list.length > 0) {
                        setSelectedSubtopicIds([list[0].id]);
                      }
                    }
                    setShowScheduler(!showScheduler);
                  }}
                  className={`text-[11px] font-semibold flex items-center gap-1.5 px-2.5 py-1 rounded border transition ${
                    showScheduler
                      ? 'bg-[#edf3f8] border-[#4a6b94] text-[#4a6b94]'
                      : 'border-[#d0d5dd] text-[#4a6b94] hover:bg-[#f2f4f7]'
                  }`}
                >
                  <Calendar className="w-3.5 h-3.5" />
                  <span>{showScheduler ? 'Recolher Agendador' : 'Agendar Estudo'}</span>
                </button>
              </div>
              <p className="text-[11px] text-[#667085] mb-2">
                Marque conforme for estudando
              </p>
              <div className="space-y-1.5">
                {node.subtopics.map((sub) => {
                  const isChecked = !!subtopicProgress[sub.id];
                  return (
                    <button
                      key={sub.id}
                      type="button"
                      onClick={() => onToggleSubtopic(sub.id)}
                      className="w-full text-left p-2.5 rounded border border-[#eaecf0] hover:border-[#d0d5dd] bg-white transition flex items-center gap-2.5"
                    >
                      <span
                        className={`w-4 h-4 rounded flex items-center justify-center shrink-0 border transition ${
                          isChecked
                            ? 'bg-[#039855] border-[#039855] text-white'
                            : 'border-[#d0d5dd] bg-white text-transparent'
                        }`}
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                      </span>
                      <span
                        className={`text-xs ${
                          isChecked
                            ? 'line-through text-[#98a2b3]'
                            : 'text-[#344054]'
                        }`}
                      >
                        {sub.name}
                      </span>
                    </button>
                  );
                })}
              </div>

              {/* Scheduler panel — one entry point, pick which topics go into this time slot */}
              {showScheduler && (
                <div className="mt-3 p-3.5 rounded bg-[#f8f9fa] border border-[#eaecf0] space-y-3">
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <span className="text-xs font-heading font-semibold text-[#101828] block">
                      Quais tópicos você quer agendar nesta sessão?
                    </span>
                    <span className="text-[11px] text-[#667085]">
                      {selectedSubtopicIds.length} selecionado(s)
                    </span>
                  </div>

                  {/* Quick Presets for Topic Count & Duration */}
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span className="text-[10px] text-[#667085] font-semibold uppercase tracking-wider">
                      Tempo:
                    </span>
                    <button
                      type="button"
                      onClick={() => handleSelectCountPreset(1)}
                      className={`px-2 py-0.5 rounded text-[11px] font-medium transition ${
                        selectedSubtopicIds.length === 1
                          ? 'bg-[#344d6c] text-white shadow-xs'
                          : 'bg-white border border-[#d0d5dd] hover:bg-[#f2f4f7] text-[#344054]'
                      }`}
                    >
                      1 Tópico (~1h)
                    </button>
                    {node.subtopics.length >= 2 && (
                      <button
                        type="button"
                        onClick={() => handleSelectCountPreset(2)}
                        className={`px-2 py-0.5 rounded text-[11px] font-medium transition ${
                          selectedSubtopicIds.length === 2
                            ? 'bg-[#344d6c] text-white shadow-xs'
                            : 'bg-white border border-[#d0d5dd] hover:bg-[#f2f4f7] text-[#344054]'
                        }`}
                      >
                        2 Tópicos (~2h)
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => handleSelectCountPreset('all')}
                      className={`px-2 py-0.5 rounded text-[11px] font-medium transition ${
                        selectedSubtopicIds.length === (availableForScheduling.length > 0 ? availableForScheduling.length : node.subtopics.length)
                          ? 'bg-[#344d6c] text-white shadow-xs'
                          : 'bg-white border border-[#d0d5dd] hover:bg-[#f2f4f7] text-[#344054]'
                      }`}
                    >
                      Todos ({availableForScheduling.length > 0 ? availableForScheduling.length : node.subtopics.length})
                    </button>
                  </div>

                  <div className="space-y-1.5">
                    {(availableForScheduling.length > 0 ? availableForScheduling : node.subtopics).map((sub) => {
                      const isSelected = selectedSubtopicIds.includes(sub.id);
                      return (
                        <label
                          key={sub.id}
                          className={`flex items-center gap-2.5 p-2 rounded border transition cursor-pointer ${
                            isSelected
                              ? 'bg-[#eff8ff] border-[#b2ddff]'
                              : 'bg-white border-[#eaecf0] hover:border-[#d0d5dd]'
                          }`}
                        >
                          <input
                            type="checkbox"
                            checked={isSelected}
                            onChange={() => toggleSubtopicSelection(sub.id)}
                            className="w-3.5 h-3.5 accent-[#4a6b94]"
                          />
                          <span className={`text-xs ${isSelected ? 'text-[#175cd3] font-semibold' : 'text-[#344054]'}`}>
                            {sub.name}
                          </span>
                        </label>
                      );
                    })}
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                    <input
                      type="date"
                      value={schedDate}
                      onChange={(e) => setSchedDate(e.target.value)}
                      className="ds-input text-xs"
                    />
                    <input
                      type="time"
                      value={schedStartTime}
                      onChange={(e) => setSchedStartTime(e.target.value)}
                      className="ds-input text-xs font-mono"
                    />
                    <input
                      type="time"
                      value={schedEndTime}
                      onChange={(e) => setSchedEndTime(e.target.value)}
                      className="ds-input text-xs font-mono"
                    />
                  </div>

                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <span className="text-[11px] text-[#667085]">
                      {selectedSubtopicIds.length > 0
                        ? `Cria uma sessão com ${selectedSubtopicIds.length} tópico${selectedSubtopicIds.length > 1 ? 's' : ''}.`
                        : 'Selecione ao menos um tópico.'}
                    </span>
                    <button
                      type="button"
                      disabled={selectedSubtopicIds.length === 0}
                      onClick={handleScheduleSelectedSubtopics}
                      className="ds-btn-primary py-1.5 px-3 text-xs flex items-center gap-1.5 disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                      <CalendarCheck className="w-3.5 h-3.5" />
                      <span>
                        {selectedSubtopicIds.length === 1
                          ? 'Agendar 1 Tópico no Google Agenda'
                          : selectedSubtopicIds.length > 1
                          ? `Agendar ${selectedSubtopicIds.length} Tópicos no Google Agenda`
                          : 'Selecione ao menos 1 tópico'}
                      </span>
                    </button>
                  </div>
                </div>
              )}

              {justScheduled && !showScheduler && (
                <div className="mt-3 p-3 rounded bg-[#f6fef9] border border-[#a6f4c5] text-[#027a48] text-xs font-medium flex items-center gap-1.5">
                  <CalendarCheck className="w-3.5 h-3.5" />
                  <span>Sessão agendada e adicionada ao seu cronograma!</span>
                </div>
              )}
            </div>
          )}

          {/* Linked Lessons from the user's schedule */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <h4 className="font-heading font-semibold text-[#101828] flex items-center gap-1.5">
                <Layers className="w-3.5 h-3.5 text-[#4a6b94]" />
                <span>Aulas Vinculadas no seu Cronograma ({linkedLessons.length})</span>
              </h4>
            </div>

            {linkedLessons.length === 0 ? (
              <div className="p-4 rounded border border-dashed border-[#eaecf0] text-center text-[#667085] bg-[#f8f9fa] space-y-2">
                <p>Nenhuma aula criada diretamente para este tópico ainda.</p>
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onCreateLessonForNode(node);
                  }}
                  className="ds-btn-secondary inline-flex items-center gap-1.5 py-1.5 px-3 text-xs"
                >
                  <Plus className="w-3.5 h-3.5 text-[#4a6b94]" />
                  <span>Criar Primeira Aula sobre este Tema</span>
                </button>
              </div>
            ) : (
              <div className="space-y-2">
                {linkedLessons.map((lesson) => {
                  const subject = subjects.find((s) => s.id === lesson.subjectId);
                  return (
                    <div
                      key={lesson.id}
                      className="p-3 rounded border border-[#eaecf0] bg-white flex items-center justify-between gap-3 shadow-2xs hover:border-[#d0d5dd] transition"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          {subject && (
                            <span className="px-1.5 py-0.2 rounded text-[10px] font-semibold bg-[#e8eef5] text-[#4a6b94]">
                              {subject.code || subject.name}
                            </span>
                          )}
                          <span
                            className={`px-1.5 py-0.2 rounded text-[10px] font-bold uppercase ${
                              lesson.status === 'concluida'
                                ? 'bg-[#d1fadf] text-[#027a48]'
                                : lesson.status === 'em_andamento'
                                ? 'bg-[#e0f2fe] text-[#0369a1]'
                                : 'bg-[#f2f4f7] text-[#475467]'
                            }`}
                          >
                            {lesson.status === 'concluida'
                              ? 'Concluída'
                              : lesson.status === 'em_andamento'
                              ? 'Em Andamento'
                              : 'A Assistir'}
                          </span>
                        </div>
                        <h5 className="font-heading font-semibold text-xs text-[#101828] mt-1 truncate">
                          {lesson.title}
                        </h5>
                        <p className="text-[11px] text-[#667085] truncate">
                          {lesson.specificTopic}
                        </p>
                      </div>

                      <button
                        type="button"
                        onClick={() => {
                          onClose();
                          onOpenLesson(lesson);
                        }}
                        className="ds-btn-secondary py-1 px-2.5 text-xs flex items-center gap-1 shrink-0"
                      >
                        <span>Abrir Aula</span>
                        <ArrowRight className="w-3 h-3 text-[#667085]" />
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* Footer Actions */}
        <div className="px-5 py-3 border-t border-[#eaecf0] bg-[#f8f9fa] flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => {
              onClose();
              onCreateLessonForNode(node);
            }}
            className="ds-btn-primary py-1.5 px-3.5 text-xs flex items-center gap-1.5"
          >
            <Plus className="w-4 h-4" />
            <span>Criar Aula deste Tópico no Cronograma</span>
          </button>

          <button
            type="button"
            onClick={onClose}
            className="ds-btn-secondary py-1.5 px-4 text-xs font-semibold"
          >
            Fechar
          </button>
        </div>
      </div>

      {/* Confirmation Dialog for Creating Events in Google Agenda (MANDATORY REQUIREMENT) */}
      <ConfirmDialog state={confirmModal} onChange={setConfirmModal} icon={<Calendar className="w-5 h-5" />} />
    </div>
  );
};
