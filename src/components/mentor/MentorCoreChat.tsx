import React, { useState, useRef, useEffect } from 'react';
import { Bot, Send, Sparkles, User, Copy, Check, RotateCcw, AlertTriangle, Zap, Globe, ExternalLink } from 'lucide-react';
import ReactMarkdown from 'react-markdown';
import { AppStudyState } from '../../types/study';

interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: string;
  fallbackUsed?: boolean;
  fallbackReason?: string;
  keyUsed?: 'primary' | 'fallback';
  sources?: { title: string; url: string }[];
  searchNotice?: string;
}

interface MentorCoreChatProps {
  state: AppStudyState;
}

const WELCOME_MESSAGE: ChatMessage = {
  id: 'msg_welcome',
  role: 'assistant',
  content:
    'Mentor-Core inicializado. Pronto para pilotar o plano de IA aplicada ao Direito. Qual é o foco de hoje?',
  timestamp: new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }),
};

const QUICK_PROMPTS = [
  'Qual deveria ser meu próximo passo de estudo agora?',
  'Como estruturar o baseline ingênuo antes de usar uma biblioteca pronta?',
  'Como evitar vazamento de dados (data leakage) num projeto jurídico?',
  'Passo 4 do Ciclo: como explicar este conceito para um colega advogado?',
];

const FallbackQuotaNotice: React.FC<{ time?: string }> = ({ time }) => (
  <>
    <span className="font-bold text-amber-300">Aviso de Cota: </span>
    <span>
      Chave primária esgotada. Consumindo créditos da <strong>chave reserva (fallback)</strong>.
    </span>
    {time && <span className="text-[10px] text-amber-400/80 ml-1.5">({time})</span>}
  </>
);

function buildContextInfo(state: AppStudyState) {
  const activeSubject = state.subjects.find((s) => s.id === state.activeSubjectId);
  const nextLesson =
    state.lessons.find((l) => l.status === 'em_andamento') ||
    state.lessons.find((l) => l.status === 'a_assistir');
  const pendingSessions = (state.schedule || []).filter((s) => !s.completed).length;

  return {
    currentSubject: activeSubject?.name,
    currentLesson: nextLesson?.title,
    pendingSessions,
    knowledgeLevel: state.userKnowledgeLevel,
  };
}

