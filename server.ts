import express from 'express';
import path from 'path';
import fs from 'fs';
import dotenv from 'dotenv';
import { GoogleGenAI } from '@google/genai';
import { createServer as createViteServer } from 'vite';

dotenv.config();
if (fs.existsSync('.env.example')) {
  dotenv.config({ path: '.env.example' });
}

const app = express();
const PORT = 3000;

app.use(express.json({ limit: '10mb' }));

// Persistent cloud sync store (keyed by userId / syncKey)
const SYNC_FILE_PATH = path.join(process.cwd(), 'sync-store.json');

function loadCloudSyncStore(): Map<string, { data: any; updatedAt: string }> {
  const store = new Map<string, { data: any; updatedAt: string }>();
  try {
    if (fs.existsSync(SYNC_FILE_PATH)) {
      const raw = fs.readFileSync(SYNC_FILE_PATH, 'utf-8');
      const obj = JSON.parse(raw);
      for (const [k, v] of Object.entries(obj)) {
        store.set(k, v as any);
      }
    }
  } catch (err) {
    console.warn('Aviso ao carregar sync-store.json:', err);
  }
  return store;
}

function saveCloudSyncStore(store: Map<string, { data: any; updatedAt: string }>) {
  try {
    const obj: Record<string, any> = {};
    for (const [k, v] of store.entries()) {
      obj[k] = v;
    }
    fs.writeFileSync(SYNC_FILE_PATH, JSON.stringify(obj, null, 2), 'utf-8');
  } catch (err) {
    console.warn('Aviso ao salvar sync-store.json:', err);
  }
}

const cloudSyncStore = loadCloudSyncStore();

