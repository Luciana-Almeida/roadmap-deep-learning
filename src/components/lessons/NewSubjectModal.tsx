import React, { useState } from 'react';
import { X, BookOpen, Sparkles, FolderPlus } from 'lucide-react';
import { Subject } from '../../types/study';

interface Props {
  isOpen: boolean;
  onClose: () => void;
  onSaveSubject: (subject: Subject) => void;
  editingSubject?: Subject | null;
}

const COLOR_OPTIONS = [
  { id: 'indigo', label: 'Índigo', bg: 'bg-indigo-500' },
  { id: 'purple', label: 'Roxo', bg: 'bg-purple-500' },
  { id: 'sky', label: 'Azul Claro', bg: 'bg-sky-500' },
  { id: 'amber', label: 'Âmbar', bg: 'bg-amber-500' },
  { id: 'emerald', label: 'Esmeralda', bg: 'bg-emerald-500' },
  { id: 'rose', label: 'Rosa', bg: 'bg-rose-500' },
];

export const NewSubjectModal: React.FC<Props> = ({
  isOpen,
  onClose,
  onSaveSubject,
  editingSubject,
}) => {
  const [name, setName] = useState(editingSubject?.name || '');
  const [code, setCode] = useState(editingSubject?.code || '');
  const [instructor, setInstructor] = useState(editingSubject?.instructor || '');
  const [description, setDescription] = useState(editingSubject?.description || '');
  const [color, setColor] = useState(editingSubject?.color || 'indigo');
  const [defaultBookReferences, setDefaultBookReferences] = useState(
    editingSubject?.defaultBookReferences || ''
  );
  const [notebookLmUrl, setNotebookLmUrl] = useState(
    editingSubject?.notebookLmUrl || 'https://notebooklm.google.com/'
  );

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;

    const subject: Subject = {
      id: editingSubject?.id || `sub_${Date.now()}`,
      name: name.trim(),
      code: code.trim() || undefined,
      instructor: instructor.trim() || undefined,
      description: description.trim(),
      color,
      defaultBookReferences: defaultBookReferences.trim() || undefined,
      notebookLmUrl: notebookLmUrl.trim() || undefined,
    };

    onSaveSubject(subject);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 overflow-y-auto font-sans">
      <div className="w-full max-w-lg rounded bg-white p-6 shadow-md text-[#1d2939]">
        <div className="flex items-center justify-between pb-3">
          <div className="flex items-center gap-2">
            <FolderPlus className="w-5 h-5 text-[#4a6b94]" />
            <h3 className="font-heading text-xl font-semibold text-[#101828]">
              {editingSubject ? 'Editar Matéria' : 'Nova Matéria / Disciplina'}
            </h3>
          </div>
          <button onClick={onClose} className="p-1 text-[#98a2b3] hover:text-[#101828] transition">
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-4 space-y-4 text-xs">
          <div>
            <label className="block text-[#344054] font-medium mb-1">
              Nome da Matéria <span className="text-rose-500">*</span>
            </label>
            <input
              type="text"
              required
              placeholder="Ex: Processamento de Linguagem Natural Jurídica"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="ds-input"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-[#344054] font-medium mb-1">Código / Sigla</label>
              <input
                type="text"
                placeholder="Ex: ES-IA ou LLM-GEN"
                value={code}
                onChange={(e) => setCode(e.target.value)}
                className="ds-input"
              />
            </div>
            <div>
              <label className="block text-[#344054] font-medium mb-1">Professor(a) / Docente</label>
              <input
                type="text"
                placeholder="Ex: Prof. Fernando Maciano"
                value={instructor}
                onChange={(e) => setInstructor(e.target.value)}
                className="ds-input"
              />
            </div>
          </div>

          <div>
            <label className="block text-[#344054] font-medium mb-1">
              Descrição / Ementa Resumida
            </label>
            <textarea
              rows={2}
              placeholder="Ex: Modelos de linguagem, embeddings e extração de entidades no domínio jurídico."
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="ds-input"
            />
          </div>

          <div>
            <label className="block text-[#344054] font-medium mb-1">
              Livros de Referência da Matéria
            </label>
            <textarea
              rows={2}
              placeholder="Ex: Jurafsky & Martin (3ª ed.), Speech and Language Processing; Goodfellow et al., Deep Learning."
              value={defaultBookReferences}
              onChange={(e) => setDefaultBookReferences(e.target.value)}
              className="ds-input"
            />
          </div>

          <div>
            <label className="block text-[#344054] font-medium mb-1">
              Link do Caderno NotebookLM para esta Matéria
            </label>
            <input
              type="url"
              placeholder="https://notebooklm.google.com/notebook/..."
              value={notebookLmUrl}
              onChange={(e) => setNotebookLmUrl(e.target.value)}
              className="ds-input"
            />
          </div>

          <div className="flex items-center justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="ds-btn-secondary"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="ds-btn-primary"
            >
              Salvar Matéria
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
