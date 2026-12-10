/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import { LessonsView } from './components/lessons/LessonsView';
import { OfflineIndicator } from './components/pwa/OfflineIndicator';
import { GoogleWorkspaceHubModal } from './components/workspace/GoogleWorkspaceHubModal';
import { storageService, sanitizeStudyState } from './services/storageService';
import { AppStudyState } from './types/study';
import { Check, Cloud, Download, Upload, RefreshCw, HardDrive } from 'lucide-react';

export default function App() {
  const [state, setState] = useState<AppStudyState>(() => storageService.loadState());
  const [isSyncing, setIsSyncing] = useState(false);
  const [isPulling, setIsPulling] = useState(false);
  const [syncToast, setSyncToast] = useState<string | null>(null);
  const [isWorkspaceOpen, setIsWorkspaceOpen] = useState(false);
  const [workspaceTab, setWorkspaceTab] = useState<'drive' | 'calendar' | 'docs' | 'tasks'>('drive');

  // Auto-save changes to localStorage
  useEffect(() => {
    storageService.saveState(state);
  }, [state]);

  const pullFromCloud = async (announceUpToDate: boolean) => {
    const key = state.syncKey || 'cin-ufpe-deep-learning-2026';
    const cloud = await storageService.fetchFromCloud(key);
    if (cloud.success && cloud.data && cloud.updatedAt) {
      const localTime = state.lastSyncedAt ? new Date(state.lastSyncedAt).getTime() : 0;
      const cloudTime = new Date(cloud.updatedAt).getTime();
      if (cloudTime > localTime) {
        const sanitized = sanitizeStudyState(cloud.data);
        setState({ ...sanitized, lastSyncedAt: cloud.updatedAt });
        showToast('Dados atualizados a partir da nuvem!');
        return;
      }
      if (announceUpToDate) {
        showToast('Você já está com os dados mais recentes.');
      }
      return;
    }
    if (announceUpToDate) {
      showToast(cloud.message);
    }
  };

  // On mount: check if cloud has newer data (from tablet or cell phone)
  useEffect(() => {
    pullFromCloud(false);
  }, []);

  const showToast = (message: string) => {
    setSyncToast(message);
    setTimeout(() => setSyncToast(null), 3500);
  };

  const handlePullFromCloud = async () => {
    setIsPulling(true);
    await pullFromCloud(true);
    setIsPulling(false);
  };

  const handleCloudSync = async () => {
    setIsSyncing(true);
    const result = await storageService.syncWithCloud(state);
    setIsSyncing(false);
    if (result.updatedAt) {
      setState((prev) => ({ ...prev, lastSyncedAt: result.updatedAt }));
    }
    showToast(result.message);
  };

  const handleImportBackup = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const imported = await storageService.importBackupJson(file);
      setState(imported);
      showToast('Backup de matérias e aulas restaurado com sucesso!');
    } catch (err: any) {
      alert(`Erro ao importar backup: ${err.message}`);
    }
  };

  return (
    <div className="min-h-screen bg-[#f0f2f5] text-[#1d2939] flex flex-col font-sans selection:bg-[#d6e3f0] selection:text-[#101828]">
      {/* Offline Ambient Indicator */}
      <OfflineIndicator />

      {/* Cloud Sync Toast Notification */}
      {syncToast && (
        <div className="fixed top-5 right-5 z-50 flex items-center gap-2 px-4 py-2.5 rounded bg-white text-xs font-medium text-[#101828] shadow-md border border-[#e4e7ec]">
          <Check className="w-4 h-4 text-[#4a6b94]" />
          <span>{syncToast}</span>
        </div>
      )}

      {/* Main Streamlined Lessons & Subjects View */}
      <main className="flex-1 flex flex-col">
        <LessonsView
          state={state}
          onUpdateState={setState}
          onSyncCloud={handleCloudSync}
          onOpenWorkspace={(tab) => {
            setWorkspaceTab(tab || 'drive');
            setIsWorkspaceOpen(true);
          }}
        />
      </main>

      {/* Google Workspace Hub Modal */}
      <GoogleWorkspaceHubModal
        isOpen={isWorkspaceOpen}
        onClose={() => setIsWorkspaceOpen(false)}
        state={state}
        initialTab={workspaceTab}
      />

      {/* Minimal Footer with Cloud Sync & Backup tools - No harsh divider, clean whitespace */}
      <footer className="mt-8 py-4 px-4 sm:px-6 text-xs text-[#667085]">
        <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <img src="/icon.svg" alt="ML learn" className="w-5 h-5 rounded-xs" />
            <span className="font-semibold text-[#344054]">&lt;ML learn&gt;</span>
            <span>•</span>
            <span className="font-semibold text-[#344054]">CIn / UFPE</span>
            <span>•</span>
            <span className="text-[#667085]">
              {(state.lessons || []).length} aulas cadastradas em {(state.subjects || []).length} matérias
            </span>
          </div>

          <div className="flex items-center gap-4 flex-wrap">
            <button
              type="button"
              onClick={() => {
                setWorkspaceTab('drive');
                setIsWorkspaceOpen(true);
              }}
              className="flex items-center gap-1.5 text-[#344054] font-medium hover:text-[#4a6b94] transition"
              title="Google Drive, Google Calendar, Google Docs e Google Tasks"
            >
              <HardDrive className="w-3.5 h-3.5 text-[#4a6b94]" />
              <span>Google Workspace</span>
            </button>

            <button
              type="button"
              onClick={() => {
                if (window.confirm('Deseja recarregar a grade oficial completa do CIn/UFPE (14 matérias)?')) {
                  const resetState = storageService.resetToOfficialCurriculum();
                  setState(resetState);
                  showToast('Grade oficial do CIn/UFPE restaurada com sucesso!');
                }
              }}
              className="text-[#667085] hover:text-[#4a6b94] transition hover:underline"
              title="Restaurar grade oficial com todas as 14 matérias do CIn/UFPE"
            >
              Grade Oficial CIn/UFPE
            </button>

            <button
              type="button"
              onClick={handlePullFromCloud}
              disabled={isPulling}
              className="flex items-center gap-1.5 text-[#667085] hover:text-[#4a6b94] transition"
              title="Buscar a versão mais recente salva na nuvem"
            >
              <Cloud className={`w-3.5 h-3.5 ${isPulling ? 'animate-pulse text-[#4a6b94]' : ''}`} />
              <span>{isPulling ? 'Buscando...' : 'Buscar da Nuvem'}</span>
            </button>

            <button
              type="button"
              onClick={handleCloudSync}
              disabled={isSyncing}
              className="flex items-center gap-1.5 text-[#667085] hover:text-[#4a6b94] transition"
              title="Sincronizar dados com a nuvem (para Samsung Tab / Laptop)"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isSyncing ? 'animate-spin text-[#4a6b94]' : ''}`} />
              <span>{isSyncing ? 'Sincronizando...' : 'Sincronizar Nuvem'}</span>
            </button>

            <button
              type="button"
              onClick={() => storageService.exportBackupJson(state)}
              className="flex items-center gap-1 text-[#667085] hover:text-[#101828] transition"
              title="Baixar cópia de segurança em formato JSON"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Backup</span>
            </button>

            <label className="flex items-center gap-1 text-[#667085] hover:text-[#101828] transition cursor-pointer">
              <Upload className="w-3.5 h-3.5" />
              <span>Restaurar</span>
              <input
                type="file"
                accept=".json"
                onChange={handleImportBackup}
                className="hidden"
              />
            </label>
          </div>
        </div>
      </footer>
    </div>
  );
}
