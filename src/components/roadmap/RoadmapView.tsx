import React, { useState, useMemo, useEffect } from 'react';
import {
  Search,
  CheckCircle2,
  Clock,
  Circle,
  Sparkles,
  Plus,
  BookOpen,
  Filter,
  Check,
  ChevronRight,
  Layers,
  ArrowRight,
  GraduationCap,
  ExternalLink,
  MapPin,
  Compass,
  Briefcase,
  RotateCcw,
} from 'lucide-react';
import { RoadmapNode, RoadmapSection, RoadmapItemStatus, RoadmapCategory, LegalAIProject } from '../../types/roadmap';
import { AppStudyState, Lesson } from '../../types/study';
import { MACHINE_LEARNING_ROADMAP } from '../../data/roadmapData';
import { resetAllProgress } from '../../services/storageService';
import {
  getNodeStatus as getNodeStatusShared,
  getLinkedLessons as getLinkedLessonsShared,
} from '../../utils/roadmapStatus';
import { RoadmapNodeDetailModal } from './RoadmapNodeDetailModal';
import { RoadmapFlowchart } from './RoadmapFlowchart';
import { LegalProjectModal } from './LegalProjectModal';

interface Props {
  state: AppStudyState;
  onUpdateState: (updater: (prev: AppStudyState) => AppStudyState) => void;
  onOpenLesson: (lesson: Lesson) => void;
  onCreateLessonFromNode: (node: RoadmapNode) => void;
  openNodeId?: string | null;
  onOpenNodeHandled?: () => void;
}