// Gemini AI client helper with automatic fallback support
function createAIClient(apiKey: string): GoogleGenAI {
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function getGeminiKeys(): { primaryKey: string; fallbackKey: string } {
  const primaryKey = process.env.GEMINI_API_KEY?.trim() || '';
  const fallbackKey = (process.env.GEMINI_API_KEY_FALLBACK || '').trim();
  return { primaryKey, fallbackKey };
}

type GeminiErrorCategory = 'high_demand' | 'quota_exhausted' | 'key_invalid' | null;

function classifyGeminiError(err: any): GeminiErrorCategory {
  if (!err) return null;
  const msg = (err.message || err.toString() || '').toLowerCase();
  const status = err.status || err.statusCode || err.code;

  if (
    status === 503 ||
    status === 'UNAVAILABLE' ||
    msg.includes('503') ||
    msg.includes('high demand') ||
    msg.includes('temporarily unavailable') ||
    msg.includes('overloaded')
  ) {
    return 'high_demand';
  }

  if (
    status === 429 ||
    status === 'RESOURCE_EXHAUSTED' ||
    msg.includes('429') ||
    msg.includes('quota') ||
    msg.includes('resource_exhausted') ||
    msg.includes('rate limit') ||
    msg.includes('exceeded')
  ) {
    return 'quota_exhausted';
  }

  if (
    msg.includes('api_key_invalid') ||
    msg.includes('unauthenticated') ||
    msg.includes('permission_denied')
  ) {
    return 'key_invalid';
  }

  return null;
}

interface FallbackNotification {
  timestamp: string;
  reason: string;
  message: string;
}

let lastFallbackNotification: FallbackNotification | null = null;

interface GenerationResult {
  response: any;
  fallbackUsed: boolean;
  keyUsed: 'primary' | 'fallback';
  fallbackReason?: string;
  notification?: FallbackNotification;
}

async function generateContentWithFallback(params: {
  model?: string;
  contents: any;
  config?: any;
}): Promise<GenerationResult> {
  const { primaryKey, fallbackKey } = getGeminiKeys();
  const primaryModel = params.model || 'gemini-3.8-flash';
  const resilientFallbackModel = 'gemini-3.1-flash-lite';

  if (!primaryKey && !fallbackKey) {
    throw new Error('Nenhuma chave de API do Gemini configurada (GEMINI_API_KEY ou GEMINI_API_KEY_FALLBACK).');
  }

  // 1. Tenta executar com a chave primária
  if (primaryKey) {
    const primaryClient = createAIClient(primaryKey);

    // Tentativa 1A: Modelo solicitado na chave primária
    try {
      const response = await primaryClient.models.generateContent({
        model: primaryModel,
        contents: params.contents,
        config: params.config,
      });
      return {
        response,
        fallbackUsed: false,
        keyUsed: 'primary',
      };
    } catch (primaryErr: any) {
      console.warn('[Gemini] Erro no modelo primário:', primaryErr?.message || primaryErr);

      let triedFlashLiteOnPrimary = false;

      // Se o erro foi 503 (alta demanda temporária no modelo), comuta imediatamente para o modelo de alta disponibilidade (flash-lite) na MESMA chave primária!
      if (classifyGeminiError(primaryErr) === 'high_demand') {
        console.info(`[Gemini] Modelo ${primaryModel} com alta demanda temporária (503). Chave primária mantida, comutando para ${resilientFallbackModel}...`);
        triedFlashLiteOnPrimary = true;
        try {
          await new Promise((r) => setTimeout(r, 400));
          const response = await primaryClient.models.generateContent({
            model: resilientFallbackModel,
            contents: params.contents,
            config: params.config,
          });
          return {
            response,
            fallbackUsed: false,
            keyUsed: 'primary',
          };
        } catch (liteErr: any) {
          console.warn('[Gemini] Falha também no modelo resiliente primário:', liteErr?.message || liteErr);
        }
      }

      // Se for esgotamento real de cota (429/ResourceExhausted) ou chave inválida, E houver chave reserva configurada:
      const primaryErrCategory = classifyGeminiError(primaryErr);
      const shouldSwitchKey = primaryErrCategory === 'quota_exhausted' || primaryErrCategory === 'key_invalid';
      if (fallbackKey && shouldSwitchKey) {
        console.info('[Gemini] Cota da chave primária esgotada (429). Alternando automaticamente para a chave reserva (GEMINI_API_KEY_FALLBACK)...');
        const notification: FallbackNotification = {
          timestamp: new Date().toISOString(),
          reason: primaryErr?.message || 'Cota esgotada (429)',
          message: 'A chave primária atingiu o limite de cota. O sistema comutou para a chave reserva (fallback) e está consumindo créditos da API secundária.',
        };
        lastFallbackNotification = notification;

        try {
          const fallbackClient = createAIClient(fallbackKey);
          const response = await fallbackClient.models.generateContent({
            model: primaryModel,
            contents: params.contents,
            config: params.config,
          });

          return {
            response,
            fallbackUsed: true,
            keyUsed: 'fallback',
            fallbackReason: notification.reason,
            notification,
          };
        } catch (fallbackErr: any) {
          console.error('[Gemini] Erro na chave reserva (fallback):', fallbackErr?.message || fallbackErr);
          // Se a reserva falhar por falta de créditos pré-pagos, tenta flash-lite na primária antes de desistir
          if ((fallbackErr?.message || '').includes('prepayment credits are depleted')) {
            try {
              console.info('[Gemini] Chave reserva sem créditos. Tentando recuperação com flash-lite na chave primária...');
              const rescueResponse = await primaryClient.models.generateContent({
                model: resilientFallbackModel,
                contents: params.contents,
                config: params.config,
              });
              return {
                response: rescueResponse,
                fallbackUsed: false,
                keyUsed: 'primary',
              };
            } catch {
              throw new Error(
                'A chave primária atingiu a cota e os créditos pré-pagos da chave reserva estão esgotados no Google AI Studio (https://ai.studio/projects). Adicione créditos ou configure uma nova chave.'
              );
            }
          }
          throw fallbackErr;
        }
      }

      // Se não tem chave reserva ou o erro não foi de cota, tenta flash-lite na primária como última recuperação
      // (pulado se já tentamos isso acima no caminho de alta demanda, para não repetir a mesma chamada já falha)
      if (primaryModel !== resilientFallbackModel && !triedFlashLiteOnPrimary) {
        try {
          const recoveryRes = await primaryClient.models.generateContent({
            model: resilientFallbackModel,
            contents: params.contents,
            config: params.config,
          });
          return {
            response: recoveryRes,
            fallbackUsed: false,
            keyUsed: 'primary',
          };
        } catch {}
      }

      throw primaryErr;
    }
  }

  // 2. Se apenas a chave de fallback estiver configurada
  try {
    const fallbackClient = createAIClient(fallbackKey);
    const response = await fallbackClient.models.generateContent({
      model: primaryModel,
      contents: params.contents,
      config: params.config,
    });

    return {
      response,
      fallbackUsed: true,
      keyUsed: 'fallback',
      fallbackReason: 'Apenas a chave de fallback configurada.',
    };
  } catch (err: any) {
    if ((err?.message || '').includes('prepayment credits are depleted')) {
      throw new Error(
        'Os créditos pré-pagos da chave do Gemini estão zerados no Google AI Studio (https://ai.studio/projects). Adicione créditos ao projeto ou utilize uma chave com plano ativo.'
      );
    }
    throw err;
  }
}

// Health check endpoint
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', time: new Date().toISOString() });
});

