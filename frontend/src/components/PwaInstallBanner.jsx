import React, { useState, useEffect } from 'react';
import { Download, Smartphone, X, Share } from 'lucide-react';

export default function PwaInstallBanner({ deferredPrompt, onInstall }) {
  const [dismissed, setDismissed] = useState(() => {
    try {
      return sessionStorage.getItem('agrishamba_pwa_dismissed') === '1';
    } catch {
      return false;
    }
  });
  const [isIosSafari, setIsIosSafari] = useState(false);

  useEffect(() => {
    try {
      const isNative = Boolean(window.Capacitor?.isNativePlatform?.());
      const isStandalone = window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true;
      if (isNative || isStandalone) {
        setDismissed(true);
        return;
      }
      const ua = window.navigator.userAgent || '';
      const ios = /iPad|iPhone|iPod/.test(ua) && !window.MSStream;
      const safari = /Safari/.test(ua) && !/CriOS|FxiOS/.test(ua);
      if (ios && safari) setIsIosSafari(true);
    } catch {
      // ignore
    }
  }, []);

  const handleDismiss = () => {
    setDismissed(true);
    try {
      sessionStorage.setItem('agrishamba_pwa_dismissed', '1');
    } catch {
      // ignore
    }
  };

  if (dismissed) return null;
  if (!deferredPrompt && !isIosSafari) return null;

  return (
    <div
      role="region"
      aria-label="Install AgriShamba App"
      className="fixed bottom-4 left-3 right-3 sm:left-auto sm:right-5 sm:max-w-sm z-50 bg-slate-900/95 backdrop-blur-xl text-white border border-emerald-500/35 rounded-2xl p-3.5 shadow-2xl shadow-emerald-950/50 flex items-center gap-3"
    >
      <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-emerald-400 to-teal-600 flex items-center justify-center shrink-0 shadow-md shadow-emerald-500/20">
        <Smartphone className="w-5 h-5 text-slate-950" />
      </div>

      <div className="flex-1 min-w-0">
        <div className="text-xs font-extrabold text-white truncate">Install AgriShamba App</div>
        {deferredPrompt ? (
          <p className="text-[11px] text-slate-300 leading-snug mt-0.5">
            Fast offline access, live order alerts &amp; 1-tap launch.
          </p>
        ) : (
          <p className="text-[11px] text-slate-300 leading-snug mt-0.5 flex items-center gap-1 flex-wrap">
            Tap <Share className="w-3 h-3 text-emerald-400 inline" /> then <strong>Add to Home Screen</strong>.
          </p>
        )}
      </div>

      {deferredPrompt && (
        <button
          type="button"
          onClick={onInstall}
          className="inline-flex items-center gap-1 px-3 py-2 rounded-xl bg-emerald-400 hover:bg-emerald-300 text-slate-950 text-xs font-extrabold shrink-0 transition"
        >
          <Download className="w-3.5 h-3.5" />
          Install
        </button>
      )}

      <button
        type="button"
        onClick={handleDismiss}
        aria-label="Dismiss install banner"
        className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 shrink-0 transition"
      >
        <X className="w-4 h-4" />
      </button>
    </div>
  );
}