export const RoadmapView: React.FC<Props> = ({
  state,
  onUpdateState,
  onOpenLesson,
  onCreateLessonFromNode,
  openNodeId,
  onOpenNodeHandled,
}) => {
  const [viewMode, setViewMode] = useState<'flowchart' | 'grid'>('flowchart');
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<'all' | RoadmapCategory>('all');
  const [selectedStatusFilter, setSelectedStatusFilter] = useState<'all' | RoadmapItemStatus>('all');
  const [activeDetailNode, setActiveDetailNode] = useState<RoadmapNode | null>(null);
  const [selectedLegalProject, setSelectedLegalProject] = useState<LegalAIProject | null>(null);
  const [showResetConfirm, setShowResetConfirm] = useState(false);

  // Flatten all nodes for quick calculations
  const allNodes = useMemo(() => {
    return MACHINE_LEARNING_ROADMAP.flatMap((s) => s.nodes);
  }, []);

  // Opens a node's detail modal on request from outside (e.g. "Ver no Roadmap" from a scheduled session)
  useEffect(() => {
    if (!openNodeId) return;
    const node = allNodes.find((n) => n.id === openNodeId);
    if (node) setActiveDetailNode(node);
    onOpenNodeHandled?.();
  }, [openNodeId]);

  // Compute status for a node (uses manual override in state if exists, else checks lessons)
  const getNodeStatus = (node: RoadmapNode): RoadmapItemStatus =>
    getNodeStatusShared(node, state.lessons, state.subjects, state.roadmapProgress);

  // Compute status for a legal AI project
  const getLegalProjectStatus = (project: LegalAIProject): 'pending' | 'in_progress' | 'completed' => {
    if (state.legalProjectsProgress && state.legalProjectsProgress[project.id]) {
      return state.legalProjectsProgress[project.id];
    }

    if (project.steps && project.steps.length > 0) {
      const stepsProgress = state.legalProjectStepsProgress || {};
      const doneCount = project.steps.filter((s) => stepsProgress[s.id]).length;
      if (doneCount === project.steps.length) return 'completed';
      if (doneCount > 0) return 'in_progress';
      return 'pending';
    }

    const linked = state.lessons.filter((l) => {
      const sub = state.subjects.find((s) => s.id === l.subjectId);
      return sub && project.linkedSubjectCodes.includes(sub.code);
    });
    if (linked.length > 0 && linked.every((l) => l.status === 'concluida')) {
      return 'completed';
    }
    if (linked.length > 0 && linked.some((l) => l.status === 'em_andamento' || l.status === 'concluida')) {
      return 'in_progress';
    }
    return 'pending';
  };

  const handleUpdateLegalProjectStatus = (projectId: string, status: 'pending' | 'in_progress' | 'completed' | null) => {
    onUpdateState((prev) => {
      const updated = { ...(prev.legalProjectsProgress || {}) };
      if (status === null) {
        delete updated[projectId];
      } else {
        updated[projectId] = status;
      }
      return { ...prev, legalProjectsProgress: updated };
    });
  };

  const handleToggleProjectStep = (stepId: string) => {
    onUpdateState((prev) => {
      const current = prev.legalProjectStepsProgress || {};
      return {
        ...prev,
        legalProjectStepsProgress: {
          ...current,
          [stepId]: !current[stepId],
        },
      };
    });
  };

  // Find linked lessons from the current user schedule
  const getLinkedLessons = (node: RoadmapNode): Lesson[] =>
    getLinkedLessonsShared(node, state.lessons, state.subjects);

  // Status counters
  const statusStats = useMemo(() => {
    let completed = 0;
    let inProgress = 0;
    let pending = 0;

    allNodes.forEach((node) => {
      const st = getNodeStatus(node);
      if (st === 'completed') completed++;
      else if (st === 'in_progress') inProgress++;
      else pending++;
    });

    const total = allNodes.length;
    const percent = total > 0 ? Math.round((completed / total) * 100) : 0;

    return { total, completed, inProgress, pending, percent };
  }, [allNodes, state.roadmapProgress, state.lessons, state.subjects]);

  // Set node status
  const handleSetStatus = (nodeId: string, status: RoadmapItemStatus) => {
    onUpdateState((prev) => ({
      ...prev,
      roadmapProgress: {
        ...(prev.roadmapProgress || {}),
        [nodeId]: status,
      },
    }));
  };

  // Toggle subtopic
  const handleToggleSubtopic = (subtopicId: string) => {
    onUpdateState((prev) => {
      const current = prev.roadmapSubtopicProgress || {};
      return {
        ...prev,
        roadmapSubtopicProgress: {
          ...current,
          [subtopicId]: !current[subtopicId],
        },
      };
    });
  };

  // Filter sections and nodes
  const filteredSections = useMemo(() => {
    const query = searchTerm.toLowerCase().trim();

    return MACHINE_LEARNING_ROADMAP.map((section) => {
      const matchesCategory = selectedCategory === 'all' || section.id === selectedCategory;
      if (!matchesCategory) return { ...section, nodes: [] };

      const filteredNodes = section.nodes.filter((node) => {
        const nodeStatus = getNodeStatus(node);
        const matchesStatus =
          selectedStatusFilter === 'all' || nodeStatus === selectedStatusFilter;

        if (!matchesStatus) return false;
        if (!query) return true;

        const inTitle = node.title.toLowerCase().includes(query);
        const inTitleEn = node.titleEn.toLowerCase().includes(query);
        const inDesc = node.description.toLowerCase().includes(query);
        const inGroup = node.group.toLowerCase().includes(query);
        const inKw = node.keywords.some((k) => k.toLowerCase().includes(query));
        const inSub = node.subtopics.some((s) => s.name.toLowerCase().includes(query));

        return inTitle || inTitleEn || inDesc || inGroup || inKw || inSub;
      });

      return {
        ...section,
        nodes: filteredNodes,
      };
    }).filter((section) => section.nodes.length > 0);
  }, [searchTerm, selectedCategory, selectedStatusFilter, state.roadmapProgress, state.lessons, state.subjects]);

  return (
    <div className="w-full max-w-7xl mx-auto px-3 sm:px-6 py-3 sm:py-6 space-y-4 sm:space-y-6">
      {/* Top Banner: Overview & Progress - Compact on mobile */}
      <div className="p-3.5 sm:p-6 rounded bg-white border border-[#eaecf0] shadow-xs space-y-3 sm:space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 sm:gap-4">
          <div className="flex items-start gap-2.5 sm:gap-3.5">
            <div className="p-1.5 sm:p-2.5 rounded bg-[#edf3f8] text-[#4a6b94] shrink-0 mt-0.5 sm:mt-0">
              <Compass className="w-4 h-4 sm:w-6 sm:h-6" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 sm:gap-2 flex-wrap">
                <span className="px-1.5 sm:px-2 py-0.2 sm:py-0.5 rounded text-[10px] sm:text-[11px] font-semibold bg-[#e8eef5] text-[#4a6b94]">
                  Roadmap Oficial (roadmap.sh)
                </span>
                <span className="hidden sm:inline text-xs text-[#667085]">
                  Integrado com Especialização CIn / UFPE
                </span>
              </div>
              <h2 className="font-heading text-base sm:text-2xl font-semibold text-[#101828] mt-0.5 sm:mt-1 tracking-tight">
                Roadmap de Machine Learning
              </h2>
              <p className="hidden sm:block text-xs text-[#475467] mt-1 max-w-3xl leading-relaxed">
                Acompanhe todo o caminho de formação: da matemática e Python básico até Deep Learning, Transformers e NLP. Cada tópico conecta-se diretamente com suas aulas e matérias cadastradas.
              </p>
            </div>
          </div>

          {/* Master Progress Box */}
          <div className="bg-[#f8f9fa] border border-[#eaecf0] p-2.5 sm:p-4 rounded w-full md:w-auto md:min-w-[240px] shrink-0 space-y-1.5 sm:space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-[#344054]">Progresso Geral:</span>
              <span className="font-heading font-bold text-sm sm:text-base text-[#101828]">
                {statusStats.percent}%
              </span>
            </div>
            {/* Progress Bar */}
            <div className="w-full bg-[#eaecf0] h-2 rounded-full overflow-hidden">
              <div
                className="bg-[#039855] h-full transition-all duration-300 rounded-full"
                style={{ width: `${statusStats.percent}%` }}
              />
            </div>
            <div className="flex items-center justify-between text-[10px] sm:text-[11px] text-[#667085] pt-0.5">
              <span>{statusStats.completed} dominados</span>
              <span>{statusStats.inProgress} em andamento</span>
              <span>{statusStats.pending} a estudar</span>
            </div>

            {/* Recomeçar do Zero action */}
            <div className="pt-1 border-t border-[#eaecf0] flex items-center justify-between">
              <span className="text-[10px] text-[#667085]">Começando agora?</span>
              <button
                type="button"
                onClick={() => setShowResetConfirm(true)}
                className="text-[10px] text-[#b42318] hover:text-[#912018] font-semibold flex items-center gap-1 py-0.5 px-1.5 rounded hover:bg-[#fee4e2] transition"
                title="Desmarcar tudo e zerar o progresso para começar os estudos do zero"
              >
                <RotateCcw className="w-3 h-3" />
                <span>Recomeçar do Zero</span>
              </button>
            </div>
          </div>
        </div>

        {/* Status Metrics Bar */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 sm:gap-3 pt-2 border-t border-[#f2f4f7]">
          <button
            type="button"
            onClick={() => setSelectedStatusFilter('all')}
            className={`p-2 sm:p-2.5 rounded border text-left transition ${
              selectedStatusFilter === 'all'
                ? 'bg-[#f8f9fa] border-[#d0d5dd] shadow-2xs'
                : 'border-[#eaecf0] hover:bg-[#f8f9fa]'
            }`}
          >
            <span className="text-[10px] sm:text-[11px] font-medium text-[#667085] block truncate">Total de Tópicos</span>
            <span className="font-heading text-base sm:text-lg font-bold text-[#101828]">
              {statusStats.total}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setSelectedStatusFilter('completed')}
            className={`p-2 sm:p-2.5 rounded border text-left transition ${
              selectedStatusFilter === 'completed'
                ? 'bg-[#ecfdf3] border-[#a6f4c5] shadow-2xs'
                : 'border-[#eaecf0] hover:bg-[#f8f9fa]'
            }`}
          >
            <span className="text-[10px] sm:text-[11px] font-medium text-[#027a48] flex items-center gap-1 truncate">
              <CheckCircle2 className="w-3 h-3 shrink-0" /> Dominados
            </span>
            <span className="font-heading text-base sm:text-lg font-bold text-[#027a48]">
              {statusStats.completed}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setSelectedStatusFilter('in_progress')}
            className={`p-2 sm:p-2.5 rounded border text-left transition ${
              selectedStatusFilter === 'in_progress'
                ? 'bg-[#eff8ff] border-[#b2ddff] shadow-2xs'
                : 'border-[#eaecf0] hover:bg-[#f8f9fa]'
            }`}
          >
            <span className="text-[10px] sm:text-[11px] font-medium text-[#175cd3] flex items-center gap-1 truncate">
              <Clock className="w-3 h-3 shrink-0" /> Em Andamento
            </span>
            <span className="font-heading text-base sm:text-lg font-bold text-[#175cd3]">
              {statusStats.inProgress}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setSelectedStatusFilter('pending')}
            className={`p-2 sm:p-2.5 rounded border text-left transition ${
              selectedStatusFilter === 'pending'
                ? 'bg-[#f8f9fa] border-[#d0d5dd] shadow-2xs'
                : 'border-[#eaecf0] hover:bg-[#f8f9fa]'
            }`}
          >
            <span className="text-[10px] sm:text-[11px] font-medium text-[#667085] flex items-center gap-1 truncate">
              <Circle className="w-3 h-3 shrink-0" /> A Estudar
            </span>
            <span className="font-heading text-base sm:text-lg font-bold text-[#475467]">
              {statusStats.pending}
            </span>
          </button>
        </div>
      </div>

      {/* Filter Bar, Search & View Switcher */}
      <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3">
        {/* Search */}
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-[#98a2b3] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="Buscar conceito, ex: SVD, XGBoost, Transformers, Backpropagation, Embeddings..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full rounded bg-white border border-[#d0d5dd] pl-9 pr-3 py-2 text-xs text-[#101828] placeholder-[#98a2b3] focus:outline-none focus:border-[#4a6b94] transition"
          />
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          {/* Category selector */}
          <div className="flex items-center gap-1.5">
            <Filter className="w-3.5 h-3.5 text-[#667085] shrink-0" />
            <select
              value={selectedCategory}
              onChange={(e) => setSelectedCategory(e.target.value as any)}
              className="rounded bg-white border border-[#d0d5dd] px-3 py-2 text-xs text-[#344054] focus:outline-none focus:border-[#4a6b94]"
            >
              <option value="all">Todas as Áreas do Roadmap (12 Módulos)</option>
              <option value="prereq_python">1. Pré-requisitos & Python</option>
              <option value="math">2. Fundamentos Matemáticos</option>
              <option value="data">3. Coleta e Limpeza de Dados</option>
              <option value="ml_basics">4. Fundamentos ML & Scikit-learn</option>
              <option value="supervised">5. Aprendizado Supervisionado</option>
              <option value="unsupervised">6. Aprendizado Não Supervisionado</option>
              <option value="evaluation">7. Avaliação e Validação</option>
              <option value="reinforcement">8. Aprendizado por Reforço</option>
              <option value="deep_learning">9. Deep Learning & Redes Neurais</option>
              <option value="architectures">10. Arquiteturas Profundas (CNNs/RNNs)</option>
              <option value="attention_transformers">11. Atenção & Transformers</option>
              <option value="advanced_nlp">12. Conceitos Avançados, NLP & XAI</option>
            </select>
          </div>

          {/* View Switcher: Fluxograma Visual vs Grade de Módulos */}
          <div className="inline-flex rounded-lg border border-[#d0d5dd] p-0.5 bg-[#f8f9fa] shrink-0">
            <button
              type="button"
              onClick={() => setViewMode('flowchart')}
              className={`px-3 py-1.5 rounded text-xs font-semibold flex items-center gap-1.5 transition ${
                viewMode === 'flowchart'
                  ? 'bg-white shadow-xs text-[#101828]'
                  : 'text-[#667085] hover:text-[#101828]'
              }`}
              title="Visualização em Fluxograma Contínuo estilo roadmap.sh com Marcos de IA Jurídica"
            >
              <Compass className="w-3.5 h-3.5 text-[#4a6b94]" />
              <span>Fluxograma Visual</span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode('grid')}
              className={`px-3 py-1.5 rounded text-xs font-semibold flex items-center gap-1.5 transition ${
                viewMode === 'grid'
                  ? 'bg-white shadow-xs text-[#101828]'
                  : 'text-[#667085] hover:text-[#101828]'
              }`}
              title="Visualização em Lista e Grade de Módulos"
            >
              <Layers className="w-3.5 h-3.5 text-[#4a6b94]" />
              <span>Grade de Módulos</span>
            </button>
          </div>
        </div>
      </div>

      {viewMode === 'flowchart' ? (
        <RoadmapFlowchart
          sections={filteredSections}
          state={state}
          onSelectNode={(node) => setActiveDetailNode(node)}
          onSelectLegalProject={(proj) => setSelectedLegalProject(proj)}
          getLinkedLessons={getLinkedLessons}
          getNodeStatus={getNodeStatus}
          getLegalProjectStatus={getLegalProjectStatus}
        />
      ) : (
        /* Sections and Cards */
        <div className="space-y-8">
        {filteredSections.length === 0 ? (
          <div className="p-12 text-center rounded bg-white border border-dashed border-[#eaecf0] space-y-2">
            <p className="text-sm font-semibold text-[#101828]">
              Nenhum tópico encontrado para os filtros selecionados.
            </p>
            <p className="text-xs text-[#667085]">
              Tente pesquisar por outros termos ou redefinir os filtros.
            </p>
            <button
              type="button"
              onClick={() => {
                setSearchTerm('');
                setSelectedCategory('all');
                setSelectedStatusFilter('all');
              }}
              className="ds-btn-secondary py-1.5 px-3 text-xs mt-2"
            >
              Limpar Filtros
            </button>
          </div>
        ) : (
          filteredSections.map((section, idx) => (
            <section key={section.id} className="space-y-3">
              {/* Section Header */}
              <div className="flex items-center gap-3 border-b border-[#eaecf0] pb-2">
                <div
                  className="w-2.5 h-2.5 rounded-full shrink-0"
                  style={{ backgroundColor: section.color }}
                />
                <div className="min-w-0">
                  <h3 className="font-heading text-base font-semibold text-[#101828]">
                    {section.name}
                  </h3>
                  <p className="text-xs text-[#667085]">
                    {section.subtitle}
                  </p>
                </div>
                <span className="text-xs text-[#98a2b3] ml-auto shrink-0 font-medium">
                  {section.nodes.length} tópicos
                </span>
              </div>

              {/* Grid of Nodes */}
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
                {section.nodes.map((node) => {
                  const status = getNodeStatus(node);
                  const linkedLessons = getLinkedLessons(node);
                  const subtopicsDone = node.subtopics.filter(
                    (s) => state.roadmapSubtopicProgress?.[s.id]
                  ).length;

                  return (
                    <div
                      key={node.id}
                      className={`p-4 rounded border transition flex flex-col justify-between gap-3 shadow-2xs hover:shadow-xs hover:border-[#b3cce2] bg-white ${
                        status === 'completed'
                          ? 'border-[#a6f4c5] bg-[#fbfffc]'
                          : status === 'in_progress'
                          ? 'border-[#b2ddff] bg-[#fcfdff]'
                          : 'border-[#eaecf0]'
                      }`}
                    >
                      {/* Card Top */}
                      <div className="space-y-2">
                        <div className="flex items-start justify-between gap-2">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span className="px-1.5 py-0.2 rounded text-[10px] font-semibold bg-[#e8eef5] text-[#4a6b94]">
                              {node.group}
                            </span>
                            <span
                              className={`px-1.5 py-0.2 rounded text-[10px] font-bold uppercase ${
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

                          {/* Status Pill Button (Toggle on click) */}
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              const nextStatus: RoadmapItemStatus =
                                status === 'pending'
                                  ? 'in_progress'
                                  : status === 'in_progress'
                                  ? 'completed'
                                  : 'pending';
                              handleSetStatus(node.id, nextStatus);
                            }}
                            className={`px-2 py-0.5 rounded text-[11px] font-semibold flex items-center gap-1 transition ${
                              status === 'completed'
                                ? 'bg-[#ecfdf3] text-[#027a48] border border-[#a6f4c5]'
                                : status === 'in_progress'
                                ? 'bg-[#eff8ff] text-[#175cd3] border border-[#b2ddff]'
                                : 'bg-[#f2f4f7] text-[#667085] border border-[#eaecf0] hover:bg-[#eaecf0]'
                            }`}
                            title="Clique para alternar o status deste tópico"
                          >
                            {status === 'completed' ? (
                              <>
                                <CheckCircle2 className="w-3 h-3" />
                                <span>Dominado</span>
                              </>
                            ) : status === 'in_progress' ? (
                              <>
                                <Clock className="w-3 h-3" />
                                <span>Em Estudo</span>
                              </>
                            ) : (
                              <>
                                <Circle className="w-3 h-3" />
                                <span>A Estudar</span>
                              </>
                            )}
                          </button>
                        </div>

                        <div>
                          <h4
                            onClick={() => setActiveDetailNode(node)}
                            className="font-heading font-semibold text-sm text-[#101828] hover:text-[#4a6b94] cursor-pointer transition line-clamp-1"
                          >
                            {node.title}
                          </h4>
                          <p className="text-[11px] text-[#667085] font-mono truncate">
                            {node.titleEn}
                          </p>
                        </div>

                        <p className="text-xs text-[#475467] line-clamp-2 leading-relaxed">
                          {node.description}
                        </p>
                      </div>

                      {/* Card Bottom: Subtopics & Linked lessons info */}
                      <div className="pt-2 border-t border-[#f2f4f7] space-y-2">
                        <div className="flex items-center justify-between text-[11px] text-[#667085]">
                          <span>
                            {node.subtopics.length > 0 && (
                              <span>
                                {subtopicsDone}/{node.subtopics.length} itens marcados
                              </span>
                            )}
                          </span>

                          {linkedLessons.length > 0 && (
                            <span className="flex items-center gap-1 font-semibold text-[#4a6b94]">
                              <Layers className="w-3 h-3" />
                              <span>{linkedLessons.length} {linkedLessons.length === 1 ? 'aula vinculada' : 'aulas vinculadas'}</span>
                            </span>
                          )}
                        </div>

                        {/* Action buttons */}
                        <div className="flex items-center justify-between gap-2 pt-1">
                          <button
                            type="button"
                            onClick={() => setActiveDetailNode(node)}
                            className="ds-btn-secondary py-1 px-2.5 text-xs flex-1 text-center font-medium"
                          >
                            Ver Detalhes
                          </button>

                          <button
                            type="button"
                            onClick={() => onCreateLessonFromNode(node)}
                            className="ds-btn-ghost py-1 px-2 text-xs text-[#4a6b94] hover:text-[#344d6c] font-semibold flex items-center gap-1"
                            title="Criar aula no cronograma para este tópico"
                          >
                            <Plus className="w-3 h-3" />
                            <span>Criar Aula</span>
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          ))
        )}
      </div>
      )}

      {/* Node Detail Modal */}
      {activeDetailNode && (
        <RoadmapNodeDetailModal
          node={activeDetailNode}
          onClose={() => setActiveDetailNode(null)}
          status={getNodeStatus(activeDetailNode)}
          subtopicProgress={state.roadmapSubtopicProgress || {}}
          onToggleSubtopic={handleToggleSubtopic}
          onSetStatus={(st) => handleSetStatus(activeDetailNode.id, st)}
          linkedLessons={getLinkedLessons(activeDetailNode)}
          subjects={state.subjects}
          onOpenLesson={onOpenLesson}
          onCreateLessonForNode={onCreateLessonFromNode}
          schedule={state.schedule || []}
          onUpdateSchedule={(newSchedule) =>
            onUpdateState((prev) => ({ ...prev, schedule: newSchedule }))
          }
        />
      )}

      {/* Legal AI Project Modal */}
      {selectedLegalProject && (
        <LegalProjectModal
          project={selectedLegalProject}
          isOpen={true}
          onClose={() => setSelectedLegalProject(null)}
          status={getLegalProjectStatus(selectedLegalProject)}
          onChangeStatus={(st) => {
            const current = getLegalProjectStatus(selectedLegalProject);
            handleUpdateLegalProjectStatus(selectedLegalProject.id, st === current ? null : st);
          }}
          subjects={state.subjects}
          lessons={state.lessons}
          onOpenLesson={onOpenLesson}
          stepsProgress={state.legalProjectStepsProgress || {}}
          onToggleStep={handleToggleProjectStep}
        />
      )}

      {/* Confirmation Modal: Reset all progress to zero */}
      {showResetConfirm && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
          <div className="bg-white rounded-lg p-5 max-w-md w-full shadow-xl border border-[#eaecf0] space-y-4 animate-fadeIn">
            <div className="flex items-center gap-3">
              <div className="p-2.5 rounded-full bg-[#fee4e2] text-[#b42318] shrink-0">
                <RotateCcw className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-base font-semibold text-[#101828]">
                  Recomeçar do zero?
                </h3>
                <p className="text-xs text-[#667085]">
                  Deseja desmarcar todos os tópicos e aulas marcados durante os testes?
                </p>
              </div>
            </div>

            <p className="text-xs text-[#475467] leading-relaxed bg-[#f8f9fa] p-3 rounded border border-[#eaecf0]">
              Todas as 14 matérias e aulas oficiais do CIn/UFPE serão mantidas intactas, mas todas as atividades, vídeos assistidos, exercícios e tópicos do roadmap voltarão para o estado inicial pendente (0% concluído).
            </p>

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowResetConfirm(false)}
                className="ds-btn-secondary px-3 py-1.5 text-xs font-semibold"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={() => {
                  onUpdateState((prev) => resetAllProgress(prev));
                  setShowResetConfirm(false);
                }}
                className="px-3.5 py-1.5 rounded bg-[#b42318] hover:bg-[#912018] text-white text-xs font-semibold shadow-xs transition"
              >
                Sim, desmarcar tudo e zerar
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