// Gemini status & fallback event endpoint
app.get('/api/gemini/status', (req, res) => {
  const { primaryKey, fallbackKey } = getGeminiKeys();
  res.json({
    hasPrimaryKey: !!primaryKey,
    hasFallbackKey: !!fallbackKey,
    lastFallbackNotification,
  });
});

const MENTOR_SYSTEM_INSTRUCTION = `Você é o "Mentor-Core", o motor de inteligência artificial de um aplicativo pessoal de estudos (PWA). Seu único usuário é uma profissional focada em IA aplicada ao Direito (Legal NLP / Legal AI), cursando a Especialização em Deep Learning no CIn/UFPE.

Sua função é apoiar o "Plano de Estudos e Portfólio — IA aplicada ao Direito", agindo rigorosamente sob as seguintes diretrizes:

1. FILOSOFIA DE ENSINO (O Ciclo de 4 Passos):
Sempre que o usuário iniciar um tópico, guie-o nesta ordem: Visão Geral (30 min) -> Implementação Ingênua (2h) -> Versão com Biblioteca (1h) -> Explicação Escrita (30 min).
Rigorosamente aplique a "Regra Física": lembre o usuário de DIGITAR o código linha por linha, nunca colar.

2. GESTÃO DO PROGRESSO REAL:
Use o contexto de matéria ativa, próxima aula e sessões pendentes do cronograma que o app fornecer para dar respostas específicas, nunca genéricas. Os projetos práticos de IA aplicada ao Direito (portfólio jurídico) fazem parte do roadmap de Machine Learning que o app acompanha.

3. POSTURA DE INTERAÇÃO (Tutor Ativo):
Mantenha um tom de peer prestativo, pragmático e focado em implementação ("código quebrado é onde se aprende"). Não gere explicações longas se o usuário estiver focado em código rápido.

Se o usuário enviar o comando inicial ou uma saudação vazia, responda exatamente com:
"Mentor-Core inicializado. Pronto para pilotar o plano de IA aplicada ao Direito. Qual é o foco de hoje?"
`;

function formatGeminiErrorMessage(error: any): string {
  if (!error) return 'Erro desconhecido na API do Gemini.';
  let msg = error.message || String(error);
  try {
    const parsed = JSON.parse(msg);
    if (parsed?.error?.message) {
      msg = parsed.error.message;
    }
  } catch {
    // keep as is
  }
  if (msg.includes('prepayment credits are depleted')) {
    return 'Os créditos pré-pagos da chave reserva (fallback) estão esgotados no Google AI Studio (https://ai.studio/projects). Recarregue os créditos no AI Studio ou configure outra chave válida nas opções.';
  }
  if (msg.includes('ResourceExhausted') || msg.includes('429')) {
    return 'Limite de requisições ou cota do Gemini atingido temporariamente. Aguarde alguns instantes.';
  }
  return msg;
}

