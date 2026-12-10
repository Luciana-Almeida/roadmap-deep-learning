import React, { useState, useEffect } from 'react';
import {
  BookOpen,
  Plus,
  Video,
  CheckSquare,
  Brain,
  Sparkles,
  ExternalLink,
  Search,
  CheckCircle2,
  Clock,
  Circle,
  FolderPlus,
  Filter,
  Layers,
  GraduationCap,
  Edit2,
  Calendar,
  CalendarCheck,
  Compass,
  Bot,
} from 'lucide-react';
import { Lesson, Subject, KnowledgeLevel, AppStudyState } from '../../types/study';
import { RoadmapNode } from '../../types/roadmap';
import { RoadmapView } from '../roadmap/RoadmapView';
import { LessonDetailModal } from './LessonDetailModal';
import { NewLessonModal } from './NewLessonModal';
import { NewSubjectModal } from './NewSubjectModal';
import { WeekPlannerModal } from '../schedule/WeekPlannerModal';
import { MentorCoreChat } from '../mentor/MentorCoreChat';

interface Props {
  state: AppStudyState;
  onUpdateState: (updater: (prev: AppStudyState) => AppStudyState) => void;
  onSyncCloud: () => void;
  onOpenWorkspace?: (tab?: 'drive' | 'calendar' | 'docs' | 'tasks') => void;
}

