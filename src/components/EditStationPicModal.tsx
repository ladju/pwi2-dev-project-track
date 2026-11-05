import React, { useState, useEffect } from 'react';
import { ProcessPIC, UserRoleSession } from '../types/factoryOutput';
import { canPerformAdminAction } from '../utils/footwearErpLogic';
import {
  X,
  UserCheck,
  ShieldCheck,
  Clock,
  Building2,
  Phone,
  AlertCircle,
  Pencil,
  Check,
  Lock,
} from 'lucide-react';

interface EditStationPicModalProps {
  isOpen: boolean;
  pic: ProcessPIC | null;
  currentUser: UserRoleSession;
  onClose: () => void;
  onSave: (updatedPIC: ProcessPIC) => void;
}

const QUICK_SHIFT_OPTIONS = [
  '07:30 - 16:30 WIB (Regular)',
  '07:30 - 21:30 WIB (OT Extended)',
  '08:00 - 17:00 WIB (Standard)',
  '06:00 - 14:00 WIB (Shift 1)',
  '14:00 - 22:00 WIB (Shift 2)',
];

export const EditStationPicModal: React.FC<EditStationPicModalProps> = ({
  isOpen,
  pic,
  currentUser,
  onClose,
  onSave,
}) => {
  const isAdmin = canPerformAdminAction(currentUser);

  const [picName, setPicName] = useState('');
  const [badgeId, setBadgeId] = useState('');
  const [department, setDepartment] = useState('');
  const [shiftHours, setShiftHours] = useState('');
  const [phoneExt, setPhoneExt] = useState('');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    if (pic) {
      setPicName(pic.picName || '');
      setBadgeId(pic.badgeId || '');
      setDepartment(pic.department || '');
      setShiftHours(pic.shiftHours || '07:30 - 16:30 WIB');
      setPhoneExt(pic.phoneExt || 'Ext. 4101');
      setErrorMessage(null);
    }
  }, [pic, isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen || !pic) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    if (!isAdmin) {
      setErrorMessage('Action blocked: Only Super Admin can reassign Station PICs.');
      return;
    }

    if (!picName.trim()) {
      setErrorMessage('PIC Full Name is required.');
      return;
    }

    if (!badgeId.trim()) {
      setErrorMessage('Employee Badge ID is required.');
      return;
    }

    const updated: ProcessPIC = {
      ...pic,
      picName: picName.trim(),
      badgeId: badgeId.trim().toUpperCase(),
      department: department.trim() || pic.department,
      shiftHours: shiftHours.trim() || pic.shiftHours,
      phoneExt: phoneExt.trim() || pic.phoneExt,
    };

    onSave(updated);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-xs animate-in fade-in duration-150"
      role="dialog"
      aria-modal="true"
      aria-labelledby="edit-station-pic-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg bg-[var(--ground)] text-[var(--ink)] border border-[var(--line)] rounded-xl shadow-2xl flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="p-4 sm:p-5 border-b border-[var(--line)] flex items-center justify-between bg-[var(--surface)]">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-[var(--accent)]/15 text-[var(--accent)] flex items-center justify-center shrink-0">
              <Pencil className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="px-1.5 py-0.5 rounded text-[10px] font-mono font-bold uppercase bg-[var(--accent)] text-white">
                  Step 0{pic.stepNumber}
                </span>
                <span className="text-xs font-mono font-semibold text-[var(--muted)]">
                  Station PIC Assignment
                </span>
              </div>
              <h3 id="edit-station-pic-title" className="text-base font-bold text-[var(--ink)] mt-0.5">
                Edit PIC: {pic.processName}
              </h3>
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

        {/* Modal Form */}
        <form onSubmit={handleSubmit} className="p-5 sm:p-6 space-y-4 overflow-y-auto max-h-[75vh]">
          {/* Admin Role Status Alert */}
          {!isAdmin ? (
            <div className="p-3 rounded-lg bg-amber-500/15 border border-amber-500/30 text-amber-700 dark:text-amber-300 text-xs font-mono flex items-start gap-2">
              <Lock className="w-4 h-4 shrink-0 mt-0.5" />
              <div>
                <strong className="block font-bold">Admin Permission Required</strong>
                <span>
                  You are currently signed in as {currentUser.name} ({currentUser.title}). Reassigning
                  station PICs requires the Super Admin role.
                </span>
              </div>
            </div>
          ) : (
            <div className="p-2.5 rounded-lg bg-emerald-500/10 border border-emerald-500/25 text-emerald-700 dark:text-emerald-300 text-xs font-mono flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 shrink-0 text-emerald-500" />
              <span>
                Authorized as <strong>{currentUser.name}</strong> (Super Admin)
              </span>
            </div>
          )}

          {errorMessage && (
            <div className="p-3 rounded-lg bg-rose-500/15 border border-rose-500/30 text-rose-700 dark:text-rose-300 text-xs font-mono flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{errorMessage}</span>
            </div>
          )}

          {/* PIC Full Name */}
          <div>
            <label htmlFor="pic-fullname" className="block text-xs font-mono font-semibold text-[var(--ink)] mb-1.5 flex items-center gap-1.5">
              <UserCheck className="w-3.5 h-3.5 text-[var(--accent)]" />
              <span>Person-In-Charge (PIC) Full Name *</span>
            </label>
            <input
              id="pic-fullname"
              type="text"
              required
              disabled={!isAdmin}
              value={picName}
              onChange={(e) => setPicName(e.target.value)}
              placeholder="e.g. Bambang Triyono"
              className="w-full min-h-[38px] px-3 py-2 text-xs font-mono rounded-lg border border-[var(--line)] bg-[var(--surface)] text-[var(--ink)] placeholder:text-[var(--muted)] focus:outline-none focus:border-[var(--accent)] disabled:opacity-60"
            />
          </div>

          {/* Employee Badge ID & Extension */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="pic-badge-id" className="block text-xs font-mono font-semibold text-[var(--ink)] mb-1.5">
                Employee Badge ID *
              </label>
              <input
                id="pic-badge-id"
                type="text"
                required
                disabled={!isAdmin}
                value={badgeId}
                onChange={(e) => setBadgeId(e.target.value)}
                placeholder="e.g. PIC-MS-01"
                className="w-full min-h-[38px] px-3 py-2 text-xs font-mono uppercase rounded-lg border border-[var(--line)] bg-[var(--surface)] text-[var(--ink)] placeholder:text-[var(--muted)] focus:outline-none focus:border-[var(--accent)] disabled:opacity-60"
              />
            </div>
            <div>
              <label htmlFor="pic-phone-ext" className="block text-xs font-mono font-semibold text-[var(--ink)] mb-1.5 flex items-center gap-1.5">
                <Phone className="w-3.5 h-3.5 text-[var(--accent)]" />
                <span>Intercom / Phone Ext</span>
              </label>
              <input
                id="pic-phone-ext"
                type="text"
                disabled={!isAdmin}
                value={phoneExt}
                onChange={(e) => setPhoneExt(e.target.value)}
                placeholder="e.g. Ext. 4101"
                className="w-full min-h-[38px] px-3 py-2 text-xs font-mono rounded-lg border border-[var(--line)] bg-[var(--surface)] text-[var(--ink)] placeholder:text-[var(--muted)] focus:outline-none focus:border-[var(--accent)] disabled:opacity-60"
              />
            </div>
          </div>

          {/* Department / Workshop Area */}
          <div>
            <label htmlFor="pic-dept" className="block text-xs font-mono font-semibold text-[var(--ink)] mb-1.5 flex items-center gap-1.5">
              <Building2 className="w-3.5 h-3.5 text-[var(--accent)]" />
              <span>Department / Cell Designation</span>
            </label>
            <input
              id="pic-dept"
              type="text"
              disabled={!isAdmin}
              value={department}
              onChange={(e) => setDepartment(e.target.value)}
              placeholder="e.g. Raw Material Prep & Setting Bay"
              className="w-full min-h-[38px] px-3 py-2 text-xs font-mono rounded-lg border border-[var(--line)] bg-[var(--surface)] text-[var(--ink)] placeholder:text-[var(--muted)] focus:outline-none focus:border-[var(--accent)] disabled:opacity-60"
            />
          </div>

          {/* Shift Hours & Quick Presets */}
          <div>
            <label htmlFor="pic-shift" className="block text-xs font-mono font-semibold text-[var(--ink)] mb-1.5 flex items-center gap-1.5">
              <Clock className="w-3.5 h-3.5 text-[var(--accent)]" />
              <span>Operational Shift Hours (WIB)</span>
            </label>
            <input
              id="pic-shift"
              type="text"
              disabled={!isAdmin}
              value={shiftHours}
              onChange={(e) => setShiftHours(e.target.value)}
              placeholder="e.g. 07:30 - 16:30 WIB"
              className="w-full min-h-[38px] px-3 py-2 text-xs font-mono rounded-lg border border-[var(--line)] bg-[var(--surface)] text-[var(--ink)] placeholder:text-[var(--muted)] focus:outline-none focus:border-[var(--accent)] disabled:opacity-60"
            />

            {/* Quick Shift Presets */}
            {isAdmin && (
              <div className="mt-2 flex flex-wrap gap-1.5">
                <span className="text-[10px] font-mono text-[var(--muted)] py-0.5">Presets:</span>
                {QUICK_SHIFT_OPTIONS.map((opt) => (
                  <button
                    key={opt}
                    type="button"
                    onClick={() => setShiftHours(opt)}
                    className="px-2 py-0.5 rounded text-[10px] font-mono border border-[var(--line)] bg-[var(--surface-elevated)] hover:border-[var(--accent)] text-[var(--ink)] transition-colors cursor-pointer"
                  >
                    {opt.split(' ')[0]}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Footer Actions */}
          <div className="pt-4 border-t border-[var(--line)] flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[38px] px-4 py-2 rounded-lg border border-[var(--line)] text-xs font-mono font-bold text-[var(--ink)] hover:bg-[var(--surface-elevated)] transition-colors cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={!isAdmin}
              className="min-h-[38px] px-5 py-2 rounded-lg bg-[var(--accent)] text-white text-xs font-mono font-bold hover:opacity-90 disabled:opacity-50 transition-opacity cursor-pointer inline-flex items-center gap-1.5 shadow-xs"
            >
              <Check className="w-4 h-4" />
              <span>Save PIC Assignment</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