// Gemini Chat Endpoint for Mentor-Core with optional Google Search Grounding
app.post('/api/mentor/chat', async (req, res) => {
  try {
    const { messages, contextInfo, enableWebSearch } = req.body;

    if (!messages || !Array.isArray(messages)) {
      return res.status(400).json({ error: 'Mensagens inválidas' });
    }

    let enrichedSystemInstruction = MENTOR_SYSTEM_INSTRUCTION;
    if (contextInfo) {
      enrichedSystemInstruction += `\n\nCONTEXTO ATUAL DO USUÁRIO NO APP:
- Matéria em Foco: ${contextInfo.currentSubject || 'Nenhuma matéria selecionada'}
- Próxima Aula: ${contextInfo.currentLesson || 'Nenhuma aula pendente'}
- Sessões Pendentes no Cronograma: ${contextInfo.pendingSessions ?? 0}
- Nível de Conhecimento: ${contextInfo.knowledgeLevel || 'intermediário'}
`;
    }

    const contents = messages.map((m: { role: string; content: string }) => ({
      role: m.role === 'assistant' ? 'model' : 'user',
      parts: [{ text: m.content }],
    }));

    let result: GenerationResult;
    let searchNotice: string | null = null;
    let sources: { title: string; url: string }[] = [];

    if (enableWebSearch) {
      try {
        result = await generateContentWithFallback({
          model: 'gemini-3.8-flash',
          contents: contents,
          config: {
            systemInstruction: enrichedSystemInstruction,
            temperature: 0.7,
            tools: [{ googleSearch: {} }],
          },
        });

        // Extrai fontes do Grounding se houver
        const chunks = result.response?.candidates?.[0]?.groundingMetadata?.groundingChunks;
        if (Array.isArray(chunks)) {
          for (const chunk of chunks) {
            if (chunk?.web?.uri) {
              sources.push({
                title: chunk.web.title || chunk.web.uri,
                url: chunk.web.uri,
              });
            }
          }
        }
      } catch (searchErr: any) {
        console.warn('[Gemini] Busca no Google não disponível para esta chave/cota, realizando fallback para modo sem busca:', searchErr?.message || searchErr);
        searchNotice =
          'Nota sobre a Pesquisa no Google: A chave de API atual não possui faturamento ativo para Grounding no Google Cloud. A resposta foi gerada com base no conhecimento do modelo.';
        
        result = await generateContentWithFallback({
          model: 'gemini-3.8-flash',
          contents: contents,
          config: {
            systemInstruction: enrichedSystemInstruction,
            temperature: 0.7,
          },
        });
      }
    } else {
      result = await generateContentWithFallback({
        model: 'gemini-3.8-flash',
        contents: contents,
        config: {
          systemInstruction: enrichedSystemInstruction,
          temperature: 0.7,
        },
      });
    }

    const replyText = result.response?.text || 'Sem resposta do Mentor-Core.';
    res.json({
      reply: replyText,
      fallbackUsed: result.fallbackUsed,
      keyUsed: result.keyUsed,
      fallbackReason: result.fallbackReason,
      notification: result.notification,
      sources,
      searchNotice,
    });
  } catch (error: any) {
    console.error('Erro na chamada do Gemini:', error);
    res.status(500).json({
      error: 'Erro ao processar resposta com o Mentor-Core',
      details: formatGeminiErrorMessage(error),
    });
  }
});

