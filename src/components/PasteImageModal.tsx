import React, { useState, useEffect, useRef } from 'react';
import { FootwearProject } from '../types/footwear';
import {
  extractImageFromPasteEvent,
  processImageFileToDataUrl,
  readImageFromSystemClipboard,
} from '../utils/imagePasteHelper';
import {
  Camera,
  Clipboard,
  Upload,
  Link,
  Check,
  X,
  Image as ImageIcon,
  AlertCircle,
} from 'lucide-react';

interface PasteImageModalProps {
  isOpen: boolean;
  project: FootwearProject | null;
  onClose: () => void;
  onSaveImage: (projectId: string, imageUrl: string) => void;
}

export const PasteImageModal: React.FC<PasteImageModalProps> = ({
  isOpen,
  project,
  onClose,
  onSaveImage,
}) => {
  const [previewUrl, setPreviewUrl] = useState<string>('');
  const [urlInput, setUrlInput] = useState<string>('');
  const [isDragging, setIsDragging] = useState(false);
  const [statusMessage, setStatusMessage] = useState<{ text: string; type: 'success' | 'error' | 'info' } | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (project) {
      setPreviewUrl(project.heroImage || '');
      setUrlInput('');
      setStatusMessage(null);
    }
  }, [project, isOpen]);

  // Global paste handler when modal is open
  useEffect(() => {
    if (!isOpen) return;

    const handleWindowPaste = async (e: ClipboardEvent) => {
      // Don't intercept if user is typing into text input
      const target = e.target as HTMLElement;
      if (target && target.tagName === 'INPUT' && (target as HTMLInputElement).type === 'text') {
        return;
      }

      const imageUrl = await extractImageFromPasteEvent(e);
      if (imageUrl) {
        setPreviewUrl(imageUrl);
        setStatusMessage({ text: 'Image pasted from clipboard!', type: 'success' });
      }
    };

    window.addEventListener('paste', handleWindowPaste);
    return () => window.removeEventListener('paste', handleWindowPaste);
  }, [isOpen]);

  if (!isOpen || !project) return null;

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const file = e.target.files[0];
      const dataUrl = await processImageFileToDataUrl(file);
      if (dataUrl) {
        setPreviewUrl(dataUrl);
        setStatusMessage({ text: `Loaded file: ${file.name}`, type: 'success' });
      }
    }
  };

  const handleDrop = async (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);

    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      const file = e.dataTransfer.files[0];
      if (file.type.startsWith('image/')) {
        const dataUrl = await processImageFileToDataUrl(file);
        if (dataUrl) {
          setPreviewUrl(dataUrl);
          setStatusMessage({ text: `Dropped file: ${file.name}`, type: 'success' });
        }
      } else {
        setStatusMessage({ text: 'Please drop an image file (PNG, JPG, WebP).', type: 'error' });
      }
    }
  };

  const handlePasteFromClipboardButton = async () => {
    setStatusMessage({ text: 'Reading clipboard...', type: 'info' });
    const img = await readImageFromSystemClipboard();
    if (img) {
      setPreviewUrl(img);
      setStatusMessage({ text: 'Image pasted from clipboard!', type: 'success' });
    } else {
      setStatusMessage({
        text: 'No image found on clipboard. Copy an image first, then press Ctrl+V here.',
        type: 'error',
      });
    }
  };

  const handleApplyUrl = () => {
    if (!urlInput.trim()) return;
    setPreviewUrl(urlInput.trim());
    setStatusMessage({ text: 'Image URL applied.', type: 'success' });
  };

  const handleSave = () => {
    if (previewUrl && project) {
      onSaveImage(project.id, previewUrl);
      onClose();
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-xs animate-in fade-in duration-150"
      role="dialog"
      aria-modal="true"
      aria-labelledby="paste-modal-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-xl bg-[var(--ground)] text-[var(--ink)] border border-[var(--line)] rounded-xl shadow-2xl flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="p-4 sm:p-5 border-b border-[var(--line)] flex items-center justify-between bg-[var(--surface)]">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-[var(--accent)]/15 text-[var(--accent)] flex items-center justify-center">
              <Camera className="w-5 h-5" />
            </div>
            <div>
              <h3 id="paste-modal-title" className="text-base font-bold text-[var(--ink)]">
                Update Shoe Image: {project.name}
              </h3>
              <p className="text-xs font-mono text-[var(--muted)]">
                {project.productSequenceId ? `${project.productSequenceId} · ` : ''}
                {project.project || project.colorwayName}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="p-1.5 rounded-md text-[var(--muted)] hover:text-[var(--ink)] hover:bg-[var(--surface-elevated)] transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Modal Body */}
        <div className="p-5 sm:p-6 space-y-5 overflow-y-auto max-h-[75vh]">
          {/* Main Dropzone / Paste Area */}
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setIsDragging(true);
            }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={handleDrop}
            className={`border-2 border-dashed rounded-xl p-6 text-center transition-all cursor-pointer relative ${
              isDragging
                ? 'border-[var(--accent)] bg-[var(--accent)]/10'
                : 'border-[var(--line)] bg-[var(--surface)] hover:border-[var(--accent)]/60'
            }`}
            onClick={() => fileInputRef.current?.click()}
          >
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={handleFileChange}
            />

            <div className="flex flex-col items-center justify-center gap-2">
              <div className="w-12 h-12 rounded-full bg-[var(--ground)] border border-[var(--line)] flex items-center justify-center text-[var(--accent)] shadow-xs">
                <Clipboard className="w-6 h-6" />
              </div>
              <p className="text-sm font-bold text-[var(--ink)] mt-1">
                Press <kbd className="px-2 py-0.5 rounded bg-[var(--surface-elevated)] text-[var(--ink)] font-mono text-xs border border-[var(--line)]">Ctrl + V</kbd> to Paste Image
              </p>
              <p className="text-xs text-[var(--muted)]">
                or drag &amp; drop an image here, or click to browse files
              </p>
              <span className="text-[10px] font-mono uppercase tracking-wider text-[var(--muted)] mt-1">
                PNG, JPG, WebP supported
              </span>
            </div>
          </div>

          {/* Quick Action Buttons */}
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handlePasteFromClipboardButton}
              className="min-h-[38px] flex-1 inline-flex items-center justify-center gap-2 px-3 py-1.5 rounded-lg border border-[var(--line)] bg-[var(--surface)] text-xs font-mono font-bold text-[var(--ink)] hover:border-[var(--accent)] transition-colors cursor-pointer"
            >
              <Clipboard className="w-4 h-4 text-[var(--accent)]" />
              <span>Paste from Clipboard</span>
            </button>

            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="min-h-[38px] flex-1 inline-flex items-center justify-center gap-2 px-3 py-1.5 rounded-lg border border-[var(--line)] bg-[var(--surface)] text-xs font-mono font-bold text-[var(--ink)] hover:border-[var(--accent)] transition-colors cursor-pointer"
            >
              <Upload className="w-4 h-4 text-emerald-500" />
              <span>Upload Local File</span>
            </button>
          </div>

          {/* Paste Image URL Input */}
          <div className="rounded-lg border border-[var(--line)] bg-[var(--surface)] p-3">
            <label className="block text-[11px] font-mono text-[var(--muted)] mb-1.5 flex items-center gap-1.5">
              <Link className="w-3.5 h-3.5 text-[var(--accent)]" />
              <span>Or paste Image URL</span>
            </label>
            <div className="flex items-center gap-2">
              <input
                type="text"
                value={urlInput}
                onChange={(e) => setUrlInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleApplyUrl();
                  }
                }}
                placeholder="https://example.com/shoe.jpg"
                className="flex-1 min-h-[36px] px-3 py-1.5 text-xs font-mono rounded border border-[var(--line)] bg-[var(--ground)] text-[var(--ink)] placeholder:text-[var(--muted)] focus:outline-none focus:border-[var(--accent)]"
              />
              <button
                type="button"
                onClick={handleApplyUrl}
                disabled={!urlInput.trim()}
                className="min-h-[36px] px-3 py-1.5 rounded bg-[var(--surface-elevated)] border border-[var(--line)] text-xs font-mono font-bold text-[var(--ink)] hover:border-[var(--accent)] disabled:opacity-50 transition-colors cursor-pointer"
              >
                Apply URL
              </button>
            </div>
          </div>

          {/* Status Message */}
          {statusMessage && (
            <div
              className={`p-2.5 rounded-lg text-xs font-mono flex items-center gap-2 ${
                statusMessage.type === 'success'
                  ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30'
                  : statusMessage.type === 'error'
                  ? 'bg-rose-500/15 text-rose-700 dark:text-rose-300 border border-rose-500/30'
                  : 'bg-sky-500/15 text-sky-700 dark:text-sky-300 border border-sky-500/30'
              }`}
            >
              {statusMessage.type === 'success' ? (
                <Check className="w-4 h-4 shrink-0" />
              ) : (
                <AlertCircle className="w-4 h-4 shrink-0" />
              )}
              <span>{statusMessage.text}</span>
            </div>
          )}

          {/* Live Preview */}
          {previewUrl && (
            <div>
              <div className="text-[11px] font-mono uppercase tracking-wider text-[var(--muted)] mb-1.5">
                Shoe Image Preview
              </div>
              <div className="relative rounded-lg border border-[var(--line)] bg-[var(--surface)] overflow-hidden aspect-video max-h-56 flex items-center justify-center">
                <img
                  src={previewUrl}
                  alt={`${project.name} preview`}
                  className="w-full h-full object-contain"
                  onError={() => {
                    setStatusMessage({
                      text: 'Unable to load image from preview URL.',
                      type: 'error',
                    });
                  }}
                />
              </div>
            </div>
          )}
        </div>

        {/* Modal Footer */}
        <div className="p-4 border-t border-[var(--line)] bg-[var(--surface)] flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[38px] px-4 py-1.5 rounded-lg border border-[var(--line)] text-xs font-mono font-bold text-[var(--ink)] hover:bg-[var(--surface-elevated)] transition-colors cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleSave}
            disabled={!previewUrl || previewUrl === project.heroImage}
            className="min-h-[38px] px-5 py-1.5 rounded-lg bg-[var(--accent)] text-white text-xs font-mono font-bold hover:opacity-90 disabled:opacity-50 transition-opacity cursor-pointer shadow-xs"
          >
            Save Shoe Image
          </button>
        </div>
      </div>
    </div>
  );
};
