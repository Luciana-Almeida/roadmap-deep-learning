import { googleApiFetch } from './googleApiClient';

export interface DriveFileItem {
  id: string;
  name: string;
  mimeType: string;
  iconLink?: string;
  webViewLink?: string;
  createdTime?: string;
  modifiedTime?: string;
  size?: string;
}

export const googleDriveService = {
  /**
   * List files from Google Drive
   */
  async listFiles(query = '', pageSize = 20): Promise<DriveFileItem[]> {
    const params = new URLSearchParams({
      pageSize: pageSize.toString(),
      fields: 'files(id, name, mimeType, iconLink, webViewLink, createdTime, modifiedTime, size)',
      orderBy: 'modifiedTime desc',
    });

    if (query) {
      params.append('q', query);
    }

    const res = await googleApiFetch(
      `https://www.googleapis.com/drive/v3/files?${params.toString()}`,
      {},
      'Erro ao consultar arquivos no Google Drive'
    );

    const data = await res.json();
    return data.files || [];
  },

  /**
   * Create a folder in Google Drive for study materials
   */
  async createFolder(folderName = 'Mentor-Core · Estudos CIn/UFPE'): Promise<DriveFileItem> {
    const res = await googleApiFetch(
      'https://www.googleapis.com/drive/v3/files',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: folderName,
          mimeType: 'application/vnd.google-apps.folder',
        }),
      },
      'Erro ao criar pasta no Google Drive'
    );

    return await res.json();
  },

  /**
   * Upload JSON backup file directly to Google Drive
   */
  async uploadBackupJson(fileName: string, data: any, folderId?: string): Promise<DriveFileItem> {
    const metadata: { name: string; mimeType: string; parents?: string[] } = {
      name: fileName.endsWith('.json') ? fileName : `${fileName}.json`,
      mimeType: 'application/json',
    };

    if (folderId) {
      metadata.parents = [folderId];
    }

    const boundary = '-------314159265358979323846';
    const delimiter = `\r\n--${boundary}\r\n`;
    const closeDelimiter = `\r\n--${boundary}--`;

    const body =
      delimiter +
      'Content-Type: application/json; charset=UTF-8\r\n\r\n' +
      JSON.stringify(metadata) +
      delimiter +
      'Content-Type: application/json\r\n\r\n' +
      JSON.stringify(data, null, 2) +
      closeDelimiter;

    const res = await googleApiFetch(
      'https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart',
      {
        method: 'POST',
        headers: { 'Content-Type': `multipart/related; boundary=${boundary}` },
        body,
      },
      'Erro ao salvar backup no Google Drive'
    );

    return await res.json();
  },

  /**
   * Delete file or folder from Google Drive (MUST be preceded by user confirmation)
   */
  async deleteFile(fileId: string): Promise<void> {
    await googleApiFetch(
      `https://www.googleapis.com/drive/v3/files/${fileId}`,
      { method: 'DELETE' },
      'Erro ao excluir arquivo no Google Drive'
    );
  },
};
