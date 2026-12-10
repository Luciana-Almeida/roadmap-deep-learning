import React, { useState, useEffect } from 'react';
import {
  X,
  HardDrive,
  Calendar,
  FileText,
  CheckSquare,
  RefreshCw,
  Plus,
  Trash2,
  ExternalLink,
  Search,
  CheckCircle2,
  AlertCircle,
  FolderPlus,
  Upload,
  CalendarPlus,
  Clock,
  User as UserIcon,
  Folder,
  File,
  ShieldCheck,
  Copy,
  Check,
} from 'lucide-react';
import {
  initAuth,
  googleSignIn,
  signInViaGsi,
  getAccessToken,
  AuthUser,
  openAppInNewTab,
} from '../../services/googleAuthService';
import { googleDriveService, DriveFileItem } from '../../services/googleDriveService';
import { googleCalendarService, GoogleCalendarEvent } from '../../services/googleCalendarService';
import { googleDocsService, GoogleDocItem } from '../../services/googleDocsService';
import { googleTasksService, GoogleTaskItem, GoogleTaskList } from '../../services/googleTasksService';
import { AppStudyState, ScheduleSession } from '../../types/study';
import { ConfirmDialog, ConfirmDialogState, INITIAL_CONFIRM_DIALOG_STATE } from '../common/ConfirmDialog';

interface Props {
  isOpen: boolean;
  onClose: () => void;
  state: AppStudyState;
  initialTab?: 'drive' | 'calendar' | 'docs' | 'tasks';
}

