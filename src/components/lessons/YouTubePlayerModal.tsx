import React from 'react';
import { X, Youtube, ExternalLink, Clock } from 'lucide-react';
import { LessonVideo } from '../../types/study';

interface Props {
  video: LessonVideo | null;
  onClose: () => void;
}

export const YouTubePlayerModal: React.FC<Props> = ({ video, onClose }) => {
  if (!video) return null;

  const getYouTubeEmbedUrl = (url: string) => {
    try {
      const regExp = /^.*(youtu.be\/|v\/|u\/\w\/|embed\/|watch\?v=|&v=)([^#&?]*).*/;
      const match = url.match(regExp);
      const videoId = match && match[2].length === 11 ? match[2] : null;
      if (videoId) {
        return `https://www.youtube-nocookie.com/embed/${videoId}?rel=0&modestbranding=1`;
      }
    } catch {
      // fallback
    }
    return url;
  };

  const isYouTube = video.url.includes('youtube.com') || video.url.includes('youtu.be');
  const embedUrl = getYouTubeEmbedUrl(video.url);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-xs p-3 sm:p-6 overflow-y-auto">
      <div className="relative w-full max-w-4xl rounded bg-white border border-[#eaecf0] shadow-xl overflow-hidden flex flex-col max-h-[90vh]">
        {/* Modal Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-[#eaecf0] bg-white">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="p-1.5 rounded bg-[#fef3f2] text-[#d92d20]">
              <Youtube className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h3 className="font-heading text-sm sm:text-base font-semibold text-[#101828] truncate">
                {video.title}
              </h3>
              {video.channel && (
                <p className="text-xs text-[#667085] truncate">{video.channel}</p>
              )}
            </div>
          </div>
          <div className="flex items-center gap-2">
            <a
              href={video.url}
              target="_blank"
              rel="noopener noreferrer"
              className="ds-btn-secondary py-1.5 px-2.5 text-xs flex items-center gap-1.5"
              title="Abrir em nova aba"
            >
              <ExternalLink className="w-4 h-4" />
              <span className="hidden sm:inline">Abrir Link Externo</span>
            </a>
            <button
              onClick={onClose}
              className="p-1.5 rounded text-[#98a2b3] hover:text-[#344054] hover:bg-[#f2f4f7] transition"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Video Player Frame or Link Banner */}
        {isYouTube ? (
          <div className="relative w-full bg-black aspect-video flex-shrink-0">
            <iframe
              src={embedUrl}
              title={video.title}
              className="w-full h-full border-0"
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
              allowFullScreen
            />
          </div>
        ) : (
          <div className="p-8 text-center space-y-3 bg-[#f8f9fa]">
            <p className="text-[#475467] text-sm">
              Este link é de uma plataforma externa ou aula gravada.
            </p>
            <a
              href={video.url}
              target="_blank"
              rel="noopener noreferrer"
              className="ds-btn-primary inline-flex items-center gap-2 py-2 px-4 text-xs font-semibold"
            >
              <ExternalLink className="w-4 h-4" />
              <span>Acessar Aula no Link Externo</span>
            </a>
          </div>
        )}

        {/* Notes and Duration */}
        {(video.notes || video.duration) && (
          <div className="p-4 bg-white border-t border-[#eaecf0] flex items-center justify-between text-xs text-[#667085]">
            {video.notes && <p className="italic text-[#475467]">{video.notes}</p>}
            {video.duration && (
              <span className="flex items-center gap-1 bg-[#f2f4f7] px-2.5 py-1 rounded text-[#344054] shrink-0 ml-auto font-medium">
                <Clock className="w-3.5 h-3.5" />
                {video.duration}
              </span>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
