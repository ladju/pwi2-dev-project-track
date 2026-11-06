import React, { useState, useMemo } from 'react';
import { FootwearProject } from '../types/footwear';
import {
  ProcessOutputMetric,
  ProcessPIC,
  UserRoleSession,
} from '../types/factoryOutput';
import {
  PROCESS_LABELS,
  getProjectProcessBreakdown,
  validateAdminPin,
} from '../utils/footwearErpLogic';
import { useLiveWibClock } from '../utils/dateUtils';
import { Language, ThemeMode, translations } from '../utils/i18n';
import {
  Layers,
  ShieldCheck,
  UserCheck,
  LogIn,
  Sun,
  Moon,
  Globe,
  ChevronDown,
  Lock,
  Eye,
  EyeOff,
  AlertCircle,
} from 'lucide-react';

interface LoginPortalProps {
  availableRoles: UserRoleSession[];
  processPICs: ProcessPIC[];
  processMetrics: ProcessOutputMetric[];
  projects: FootwearProject[];
  currentUserId: string;
  onLogin: (
    roleId: string,
    landingTab?: 'workshop_load' | 'control_tracker' | 'workstations' | 'performance'
  ) => void;
  lang?: Language;
  onToggleLanguage?: () => void;
  theme?: ThemeMode;
  onToggleTheme?: () => void;
}

