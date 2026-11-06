import React, { useState, useMemo, useRef, useEffect } from 'react';
import { FootwearProject } from '../types/footwear';
import { ProcessPIC, UserRoleSession } from '../types/factoryOutput';
import { canPerformAdminAction, getProjectProcessBreakdown, validateAdminPin } from '../utils/footwearErpLogic';
import { Language, ThemeMode, translations } from '../utils/i18n';
import { useLiveWibClock, formatDateMMDDYYYY } from '../utils/dateUtils';
import { 
  Layers, 
  Plus, 
  Download, 
  Calendar, 
  Clock, 
  Building2, 
  Box, 
  SlidersHorizontal,
  Search,
  X,
  ChevronRight,
  ChevronDown,
  Sparkles,
  BarChart3,
  Sun,
  Moon,
  Globe,
  Users,
  Kanban,
  FileSpreadsheet,
  Package,
  TestTube2,
  Ship,
  DollarSign,
  Activity,
  CheckCircle2,
  FileText,
  ShieldCheck,
  Pencil,
  UserCheck,
  Lock,
  LogOut,
  QrCode
} from 'lucide-react';

export type ErpNavTab =
  | 'workshop_load'
  | 'control_tracker'
  | 'workstations'
  | 'performance'
  | 'stage_board'
  | 'overview'
  | 'materials'
  | 'samples'
  | 'milestones';

interface NavbarProps {
  projects: FootwearProject[];
  currentProject: FootwearProject;
  onSelectProject: (projectId: string) => void;
  activeTab: ErpNavTab;
  onChangeTab: (tab: ErpNavTab) => void;
  onOpenAddMaterial: () => void;
  onOpenExportTechPack: () => void;
  onToggleSimulator: () => void;
  onOpenImportExcel: () => void;
  onOpenOvertimeSchedule: () => void;
  onOpenExportProductionData?: () => void;
  overtimeHeadcount: number;
  activeOTShiftHours: string;
  simulatorOpen: boolean;
  daysUntilXF: number;
  lang?: Language;
  onToggleLanguage?: () => void;
  theme?: ThemeMode;
  onToggleTheme?: () => void;
  selectedTeam?: string;
  onSelectTeam?: (team: string) => void;
  teams?: string[];
  currentUser: UserRoleSession;
  availableRoles: UserRoleSession[];
  onSelectUserRole: (roleId: string) => void;
  processPICs: ProcessPIC[];
  onLogout?: () => void;
  onOpenEditAdminProfile?: () => void;
  isUrlReadOnly?: boolean;
  syncStatus?: { status: 'synced' | 'syncing' | 'offline'; lastSyncTime: number };
  onManualSync?: () => void;
  onOpenConnectMobile?: () => void;
}