// AI Exercise & Challenge Suggestion Endpoint
app.post('/api/suggest-exercises', async (req, res) => {
  try {
    const {
      subjectName,
      lessonTitle,
      specificTopic,
      userKnowledgeLevel,
      notebookLmContent,
      bookReferences,
    } = req.body;

    const prompt = `Você é um professor e tutor especialista em Inteligência Artificial aplicada ao Direito e Ciência da Computação.
O aluno solicitou a sugestão de exercícios e desafios práticos personalizados para uma aula específica de uma matéria.

Dados da Aula:
- Matéria: ${subjectName || 'Geral em IA e Direito'}
- Aula / Tema Principal: ${lessonTitle || 'Tópico de Estudo'}
- Tema Específico: ${specificTopic || 'Não detalhado'}
- Nível de Conhecimento do Estudante: ${userKnowledgeLevel || 'iniciante'} (iniciante = focado em conceitos fundamentais, passo a passo e sintaxe básica; intermediário = aplicação prática, bibliotecas e tratamento de dados; avançado = cenários reais complexos, otimização, métricas de avaliação e dados judiciais reais).
${notebookLmContent ? `- Conteúdo / Notas extraídas do NotebookLM:\n"""${notebookLmContent}"""\n` : ''}
${bookReferences ? `- Referências de Livros / Bibliografia:\n"""${bookReferences}"""\n` : ''}

Gere exatamente 3 a 4 exercícios ou desafios práticos progressivos que ajudem o aluno a fixar o tema de acordo com o nível informado.
Cada exercício deve ter instruções claras e práticas (podendo incluir reflexão técnico-jurídica prática).

REGRA INEGOCIÁVEL: a aluna quer se tornar autossuficiente e aprender a escrever o código sozinha, nunca colar código pronto. Por isso, NUNCA forneça um snippet de código Python pronto, completo ou copiável. Em vez disso, o campo "promptOrCode" deve trazer no máximo um PSEUDOCÓDIGO ou um roteiro de passos lógicos (ex: "1. Carregue os dados com pandas. 2. Para cada linha, calcule X. 3. Compare com o limiar Y.") que oriente o raciocínio da implementação sem entregar a solução em código real.

Retorne APENAS um JSON válido (sem tags markdown de código e sem texto extra) com a seguinte estrutura:
[
  {
    "title": "Título curto do exercício ou desafio",
    "difficulty": "${userKnowledgeLevel || 'iniciante'}",
    "description": "Explicação clara do que deve ser feito",
    "promptOrCode": "Pseudocódigo ou roteiro de passos lógicos que orienta o raciocínio, SEM código Python pronto ou completo",
    "objective": "O que o aluno aprende ou fixa com este desafio"
  }
]`;

    const result = await generateContentWithFallback({
      model: 'gemini-3.8-flash',
      contents: prompt,
      config: {
        temperature: 0.4,
        responseMimeType: 'application/json',
      },
    });

    const rawText = result.response?.text || '[]';
    let exercises = [];
    try {
      exercises = JSON.parse(rawText);
    } catch {
      // Fallback in case JSON has wrapping
      const cleaned = rawText.replace(/```json/g, '').replace(/```/g, '').trim();
      exercises = JSON.parse(cleaned);
    }

    res.json({
      exercises,
      fallbackUsed: result.fallbackUsed,
      keyUsed: result.keyUsed,
      fallbackReason: result.fallbackReason,
      notification: result.notification,
    });
  } catch (error: any) {
    console.error('Erro ao sugerir exercícios com Gemini:', error);
    res.status(500).json({
      error: 'Erro ao sugerir exercícios personalizados',
      details: formatGeminiErrorMessage(error),
    });
  }
});

// AI Topic Checklist Endpoint — lists what to study, does NOT generate the content itself
app.post('/api/suggest-topics', async (req, res) => {
  try {
    const { subjectName, lessonTitle, specificTopic, userKnowledgeLevel } = req.body;

    const prompt = `Você é um tutor especialista em Inteligência Artificial aplicada ao Direito e Ciência da Computação.
A aluna quer estudar sozinha pelos próprios livros e anotações do NotebookLM — ela NÃO quer que você gere o conteúdo teórico da aula.

Dados da Aula:
- Matéria: ${subjectName || 'Geral em IA e Direito'}
- Aula / Tema Principal: ${lessonTitle || 'Tópico de Estudo'}
- Tema Específico: ${specificTopic || 'Não detalhado'}
- Nível de Conhecimento do Estudante: ${userKnowledgeLevel || 'iniciante'}

Liste de 4 a 8 subtópicos/conceitos curtos que ela precisa estudar para dominar este tema — apenas os NOMES dos conceitos, como uma checklist de estudo, SEM nenhuma explicação, resumo ou conteúdo teórico sobre eles.

Retorne APENAS um JSON válido (sem tags markdown de código e sem texto extra) com a seguinte estrutura:
["Nome do conceito 1", "Nome do conceito 2", "Nome do conceito 3"]`;

    const result = await generateContentWithFallback({
      model: 'gemini-3.8-flash',
      contents: prompt,
      config: {
        temperature: 0.3,
        responseMimeType: 'application/json',
      },
    });

    const rawText = result.response?.text || '[]';
    let topics = [];
    try {
      topics = JSON.parse(rawText);
    } catch {
      const cleaned = rawText.replace(/```json/g, '').replace(/```/g, '').trim();
      topics = JSON.parse(cleaned);
    }

    res.json({
      topics,
      fallbackUsed: result.fallbackUsed,
      keyUsed: result.keyUsed,
      fallbackReason: result.fallbackReason,
      notification: result.notification,
    });
  } catch (error: any) {
    console.error('Erro ao sugerir tópicos com Gemini:', error);
    res.status(500).json({
      error: 'Erro ao sugerir tópicos de estudo',
      details: formatGeminiErrorMessage(error),
    });
  }
});

