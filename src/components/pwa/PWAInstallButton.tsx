import React, { useState } from 'react';
import { Download, Smartphone, CheckCircle, X } from 'lucide-react';
import { usePWAInstall } from '../../hooks/usePWA';

export const PWAInstallButton: React.FC = () => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) {
    return (
      <div className="hidden sm:inline-flex items-center gap-1.5 h-8 px-2.5 rounded bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-medium">
        <CheckCircle className="w-3.5 h-3.5 text-emerald-600" />
        <span>Instalado</span>
      </div>
    );
  }

  if (isInstallable) {
    return (
      <button
        id="pwa-install-btn"
        type="button"
        onClick={install}
        className="h-8 px-2.5 sm:px-3 rounded bg-[#0e1e2d] hover:bg-[#1a2f44] text-[#9de3f6] border border-[#2b5375] text-xs font-semibold inline-flex items-center gap-1.5 shrink-0 transition shadow-xs whitespace-nowrap active:scale-95"
        title="Instalar <ML learn> no celular ou tablet"
      >
        <Smartphone className="w-3.5 h-3.5 text-[#3ea6d6]" />
        <span>Instalar App</span>
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          id="pwa-install-ios-btn"
          type="button"
          onClick={() => setShowIOSGuide(true)}
          className="h-8 px-2.5 sm:px-3 rounded bg-[#0e1e2d] hover:bg-[#1a2f44] text-[#9de3f6] border border-[#2b5375] text-xs font-semibold inline-flex items-center gap-1.5 shrink-0 transition shadow-xs whitespace-nowrap"
          title="Instalar <ML learn> no iPhone ou iPad"
        >
          <img src="/icon.svg" alt="ML learn" className="w-3.5 h-3.5 rounded-xs" />
          <span>Instalar no iPhone / iPad</span>
        </button>

        {showIOSGuide && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4">
            <div className="w-full max-w-sm rounded-xl bg-[#0e1e2d] border border-[#1e3a54] p-6 shadow-2xl text-slate-100">
              <div className="flex items-center justify-between mb-3">
                <div className="flex items-center gap-2.5">
                  <img src="/icon.svg" alt="ML learn logo" className="w-7 h-7 rounded-md" />
                  <h3 className="text-base font-semibold !text-white">
                    Instalar &lt;ML learn&gt;
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setShowIOSGuide(false)}
                  className="p-1 text-slate-400 hover:text-white"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <p className="text-xs text-slate-300 mb-3">
                Adicione o ícone oficial <strong>&lt;ML learn&gt;</strong> na tela inicial do seu iPhone ou iPad:
              </p>
              <ol className="list-decimal list-inside space-y-2 text-xs text-slate-200 bg-[#09141f] p-3 rounded-lg border border-[#172d42]">
                <li>Toque no ícone de <strong>Compartilhar</strong> (quadrado com seta) na barra do Safari.</li>
                <li>Role até encontrar e toque em <strong>Adicionar à Tela de Início</strong> (Add to Home Screen).</li>
                <li>Toque em <strong>Adicionar</strong> no canto superior direito.</li>
              </ol>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="mt-5 w-full rounded-lg bg-[#3ea6d6] hover:bg-[#3495c2] py-2 text-xs font-semibold text-white transition"
              >
                Entendi
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
};