export const LoginPortal: React.FC<LoginPortalProps> = ({
  availableRoles,
  processPICs,
  projects,
  currentUserId,
  onLogin,
  lang = 'en',
  onToggleLanguage,
  theme = 'dark',
  onToggleTheme,
}) => {
  const t = translations[lang];
  const isLight = theme === 'light';
  const wibClock = useLiveWibClock();

  const [selectedRoleId, setSelectedRoleId] = useState<string>(
    currentUserId || 'role-admin'
  );
  const [adminPin, setAdminPin] = useState<string>('');
  const [showPin, setShowPin] = useState<boolean>(false);
  const [pinError, setPinError] = useState<string | null>(null);

  const selectedRole = useMemo(
    () =>
      availableRoles.find((r) => r.id === selectedRoleId) || availableRoles[0],
    [availableRoles, selectedRoleId]
  );

  const selectedPicDetails = useMemo(() => {
    if (selectedRole.role !== 'process_pic' || !selectedRole.processKey)
      return null;
    return processPICs.find((p) => p.processKey === selectedRole.processKey);
  }, [selectedRole, processPICs]);

  const queueCountForSelectedPic = useMemo(() => {
    if (selectedRole.role !== 'process_pic' || !selectedRole.processKey)
      return projects.length;
    return projects.filter(
      (p) => getProjectProcessBreakdown(p)[selectedRole.processKey!].wipPairs > 0
    ).length;
  }, [projects, selectedRole]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (selectedRole.role === 'admin') {
      const check = validateAdminPin(adminPin, 'admin');
      if (!check.valid) {
        setPinError(
          lang === 'id'
            ? 'PIN Admin salah. Masukkan PIN Super Admin 4 digit (1234).'
            : check.error || 'Invalid Super Admin PIN. Please enter PIN 1234.'
        );
        return;
      }
    }
    setPinError(null);
    const defaultTab =
      selectedRole.role === 'admin' ? 'workshop_load' : 'workstations';
    onLogin(selectedRole.id, defaultTab);
  };

  return (
    <div
      className={`min-h-screen flex flex-col justify-between transition-colors ${
        isLight
          ? 'bg-slate-100 text-slate-900'
          : 'bg-slate-950 text-slate-100'
      }`}
    >
      {/* Clean Top Bar: Logo + WIB Clock + Language / Theme */}
      <header
        className={`border-b px-6 py-3 transition-colors ${
          isLight
            ? 'bg-white border-slate-200'
            : 'bg-slate-950/90 border-slate-800'
        }`}
      >
        <div className="max-w-5xl mx-auto flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div
              className={`w-8 h-8 rounded-lg flex items-center justify-center border ${
                isLight
                  ? 'bg-emerald-600 text-white border-emerald-600'
                  : 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30'
              }`}
            >
              <Layers className="w-4 h-4" />
            </div>
            <span
              className={`font-extrabold tracking-tight text-sm font-sans ${
                isLight ? 'text-slate-900' : 'text-white'
              }`}
            >
              PWI2 DEV ERP
            </span>
          </div>

          <div className="flex items-center gap-2">
            <div
              className={`flex items-center gap-2 px-2.5 py-1 rounded-lg border font-mono text-xs ${
                isLight
                  ? 'bg-slate-50 border-slate-200 text-slate-700'
                  : 'bg-slate-900 border-slate-800 text-slate-300'
              }`}
            >
              <span className="h-2 w-2 rounded-full bg-emerald-500"></span>
              <span>{wibClock.dateStr}</span>
              <span className="opacity-40">•</span>
              <span
                className={`font-bold ${
                  isLight ? 'text-emerald-700' : 'text-emerald-400'
                }`}
              >
                {wibClock.timeStr}
              </span>
            </div>

            {onToggleLanguage && (
              <button
                onClick={onToggleLanguage}
                type="button"
                aria-label="Toggle language between English and Indonesian"
                className={`flex items-center gap-1 px-2.5 py-1 rounded-lg border text-xs font-mono font-bold transition-all cursor-pointer ${
                  isLight
                    ? 'bg-white border-slate-200 text-slate-800 hover:bg-slate-50'
                    : 'bg-slate-900 border-slate-800 text-slate-200 hover:bg-slate-800'
                }`}
              >
                <Globe className="w-3.5 h-3.5 text-emerald-500" />
                <span>{lang.toUpperCase()}</span>
              </button>
            )}

            {onToggleTheme && (
              <button
                onClick={onToggleTheme}
                type="button"
                aria-label={
                  theme === 'dark'
                    ? 'Switch to Day Mode'
                    : 'Switch to Night Mode'
                }
                className={`flex items-center gap-1 px-2.5 py-1 rounded-lg border text-xs font-medium transition-all cursor-pointer ${
                  isLight
                    ? 'bg-white border-slate-200 text-slate-800 hover:bg-slate-50'
                    : 'bg-slate-900 border-slate-800 text-slate-200 hover:bg-slate-800'
                }`}
              >
                {theme === 'dark' ? (
                  <>
                    <Sun className="w-3.5 h-3.5 text-amber-400" />
                    <span className="hidden sm:inline text-[11px]">
                      {t.dayMode}
                    </span>
                  </>
                ) : (
                  <>
                    <Moon className="w-3.5 h-3.5 text-indigo-600" />
                    <span className="hidden sm:inline text-[11px]">
                      {t.nightMode}
                    </span>
                  </>
                )}
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Centered Single Login Box */}
      <main className="flex-1 flex items-center justify-center px-4 py-10">
        <div
          className={`w-full max-w-md rounded-2xl border p-7 sm:p-8 shadow-xl transition-all ${
            isLight
              ? 'bg-white border-slate-200 text-slate-900'
              : 'bg-slate-900 border-slate-800 text-white'
          }`}
        >
          {/* Card Header */}
          <div className="text-center mb-6">
            <div
              className={`w-12 h-12 rounded-2xl mx-auto mb-3 flex items-center justify-center border ${
                selectedRole.role === 'admin'
                  ? 'bg-amber-500/15 text-amber-400 border-amber-500/30'
                  : 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30'
              }`}
            >
              {selectedRole.role === 'admin' ? (
                <ShieldCheck className="w-6 h-6" />
              ) : (
                <UserCheck className="w-6 h-6" />
              )}
            </div>
            <h1 className="text-xl font-extrabold tracking-tight">
              {lang === 'id' ? 'Login Sistem ERP' : 'ERP System Sign In'}
            </h1>
            <p
              className={`text-xs mt-1 ${
                isLight ? 'text-slate-500' : 'text-slate-400'
              }`}
            >
              {lang === 'id'
                ? 'Pilih peran atau PIC proses dari menu dropdown di bawah'
                : 'Select your Role or Process PIC from the dropdown below'}
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-5">
            {/* Single Clean Dropdown */}
            <div>
              <label
                htmlFor="role-pic-dropdown"
                className={`block text-xs font-bold uppercase tracking-wider font-mono mb-2 ${
                  isLight ? 'text-slate-700' : 'text-slate-300'
                }`}
              >
                {lang === 'id'
                  ? 'Pilih Peran / PIC Proses'
                  : 'Select Role / Process PIC'}
              </label>
              <div className="relative">
                <select
                  id="role-pic-dropdown"
                  value={selectedRoleId}
                  onChange={(e) => {
                    setSelectedRoleId(e.target.value);
                    setPinError(null);
                  }}
                  className={`w-full appearance-none rounded-xl border px-3.5 py-3 pr-10 text-sm font-bold focus:outline-none focus:ring-2 transition-all cursor-pointer ${
                    isLight
                      ? 'bg-slate-50 border-slate-300 text-slate-900 focus:border-emerald-600 focus:ring-emerald-500/20'
                      : 'bg-slate-950 border-slate-700 text-white focus:border-emerald-500 focus:ring-emerald-500/20'
                  }`}
                >
                  <optgroup
                    label={
                      lang === 'id'
                        ? 'Administrator (Akses Penuh)'
                        : 'Administrator (Full Access)'
                    }
                  >
                    {availableRoles
                      .filter((r) => r.role === 'admin')
                      .map((r) => (
                        <option key={r.id} value={r.id}>
                          Super Admin: {r.name} ({r.badgeId})
                        </option>
                      ))}
                  </optgroup>
                  <optgroup
                    label={
                      lang === 'id'
                        ? 'PIC Proses Produksi (6 Proses)'
                        : 'Manufacturing Process PICs (6 Stages)'
                    }
                  >
                    {availableRoles
                      .filter((r) => r.role === 'process_pic')
                      .map((r) => (
                        <option key={r.id} value={r.id}>
                          {r.title}: {r.name} ({r.badgeId})
                        </option>
                      ))}
                  </optgroup>
                  <optgroup
                    label={
                      lang === 'id'
                        ? 'Akses Auditor / Tamu (Hanya Lihat)'
                        : 'Guest / Auditor Access (View Only)'
                    }
                  >
                    {availableRoles
                      .filter((r) => r.role === 'viewer')
                      .map((r) => (
                        <option key={r.id} value={r.id}>
                          {r.title}: {r.name} ({r.badgeId})
                        </option>
                      ))}
                  </optgroup>
                </select>
                <ChevronDown
                  className={`w-4 h-4 absolute right-3.5 top-3.5 pointer-events-none ${
                    isLight ? 'text-slate-500' : 'text-slate-400'
                  }`}
                />
              </div>
            </div>

            {/* Compact Summary Box for Selected Option */}
            <div
              className={`rounded-xl border p-3.5 text-xs space-y-1.5 ${
                selectedRole.role === 'admin'
                  ? isLight
                    ? 'bg-amber-50/70 border-amber-200 text-slate-800'
                    : 'bg-amber-950/20 border-amber-800/60 text-slate-200'
                  : selectedRole.role === 'viewer'
                  ? isLight
                    ? 'bg-sky-50/70 border-sky-200 text-slate-800'
                    : 'bg-sky-950/20 border-sky-800/60 text-slate-200'
                  : isLight
                  ? 'bg-emerald-50/70 border-emerald-200 text-slate-800'
                  : 'bg-emerald-950/20 border-emerald-800/60 text-slate-200'
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="font-bold text-sm">{selectedRole.name}</span>
                <span
                  className={`font-mono text-[11px] font-bold px-2 py-0.5 rounded ${
                    selectedRole.role === 'admin'
                      ? 'bg-amber-500/20 text-amber-400 border border-amber-500/30'
                      : selectedRole.role === 'viewer'
                      ? 'bg-sky-500/20 text-sky-400 border border-sky-500/30'
                      : 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30'
                  }`}
                >
                  {selectedRole.badgeId}
                </span>
              </div>

              {selectedRole.role === 'admin' ? (
                <p
                  className={`text-[11px] leading-relaxed ${
                    isLight ? 'text-slate-600' : 'text-slate-400'
                  }`}
                >
                  {lang === 'id'
                    ? 'Akses penuh: Dapat mengimpor Line Sheet (.xlsx), mengubah BOM, dan memindahkan proyek di semua 6 proses.'
                    : 'Full access: Import Line Sheets (.xlsx), edit BOM materials, and advance styles across all 6 processes.'}
                </p>
              ) : selectedRole.role === 'viewer' ? (
                <p
                  className={`text-[11px] leading-relaxed ${
                    isLight ? 'text-slate-600' : 'text-slate-400'
                  }`}
                >
                  {lang === 'id'
                    ? 'Akses hanya-lihat (Auditor / Tamu): Melihat beban workshop, jalur kritis, dan mencetak laporan audit PDF. Tidak dapat mengubah data atau melakukan serah-terima.'
                    : 'View-only access (Auditor / Guest): Inspect live workshop load, critical path alerts, BOM materials, and export PDF audit reports. Edits and station hand-offs are disabled.'}
                </p>
              ) : (
                <div
                  className={`text-[11px] space-y-0.5 ${
                    isLight ? 'text-slate-600' : 'text-slate-400'
                  }`}
                >
                  <p>
                    {lang === 'id' ? 'Wewenang Proses:' : 'Assigned Process:'}{' '}
                    <strong className={isLight ? 'text-slate-900' : 'text-white'}>
                      {selectedRole.processKey
                        ? PROCESS_LABELS[selectedRole.processKey]
                        : ''}
                    </strong>{' '}
                    ({queueCountForSelectedPic}{' '}
                    {lang === 'id' ? 'style dalam antrean' : 'styles in queue'})
                  </p>
                  {selectedPicDetails && (
                    <p className="font-mono text-[10px]">
                      {selectedPicDetails.department} •{' '}
                      {selectedPicDetails.shiftHours}
                    </p>
                  )}
                </div>
              )}
            </div>

            {/* Admin Security PIN Field (Required ONLY for Super Admin) */}
            {selectedRole.role === 'admin' && (
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <label
                    htmlFor="admin-pin-input"
                    className={`flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider font-mono ${
                      isLight ? 'text-slate-700' : 'text-slate-300'
                    }`}
                  >
                    <Lock className="w-3.5 h-3.5 text-amber-500" />
                    <span>
                      {lang === 'id' ? 'PIN Keamanan Admin' : 'Admin Security PIN'}
                    </span>
                  </label>
                  <span
                    className={`text-[11px] font-mono ${
                      isLight ? 'text-slate-400' : 'text-slate-500'
                    }`}
                  >
                    {lang === 'id' ? 'Wajib 4 digit' : 'Required for Admin'}
                  </span>
                </div>

                <div className="relative">
                  <input
                    id="admin-pin-input"
                    data-testid="admin-pin-input"
                    type={showPin ? 'text' : 'password'}
                    inputMode="numeric"
                    maxLength={4}
                    autoComplete="off"
                    value={adminPin}
                    onChange={(e) => {
                      setAdminPin(e.target.value);
                      if (pinError) setPinError(null);
                    }}
                    placeholder={
                      lang === 'id'
                        ? 'Masukkan PIN Admin 4 digit...'
                        : 'Enter 4-digit Admin PIN...'
                    }
                    className={`w-full rounded-xl border px-3.5 py-2.5 pr-10 text-sm font-mono tracking-widest font-bold focus:outline-none focus:ring-2 transition-all ${
                      pinError
                        ? isLight
                          ? 'bg-rose-50 border-rose-400 text-rose-900 focus:border-rose-500 focus:ring-rose-500/20'
                          : 'bg-rose-950/30 border-rose-500/70 text-rose-200 focus:border-rose-500 focus:ring-rose-500/20'
                        : isLight
                        ? 'bg-slate-50 border-slate-300 text-slate-900 focus:border-amber-500 focus:ring-amber-500/20'
                        : 'bg-slate-950 border-slate-700 text-white focus:border-amber-500 focus:ring-amber-500/20'
                    }`}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPin((prev) => !prev)}
                    aria-label={showPin ? 'Hide Admin PIN' : 'Show Admin PIN'}
                    className={`absolute right-3 top-2.5 p-0.5 rounded transition-colors cursor-pointer ${
                      isLight
                        ? 'text-slate-400 hover:text-slate-700'
                        : 'text-slate-500 hover:text-slate-200'
                    }`}
                  >
                    {showPin ? (
                      <EyeOff className="w-4 h-4" />
                    ) : (
                      <Eye className="w-4 h-4" />
                    )}
                  </button>
                </div>

                {pinError && (
                  <div
                    role="alert"
                    data-testid="admin-pin-error"
                    className={`flex items-center gap-1.5 text-xs font-medium rounded-lg px-2.5 py-1.5 border ${
                      isLight
                        ? 'bg-rose-50 border-rose-200 text-rose-700'
                        : 'bg-rose-950/40 border-rose-800/70 text-rose-300'
                    }`}
                  >
                    <AlertCircle className="w-3.5 h-3.5 shrink-0 text-rose-500" />
                    <span>{pinError}</span>
                  </div>
                )}
              </div>
            )}

            {/* Sign In Button */}
            <button
              type="submit"
              className={`w-full py-3 px-4 rounded-xl font-bold text-sm flex items-center justify-center gap-2 transition-all shadow-md cursor-pointer ${
                selectedRole.role === 'admin'
                  ? 'bg-amber-500 hover:bg-amber-400 text-slate-950'
                  : 'bg-emerald-600 hover:bg-emerald-500 text-white'
              }`}
            >
              <LogIn className="w-4 h-4" />
              <span>
                {lang === 'id' ? 'Masuk' : 'Sign In'}
              </span>
            </button>
          </form>
        </div>
      </main>

      {/* Minimal Footer */}
      <footer
        className={`py-4 text-center text-xs font-mono ${
          isLight ? 'text-slate-400' : 'text-slate-600'
        }`}
      >
        PWI2 Dev Project Track ERP • Plant 4 Serang
      </footer>
    </div>
  );
};