export const GoogleWorkspaceHubModal: React.FC<Props> = ({
  isOpen,
  onClose,
  state,
  initialTab = 'drive',
}) => {
  const [activeTab, setActiveTab] = useState<'drive' | 'calendar' | 'docs' | 'tasks'>(initialTab);
  const [currentUser, setCurrentUser] = useState<AuthUser | null>(null);
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [isAuthenticating, setIsAuthenticating] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [copiedDomain, setCopiedDomain] = useState(false);
  const [statusToast, setStatusToast] = useState<string | null>(null);

  // Drive state
  const [driveFiles, setDriveFiles] = useState<DriveFileItem[]>([]);
  const [isDriveLoading, setIsDriveLoading] = useState(false);
  const [driveSearch, setDriveSearch] = useState('');
  const [isUploadingBackup, setIsUploadingBackup] = useState(false);

  // Calendar state
  const [calendarEvents, setCalendarEvents] = useState<GoogleCalendarEvent[]>([]);
  const [isCalendarLoading, setIsCalendarLoading] = useState(false);
  const [isSyncingSchedule, setIsSyncingSchedule] = useState(false);
  const [newEventTitle, setNewEventTitle] = useState('');
  const [newEventDate, setNewEventDate] = useState(() => new Date().toISOString().split('T')[0]);
  const [newEventStartTime, setNewEventStartTime] = useState('19:00');
  const [newEventEndTime, setNewEventEndTime] = useState('20:30');
  const [showAddEventForm, setShowAddEventForm] = useState(false);

  // Recurrence (mirrors the Google Calendar app's own "Repetir" picker)
  type RecurrencePreset = 'none' | 'daily' | 'weekly' | 'monthly' | 'yearly' | 'custom';
  const [recurrencePreset, setRecurrencePreset] = useState<RecurrencePreset>('none');
  const [customInterval, setCustomInterval] = useState(1);
  const [customUnit, setCustomUnit] = useState<'day' | 'week' | 'month' | 'year'>('week');
  const [customByDay, setCustomByDay] = useState<string[]>([]);
  const [customEndMode, setCustomEndMode] = useState<'never' | 'onDate' | 'afterCount'>('never');
  const [customEndDate, setCustomEndDate] = useState('');
  const [customEndCount, setCustomEndCount] = useState(1);

  const WEEKDAYS: { code: string; label: string }[] = [
    { code: 'SU', label: 'D' },
    { code: 'MO', label: 'S' },
    { code: 'TU', label: 'T' },
    { code: 'WE', label: 'Q' },
    { code: 'TH', label: 'Q' },
    { code: 'FR', label: 'S' },
    { code: 'SA', label: 'S' },
  ];

  const toggleCustomByDay = (code: string) => {
    setCustomByDay((prev) => (prev.includes(code) ? prev.filter((d) => d !== code) : [...prev, code]));
  };

  const buildRecurrenceRule = (): string[] | undefined => {
    if (recurrencePreset === 'none') return undefined;

    if (recurrencePreset !== 'custom') {
      const freqByPreset: Record<string, string> = { daily: 'DAILY', weekly: 'WEEKLY', monthly: 'MONTHLY', yearly: 'YEARLY' };
      return [`RRULE:FREQ=${freqByPreset[recurrencePreset]}`];
    }

    const freqByUnit: Record<string, string> = { day: 'DAILY', week: 'WEEKLY', month: 'MONTHLY', year: 'YEARLY' };
    const parts = [`FREQ=${freqByUnit[customUnit]}`];
    if (customInterval > 1) parts.push(`INTERVAL=${customInterval}`);
    if (customUnit === 'week' && customByDay.length > 0) parts.push(`BYDAY=${customByDay.join(',')}`);
    if (customEndMode === 'onDate' && customEndDate) {
      parts.push(`UNTIL=${customEndDate.replace(/-/g, '')}T235959Z`);
    } else if (customEndMode === 'afterCount') {
      parts.push(`COUNT=${Math.max(1, customEndCount)}`);
    }
    return [`RRULE:${parts.join(';')}`];
  };

  const resetRecurrence = () => {
    setRecurrencePreset('none');
    setCustomInterval(1);
    setCustomUnit('week');
    setCustomByDay([]);
    setCustomEndMode('never');
    setCustomEndDate('');
    setCustomEndCount(1);
  };

  // Docs state
  const [docsList, setDocsList] = useState<GoogleDocItem[]>([]);
  const [isDocsLoading, setIsDocsLoading] = useState(false);
  const [isCreatingDoc, setIsCreatingDoc] = useState(false);
  const [newDocSubjectId, setNewDocSubjectId] = useState(state.subjects[0]?.id || '');
  const [newDocLessonId, setNewDocLessonId] = useState('');

  // Tasks state
  const [taskLists, setTaskLists] = useState<GoogleTaskList[]>([]);
  const [activeTaskListId, setActiveTaskListId] = useState<string>('@default');
  const [tasks, setTasks] = useState<GoogleTaskItem[]>([]);
  const [isTasksLoading, setIsTasksLoading] = useState(false);
  const [newTaskTitle, setNewTaskTitle] = useState('');
  const [newTaskNotes, setNewTaskNotes] = useState('');
  const [newTaskDue, setNewTaskDue] = useState('');
  const [isExportingActivities, setIsExportingActivities] = useState(false);

  // Confirmation Modal for Destructive Operations (MANDATORY RULE)
  const [confirmDialog, setConfirmDialog] = useState<ConfirmDialogState>({
    ...INITIAL_CONFIRM_DIALOG_STATE,
    confirmLabel: 'Excluir',
  });

  const showToast = (msg: string) => {
    setStatusToast(msg);
    setTimeout(() => setStatusToast(null), 4000);
  };

  // If a call fails because the cached Google token expired mid-session, drop back
  // to the sign-in screen instead of leaving a stale "Conectado" state on screen.
  const handlePossibleAuthExpiry = (err: any) => {
    if (err?.message?.includes('Autenticação com o Google Workspace necessária')) {
      setIsAuthenticated(false);
    }
  };

  // Shared loading/error wrapper for the "load list from Google API" calls below
  const runWithLoadingGuard = async (
    setLoading: React.Dispatch<React.SetStateAction<boolean>>,
    errorPrefix: string,
    fn: () => Promise<void>
  ) => {
    setLoading(true);
    try {
      await fn();
    } catch (err: any) {
      handlePossibleAuthExpiry(err);
      showToast(`${errorPrefix}: ${err.message}`);
    } finally {
      setLoading(false);
    }
  };

  // Auth listener
  useEffect(() => {
    const unsubscribe = initAuth(
      (user, token) => {
        setCurrentUser(user);
        setIsAuthenticated(true);
        setAuthError(null);
      },
      () => {
        setCurrentUser(null);
        setIsAuthenticated(false);
      }
    );
    return () => unsubscribe();
  }, []);

  // Update tab if initialTab changes
  useEffect(() => {
    if (isOpen) {
      setActiveTab(initialTab);
    }
  }, [isOpen, initialTab]);

  // Load data when authenticated and tab changes
  useEffect(() => {
    if (!isOpen || !isAuthenticated) return;

    if (activeTab === 'drive') {
      loadDriveFiles();
    } else if (activeTab === 'calendar') {
      loadCalendarEvents();
    } else if (activeTab === 'docs') {
      loadDocs();
    } else if (activeTab === 'tasks') {
      loadTaskListsAndTasks();
    }
  }, [isOpen, isAuthenticated, activeTab]);

  const handleSignIn = async () => {
    setIsAuthenticating(true);
    setAuthError(null);
    try {
      const res = await googleSignIn();
      if (res) {
        setCurrentUser(res.user);
        setIsAuthenticated(true);
        showToast(`Conectado como ${res.user.displayName || res.user.email || 'Usuário Google'}`);
      }
    } catch (err: any) {
      setAuthError(err.message || 'Erro ao realizar login com o Google');
    } finally {
      setIsAuthenticating(false);
    }
  };

  const handleSignInViaGsiDirect = async () => {
    setIsAuthenticating(true);
    setAuthError(null);
    try {
      const res = await signInViaGsi();
      if (res) {
        setCurrentUser(res.user);
        setIsAuthenticated(true);
        showToast(`Conectado com sucesso via Google Identity Services como ${res.user.displayName || res.user.email || 'Usuário Google'}`);
      }
    } catch (err: any) {
      setAuthError(err.message || 'Erro ao realizar login via Google Identity Services');
    } finally {
      setIsAuthenticating(false);
    }
  };

  // ==================== DRIVE ACTIONS ====================
  const loadDriveFiles = () =>
    runWithLoadingGuard(setIsDriveLoading, 'Erro ao carregar arquivos', async () => {
      const q = driveSearch.trim() ? `name contains '${driveSearch.replace(/'/g, "\\'")}' and trashed = false` : 'trashed = false';
      const files = await googleDriveService.listFiles(q);
      setDriveFiles(files);
    });

  const handleCreateStudyFolder = async () => {
    try {
      const folder = await googleDriveService.createFolder('Mentor-Core · CIn/UFPE Estudos');
      showToast(`Pasta "${folder.name}" criada no Google Drive!`);
      loadDriveFiles();
    } catch (err: any) {
      showToast(`Erro ao criar pasta: ${err.message}`);
    }
  };

  const handleUploadBackupToDrive = async () => {
    setIsUploadingBackup(true);
    try {
      const fileName = `MentorCore_Backup_${new Date().toISOString().split('T')[0]}`;
      await googleDriveService.uploadBackupJson(fileName, state);
      showToast(`Backup salvo com sucesso no seu Google Drive (${fileName}.json)!`);
      loadDriveFiles();
    } catch (err: any) {
      showToast(`Erro ao salvar backup no Drive: ${err.message}`);
    } finally {
      setIsUploadingBackup(false);
    }
  };

  const requestDeleteDriveFile = (file: DriveFileItem) => {
    setConfirmDialog({
      isOpen: true,
      title: 'Excluir arquivo do Google Drive',
      description: `Tem certeza que deseja excluir permanentemente o item "${file.name}" do seu Google Drive? Esta ação não pode ser desfeita.`,
      confirmLabel: 'Excluir Arquivo',
      onConfirm: async () => {
        try {
          await googleDriveService.deleteFile(file.id);
          showToast(`Arquivo "${file.name}" excluído do Google Drive.`);
          setDriveFiles((prev) => prev.filter((f) => f.id !== file.id));
        } catch (err: any) {
          showToast(`Erro ao excluir: ${err.message}`);
        }
      },
    });
  };

  // ==================== CALENDAR ACTIONS ====================
  const loadCalendarEvents = () =>
    runWithLoadingGuard(setIsCalendarLoading, 'Erro ao carregar eventos', async () => {
      const events = await googleCalendarService.listUpcomingEvents(30);
      setCalendarEvents(events);
    });

  const handleCreateCustomEvent = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newEventTitle.trim()) return;

    try {
      await googleCalendarService.createEvent({
        summary: `[CIn UFPE] ${newEventTitle.trim()}`,
        date: newEventDate,
        startTime: newEventStartTime,
        endTime: newEventEndTime,
        description: 'Sessão de estudos focada da Especialização em Deep Learning.',
        recurrence: buildRecurrenceRule(),
      });
      showToast('Sessão agendada na sua Google Agenda!');
      setNewEventTitle('');
      setShowAddEventForm(false);
      resetRecurrence();
      loadCalendarEvents();
    } catch (err: any) {
      showToast(`Erro ao agendar evento: ${err.message}`);
    }
  };

  const handleSyncPendingSchedule = async () => {
    const pendingSessions = (state.schedule || []).filter((s) => !s.completed);
    if (pendingSessions.length === 0) {
      showToast('Nenhuma sessão de estudo pendente no cronograma local.');
      return;
    }

    setIsSyncingSchedule(true);
    let successCount = 0;
    try {
      for (const session of pendingSessions.slice(0, 10)) {
        await googleCalendarService.syncStudySession(session);
        successCount++;
      }
      showToast(`${successCount} sessões sincronizadas com sucesso na sua Google Agenda!`);
      loadCalendarEvents();
    } catch (err: any) {
      showToast(`Sincronização parcial (${successCount} criadas): ${err.message}`);
    } finally {
      setIsSyncingSchedule(false);
    }
  };

  const requestDeleteCalendarEvent = (event: GoogleCalendarEvent) => {
    setConfirmDialog({
      isOpen: true,
      title: 'Remover evento da Google Agenda',
      description: `Tem certeza que deseja excluir o evento "${event.summary}" da sua Google Agenda?`,
      confirmLabel: 'Excluir Evento',
      onConfirm: async () => {
        try {
          await googleCalendarService.deleteEvent(event.id);
          showToast('Evento excluído da Google Agenda.');
          setCalendarEvents((prev) => prev.filter((ev) => ev.id !== event.id));
        } catch (err: any) {
          showToast(`Erro ao excluir evento: ${err.message}`);
        }
      },
    });
  };

  // ==================== DOCS ACTIONS ====================
  const loadDocs = () =>
    runWithLoadingGuard(setIsDocsLoading, 'Erro ao carregar documentos', async () => {
      const docs = await googleDocsService.listDocs(25);
      setDocsList(docs);
    });

  const handleCreateStudyDoc = async () => {
    const subject = state.subjects.find((s) => s.id === newDocSubjectId) || state.subjects[0];
    const availableLessons = state.lessons.filter((l) => l.subjectId === subject?.id);
    const lesson = availableLessons.find((l) => l.id === newDocLessonId) || availableLessons[0];

    setIsCreatingDoc(true);
    try {
      const result = await googleDocsService.createStudySummaryDoc({
        subjectTitle: subject?.name || 'Deep Learning CIn/UFPE',
        lessonTitle: lesson?.title || 'Resumo Conceitual',
        topic: lesson?.specificTopic || subject?.description || 'Tópicos avançados de IA e Direito',
        notes: lesson?.generalNotes,
        notebookLmNotes: lesson?.notebookLmNotes,
      });

      showToast(`Documento "${result.title}" criado no Google Docs!`);
      loadDocs();
      // Open doc directly in new window
      window.open(result.docUrl, '_blank', 'noopener,noreferrer');
    } catch (err: any) {
      showToast(`Erro ao criar Google Doc: ${err.message}`);
    } finally {
      setIsCreatingDoc(false);
    }
  };

  // ==================== TASKS ACTIONS ====================
  const loadTaskListsAndTasks = () =>
    runWithLoadingGuard(setIsTasksLoading, 'Erro ao carregar tarefas', async () => {
      const lists = await googleTasksService.listTaskLists();
      setTaskLists(lists);
      const targetId = activeTaskListId === '@default' && lists[0] ? lists[0].id : activeTaskListId;
      setActiveTaskListId(targetId);
      const items = await googleTasksService.listTasks(targetId);
      setTasks(items);
    });

  const handleSelectTaskList = async (listId: string) => {
    setActiveTaskListId(listId);
    setIsTasksLoading(true);
    try {
      const items = await googleTasksService.listTasks(listId);
      setTasks(items);
    } catch (err: any) {
      showToast(`Erro ao trocar lista: ${err.message}`);
    } finally {
      setIsTasksLoading(false);
    }
  };

  const handleCreateTask = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTaskTitle.trim()) return;

    try {
      const created = await googleTasksService.createTask(activeTaskListId, {
        title: newTaskTitle.trim(),
        notes: newTaskNotes.trim() || undefined,
        dueDate: newTaskDue || undefined,
      });
      showToast(`Tarefa "${created.title}" criada no Google Tasks!`);
      setNewTaskTitle('');
      setNewTaskNotes('');
      setNewTaskDue('');
      setTasks((prev) => [created, ...prev]);
    } catch (err: any) {
      showToast(`Erro ao criar tarefa: ${err.message}`);
    }
  };

  const handleToggleTaskStatus = async (task: GoogleTaskItem) => {
    const isNowCompleted = task.status !== 'completed';
    try {
      // Optimistic update
      setTasks((prev) =>
        prev.map((t) => (t.id === task.id ? { ...t, status: isNowCompleted ? 'completed' : 'needsAction' } : t))
      );
      await googleTasksService.updateTaskStatus(activeTaskListId, task.id, isNowCompleted);
    } catch (err: any) {
      showToast(`Erro ao atualizar tarefa: ${err.message}`);
      loadTaskListsAndTasks();
    }
  };

  const requestDeleteTask = (task: GoogleTaskItem) => {
    setConfirmDialog({
      isOpen: true,
      title: 'Excluir tarefa do Google Tasks',
      description: `Tem certeza que deseja excluir a tarefa "${task.title}"?`,
      confirmLabel: 'Excluir Tarefa',
      onConfirm: async () => {
        try {
          await googleTasksService.deleteTask(activeTaskListId, task.id);
          showToast(`Tarefa "${task.title}" removida.`);
          setTasks((prev) => prev.filter((t) => t.id !== task.id));
        } catch (err: any) {
          showToast(`Erro ao excluir tarefa: ${err.message}`);
        }
      },
    });
  };

  const handleExportUnfinishedActivitiesToTasks = async () => {
    // Gather uncompleted activities from active subject or all lessons
    const pendingActivities: { title: string; notes: string }[] = [];
    state.lessons.forEach((lesson) => {
      lesson.activities
        .filter((act) => !act.completed)
        .forEach((act) => {
          pendingActivities.push({
            title: `[Atividade DL] ${act.title}`,
            notes: `Aula: ${lesson.title}\nTópico: ${lesson.specificTopic}`,
          });
        });
      lesson.exercises
        .filter((ex) => !ex.solved)
        .forEach((ex) => {
          pendingActivities.push({
            title: `[Exercício DL] ${ex.title}`,
            notes: `Aula: ${lesson.title}\nNível: ${ex.difficulty}\nObjetivo: ${ex.objective || ''}`,
          });
        });
    });

    if (pendingActivities.length === 0) {
      showToast('Nenhuma atividade ou exercício pendente encontrado nas aulas!');
      return;
    }

    setIsExportingActivities(true);
    let count = 0;
    try {
      const studyListId = await googleTasksService.getOrCreateStudyTaskList();
      setActiveTaskListId(studyListId);
      for (const item of pendingActivities.slice(0, 10)) {
        await googleTasksService.createTask(studyListId, item);
        count++;
      }
      showToast(`${count} itens de estudo exportados para o Google Tasks!`);
      loadTaskListsAndTasks();
    } catch (err: any) {
      showToast(`Exportação parcial (${count} criadas): ${err.message}`);
    } finally {
      setIsExportingActivities(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-slate-950/70 backdrop-blur-sm overflow-y-auto">
      <div className="relative w-full max-w-4xl bg-[#ffffff] rounded-xl shadow-2xl border border-[#d0d5dd] flex flex-col max-h-[92vh] overflow-hidden">
        {/* Header */}
        <div className="px-6 py-4 bg-[#f8fafc] border-b border-[#e2e8f0] flex items-center justify-between shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-[#4a6b94] text-white flex items-center justify-center shadow-xs">
              <ShieldCheck className="w-5 h-5 text-white" />
            </div>
            <div>
              <h2 className="text-xl font-bold font-heading text-[#101828] leading-tight">
                Google Workspace
              </h2>
              <p className="text-xs text-[#475467]">
                Integração nativa com suas ferramentas do Google para o Plano de Estudos CIn/UFPE
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-[#667085] hover:text-[#101828] hover:bg-[#e4e7ec] transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Toast */}
        {statusToast && (
          <div className="bg-[#edf3f8] text-[#1c2a3b] border-b border-[#b3cce2] px-6 py-2 text-xs font-medium flex items-center justify-between animate-fadeIn shrink-0">
            <span>{statusToast}</span>
            <button onClick={() => setStatusToast(null)} className="text-[#4a6b94] hover:underline ml-3">
              Fechar
            </button>
          </div>
        )}

        {/* Sign-in prompt - only shown before connecting; once authenticated there's
            nothing actionable here, so no account bar is shown at all. */}
        {!isAuthenticated && (
          <div className="px-6 py-3 bg-[#f1f5f9] border-b border-[#e2e8f0] flex flex-col sm:flex-row items-center justify-between gap-3 shrink-0">
            <div className="text-xs text-[#475467]">
              Conecte sua conta Google para sincronizar agenda, arquivos, resumos e tarefas em tempo real.
            </div>

            <div className="flex items-center gap-2 w-full sm:w-auto justify-end">
              {/* Official Google Sign-in button format as per skill instructions */}
              <button
                type="button"
                onClick={handleSignIn}
                disabled={isAuthenticating}
                className="inline-flex items-center justify-center gap-2.5 px-4 py-2 rounded border border-[#d0d5dd] bg-white text-xs font-semibold text-[#344054] shadow-xs hover:bg-[#f8fafc] hover:border-[#98a2b3] transition disabled:opacity-60 cursor-pointer"
              >
                <svg
                  version="1.1"
                  xmlns="http://www.w3.org/2000/svg"
                  viewBox="0 0 48 48"
                  className="w-4 h-4"
                  style={{ display: 'block' }}
                >
                  <path
                    fill="#EA4335"
                    d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
                  ></path>
                  <path
                    fill="#4285F4"
                    d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
                  ></path>
                  <path
                    fill="#FBBC05"
                    d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
                  ></path>
                  <path
                    fill="#34A853"
                    d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
                  ></path>
                </svg>
                <span>{isAuthenticating ? 'Conectando ao Google...' : 'Fazer login com o Google'}</span>
              </button>
            </div>
          </div>
        )}

        {authError && (
          <div className="px-6 py-4 bg-amber-50/90 text-amber-950 border-b border-amber-200 text-xs shrink-0">
            {authError.toLowerCase().includes('popup') ||
            authError.toLowerCase().includes('pop-up') ||
            authError.toLowerCase().includes('bloqueou') ||
            authError.toLowerCase().includes('blocked') ? (
              <div className="space-y-3">
                <div className="flex items-start gap-2.5">
                  <AlertCircle className="w-5 h-5 shrink-0 text-amber-600 mt-0.5" />
                  <div className="space-y-1">
                    <h4 className="font-bold text-amber-950 text-sm">
                      Janela Pop-up do Google Bloqueada pelo Navegador
                    </h4>
                    <p className="text-amber-800 leading-relaxed">
                      O seu navegador impediu a abertura automática da janela pop-up de login do Google. Isso é comum quando a aplicação está embutida dentro de um visualizador (iframe) ou se o navegador bloqueia pop-ups por padrão.
                    </p>
                  </div>
                </div>

                <div className="bg-white/90 p-3 rounded-xl border border-amber-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-xs">
                  <div className="space-y-0.5">
                    <span className="text-xs font-bold text-amber-950 block">Solução Recomendada:</span>
                    <span className="text-[11px] text-amber-800 block">
                      Abra o app em uma aba independente para autenticar sem restrições de pop-up, ou clique no ícone de pop-up bloqueado na barra de endereço do navegador.
                    </span>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={openAppInNewTab}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#4a6b94] hover:bg-[#3b577a] text-white font-semibold text-xs transition shadow-xs"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                      <span>Abrir em Nova Aba</span>
                    </button>
                    <button
                      type="button"
                      onClick={handleSignInViaGsiDirect}
                      disabled={isAuthenticating}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white hover:bg-amber-100/60 border border-amber-300 text-amber-900 font-medium text-xs transition"
                    >
                      <RefreshCw className={`w-3.5 h-3.5 ${isAuthenticating ? 'animate-spin' : ''}`} />
                      <span>Tentar Novamente</span>
                    </button>
                  </div>
                </div>
              </div>
            ) : authError.toLowerCase().includes('unauthorized-domain') || authError.toLowerCase().includes('domínio') ? (
              <div className="space-y-3">
                <div className="flex items-start gap-2.5">
                  <AlertCircle className="w-5 h-5 shrink-0 text-amber-600 mt-0.5" />
                  <div className="space-y-1">
                    <h4 className="font-bold text-amber-950 text-sm">
                      Autorização de Domínio no Firebase Authentication
                    </h4>
                    <p className="text-amber-800 leading-relaxed">
                      Por segurança, o Firebase Authentication restringe acessos apenas a domínios explicitamente cadastrados na sua lista de <strong>Domínios Autorizados</strong>.
                    </p>
                  </div>
                </div>

                <div className="bg-white/90 p-3 rounded-xl border border-amber-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 shadow-xs">
                  <div className="min-w-0">
                    <span className="text-[11px] font-medium text-amber-700 block">Domínio da sua aplicação (copie e adicione no Firebase):</span>
                    <code className="font-mono text-xs text-amber-950 font-bold break-all">
                      {typeof window !== 'undefined' ? window.location.hostname : 'run.app'}
                    </code>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      if (typeof window !== 'undefined') {
                        navigator.clipboard.writeText(window.location.hostname);
                        setCopiedDomain(true);
                        setTimeout(() => setCopiedDomain(false), 2500);
                      }
                    }}
                    className="px-3 py-1.5 rounded-lg bg-amber-100 hover:bg-amber-200 text-amber-900 font-semibold text-xs transition flex items-center gap-1.5 shrink-0 self-start sm:self-center"
                  >
                    {copiedDomain ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{copiedDomain ? 'Copiado!' : 'Copiar Domínio'}</span>
                  </button>
                </div>

                <div className="flex flex-wrap items-center gap-2.5 pt-1">
                  <a
                    href="https://console.firebase.google.com/"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-semibold text-xs transition shadow-xs"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                    <span>Abrir Configurações do Firebase Console</span>
                  </a>

                  <button
                    type="button"
                    onClick={handleSignInViaGsiDirect}
                    disabled={isAuthenticating}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white hover:bg-amber-100/60 border border-amber-300 text-amber-900 font-medium text-xs transition"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${isAuthenticating ? 'animate-spin' : ''}`} />
                    <span>Tentar via Google Identity Services</span>
                  </button>
                </div>
              </div>
            ) : (
              <div className="flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0 text-red-600" />
                <span>{authError}</span>
              </div>
            )}
          </div>
        )}

        {/* Tab Selection */}
        <div className="px-6 bg-white border-b border-[#e4e7ec] flex gap-2 overflow-x-auto overflow-y-hidden shrink-0 z-10">
          <button
            type="button"
            onClick={() => setActiveTab('drive')}
            className={`flex items-center gap-2 px-3.5 py-3 text-xs font-semibold border-b-2 transition whitespace-nowrap -mb-px ${
              activeTab === 'drive'
                ? 'border-[#4a6b94] text-[#4a6b94]'
                : 'border-transparent text-[#667085] hover:text-[#101828]'
            }`}
          >
            <HardDrive className="w-4 h-4" />
            <span>Google Drive</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('calendar')}
            className={`flex items-center gap-2 px-3.5 py-3 text-xs font-semibold border-b-2 transition whitespace-nowrap -mb-px ${
              activeTab === 'calendar'
                ? 'border-[#4a6b94] text-[#4a6b94]'
                : 'border-transparent text-[#667085] hover:text-[#101828]'
            }`}
          >
            <Calendar className="w-4 h-4" />
            <span>Google Agenda</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('docs')}
            className={`flex items-center gap-2 px-3.5 py-3 text-xs font-semibold border-b-2 transition whitespace-nowrap -mb-px ${
              activeTab === 'docs'
                ? 'border-[#4a6b94] text-[#4a6b94]'
                : 'border-transparent text-[#667085] hover:text-[#101828]'
            }`}
          >
            <FileText className="w-4 h-4" />
            <span>Google Docs</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('tasks')}
            className={`flex items-center gap-2 px-3.5 py-3 text-xs font-semibold border-b-2 transition whitespace-nowrap -mb-px ${
              activeTab === 'tasks'
                ? 'border-[#4a6b94] text-[#4a6b94]'
                : 'border-transparent text-[#667085] hover:text-[#101828]'
            }`}
          >
            <CheckSquare className="w-4 h-4" />
            <span>Google Tasks</span>
          </button>
        </div>

        {/* Body content */}
        <div className="p-6 overflow-y-auto flex-1 bg-[#ffffff] min-h-0">
          {!isAuthenticated ? (
            <div className="py-12 px-4 text-center max-w-md mx-auto">
              <div className="w-14 h-14 mx-auto rounded-2xl bg-[#edf3f8] text-[#4a6b94] flex items-center justify-center mb-4">
                <ShieldCheck className="w-8 h-8" />
              </div>
              <h3 className="text-lg font-bold font-heading text-[#101828] mb-2">
                Conexão com o Google Workspace
              </h3>
              <p className="text-xs text-[#667085] mb-6 leading-relaxed">
                Acesse seus arquivos no Google Drive, sincronize os horários de estudo na Google Agenda,
                gere resumos conceituais no Google Docs e organize seus exercícios no Google Tasks.
              </p>
              <button
                onClick={handleSignIn}
                disabled={isAuthenticating}
                className="ds-btn-primary mx-auto"
              >
                <span>Fazer login com o Google</span>
              </button>
            </div>
          ) : (
            <>
              {/* ===================== TAB: DRIVE ===================== */}
              {activeTab === 'drive' && (
                <div className="space-y-4">
                  {/* Actions Bar */}
                  <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 pb-3 border-b border-[#f0f2f5]">
                    <div className="relative flex-1 w-full sm:max-w-xs">
                      <Search className="w-4 h-4 text-[#98a2b3] absolute left-2.5 top-1/2 -translate-y-1/2" />
                      <input
                        type="text"
                        placeholder="Buscar arquivos no Drive..."
                        value={driveSearch}
                        onChange={(e) => setDriveSearch(e.target.value)}
                        onKeyDown={(e) => e.key === 'Enter' && loadDriveFiles()}
                        className="ds-input !pl-8 py-1.5 text-xs"
                      />
                    </div>

                    <div className="flex items-center gap-2 flex-wrap">
                      <button
                        onClick={handleCreateStudyFolder}
                        className="ds-btn-secondary text-xs py-1.5"
                        title="Criar pasta dedicada aos estudos no seu Drive"
                      >
                        <FolderPlus className="w-3.5 h-3.5 text-[#4a6b94]" />
                        <span>Criar Pasta</span>
                      </button>

                      <button
                        onClick={handleUploadBackupToDrive}
                        disabled={isUploadingBackup}
                        className="ds-btn-primary text-xs py-1.5"
                        title="Salvar cópia completa do estado das matérias e aulas no seu Drive"
                      >
                        <Upload className={`w-3.5 h-3.5 ${isUploadingBackup ? 'animate-spin' : ''}`} />
                        <span>{isUploadingBackup ? 'Salvando...' : 'Backup no Drive'}</span>
                      </button>

                      <button
                        onClick={loadDriveFiles}
                        disabled={isDriveLoading}
                        className="p-1.5 rounded text-[#667085] hover:text-[#101828] hover:bg-[#f0f2f5]"
                        title="Atualizar lista de arquivos"
                      >
                        <RefreshCw className={`w-4 h-4 ${isDriveLoading ? 'animate-spin text-[#4a6b94]' : ''}`} />
                      </button>
                    </div>
                  </div>

                  {/* Files List */}
                  {isDriveLoading ? (
                    <div className="py-12 text-center text-xs text-[#667085] flex items-center justify-center gap-2">
                      <RefreshCw className="w-4 h-4 animate-spin text-[#4a6b94]" />
                      <span>Consultando Google Drive...</span>
                    </div>
                  ) : driveFiles.length === 0 ? (
                    <div className="py-12 text-center text-xs text-[#667085]">
                      Nenhum arquivo encontrado no Google Drive.
                    </div>
                  ) : (
                    <div className="divide-y divide-[#f0f2f5] border border-[#e4e7ec] rounded-lg overflow-hidden">
                      {driveFiles.map((file) => {
                        const isFolder = file.mimeType === 'application/vnd.google-apps.folder';
                        return (
                          <div
                            key={file.id}
                            className="p-3 flex items-center justify-between gap-3 hover:bg-[#f9fafb] transition"
                          >
                            <div className="flex items-center gap-3 min-w-0">
                              <div className="w-8 h-8 rounded bg-[#edf3f8] text-[#4a6b94] flex items-center justify-center shrink-0">
                                {isFolder ? (
                                  <Folder className="w-4 h-4 text-[#4a6b94]" />
                                ) : (
                                  <File className="w-4 h-4 text-[#667085]" />
                                )}
                              </div>
                              <div className="truncate text-xs">
                                <a
                                  href={file.webViewLink || '#'}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="font-medium text-[#101828] hover:text-[#4a6b94] hover:underline flex items-center gap-1.5 truncate"
                                >
                                  <span>{file.name}</span>
                                  <ExternalLink className="w-3 h-3 text-[#98a2b3] shrink-0" />
                                </a>
                                <div className="text-[11px] text-[#667085] flex items-center gap-2">
                                  <span>{isFolder ? 'Pasta' : 'Arquivo'}</span>
                                  {file.modifiedTime && (
                                    <>
                                      <span>•</span>
                                      <span>Modificado em {new Date(file.modifiedTime).toLocaleDateString('pt-BR')}</span>
                                    </>
                                  )}
                                </div>
                              </div>
                            </div>

                            <div className="flex items-center gap-1">
                              <button
                                onClick={() => requestDeleteDriveFile(file)}
                                className="p-1.5 rounded text-[#98a2b3] hover:text-red-600 hover:bg-red-50 transition"
                                title="Excluir arquivo do Google Drive"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}

              {/* ===================== TAB: CALENDAR ===================== */}
              {activeTab === 'calendar' && (
                <div className="space-y-4">
                  <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 pb-3 border-b border-[#f0f2f5]">
                    <div>
                      <h4 className="text-sm font-bold text-[#101828]">Próximos Eventos da Google Agenda</h4>
                      <p className="text-xs text-[#667085]">
                        Sincronize suas sessões de estudo com lembretes automáticos no celular e tablet.
                      </p>
                    </div>

                    <div className="flex items-center gap-2 flex-wrap">
                      <button
                        onClick={() => setShowAddEventForm(!showAddEventForm)}
                        className="ds-btn-secondary text-xs py-1.5"
                      >
                        <CalendarPlus className="w-3.5 h-3.5 text-[#4a6b94]" />
                        <span>Novo Evento</span>
                      </button>

                      <button
                        onClick={handleSyncPendingSchedule}
                        disabled={isSyncingSchedule}
                        className="ds-btn-primary text-xs py-1.5"
                        title="Exporta as próximas sessões pendentes do seu cronograma para a Google Agenda"
                      >
                        <RefreshCw className={`w-3.5 h-3.5 ${isSyncingSchedule ? 'animate-spin' : ''}`} />
                        <span>{isSyncingSchedule ? 'Sincronizando...' : 'Sincronizar Cronograma'}</span>
                      </button>
                    </div>
                  </div>

                  {/* Add Event Form */}
                  {showAddEventForm && (
                    <form
                      onSubmit={handleCreateCustomEvent}
                      className="p-4 bg-[#f8fafc] border border-[#d0d5dd] rounded-lg space-y-3 animate-fadeIn"
                    >
                      <div className="text-xs font-semibold text-[#101828]">Agendar Estudo na Google Agenda</div>
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                        <div className="sm:col-span-3">
                          <label className="ds-label">Título da Sessão</label>
                          <input
                            type="text"
                            required
                            placeholder="Ex: Prática de Transformers & Redes Recorrentes"
                            value={newEventTitle}
                            onChange={(e) => setNewEventTitle(e.target.value)}
                            className="ds-input text-xs"
                          />
                        </div>
                        <div>
                          <label className="ds-label">Data</label>
                          <input
                            type="date"
                            required
                            value={newEventDate}
                            onChange={(e) => setNewEventDate(e.target.value)}
                            className="ds-input text-xs"
                          />
                        </div>
                        <div>
                          <label className="ds-label">Início</label>
                          <input
                            type="time"
                            required
                            value={newEventStartTime}
                            onChange={(e) => setNewEventStartTime(e.target.value)}
                            className="ds-input text-xs"
                          />
                        </div>
                        <div>
                          <label className="ds-label">Fim</label>
                          <input
                            type="time"
                            required
                            value={newEventEndTime}
                            onChange={(e) => setNewEventEndTime(e.target.value)}
                            className="ds-input text-xs"
                          />
                        </div>
                      </div>

                      {/* Recurrence */}
                      <div>
                        <label className="ds-label">Repetir</label>
                        <select
                          value={recurrencePreset}
                          onChange={(e) => setRecurrencePreset(e.target.value as typeof recurrencePreset)}
                          className="ds-input text-xs sm:max-w-xs"
                        >
                          <option value="none">Não se repete</option>
                          <option value="daily">Todos os dias</option>
                          <option value="weekly">Todas as semanas</option>
                          <option value="monthly">Todos os meses</option>
                          <option value="yearly">Todos os anos</option>
                          <option value="custom">Personalizar...</option>
                        </select>
                      </div>

                      {recurrencePreset === 'custom' && (
                        <div className="p-3 bg-white border border-[#e4e7ec] rounded-lg space-y-3">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="text-xs text-[#344054]">Repete a cada</span>
                            <input
                              type="number"
                              min={1}
                              value={customInterval}
                              onChange={(e) => setCustomInterval(Math.max(1, parseInt(e.target.value, 10) || 1))}
                              className="ds-input text-xs !w-16"
                            />
                            <select
                              value={customUnit}
                              onChange={(e) => setCustomUnit(e.target.value as typeof customUnit)}
                              className="ds-input text-xs !w-auto"
                            >
                              <option value="day">dia{customInterval > 1 ? 's' : ''}</option>
                              <option value="week">semana{customInterval > 1 ? 's' : ''}</option>
                              <option value="month">mês{customInterval > 1 ? 'es' : ''}</option>
                              <option value="year">ano{customInterval > 1 ? 's' : ''}</option>
                            </select>
                          </div>

                          {customUnit === 'week' && (
                            <div>
                              <span className="text-xs text-[#344054] block mb-1.5">Repetir às/aos</span>
                              <div className="flex items-center gap-1.5">
                                {WEEKDAYS.map((day) => (
                                  <button
                                    key={day.code}
                                    type="button"
                                    onClick={() => toggleCustomByDay(day.code)}
                                    className={`w-7 h-7 rounded-full text-[11px] font-semibold transition border ${
                                      customByDay.includes(day.code)
                                        ? 'bg-[#4a6b94] text-white border-[#4a6b94]'
                                        : 'bg-white text-[#475467] border-[#d0d5dd] hover:border-[#98a2b3]'
                                    }`}
                                  >
                                    {day.label}
                                  </button>
                                ))}
                              </div>
                            </div>
                          )}

                          <div>
                            <span className="text-xs text-[#344054] block mb-1.5">Termina</span>
                            <div className="space-y-1.5">
                              <label className="flex items-center gap-2 text-xs text-[#344054]">
                                <input
                                  type="radio"
                                  checked={customEndMode === 'never'}
                                  onChange={() => setCustomEndMode('never')}
                                  className="accent-[#4a6b94]"
                                />
                                Nunca
                              </label>
                              <label className="flex items-center gap-2 text-xs text-[#344054]">
                                <input
                                  type="radio"
                                  checked={customEndMode === 'onDate'}
                                  onChange={() => setCustomEndMode('onDate')}
                                  className="accent-[#4a6b94]"
                                />
                                Em
                                <input
                                  type="date"
                                  value={customEndDate}
                                  onChange={(e) => {
                                    setCustomEndDate(e.target.value);
                                    setCustomEndMode('onDate');
                                  }}
                                  className="ds-input text-xs !w-auto"
                                />
                              </label>
                              <label className="flex items-center gap-2 text-xs text-[#344054]">
                                <input
                                  type="radio"
                                  checked={customEndMode === 'afterCount'}
                                  onChange={() => setCustomEndMode('afterCount')}
                                  className="accent-[#4a6b94]"
                                />
                                Após
                                <input
                                  type="number"
                                  min={1}
                                  value={customEndCount}
                                  onChange={(e) => {
                                    setCustomEndCount(Math.max(1, parseInt(e.target.value, 10) || 1));
                                    setCustomEndMode('afterCount');
                                  }}
                                  className="ds-input text-xs !w-16"
                                />
                                ocorrência{customEndCount > 1 ? 's' : ''}
                              </label>
                            </div>
                          </div>
                        </div>
                      )}

                      <div className="flex justify-end gap-2 pt-2">
                        <button
                          type="button"
                          onClick={() => {
                            setShowAddEventForm(false);
                            resetRecurrence();
                          }}
                          className="ds-btn-ghost text-xs"
                        >
                          Cancelar
                        </button>
                        <button type="submit" className="ds-btn-primary text-xs py-1.5">
                          Criar Evento na Agenda
                        </button>
                      </div>
                    </form>
                  )}

                  {/* Events list */}
                  {isCalendarLoading ? (
                    <div className="py-12 text-center text-xs text-[#667085] flex items-center justify-center gap-2">
                      <RefreshCw className="w-4 h-4 animate-spin text-[#4a6b94]" />
                      <span>Carregando agenda do Google...</span>
                    </div>
                  ) : calendarEvents.length === 0 ? (
                    <div className="py-12 text-center text-xs text-[#667085]">
                      Nenhum evento futuro encontrado na Google Agenda.
                    </div>
                  ) : (
                    <div className="divide-y divide-[#f0f2f5] border border-[#e4e7ec] rounded-lg overflow-hidden">
                      {calendarEvents.map((event) => {
                        const start = event.start?.dateTime
                          ? new Date(event.start.dateTime)
                          : event.start?.date
                          ? new Date(event.start.date)
                          : null;
                        return (
                          <div
                            key={event.id}
                            className="p-3 flex items-center justify-between gap-3 hover:bg-[#f9fafb] transition"
                          >
                            <div className="flex items-center gap-3 min-w-0">
                              <div className="w-10 h-10 rounded bg-[#edf3f8] text-[#4a6b94] flex flex-col items-center justify-center shrink-0">
                                <span className="text-[10px] font-bold uppercase leading-none">
                                  {start?.toLocaleDateString('pt-BR', { month: 'short' })}
                                </span>
                                <span className="text-sm font-extrabold leading-none mt-0.5">
                                  {start?.getDate()}
                                </span>
                              </div>
                              <div className="truncate text-xs">
                                <div className="font-semibold text-[#101828] flex items-center gap-1.5">
                                  <span>{event.summary}</span>
                                  {event.htmlLink && (
                                    <a
                                      href={event.htmlLink}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                      className="text-[#98a2b3] hover:text-[#4a6b94]"
                                      title="Abrir no Google Agenda"
                                    >
                                      <ExternalLink className="w-3 h-3" />
                                    </a>
                                  )}
                                </div>
                                <div className="text-[11px] text-[#667085] flex items-center gap-2 mt-0.5">
                                  <Clock className="w-3 h-3 text-[#98a2b3]" />
                                  <span>
                                    {start?.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }) || 'Dia inteiro'}
                                  </span>
                                  {event.location && (
                                    <>
                                      <span>•</span>
                                      <span className="truncate">{event.location}</span>
                                    </>
                                  )}
                                </div>
                              </div>
                            </div>

                            <div className="flex items-center gap-1">
                              <button
                                onClick={() => requestDeleteCalendarEvent(event)}
                                className="p-1.5 rounded text-[#98a2b3] hover:text-red-600 hover:bg-red-50 transition"
                                title="Excluir evento da Google Agenda"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}

              {/* ===================== TAB: DOCS ===================== */}
              {activeTab === 'docs' && (
                <div className="space-y-4">
                  <div className="p-4 bg-[#f8fafc] border border-[#d0d5dd] rounded-lg space-y-3">
                    <div className="flex items-center justify-between">
                      <div className="text-xs font-semibold text-[#101828] flex items-center gap-2">
                        <FileText className="w-4 h-4 text-[#4a6b94]" />
                        <span>Gerar Resumo Conceitual no Google Docs (Ciclo de 4 Passos)</span>
                      </div>
                    </div>
                    <p className="text-xs text-[#667085]">
                      Crie um Google Doc estruturado pronto para aprofundamento, contendo notas das aulas,
                      transcrições do NotebookLM e espaço para explicação escrita a colegas advogados.
                    </p>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="ds-label">Matéria / Disciplina</label>
                        <select
                          value={newDocSubjectId}
                          onChange={(e) => {
                            setNewDocSubjectId(e.target.value);
                            setNewDocLessonId('');
                          }}
                          className="ds-input text-xs"
                        >
                          {state.subjects.map((sub) => (
                            <option key={sub.id} value={sub.id}>
                              {sub.name}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div>
                        <label className="ds-label">Aula / Tema</label>
                        <select
                          value={newDocLessonId}
                          onChange={(e) => setNewDocLessonId(e.target.value)}
                          className="ds-input text-xs"
                        >
                          <option value="">(Primeira aula cadastrada ou resumo geral)</option>
                          {state.lessons
                            .filter((l) => l.subjectId === newDocSubjectId)
                            .map((lesson) => (
                              <option key={lesson.id} value={lesson.id}>
                                {lesson.title}
                              </option>
                            ))}
                        </select>
                      </div>
                    </div>

                    <div className="flex justify-end pt-1">
                      <button
                        onClick={handleCreateStudyDoc}
                        disabled={isCreatingDoc}
                        className="ds-btn-primary text-xs py-2"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>{isCreatingDoc ? 'Gerando Documento...' : 'Criar Documento no Google Docs'}</span>
                      </button>
                    </div>
                  </div>

                  <div className="pt-2">
                    <div className="flex items-center justify-between pb-2 border-b border-[#f0f2f5]">
                      <h4 className="text-xs font-bold text-[#101828]">Documentos Recentes no Google Docs</h4>
                      <button
                        onClick={loadDocs}
                        disabled={isDocsLoading}
                        className="p-1 rounded text-[#667085] hover:text-[#101828]"
                        title="Atualizar lista de documentos"
                      >
                        <RefreshCw className={`w-3.5 h-3.5 ${isDocsLoading ? 'animate-spin' : ''}`} />
                      </button>
                    </div>

                    {isDocsLoading ? (
                      <div className="py-8 text-center text-xs text-[#667085] flex items-center justify-center gap-2">
                        <RefreshCw className="w-4 h-4 animate-spin text-[#4a6b94]" />
                        <span>Consultando Google Docs...</span>
                      </div>
                    ) : docsList.length === 0 ? (
                      <div className="py-8 text-center text-xs text-[#667085]">
                        Nenhum Google Doc encontrado na conta.
                      </div>
                    ) : (
                      <div className="divide-y divide-[#f0f2f5] border border-[#e4e7ec] rounded-lg mt-2 overflow-hidden">
                        {docsList.map((doc) => (
                          <div
                            key={doc.id}
                            className="p-3 flex items-center justify-between gap-3 hover:bg-[#f9fafb] transition"
                          >
                            <div className="flex items-center gap-2.5 min-w-0">
                              <FileText className="w-4 h-4 text-[#4a6b94] shrink-0" />
                              <div className="truncate text-xs">
                                <a
                                  href={doc.webViewLink || `https://docs.google.com/document/d/${doc.id}/edit`}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="font-medium text-[#101828] hover:text-[#4a6b94] hover:underline flex items-center gap-1.5 truncate"
                                >
                                  <span>{doc.name}</span>
                                  <ExternalLink className="w-3 h-3 text-[#98a2b3] shrink-0" />
                                </a>
                                {doc.modifiedTime && (
                                  <div className="text-[11px] text-[#667085]">
                                    Modificado em {new Date(doc.modifiedTime).toLocaleDateString('pt-BR')}
                                  </div>
                                )}
                              </div>
                            </div>

                            <a
                              href={doc.webViewLink || `https://docs.google.com/document/d/${doc.id}/edit`}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="ds-btn-secondary text-xs py-1 px-2.5"
                            >
                              <span>Editar no Docs</span>
                            </a>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* ===================== TAB: TASKS ===================== */}
              {activeTab === 'tasks' && (
                <div className="space-y-4">
                  {/* Task List Selector & Quick Sync */}
                  <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 pb-3 border-b border-[#f0f2f5]">
                    <div className="flex items-center gap-2 w-full sm:w-auto">
                      <span className="text-xs font-medium text-[#344054]">Lista de Tarefas:</span>
                      <select
                        value={activeTaskListId}
                        onChange={(e) => handleSelectTaskList(e.target.value)}
                        className="ds-input py-1 text-xs max-w-xs"
                      >
                        {taskLists.map((list) => (
                          <option key={list.id} value={list.id}>
                            {list.title}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        onClick={handleExportUnfinishedActivitiesToTasks}
                        disabled={isExportingActivities}
                        className="ds-btn-secondary text-xs py-1.5"
                        title="Cria tarefas no Google Tasks para os exercícios e atividades pendentes"
                      >
                        <Plus className="w-3.5 h-3.5 text-[#4a6b94]" />
                        <span>{isExportingActivities ? 'Exportando...' : 'Importar Pendências das Aulas'}</span>
                      </button>

                      <button
                        onClick={loadTaskListsAndTasks}
                        disabled={isTasksLoading}
                        className="flex items-center gap-1.5 px-2 py-1.5 rounded text-[#667085] hover:text-[#101828] hover:bg-[#f2f4f7] text-xs font-medium"
                        title="Atualizar listas e tarefas"
                      >
                        <RefreshCw className={`w-3.5 h-3.5 ${isTasksLoading ? 'animate-spin' : ''}`} />
                        <span>Atualizar</span>
                      </button>
                    </div>
                  </div>

                  {/* Add Task Input */}
                  <form
                    onSubmit={handleCreateTask}
                    className="p-3 bg-[#f8fafc] border border-[#d0d5dd] rounded-lg flex flex-col sm:flex-row items-center gap-2"
                  >
                    <input
                      type="text"
                      required
                      placeholder="Adicionar nova tarefa no Google Tasks..."
                      value={newTaskTitle}
                      onChange={(e) => setNewTaskTitle(e.target.value)}
                      className="ds-input text-xs flex-1"
                    />
                    <input
                      type="date"
                      value={newTaskDue}
                      onChange={(e) => setNewTaskDue(e.target.value)}
                      className="ds-input text-xs !w-36"
                      title="Data de entrega opcional"
                    />
                    <button type="submit" className="ds-btn-primary text-xs py-1.5 px-3 shrink-0 w-full sm:w-auto">
                      <Plus className="w-3.5 h-3.5" />
                      <span>Adicionar</span>
                    </button>
                  </form>

                  {/* Tasks List */}
                  {isTasksLoading ? (
                    <div className="py-12 text-center text-xs text-[#667085] flex items-center justify-center gap-2">
                      <RefreshCw className="w-4 h-4 animate-spin text-[#4a6b94]" />
                      <span>Carregando Google Tasks...</span>
                    </div>
                  ) : tasks.length === 0 ? (
                    <div className="py-12 text-center text-xs text-[#667085]">
                      Nenhuma tarefa nesta lista do Google Tasks.
                    </div>
                  ) : (
                    <div className="divide-y divide-[#f0f2f5] border border-[#e4e7ec] rounded-lg overflow-hidden">
                      {tasks.map((task) => {
                        const isCompleted = task.status === 'completed';
                        return (
                          <div
                            key={task.id}
                            className={`p-3 flex items-center justify-between gap-3 transition ${
                              isCompleted ? 'bg-[#fafafa]' : 'hover:bg-[#f9fafb]'
                            }`}
                          >
                            <div className="flex items-start gap-3 min-w-0 flex-1">
                              <button
                                onClick={() => handleToggleTaskStatus(task)}
                                className="mt-0.5 text-[#98a2b3] hover:text-[#4a6b94] transition shrink-0"
                              >
                                {isCompleted ? (
                                  <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                                ) : (
                                  <div className="w-4 h-4 rounded-xs border-2 border-[#98a2b3]" />
                                )}
                              </button>
                              <div className="truncate text-xs">
                                <div
                                  className={`font-medium ${
                                    isCompleted ? 'line-through text-[#98a2b3]' : 'text-[#101828]'
                                  }`}
                                >
                                  {task.title}
                                </div>
                                {task.notes && (
                                  <div className="text-[11px] text-[#667085] truncate mt-0.5">{task.notes}</div>
                                )}
                                {task.due && (
                                  <div className="text-[10px] text-[#4a6b94] mt-0.5">
                                    Prazo: {new Date(task.due).toLocaleDateString('pt-BR')}
                                  </div>
                                )}
                              </div>
                            </div>

                            <button
                              onClick={() => requestDeleteTask(task)}
                              className="p-1.5 rounded text-[#98a2b3] hover:text-red-600 hover:bg-red-50 transition shrink-0"
                              title="Excluir tarefa"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}
            </>
          )}
        </div>

        {/* Footer */}
        <div className="px-6 py-3 bg-[#f8fafc] border-t border-[#e2e8f0] flex items-center justify-between text-xs text-[#667085]">
          <div className="flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-emerald-500"></span>
            <span>API Google Workspace Ativa (Drive, Calendar, Docs, Tasks)</span>
          </div>
          <button onClick={onClose} className="ds-btn-secondary text-xs py-1.5 px-4">
            Fechar
          </button>
        </div>
      </div>

      {/* Confirmation Dialog for Destructive Operations (MANDATORY SKILL REQUIREMENT) */}
      <ConfirmDialog
        state={confirmDialog}
        onChange={setConfirmDialog}
        icon={<AlertCircle className="w-6 h-6 shrink-0" />}
        variant="destructive"
      />
    </div>
  );
};
