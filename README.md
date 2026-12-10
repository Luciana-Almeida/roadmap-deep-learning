# Mentor-Core: roadmap de Deep Learning com mentor de IA

App web que organiza o meu estudo da Especialização em Deep Learning do CIn/UFPE. Ele junta duas camadas num lugar só e usa o Gemini como mentor:

1. **Roadmap de Machine Learning** (baseado no roadmap.sh), que é a espinha do estudo;
2. **As 14 matérias da especialização**, para conferir que o conteúdo oficial está coberto.

## O que ele faz

- **Mentor com IA:** chat com o Gemini que recebe a matéria em foco, a próxima aula, as sessões pendentes e o nível de conhecimento. Ele também sugere exercícios e próximos tópicos de acordo com esse nível.
- **Vídeos:** busca uma aula no YouTube para o tópico estudado.
- **Planejamento da semana:** monta a semana de estudo e envia para o Google Agenda. Um painel liga o estudo também a Tarefas, Docs e Drive.
- **Funciona offline:** é instalável como PWA e sincroniza o progresso entre dispositivos.

## Telas

**Painel do roadmap:** progresso geral, tópicos por situação e busca por conceito.

![Painel do roadmap de Machine Learning](docs/telas/01-painel-roadmap.png)

**Fluxograma por módulos:** cada tópico mostra a situação, os subtópicos estudados e as aulas ligadas a ele.

![Fluxograma do roadmap por módulos](docs/telas/02-fluxograma-modulos.png)

**Tópico ligado à especialização:** cada tópico do roadmap aponta a matéria correspondente no CIn/UFPE e as aulas já cadastradas no cronograma.

![Tópico do roadmap com a matéria correspondente da especialização](docs/telas/03-topico-e-materia.png)

**Aula com sugestões da IA:** vídeos, atividades, exercícios e material de estudo para cada aula, com busca de vídeos reais no YouTube.

![Aula com vídeos sugeridos pela IA](docs/telas/04-aula-videos-ia.png)

## Decisões técnicas

- **As chaves ficam no servidor.** O navegador nunca vê a chave do Gemini: um servidor Express faz as chamadas (`/api/mentor/chat`, `/api/suggest-exercises`, `/api/suggest-topics`, `/api/suggest-video`).
- **Resiliência à cota da API:** quando o modelo principal está sobrecarregado ou estoura a cota, o servidor tenta um modelo mais leve e, se preciso, uma segunda chave. O usuário recebe um aviso claro, em vez de um erro genérico.
- **Dados do estudo separados da interface:** roadmap e matérias ficam em `src/data/`. Mudar o plano de estudo não exige mexer em componente.

## Como rodar

Precisa de Node.js.

1. `npm install`
2. Copie `.env.example` para `.env` e coloque a sua chave do Gemini (e a do YouTube, se quiser a busca de vídeos).
3. Copie `firebase-applet-config.example.json` para `firebase-applet-config.json` com a configuração do seu projeto Firebase (usada no login Google).
4. `npm run dev` e abra `http://localhost:3000`.

## Tecnologias

React 19, TypeScript, Vite, Tailwind CSS, Express, Gemini API (`@google/genai`), Firebase Authentication, APIs do Google Workspace, YouTube Data API, PWA.
