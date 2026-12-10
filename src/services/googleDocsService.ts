import { googleApiFetch } from './googleApiClient';

export interface GoogleDocItem {
  id: string;
  name: string;
  webViewLink?: string;
  modifiedTime?: string;
}

export const googleDocsService = {
  /**
   * List Google Docs from the user's Drive
   */
  async listDocs(pageSize = 15): Promise<GoogleDocItem[]> {
    const params = new URLSearchParams({
      pageSize: pageSize.toString(),
      q: "mimeType = 'application/vnd.google-apps.document' and trashed = false",
      fields: 'files(id, name, webViewLink, modifiedTime)',
      orderBy: 'modifiedTime desc',
    });

    const res = await googleApiFetch(
      `https://www.googleapis.com/drive/v3/files?${params.toString()}`,
      {},
      'Erro ao listar documentos do Google Docs'
    );

    const data = await res.json();
    return data.files || [];
  },

  /**
   * Create a new blank Google Document
   */
  async createDocument(title: string): Promise<{ documentId: string; title: string }> {
    const res = await googleApiFetch(
      'https://docs.googleapis.com/v1/documents',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ title }),
      },
      'Erro ao criar documento no Google Docs'
    );

    return await res.json();
  },

  /**
   * Append text content to an existing Google Document
   */
  async appendText(documentId: string, text: string): Promise<void> {
    const requests = [
      {
        insertText: {
          endOfSegmentLocation: {
            segmentId: '',
          },
          text: text,
        },
      },
    ];

    await googleApiFetch(
      `https://docs.googleapis.com/v1/documents/${documentId}:batchUpdate`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ requests }),
      },
      'Erro ao inserir conteúdo no Google Docs'
    );
  },

  /**
   * Create a complete study document with initial content and return link
   */
  async createStudySummaryDoc(params: {
    subjectTitle: string;
    lessonTitle: string;
    topic: string;
    notes?: string;
    notebookLmNotes?: string;
  }): Promise<{ documentId: string; title: string; docUrl: string }> {
    const dateStr = new Date().toLocaleDateString('pt-BR');
    const title = `[CIn UFPE] ${params.subjectTitle} - ${params.lessonTitle}`;

    const created = await this.createDocument(title);

    const docContent = [
      `MENTOR-CORE · ESPECIALIZAÇÃO EM DEEP LEARNING (CIn / UFPE)\n`,
      `============================================================\n\n`,
      `Disciplina: ${params.subjectTitle}\n`,
      `Aula / Tema: ${params.lessonTitle}\n`,
      `Tópico Específico: ${params.topic}\n`,
      `Data de Elaboração: ${dateStr}\n\n`,
      `------------------------------------------------------------\n`,
      `1. CICLO DE 4 PASSOS: EXPLICAÇÃO CONCEITUAL (PASSO 4)\n`,
      `------------------------------------------------------------\n`,
      `Explicação didática do conceito para um colega do setor jurídico:\n\n`,
      `${params.notes || '(Escreva aqui sua explicação sintética do que o modelo ou técnica faz na prática)'}\n\n`,
      `------------------------------------------------------------\n`,
      `2. SÍNTESE NOTEBOOKLM & TRANSCRIÇÕES DAS AULAS\n`,
      `------------------------------------------------------------\n`,
      `${params.notebookLmNotes || '(Sem transcrições anexadas até o momento)'}\n\n`,
      `------------------------------------------------------------\n`,
      `3. AVALIAÇÃO CRÍTICA & VIESES EM DADOS JURÍDICOS\n`,
      `------------------------------------------------------------\n`,
      `- Onde a acurácia global pode enganar na triagem de processos judiciais?\n`,
      `- Quais os riscos de vazamento de dados ou over-fitting em petições?\n`,
      `- Regra física: Código digitado e executado linha a linha sem atalhos.\n\n`,
    ].join('');

    await this.appendText(created.documentId, docContent);

    return {
      documentId: created.documentId,
      title: created.title,
      docUrl: `https://docs.google.com/document/d/${created.documentId}/edit`,
    };
  },
};