export const LessonsView: React.FC<Props> = ({ state, onUpdateState, onSyncCloud, onOpenWorkspace }) => {
  const [activeTab, setActiveTab] = useState<'curriculum' | 'roadmap' | 'mentor'>('roadmap');
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'a_assistir' | 'em_andamento' | 'concluida'>('all');

  // Switching tabs shows an entirely different page; keep it from opening
  // mid-scroll (e.g. scrolled deep into the Roadmap, then landing inside the
  // shorter Mentor-Core panel with its top hidden behind the sticky header).
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
  }, [activeTab]);

  // Modals state
  const [selectedLesson, setSelectedLesson] = useState<Lesson | null>(null);
  const [selectedLessonInitialTab, setSelectedLessonInitialTab] = useState<
    'videos' | 'activities' | 'exercises' | 'references' | 'schedule'
  >('videos');
  const [isNewLessonOpen, setIsNewLessonOpen] = useState(false);
  const [newLessonPrefills, setNewLessonPrefills] = useState<{
    title?: string;
    topic?: string;
    subjectId?: string;
  }>({});
  const [isNewSubjectOpen, setIsNewSubjectOpen] = useState(false);
  const [editingSubject, setEditingSubject] = useState<Subject | null>(null);
  const [isWeekPlannerOpen, setIsWeekPlannerOpen] = useState(false);
  const [pendingRoadmapNodeId, setPendingRoadmapNodeId] = useState<string | null>(null);
  const [isMobileSubjectsExpanded, setIsMobileSubjectsExpanded] = useState(false);

  const subjects = state.subjects || [];
  const lessons = state.lessons || [];
  const pendingSessionsCount = (state.schedule || []).filter((s) => !s.completed).length;
  const activeSubject = subjects.find((s) => s.id === state.activeSubjectId);

  const handleCreateLessonFromRoadmapNode = (node: RoadmapNode) => {
    const matchedSubject = subjects.find(
      (s) => s.code?.toUpperCase() === node.suggestedSubjectCode?.toUpperCase()
    );
    setNewLessonPrefills({
      title: `${node.title}`,
      topic: `${node.title} — ${node.group}: ${node.description.slice(0, 140)}`,
      subjectId: matchedSubject?.id || (state.activeSubjectId !== 'all' ? state.activeSubjectId : subjects[0]?.id),
    });
    setIsNewLessonOpen(true);
  };

  // Filtered lessons
  const displayedLessons = lessons.filter((l) => {
    const matchesSubject = state.activeSubjectId === 'all' || l.subjectId === state.activeSubjectId;
    const matchesStatus = statusFilter === 'all' || l.status === statusFilter;
    const matchesSearch =
      searchTerm.trim() === '' ||
      (l.title || '').toLowerCase().includes(searchTerm.toLowerCase()) ||
      (l.specificTopic || '').toLowerCase().includes(searchTerm.toLowerCase());
    return matchesSubject && matchesStatus && matchesSearch;
  });

  // Level selector
  const handleLevelChange = (level: KnowledgeLevel) => {
    onUpdateState((prev) => ({ ...prev, userKnowledgeLevel: level }));
  };

  // Subject selector
  const handleSelectSubject = (subjectId: string | 'all') => {
    onUpdateState((prev) => ({ ...prev, activeSubjectId: subjectId }));
  };

  // Save/update subject
  const handleSaveSubject = (savedSubject: Subject) => {
    onUpdateState((prev) => {
      const exists = prev.subjects.some((s) => s.id === savedSubject.id);
      const updatedSubjects = exists
        ? prev.subjects.map((s) => (s.id === savedSubject.id ? savedSubject : s))
        : [...prev.subjects, savedSubject];

      return {
        ...prev,
        subjects: updatedSubjects,
        activeSubjectId: savedSubject.id,
      };
    });
    setEditingSubject(null);
  };

  // Save new lesson
  const handleSaveLesson = (newLesson: Lesson) => {
    onUpdateState((prev) => ({
      ...prev,
      lessons: [newLesson, ...prev.lessons],
      selectedLessonId: newLesson.id,
    }));
    setSelectedLesson(newLesson);
  };

  // Update existing lesson
  const handleUpdateLesson = (updatedLesson: Lesson) => {
    onUpdateState((prev) => ({
      ...prev,
      lessons: prev.lessons.map((l) => (l.id === updatedLesson.id ? updatedLesson : l)),
    }));
    setSelectedLesson(updatedLesson);
  };

  // Delete lesson
  const handleDeleteLesson = (lessonId: string) => {
    onUpdateState((prev) => ({
      ...prev,
      lessons: prev.lessons.filter((l) => l.id !== lessonId),
      selectedLessonId: prev.selectedLessonId === lessonId ? null : prev.selectedLessonId,
    }));
    setSelectedLesson(null);
  };

  // Subject color mapper
  const getSubjectColorClasses = (color: string) => {
    switch (color) {
      case 'indigo':
        return {
          badge: 'bg-indigo-500/20 text-indigo-300 border-indigo-500/30',
          indicator: 'bg-indigo-500',
        };
      case 'purple':
        return {
          badge: 'bg-purple-500/20 text-purple-300 border-purple-500/30',
          indicator: 'bg-purple-500',
        };
      case 'sky':
        return {
          badge: 'bg-sky-500/20 text-sky-300 border-sky-500/30',
          indicator: 'bg-sky-500',
        };
      case 'amber':
        return {
          badge: 'bg-amber-500/20 text-amber-300 border-amber-500/30',
          indicator: 'bg-amber-500',
        };
      case 'emerald':
        return {
          badge: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/30',
          indicator: 'bg-emerald-500',
        };
      case 'rose':
        return {
          badge: 'bg-rose-500/20 text-rose-300 border-rose-500/30',
          indicator: 'bg-rose-500',
        };
      default:
        return {
          badge: 'bg-indigo-500/20 text-indigo-300 border-indigo-500/30',
          indicator: 'bg-indigo-500',
        };
    }
  };

  return (
    <div className="min-h-screen bg-[#f0f2f5] text-[#1d2939] flex flex-col font-sans">
      {/* Top Header - Structured with title & subtitle on top, unified button row below */}
      <header className="sticky top-0 z-30 bg-white border-b border-[#eaecf0] shadow-2xs px-3 sm:px-6 py-2.5 sm:py-3">
        <div className="max-w-7xl mx-auto flex flex-col gap-2.5">
          {/* Brand Row: Title + Subtitle */}
          <div className="flex items-center gap-2.5 sm:gap-3">
            <div className="p-1.5 sm:p-2 rounded bg-[#edf3f8] text-[#4a6b94] shrink-0">
              <GraduationCap className="w-4 h-4 sm:w-5 sm:h-5" />
            </div>
            <div className="min-w-0">
              <h1 className="font-heading text-sm sm:text-lg font-semibold text-[#101828] tracking-tight truncate leading-tight">
                Acompanhamento de Matérias & Aulas
              </h1>
              <p className="text-[11px] sm:text-xs text-[#667085] mt-0.5 truncate sm:whitespace-normal">
                Aulas com temas específicos, vídeos, atividades e exercícios sugeridos por IA
              </p>
            </div>
          </div>

          {/* Action Toolbar: Strictly BELOW the title and subtitle, in a single clean row with equal height */}
          <div className="flex items-center gap-1.5 sm:gap-2 overflow-x-auto no-scrollbar py-0.5">
            {/* Google Workspace Hub Button */}
            <button
              type="button"
              onClick={() => onOpenWorkspace?.('drive')}
              className="h-8 px-2.5 sm:px-3 rounded bg-white hover:bg-[#f8f9fa] text-[#101828] border border-[#d0d5dd] text-xs font-semibold inline-flex items-center gap-1.5 shrink-0 transition shadow-xs whitespace-nowrap"
              title="Central Google Workspace: Drive, Calendar, Docs e Tasks"
            >
              <div className="w-2 h-2 rounded-full bg-emerald-500 shrink-0" />
              <span className="font-heading font-semibold text-xs">Google Workspace</span>
            </button>

            {/* Programar Semana & Google Agenda Button */}
            <button
              type="button"
              onClick={() => setIsWeekPlannerOpen(true)}
              className="h-8 px-2.5 sm:px-3 rounded bg-[#edf3f8] hover:bg-[#d6e3f0] text-[#344d6c] border border-[#b3cce2] text-xs font-semibold inline-flex items-center gap-1.5 shrink-0 transition whitespace-nowrap"
              title="Programar minha semana de estudos e bloquear horários no Google Agenda"
            >
              <Calendar className="w-3.5 h-3.5 text-[#4a6b94] shrink-0" />
              <span className="font-heading font-semibold text-xs">
                <span>Programar Semana & Agenda</span>
              </span>
              {pendingSessionsCount > 0 && (
                <span className="px-1.5 py-0.2 rounded bg-[#d6e3f0] text-[#1c2a3b] text-[10px] font-bold">
                  {pendingSessionsCount}
                </span>
              )}
            </button>

            {/* Quick NotebookLM button */}
            <a
              href={activeSubject?.notebookLmUrl || 'https://notebooklm.google.com/'}
              target="_blank"
              rel="noopener noreferrer"
              className="h-8 px-2.5 sm:px-3 rounded bg-white hover:bg-[#f8f9fa] text-[#344054] border border-[#d0d5dd] text-xs font-medium inline-flex items-center gap-1 shrink-0 transition whitespace-nowrap"
              title="Acessar o NotebookLM"
            >
              <BookOpen className="w-3.5 h-3.5 text-[#4a6b94] shrink-0" />
              <span>NotebookLM</span>
              <ExternalLink className="w-3 h-3 text-[#98a2b3] shrink-0" />
            </a>

            {/* New Subject Button */}
            <button
              type="button"
              onClick={() => {
                setEditingSubject(null);
                setIsNewSubjectOpen(true);
              }}
              className="h-8 px-2.5 sm:px-3 rounded bg-white hover:bg-[#f8f9fa] text-[#344054] border border-[#d0d5dd] text-xs font-medium inline-flex items-center gap-1 shrink-0 transition whitespace-nowrap"
            >
              <FolderPlus className="w-3.5 h-3.5 text-[#4a6b94] shrink-0" />
              <span>Nova Matéria</span>
            </button>

            {/* Nova Aula Button */}
            <button
              type="button"
              onClick={() => {
                setNewLessonPrefills({});
                setIsNewLessonOpen(true);
              }}
              className="h-8 px-3 sm:px-3.5 rounded bg-[#4a6b94] hover:bg-[#344d6c] text-white text-xs font-semibold inline-flex items-center gap-1.5 shadow-xs transition shrink-0 whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5 shrink-0" />
              <span>Nova Aula</span>
            </button>
          </div>

          {/* Main Navigation Tabs: Matérias & Aulas vs. Roadmap Interativo ML - Fixed inside header */}
          <div className="flex items-center gap-1 sm:gap-2 overflow-x-auto no-scrollbar pt-1 border-t border-[#f2f4f7] -mb-1 sm:-mb-1.5">
            <button
              type="button"
              onClick={() => setActiveTab('curriculum')}
              className={`py-2 sm:py-2.5 px-2.5 sm:px-4 text-xs sm:text-sm font-semibold flex items-center gap-1.5 sm:gap-2 border-b-2 transition shrink-0 whitespace-nowrap ${
                activeTab === 'curriculum'
                  ? 'border-[#4a6b94] text-[#101828]'
                  : 'border-transparent text-[#667085] hover:text-[#344054]'
              }`}
            >
              <Layers className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-[#4a6b94]" />
              <span className="sm:hidden">Aulas & Matérias</span>
              <span className="hidden sm:inline">Minhas Matérias & Aulas</span>
              <span className="px-1.5 py-0.2 rounded text-[10px] sm:text-[11px] font-bold bg-[#edf3f8] text-[#344d6c]">
                {lessons.length}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('roadmap')}
              className={`py-2 sm:py-2.5 px-2.5 sm:px-4 text-xs sm:text-sm font-semibold flex items-center gap-1.5 sm:gap-2 border-b-2 transition shrink-0 whitespace-nowrap ${
                activeTab === 'roadmap'
                  ? 'border-[#4a6b94] text-[#101828]'
                  : 'border-transparent text-[#667085] hover:text-[#344054]'
              }`}
            >
              <Compass className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-[#4a6b94]" />
              <span className="sm:hidden">Roadmap ML</span>
              <span className="hidden sm:inline">Roadmap de Machine Learning</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('mentor')}
              className={`py-2 sm:py-2.5 px-2.5 sm:px-4 text-xs sm:text-sm font-semibold flex items-center gap-1.5 sm:gap-2 border-b-2 transition shrink-0 whitespace-nowrap ${
                activeTab === 'mentor'
                  ? 'border-[#4a6b94] text-[#101828]'
                  : 'border-transparent text-[#667085] hover:text-[#344054]'
              }`}
            >
              <Bot className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-[#4a6b94]" />
              <span>Mentor-Core</span>
            </button>
          </div>
        </div>
      </header>

      {activeTab === 'roadmap' ? (
        <RoadmapView
          state={state}
          onUpdateState={onUpdateState}
          onOpenLesson={(lesson) => {
            setSelectedLesson(lesson);
            setSelectedLessonInitialTab('videos');
          }}
          onCreateLessonFromNode={handleCreateLessonFromRoadmapNode}
          openNodeId={pendingRoadmapNodeId}
          onOpenNodeHandled={() => setPendingRoadmapNodeId(null)}
        />
      ) : activeTab === 'mentor' ? (
        <MentorCoreChat state={state} />
      ) : (
        /* Main Container: 2-Column Responsive Layout */
        <div className="max-w-7xl mx-auto w-full px-3 sm:px-6 py-3 sm:py-6 flex-1 flex flex-col lg:flex-row gap-4 sm:gap-6">
          {/* Mobile Horizontal Subject Selector (Zero-Clutter) */}
          <div className="lg:hidden space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wider text-[#475467] flex items-center gap-1.5">
                <Layers className="w-3.5 h-3.5 text-[#4a6b94]" />
                Matérias
              </span>
              <button
                type="button"
                onClick={() => setIsMobileSubjectsExpanded(!isMobileSubjectsExpanded)}
                className="text-xs text-[#4a6b94] hover:text-[#344d6c] font-medium flex items-center gap-1"
              >
                <span>{isMobileSubjectsExpanded ? 'Recolher lista' : `Ver todas (${subjects.length})`}</span>
              </button>
            </div>

            {/* Horizontal scrollable chips for fast 1-tap switching */}
            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar py-0.5">
              <button
                type="button"
                onClick={() => handleSelectSubject('all')}
                className={`px-3 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap transition shrink-0 ${
                  state.activeSubjectId === 'all'
                    ? 'bg-[#344d6c] text-white shadow-xs'
                    : 'bg-white text-[#344054] border border-[#eaecf0] hover:bg-[#f8f9fa]'
                }`}
              >
                Todas ({lessons.length})
              </button>
              {subjects.map((sub) => {
                const subLessons = lessons.filter((l) => l.subjectId === sub.id);
                const isSelected = state.activeSubjectId === sub.id;
                return (
                  <button
                    key={sub.id}
                    type="button"
                    onClick={() => handleSelectSubject(sub.id)}
                    className={`px-3 py-1.5 rounded-full text-xs font-medium whitespace-nowrap transition shrink-0 flex items-center gap-1.5 ${
                      isSelected
                        ? 'bg-[#344d6c] text-white font-semibold shadow-xs'
                        : 'bg-white text-[#344054] border border-[#eaecf0] hover:bg-[#f8f9fa]'
                    }`}
                  >
                    <span className="truncate max-w-[140px]">{sub.name}</span>
                    <span className={`text-[10px] px-1 rounded ${isSelected ? 'bg-[#1c2a3b] text-white' : 'bg-[#f2f4f7] text-[#475467]'}`}>
                      {subLessons.length}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Left Column: Subjects Navigation (always visible on desktop, expandable on mobile) */}
          <aside className={`${isMobileSubjectsExpanded ? 'block' : 'hidden lg:block'} w-full lg:w-72 shrink-0 space-y-4`}>
            <div className="flex items-center justify-between">
              <h2 className="font-heading text-sm font-semibold uppercase tracking-wider text-[#475467] flex items-center gap-1.5">
                <Layers className="w-3.5 h-3.5 text-[#4a6b94]" />
                Minhas Matérias ({subjects.length})
              </h2>
            <button
              type="button"
              onClick={() => {
                setEditingSubject(null);
                setIsNewSubjectOpen(true);
              }}
              className="text-xs text-[#4a6b94] hover:text-[#344d6c] font-medium flex items-center gap-1 transition"
            >
              <Plus className="w-3 h-3" />
              <span>Adicionar</span>
            </button>
          </div>

          <div className="space-y-1.5">
            {/* All Subjects Item */}
            <button
              type="button"
              onClick={() => handleSelectSubject('all')}
              className={`w-full text-left px-3.5 py-2.5 rounded transition flex items-center justify-between text-xs ${
                state.activeSubjectId === 'all'
                  ? 'bg-[#edf3f8] text-[#1c2a3b] font-semibold'
                  : 'bg-white text-[#344054] hover:bg-[#f8f9fa] shadow-xs'
              }`}
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <div className={`w-2 h-2 rounded-full ${state.activeSubjectId === 'all' ? 'bg-[#4a6b94]' : 'bg-[#98a2b3]'}`} />
                <span className="truncate font-heading text-sm font-semibold">Todas as Matérias</span>
              </div>
              <span className="px-2 py-0.5 rounded bg-[#f2f4f7] text-[#475467] text-[11px] font-medium">
                {lessons.length}
              </span>
            </button>

            {/* Individual Subjects List */}
            {subjects.map((sub) => {
              const subLessons = lessons.filter((l) => l.subjectId === sub.id);
              const completedCount = subLessons.filter((l) => l.status === 'concluida').length;
              const isSelected = state.activeSubjectId === sub.id;

              return (
                <div
                  key={sub.id}
                  className={`group relative rounded transition ${
                    isSelected
                      ? 'bg-[#edf3f8] text-[#1c2a3b]'
                      : 'bg-white text-[#344054] hover:bg-[#f8f9fa] shadow-xs'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => handleSelectSubject(sub.id)}
                    className="w-full text-left p-3 flex flex-col gap-1 text-xs"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <span className={`w-2 h-2 rounded-full ${isSelected ? 'bg-[#4a6b94]' : 'bg-[#98a2b3]'} shrink-0`} />
                        <span className="font-heading text-sm font-semibold text-[#101828] truncate">
                          {sub.name}
                        </span>
                      </div>
                      <span className="text-[11px] text-[#667085] shrink-0">
                        {subLessons.length} {subLessons.length === 1 ? 'aula' : 'aulas'}
                      </span>
                    </div>

                    <div className="flex items-center justify-between text-[11px] text-[#667085] pl-4">
                      <span className="truncate max-w-[120px]">{sub.instructor || sub.code || 'Geral'}</span>
                      <span className="text-[#344d6c] font-medium shrink-0">
                        {completedCount}/{subLessons.length} concluídas
                      </span>
                    </div>
                  </button>

                  {/* Edit Subject button */}
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setEditingSubject(sub);
                      setIsNewSubjectOpen(true);
                    }}
                    className="absolute right-2 top-2 p-1 rounded text-[#98a2b3] hover:text-[#101828] hover:bg-white opacity-0 group-hover:opacity-100 transition"
                    title="Editar Matéria"
                  >
                    <Edit2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              );
            })}
          </div>

          {/* NotebookLM & Books Quick Card */}
          <div className="p-3.5 rounded bg-white shadow-xs text-xs space-y-2">
            <div className="flex items-center gap-1.5 text-[#344d6c] font-heading font-semibold text-sm">
              <Sparkles className="w-3.5 h-3.5 text-[#4a6b94]" />
              <span>Material de Apoio</span>
            </div>
            <p className="text-[#667085] text-xs leading-relaxed">
              Carregue capítulos de livros no <strong>NotebookLM</strong> e anote os pontos principais em cada aula para exercícios calibrados.
            </p>
            <a
              href="https://notebooklm.google.com/"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 text-[#4a6b94] hover:text-[#344d6c] font-medium text-xs transition pt-1"
            >
              <span>Acessar NotebookLM Google</span>
              <ExternalLink className="w-3 h-3 text-[#98a2b3]" />
            </a>
          </div>
        </aside>

        {/* Right Column: Active Subject Banner & Lessons List */}
        <main className="flex-1 space-y-5 min-w-0">
          {/* Active Subject Banner */}
          {activeSubject ? (
            <div className="p-4 sm:p-5 rounded bg-white shadow-xs space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div className="flex items-center gap-2.5 flex-wrap">
                  <h2 className="font-heading text-xl sm:text-2xl font-semibold text-[#101828]">
                    {activeSubject.name}
                  </h2>
                  {activeSubject.code && (
                    <span className="px-2 py-0.5 rounded text-xs font-semibold bg-[#edf3f8] text-[#344d6c]">
                      {activeSubject.code}
                    </span>
                  )}
                  {activeSubject.instructor && (
                    <span className="px-2 py-0.5 rounded text-xs font-medium bg-[#f2f4f7] text-[#475467]">
                      {activeSubject.instructor}
                    </span>
                  )}
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setEditingSubject(activeSubject);
                      setIsNewSubjectOpen(true);
                    }}
                    className="px-2.5 py-1 rounded bg-white hover:bg-[#f8f9fa] text-[#344054] border border-[#d0d5dd] text-xs font-medium flex items-center gap-1 transition"
                  >
                    <Edit2 className="w-3 h-3" />
                    <span>Editar Matéria</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setIsNewLessonOpen(true)}
                    className="ds-btn-primary text-xs py-1 px-3"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Nova Aula</span>
                  </button>
                </div>
              </div>

              {activeSubject.description && (
                <p className="text-xs sm:text-sm text-[#475467] leading-relaxed">
                  {activeSubject.description}
                </p>
              )}

              {activeSubject.defaultBookReferences && (
                <div className="p-3 rounded bg-[#f8f9fa] text-xs flex items-start gap-2 text-[#475467]">
                  <BookOpen className="w-3.5 h-3.5 text-[#4a6b94] shrink-0 mt-0.5" />
                  <div>
                    <span className="font-semibold text-[#101828]">Livros de Referência:</span>{' '}
                    <span>{activeSubject.defaultBookReferences}</span>
                  </div>
                </div>
              )}
            </div>
          ) : (
            <div className="p-3 sm:p-4 rounded bg-white shadow-xs flex items-center justify-between gap-2">
              <div>
                <h2 className="font-heading text-base sm:text-xl font-semibold text-[#101828]">Todas as Matérias</h2>
                <p className="hidden sm:block text-xs text-[#667085] mt-0.5">
                  Visualizando o cronograma unificado de aulas de todas as 14 disciplinas
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsNewLessonOpen(true)}
                className="ds-btn-primary text-xs py-1.5 px-3 whitespace-nowrap"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Nova Aula</span>
              </button>
            </div>
          )}

          {/* Search & Filters */}
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2.5 text-xs">
            {/* Search Input */}
            <div className="relative flex-1">
              <Search className="w-3.5 h-3.5 text-[#98a2b3] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder="Buscar por tema ou título da aula..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="ds-input pl-9"
              />
            </div>

            {/* Status Filter Buttons: Clean Segmented Control */}
            <div className="flex items-center bg-[#e4e7ec] rounded p-0.5 shrink-0 overflow-x-auto no-scrollbar">
              <button
                type="button"
                onClick={() => setStatusFilter('all')}
                className={`px-3 py-1 rounded text-xs font-heading font-semibold transition ${
                  statusFilter === 'all'
                    ? 'bg-white text-[#101828] shadow-xs'
                    : 'text-[#475467] hover:text-[#101828]'
                }`}
              >
                Todas ({displayedLessons.length})
              </button>
              <button
                type="button"
                onClick={() => setStatusFilter('a_assistir')}
                className={`px-3 py-1 rounded text-xs font-heading font-semibold transition ${
                  statusFilter === 'a_assistir'
                    ? 'bg-white text-[#101828] shadow-xs'
                    : 'text-[#475467] hover:text-[#101828]'
                }`}
              >
                A Assistir
              </button>
              <button
                type="button"
                onClick={() => setStatusFilter('em_andamento')}
                className={`px-3 py-1 rounded text-xs font-heading font-semibold transition ${
                  statusFilter === 'em_andamento'
                    ? 'bg-white text-[#101828] shadow-xs'
                    : 'text-[#475467] hover:text-[#101828]'
                }`}
              >
                Em Andamento
              </button>
              <button
                type="button"
                onClick={() => setStatusFilter('concluida')}
                className={`px-3 py-1 rounded text-xs font-heading font-semibold transition ${
                  statusFilter === 'concluida'
                    ? 'bg-white text-[#101828] shadow-xs'
                    : 'text-[#475467] hover:text-[#101828]'
                }`}
              >
                Concluídas
              </button>
            </div>
          </div>

          {/* Lessons List */}
          {displayedLessons.length === 0 ? (
            <div className="p-10 rounded bg-white shadow-xs text-center space-y-3">
              <GraduationCap className="w-8 h-8 text-[#98a2b3] mx-auto" />
              <h3 className="font-heading text-lg font-semibold text-[#101828]">Nenhuma aula encontrada</h3>
              <p className="text-xs text-[#667085] max-w-md mx-auto">
                {searchTerm
                  ? 'Nenhuma aula coincide com a busca. Tente buscar por outros termos.'
                  : 'Você ainda não cadastrou aulas para este filtro. Adicione sua primeira aula agora!'}
              </p>
              <button
                type="button"
                onClick={() => setIsNewLessonOpen(true)}
                className="ds-btn-primary text-xs py-2 px-4"
              >
                <Plus className="w-4 h-4" />
                <span>Adicionar Nova Aula</span>
              </button>
            </div>
          ) : (
            <div className="space-y-3">
              {displayedLessons.map((lesson) => {
                const sub = subjects.find((s) => s.id === lesson.subjectId);
                const videos = lesson.videos || [];
                const activities = lesson.activities || [];
                const exercises = lesson.exercises || [];
                const videosWatched = videos.filter((v) => v.watched).length;
                const activitiesDone = activities.filter((a) => a.completed).length;
                const exercisesSolved = exercises.filter((e) => e.solved).length;
                const lessonSessions = (state.schedule || []).filter((s) => s.lessonId === lesson.id);
                const completedSessions = lessonSessions.filter((s) => s.completed).length;

                return (
                  <div
                    key={lesson.id}
                    onClick={() => {
                      setSelectedLessonInitialTab('videos');
                      setSelectedLesson(lesson);
                    }}
                    className="p-4 sm:p-5 rounded bg-white shadow-xs hover:shadow-md transition cursor-pointer group space-y-3"
                  >
                    {/* Header Row */}
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                      <div className="flex items-center gap-2 flex-wrap">
                        {sub && (
                          <span className="px-2 py-0.5 rounded text-[11px] font-semibold bg-[#edf3f8] text-[#344d6c]">
                            {sub.name}
                          </span>
                        )}
                        {lesson.date && (
                          <span className="flex items-center gap-1 text-[11px] text-[#667085]">
                            <Calendar className="w-3 h-3 text-[#98a2b3]" />
                            {lesson.date}
                          </span>
                        )}
                        {lessonSessions.length > 0 && (
                          <span
                            className="flex items-center gap-1 text-[11px] px-2 py-0.5 rounded bg-[#edf3f8] text-[#344d6c] font-medium"
                            title="Sessões de estudo e tarefas programadas para esta aula"
                          >
                            <CalendarCheck className="w-3 h-3 text-[#4a6b94]" />
                            <span>
                              {completedSessions}/{lessonSessions.length} horários concluídos
                            </span>
                          </span>
                        )}
                      </div>

                      {/* Status Badge - Calm & Subtle */}
                      <span
                        className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded text-xs font-medium w-fit ${
                          lesson.status === 'concluida'
                            ? 'bg-[#ecfdf3] text-[#027a48]'
                            : lesson.status === 'em_andamento'
                            ? 'bg-[#edf3f8] text-[#344d6c]'
                            : 'bg-[#f2f4f7] text-[#475467]'
                        }`}
                      >
                        {lesson.status === 'concluida' ? (
                          <>
                            <CheckCircle2 className="w-3 h-3" />
                            <span>Concluída</span>
                          </>
                        ) : lesson.status === 'em_andamento' ? (
                          <>
                            <Clock className="w-3 h-3" />
                            <span>Em Andamento</span>
                          </>
                        ) : (
                          <>
                            <Circle className="w-3 h-3" />
                            <span>A Assistir</span>
                          </>
                        )}
                      </span>
                    </div>

                    {/* Lesson Title & Specific Topic */}
                    <div>
                      <h3 className="font-heading text-lg font-semibold text-[#101828] group-hover:text-[#4a6b94] transition">
                        {lesson.title}
                      </h3>
                      <p className="text-xs sm:text-sm text-[#475467] mt-0.5 leading-relaxed">
                        <span className="text-[#667085] font-medium">Tema Específico:</span>{' '}
                        {lesson.specificTopic}
                      </p>
                    </div>

                    {/* Quick Stats: Videos, Activities, Exercises */}
                    <div className="pt-2 flex flex-wrap items-center justify-between gap-3 text-xs text-[#667085]">
                      <div className="flex items-center gap-4 flex-wrap">
                        <span className="flex items-center gap-1.5" title="Vídeos cadastrados">
                          <Video className="w-3.5 h-3.5 text-[#4a6b94]" />
                          <span>
                            {videosWatched}/{videos.length} vídeos assistidos
                          </span>
                        </span>

                        <span className="flex items-center gap-1.5" title="Atividades concluídas">
                          <CheckSquare className="w-3.5 h-3.5 text-[#4a6b94]" />
                          <span>
                            {activitiesDone}/{activities.length} atividades
                          </span>
                        </span>

                        <span className="flex items-center gap-1.5" title="Exercícios resolvidos">
                          <Brain className="w-3.5 h-3.5 text-[#4a6b94]" />
                          <span>
                            {exercisesSolved}/{exercises.length} exercícios
                          </span>
                        </span>

                        {(lesson.notebookLmNotes || lesson.bookReferences) && (
                          <span className="flex items-center gap-1 text-[#4a6b94]">
                            <BookOpen className="w-3.5 h-3.5" />
                            <span>Notas / Livros</span>
                          </span>
                        )}
                      </div>

                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setSelectedLessonInitialTab('schedule');
                            setSelectedLesson(lesson);
                          }}
                          className="px-2.5 py-1 rounded bg-[#f2f4f7] hover:bg-[#e4e7ec] text-[#344054] text-xs font-medium flex items-center gap-1.5 transition"
                          title="Definir horário de início e fim no Google Agenda para esta aula"
                        >
                          <Calendar className="w-3.5 h-3.5 text-[#4a6b94]" />
                          <span>Agendar Horário</span>
                        </button>

                        <span className="text-[#4a6b94] group-hover:text-[#344d6c] font-heading font-semibold text-xs flex items-center gap-1 transition">
                          Abrir Aula &rarr;
                        </span>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </main>
      </div>
      )}

      {/* MODAL: Detalhes da Aula */}
      {selectedLesson && (
        <LessonDetailModal
          lesson={selectedLesson}
          subject={state.subjects.find((s) => s.id === selectedLesson.subjectId)}
          isOpen={true}
          onClose={() => setSelectedLesson(null)}
          onUpdateLesson={handleUpdateLesson}
          onDeleteLesson={handleDeleteLesson}
          userKnowledgeLevel={state.userKnowledgeLevel}
          schedule={state.schedule || []}
          onUpdateSchedule={(newSched) =>
            onUpdateState((prev) => ({ ...prev, schedule: newSched }))
          }
          initialTab={selectedLessonInitialTab}
        />
      )}

      {/* MODAL: Programar Semana & Google Agenda */}
      {isWeekPlannerOpen && (
        <WeekPlannerModal
          isOpen={isWeekPlannerOpen}
          onClose={() => setIsWeekPlannerOpen(false)}
          subjects={state.subjects}
          lessons={state.lessons}
          schedule={state.schedule || []}
          roadmapProgress={state.roadmapProgress || {}}
          onUpdateSchedule={(newSched) =>
            onUpdateState((prev) => ({ ...prev, schedule: newSched }))
          }
          defaultSubjectId={state.activeSubjectId !== 'all' ? state.activeSubjectId : undefined}
          onOpenLesson={(lesson) => {
            setSelectedLesson(lesson);
            setSelectedLessonInitialTab('videos');
            setIsWeekPlannerOpen(false);
          }}
          onOpenRoadmapNode={(nodeId) => {
            setActiveTab('roadmap');
            setPendingRoadmapNodeId(nodeId);
            setIsWeekPlannerOpen(false);
          }}
        />
      )}

      {/* MODAL: Nova Aula */}
      {isNewLessonOpen && (
        <NewLessonModal
          isOpen={true}
          onClose={() => {
            setIsNewLessonOpen(false);
            setNewLessonPrefills({});
          }}
          subjects={state.subjects}
          defaultSubjectId={newLessonPrefills.subjectId || (state.activeSubjectId !== 'all' ? state.activeSubjectId : undefined)}
          initialTitle={newLessonPrefills.title}
          initialTopic={newLessonPrefills.topic}
          onSaveLesson={handleSaveLesson}
        />
      )}

      {/* MODAL: Nova / Editar Matéria */}
      {isNewSubjectOpen && (
        <NewSubjectModal
          isOpen={true}
          onClose={() => {
            setIsNewSubjectOpen(false);
            setEditingSubject(null);
          }}
          onSaveSubject={handleSaveSubject}
          editingSubject={editingSubject}
        />
      )}
    </div>
  );
};
