import { AppStudyState } from '../types/study';

export const INITIAL_STUDY_STATE: AppStudyState = {
  version: 4,
  activeSubjectId: 'all',
  selectedLessonId: 'les_es_1',
  userKnowledgeLevel: 'iniciante',
  syncKey: 'cin-ufpe-deep-learning-2026',
  lastSyncedAt: new Date().toISOString(),
  roadmapProgress: {},
  roadmapSubtopicProgress: {},
  legalProjectsProgress: {},

  subjects: [
    {
      id: 'sub_es_ia',
      name: 'Engenharia de Software para IA e Frameworks Profundos',
      code: 'ES-IA',
      instructor: 'Prof. Fernando Maciano de Paula Neto',
      description: 'Engenharia de software aplicada ao ciclo de vida de IA, ecossistema PyTorch, TensorFlow e JAX, boas práticas de código, modularização e empacotamento de modelos profundos.',
      color: 'indigo',
      defaultBookReferences: 'Building Machine Learning Powered Applications (Emmanuel Ameisen, O\'Reilly) · Clean Code in Python (Mariano Anaya).',
      notebookLmUrl: 'https://notebooklm.google.com/',
    },
    {
      id: 'sub_am',
      name: 'Aprendizagem de Máquina',
      code: 'AM',
      instructor: 'Profa. Juscimara Gomes Avelino',
      description: 'Fundamentos de aprendizagem supervisionada e não supervisionada, algoritmos de classificação e regressão, árvores de decisão, ensemble methods (Random Forest, XGBoost), validação cruzada e métricas de desempenho.',
      color: 'emerald',
      defaultBookReferences: 'The Elements of Statistical Learning (Hastie, Tibshirani & Friedman) · Pattern Recognition and Machine Learning (Christopher Bishop).',
      notebookLmUrl: 'https://notebooklm.google.com/',
    },
    {
      id: 'sub_mcd',
      name: 'Matemática para Ciência de Dados',
      code: 'MCD',
      instructor: 'Prof. Adenilton Jose da Silva',
      description: 'Álgebra linear computacional, vetores, matrizes, transformações lineares, decomposição em autovalores e autovetores, SVD, cálculo multivariado, gradientes e superfícies de otimização.',
      color: 'sky',
      defaultBookReferences: 'Mathematics for Machine Learning (Marc Peter Deisenroth, A. Aldo Faisal, Cheng Soon Ong, Cambridge University Press) · Linear Algebra and Its Applications (Gilbert Strang).',
      notebookLmUrl: 'https://notebooklm.google.com/',
    },
    {
      id: 'sub_est_ia',
      name: 'Estatística Avançada e Fundamentos Probabilísticos para IA',
      code: 'EST-IA',
      instructor: 'Prof. Adiel T. de Almeida Filho',
      description: 'Teoria da probabilidade, variáveis aleatórias multivariadas, distribuições contínuas e discretas, inferência bayesiana, teoria da decisão, testes de hipóteses e modelagem estocástica para IA.',
      color: 'purple',
      defaultBookReferences: 'Machine Learning: A Probabilistic Perspective (Kevin P. Murphy) · Statistical Rethinking (Richard McElreath).',
      notebookLmUrl: 'https://notebooklm.google.com/',
    },
    {
      id: 'sub_rna',
      name: 'Fundamentos de Redes Neurais Artificiais',
      code: 'RNA',
      instructor: 'Prof. Adriano Lorena Inácio de Oliveira',
      description: 'Origens biológicas e matemáticas do neurônio artificial, Perceptron, Multilayer Perceptron (MLP), algoritmo de Backpropagation, funções de ativação (ReLU, Sigmoid, GeLU) e convergência.',
      color: 'amber',
      defaultBookReferences: 'Neural Networks and Learning Machines (Simon Haykin, 3ª ed.) · Deep Learning (Goodfellow, Bengio & Courville) · Cap. 6.',
      notebookLmUrl: 'https://notebooklm.google.com/',
    },
    {
      id: 'sub_aprd',
      name: 'Arquiteturas Profundas e Representação de Dados',
      code: 'APRD',
      instructor: 'Prof. Cleber Zanchettin',
      description: 'Representação de dados em espaços latentes de alta dimensão, autoencoders clássicos e variacionais (VAE), embeddings densos, arquiteturas profundas e redução de dimensionalidade com preservação semântica.',
      color: 'rose',
      defaultBookReferences: 'Deep Learning (Ian Goodfellow, Yoshua Bengio, Aaron Courville, MIT Press) · Cap. 14 (Autoencoders) e Cap. 15 (Representation Learning).',
      notebookLmUrl: 'https://notebooklm.google.com/',
    },
    {
      id: 'sub_obs_proto',
      name: 'Observabilidade de Modelos e Prototipagem de Aplicações IA',
      code: 'OBS-PROTO',
      instructor: 'Prof. Nivan Roberto Ferreira Junior',
      description: 'Monitoramento contínuo em produção, detecção de desvios (Data Drift, Concept Drift), explicabilidade de modelos (XAI com SHAP, LIME), prototipagem ágil com Streamlit e interfaces interativas.',
      color: 'sky',
      defaultBookReferences: 'Interpretable Machine Learning (Christoph Molnar) · Machine Learning System Design (Chip Huyen).',
      notebookLmUrl: 'https://notebooklm.google.com/',
    },
    {
      id: 'sub_otim_reg',
      name: 'Otimização, Regularização e Ajuste de Modelos Profundos',
      code: 'OTIM-REG',
      instructor: 'Prof. Cleber Zanchettin',
      description: 'Algoritmos modernos de otimização (SGD, Momentum, Adam, AdamW), técnicas de regularização (Dropout, Weight Decay, Batch Normalization, Layer Normalization) e estratégias de ajuste fino (Fine-Tuning).',
      color: 'indigo',
      defaultBookReferences: 'Deep Learning (Goodfellow et al.) · Cap. 7 (Regularization) e Cap. 8 (Optimization for Training Deep Models).',
      notebookLmUrl: 'https://notebooklm.google.com/',
    },
    {
      id: 'sub_dl_series',
      name: 'Deep Learning para Séries Temporais e IoT',
      code: 'DL-SERIES',
      instructor: 'Prof. Paulo Salgado Gomes de Mattos Neto',
      description: 'Modelagem de dados sequenciais e temporais, redes neurais recorrentes (RNN), LSTM, GRU, Transformers aplicados a séries temporais e integração com dispositivos IoT e telemetria de sensores.',
      color: 'purple',
      defaultBookReferences: 'Deep Learning for Time Series Forecasting (Jason Brownlee) · Forecasting: Principles and Practice (Rob J Hyndman & George Athanasopoulos).',
      notebookLmUrl: 'https://notebooklm.google.com/',
    },
    {
      id: 'sub_vc_vit',
      name: 'Visão Computacional e Transformers Visuais',
      code: 'VC-VIT',
      instructor: 'Prof. Tsang Ing Ren',
      description: 'Convoluções bidimensionais, arquiteturas clássicas (ResNet, EfficientNet), detecção e segmentação de objetos (YOLO, Mask R-CNN) e Vision Transformers (ViT) com atenção multi-head sobre patches de imagens.',
      color: 'emerald',
      defaultBookReferences: 'Computer Vision: Algorithms and Applications (Richard Szeliski, 2ª ed.) · Deep Learning for Vision Systems (Mohamed Elgendy).',
      notebookLmUrl: 'https://notebooklm.google.com/',
    },
    {
      id: 'sub_ssl_gen',
      name: 'Aprendizagem Auto-supervisionada e Modelos Generativos Base',
      code: 'SSL-GEN',
      instructor: 'Prof. Paulo Freitas de Araujo Filho',
      description: 'Paradigmas auto-supervisionados (Contrastive Learning, SimCLR, MoCo, DINO, MAE), redes adversárias generativas (GANs) e modelos probabilísticos de difusão (Diffusion Models).',
      color: 'amber',
      defaultBookReferences: 'Generative Deep Learning: Teaching Machines to Paint, Write, Compose, and Play (David Foster, O\'Reilly).',
      notebookLmUrl: 'https://notebooklm.google.com/',
    },
    {
      id: 'sub_llm_gen',
      name: 'IA Generativa e Grandes Modelos de Linguagem (LLMs)',
      code: 'LLM-GEN',
      instructor: 'Prof. Flavio Arthur Oliveira Santos',
      description: 'Arquiteturas baseadas em Transformers para linguagem (BERT, Llama, Mistral, GPT), técnicas de ajuste eficiente de parâmetros (LoRA, QLoRA, PEFT), RAG avançado, vetores densos e engenharia de contexto.',
      color: 'indigo',
      defaultBookReferences: 'Speech and Language Processing (Dan Jurafsky & James H. Martin, 3ª ed.) · Natural Language Processing with Transformers (Lewis Tunstall et al.).',
      notebookLmUrl: 'https://notebooklm.google.com/',
    },
    {
      id: 'sub_mlops',
      name: 'MLOps e Engenharia de IA em Produção',
      code: 'MLOPS',
      instructor: 'Prof. Flavio Arthur Oliveira Santos',
      description: 'Pipelines automatizados de treinamento e deploy, versionamento de código e dados (DVC), registro e governança de modelos (MLflow), esteiras CI/CD, conteinerização Docker e serving em produção.',
      color: 'rose',
      defaultBookReferences: 'Designing Machine Learning Systems (Chip Huyen, O\'Reilly) · Introducing MLOps (Mark Treveil et al.).',
      notebookLmUrl: 'https://notebooklm.google.com/',
    },
    {
      id: 'sub_proj_mono',
      name: 'Projeto em Deep Learning (Monografia)',
      code: 'PROJ-MONO',
      instructor: 'Prof. Cleber Zanchettin & Monitoria',
      description: 'Planejamento, execução experimental, avaliação rigorosa e redação da monografia de conclusão da Especialização em Deep Learning, aplicando modelos de ponta em problemas reais.',
      color: 'purple',
      defaultBookReferences: 'Guia de Escrita Científica do CIn/UFPE · Artigos de referência da área no arXiv, NeurIPS, ICML e ICLR.',
      notebookLmUrl: 'https://notebooklm.google.com/',
    },
  ],

  lessons: [
    // 1. ES-IA
    {
      id: 'les_es_1',
      subjectId: 'sub_es_ia',
      title: 'Aula 1: Arquitetura de Pipelines e Tensores no PyTorch',
      specificTopic: 'Construção modular de pipelines de treinamento com PyTorch, Dataset, DataLoader e cálculo de gradientes',
      orderIndex: 1,
      status: 'a_assistir',
      videos: [
        {
          id: 'v_es_1',
          title: 'PyTorch para Deep Learning em 60 Minutos (Tutorial Oficial)',
          url: 'https://www.youtube.com/watch?v=u7x8RXwLKcA',
          watched: false,
          duration: '35 min',
          channel: 'PyTorch',
        },
        {
          id: 'v_es_2',
          title: 'Boas Práticas de Engenharia de Software em Projetos de IA',
          url: 'https://www.youtube.com/watch?v=0k2xQ1xUa9c',
          watched: false,
          duration: '25 min',
          channel: 'Full Stack Deep Learning',
        },
      ],
      activities: [
        {
          id: 'act_es_1',
          title: 'Configurar ambiente virtual Python (poetry ou uv) com suporte a GPU/CUDA',
          completed: false,
        },
        {
          id: 'act_es_2',
          title: 'Implementar uma classe customizada herdando de torch.utils.data.Dataset',
          completed: false,
        },
      ],
      exercises: [
        {
          id: 'ex_es_1',
          title: 'Manipulação de Tensores e Broadcasting em PyTorch',
          difficulty: 'iniciante',
          solved: false,
          description: 'Crie tensores multidimensionais, teste operações de broadcasting e transfira tensores entre CPU e GPU de forma segura.',
          promptOrCode: 'import torch\n# Crie tensor x e y e calcule produto matricial\nx = torch.randn(32, 128)\ny = torch.randn(128, 64)\nz = torch.matmul(x, y)',
          objective: 'Garantir proficiência nos tipos tensores e manipulação de dimensões.',
        },
      ],
      notebookLmNotes: 'Resumos do NotebookLM: Sempre definir sementes determinísticas (torch.manual_seed) para reproducibilidade experimental nos trabalhos do CIn/UFPE.',
      bookReferences: 'Building Machine Learning Powered Applications, Cap. 3: Data Ingestion and Testing.',
    },

    // 2. AM
    {
      id: 'les_am_1',
      subjectId: 'sub_am',
      title: 'Aula 1: Modelos Lineares, Árvores e Validação Cruzada K-Fold',
      specificTopic: 'Comparação de Regressão Logística, Random Forest e XGBoost com métricas F1-Score e Curva ROC-AUC',
      orderIndex: 1,
      status: 'a_assistir',
      videos: [
        {
          id: 'v_am_1',
          title: 'StatQuest: Árvores de Decisão, Random Forests e Gradient Boosting',
          url: 'https://www.youtube.com/watch?v=7VeUPuFGJHk',
          watched: false,
          duration: '18 min',
          channel: 'StatQuest with Josh Starmer',
        },
      ],
      activities: [
        {
          id: 'act_am_1',
          title: 'Rodar StratifiedKFold em um conjunto de dados desbalanceado',
          completed: false,
        },
      ],
      exercises: [
        {
          id: 'ex_am_1',
          title: 'Validação sem vazamento de dados (Data Leakage)',
          difficulty: 'intermediario',
          solved: false,
          description: 'Construa um Pipeline no Scikit-Learn com StandardScaler dentro do loop de validação cruzada.',
          objective: 'Impedir vazamento estatístico de dados de teste para o conjunto de treino.',
        },
      ],
      notebookLmNotes: 'Citações de Hastie: Nunca aplicar scaling em todo o dataset antes da divisão entre treino e teste.',
      bookReferences: 'The Elements of Statistical Learning, Cap. 7 (Model Assessment and Selection).',
    },

    // 3. MCD
    {
      id: 'les_mcd_1',
      subjectId: 'sub_mcd',
      title: 'Aula 1: Álgebra Linear Computacional e Decomposição SVD',
      specificTopic: 'Decomposição em Valores Singulares (SVD), espaços nulos e projeções ortogonais para redução de dimensão',
      orderIndex: 1,
      status: 'a_assistir',
      videos: [
        {
          id: 'v_mcd_1',
          title: 'Essência da Álgebra Linear - 3Blue1Brown',
          url: 'https://www.youtube.com/watch?v=fNk_zzaMoSs',
          watched: false,
          duration: '14 min',
          channel: '3Blue1Brown',
        },
      ],
      activities: [
        {
          id: 'act_mcd_1',
          title: 'Calcular a decomposição SVD de uma matriz em NumPy e reconstruir com os top-k autovalores',
          completed: false,
        },
      ],
      exercises: [
        {
          id: 'ex_mcd_1',
          title: 'Reconstrução de matriz de baixa classificação (Low-Rank Matrix)',
          difficulty: 'iniciante',
          solved: false,
          description: 'Use np.linalg.svd para aproximar uma matriz 100x100 usando apenas os 10 primeiros componentes.',
          objective: 'Visualizar como embeddings densos capturam a maior variância matemática.',
        },
      ],
      notebookLmNotes: 'NotebookLM: Decomposição matricial é a fundação do PCA e da compressão de pesos em redes neurais.',
      bookReferences: 'Mathematics for Machine Learning, Cap. 4 (Matrix Decompositions).',
    },

    // 4. EST-IA
    {
      id: 'les_est_1',
      subjectId: 'sub_est_ia',
      title: 'Aula 1: Distribuições de Probabilidade e Teorema de Bayes',
      specificTopic: 'Distribuições contínuas multivariadas, Teorema de Bayes, verossimilhança máxima (MLE) e a posteriori máxima (MAP)',
      orderIndex: 1,
      status: 'a_assistir',
      videos: [
        {
          id: 'v_est_1',
          title: 'Maximum Likelihood, clearly explained! - StatQuest',
          url: 'https://www.youtube.com/watch?v=XepXtl9YKwc',
          watched: false,
          duration: '16 min',
          channel: 'StatQuest with Josh Starmer',
        },
      ],
      activities: [
        {
          id: 'act_est_1',
          title: 'Deduzir analiticamente a estimativa de Máxima Verossimilhança para uma distribuição gaussiana',
          completed: false,
        },
      ],
      exercises: [
        {
          id: 'ex_est_1',
          title: 'Cálculo de MLE vs MAP em Python',
          difficulty: 'intermediario',
          solved: false,
          description: 'Ajuste uma gaussiana aos dados e observe o efeito da adição de uma distribuição a priori sobre a média.',
          objective: 'Entender a transição entre estatística frequentista e bayesiana em aprendizado profundo.',
        },
      ],
      bookReferences: 'Murphy, Cap. 2 (Probability) e Cap. 3 (Generative Classifiers).',
    },

    // 5. RNA
    {
      id: 'les_rna_1',
      subjectId: 'sub_rna',
      title: 'Aula 1: Perceptron Multicamadas e Derivação do Backpropagation',
      specificTopic: 'Regra da cadeia para derivadas parciais na propagação reversa do erro em redes neurais densas',
      orderIndex: 1,
      status: 'a_assistir',
      videos: [
        {
          id: 'v_rna_1',
          title: 'O que é uma Rede Neural? - 3Blue1Brown',
          url: 'https://www.youtube.com/watch?v=aircAruvnKk',
          watched: false,
          duration: '19 min',
          channel: '3Blue1Brown',
        },
        {
          id: 'v_rna_2',
          title: 'Como o Backpropagation funciona matematicamente - 3Blue1Brown',
          url: 'https://www.youtube.com/watch?v=Ilg3gGewQ5U',
          watched: false,
          duration: '14 min',
          channel: '3Blue1Brown',
        },
      ],
      activities: [
        {
          id: 'act_rna_1',
          title: 'Implementar um MLP simples puramente em NumPy com forward e backward pass manuais',
          completed: false,
        },
      ],
      exercises: [
        {
          id: 'ex_rna_1',
          title: 'Classificação do problema XOR com MLP de 2 camadas',
          difficulty: 'intermediario',
          solved: false,
          description: 'Construa uma rede com 2 entradas, 1 camada oculta com ativação Sigmoid/ReLU e saída binária para resolver o problema linearmente inseparável do XOR.',
          objective: 'Compreender por que uma única camada não consegue separar hiperplanos não-lineares.',
        },
      ],
      bookReferences: 'Haykin, Cap. 4: Multilayer Perceptrons.',
    },

    // 6. APRD
    {
      id: 'les_aprd_1',
      subjectId: 'sub_aprd',
      title: 'Aula 1: Autoencoders e Aprendizado de Representações Latentes',
      specificTopic: 'Compressão em gargalo (bottleneck), espaço latente e reconstrução com Autoencoders Convolucionais',
      orderIndex: 1,
      status: 'a_assistir',
      videos: [
        {
          id: 'v_aprd_1',
          title: 'Autoencoders: Fundamentos e Arquiteturas Profundas',
          url: 'https://www.youtube.com/watch?v=7mRfwaGGAPg',
          watched: false,
          duration: '20 min',
          channel: 'DeepLearning.AI',
        },
      ],
      activities: [
        {
          id: 'act_aprd_1',
          title: 'Construir um autoencoder convolucional em PyTorch e plotar a projeção t-SNE do espaço latente',
          completed: false,
        },
      ],
      exercises: [
        {
          id: 'ex_aprd_1',
          title: 'Autoencoder para Denoising (Remoção de Ruído)',
          difficulty: 'intermediario',
          solved: false,
          description: 'Adicione ruído gaussiano às entradas e treine o autoencoder para minimizar a perda MSE de reconstrução em relação à entrada limpa.',
          objective: 'Observar como a representação latente aprende a essência geométrica dos dados.',
        },
      ],
      bookReferences: 'Goodfellow et al., Cap. 14 (Autoencoders).',
    },

    // 7. OBS-PROTO
    {
      id: 'les_obs_1',
      subjectId: 'sub_obs_proto',
      title: 'Aula 1: Detecção de Data Drift e Explicabilidade com SHAP',
      specificTopic: 'Monitoramento contínuo de distribuição de entrada (Kolmogorov-Smirnov) e explicabilidade local via SHAP values',
      orderIndex: 1,
      status: 'a_assistir',
      videos: [
        {
          id: 'v_obs_1',
          title: 'Model Monitoring & Data Drift in Machine Learning',
          url: 'https://www.youtube.com/watch?v=Fj3zJ-8J5eQ',
          watched: false,
          duration: '18 min',
          channel: 'Evidently AI',
        },
      ],
      activities: [
        {
          id: 'act_obs_1',
          title: 'Criar um dashboard em Streamlit para visualização dos SHAP force plots de predições individuais',
          completed: false,
        },
      ],
      exercises: [
        {
          id: 'ex_obs_1',
          title: 'Cálculo de importância global e local de features com SHAP TreeExplainer',
          difficulty: 'intermediario',
          solved: false,
          description: 'Treine um modelo e explique o porquê de uma decisão específica usando os valores Shapley aditivos.',
          objective: 'Garantir interpretabilidade e conformidade ética e técnica.',
        },
      ],
      bookReferences: 'Molnar, Interpretable Machine Learning, Cap. 9: Shapley Values & SHAP.',
    },

    // 8. OTIM-REG
    {
      id: 'les_otim_1',
      subjectId: 'sub_otim_reg',
      title: 'Aula 1: Dinâmica de Otimizadores Modernos (AdamW) e LayerNorm',
      specificTopic: 'Desacoplamento de decaimento de peso (AdamW), escalonamento de taxa de aprendizado com Cosine Annealing e Warmup',
      orderIndex: 1,
      status: 'a_assistir',
      videos: [
        {
          id: 'v_otim_1',
          title: 'Por que AdamW funciona melhor que Adam clássico',
          url: 'https://www.youtube.com/watch?v=vVj_945H12Y',
          watched: false,
          duration: '15 min',
          channel: 'Yannic Kilcher',
        },
      ],
      activities: [
        {
          id: 'act_otim_1',
          title: 'Implementar um Learning Rate Finder para identificar a taxa de aprendizado ideal antes do treino',
          completed: false,
        },
      ],
      exercises: [
        {
          id: 'ex_otim_1',
          title: 'Comparativo de convergência: SGD vs Adam vs AdamW',
          difficulty: 'avancado',
          solved: false,
          description: 'Treine o mesmo modelo com os 3 otimizadores e registre curvas de loss e acurácia de validação.',
          objective: 'Compreender o impacto da regularização L2 versus Weight Decay desacoplado.',
        },
      ],
      bookReferences: 'Goodfellow et al., Cap. 8: Optimization for Training Deep Models.',
    },

    // 9. DL-SERIES
    {
      id: 'les_series_1',
      subjectId: 'sub_dl_series',
      title: 'Aula 1: Modelagem Recorrente (LSTM/GRU) e Previsão Multivariada',
      specificTopic: 'Mecanismos de portas (forget gate, input gate) para combate ao desvanecimento do gradiente em dados de sensores e IoT',
      orderIndex: 1,
      status: 'a_assistir',
      videos: [
        {
          id: 'v_series_1',
          title: 'Illustrated Guide to LSTM\'s and GRU\'s: A step by step explanation',
          url: 'https://www.youtube.com/watch?v=8HyCNIVRbSU',
          watched: false,
          duration: '12 min',
          channel: 'Michael Phi',
        },
      ],
      activities: [
        {
          id: 'act_series_1',
          title: 'Formatar janelas deslizantes (Sliding Windows) temporais para entrada em torch.nn.LSTM',
          completed: false,
        },
      ],
      exercises: [
        {
          id: 'ex_series_1',
          title: 'Previsão de séries temporais com janela de 24 passos',
          difficulty: 'intermediario',
          solved: false,
          description: 'Treine uma LSTM para prever os próximos 6 passos com base no histórico anterior.',
          objective: 'Dominar o shape dos tensores (batch_size, seq_len, num_features).',
        },
      ],
      bookReferences: 'Brownlee, Deep Learning for Time Series Forecasting, Cap. 8: LSTMs for Multivariate Forecasting.',
    },

    // 10. VC-VIT
    {
      id: 'les_vc_1',
      subjectId: 'sub_vc_vit',
      title: 'Aula 1: Convoluções Profundas e Vision Transformers (ViT)',
      specificTopic: 'Quebra de imagem em patches lineares, embeddings de posição e auto-atenção visual em ViTs',
      orderIndex: 1,
      status: 'a_assistir',
      videos: [
        {
          id: 'v_vc_1',
          title: 'An Image is Worth 16x16 Words: Transformers for Image Recognition at Scale (ViT Paper Walkthrough)',
          url: 'https://www.youtube.com/watch?v=TrdevFK_am4',
          watched: false,
          duration: '32 min',
          channel: 'Yannic Kilcher',
        },
      ],
      activities: [
        {
          id: 'act_vc_1',
          title: 'Implementar a extração de patches 16x16 de uma imagem com torch.nn.Unfold ou Conv2d',
          completed: false,
        },
      ],
      exercises: [
        {
          id: 'ex_vc_1',
          title: 'Fine-tuning de um Vision Transformer pré-treinado no Hugging Face',
          difficulty: 'avancado',
          solved: false,
          description: 'Carregue o google/vit-base-patch16-224 e adapte o cabeçalho de classificação para um dataset específico.',
          objective: 'Dominar o pipeline de transferência de aprendizado em visão.',
        },
      ],
      bookReferences: 'Szeliski, Computer Vision, Cap. 10: Deep Learning.',
    },

    // 11. SSL-GEN
    {
      id: 'les_ssl_1',
      subjectId: 'sub_ssl_gen',
      title: 'Aula 1: Aprendizado Auto-supervisionado Contrastivo (SimCLR)',
      specificTopic: 'Augmentations de dados, projeção latente, perda InfoNCE e aprendizado sem rótulos supervisionados',
      orderIndex: 1,
      status: 'a_assistir',
      videos: [
        {
          id: 'v_ssl_1',
          title: 'SimCLR Explained: A Simple Framework for Contrastive Learning',
          url: 'https://www.youtube.com/watch?v=APbP_sXz29g',
          watched: false,
          duration: '21 min',
          channel: 'Yannic Kilcher',
        },
      ],
      activities: [
        {
          id: 'act_ssl_1',
          title: 'Implementar a função de perda NT-Xent (Normalized Temperature-scaled Cross Entropy)',
          completed: false,
        },
      ],
      exercises: [
        {
          id: 'ex_ssl_1',
          title: 'Treinamento de backbone convolucional com SimCLR',
          difficulty: 'avancado',
          solved: false,
          description: 'Treine um extrator de características sem nenhum rótulo e avalie a qualidade com um classificador linear congelado.',
          objective: 'Aprender representações ricas a partir de dados não rotulados.',
        },
      ],
      bookReferences: 'Foster, Generative Deep Learning, Cap. 4 e artigos Seminais (Chen et al., SimCLR).',
    },

    // 12. LLM-GEN
    {
      id: 'les_llm_1',
      subjectId: 'sub_llm_gen',
      title: 'Aula 1: Mecanismos de Atenção e Arquitetura Transformer',
      specificTopic: 'Scaled Dot-Product Attention, Multi-Head Attention, RoPE (Rotary Position Embeddings) e Decoder-only LLMs',
      orderIndex: 1,
      status: 'a_assistir',
      videos: [
        {
          id: 'v_llm_1',
          title: 'Attention is All You Need - Explicado Visualmente',
          url: 'https://www.youtube.com/watch?v=bCz4OMemCcA',
          watched: false,
          duration: '26 min',
          channel: 'StatQuest with Josh Starmer',
        },
        {
          id: 'v_llm_2',
          title: 'Let\'s build GPT: from scratch, in code, spelled out - Andrej Karpathy',
          url: 'https://www.youtube.com/watch?v=kCc8FmEb1nY',
          watched: false,
          duration: '1h 56 min',
          channel: 'Andrej Karpathy',
        },
      ],
      activities: [
        {
          id: 'act_llm_1',
          title: 'Assistir a primeira hora da aula prática do Karpathy construindo um mini-GPT em PyTorch',
          completed: false,
        },
        {
          id: 'act_llm_2',
          title: 'Configurar o Hugging Face Transformers e testar um modelo aberto via pipeline local',
          completed: false,
        },
      ],
      exercises: [
        {
          id: 'ex_llm_1',
          title: 'Implementar o módulo de Multi-Head Attention em PyTorch',
          difficulty: 'intermediario',
          solved: false,
          description: 'Escreva a classe MultiHeadAttention recebendo matrizes Q, K, V com máscara causal triangular superior.',
          objective: 'Dominar o cálculo fundamental que move todos os LLMs modernos.',
        },
      ],
      bookReferences: 'Jurafsky & Martin (3ª ed.), Cap. 10: Transformers and Large Language Models.',
    },

    // 13. MLOPS
    {
      id: 'les_mlops_1',
      subjectId: 'sub_mlops',
      title: 'Aula 1: Rastreamento de Experimentos com MLflow e Versionamento com DVC',
      specificTopic: 'Registro de parâmetros, métricas, artefatos de modelos e versionamento de dados ligado a commits Git',
      orderIndex: 1,
      status: 'a_assistir',
      videos: [
        {
          id: 'v_mlops_1',
          title: 'MLflow Tutorial: Machine Learning Lifecycle Management',
          url: 'https://www.youtube.com/watch?v=68ABAU_V8qI',
          watched: false,
          duration: '24 min',
          channel: 'DataCamp',
        },
      ],
      activities: [
        {
          id: 'act_mlops_1',
          title: 'Subir servidor local do MLflow com `mlflow ui` e registrar 3 execuções de teste com hiperparâmetros',
          completed: false,
        },
      ],
      exercises: [
        {
          id: 'ex_mlops_1',
          title: 'Autologging de métricas PyTorch no MLflow',
          difficulty: 'iniciante',
          solved: false,
          description: 'Adicione mlflow.pytorch.autolog() ao script de treino e verifique os gráficos gerados na UI.',
          objective: 'Garantir rastreabilidade de todas as iterações experimentais.',
        },
      ],
      bookReferences: 'Chip Huyen, Designing Machine Learning Systems, Cap. 7 (Model Development and Offline Evaluation).',
    },

    // 14. PROJ-MONO
    {
      id: 'les_proj_1',
      subjectId: 'sub_proj_mono',
      title: 'Aula 1: Definição do Tema, Escopo da Pesquisa e Metodologia',
      specificTopic: 'Formulação da pergunta de pesquisa, levantamento bibliográfico no estado da arte e definição de métricas de sucesso',
      orderIndex: 1,
      status: 'a_assistir',
      videos: [
        {
          id: 'v_proj_1',
          title: 'Como ler e estruturar artigos científicos em Deep Learning',
          url: 'https://www.youtube.com/watch?v=733m6qBH-jI',
          watched: false,
          duration: '18 min',
          channel: 'Andrew Ng - DeepLearning.AI',
        },
      ],
      activities: [
        {
          id: 'act_proj_1',
          title: 'Criar um caderno no NotebookLM com os 5 principais papers da área da sua monografia',
          completed: false,
        },
        {
          id: 'act_proj_2',
          title: 'Redigir a proposta preliminar de 1 página contendo Objetivo, Dados e Métodos',
          completed: false,
        },
      ],
      exercises: [
        {
          id: 'ex_proj_1',
          title: 'Benchmark de baseline comparativo',
          difficulty: 'intermediario',
          solved: false,
          description: 'Defina um modelo simples (baseline) contra o qual a arquitetura profunda proposta na monografia será rigorosamente comparada.',
          objective: 'Garantir rigor científico e relevância estatística nos resultados apresentados.',
        },
      ],
      bookReferences: 'Guia de Monografias do CIn/UFPE · Normas de Publicação SBC / IEEE.',
    },
  ],
};