export const Navbar: React.FC<NavbarProps> = ({
  projects,
  currentProject,
  onSelectProject,
  activeTab,
  onChangeTab,
  onOpenAddMaterial,
  onOpenExportTechPack,
  onToggleSimulator,
  onOpenImportExcel,
  onOpenOvertimeSchedule,
  onOpenExportProductionData,
  overtimeHeadcount,
  activeOTShiftHours,
  simulatorOpen,
  daysUntilXF,
  lang = 'en',
  onToggleLanguage,
  theme = 'dark',
  onToggleTheme,
  selectedTeam = 'all',
  onSelectTeam,
  teams,
  currentUser,
  availableRoles,
  onSelectUserRole,
  onLogout,
  onOpenEditAdminProfile,
  isUrlReadOnly = false,
  syncStatus,
  onManualSync,
  onOpenConnectMobile,
}) => {
  const t = translations[lang];
  const isLight = theme === 'light';
  const isAdmin = canPerformAdminAction(currentUser);
  const isViewer = currentUser.role === 'viewer';

  // Admin PIN verification modal state when switching from a PIC role to Super Admin
  const [pendingAdminRoleId, setPendingAdminRoleId] = useState<string | null>(null);
  const [adminPinInput, setAdminPinInput] = useState<string>('');
  const [adminPinError, setAdminPinError] = useState<string | null>(null);

  const handleRoleDropdownChange = (targetRoleId: string) => {
    const targetRole = availableRoles.find((r) => r.id === targetRoleId);
    if (targetRole?.role === 'admin' && currentUser.role !== 'admin') {
      setPendingAdminRoleId(targetRoleId);
      setAdminPinInput('');
      setAdminPinError(null);
      return;
    }
    onSelectUserRole(targetRoleId);
  };

  const handleConfirmAdminPin = (e: React.FormEvent) => {
    e.preventDefault();
    const check = validateAdminPin(adminPinInput, 'admin');
    if (!check.valid) {
      setAdminPinError(
        lang === 'id'
          ? 'PIN Admin salah. Masukkan PIN 1234.'
          : check.error || 'Invalid Admin PIN. Enter 1234.'
      );
      return;
    }
    if (pendingAdminRoleId) {
      onSelectUserRole(pendingAdminRoleId);
    }
    setPendingAdminRoleId(null);
    setAdminPinInput('');
    setAdminPinError(null);
  };

  // Live ticking Waktu Indonesia Barat (WIB) clock in MM/DD/YYYY format
  const wibClock = useLiveWibClock();

  // Available unique teams
  const availableTeams = useMemo(() => {
    if (teams && teams.length > 0) return teams;
    const set = new Set<string>();
    projects.forEach((p) => {
      if (p.team) set.add(p.team);
    });
    return Array.from(set);
  }, [teams, projects]);

  // Search Bar state
  const [searchQuery, setSearchQuery] = useState('');
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const searchContainerRef = useRef<HTMLDivElement>(null);

  // Dynamic filter by name, season, or style code (productCode / productNumber / sku)
  const searchResults = useMemo(() => {
    if (!searchQuery.trim()) return [];
    const q = searchQuery.toLowerCase().trim();
    return projects.filter((p) => {
      const matchName = p.name.toLowerCase().includes(q);
      const matchSeason = p.season.toLowerCase().includes(q);
      const matchCode = (p.productCode && p.productCode.toLowerCase().includes(q)) ||
                        (p.productNumber && p.productNumber.toLowerCase().includes(q)) ||
                        p.sku.toLowerCase().includes(q);
      const matchCategory = p.category && p.category.toLowerCase().includes(q);
      const matchDeveloper = p.developer && p.developer.toLowerCase().includes(q);
      return matchName || matchSeason || matchCode || matchCategory || matchDeveloper;
    });
  }, [projects, searchQuery]);

  const handleSelectSearchResult = (projectId: string) => {
    onSelectProject(projectId);
    setSearchQuery('');
    setIsSearchOpen(false);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter' && searchResults.length > 0) {
      handleSelectSearchResult(searchResults[0].id);
    } else if (e.key === 'Escape') {
      setIsSearchOpen(false);
    }
  };

  // Close search popover on outside click
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (searchContainerRef.current && !searchContainerRef.current.contains(e.target as Node)) {
        setIsSearchOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  return (
    <header className={`border-b sticky top-0 z-40 transition-colors shadow-sm ${
      isLight 
        ? 'bg-white border-slate-200 text-slate-900' 
        : 'bg-slate-950 border-slate-800 text-slate-100'
    }`}>
      {/* =========================================================================
          ROW 1: Odoo/Acumatica-Style Enterprise Top Application Bar
          - Brand & Module Breadcrumbs
          - Global Search Box
          - Live WIB Clock (MM/DD/YYYY & HH:mm:ss WIB)
          - Team Switcher
          - Top Right: Language Select & Day/Night Mode (User/System Settings)
         ========================================================================= */}
      <div className={`px-4 sm:px-6 lg:px-8 py-2.5 border-b flex flex-wrap items-center justify-between gap-3 ${
        isLight ? 'bg-slate-50/70 border-slate-200' : 'bg-slate-950 border-slate-800/80'
      }`}>
        {/* Left: Brand Identity & Team Selector */}
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-2.5">
            <div className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 border shadow-xs ${
              isLight 
                ? 'bg-emerald-600 text-white border-emerald-600' 
                : 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30'
            }`}>
              <Layers className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className={`font-extrabold tracking-tight text-base font-sans ${isLight ? 'text-slate-900' : 'text-white'}`}>
                  PWI2 DEV ERP
                </span>
                <span className={`text-[10px] font-mono px-2 py-0.5 rounded font-bold uppercase tracking-wider border ${
                  isLight 
                    ? 'bg-emerald-50 text-emerald-800 border-emerald-200' 
                    : 'bg-emerald-950/80 text-emerald-300 border-emerald-800'
                }`}>
                  PROJECT TRACK
                </span>
              </div>
              <p className={`text-[11px] font-medium leading-none mt-1 ${isLight ? 'text-slate-500' : 'text-slate-400'}`}>
                Footwear Commercialization • Plant 4 Serang
              </p>
            </div>
          </div>

          <div className={`h-6 w-px hidden md:block ${isLight ? 'bg-slate-300' : 'bg-slate-800'}`} />

          {/* Odoo-style Team Filter Dropdown */}
          <div className={`hidden md:flex items-center gap-2 border rounded-lg px-2.5 py-1.5 shadow-xs text-xs ${
            isLight ? 'bg-white border-slate-200 text-slate-800 hover:border-slate-300' : 'bg-slate-900 border-slate-800 text-slate-200 hover:border-slate-700'
          }`}>
            <Users className={`w-3.5 h-3.5 ${isLight ? 'text-emerald-600' : 'text-emerald-400'} shrink-0`} />
            <span className={`uppercase tracking-wider font-mono text-[10px] font-semibold ${
              isLight ? 'text-slate-500' : 'text-slate-400'
            }`}>
              {lang === 'id' ? 'Tim:' : 'Team:'}
            </span>
            <select
              aria-label="Filter styles by development team or view all teams"
              className={`bg-transparent text-xs font-semibold outline-none cursor-pointer pr-1 max-w-[190px] truncate ${
                isLight ? 'text-slate-900' : 'text-slate-100'
              }`}
              value={selectedTeam}
              onChange={(e) => onSelectTeam && onSelectTeam(e.target.value)}
            >
              <option value="all" className={isLight ? 'bg-white text-slate-900' : 'bg-slate-900 text-white'}>
                ★ {lang === 'id' ? 'Semua Tim Sekaligus' : 'All Teams at Once'}
              </option>
              {availableTeams.map((t) => (
                <option key={t} value={t} className={isLight ? 'bg-white text-slate-900' : 'bg-slate-900 text-white'}>
                  {t}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Center: Global ERP Search Box */}
        <div ref={searchContainerRef} className="relative flex-1 max-w-xs md:max-w-sm lg:max-w-md min-w-[200px]">
          <div className="relative">
            <Search className={`w-3.5 h-3.5 absolute left-3 top-2.5 pointer-events-none ${
              isLight ? 'text-slate-400' : 'text-slate-500'
            }`} />
            <input
              type="text"
              aria-label={lang === 'id' ? 'Cari model atau kode artikel' : 'Search footwear style, article or code'}
              placeholder={lang === 'id' ? 'Cari model, season (cth: S1-27), kode...' : 'Search style, season (e.g. S1-27), code...'}
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setIsSearchOpen(true);
              }}
              onFocus={() => {
                if (searchQuery.trim()) setIsSearchOpen(true);
              }}
              onKeyDown={handleKeyDown}
              className={`w-full border rounded-lg pl-9 pr-8 py-1.5 text-xs transition-all font-sans shadow-xs ${
                isLight 
                  ? 'bg-white border-slate-200 text-slate-900 placeholder-slate-400 focus:outline-none focus:border-emerald-600 focus:ring-1 focus:ring-emerald-600/30' 
                  : 'bg-slate-900 border-slate-800 text-white placeholder-slate-500 focus:outline-none focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500/30'
              }`}
            />
            {searchQuery && (
              <button
                type="button"
                aria-label="Clear search query"
                onClick={() => {
                  setSearchQuery('');
                  setIsSearchOpen(false);
                }}
                className={`absolute right-2.5 top-2 cursor-pointer ${isLight ? 'text-slate-400 hover:text-slate-700' : 'text-slate-500 hover:text-white'}`}
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          {/* Autocomplete Results */}
          {isSearchOpen && searchQuery.trim() && (
            <div className={`absolute top-full left-0 right-0 mt-1.5 border rounded-xl shadow-xl overflow-hidden z-50 max-h-80 overflow-y-auto divide-y ${
              isLight 
                ? 'bg-white border-slate-200 divide-slate-100 text-slate-800' 
                : 'bg-slate-900 border-slate-700 divide-slate-800 text-white'
            }`}>
              <div className={`p-2 text-[10px] font-mono flex items-center justify-between ${
                isLight ? 'bg-slate-50 text-slate-600' : 'bg-slate-950/80 text-slate-400'
              }`}>
                <span>Matching Styles ({searchResults.length})</span>
                <span className={isLight ? 'text-slate-400' : 'text-slate-500'}>
                  Press Enter or click to inspect
                </span>
              </div>

              {searchResults.length === 0 ? (
                <div className={`p-4 text-center text-xs ${isLight ? 'text-slate-500' : 'text-slate-400'}`}>
                  No styles found matching &quot;<span className={`font-mono font-semibold ${isLight ? 'text-slate-900' : 'text-white'}`}>{searchQuery}</span>&quot;
                </div>
              ) : (
                searchResults.map((p) => {
                  const isCurrent = p.id === currentProject.id;
                  return (
                    <div
                      key={p.id}
                      onClick={() => handleSelectSearchResult(p.id)}
                      className={`p-2.5 flex items-center justify-between gap-3 cursor-pointer transition-colors ${
                        isCurrent
                          ? (isLight ? 'bg-emerald-50 hover:bg-emerald-100/70' : 'bg-emerald-950/40 hover:bg-emerald-950/60')
                          : (isLight ? 'hover:bg-slate-50' : 'hover:bg-slate-800/80')
                      }`}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <img
                          src={p.heroImage}
                          alt={p.name}
                          className={`w-8 h-8 rounded-md object-cover shrink-0 border ${
                            isLight ? 'bg-slate-100 border-slate-200' : 'bg-slate-950 border-slate-800'
                          }`}
                        />
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span className={`text-xs font-bold truncate ${isLight ? 'text-slate-900' : 'text-white'}`}>
                              {p.name}
                            </span>
                            <span className={`text-[10px] font-mono px-1.5 py-0.2 rounded font-semibold ${
                              isLight ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-800 text-emerald-400'
                            }`}>
                              {p.season}
                            </span>
                            <span className={`text-[10px] font-mono ${isLight ? 'text-slate-500' : 'text-slate-400'}`}>
                              {p.productCode || p.productNumber}
                            </span>
                          </div>
                          <p className={`text-[10px] font-mono truncate mt-0.5 ${isLight ? 'text-slate-500' : 'text-slate-400'}`}>
                            {p.team} · Dev: {p.developer} · Stage: <strong className={isLight ? 'text-slate-800 capitalize' : 'text-slate-200 capitalize'}>{p.currentStage.replace('_', ' ')}</strong>
                          </p>
                        </div>
                      </div>

                      <div className="shrink-0 flex items-center gap-1 text-[11px] font-mono">
                        {isCurrent ? (
                          <span className={`text-[10px] px-2 py-0.5 rounded font-bold ${
                            isLight ? 'bg-emerald-100 text-emerald-800' : 'bg-emerald-900/60 text-emerald-300'
                          }`}>
                            Active
                          </span>
                        ) : (
                          <span className={`${isLight ? 'text-slate-400 group-hover:text-emerald-700' : 'text-slate-400 group-hover:text-emerald-300'} flex items-center`}>
                            Select &rarr;
                          </span>
                        )}
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          )}
        </div>

        {/* Right: Active Role / PIC Switcher + Live WIB Clock + TOP-RIGHT Language & Day/Night Mode */}
        <div className="flex items-center gap-2 sm:gap-2.5 shrink-0 flex-wrap">
          {/* LAN Sync Status Badge */}
          {syncStatus && (
            <button
              type="button"
              onClick={onManualSync}
              title={`LAN Sync: ${syncStatus.status.toUpperCase()} (Host: 10.102.33.68) - Last synced: ${
                syncStatus.lastSyncTime
                  ? new Date(syncStatus.lastSyncTime).toLocaleTimeString('en-GB')
                  : 'Pending'
              }`}
              className={`hidden md:flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-[11px] font-mono cursor-pointer transition-colors ${
                syncStatus.status === 'synced'
                  ? isLight
                    ? 'bg-emerald-50 border-emerald-300 text-emerald-900'
                    : 'bg-emerald-950/40 border-emerald-700/70 text-emerald-300'
                  : syncStatus.status === 'syncing'
                  ? isLight
                    ? 'bg-amber-50 border-amber-300 text-amber-900'
                    : 'bg-amber-950/40 border-amber-700/70 text-amber-300'
                  : isLight
                  ? 'bg-slate-100 border-slate-300 text-slate-600'
                  : 'bg-slate-900 border-slate-700 text-slate-400'
              }`}
            >
              <span
                className={`w-2 h-2 rounded-full ${
                  syncStatus.status === 'synced'
                    ? 'bg-emerald-400 animate-pulse'
                    : syncStatus.status === 'syncing'
                    ? 'bg-amber-400 animate-spin'
                    : 'bg-slate-500'
                }`}
              />
              <span className="font-bold">
                {isUrlReadOnly || isViewer
                  ? 'Auditor Live'
                  : syncStatus.status === 'synced'
                  ? 'LAN Synced'
                  : syncStatus.status === 'syncing'
                  ? 'Syncing...'
                  : 'Offline'}
              </span>
            </button>
          )}

          {/* Active Role / Process PIC Switcher */}
          <div
            className={`flex items-center gap-2 px-2.5 py-1.5 rounded-lg border text-xs shadow-xs ${
              isViewer || isUrlReadOnly
                ? isLight
                  ? 'bg-sky-50 border-sky-300 text-sky-950'
                  : 'bg-sky-950/40 border-sky-700/70 text-sky-200'
                : isAdmin
                ? isLight
                  ? 'bg-amber-50 border-amber-300 text-amber-950'
                  : 'bg-amber-950/40 border-amber-700/70 text-amber-200'
                : isLight
                ? 'bg-emerald-50 border-emerald-300 text-emerald-950'
                : 'bg-emerald-950/40 border-emerald-700/70 text-emerald-200'
            }`}
          >
            {isViewer || isUrlReadOnly ? (
              <Lock className="w-3.5 h-3.5 text-sky-400 shrink-0" />
            ) : isAdmin ? (
              <ShieldCheck className="w-3.5 h-3.5 text-amber-400 shrink-0" />
            ) : (
              <UserCheck className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
            )}
            <span className="font-mono text-[10px] uppercase font-bold hidden xl:inline">
              {isViewer || isUrlReadOnly
                ? 'Auditor View:'
                : lang === 'id'
                ? 'Peran / PIC:'
                : 'Active Role:'}
            </span>
            {isUrlReadOnly ? (
              <span className="font-mono text-xs font-bold text-sky-400">
                Auditor (Locked: Read-Only)
              </span>
            ) : (
              <select
                aria-label="Select Active User Role or Process PIC"
                value={currentUser.id}
                onChange={(e) => handleRoleDropdownChange(e.target.value)}
                className={`bg-transparent text-xs font-bold outline-none cursor-pointer pr-1 max-w-[205px] truncate ${
                  isLight ? 'text-slate-900' : 'text-white'
                }`}
              >
                {availableRoles.map((r) => (
                  <option
                    key={r.id}
                    value={r.id}
                    className={isLight ? 'bg-white text-slate-900' : 'bg-slate-900 text-white'}
                  >
                    {r.role === 'admin'
                      ? `Super Admin: ${r.name} (All Access)`
                      : r.role === 'viewer'
                      ? `Auditor: ${r.name} (View Only)`
                      : `${r.title}: ${r.name} (${r.badgeId})`}
                  </option>
                ))}
              </select>
            )}
            {isAdmin && onOpenEditAdminProfile && (
              <button
                type="button"
                onClick={onOpenEditAdminProfile}
                title={lang === 'id' ? 'Edit Nama & Profil Super Admin' : 'Edit Super Admin Name & Profile'}
                aria-label={lang === 'id' ? 'Edit Nama & Profil Super Admin' : 'Edit Super Admin Name & Profile'}
                className="p-1 rounded text-amber-500 hover:text-amber-400 hover:bg-amber-500/20 transition-colors cursor-pointer shrink-0"
              >
                <Pencil className="w-3 h-3" />
              </button>
            )}
            {onLogout && !isUrlReadOnly && (
              <button
                onClick={onLogout}
                title={lang === 'id' ? 'Kembali ke Halaman Login Peran / PIC' : 'Return to Role / PIC Login Page'}
                aria-label="Switch Role or Sign Out to Login Portal"
                className={`ml-1 pl-2 border-l flex items-center gap-1 text-[11px] font-mono font-bold transition-colors cursor-pointer ${
                  isLight
                    ? 'border-slate-300 text-slate-700 hover:text-rose-600'
                    : 'border-slate-700 text-slate-300 hover:text-rose-400'
                }`}
              >
                <LogOut className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">
                  {lang === 'id' ? 'Ganti / Keluar' : 'Sign Out'}
                </span>
              </button>
            )}
          </div>

          {/* Live Waktu Indonesia Barat (WIB) Clock Widget in MM/DD/YYYY format */}
          <div className={`flex items-center gap-2 px-3 py-1.5 rounded-lg border font-mono text-xs shadow-xs ${
            isLight ? 'bg-white border-slate-200 text-slate-800' : 'bg-slate-900 border-slate-800 text-slate-200'
          }`}>
            <span className="relative flex h-2 w-2">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
              <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500"></span>
            </span>
            <div className="flex flex-col sm:flex-row sm:items-center sm:gap-1.5 leading-tight">
              <span className="font-semibold text-xs tracking-tight">{wibClock.dateStr}</span>
              <span className={`hidden sm:inline ${isLight ? 'text-slate-300' : 'text-slate-600'}`}>•</span>
              <span className={`text-[11px] font-bold ${isLight ? 'text-emerald-700' : 'text-emerald-400'}`}>
                {wibClock.timeStr}
              </span>
            </div>
          </div>

          <div className={`h-6 w-px hidden sm:block ${isLight ? 'bg-slate-300' : 'bg-slate-800'}`} />

          {/* ==============================================================
              TOP RIGHT CORNER: Language Switcher & Day/Night Theme Mode & QR Mobile Connect
              Positioned clearly at the top right as requested by user.
             ============================================================== */}
          <div className="flex items-center gap-1.5 bg-slate-100 dark:bg-slate-900 p-1 rounded-lg border border-slate-200 dark:border-slate-800 shadow-xs">
            {/* Mobile / Tablet QR Code Connect */}
            {onOpenConnectMobile && (
              <button
                type="button"
                onClick={onOpenConnectMobile}
                title={lang === 'id' ? 'Buka Kode QR untuk Tablet / HP' : 'Scan QR Code for Tablet / Phone'}
                aria-label="Connect Tablet or Phone via QR Code"
                className={`flex items-center gap-1 px-2 py-1 rounded text-xs font-mono font-bold transition-all cursor-pointer ${
                  isLight 
                    ? 'bg-white text-sky-700 shadow-xs hover:text-sky-900' 
                    : 'bg-slate-800 text-sky-300 shadow-xs hover:text-white'
                }`}
              >
                <QrCode className="w-3.5 h-3.5 text-sky-400" />
                <span className="hidden sm:inline">QR</span>
              </button>
            )}

            {/* Language Switcher */}
            {onToggleLanguage && (
              <button
                onClick={onToggleLanguage}
                title={lang === 'en' ? 'Ganti ke Bahasa Indonesia' : 'Switch to English'}
                aria-label="Toggle language between English and Indonesian"
                className={`flex items-center gap-1 px-2 py-1 rounded text-xs font-mono font-bold transition-all cursor-pointer ${
                  isLight 
                    ? 'bg-white text-slate-800 shadow-xs hover:text-emerald-700' 
                    : 'bg-slate-800 text-slate-200 shadow-xs hover:text-white'
                }`}
              >
                <Globe className={`w-3.5 h-3.5 ${isLight ? 'text-emerald-600' : 'text-emerald-400'}`} />
                <span>{lang.toUpperCase()}</span>
              </button>
            )}

            {/* Day / Night Mode Toggle */}
            {onToggleTheme && (
              <button
                onClick={onToggleTheme}
                title={theme === 'dark' ? t.dayMode : t.nightMode}
                aria-label={theme === 'dark' ? 'Switch to Day Mode' : 'Switch to Night Mode'}
                className={`flex items-center gap-1 px-2 py-1 rounded text-xs font-medium transition-all cursor-pointer ${
                  isLight 
                    ? 'bg-white text-slate-800 shadow-xs hover:text-slate-900' 
                    : 'bg-slate-800 text-slate-200 shadow-xs hover:text-white'
                }`}
              >
                {theme === 'dark' ? (
                  <>
                    <Sun className="w-3.5 h-3.5 text-amber-400" />
                    <span className="hidden xl:inline text-[11px] font-sans">{t.dayMode}</span>
                  </>
                ) : (
                  <>
                    <Moon className="w-3.5 h-3.5 text-indigo-600" />
                    <span className="hidden xl:inline text-[11px] font-sans">{t.nightMode}</span>
                  </>
                )}
              </button>
            )}
          </div>
        </div>
      </div>

      {/* =========================================================================
          ROW 2: Streamlined Role-Adaptive Navigation Bar + Plant-Wide Admin Tools
          - Super Admin: 3 Core Tabs (Workshop Load Summary, Station Queues, Stages Board) + compact plant tools
          - Process PIC: 2 Core Tabs (My Outstanding Queue, Workshop Load Summary)
         ========================================================================= */}
      <div className={`px-4 sm:px-6 lg:px-8 ${isLight ? 'bg-white' : 'bg-slate-950'}`}>
        <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-3">
          <nav className="flex space-x-1 sm:space-x-2 py-1 overflow-x-auto scrollbar-none" aria-label="Footwear ERP Sections">
            {((isAdmin || isViewer || isUrlReadOnly)
              ? [
                  {
                    id: 'workshop_load',
                    label: lang === 'id' ? '1. Ringkasan Beban Workshop' : '1. Workshop Load Summary',
                    icon: Layers,
                  },
                  {
                    id: 'workstations',
                    label: lang === 'id' ? '2. Antrean Stasiun (PIC)' : '2. Station Queues (PIC)',
                    icon: UserCheck,
                  },
                  {
                    id: 'stage_board',
                    label: lang === 'id' ? '3. Papan Tahap Pengembangan' : '3. Development Stages Board',
                    icon: Kanban,
                  },
                ]
              : [
                  {
                    id: 'workstations',
                    label:
                      lang === 'id'
                        ? `Antrean Outstanding Saya (${
                            currentUser.processKey
                              ? projects.filter(
                                  (p) =>
                                    getProjectProcessBreakdown(p)[currentUser.processKey!]
                                      .wipPairs > 0
                                ).length
                              : 0
                          })`
                        : `My Outstanding Queue (${
                            currentUser.processKey
                              ? projects.filter(
                                  (p) =>
                                    getProjectProcessBreakdown(p)[currentUser.processKey!]
                                      .wipPairs > 0
                                ).length
                              : 0
                          })`,
                    icon: UserCheck,
                  },
                  {
                    id: 'workshop_load',
                    label: lang === 'id' ? 'Ringkasan Beban Workshop' : 'Workshop Load Summary',
                    icon: Layers,
                  },
                ]
            ).map((tab) => {
              const isActive = activeTab === tab.id;
              const IconComponent = tab.icon;

              return (
                <button
                  key={tab.id}
                  data-testid={`nav-tab-${tab.id}`}
                  aria-current={isActive ? 'page' : undefined}
                  onClick={() => onChangeTab(tab.id as ErpNavTab)}
                  className={`flex items-center gap-2 px-3.5 py-2.5 text-xs font-semibold rounded-t-lg transition-all border-b-2 whitespace-nowrap cursor-pointer ${
                    isActive
                      ? isLight
                        ? 'border-[var(--accent)] text-slate-900 bg-slate-100 font-bold shadow-xs'
                        : 'border-[var(--accent)] text-white bg-slate-900 font-bold shadow-xs'
                      : isLight
                      ? 'border-transparent text-slate-600 hover:text-slate-900 hover:bg-slate-100/60'
                      : 'border-transparent text-slate-400 hover:text-slate-200 hover:bg-slate-900/60'
                  }`}
                >
                  <IconComponent className={`w-3.5 h-3.5 ${
                    isActive 
                      ? 'text-[var(--accent)]' 
                      : (isLight ? 'text-slate-400' : 'text-slate-500')
                  }`} />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </nav>

          {/* Compact Plant-Wide Admin Tools (Shown only for Super Admin) */}
          {isAdmin && (
            <div className="flex flex-wrap items-center gap-2 py-1.5">
              <button
                onClick={onOpenImportExcel}
                title="Import Line Sheet or BOM (.xlsx)"
                aria-label="Import Excel Styles and BOM"
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-mono font-bold transition-all bg-[var(--accent)] hover:opacity-90 text-white cursor-pointer"
              >
                <Download className="w-3.5 h-3.5 rotate-180" />
                <span>{t.importLineSheet}</span>
              </button>

              {onOpenExportProductionData && (
                <button
                  onClick={onOpenExportProductionData}
                  aria-label="Export Production and Output Data"
                  className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs font-mono font-semibold border transition-all cursor-pointer ${
                    isLight
                      ? 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100'
                      : 'bg-slate-900 border-slate-800 text-slate-300 hover:bg-slate-800'
                  }`}
                >
                  <BarChart3 className="w-3.5 h-3.5 text-[var(--accent)]" />
                  <span>{t.exportOutput}</span>
                </button>
              )}

              <button
                onClick={onOpenOvertimeSchedule}
                aria-label="View and edit overtime schedule"
                className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-md border text-xs font-mono font-semibold transition-all cursor-pointer ${
                  isLight
                    ? 'bg-amber-50 hover:bg-amber-100/70 border-amber-200 text-amber-900'
                    : 'bg-amber-950/30 hover:bg-amber-950/50 border-amber-800/60 text-amber-300'
                }`}
              >
                <Clock className="w-3.5 h-3.5 text-amber-500" />
                <span>OT: {overtimeHeadcount}</span>
              </button>

              {onOpenEditAdminProfile && (
                <button
                  type="button"
                  onClick={onOpenEditAdminProfile}
                  title={lang === 'id' ? 'Edit Profil Super Admin' : 'Edit Super Admin Profile'}
                  aria-label="Edit Super Admin Profile"
                  className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-md border text-xs font-mono font-semibold transition-all cursor-pointer ${
                    isLight
                      ? 'bg-amber-50 hover:bg-amber-100/70 border-amber-300 text-amber-950'
                      : 'bg-amber-950/40 hover:bg-amber-950/60 border-amber-700/70 text-amber-300'
                  }`}
                >
                  <Pencil className="w-3 h-3 text-amber-500" />
                  <span>{lang === 'id' ? 'Edit Admin' : 'Edit Admin'}</span>
                </button>
              )}
            </div>
          )}

          {/* Compact Tools for View-Only Auditor */}
          {(isViewer || isUrlReadOnly) && onOpenExportProductionData && (
            <div className="flex flex-wrap items-center gap-2 py-1.5">
              <button
                type="button"
                onClick={onOpenExportProductionData}
                aria-label="Print or Export Audit Report"
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-mono font-bold transition-all bg-sky-600 hover:bg-sky-500 text-white cursor-pointer shadow-xs"
              >
                <FileText className="w-3.5 h-3.5" />
                <span>{lang === 'id' ? 'Cetak / Ekspor Audit PDF' : 'Print / Export PDF Audit'}</span>
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Admin PIN Verification Modal when switching from a PIC role to Super Admin */}
      {pendingAdminRoleId && (
        <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-xs flex items-center justify-center p-4">
          <div
            className={`w-full max-w-sm rounded-2xl border p-6 shadow-2xl ${
              isLight
                ? 'bg-white border-slate-200 text-slate-900'
                : 'bg-slate-900 border-slate-800 text-white'
            }`}
          >
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2">
                <Lock className="w-4 h-4 text-amber-400" />
                <h3 className="text-sm font-bold">
                  {lang === 'id'
                    ? 'Verifikasi PIN Super Admin'
                    : 'Super Admin PIN Verification'}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setPendingAdminRoleId(null)}
                className="text-slate-400 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleConfirmAdminPin} className="space-y-4">
              <div>
                <label
                  htmlFor="header-admin-pin-input"
                  className="block text-xs font-mono text-slate-400 mb-1.5"
                >
                  {lang === 'id'
                    ? 'Masukkan PIN Admin 4 digit untuk beralih ke Super Admin:'
                    : 'Enter 4-digit Admin PIN to switch to Super Admin:'}
                </label>
                <input
                  id="header-admin-pin-input"
                  type="password"
                  inputMode="numeric"
                  maxLength={4}
                  autoFocus
                  value={adminPinInput}
                  onChange={(e) => {
                    setAdminPinInput(e.target.value);
                    if (adminPinError) setAdminPinError(null);
                  }}
                  placeholder="••••"
                  className={`w-full rounded-xl border px-3 py-2 text-sm font-mono tracking-widest font-bold outline-none ${
                    isLight
                      ? 'bg-slate-50 border-slate-300 text-slate-900'
                      : 'bg-slate-950 border-slate-700 text-white'
                  }`}
                />
                {adminPinError && (
                  <p className="text-xs text-rose-400 mt-1.5 font-medium">
                    {adminPinError}
                  </p>
                )}
              </div>
              <div className="flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setPendingAdminRoleId(null)}
                  className="px-3 py-1.5 rounded-lg text-xs font-semibold border border-slate-700 text-slate-300 hover:bg-slate-800 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-3.5 py-1.5 rounded-lg text-xs font-bold bg-amber-500 hover:bg-amber-400 text-slate-950 cursor-pointer"
                >
                  Verify &amp; Switch
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </header>
  );
};
