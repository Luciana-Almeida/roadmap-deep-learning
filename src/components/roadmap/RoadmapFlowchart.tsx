import React, { useState } from 'react';
import {
  CheckCircle2,
  Clock,
  Circle,
  Briefcase,
  ChevronRight,
  BookOpen,
  Sparkles,
  ArrowDown,
  Layers,
  Check,
  Compass,
  FileCode,
  Zap,
} from 'lucide-react';
import { RoadmapNode, RoadmapSection, LegalAIProject, RoadmapItemStatus } from '../../types/roadmap';
import { AppStudyState, Lesson } from '../../types/study';
import { LEGAL_AI_PROJECTS } from '../../data/legalProjectsData';

interface Props {
  sections: RoadmapSection[];
  state: AppStudyState;
  onSelectNode: (node: RoadmapNode) => void;
  onSelectLegalProject: (project: LegalAIProject) => void;
  getLinkedLessons: (node: RoadmapNode) => Lesson[];
  getNodeStatus: (node: RoadmapNode) => RoadmapItemStatus;
  getLegalProjectStatus: (project: LegalAIProject) => 'pending' | 'in_progress' | 'completed';
}

export const RoadmapFlowchart: React.FC<Props> = ({
  sections,
  state,
  onSelectNode,
  onSelectLegalProject,
  getLinkedLessons,
  getNodeStatus,
  getLegalProjectStatus,
}) => {
  const [highlightedCategory, setHighlightedCategory] = useState<string | null>(null);

  // Helper to group legal projects by their afterRoadmapStage
  const getProjectsForStage = (stageId: string) => {
    return LEGAL_AI_PROJECTS.filter((p) => p.afterRoadmapStage === stageId);
  };

  return (
    <div className="w-full space-y-6">
      {/* Legend & ADHD Guidance Header */}
      <div className="p-3.5 sm:p-4 rounded-xl border border-[#eaecf0] bg-white shadow-2xs flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="p-2 rounded-lg bg-[#edf3f8] text-[#4a6b94]">
            <Compass className="w-4 h-4" />
          </div>
          <div>
            <h3 className="font-heading font-semibold text-xs sm:text-sm text-[#ffffff]">
              Fluxograma Visual Contínuo (Trilha Machine Learning + IA no Direito)
            </h3>
            <p className="text-[11px] text-[#667085]">
              Siga o fluxo de cima para baixo. Os marcos práticos de Direito conectam a teoria aos seus projetos reais.
            </p>
          </div>
        </div>

        {/* Legend pills */}
        <div className="flex items-center gap-2 flex-wrap text-[11px]">
          <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-[#ecfdf3] border border-[#a6f4c5] text-[#027a48] font-semibold">
            <CheckCircle2 className="w-3.5 h-3.5" />
            <span>Dominado</span>
          </div>
          <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-[#edf3f8] border border-[#b3cce2] text-[#1c2a3b] font-semibold">
            <Clock className="w-3.5 h-3.5 text-[#4a6b94]" />
            <span>Em Andamento</span>
          </div>
          <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-[#f8f9fa] border border-[#d0d5dd] text-[#475467]">
            <Circle className="w-3.5 h-3.5 text-[#98a2b3]" />
            <span>A Estudar</span>
          </div>
          <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-[#eff8ff] border border-[#b2ddff] text-[#175cd3] font-bold">
            <Briefcase className="w-3.5 h-3.5 text-[#175cd3]" />
            <span>Projeto Jurídico</span>
          </div>
        </div>
      </div>

      {/* The Visual Tree / Flowchart Canvas */}
      <div className="relative py-4 px-2 sm:px-6 flex flex-col items-center">
        {/* Central Connecting Vertical Trunk Line */}
        <div className="absolute top-0 bottom-0 left-1/2 -translate-x-1/2 w-1 bg-gradient-to-b from-[#4a6b94] via-[#667085] to-[#4a6b94] rounded-full z-0 opacity-40 hidden md:block" />

        {/* Start Node */}
        <div className="relative z-10 mb-8 flex flex-col items-center">
          <div className="px-5 py-2.5 rounded-full bg-[#101828] text-white text-xs font-bold tracking-wider uppercase shadow-md flex items-center gap-2 border border-[#344054]">
            <Zap className="w-4 h-4 text-[#fedf89]" />
            <span>Início da Jornada · ML & Deep Learning</span>
          </div>
          <div className="w-0.5 h-6 bg-[#4a6b94] opacity-50" />
        </div>

        {/* Loop through sections */}
        <div className="w-full max-w-5xl space-y-12 relative z-10">
          {sections.map((section, sIdx) => {
            const projectsAfterThis = getProjectsForStage(section.id);
            const isHovered = highlightedCategory === section.id;

            return (
              <div key={section.id} className="relative flex flex-col items-center">
                {/* Section Milestone Header (Spine node) */}
                <div
                  onMouseEnter={() => setHighlightedCategory(section.id)}
                  onMouseLeave={() => setHighlightedCategory(null)}
                  className={`px-4 sm:px-6 py-2.5 rounded-xl border-2 transition shadow-xs text-center max-w-xl mx-auto mb-6 bg-white ${
                    isHovered
                      ? 'border-[#4a6b94] ring-2 ring-[#4a6b94]/20'
                      : 'border-[#eaecf0]'
                  }`}
                >
                  <div className="flex items-center justify-center gap-2 mb-0.5">
                    <span className="w-2 h-2 rounded-full bg-[#4a6b94]" />
                    <span className="text-[11px] font-heading font-bold uppercase tracking-wider text-[#4a6b94]">
                      Módulo {sIdx + 1} de {sections.length}
                    </span>
                  </div>
                  <h3 className="font-heading text-sm sm:text-base font-bold text-[#101828]">
                    {section.name}
                  </h3>
                  <p className="text-xs text-[#667085] mt-0.5">{section.subtitle}</p>
                </div>

                {/* Sub-tree branches of this section: Grid of connected roadmap boxes */}
                <div className="w-full grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5 sm:gap-4 mb-6">
                  {section.nodes.map((node) => {
                    const status = getNodeStatus(node);
                    const linkedLessons = getLinkedLessons(node);
                    const completedSubtopics = node.subtopics.filter(
                      (st) => state.roadmapSubtopicProgress?.[st.id]
                    ).length;

                    // Style depending on status
                    const statusBadgeConfig = {
                      completed: {
                        badgeBg: 'bg-[#ecfdf3] text-[#027a48] border-[#a6f4c5]',
                        icon: <CheckCircle2 className="w-3.5 h-3.5 text-[#12b76a]" />,
                        cardBorder: 'border-[#a6f4c5] hover:border-[#12b76a]',
                        cardBg: 'bg-[#f6fef9]',
                        label: 'Dominado',
                      },
                      in_progress: {
                        badgeBg: 'bg-[#edf3f8] text-[#1c2a3b] border-[#b3cce2]',
                        icon: <Clock className="w-3.5 h-3.5 text-[#4a6b94]" />,
                        cardBorder: 'border-[#b3cce2] hover:border-[#4a6b94]',
                        cardBg: 'bg-white',
                        label: 'Em Andamento',
                      },
                      pending: {
                        badgeBg: 'bg-[#f8f9fa] text-[#475467] border-[#d0d5dd]',
                        icon: <Circle className="w-3.5 h-3.5 text-[#98a2b3]" />,
                        cardBorder: 'border-[#eaecf0] hover:border-[#d0d5dd]',
                        cardBg: 'bg-white',
                        label: 'A Estudar',
                      },
                    }[status];

                    return (
                      <div
                        key={node.id}
                        onClick={() => onSelectNode(node)}
                        className={`cursor-pointer rounded-xl border-2 p-4 transition-all duration-150 shadow-2xs flex flex-col justify-between group hover:shadow-md ${statusBadgeConfig.cardBorder} ${statusBadgeConfig.cardBg}`}
                      >
                        <div>
                          {/* Top row: Group & Status */}
                          <div className="flex items-center justify-between gap-2 mb-2">
                            <span className="px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider bg-[#edf3f8] text-[#344d6c]">
                              {node.group}
                            </span>
                            <span
                              className={`px-2 py-0.5 rounded-full text-[10px] font-semibold border flex items-center gap-1 ${statusBadgeConfig.badgeBg}`}
                            >
                              {statusBadgeConfig.icon}
                              <span>{statusBadgeConfig.label}</span>
                            </span>
                          </div>

                          {/* Node Title */}
                          <h4 className="font-heading font-semibold text-sm text-[#101828] group-hover:text-[#4a6b94] transition leading-snug">
                            {node.title}
                          </h4>
                          <p className="text-[11px] text-[#667085] mt-1 line-clamp-2 leading-relaxed">
                            {node.description}
                          </p>
                        </div>

                        {/* Bottom Row: Subtopics progress & Linked lessons */}
                        <div className="mt-3 pt-2.5 border-t border-[#f2f4f7] flex items-center justify-between text-[11px] text-[#667085]">
                          <span>
                            {completedSubtopics}/{node.subtopics.length} subtópicos
                          </span>

                          {linkedLessons.length > 0 ? (
                            <span className="flex items-center gap-1 text-[#4a6b94] font-semibold">
                              <BookOpen className="w-3 h-3" />
                              <span>{linkedLessons.length} {linkedLessons.length === 1 ? 'aula' : 'aulas'}</span>
                            </span>
                          ) : (
                            <span className="text-[#98a2b3] group-hover:text-[#4a6b94] transition flex items-center gap-0.5">
                              <span>Detalhes</span>
                              <ChevronRight className="w-3 h-3" />
                            </span>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* PRACTICAL LEGAL AI PROJECTS MILESTONE (Integrated directly into the roadmap flow!) */}
                {projectsAfterThis.length > 0 && (
                  <div className="w-full my-6 flex flex-col items-center">
                    <div className="w-0.5 h-6 bg-[#4a6b94] opacity-50 mb-2" />
                    
                    {projectsAfterThis.map((project) => {
                      const projStatus = getLegalProjectStatus(project);
                      const statusStyle = {
                        completed: {
                          border: 'border-[#a6f4c5]',
                          bg: 'bg-[#f6fef9]',
                          badge: 'bg-[#ecfdf3] text-[#027a48] border-[#a6f4c5]',
                          label: 'Projeto Concluído',
                          icon: <CheckCircle2 className="w-4 h-4 text-[#12b76a]" />,
                        },
                        in_progress: {
                          border: 'border-[#b9e6fe]',
                          bg: 'bg-[#f0f9ff]',
                          badge: 'bg-[#edf3f8] text-[#1c2a3b] border-[#b3cce2]',
                          label: 'Em Desenvolvimento',
                          icon: <Clock className="w-4 h-4 text-[#4a6b94]" />,
                        },
                        pending: {
                          border: 'border-[#fedf89]',
                          bg: 'bg-[#fffaeb]',
                          badge: 'bg-[#fff6ed] text-[#b54708] border-[#fedf89]',
                          label: 'Marco Disponível',
                          icon: <Briefcase className="w-4 h-4 text-[#b54708]" />,
                        },
                      }[projStatus];

                      return (
                        <div
                          key={project.id}
                          onClick={() => onSelectLegalProject(project)}
                          className={`cursor-pointer w-full max-w-3xl rounded-xl border-2 p-4 sm:p-5 shadow-xs transition hover:shadow-md ${statusStyle.border} ${statusStyle.bg}`}
                        >
                          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-2">
                            <div className="flex items-center gap-2">
                              <span className="p-1.5 rounded-lg bg-white border border-[#eaecf0] shadow-2xs">
                                <Briefcase className="w-4 h-4 text-[#026aa2]" />
                              </span>
                              <span className="text-xs font-bold uppercase tracking-wider text-[#026aa2]">
                                Marco Prático de IA no Direito
                              </span>
                            </div>
                            <span
                              className={`self-start sm:self-auto px-2.5 py-0.5 rounded-full text-xs font-semibold border flex items-center gap-1.5 ${statusStyle.badge}`}
                            >
                              {statusStyle.icon}
                              <span>{statusStyle.label}</span>
                            </span>
                          </div>

                          <h3 className="font-heading font-bold text-base text-[#101828] mb-1">
                            {project.title}
                          </h3>
                          <p className="text-xs text-[#475467] mb-3 leading-relaxed">
                            {project.shortDescription}
                          </p>

                          <div className="p-3 rounded-lg bg-white/80 border border-[#eaecf0] text-xs text-[#344054] mb-3">
                            <span className="font-semibold text-[#101828] block mb-0.5">
                              Entregável Prático:
                            </span>
                            {project.deliverable}
                          </div>

                          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
                            <div className="flex items-center gap-3 text-[#667085]">
                              <span className="flex items-center gap-1.5">
                                <span>Matérias CIn:</span>
                                <span className="font-semibold text-[#344054]">
                                  {project.linkedSubjectCodes.join(', ')}
                                </span>
                              </span>
                              {project.steps && project.steps.length > 0 && (
                                <span className="font-semibold text-[#4a6b94]">
                                  {project.steps.filter((s) => (state.legalProjectStepsProgress || {})[s.id]).length}/{project.steps.length} etapas
                                </span>
                              )}
                            </div>
                            <span className="text-[#4a6b94] font-semibold flex items-center gap-1 group-hover:underline">
                              <span>Abrir Detalhes do Projeto</span>
                              <ChevronRight className="w-4 h-4" />
                            </span>
                          </div>
                        </div>
                      );
                    })}

                    <div className="w-0.5 h-6 bg-[#4a6b94] opacity-50 mt-2" />
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {/* Completion Node */}
        <div className="relative z-10 mt-8 flex flex-col items-center">
          <div className="w-0.5 h-6 bg-[#4a6b94] opacity-50" />
          <div className="px-6 py-3 rounded-xl bg-[#ecfdf3] border-2 border-[#a6f4c5] text-[#027a48] text-center shadow-xs">
            <div className="flex items-center justify-center gap-2 mb-1">
              <CheckCircle2 className="w-5 h-5 text-[#12b76a]" />
              <span className="font-heading font-bold text-sm">
                Trilha Completa & Portfólio de IA Jurídica Concluídos
              </span>
            </div>
            <p className="text-xs text-[#054f31]">
              Todos os fundamentos dominados, modelos treinados e entregáveis jurídicos validados.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};
