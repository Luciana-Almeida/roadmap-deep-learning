import React from 'react';
import { WifiOff, Wifi } from 'lucide-react';
import { useOnlineStatus } from '../../hooks/usePWA';

export const OfflineIndicator: React.FC = () => {
  const isOnline = useOnlineStatus();

  if (isOnline) return null;

  return (
    <div
      id="pwa-offline-banner"
      className="fixed bottom-4 left-4 z-50 flex items-center gap-2 rounded bg-white px-3.5 py-2 text-xs font-medium text-[#344054] shadow-md border border-[#eaecf0]"
    >
      <span className="h-2 w-2 rounded-full bg-[#f79009] shrink-0" />
      <WifiOff className="w-3.5 h-3.5 text-[#667085]" />
      <span>Modo Offline — Acesso total aos materiais e cronograma salvo localmente.</span>
    </div>
  );
};
