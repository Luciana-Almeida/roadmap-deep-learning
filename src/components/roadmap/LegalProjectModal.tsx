import React from 'react';
import { X, CheckCircle2, Clock, Circle, Briefcase, BookOpen, ArrowRight, ShieldCheck, Cpu } from 'lucide-react';
import { LegalAIProject } from '../../types/roadmap';
import { Lesson, Subject } from '../../types/study';
import { MACHINE_LEARNING_ROADMAP } from '../../data/roadmapData';

interface Props {
  project: LegalAIProject | null;
  isOpen: boolean;
  onClose: () => void;
  status: 'pending' | 'in_progress' | 'completed';
  onChangeStatus: (status: 'pending' | 'in_progress' | 'completed') => void;
  subjects: Subject[];
  lessons: Lesson[];
  onOpenLesson: (lesson: Lesson) => void;
  stepsProgress: Record<string, boolean>;
  onToggleStep: (stepId: string) => void;
}

export const LegalProjectModal: React.FC<Props> = ({
  project,
  isOpen,
  onClose,
  status,
  onChangeStatus,
  subjects,
  lessons,
  onOpenLesson,
  stepsProgress,
  onToggleStep,
}) => {
  if (!isOpen || !project) return null;

  const getCategoryLabel = (category: string): string => {
    const section = MACHINE_LEARNING_ROADMAP.find((s) => s.id === category);
    return section ? section.name.replace(/^\d+\.\s*/, '') : category;
  };

  // Find linked lessons by subject codes
  const linkedLessons = lessons.filter((l) => {
    const sub = subjects.find((s) => s.id === l.subjectId);
    return sub && project.linkedSubjectCodes.includes(sub.code);
  });

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/40 backdrop-blur-xs">
      <div className="bg-white rounded-xl shadow-xl border border-[#d0d5dd] w-full max-w-2xl max-h-[90vh] flex flex-col overflow-hidden animate-in fade-in zoom-in-95 duration-150">
        {/* Header */}
        <div className="p-4 sm:p-6 border-b border-[#eaecf0] flex items-start justify-between gap-3 bg-[#f8f9fa]">
          <div className="flex items-start gap-3">
            <div className="p-2.5 rounded-lg bg-[#f0f9ff] border border-[#b9e6fe] text-[#026aa2] shrink-0 mt-0.5">
              <Briefcase className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap mb-1">
                <span className="px-2 py-0.5 rounded text-[11px] font-bold uppercase tracking-wider bg-[#f0f9ff] text-[#026aa2] border border-[#b9e6fe]">
                  Projeto Prático de IA no Direito
                </span>
                <span className="text-xs text-[#667085]">
                  Matérias CIn: {project.linkedSubjectCodes.join(', ')}
                </span>
              </div>
              <h2 className="font-heading text-lg sm:text-xl font-bold text-[#101828]">
                {project.title}
              </h2>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-md text-[#667085] hover:text-[#101828] hover:bg-[#f2f4f7] transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content */}
        <div className="p-4 sm:p-6 overflow-y-auto space-y-5 text-sm text-[#344054]">
          {/* Status selector */}
          <div className="p-3.5 rounded-lg border border-[#e4e7ec] bg-white flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <span className="text-xs font-semibold text-[#475467] uppercase tracking-wider block mb-1">
                Status do Projeto
              </span>
              <p className="text-xs text-[#667085]">
                Atualize o progresso conforme você estuda e desenvolve o código
              </p>
            </div>
            <div className="inline-flex rounded-lg border border-[#d0d5dd] p-0.5 bg-[#f8f9fa] shrink-0">
              <button
                type="button"
                onClick={() => onChangeStatus('pending')}
                className={`px-3 py-1.5 rounded text-xs font-semibold flex items-center gap-1.5 transition ${
                  status === 'pending'
                    ? 'bg-white shadow-xs text-[#344054]'
                    : 'text-[#667085] hover:text-[#101828]'
                }`}
              >
                <Circle className="w-3 h-3 text-[#98a2b3]" />
                <span>Pendente</span>
              </button>
              <button
                type="button"
                onClick={() => onChangeStatus('in_progress')}
                className={`px-3 py-1.5 rounded text-xs font-semibold flex items-center gap-1.5 transition ${
                  status === 'in_progress'
                    ? 'bg-[#edf3f8] text-[#1c2a3b] font-bold'
                    : 'text-[#667085] hover:text-[#101828]'
                }`}
              >
                <Clock className="w-3 h-3 text-[#4a6b94]" />
                <span>Em Execução</span>
              </button>
              <button
                type="button"
                onClick={() => onChangeStatus('completed')}
                className={`px-3 py-1.5 rounded text-xs font-semibold flex items-center gap-1.5 transition ${
                  status === 'completed'
                    ? 'bg-[#ecfdf3] text-[#027a48] font-bold'
                    : 'text-[#667085] hover:text-[#101828]'
                }`}
              >
                <CheckCircle2 className="w-3 h-3 text-[#12b76a]" />
                <span>Concluído</span>
              </button>
            </div>
          </div>

          {/* Objective */}
          <div>
            <h3 className="text-xs font-semibold text-[#475467] uppercase tracking-wider mb-1.5">
              Objetivo Jurídico & Técnico
            </h3>
            <p className="text-[#101828] bg-[#f8f9fa] p-3.5 rounded-lg border border-[#eaecf0] leading-relaxed">
              {project.objective}
            </p>
          </div>

          {/* Deliverable */}
          <div>
            <h3 className="text-xs font-semibold text-[#475467] uppercase tracking-wider mb-1.5 flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4 text-[#027a48]" />
              <span>Entregável Prático Esperado</span>
            </h3>
            <div className="p-3.5 rounded-lg bg-[#f6fef9] border border-[#a6f4c5] text-[#054f31] font-medium leading-relaxed">
              {project.deliverable}
            </div>
          </div>

          {/* Required Skills */}
          <div>
            <h3 className="text-xs font-semibold text-[#475467] uppercase tracking-wider mb-2 flex items-center gap-1.5">
              <Cpu className="w-4 h-4 text-[#4a6b94]" />
              <span>Competências & Ferramentas Necessárias</span>
            </h3>
            <div className="flex flex-wrap gap-1.5">
              {project.requiredSkills.map((skill, idx) => (
                <span
                  key={idx}
                  className="px-2.5 py-1 rounded bg-[#f2f4f7] text-[#344054] text-xs font-medium border border-[#eaecf0]"
                >
                  {skill}
                </span>
              ))}
            </div>
          </div>

          {/* Steps Checklist — permite execução parcial do projeto */}
          {project.steps && project.steps.length > 0 && (
            <div>
              <div className="flex items-center justify-between mb-2">
                <h3 className="text-xs font-semibold text-[#475467] uppercase tracking-wider">
                  Etapas do Projeto ({project.steps.filter((s) => stepsProgress[s.id]).length}/{project.steps.length})
                </h3>
                <span className="text-[11px] text-[#667085]">
                  Marque conforme for executando — não precisa ser na ordem
                </span>
              </div>
              <div className="space-y-1.5">
                {project.steps.map((step) => {
                  const isChecked = !!stepsProgress[step.id];
                  return (
                    <button
                      key={step.id}
                      type="button"
                      onClick={() => onToggleStep(step.id)}
                      className="w-full text-left p-2.5 rounded-lg border border-[#e4e7ec] hover:border-[#b3cce2] bg-white transition flex items-start gap-2.5"
                    >
                      <span
                        className={`w-4 h-4 rounded flex items-center justify-center shrink-0 border transition mt-0.5 ${
                          isChecked
                            ? 'bg-[#039855] border-[#039855] text-white'
                            : 'border-[#d0d5dd] bg-white text-transparent'
                        }`}
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                      </span>
                      <div className="min-w-0">
                        <span
                          className={`text-xs font-semibold ${
                            isChecked ? 'line-through text-[#98a2b3]' : 'text-[#101828]'
                          }`}
                        >
                          [{step.code}] {step.title}
                        </span>
                        <p
                          className={`text-[11px] mt-0.5 ${
                            isChecked ? 'text-[#c4c9d1]' : 'text-[#667085]'
                          }`}
                        >
                          {step.description}
                        </p>
                        {step.hintCategory && (
                          <span className="inline-block mt-1 px-1.5 py-0.2 rounded text-[10px] font-medium bg-[#f2f4f7] text-[#667085]">
                            combina com: {getCategoryLabel(step.hintCategory)}
                          </span>
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Linked Lessons from CIn/UFPE */}
          <div>
            <h3 className="text-xs font-semibold text-[#475467] uppercase tracking-wider mb-2 flex items-center gap-1.5">
              <BookOpen className="w-4 h-4 text-[#4a6b94]" />
              <span>Aulas do CIn/UFPE que dão Base a Este Projeto ({linkedLessons.length})</span>
            </h3>

            {linkedLessons.length === 0 ? (
              <p className="text-xs text-[#667085] italic">
                Nenhuma aula cadastrada diretamente com o código {project.linkedSubjectCodes.join(', ')}.
              </p>
            ) : (
              <div className="space-y-2">
                {linkedLessons.map((lesson) => {
                  const sub = subjects.find((s) => s.id === lesson.subjectId);
                  return (
                    <div
                      key={lesson.id}
                      className="p-3 rounded-lg border border-[#e4e7ec] hover:border-[#b3cce2] bg-white transition flex items-center justify-between gap-3 group"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2 mb-0.5">
                          <span className="px-1.5 py-0.2 rounded text-[10px] font-bold bg-[#edf3f8] text-[#344d6c]">
                            {sub?.code || 'CIn'}
                          </span>
                          <span
                            className={`px-1.5 py-0.2 rounded text-[10px] font-semibold ${
                              lesson.status === 'concluida'
                                ? 'bg-[#ecfdf3] text-[#027a48]'
                                : lesson.status === 'em_andamento'
                                ? 'bg-[#edf3f8] text-[#1c2a3b]'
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
                        <h4 className="font-heading font-semibold text-xs text-[#101828] truncate">
                          {lesson.title}
                        </h4>
                        <p className="text-[11px] text-[#667085] truncate">
                          {lesson.specificTopic}
                        </p>
                      </div>

                      <button
                        type="button"
                        onClick={() => {
                          onOpenLesson(lesson);
                          onClose();
                        }}
                        className="px-2.5 py-1 rounded bg-[#f2f4f7] hover:bg-[#edf3f8] text-[#344054] hover:text-[#1c2a3b] text-xs font-semibold flex items-center gap-1 transition shrink-0"
                      >
                        <span>Abrir Aula</span>
                        <ArrowRight className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="p-4 border-t border-[#eaecf0] bg-[#f8f9fa] flex items-center justify-end">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-lg bg-white border border-[#d0d5dd] hover:bg-[#f2f4f7] text-[#344054] text-xs font-semibold transition"
          >
            Fechar
          </button>
        </div>
      </div>
    </div>
  );
};