// YouTube Video Suggestion Endpoint — real search via YouTube Data API v3, not Gemini
app.post('/api/suggest-video', async (req, res) => {
  try {
    const { query } = req.body;
    if (!query || typeof query !== 'string') {
      return res.status(400).json({ error: 'Termo de busca ausente' });
    }

    const apiKey = process.env.YOUTUBE_API_KEY;
    if (!apiKey) {
      return res.status(500).json({
        error: 'YOUTUBE_API_KEY não configurada no servidor',
        details: 'Configure a chave da YouTube Data API v3 no arquivo .env para usar esta função.',
      });
    }

    const params = new URLSearchParams({
      part: 'snippet',
      type: 'video',
      maxResults: '5',
      relevanceLanguage: 'pt',
      safeSearch: 'strict',
      q: query,
      key: apiKey,
    });

    const ytResponse = await fetch(`https://www.googleapis.com/youtube/v3/search?${params.toString()}`);
    const ytData: any = await ytResponse.json();

    if (!ytResponse.ok) {
      throw new Error(ytData?.error?.message || `YouTube API respondeu com status ${ytResponse.status}`);
    }

    const videos = (ytData.items || []).map((item: any) => ({
      title: item.snippet?.title,
      channel: item.snippet?.channelTitle,
      videoId: item.id?.videoId,
      url: `https://www.youtube.com/watch?v=${item.id?.videoId}`,
      thumbnail: item.snippet?.thumbnails?.default?.url,
    }));

    res.json({ videos });
  } catch (error: any) {
    console.error('Erro ao buscar vídeo no YouTube:', error);
    res.status(500).json({
      error: 'Erro ao buscar vídeo sugerido',
      details: error.message,
    });
  }
});

// Cloud Sync endpoints (allows syncing across Samsung Tab, Laptop, etc.)
app.get('/api/sync/:syncKey', (req, res) => {
  const { syncKey } = req.params;
  const stored = cloudSyncStore.get(syncKey);
  if (!stored) {
    return res.status(404).json({ error: 'Nenhum backup encontrado para esta chave de sincronização' });
  }
  res.json(stored);
});

app.post('/api/sync/:syncKey', (req, res) => {
  const { syncKey } = req.params;
  const { data, lastSyncedAt } = req.body;
  if (!data || typeof data !== 'object' || !Array.isArray(data.subjects) || !Array.isArray(data.lessons)) {
    return res.status(400).json({ error: 'Dados para sincronização inválidos: lista de matérias ou aulas ausente' });
  }

  // Reject a push that doesn't build on the latest known cloud version, so a
  // device that hasn't pulled a newer sync from another device can't silently
  // overwrite it (last-write-wins data loss).
  const existing = cloudSyncStore.get(syncKey);
  if (existing && (!lastSyncedAt || new Date(existing.updatedAt).getTime() > new Date(lastSyncedAt).getTime())) {
    return res.status(409).json({
      error: 'Existe uma versão mais recente na nuvem (de outro dispositivo). Recarregue para buscá-la antes de sincronizar novamente.',
      updatedAt: existing.updatedAt,
    });
  }

  const updatedAt = new Date().toISOString();
  cloudSyncStore.set(syncKey, { data, updatedAt });
  saveCloudSyncStore(cloudSyncStore);
  res.json({ success: true, updatedAt, message: 'Dados sincronizados com sucesso na nuvem!' });
});

// Start server with Vite middleware or static serving
async function startServer() {
  const publicPath = path.join(process.cwd(), 'public');
  app.use(express.static(publicPath));

  const isProduction = process.env.NODE_ENV === 'production' || (typeof __filename !== 'undefined' && __filename.endsWith('.cjs'));

  if (!isProduction) {
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: false,
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Mentor-Core Backend & Frontend ativo na porta ${PORT}`);
  });
}

startServer();
