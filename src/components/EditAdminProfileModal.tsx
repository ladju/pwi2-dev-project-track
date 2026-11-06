import React, { useState, useEffect } from 'react';
import { UserRoleSession } from '../types/factoryOutput';
import {
  X,
  ShieldCheck,
  User,
  BadgeCheck,
  Building,
  KeyRound,
  Check,
  RotateCcw,
  Sparkles,
  Lock,
} from 'lucide-react';

export interface AdminProfileData {
  name: string;
  badgeId: string;
  title: string;
  department?: string;
}

interface EditAdminProfileModalProps {
  isOpen: boolean;
  currentUser: UserRoleSession;
  adminProfile: AdminProfileData;
  onClose: () => void;
  onSave: (updatedProfile: AdminProfileData) => void;
  lang?: 'en' | 'id';
  theme?: 'dark' | 'light';
}

const DEFAULT_ADMIN_NAME = 'Rizky Pratama';
const DEFAULT_ADMIN_BADGE = 'ADM-001';
const DEFAULT_ADMIN_TITLE = 'Super Admin';
const DEFAULT_ADMIN_DEPT = 'Commercialization & Development Engineering';

export const EditAdminProfileModal: React.FC<EditAdminProfileModalProps> = ({
  isOpen,
  currentUser,
  adminProfile,
  onClose,
  onSave,
  lang = 'en',
  theme = 'dark',
}) => {
  const isLight = theme === 'light';
  const isAdmin = currentUser.role === 'admin';

  const [name, setName] = useState(adminProfile.name || DEFAULT_ADMIN_NAME);
  const [badgeId, setBadgeId] = useState(adminProfile.badgeId || DEFAULT_ADMIN_BADGE);
  const [title, setTitle] = useState(adminProfile.title || DEFAULT_ADMIN_TITLE);
  const [department, setDepartment] = useState(adminProfile.department || DEFAULT_ADMIN_DEPT);
  const [savedToast, setSavedToast] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setName(adminProfile.name || DEFAULT_ADMIN_NAME);
      setBadgeId(adminProfile.badgeId || DEFAULT_ADMIN_BADGE);
      setTitle(adminProfile.title || DEFAULT_ADMIN_TITLE);
      setDepartment(adminProfile.department || DEFAULT_ADMIN_DEPT);
      setSavedToast(false);
    }
  }, [isOpen, adminProfile]);

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAdmin) return;
    if (!name.trim()) return;

    onSave({
      name: name.trim(),
      badgeId: badgeId.trim().toUpperCase() || DEFAULT_ADMIN_BADGE,
      title: title.trim() || DEFAULT_ADMIN_TITLE,
      department: department.trim() || DEFAULT_ADMIN_DEPT,
    });

    setSavedToast(true);
    setTimeout(() => {
      onClose();
    }, 450);
  };

  const handleResetDefaults = () => {
    setName(DEFAULT_ADMIN_NAME);
    setBadgeId(DEFAULT_ADMIN_BADGE);
    setTitle(DEFAULT_ADMIN_TITLE);
    setDepartment(DEFAULT_ADMIN_DEPT);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-xs animate-in fade-in duration-150"
      role="dialog"
      aria-modal="true"
      aria-labelledby="edit-admin-profile-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md bg-[var(--ground)] text-[var(--ink)] border border-[var(--line)] rounded-2xl shadow-2xl flex flex-col overflow-hidden animate-in zoom-in-95 duration-150"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="p-4 sm:p-5 border-b border-[var(--line)] flex items-center justify-between bg-[var(--surface)]">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-amber-500/15 border border-amber-500/30 text-amber-500 flex items-center justify-center shrink-0">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-1.5">
                <span className="px-1.5 py-0.5 rounded text-[10px] font-mono font-bold uppercase bg-amber-500 text-slate-950">
                  {lang === 'id' ? 'Profil Admin' : 'Admin Profile'}
                </span>
                <span className="text-xs font-mono font-semibold text-[var(--muted)]">
                  {lang === 'id' ? 'Akses Super Admin' : 'Super Admin Access'}
                </span>
              </div>
              <h3 id="edit-admin-profile-title" className="text-base font-bold text-[var(--ink)] mt-0.5">
                {lang === 'id' ? 'Edit Profil Administrator' : 'Edit Administrator Profile'}
              </h3>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={lang === 'id' ? 'Tutup modal' : 'Close modal'}
            className="p-1.5 rounded-lg text-[var(--muted)] hover:text-[var(--ink)] hover:bg-[var(--surface-elevated)] transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="p-4 sm:p-5 space-y-4">
          {!isAdmin ? (
            <div className="p-3.5 rounded-lg bg-rose-500/10 border border-rose-500/20 text-rose-300 text-xs flex items-start gap-2.5">
              <Lock className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
              <div>
                <span className="font-bold block">
                  {lang === 'id' ? 'Hanya Super Admin' : 'Super Admin Only'}
                </span>
                <span className="text-[11px] text-rose-300/80">
                  {lang === 'id'
                    ? 'Anda sedang masuk sebagai Process PIC. Beralih ke peran Super Admin untuk mengubah identitas admin.'
                    : 'You are currently signed in as a Process PIC. Switch to Super Admin to edit administrator details.'}
                </span>
              </div>
            </div>
          ) : (
            <div className="p-2.5 rounded-lg bg-amber-500/10 border border-amber-500/20 text-amber-300 text-xs flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Sparkles className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                <span className="text-[11px]">
                  {lang === 'id'
                    ? 'Perubahan nama akan tersimpan di peramban dan langsung muncul di semua audit log.'
                    : 'Changes are saved locally and immediately sync across header, audit logs and handoffs.'}
                </span>
              </div>
            </div>
          )}

          {/* Full Name */}
          <div>
            <label htmlFor="admin-full-name" className="block text-xs font-mono font-bold text-[var(--ink)] mb-1.5">
              <span className="flex items-center gap-1.5">
                <User className="w-3.5 h-3.5 text-amber-500" />
                {lang === 'id' ? 'Nama Lengkap Administrator:' : 'Administrator Full Name:'}
              </span>
            </label>
            <input
              id="admin-full-name"
              type="text"
              required
              disabled={!isAdmin}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Rizky Pratama"
              className="w-full px-3 py-2 rounded-lg bg-[var(--surface)] border border-[var(--line)] text-xs text-[var(--ink)] placeholder-[var(--muted)] font-medium focus:outline-none focus:border-amber-500 focus:ring-1 focus:ring-amber-500 disabled:opacity-50"
            />
          </div>

          {/* Badge ID & Role Title Row */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="admin-badge-id" className="block text-xs font-mono font-bold text-[var(--ink)] mb-1.5">
                <span className="flex items-center gap-1.5">
                  <BadgeCheck className="w-3.5 h-3.5 text-amber-500" />
                  {lang === 'id' ? 'ID Lencana (Badge):' : 'Badge / Employee ID:'}
                </span>
              </label>
              <input
                id="admin-badge-id"
                type="text"
                required
                disabled={!isAdmin}
                value={badgeId}
                onChange={(e) => setBadgeId(e.target.value.toUpperCase())}
                placeholder="ADM-001"
                className="w-full px-3 py-2 rounded-lg bg-[var(--surface)] border border-[var(--line)] text-xs font-mono text-[var(--ink)] uppercase focus:outline-none focus:border-amber-500 focus:ring-1 focus:ring-amber-500 disabled:opacity-50"
              />
            </div>

            <div>
              <label htmlFor="admin-title" className="block text-xs font-mono font-bold text-[var(--ink)] mb-1.5">
                <span className="flex items-center gap-1.5">
                  <KeyRound className="w-3.5 h-3.5 text-amber-500" />
                  {lang === 'id' ? 'Gelar Jabatan:' : 'Role Title:'}
                </span>
              </label>
              <input
                id="admin-title"
                type="text"
                required
                disabled={!isAdmin}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Super Admin"
                className="w-full px-3 py-2 rounded-lg bg-[var(--surface)] border border-[var(--line)] text-xs text-[var(--ink)] focus:outline-none focus:border-amber-500 focus:ring-1 focus:ring-amber-500 disabled:opacity-50"
              />
            </div>
          </div>

          {/* Department */}
          <div>
            <label htmlFor="admin-department" className="block text-xs font-mono font-bold text-[var(--ink)] mb-1.5">
              <span className="flex items-center gap-1.5">
                <Building className="w-3.5 h-3.5 text-amber-500" />
                {lang === 'id' ? 'Departemen / Divisi:' : 'Department / Division:'}
              </span>
            </label>
            <input
              id="admin-department"
              type="text"
              disabled={!isAdmin}
              value={department}
              onChange={(e) => setDepartment(e.target.value)}
              placeholder="Commercialization & Development Engineering"
              className="w-full px-3 py-2 rounded-lg bg-[var(--surface)] border border-[var(--line)] text-xs text-[var(--ink)] focus:outline-none focus:border-amber-500 focus:ring-1 focus:ring-amber-500 disabled:opacity-50"
            />
          </div>

          {/* Action Footer */}
          <div className="pt-3 border-t border-[var(--line)] flex items-center justify-between gap-2">
            <button
              type="button"
              disabled={!isAdmin}
              onClick={handleResetDefaults}
              className="px-2.5 py-1.5 rounded-lg text-xs font-mono text-[var(--muted)] hover:text-[var(--ink)] hover:bg-[var(--surface)] transition-colors flex items-center gap-1.5 cursor-pointer disabled:opacity-40"
            >
              <RotateCcw className="w-3 h-3" />
              <span>{lang === 'id' ? 'Reset Default' : 'Reset Default'}</span>
            </button>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                className="px-3.5 py-1.5 rounded-lg border border-[var(--line)] text-xs font-mono font-medium text-[var(--ink)] hover:bg-[var(--surface)] transition-colors cursor-pointer"
              >
                {lang === 'id' ? 'Batal' : 'Cancel'}
              </button>

              <button
                type="submit"
                disabled={!isAdmin || !name.trim()}
                className="px-4 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-mono font-bold flex items-center gap-1.5 shadow-sm transition-all cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {savedToast ? (
                  <>
                    <Check className="w-3.5 h-3.5" />
                    <span>{lang === 'id' ? 'Tersimpan!' : 'Saved!'}</span>
                  </>
                ) : (
                  <>
                    <Check className="w-3.5 h-3.5" />
                    <span>{lang === 'id' ? 'Simpan Nama' : 'Save Name'}</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};