export const MentorCoreChat: React.FC<MentorCoreChatProps> = ({ state }) => {
  const [messages, setMessages] = useState<ChatMessage[]>([WELCOME_MESSAGE]);
  const [inputMessage, setInputMessage] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [enableWebSearch, setEnableWebSearch] = useState(false);
  const [fallbackAlert, setFallbackAlert] = useState<{
    message: string;
    time: string;
  } | null>(null);

  const messagesContainerRef = useRef<HTMLDivElement | null>(null);

  // Check initial fallback status from server
  useEffect(() => {
    fetch('/api/gemini/status')
      .then((res) => res.json())
      .then((data) => {
        if (data.lastFallbackNotification) {
          const time = new Date(data.lastFallbackNotification.timestamp).toLocaleTimeString('pt-BR', {
            hour: '2-digit',
            minute: '2-digit',
          });
          setFallbackAlert({
            message: data.lastFallbackNotification.message,
            time,
          });
        }
      })
      .catch(() => {});
  }, []);

  // Scroll only the messages box itself
  useEffect(() => {
    const el = messagesContainerRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [messages, isLoading]);

  const handleSendMessage = async (textToSend?: string) => {
    const text = textToSend || inputMessage;
    if (!text.trim() || isLoading) return;

    const userMsg: ChatMessage = {
      id: `msg_user_${Date.now()}`,
      role: 'user',
      content: text.trim(),
      timestamp: new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }),
    };

    const newMessages = [...messages, userMsg];
    setMessages(newMessages);
    setInputMessage('');
    setIsLoading(true);

    try {
      // Gemini requires the conversation to start with a 'user' turn
      const conversationForApi = newMessages.filter((m) => m.id !== WELCOME_MESSAGE.id);

      const response = await fetch('/api/mentor/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          messages: conversationForApi.map((m) => ({ role: m.role, content: m.content })),
          contextInfo: buildContextInfo(state),
          enableWebSearch,
        }),
      });

      if (!response.ok) {
        const errBody = await response.json().catch(() => null);
        throw new Error(errBody?.details || errBody?.error || `Falha ao comunicar com o servidor do Mentor-Core (status ${response.status})`);
      }

      const data = await response.json();

      if (data.fallbackUsed) {
        setFallbackAlert({
          message: data.notification?.message || 'Cota gratuita da chave primária esgotada. Chave reserva ativada com sucesso.',
          time: new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }),
        });
      }

      setMessages([
        ...newMessages,
        {
          id: `msg_asst_${Date.now()}`,
          role: 'assistant',
          content: data.reply || 'Sem resposta do Mentor-Core.',
          timestamp: new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }),
          fallbackUsed: data.fallbackUsed,
          fallbackReason: data.fallbackReason,
          keyUsed: data.keyUsed,
          sources: data.sources,
          searchNotice: data.searchNotice,
        },
      ]);
    } catch (err: any) {
      setMessages([
        ...newMessages,
        {
          id: `msg_err_${Date.now()}`,
          role: 'assistant',
          content: `Aviso do Mentor-Core: não foi possível obter resposta agora (${err.message}).`,
          timestamp: new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }),
        },
      ]);
    } finally {
      setIsLoading(false);
    }
  };

  const handleCopy = (content: string, id: string) => {
    navigator.clipboard.writeText(content);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  const handleResetChat = () => setMessages([WELCOME_MESSAGE]);

  return (
    <div className="max-w-4xl mx-auto w-full px-3 sm:px-6 py-3 sm:py-6 flex-1 flex flex-col">
      <div className="flex flex-col h-[calc(100dvh-14rem)] min-h-[500px] rounded-2xl bg-slate-900 border border-slate-800 shadow-xl overflow-hidden">
        {/* Header */}
        <div className="px-5 py-3 border-b border-slate-800 bg-slate-950/70 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-7 h-7 rounded-lg bg-indigo-600 flex items-center justify-center text-white shadow-xs">
              <Bot className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-bold !text-white">Mentor-Core AI</h3>
              <p className="text-[11px] text-slate-400">Tutor Ativo · Ciclo de 4 Passos</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setEnableWebSearch(!enableWebSearch)}
              className={`px-2.5 py-1 rounded-lg text-xs flex items-center gap-1.5 transition border ${
                enableWebSearch
                  ? 'bg-blue-600/30 border-blue-500/60 text-blue-300 font-medium'
                  : 'bg-slate-800 border-slate-700 text-slate-400 hover:text-slate-300'
              }`}
              title={enableWebSearch ? 'Pesquisa no Google ativa (Grounding)' : 'Ativar busca no Google (Grounding)'}
            >
              <Globe className={`w-3.5 h-3.5 ${enableWebSearch ? 'text-blue-400 animate-pulse' : 'text-slate-400'}`} />
              <span className="hidden sm:inline">Busca no Google</span>
              <span className={`w-1.5 h-1.5 rounded-full ${enableWebSearch ? 'bg-blue-400 shadow-[0_0_6px_rgba(96,165,250,0.8)]' : 'bg-slate-500'}`} />
            </button>
            <button
              onClick={handleResetChat}
              className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition"
              title="Reiniciar conversa"
            >
              <RotateCcw className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Fallback Warning Banner */}
        {fallbackAlert && (
          <div className="px-4 py-2.5 bg-amber-500/15 border-b border-amber-500/30 text-amber-200 text-xs flex items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0" />
              <div>
                <FallbackQuotaNotice time={fallbackAlert.time} />
              </div>
            </div>
            <button
              onClick={() => setFallbackAlert(null)}
              className="text-amber-400 hover:text-white px-1.5 py-0.5 rounded text-xs hover:bg-amber-500/20 transition shrink-0"
              title="Dispensar aviso"
            >
              ✕
            </button>
          </div>
        )}

        {/* Messages */}
        <div ref={messagesContainerRef} className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4">
          {messages.map((msg) => {
            const isUser = msg.role === 'user';
            return (
              <div key={msg.id} className={`flex items-start gap-3 ${isUser ? 'flex-row-reverse' : 'flex-row'}`}>
                <div
                  className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 text-white shadow-xs ${
                    isUser ? 'bg-purple-600' : 'bg-indigo-600'
                  }`}
                >
                  {isUser ? <User className="w-4 h-4" /> : <Bot className="w-4 h-4" />}
                </div>
                <div
                  className={`relative max-w-[85%] sm:max-w-[75%] rounded-2xl p-3.5 sm:p-4 text-xs sm:text-sm leading-relaxed ${
                    isUser
                      ? 'bg-purple-600 text-white rounded-tr-none'
                      : 'bg-slate-950/80 border border-slate-800 text-slate-200 rounded-tl-none'
                  }`}
                >
                  {msg.fallbackUsed && (
                    <div className="mb-2.5 px-2.5 py-1.5 rounded-lg bg-amber-500/15 border border-amber-500/30 text-amber-300 text-[11px] sm:text-xs flex items-center gap-1.5">
                      <Zap className="w-3.5 h-3.5 text-amber-400 shrink-0 fill-amber-400" />
                      <span>
                        <FallbackQuotaNotice />
                      </span>
                    </div>
                  )}

                  <div className="font-sans leading-relaxed">
                    {isUser ? (
                      <div className="whitespace-pre-wrap">{msg.content}</div>
                    ) : (
                      <div className="space-y-2">
                        <ReactMarkdown
                          components={{
                            p: ({ children }) => <p className="mb-2 last:mb-0 leading-relaxed">{children}</p>,
                            strong: ({ children }) => <strong className="font-bold text-white tracking-wide">{children}</strong>,
                            em: ({ children }) => <em className="italic text-slate-100">{children}</em>,
                            ol: ({ children }) => <ol className="list-decimal list-outside ml-4 space-y-1.5 my-2.5">{children}</ol>,
                            ul: ({ children }) => <ul className="list-disc list-outside ml-4 space-y-1.5 my-2.5">{children}</ul>,
                            li: ({ children }) => <li className="leading-relaxed pl-0.5">{children}</li>,
                            blockquote: ({ children }) => (
                              <blockquote className="border-l-3 border-indigo-400 pl-3 py-1 my-2.5 bg-indigo-950/50 rounded-r text-indigo-100 italic">
                                {children}
                              </blockquote>
                            ),
                            code: ({ children }: any) => (
                              <code className="px-1.5 py-0.5 rounded bg-slate-800 text-indigo-200 font-mono text-[11px] sm:text-xs border border-slate-700 font-medium">
                                {children}
                              </code>
                            ),
                            pre: ({ children }: any) => (
                              <pre className="p-3 my-2.5 rounded-lg bg-slate-950 border border-slate-800 font-mono text-xs overflow-x-auto text-indigo-200">
                                {children}
                              </pre>
                            ),
                            h1: ({ children }) => <h1 className="text-base sm:text-lg font-bold !text-white mt-3 mb-2">{children}</h1>,
                            h2: ({ children }) => <h2 className="text-sm sm:text-base font-bold !text-white mt-3 mb-1.5">{children}</h2>,
                            h3: ({ children }) => <h3 className="text-xs sm:text-sm font-bold !text-white mt-2 mb-1">{children}</h3>,
                          }}
                        >
                          {msg.content}
                        </ReactMarkdown>

                        {/* Search Grounding Sources */}
                        {msg.sources && msg.sources.length > 0 && (
                          <div className="mt-3 pt-2.5 border-t border-slate-800 space-y-1.5">
                            <div className="flex items-center gap-1.5 text-[11px] font-semibold text-blue-300">
                              <Globe className="w-3.5 h-3.5 text-blue-400" />
                              <span>Fontes consultadas na Web:</span>
                            </div>
                            <div className="flex flex-wrap gap-1.5">
                              {msg.sources.map((src, i) => (
                                <a
                                  key={i}
                                  href={src.url}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="inline-flex items-center gap-1 px-2 py-1 rounded bg-slate-800/80 hover:bg-slate-800 border border-slate-700/80 text-[11px] text-blue-200 hover:text-white transition truncate max-w-xs"
                                  title={src.title}
                                >
                                  <ExternalLink className="w-3 h-3 shrink-0 text-blue-400" />
                                  <span className="truncate">{src.title}</span>
                                </a>
                              ))}
                            </div>
                          </div>
                        )}

                        {/* Search Grounding Notice if Billing/Quota unavailable */}
                        {msg.searchNotice && (
                          <div className="mt-2.5 p-2 rounded bg-amber-500/10 border border-amber-500/20 text-amber-200 text-[11px] flex items-center gap-2">
                            <AlertTriangle className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                            <span>{msg.searchNotice}</span>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                  <div
                    className={`mt-2 flex items-center justify-between gap-2 text-[10px] ${
                      isUser ? 'text-purple-200' : 'text-slate-400'
                    }`}
                  >
                    <span>{msg.timestamp}</span>
                    {!isUser && (
                      <button
                        onClick={() => handleCopy(msg.content, msg.id)}
                        className="hover:text-white transition flex items-center gap-1"
                        title="Copiar texto"
                      >
                        {copiedId === msg.id ? (
                          <>
                            <Check className="w-3 h-3 text-emerald-400" />
                            <span>Copiado</span>
                          </>
                        ) : (
                          <>
                            <Copy className="w-3 h-3" />
                            <span>Copiar</span>
                          </>
                        )}
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}

          {isLoading && (
            <div className="flex items-center gap-3">
              <div className="w-7 h-7 rounded-lg bg-indigo-600 flex items-center justify-center shrink-0 text-white shadow-xs animate-pulse">
                <Bot className="w-4 h-4" />
              </div>
              <div className="rounded-2xl rounded-tl-none bg-slate-950/80 border border-slate-800 p-3.5 text-xs text-slate-400 flex items-center gap-2">
                <Sparkles className="w-3.5 h-3.5 text-indigo-400 animate-spin" />
                <span>Mentor-Core formulando resposta...</span>
              </div>
            </div>
          )}
        </div>

        {/* Quick Prompts */}
        <div className="px-4 py-2 border-t border-slate-800/80 bg-slate-950/40 overflow-x-auto no-scrollbar flex items-center gap-2">
          <span className="text-[10px] font-semibold text-slate-500 uppercase shrink-0">Sugestões:</span>
          {QUICK_PROMPTS.map((prompt) => (
            <button
              key={prompt}
              onClick={() => handleSendMessage(prompt)}
              disabled={isLoading}
              className="px-2.5 py-1 rounded-full text-[11px] whitespace-nowrap bg-slate-800 hover:bg-slate-700 text-slate-300 transition border border-slate-700/60 disabled:opacity-50"
            >
              {prompt}
            </button>
          ))}
        </div>

        {/* Input */}
        <div className="p-3 sm:p-4 border-t border-slate-800 bg-slate-950/90">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleSendMessage();
            }}
            className="flex items-center gap-2"
          >
            <input
              type="text"
              placeholder="Pergunte ao Mentor-Core ou cole um erro..."
              value={inputMessage}
              onChange={(e) => setInputMessage(e.target.value)}
              disabled={isLoading}
              className="flex-1 rounded-xl bg-slate-800 border border-slate-700 px-4 py-2.5 text-xs sm:text-sm text-white placeholder-slate-400 focus:outline-none focus:border-indigo-500 transition"
            />
            <button
              type="submit"
              disabled={isLoading || !inputMessage.trim()}
              className="p-2.5 sm:px-4 sm:py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-semibold transition active:scale-95 disabled:opacity-50 flex items-center gap-1.5 shadow-md"
            >
              <Send className="w-4 h-4" />
              <span className="hidden sm:inline text-xs">Enviar</span>
            </button>
          </form>
          <p className="mt-1.5 text-[10px] text-center text-slate-400">
            Regra Física: digite o código linha por linha. Código quebrado é onde se aprende.
          </p>
        </div>
      </div>
    </div>
  );
};
