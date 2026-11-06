import React, { useState, useEffect } from 'react';
import QRCode from 'qrcode';
import { 
  X, 
  QrCode, 
  Smartphone, 
  ShieldCheck, 
  Eye, 
  Copy, 
  Check, 
  Wifi, 
  ExternalLink,
  Laptop
} from 'lucide-react';
import { Language, ThemeMode } from '../utils/i18n';

interface ConnectMobileModalProps {
  isOpen: boolean;
  onClose: () => void;
  lang?: Language;
  theme?: ThemeMode;
}

export const ConnectMobileModal: React.FC<ConnectMobileModalProps> = ({
  isOpen,
  onClose,
  lang = 'en',
  theme = 'dark',
}) => {
  const [activeTab, setActiveTab] = useState<'auditor' | 'admin'>('auditor');
  const [hostIp, setHostIp] = useState<string>('10.102.33.68');
  const [auditorQrUrl, setAuditorQrUrl] = useState<string>('');
  const [adminQrUrl, setAdminQrUrl] = useState<string>('');
  const [copiedLink, setCopiedLink] = useState<string | null>(null);

  const isLight = theme === 'light';

  useEffect(() => {
    if (typeof window !== 'undefined') {
      const currentHost = window.location.hostname;
      if (currentHost && currentHost !== 'localhost' && currentHost !== '127.0.0.1') {
        setHostIp(currentHost);
      }
    }
  }, []);

  const auditorFullUrl = `http://${hostIp}:3000/?mode=readonly`;
  const adminFullUrl = `http://${hostIp}:3000/`;

  useEffect(() => {
    QRCode.toDataURL(auditorFullUrl, {
      margin: 1,
      width: 240,
      color: {
        dark: '#0369a1',
        light: '#ffffff',
      },
    })
      .then(setAuditorQrUrl)
      .catch((err) => console.error('Failed to generate auditor QR code:', err));

    QRCode.toDataURL(adminFullUrl, {
      margin: 1,
      width: 240,
      color: {
        dark: '#047857',
        light: '#ffffff',
      },
    })
      .then(setAdminQrUrl)
      .catch((err) => console.error('Failed to generate admin QR code:', err));
  }, [auditorFullUrl, adminFullUrl]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    if (isOpen) {
      window.addEventListener('keydown', handleKeyDown);
    }
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const handleCopy = (url: string, type: string) => {
    navigator.clipboard.writeText(url).then(() => {
      setCopiedLink(type);
      setTimeout(() => setCopiedLink(null), 2000);
    });
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="connect-mobile-modal-title"
      className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto"
      onClick={onClose}
    >
      <div
        className={`w-full max-w-md rounded-2xl border p-6 shadow-2xl transition-all ${
          isLight
            ? 'bg-white border-slate-200 text-slate-900'
            : 'bg-slate-900 border-slate-800 text-white'
        }`}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between pb-4 border-b border-slate-800/60">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-sky-500/10 text-sky-400 border border-sky-500/20">
              <QrCode className="w-5 h-5" />
            </div>
            <div>
              <h2 id="connect-mobile-modal-title" className="text-base font-bold">
                {lang === 'id' ? 'Sambungkan Tablet & HP' : 'Connect Tablet & Phone'}
              </h2>
              <p className={`text-xs ${isLight ? 'text-slate-500' : 'text-slate-400'}`}>
                {lang === 'id' ? 'Pindai kode QR melalui Wi-Fi pabrik' : 'Scan QR code over factory Wi-Fi'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close QR Modal"
            className={`p-1.5 rounded-lg transition-colors cursor-pointer ${
              isLight ? 'hover:bg-slate-100 text-slate-400' : 'hover:bg-slate-800 text-slate-500'
            }`}
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Tab Switcher */}
        <div className="flex rounded-xl p-1 bg-slate-950/40 border border-slate-800/80 mt-4">
          <button
            type="button"
            onClick={() => setActiveTab('auditor')}
            className={`flex-1 py-2 text-xs font-bold rounded-lg flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
              activeTab === 'auditor'
                ? 'bg-sky-600 text-white shadow-xs'
                : isLight
                ? 'text-slate-600 hover:text-slate-900'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            <Eye className="w-3.5 h-3.5" />
            <span>Auditor (View Only)</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('admin')}
            className={`flex-1 py-2 text-xs font-bold rounded-lg flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
              activeTab === 'admin'
                ? 'bg-emerald-600 text-white shadow-xs'
                : isLight
                ? 'text-slate-600 hover:text-slate-900'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>Operator & Admin</span>
          </button>
        </div>

        {/* QR Code Presentation Box */}
        <div className="mt-4 flex flex-col items-center p-5 rounded-2xl border border-dashed border-slate-700/80 bg-slate-950/30">
          <div className="bg-white p-3 rounded-xl shadow-md border border-slate-200">
            {activeTab === 'auditor' ? (
              auditorQrUrl ? (
                <img src={auditorQrUrl} alt="Auditor View QR Code" className="w-48 h-48 block" />
              ) : (
                <div className="w-48 h-48 flex items-center justify-center text-xs text-slate-400">
                  Generating QR...
                </div>
              )
            ) : adminQrUrl ? (
              <img src={adminQrUrl} alt="Admin View QR Code" className="w-48 h-48 block" />
            ) : (
              <div className="w-48 h-48 flex items-center justify-center text-xs text-slate-400">
                Generating QR...
              </div>
            )}
          </div>

          <div className="mt-3 text-center space-y-1">
            <span
              className={`font-mono text-[11px] font-bold px-2 py-0.5 rounded ${
                activeTab === 'auditor'
                  ? 'bg-sky-500/20 text-sky-400 border border-sky-500/30'
                  : 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30'
              }`}
            >
              {activeTab === 'auditor' ? 'AUDITOR: NO PIN REQUIRED' : 'SUPER ADMIN PIN: 1234'}
            </span>
            <p className={`text-xs max-w-xs ${isLight ? 'text-slate-600' : 'text-slate-400'}`}>
              {activeTab === 'auditor'
                ? 'Direct locked view-only access with live multi-device auto-refresh.'
                : 'Full factory workstation and management access for station leads.'}
            </p>
          </div>
        </div>

        {/* Target URL with Copy Button */}
        <div className="mt-4 space-y-2">
          <div className="flex items-center justify-between text-xs font-mono font-bold text-slate-400">
            <span>Shareable URL:</span>
            <button
              type="button"
              onClick={() => handleCopy(activeTab === 'auditor' ? auditorFullUrl : adminFullUrl, activeTab)}
              className="flex items-center gap-1 text-sky-400 hover:text-sky-300 transition-colors cursor-pointer"
            >
              {copiedLink === activeTab ? (
                <>
                  <Check className="w-3.5 h-3.5 text-emerald-400" />
                  <span className="text-emerald-400">Copied!</span>
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5" />
                  <span>Copy Link</span>
                </>
              )}
            </button>
          </div>
          <div
            className={`p-2.5 rounded-xl border font-mono text-xs break-all select-all flex items-center justify-between ${
              isLight ? 'bg-slate-50 border-slate-200 text-slate-800' : 'bg-slate-950 border-slate-800 text-slate-200'
            }`}
          >
            <span>{activeTab === 'auditor' ? auditorFullUrl : adminFullUrl}</span>
          </div>
        </div>

        {/* Host IP Configuration Override */}
        <div className="mt-4 pt-3 border-t border-slate-800/60 flex items-center justify-between gap-3 text-xs">
          <div className="flex items-center gap-1.5 text-slate-400 font-mono">
            <Wifi className="w-3.5 h-3.5 text-emerald-400" />
            <span>Host IP:</span>
          </div>
          <input
            type="text"
            value={hostIp}
            onChange={(e) => setHostIp(e.target.value)}
            title="Active Factory Wi-Fi IPv4 Address"
            placeholder="10.102.33.68"
            className={`w-36 px-2 py-1 rounded-lg border font-mono text-xs outline-none focus:border-sky-500 text-center ${
              isLight ? 'bg-slate-50 border-slate-300 text-slate-900' : 'bg-slate-950 border-slate-700 text-white'
            }`}
          />
        </div>

        {/* Wi-Fi Prerequisite Notice */}
        <div className="mt-4 p-2.5 rounded-xl bg-amber-500/10 border border-amber-500/20 text-amber-300 text-[11px] leading-relaxed flex items-start gap-2">
          <Wifi className="w-4 h-4 shrink-0 mt-0.5 text-amber-400" />
          <span>
            <strong>Requirement:</strong> The scanning phone or tablet must be connected to the same factory Wi-Fi / LAN network.
          </span>
        </div>
      </div>
    </div>
  );
};
