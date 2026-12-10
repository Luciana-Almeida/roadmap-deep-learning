import React, { useState } from 'react';
import { X, Plus, BookOpen, Video, CheckSquare, Sparkles } from 'lucide-react';
import { Lesson, Subject } from '../../types/study';

interface Props {
  isOpen: boolean;
  onClose: () => void;
  subjects: Subject[];
  defaultSubjectId?: string;
  initialTitle?: string;
  initialTopic?: string;
  onSaveLesson: (lesson: Lesson) => void;
}

export const NewLessonModal: React.FC<Props> = ({
  isOpen,
  onClose,
  subjects,
  defaultSubjectId,
  initialTitle,
  initialTopic,
  onSaveLesson,
}) => {
  const [subjectId, setSubjectId] = useState(defaultSubjectId || subjects[0]?.id || '');
  const [title, setTitle] = useState(initialTitle || '');
  const [specificTopic, setSpecificTopic] = useState(initialTopic || '');
  const [date, setDate] = useState(new Date().toISOString().split('T')[0]);
  const [status, setStatus] = useState<Lesson['status']>('a_assistir');

  // Sync state whenever modal opens
  React.useEffect(() => {
    if (isOpen) {
      setSubjectId(defaultSubjectId || subjects[0]?.id || '');
      setTitle(initialTitle || '');
      setSpecificTopic(initialTopic || '');
      setDate(new Date().toISOString().split('T')[0]);
      setStatus('a_assistir');
    }
  }, [isOpen, defaultSubjectId, initialTitle, initialTopic, subjects]);

  // Optional initial video
  const [videoTitle, setVideoTitle] = useState('');
  const [videoUrl, setVideoUrl] = useState('');

  // Optional initial activity
  const [activityTitle, setActivityTitle] = useState('');

  // Optional initial book reference & NotebookLM notes
  const [bookReferences, setBookReferences] = useState('');
  const [notebookLmNotes, setNotebookLmNotes] = useState('');

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !subjectId) return;

    const selectedSub = subjects.find((s) => s.id === subjectId);

    const newLesson: Lesson = {
      id: `les_${Date.now()}`,
      subjectId,
      title: title.trim(),
      specificTopic: specificTopic.trim() || title.trim(),
      orderIndex: Date.now(),
      date: date || undefined,
      status,
      videos: videoUrl.trim()
        ? [
            {
              id: `v_${Date.now()}`,
              title: videoTitle.trim() || 'Vídeo da Aula',
              url: videoUrl.trim(),
              watched: false,
            },
          ]
        : [],
      activities: activityTitle.trim()
        ? [
            {
              id: `act_${Date.now()}`,
              title: activityTitle.trim(),
              completed: false,
            },
          ]
        : [],
      exercises: [],
      bookReferences: bookReferences.trim() || selectedSub?.defaultBookReferences || undefined,
      notebookLmNotes: notebookLmNotes.trim() || undefined,
    };

    onSaveLesson(newLesson);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 overflow-y-auto font-sans">
      <div className="w-full max-w-xl rounded bg-white p-6 shadow-md text-[#1d2939] max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between pb-3">
          <div className="flex items-center gap-2">
            <Plus className="w-5 h-5 text-[#4a6b94]" />
            <h3 className="font-heading text-xl font-semibold text-[#101828]">Cadastrar Nova Aula</h3>
          </div>
          <button onClick={onClose} className="p-1 text-[#98a2b3] hover:text-[#101828] transition">
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-4 space-y-4 text-xs">
          {/* Matéria de referência */}
          <div>
            <label className="block text-[#344054] font-medium mb-1">
              Matéria / Disciplina <span className="text-rose-500">*</span>
            </label>
            <select
              value={subjectId}
              onChange={(e) => {
                setSubjectId(e.target.value);
                const sub = subjects.find((s) => s.id === e.target.value);
                if (sub?.defaultBookReferences && !bookReferences) {
                  setBookReferences(sub.defaultBookReferences);
                }
              }}
              className="ds-input"
            >
              {subjects.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name} {s.code ? `(${s.code})` : ''}
                </option>
              ))}
            </select>
          </div>

          {/* Título da aula e tema específico */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-[#344054] font-medium mb-1">
                Título / Identificação da Aula <span className="text-rose-500">*</span>
              </label>
              <input
                type="text"
                required
                placeholder="Ex: Aula 3: Embeddings de Texto"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="ds-input"
              />
            </div>
            <div>
              <label className="block text-[#344054] font-medium mb-1">
                Data Prevista / Realizada
              </label>
              <input
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="ds-input"
              />
            </div>
          </div>

          <div>
            <label className="block text-[#344054] font-medium mb-1">
              Tema Específico da Aula <span className="text-rose-500">*</span>
            </label>
            <input
              type="text"
              required
              placeholder="Ex: Busca semântica de jurisprudência e similaridade cosseno no DataJud"
              value={specificTopic}
              onChange={(e) => setSpecificTopic(e.target.value)}
              className="ds-input"
            />
          </div>

          <div>
            <label className="block text-[#344054] font-medium mb-1">Status Inicial</label>
            <div className="flex items-center bg-[#e4e7ec] rounded p-0.5">
              <button
                type="button"
                onClick={() => setStatus('a_assistir')}
                className={`flex-1 py-1 px-3 rounded text-xs font-heading font-semibold transition ${
                  status === 'a_assistir'
                    ? 'bg-white text-[#101828] shadow-xs'
                    : 'text-[#475467] hover:text-[#101828]'
                }`}
              >
                A Assistir
              </button>
              <button
                type="button"
                onClick={() => setStatus('em_andamento')}
                className={`flex-1 py-1 px-3 rounded text-xs font-heading font-semibold transition ${
                  status === 'em_andamento'
                    ? 'bg-white text-[#101828] shadow-xs'
                    : 'text-[#475467] hover:text-[#101828]'
                }`}
              >
                Em Andamento
              </button>
              <button
                type="button"
                onClick={() => setStatus('concluida')}
                className={`flex-1 py-1 px-3 rounded text-xs font-heading font-semibold transition ${
                  status === 'concluida'
                    ? 'bg-white text-[#101828] shadow-xs'
                    : 'text-[#475467] hover:text-[#101828]'
                }`}
              >
                Concluída
              </button>
            </div>
          </div>

          {/* Vídeo / Aula para assistir (opcional) */}
          <div className="p-3 rounded bg-[#f8f9fa] space-y-2">
            <div className="flex items-center gap-1.5 text-[#101828] font-heading font-semibold text-sm">
              <Video className="w-3.5 h-3.5 text-[#4a6b94]" />
              <span>Vídeo ou Link da Aula que Quero Assistir (Opcional)</span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <input
                type="text"
                placeholder="Título do vídeo (ex: StatQuest Embeddings)"
                value={videoTitle}
                onChange={(e) => setVideoTitle(e.target.value)}
                className="ds-input"
              />
              <input
                type="url"
                placeholder="Link do YouTube ou da aula online"
                value={videoUrl}
                onChange={(e) => setVideoUrl(e.target.value)}
                className="ds-input"
              />
            </div>
          </div>

          {/* Atividade inicial (opcional) */}
          <div className="p-3 rounded bg-[#f8f9fa] space-y-2">
            <div className="flex items-center gap-1.5 text-[#101828] font-heading font-semibold text-sm">
              <CheckSquare className="w-3.5 h-3.5 text-[#4a6b94]" />
              <span>Atividade que Quero Fazer nesta Aula (Opcional)</span>
            </div>
            <input
              type="text"
              placeholder="Ex: Fazer anotação no caderno sobre a fórmula do cosseno"
              value={activityTitle}
              onChange={(e) => setActivityTitle(e.target.value)}
              className="ds-input"
            />
          </div>

          {/* Livros & NotebookLM */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-[#344054] font-medium mb-1">
                Livros de Referência (Capítulo / Páginas)
              </label>
              <textarea
                rows={2}
                placeholder="Ex: Jurafsky & Martin, Cap. 6, seções 6.1 a 6.4."
                value={bookReferences}
                onChange={(e) => setBookReferences(e.target.value)}
                className="ds-input"
              />
            </div>
            <div>
              <label className="block text-[#344054] font-medium mb-1">
                Notas do NotebookLM para esta Aula
              </label>
              <textarea
                rows={2}
                placeholder="Ex: Cole citações ou resumos gerados pelo NotebookLM..."
                value={notebookLmNotes}
                onChange={(e) => setNotebookLmNotes(e.target.value)}
                className="ds-input"
              />
            </div>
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
              Criar Aula
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
