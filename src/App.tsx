import React, { useState, useMemo, useEffect, useRef, Suspense, lazy } from 'react';
import { lanSyncManager, SyncConnectionStatus } from './utils/syncClient';
import { initialProjects } from './data/mockProjects';
import { initialOvertimeSchedules } from './data/mockOvertime';
import { 
  FootwearProject, 
  BOMItem, 
  SampleRound, 
  Milestone, 
  ErpAlert,
  LabDipStatus,
  ComplianceTestStatus,
  SourcingStatus,
  FitComment,
  DevelopmentStage,
  ProjectTrack,
  MaterialArrivalRecord,
  OvertimeRecord
} from './types/footwear';
import { 
  calculateSourcingReadiness, 
  calculateCriticalPathStatus, 
  detectCriticalAlerts,
  getProjectCurrentProcess,
  canAdvanceProjectProcess,
  canPerformAdminAction,
  PROCESS_SLA_HOURS,
  getProjectSubcontSummary,
  calculateProcessMetricsFromStyles,
  normalizeHalfPairQuantity,
  applyProgressiveProcessHandoff,
  advanceProjectDevelopmentStage,
  formatPairsCount
} from './utils/footwearErpLogic';
import { formatWibDateTime } from './utils/dateUtils';
import { WifiOff } from 'lucide-react';

import { Navbar, ErpNavTab } from './components/Navbar';
import { LoginPortal } from './components/LoginPortal';
import { AlertBanner } from './components/AlertBanner';
import { WorkshopLoadSummary } from './components/WorkshopLoadSummary';
import { ProcessWorkstationDashboard } from './components/ProcessWorkstationDashboard';
import type { StyleDrawerTab } from './components/StyleInspectorDrawer';

const StyleInspectorDrawer = lazy(() =>
  import('./components/StyleInspectorDrawer').then((m) => ({ default: m.StyleInspectorDrawer }))
);
const ProcessControlTracker = lazy(() =>
  import('./components/ProcessControlTracker').then((m) => ({ default: m.ProcessControlTracker }))
);
const PerformanceDashboard = lazy(() =>
  import('./components/PerformanceDashboard').then((m) => ({ default: m.PerformanceDashboard }))
);
const StageBoardView = lazy(() =>
  import('./components/StageBoardView').then((m) => ({ default: m.StageBoardView }))
);
const ProjectOverview = lazy(() =>
  import('./components/ProjectOverview').then((m) => ({ default: m.ProjectOverview }))
);
const MaterialSourcingTable = lazy(() =>
  import('./components/MaterialSourcingTable').then((m) => ({ default: m.MaterialSourcingTable }))
);
const SampleRoomTracker = lazy(() =>
  import('./components/SampleRoomTracker').then((m) => ({ default: m.SampleRoomTracker }))
);
const MilestoneTimeline = lazy(() =>
  import('./components/MilestoneTimeline').then((m) => ({ default: m.MilestoneTimeline }))
);
const AddMaterialModal = lazy(() =>
  import('./components/AddMaterialModal').then((m) => ({ default: m.AddMaterialModal }))
);
const LabDipModal = lazy(() =>
  import('./components/LabDipModal').then((m) => ({ default: m.LabDipModal }))
);
const TechPackExportModal = lazy(() =>
  import('./components/TechPackExportModal').then((m) => ({ default: m.TechPackExportModal }))
);
const CreateProjectModal = lazy(() =>
  import('./components/CreateProjectModal').then((m) => ({ default: m.CreateProjectModal }))
);
const ImportExcelModal = lazy(() =>
  import('./components/ImportExcelModal').then((m) => ({ default: m.ImportExcelModal }))
);
const OvertimeScheduleModal = lazy(() =>
  import('./components/OvertimeScheduleModal').then((m) => ({ default: m.OvertimeScheduleModal }))
);
const ExportProcessDataModal = lazy(() =>
  import('./components/ExportProcessDataModal').then((m) => ({ default: m.ExportProcessDataModal }))
);
const PasteImageModal = lazy(() =>
  import('./components/PasteImageModal').then((m) => ({ default: m.PasteImageModal }))
);
const EditStationPicModal = lazy(() =>
  import('./components/EditStationPicModal').then((m) => ({ default: m.EditStationPicModal }))
);
const EditAdminProfileModal = lazy(() =>
  import('./components/EditAdminProfileModal').then((m) => ({ default: m.EditAdminProfileModal }))
);
const ConnectMobileModal = lazy(() =>
  import('./components/ConnectMobileModal').then((m) => ({ default: m.ConnectMobileModal }))
);
import type { AdminProfileData } from './components/EditAdminProfileModal';
import { FactoryProcessKey, ProcessOutputMetric, ProcessPIC, UserRoleSession, ProcessHandoffLog } from './types/factoryOutput';
import { initialProcessMetrics, initialProcessPICs, initialProcessHandoffLogs } from './data/mockFactoryOutput';
import { Language, ThemeMode } from './utils/i18n';
import { loadCustomShoeImages, saveCustomShoeImage } from './utils/imagePasteHelper';

export default function App() {
  const [projects, setProjects] = useState<FootwearProject[]>(() => {
    const customImages = loadCustomShoeImages();
    if (Object.keys(customImages).length === 0) {
      return initialProjects;
    }
    return initialProjects.map((p) => {
      if (customImages[p.id]) {
        return { ...p, heroImage: customImages[p.id] };
      }
      return p;
    });
  });
  const [currentProjectId, setCurrentProjectId] = useState<string>('proj-aerostride');
  const [pasteImageProject, setPasteImageProject] = useState<FootwearProject | null>(null);
  const [editingStationPicKey, setEditingStationPicKey] = useState<FactoryProcessKey | null>(null);
  // Default to workshop_load for a clean, scannable summary of current workshop load
  const [activeTab, setActiveTab] = useState<ErpNavTab>('workshop_load');
  const [focusedStation, setFocusedStation] = useState<FactoryProcessKey | null>(null);
  const [styleDrawerOpen, setStyleDrawerOpen] = useState<boolean>(false);
  const [styleDrawerTab, setStyleDrawerTab] = useState<StyleDrawerTab>('overview');
  const [showAnalyticsInLoad, setShowAnalyticsInLoad] = useState<boolean>(false);
  
  // Language & Day/Night Mode State
  const [language, setLanguage] = useState<Language>('en');
  const [theme, setTheme] = useState<ThemeMode>('dark');
  const [selectedTeam, setSelectedTeam] = useState<string>('all');

  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark');
  }, [theme]);

  // Process PICs & Active Role / RBAC Session State
  const [processPICs, setProcessPICs] = useState<ProcessPIC[]>(() => {
    try {
      const stored = localStorage.getItem('pwi2_process_pics');
      return stored ? JSON.parse(stored) : initialProcessPICs;
    } catch {
      return initialProcessPICs;
    }
  });

  const activeEditingPIC = useMemo(() => {
    if (!editingStationPicKey) return null;
    return processPICs.find((p) => p.processKey === editingStationPicKey) || null;
  }, [editingStationPicKey, processPICs]);
  const isUrlReadOnly = useMemo(() => {
    if (typeof window === 'undefined') return false;
    const params = new URLSearchParams(window.location.search);
    return params.get('mode') === 'readonly' || params.get('readonly') === 'true';
  }, []);

  const [handoffLogs, setHandoffLogs] = useState<ProcessHandoffLog[]>(initialProcessHandoffLogs);
  const [overtimeSchedules, setOvertimeSchedules] = useState<OvertimeRecord[]>(initialOvertimeSchedules);
  const [currentUserRoleId, setCurrentUserRoleId] = useState<string>(() => {
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      if (params.get('mode') === 'readonly' || params.get('readonly') === 'true') {
        return 'role-viewer';
      }
    }
    return 'role-admin';
  });
  const [isAuthenticated, setIsAuthenticated] = useState<boolean>(true);

  const [adminProfile, setAdminProfile] = useState<AdminProfileData>(() => {
    try {
      const stored = localStorage.getItem('pwi2_admin_profile');
      if (stored) return JSON.parse(stored);
    } catch {
      // ignore
    }
    return {
      name: 'Rizky Pratama',
      badgeId: 'ADM-001',
      title: 'Super Admin',
      department: 'Commercialization & Development Engineering',
    };
  });
  const [editAdminProfileOpen, setEditAdminProfileOpen] = useState(false);

  const availableRoles: UserRoleSession[] = useMemo(() => {
    const adminSession: UserRoleSession = {
      id: 'role-admin',
      role: 'admin',
      name: adminProfile.name || 'Rizky Pratama',
      badgeId: adminProfile.badgeId || 'ADM-001',
      title: adminProfile.title || 'Super Admin',
    };
    const viewerSession: UserRoleSession = {
      id: 'role-viewer',
      role: 'viewer',
      name: 'Factory Auditor',
      badgeId: 'AUD-001',
      title: 'Guest / Auditor (View Only)',
    };
    const picSessions: UserRoleSession[] = processPICs.map((pic) => ({
      id: `role-pic-${pic.processKey}`,
      role: 'process_pic',
      processKey: pic.processKey,
      name: pic.picName,
      badgeId: pic.badgeId,
      title: `PIC ${pic.stepNumber}: ${pic.processName}`,
    }));
    return [adminSession, viewerSession, ...picSessions];
  }, [processPICs, adminProfile]);

  const currentUser = useMemo(() => {
    return availableRoles.find((r) => r.id === currentUserRoleId) || availableRoles[0];
  }, [availableRoles, currentUserRoleId]);

  // Live Multi-Device LAN Sync State & Listeners
  const [syncStatus, setSyncStatus] = useState<{
    status: SyncConnectionStatus;
    lastSyncTime: number;
  }>({
    status: 'syncing',
    lastSyncTime: 0,
  });
  const isInitialHydratedRef = useRef(false);

  useEffect(() => {
    // 1. Initial hydration from central factory database on host machine
    lanSyncManager.fetchInitialState().then((centralState) => {
      if (centralState) {
        setProjects(centralState.projects);
        setHandoffLogs(centralState.handoffLogs);
        if (centralState.processPICs && centralState.processPICs.length > 0) {
          setProcessPICs(centralState.processPICs);
        }
        if (centralState.overtimeSchedules && centralState.overtimeSchedules.length > 0) {
          setOvertimeSchedules(centralState.overtimeSchedules);
        }
      }
      isInitialHydratedRef.current = true;
    });

    // 2. Real-time updates subscription from other factory tablets/workstations
    const unsubscribeRemote = lanSyncManager.subscribeRemoteUpdate((remote) => {
      setProjects(remote.projects);
      setHandoffLogs(remote.handoffLogs);
      if (remote.processPICs && remote.processPICs.length > 0) {
        setProcessPICs(remote.processPICs);
      }
      if (remote.overtimeSchedules && remote.overtimeSchedules.length > 0) {
        setOvertimeSchedules(remote.overtimeSchedules);
      }
    });

    // 3. Sync connection status listener
    const unsubscribeStatus = lanSyncManager.subscribeStatus((status, lastSyncTime) => {
      setSyncStatus({ status, lastSyncTime });
    });

    // 4. Polling timer across local Wi-Fi / LAN interface
    lanSyncManager.startPolling(3500);

    return () => {
      unsubscribeRemote();
      unsubscribeStatus();
      lanSyncManager.stopPolling();
    };
  }, []);

  // 5. Automatic debounced push on mutations for authorized operators and admins
  useEffect(() => {
    if (!isInitialHydratedRef.current) return;
    if (currentUser.role === 'viewer') return;

    lanSyncManager.schedulePush(
      {
        projects,
        handoffLogs,
        processPICs,
        overtimeSchedules,
      },
      currentUser.name || currentUser.title,
      800
    );
  }, [projects, handoffLogs, processPICs, overtimeSchedules, currentUser]);

  const handleManualSync = async () => {
    const centralState = await lanSyncManager.fetchInitialState();
    if (centralState) {
      setProjects(centralState.projects);
      setHandoffLogs(centralState.handoffLogs);
      if (centralState.processPICs && centralState.processPICs.length > 0) {
        setProcessPICs(centralState.processPICs);
      }
      if (centralState.overtimeSchedules && centralState.overtimeSchedules.length > 0) {
        setOvertimeSchedules(centralState.overtimeSchedules);
      }
    }
  };

  // Modals & Sub-states
  const [addMaterialOpen, setAddMaterialOpen] = useState(false);
  const [createProjectOpen, setCreateProjectOpen] = useState(false);
  const [activeLabDipItem, setActiveLabDipItem] = useState<BOMItem | null>(null);
  const [exportTechPackOpen, setExportTechPackOpen] = useState(false);
  const [simulatorOpen, setSimulatorOpen] = useState(false);
  const [simulatedDelayDays, setSimulatedDelayDays] = useState(0);
  const [dismissedAlertIds, setDismissedAlertIds] = useState<string[]>([]);
  const [importExcelOpen, setImportExcelOpen] = useState(false);
  const [overtimeScheduleOpen, setOvertimeScheduleOpen] = useState(false);
  const [connectMobileOpen, setConnectMobileOpen] = useState(false);

  // Factory Process Output & WIP Metrics: 100% derived from each style's pair quantity (orderVolumePairs)
  const [baseProcessMetrics, setBaseProcessMetrics] = useState<ProcessOutputMetric[]>(initialProcessMetrics);
  const processMetrics = useMemo(() => {
    return calculateProcessMetricsFromStyles(projects, baseProcessMetrics);
  }, [projects, baseProcessMetrics]);

  const [exportModalOpen, setExportModalOpen] = useState(false);
  const [exportDefaultProcess, setExportDefaultProcess] = useState<FactoryProcessKey | 'all'>('all');

  const handleOpenExportModal = (processKey?: FactoryProcessKey) => {
    setExportDefaultProcess(processKey || 'all');
    setExportModalOpen(true);
  };

  const handleUpdateProjectQuantity = (projectId: string, newQuantityPairs: number) => {
    const validQty = normalizeHalfPairQuantity(newQuantityPairs, 0.5);
    setProjects((prev) =>
      prev.map((p) => (p.id === projectId ? { ...p, orderVolumePairs: validQty } : p))
    );
  };

  const handleUpdateProjectImage = (projectId: string, imageUrl: string) => {
    saveCustomShoeImage(projectId, imageUrl);
    setProjects((prev) =>
      prev.map((p) => (p.id === projectId ? { ...p, heroImage: imageUrl } : p))
    );
  };

  // Overtime summary metrics for header
  const totalOTHeadcount = useMemo(() => {
    return overtimeSchedules
      .filter((s) => s.status === 'active' || s.status === 'scheduled')
      .reduce((sum, item) => sum + item.headcount, 0);
  }, [overtimeSchedules]);

  const activeShiftHours = useMemo(() => {
    const active = overtimeSchedules.find((s) => s.status === 'active');
    return active ? `${active.cellOrLine} (${active.shiftHours})` : 'Dev Cells Operational';
  }, [overtimeSchedules]);
  
  // Active Project
  const currentProject = useMemo(() => {
    return projects.find((p) => p.id === currentProjectId) || projects[0];
  }, [projects, currentProjectId]);

  const [activeSampleId, setActiveSampleId] = useState<string>(
    currentProject.samples[currentProject.samples.length - 1]?.id || currentProject.samples[0]?.id || ''
  );

  // Core calculations for currently selected project
  const sourcingReport = useMemo(() => {
    return calculateSourcingReadiness(currentProject.bom);
  }, [currentProject.bom]);

  const criticalPath = useMemo(() => {
    return calculateCriticalPathStatus(currentProject.targetXFDate, currentProject.milestones, '2026-11-01');
  }, [currentProject.targetXFDate, currentProject.milestones]);

  const alerts = useMemo(() => {
    const rawAlerts = detectCriticalAlerts(
      currentProject,
      currentProject.bom,
      currentProject.samples,
      currentProject.milestones
    );
    return rawAlerts.filter((a) => !dismissedAlertIds.includes(a.id));
  }, [currentProject, dismissedAlertIds]);

  // Project Switcher & Style Inspector Drawer Launcher
  const handleSelectProject = (projectId: string) => {
    setCurrentProjectId(projectId);
    const target = projects.find((p) => p.id === projectId);
    if (target && target.samples.length > 0) {
      setActiveSampleId(target.samples[target.samples.length - 1].id);
    }
  };

  const handleOpenStyleDrawer = (
    projectId: string,
    subTab: StyleDrawerTab = 'overview'
  ) => {
    handleSelectProject(projectId);
    setStyleDrawerTab(subTab);
    setStyleDrawerOpen(true);
  };

  // Stage Advancement / Modification (with Mandatory FST Lab Gate check & 6-Process Floor Reset)
  const handleUpdateProjectStage = (
    projectId: string,
    newStage: DevelopmentStage,
    options?: { adminOverrideFst?: boolean; markFstPassed?: boolean }
  ): { allowed: boolean; reason: string } => {
    const targetProject = projects.find((p) => p.id === projectId);
    if (!targetProject) {
      return { allowed: false, reason: 'Project not found.' };
    }
    const result = advanceProjectDevelopmentStage(targetProject, newStage, currentUser, options);
    if (!result.allowed) {
      return { allowed: false, reason: result.reason };
    }
    setProjects((prev) =>
      prev.map((p) => (p.id === projectId ? result.updatedProject : p))
    );
    return { allowed: true, reason: result.reason };
  };

  // Process Hand-Off Advancement (Strictly enforced by Process PIC or Super Admin, supports 0.5 half-pair progressive handoffs, Cutting -> Subcont OR Preparation, and Close Station with Shortfall)
  const handleAdvanceProjectProcess = (
    projectId: string,
    notes?: string,
    options?: {
      skipSubcont?: boolean;
      fromProcess?: FactoryProcessKey;
      quantityPairs?: number;
      halfPairSide?: 'left' | 'right' | 'none';
      closeWithShortfall?: boolean;
    }
  ) => {
    const targetProject = projects.find((p) => p.id === projectId);
    if (!targetProject) return;

    const currentProc = options?.fromProcess || getProjectCurrentProcess(targetProject);
    const perm = canAdvanceProjectProcess(currentUser, currentProc, processPICs, {
      skipSubcont: options?.skipSubcont,
    });
    if (!perm.allowed || currentProc === 'completed') return;

    const handoffResult = applyProgressiveProcessHandoff(targetProject, options);
    const nextProc = handoffResult.toProcess;
    const wib = formatWibDateTime(new Date());

    setProjects((prev) =>
      prev.map((p) => (p.id === projectId ? handoffResult.updatedProject : p))
    );

    const slaTarget = PROCESS_SLA_HOURS[currentProc] || 16;
    const simulatedActualHours =
      currentProc === 'cutting' && options?.skipSubcont
        ? Number((slaTarget * 0.85).toFixed(1))
        : currentProc === 'subcont'
        ? 31.5
        : Number((slaTarget * 0.95).toFixed(1));

    const routingType: ProcessHandoffLog['routingType'] =
      currentProc === 'cutting'
        ? options?.skipSubcont
          ? 'direct_skip_subcont'
          : 'subcont_2nd_process'
        : 'standard';

    const halfPairBadge =
      handoffResult.handedOffPairs % 1 !== 0 && options?.halfPairSide && options.halfPairSide !== 'none'
        ? ` [${options.halfPairSide === 'left' ? 'Left Shoe 0.5 pr' : 'Right Shoe 0.5 pr'}]`
        : '';

    const shortfallBadge = handoffResult.closedWithShortfall
      ? ' [STATION CLOSED WITH SHORTFALL]'
      : handoffResult.remainingWipAtFrom > 0
      ? ` [Partial Handoff: ${formatPairsCount(handoffResult.remainingWipAtFrom)} prs remain in station]`
      : '';

    const qtyLabel =
      handoffResult.handedOffPairs > 0
        ? `${formatPairsCount(handoffResult.handedOffPairs)} prs${halfPairBadge}`
        : `Station closed at existing output`;

    const defaultNote =
      currentProc === 'cutting'
        ? options?.skipSubcont
          ? `${qtyLabel} handed off straight to 4. Preparation (bypassed Subcont) by ${currentUser.name}${shortfallBadge}`
          : `${qtyLabel} requiring 2nd process handed off to 3. Subcont Process by ${currentUser.name}${shortfallBadge}`
        : `${qtyLabel} completed & handed off by ${currentUser.name} (${currentUser.title})${shortfallBadge}`;

    const newLog: ProcessHandoffLog = {
      id: `handoff-${Date.now()}`,
      projectId: targetProject.id,
      projectName: targetProject.name,
      productCode: targetProject.productCode || targetProject.sku,
      fromProcess: currentProc,
      toProcess: nextProc,
      timestampWib: wib.fullStr,
      durationHours: simulatedActualHours,
      slaTargetHours: slaTarget,
      routingType,
      componentScope:
        currentProc === 'cutting' ? getProjectSubcontSummary(targetProject) : undefined,
      quantityHandedOff: handoffResult.handedOffPairs,
      halfPairSide: options?.halfPairSide,
      closedWithShortfall: handoffResult.closedWithShortfall,
      authorizedByName: currentUser.name,
      authorizedByBadge: currentUser.badgeId,
      authorizedRole: currentUser.role === 'admin' ? 'admin' : 'process_pic',
      notes: notes?.trim() ? `${notes.trim()}${halfPairBadge}${shortfallBadge}` : defaultNote,
    };
    setHandoffLogs((prev) => [newLog, ...prev]);
  };

  // Admin Direct Process Override
  const handleAdminSetProjectProcess = (
    projectId: string,
    targetProcess: FactoryProcessKey | 'completed',
    notes?: string
  ) => {
    if (!canPerformAdminAction(currentUser)) return;
    const targetProject = projects.find((p) => p.id === projectId);
    if (!targetProject) return;

    const currentProc = getProjectCurrentProcess(targetProject);
    if (currentProc === targetProcess && !targetProject.processCompletedPairs) return;

    const wib = formatWibDateTime(new Date());
    setProjects((prev) =>
      prev.map((p) =>
        p.id === projectId
          ? {
              ...p,
              currentProcess: targetProcess,
              processCompletedPairs: undefined,
              processClosedShortfall: undefined,
            }
          : p
      )
    );

    if (currentProc !== 'completed') {
      const slaTarget = PROCESS_SLA_HOURS[currentProc] || 16;
      const newLog: ProcessHandoffLog = {
        id: `handoff-${Date.now()}`,
        projectId: targetProject.id,
        projectName: targetProject.name,
        productCode: targetProject.productCode || targetProject.sku,
        fromProcess: currentProc,
        toProcess: targetProcess,
        timestampWib: wib.fullStr,
        durationHours: slaTarget,
        slaTargetHours: slaTarget,
        routingType:
          currentProc === 'cutting' && targetProcess === 'preparation'
            ? 'direct_skip_subcont'
            : currentProc === 'cutting' && targetProcess === 'subcont'
            ? 'subcont_2nd_process'
            : 'standard',
        authorizedByName: `${currentUser.name} (Super Admin)`,
        authorizedByBadge: currentUser.badgeId,
        authorizedRole: 'admin',
        notes: notes || 'Super Admin direct process reassignment',
      };
      setHandoffLogs((prev) => [newLog, ...prev]);
    }
  };

  // Admin Reassign Process PIC
  const handleUpdateProcessPIC = (
    processKeyOrUpdatedPIC: FactoryProcessKey | ProcessPIC,
    updatedPicName?: string,
    updatedBadgeId?: string,
    updatedShift?: string
  ) => {
    if (!canPerformAdminAction(currentUser)) return;

    let targetKey: FactoryProcessKey;
    let patch: Partial<ProcessPIC>;

    if (typeof processKeyOrUpdatedPIC === 'object') {
      targetKey = processKeyOrUpdatedPIC.processKey;
      patch = processKeyOrUpdatedPIC;
    } else {
      targetKey = processKeyOrUpdatedPIC;
      patch = {
        picName: updatedPicName || '',
        badgeId: updatedBadgeId || '',
        shiftHours: updatedShift || '',
      };
    }

    setProcessPICs((prev) => {
      const next = prev.map((p) =>
        p.processKey === targetKey ? { ...p, ...patch } : p
      );
      try {
        localStorage.setItem('pwi2_process_pics', JSON.stringify(next));
      } catch (err) {
        console.warn('Failed to save PICs to localStorage:', err);
      }
      return next;
    });

    setBaseProcessMetrics((prev) =>
      prev.map((m) =>
        m.key === targetKey
          ? {
              ...m,
              supervisor: patch.picName || m.supervisor,
              shiftHours: patch.shiftHours || m.shiftHours,
              department: patch.department || m.department,
            }
          : m
      )
    );
  };

  const handleUpdateAdminProfile = (updated: AdminProfileData) => {
    setAdminProfile(updated);
    try {
      localStorage.setItem('pwi2_admin_profile', JSON.stringify(updated));
    } catch (err) {
      console.warn('Failed to save admin profile to localStorage:', err);
    }
  };

  // Add new project to the portfolio
  const handleCreateProject = (newProject: FootwearProject) => {
    setProjects((prev) => [newProject, ...prev]);
    setCurrentProjectId(newProject.id);
  };

  // Material Actions
  const handleAddMaterial = (newItem: BOMItem) => {
    setProjects((prev) =>
      prev.map((proj) => {
        if (proj.id !== currentProjectId) return proj;
        return {
          ...proj,
          bom: [newItem, ...proj.bom],
        };
      })
    );
  };

  const handleUpdateSourcingStatus = (itemId: string, newStatus: SourcingStatus) => {
    setProjects((prev) =>
      prev.map((proj) => {
        if (proj.id !== currentProjectId) return proj;
        return {
          ...proj,
          bom: proj.bom.map((item) =>
            item.id === itemId
              ? {
                  ...item,
                  sourcingStatus: newStatus,
                  criticalPathRisk: newStatus === 'delayed',
                }
              : item
          ),
        };
      })
    );
  };

  const handleUpdateTestStatus = (itemId: string, newStatus: ComplianceTestStatus) => {
    setProjects((prev) =>
      prev.map((proj) => {
        if (proj.id !== currentProjectId) return proj;
        return {
          ...proj,
          bom: proj.bom.map((item) =>
            item.id === itemId ? { ...item, testStatus: newStatus } : item
          ),
        };
      })
    );
  };

  const handleToggleCriticalRisk = (itemId: string) => {
    setProjects((prev) =>
      prev.map((proj) => {
        if (proj.id !== currentProjectId) return proj;
        return {
          ...proj,
          bom: proj.bom.map((item) =>
            item.id === itemId ? { ...item, criticalPathRisk: !item.criticalPathRisk } : item
          ),
        };
      })
    );
  };

  const handleDeleteItem = (itemId: string) => {
    setProjects((prev) =>
      prev.map((proj) => {
        if (proj.id !== currentProjectId) return proj;
        return {
          ...proj,
          bom: proj.bom.filter((item) => item.id !== itemId),
        };
      })
    );
  };

  const handleUpdateLabDip = (
    itemId: string,
    newStatus: LabDipStatus,
    round: number,
    notes?: string
  ) => {
    setProjects((prev) =>
      prev.map((proj) => {
        if (proj.id !== currentProjectId) return proj;
        return {
          ...proj,
          bom: proj.bom.map((item) => {
            if (item.id !== itemId) return item;
            return {
              ...item,
              labDipStatus: newStatus,
              labDipRound: round,
              sourcingStatus: newStatus === 'approved' ? 'swatch_approved' : item.sourcingStatus,
              criticalPathRisk: newStatus === 'rejected',
              notes: notes || item.notes,
            };
          }),
        };
      })
    );
  };

  // Add Material Arrival Record (with AWB, arrival count, rejection count & reasons)
  const handleAddMaterialArrivalRecord = (
    projectId: string,
    bomItemId: string,
    newRecord: MaterialArrivalRecord
  ) => {
    setProjects((prev) =>
      prev.map((proj) => {
        if (proj.id !== projectId) return proj;
        return {
          ...proj,
          bom: proj.bom.map((item) => {
            if (item.id !== bomItemId) return item;
            const updatedHistory = [newRecord, ...(item.arrivalHistory || [])];
            return {
              ...item,
              airwayBill: newRecord.airwayBill || item.airwayBill,
              arrivalHistory: updatedHistory,
              sourcingStatus:
                newRecord.status === 'accepted'
                  ? 'bulk_delivered'
                  : newRecord.status === 'rejected'
                  ? 'delayed'
                  : 'in_transit',
              criticalPathRisk: newRecord.status === 'rejected',
            };
          }),
        };
      })
    );
  };

  // Excel Portfolio & BOM Import Handlers
  const handleImportStyles = (newStyles: FootwearProject[]) => {
    setProjects((prev) => [...newStyles, ...prev]);
    if (newStyles.length > 0) {
      setCurrentProjectId(newStyles[0].id);
    }
  };

  const handleImportBOM = (targetProjectId: string, newBOM: BOMItem[]) => {
    setProjects((prev) =>
      prev.map((proj) => {
        if (proj.id !== targetProjectId) return proj;
        return {
          ...proj,
          bom: [...newBOM, ...proj.bom],
        };
      })
    );
  };

  const handleUpdateBOMItem = (projectId: string, updatedItem: BOMItem) => {
    setProjects((prev) =>
      prev.map((proj) => {
        if (proj.id !== projectId) return proj;
        return {
          ...proj,
          bom: proj.bom.map((b) => (b.id === updatedItem.id ? updatedItem : b)),
        };
      })
    );
  };

  // Overtime Schedule Handlers
  const handleAddOvertimeSchedule = (newRecord: OvertimeRecord) => {
    setOvertimeSchedules((prev) => [newRecord, ...prev]);
  };

  const handleUpdateOvertimeStatus = (
    id: string,
    status: 'active' | 'scheduled' | 'completed'
  ) => {
    setOvertimeSchedules((prev) =>
      prev.map((s) => (s.id === id ? { ...s, status } : s))
    );
  };

  // Sample Room Actions
  const handleToggleResolveComment = (sampleId: string, commentId: string) => {
    setProjects((prev) =>
      prev.map((proj) => {
        if (proj.id !== currentProjectId) return proj;
        return {
          ...proj,
          samples: proj.samples.map((s) => {
            if (s.id !== sampleId) return s;
            return {
              ...s,
              fitComments: s.fitComments.map((c) =>
                c.id === commentId ? { ...c, resolved: !c.resolved } : c
              ),
            };
          }),
        };
      })
    );
  };

  const handleAddComment = (
    sampleId: string,
    area: FitComment['area'],
    severity: FitComment['severity'],
    comment: string,
    author: string
  ) => {
    const newCommentObj: FitComment = {
      id: `comment-${Date.now()}`,
      timestamp: new Date().toISOString().split('T')[0],
      author,
      role: 'Quality & Fit Inspector',
      area,
      severity,
      comment,
      resolved: false,
    };

    setProjects((prev) =>
      prev.map((proj) => {
        if (proj.id !== currentProjectId) return proj;
        return {
          ...proj,
          samples: proj.samples.map((s) => {
            if (s.id !== sampleId) return s;
            return {
              ...s,
              fitComments: [newCommentObj, ...s.fitComments],
            };
          }),
        };
      })
    );
  };

  const handleUpdateSampleDecision = (sampleId: string, decision: 'approved' | 'rejected') => {
    setProjects((prev) =>
      prev.map((proj) => {
        if (proj.id !== currentProjectId) return proj;
        return {
          ...proj,
          samples: proj.samples.map((s) => {
            if (s.id !== sampleId) return s;
            return {
              ...s,
              decision,
              status: decision === 'approved' ? 'approved' : 'rejected_resample',
            };
          }),
        };
      })
    );
  };

  // Milestone Actions
  const handleToggleCompleteMilestone = (milestoneId: string) => {
    setProjects((prev) =>
      prev.map((proj) => {
        if (proj.id !== currentProjectId) return proj;
        return {
          ...proj,
          milestones: proj.milestones.map((m) => {
            if (m.id !== milestoneId) return m;
            const willBeCompleted = m.status !== 'completed';
            return {
              ...m,
              status: willBeCompleted ? 'completed' : 'on_track',
              actualDate: willBeCompleted ? new Date().toISOString().split('T')[0] : undefined,
              delayDays: 0,
            };
          }),
        };
      })
    );
  };

  // Alert Click Navigation (Opens Slide-Over Style Inspector Drawer at the relevant sub-tab)
  const handleSelectAlert = (alert: ErpAlert) => {
    if (alert.category === 'material') {
      setStyleDrawerTab('materials');
    } else if (alert.category === 'sample') {
      setStyleDrawerTab('samples');
      if (alert.relatedId) setActiveSampleId(alert.relatedId);
    } else if (alert.category === 'shipment') {
      setStyleDrawerTab('milestones');
    }
    setStyleDrawerOpen(true);
  };

  const handleDismissAlert = (alertId: string) => {
    setDismissedAlertIds((prev) => [...prev, alertId]);
  };

  const allTeams = useMemo(() => {
    const set = new Set<string>();
    projects.forEach((p) => {
      if (p.team) set.add(p.team);
    });
    return Array.from(set);
  }, [projects]);

  const handleLogin = (
    roleId: string,
    landingTab?: 'workshop_load' | 'control_tracker' | 'workstations' | 'performance'
  ) => {
    setCurrentUserRoleId(roleId);
    const matchedRole = availableRoles.find((r) => r.id === roleId);
    if (matchedRole?.role === 'process_pic' && matchedRole.processKey) {
      setFocusedStation(matchedRole.processKey);
      setActiveTab(landingTab || 'workstations');
    } else {
      setFocusedStation(null);
      setActiveTab(landingTab || 'workshop_load');
    }
    setIsAuthenticated(true);
  };

  if (!isAuthenticated) {
    return (
      <LoginPortal
        availableRoles={availableRoles}
        processPICs={processPICs}
        processMetrics={processMetrics}
        projects={projects}
        currentUserId={currentUserRoleId}
        onLogin={handleLogin}
        lang={language}
        onToggleLanguage={() => setLanguage((prev) => (prev === 'en' ? 'id' : 'en'))}
        theme={theme}
        onToggleTheme={() => setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'))}
      />
    );
  }

  return (
    <div className="min-h-screen flex flex-col bg-[var(--ground)] text-[var(--ink)] selection:bg-[var(--accent)] selection:text-white transition-colors">
      <a className="skip-link" href="#main">
        Skip to main content
      </a>

      {/* Top Application Navbar */}
      <Navbar
        projects={projects}
        currentProject={currentProject}
        onSelectProject={(id) => handleOpenStyleDrawer(id, 'overview')}
        activeTab={activeTab}
        onChangeTab={setActiveTab}
        onOpenAddMaterial={() => setAddMaterialOpen(true)}
        onOpenExportTechPack={() => setExportTechPackOpen(true)}
        onToggleSimulator={() => {
          setSimulatorOpen(!simulatorOpen);
          setStyleDrawerTab('milestones');
          setStyleDrawerOpen(true);
        }}
        simulatorOpen={simulatorOpen}
        daysUntilXF={criticalPath.daysUntilXF - simulatedDelayDays}
        onOpenImportExcel={() => setImportExcelOpen(true)}
        onOpenOvertimeSchedule={() => setOvertimeScheduleOpen(true)}
        onOpenExportProductionData={() => handleOpenExportModal()}
        overtimeHeadcount={totalOTHeadcount}
        activeOTShiftHours={activeShiftHours}
        lang={language}
        onToggleLanguage={() => setLanguage((prev) => (prev === 'en' ? 'id' : 'en'))}
        theme={theme}
        onToggleTheme={() => setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'))}
        selectedTeam={selectedTeam}
        onSelectTeam={setSelectedTeam}
        teams={allTeams}
        currentUser={currentUser}
        availableRoles={availableRoles}
        onSelectUserRole={(roleId) => {
          setCurrentUserRoleId(roleId);
          const nextRole = availableRoles.find((r) => r.id === roleId);
          if (nextRole?.role === 'process_pic' && nextRole.processKey) {
            setFocusedStation(nextRole.processKey);
            setActiveTab('workstations');
          } else {
            setFocusedStation(null);
            setActiveTab('workshop_load');
          }
        }}
        processPICs={processPICs}
        onLogout={() => setIsAuthenticated(false)}
        onOpenEditAdminProfile={() => setEditAdminProfileOpen(true)}
        isUrlReadOnly={isUrlReadOnly}
        syncStatus={syncStatus}
        onManualSync={handleManualSync}
        onOpenConnectMobile={() => setConnectMobileOpen(true)}
      />

      {/* Critical Path Alerts Strip (shown to Super Admin on style/sourcing views) */}
      {canPerformAdminAction(currentUser) && (
        <AlertBanner
          alerts={alerts}
          onSelectAlert={handleSelectAlert}
          onDismissAlert={handleDismissAlert}
        />
      )}

      {/* Main View Area */}
      <main id="main" tabIndex={-1} className="flex-1 max-w-7xl 2xl:max-w-[1440px] w-full mx-auto px-4 sm:px-6 lg:px-8 py-6 outline-none">
        <Suspense fallback={null}>
        {/* Default Workshop Load Summary View */}
        {activeTab === 'workshop_load' && (
          <div className="space-y-8">
            <WorkshopLoadSummary
              projects={
                selectedTeam === 'all'
                  ? projects
                  : projects.filter((p) => p.team === selectedTeam)
              }
              processMetrics={processMetrics}
              processPics={processPICs}
              currentUser={currentUser}
              onOpenStationQueue={(processKey) => {
                setFocusedStation(processKey);
                setActiveTab('workstations');
              }}
              onInspectProject={(id) => handleOpenStyleDrawer(id, 'overview')}
              showAnalytics={showAnalyticsInLoad}
              onToggleAnalytics={() => setShowAnalyticsInLoad((prev) => !prev)}
              onOpenPasteImage={(p) => {
                if (canPerformAdminAction(currentUser)) setPasteImageProject(p);
              }}
              onEditStationPic={(key) => {
                if (canPerformAdminAction(currentUser)) setEditingStationPicKey(key);
              }}
            />

            {showAnalyticsInLoad && (
              <div className="pt-6 border-t border-[var(--line)]">
                <PerformanceDashboard
                  handoffLogs={handoffLogs}
                  processPICs={processPICs}
                  onNavigateWorkstations={() => setActiveTab('workstations')}
                  lang={language}
                  theme={theme}
                />
              </div>
            )}
          </div>
        )}

        {/* Dedicated Process Control & Material Tracking Center */}
        {activeTab === 'control_tracker' && (
          <ProcessControlTracker
            projects={projects}
            onSelectProject={(id: string) => handleOpenStyleDrawer(id, 'overview')}
            onUpdateProjectStage={handleUpdateProjectStage}
            onOpenCreateProject={() => {
              if (canPerformAdminAction(currentUser)) setCreateProjectOpen(true);
            }}
            onOpenImportExcel={() => {
              if (canPerformAdminAction(currentUser)) setImportExcelOpen(true);
            }}
            onAddArrivalRecord={handleAddMaterialArrivalRecord}
            onUpdateBOMItem={handleUpdateBOMItem}
            processMetrics={processMetrics}
            onOpenExportModal={handleOpenExportModal}
            onUpdateProjectQuantity={handleUpdateProjectQuantity}
            lang={language}
            theme={theme}
            selectedTeam={selectedTeam}
            onSelectTeam={setSelectedTeam}
            currentUser={currentUser}
            processPICs={processPICs}
            onAdvanceProjectProcess={handleAdvanceProjectProcess}
            onNavigateWorkstations={() => setActiveTab('workstations')}
            onNavigatePerformance={() => {
              setShowAnalyticsInLoad(true);
              setActiveTab('workshop_load');
            }}
          />
        )}

        {/* Dedicated Process PIC Workstations Dashboard */}
        {activeTab === 'workstations' && (
          <ProcessWorkstationDashboard
            projects={
              selectedTeam === 'all'
                ? projects
                : projects.filter((p) => p.team === selectedTeam)
            }
            processMetrics={processMetrics}
            processPICs={processPICs}
            currentUser={currentUser}
            handoffLogs={handoffLogs}
            onAdvanceProjectProcess={handleAdvanceProjectProcess}
            onAdminSetProjectProcess={handleAdminSetProjectProcess}
            onUpdateProcessPIC={handleUpdateProcessPIC}
            onUpdateProjectQuantity={handleUpdateProjectQuantity}
            onOpenImportExcel={() => {
              if (canPerformAdminAction(currentUser)) setImportExcelOpen(true);
            }}
            onOpenAddMaterial={() => {
              if (canPerformAdminAction(currentUser)) setAddMaterialOpen(true);
            }}
            onOpenCreateProject={() => {
              if (canPerformAdminAction(currentUser)) setCreateProjectOpen(true);
            }}
            onSelectProject={(id) => handleOpenStyleDrawer(id, 'overview')}
            focusedStation={focusedStation}
            lang={language}
            theme={theme}
            onOpenEditStationPic={(key) => setEditingStationPicKey(key)}
          />
        )}

        {/* Process Performance & Bottleneck Analytics Dashboard */}
        {activeTab === 'performance' && (
          <PerformanceDashboard
            handoffLogs={handoffLogs}
            processPICs={processPICs}
            onNavigateWorkstations={() => setActiveTab('workstations')}
            lang={language}
            theme={theme}
          />
        )}

        {/* Main Stages Board Tab (Monitors all projects across stages) */}
        {activeTab === 'stage_board' && (
          <StageBoardView
            projects={projects}
            onSelectProject={(id) => handleOpenStyleDrawer(id, 'overview')}
            onUpdateProjectStage={handleUpdateProjectStage}
            onOpenCreateProject={() => {
              if (canPerformAdminAction(currentUser)) setCreateProjectOpen(true);
            }}
            currentUser={currentUser}
            lang={language}
            theme={theme}
          />
        )}

        {/* Selected Style Detail Overview */}
        {activeTab === 'overview' && (
          <ProjectOverview
            project={currentProject}
            sourcingReport={sourcingReport}
            criticalPath={criticalPath}
            alerts={alerts}
            onNavigateTab={setActiveTab}
            onSelectAlert={handleSelectAlert}
            onOpenPasteImage={(p) => setPasteImageProject(p)}
          />
        )}

        {/* Material Sourcing & BOM Hub */}
        {activeTab === 'materials' && (
          <MaterialSourcingTable
            bom={currentProject.bom}
            onOpenAddModal={() => {
              if (canPerformAdminAction(currentUser)) setAddMaterialOpen(true);
            }}
            onOpenLabDipModal={(item) => setActiveLabDipItem(item)}
            onUpdateSourcingStatus={handleUpdateSourcingStatus}
            onUpdateTestStatus={handleUpdateTestStatus}
            onToggleCriticalRisk={handleToggleCriticalRisk}
            onDeleteItem={handleDeleteItem}
            isAdmin={canPerformAdminAction(currentUser)}
          />
        )}

        {/* Factory Sample Room & Fit Gates */}
        {activeTab === 'samples' && (
          <SampleRoomTracker
            samples={currentProject.samples}
            activeSampleId={activeSampleId}
            onSelectSample={setActiveSampleId}
            onToggleResolveComment={handleToggleResolveComment}
            onAddComment={handleAddComment}
            onUpdateSampleDecision={handleUpdateSampleDecision}
          />
        )}

        {/* Shipment & Critical Path Gantt */}
        {activeTab === 'milestones' && (
          <MilestoneTimeline
            project={currentProject}
            milestones={currentProject.milestones}
            onToggleCompleteMilestone={handleToggleCompleteMilestone}
            onSimulateDelay={setSimulatedDelayDays}
            simulatedDelayDays={simulatedDelayDays}
          />
        )}
        </Suspense>
      </main>

      {/* Modals & Slide-Over Style Inspector Drawer */}
      <Suspense fallback={null}>
      <StyleInspectorDrawer
        isOpen={styleDrawerOpen}
        onClose={() => setStyleDrawerOpen(false)}
        project={currentProject}
        initialTab={styleDrawerTab}
        currentUser={currentUser}
        sourcingReport={sourcingReport}
        criticalPath={criticalPath}
        alerts={alerts}
        daysUntilXF={criticalPath.daysUntilXF - simulatedDelayDays}
        simulatedDelayDays={simulatedDelayDays}
        onSimulateDelay={setSimulatedDelayDays}
        onOpenAddMaterial={() => {
          if (canPerformAdminAction(currentUser)) setAddMaterialOpen(true);
        }}
        onOpenExportTechPack={() => setExportTechPackOpen(true)}
        onOpenLabDipModal={(item) => setActiveLabDipItem(item)}
        onUpdateSourcingStatus={handleUpdateSourcingStatus}
        onUpdateTestStatus={handleUpdateTestStatus}
        onToggleCriticalRisk={handleToggleCriticalRisk}
        onDeleteItem={handleDeleteItem}
        onAddArrivalRecord={handleAddMaterialArrivalRecord}
        onUpdateProjectStage={handleUpdateProjectStage}
        activeSampleId={activeSampleId}
        onSelectSample={setActiveSampleId}
        onToggleResolveComment={handleToggleResolveComment}
        onAddComment={handleAddComment}
        onUpdateSampleDecision={handleUpdateSampleDecision}
        onToggleCompleteMilestone={handleToggleCompleteMilestone}
        onUpdateProjectImage={(projId, img) => {
          if (canPerformAdminAction(currentUser)) handleUpdateProjectImage(projId, img);
        }}
        onOpenPasteImage={(p) => {
          if (canPerformAdminAction(currentUser)) setPasteImageProject(p);
        }}
      />

      <CreateProjectModal
        isOpen={createProjectOpen}
        onClose={() => setCreateProjectOpen(false)}
        onCreateProject={handleCreateProject}
      />

      <AddMaterialModal
        isOpen={addMaterialOpen}
        onClose={() => setAddMaterialOpen(false)}
        onAddMaterial={handleAddMaterial}
      />

      {activeLabDipItem && (
        <LabDipModal
          item={activeLabDipItem}
          isOpen={!!activeLabDipItem}
          onClose={() => setActiveLabDipItem(null)}
          onUpdateStatus={handleUpdateLabDip}
        />
      )}

      <TechPackExportModal
        project={currentProject}
        isOpen={exportTechPackOpen}
        onClose={() => setExportTechPackOpen(false)}
      />

      {/* Excel Portfolio & BOM Import Modal */}
      <ImportExcelModal
        isOpen={importExcelOpen}
        onClose={() => setImportExcelOpen(false)}
        projects={projects}
        currentProjectId={currentProjectId}
        onImportStyles={handleImportStyles}
        onImportBOM={handleImportBOM}
      />

      {/* Sample Room Overtime Schedule Modal */}
      <OvertimeScheduleModal
        isOpen={overtimeScheduleOpen}
        onClose={() => setOvertimeScheduleOpen(false)}
        schedules={overtimeSchedules}
        onAddSchedule={handleAddOvertimeSchedule}
        onUpdateStatus={handleUpdateOvertimeStatus}
      />

      {/* Factory Process Output & Production Data Export Modal (Daily, Weekly, Monthly, Season & By Process) */}
      <ExportProcessDataModal
        isOpen={exportModalOpen}
        onClose={() => setExportModalOpen(false)}
        defaultProcessKey={exportDefaultProcess}
      />

      {/* Paste Shoe Image Modal */}
      {pasteImageProject && (
        <PasteImageModal
          isOpen={!!pasteImageProject}
          project={pasteImageProject}
          onClose={() => setPasteImageProject(null)}
          onSaveImage={handleUpdateProjectImage}
        />
      )}

      {/* Edit Station PIC Assignment Modal (Super Admin Authorized) */}
      {activeEditingPIC && (
        <EditStationPicModal
          isOpen={!!activeEditingPIC}
          pic={activeEditingPIC}
          currentUser={currentUser}
          onClose={() => setEditingStationPicKey(null)}
          onSave={(updated) => {
            handleUpdateProcessPIC(updated);
            setEditingStationPicKey(null);
          }}
        />
      )}

      {/* Edit Super Admin Profile Modal */}
      {editAdminProfileOpen && (
        <EditAdminProfileModal
          isOpen={editAdminProfileOpen}
          currentUser={currentUser}
          adminProfile={adminProfile}
          onClose={() => setEditAdminProfileOpen(false)}
          onSave={handleUpdateAdminProfile}
          lang={language}
          theme={theme}
        />
      )}
      {/* Connect Mobile / Tablet QR Code Modal */}
      {connectMobileOpen && (
        <ConnectMobileModal
          isOpen={connectMobileOpen}
          onClose={() => setConnectMobileOpen(false)}
          lang={language}
          theme={theme}
        />
      )}

      {/* Offline Wi-Fi Drop Banner & Auto-Reconnection Indicator */}
      {syncStatus.status === 'offline' && (
        <aside
          role="status"
          aria-live="polite"
          className="fixed bottom-4 left-4 right-4 sm:left-auto sm:right-6 sm:max-w-md z-50 p-3.5 rounded-2xl bg-amber-950/95 border border-amber-600/70 text-amber-200 shadow-2xl backdrop-blur-md flex items-center justify-between gap-3 animate-fade-in"
        >
          <div className="flex items-center gap-2.5">
            <span className="relative flex h-2.5 w-2.5 shrink-0">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-amber-400 opacity-75"></span>
              <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-amber-500"></span>
            </span>
            <div className="text-xs">
              <div className="font-bold text-amber-100 flex items-center gap-1.5">
                <WifiOff className="w-3.5 h-3.5 text-amber-400" />
                <span>Wi-Fi Offline (Cached View)</span>
              </div>
              <p className="text-[11px] text-amber-300/80 mt-0.5">
                Auto-reconnecting to central factory host (10.102.33.68)...
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleManualSync}
            className="px-2.5 py-1 rounded-lg bg-amber-500/20 hover:bg-amber-500/30 border border-amber-500/40 text-[11px] font-mono font-bold text-amber-200 cursor-pointer shrink-0 transition-colors"
          >
            Retry Now
          </button>
        </aside>
      )}
      </Suspense>

      {/* Architectural Finale Footer */}
      <footer className="border-t border-[var(--line)] bg-[var(--surface)] mt-12">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 pb-6 border-b border-[var(--line)]">
            <div>
              <div className="text-[11px] font-mono uppercase tracking-wider text-[var(--muted)]">
                PT PARKLAND WORLD INDONESIA 2 // PLANT 04 SERANG
              </div>
              <div className="font-display text-4xl sm:text-6xl font-black text-[var(--ink)] tracking-tight mt-1">
                PWI2 DEV PROJECT TRACK
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setActiveTab('workshop_load')}
                className="min-h-[38px] px-3.5 py-2 rounded-md border border-[var(--line)] bg-[var(--ground)] text-xs font-mono font-bold text-[var(--ink)] hover:border-[var(--accent)] transition-colors cursor-pointer"
              >
                <span className="roll">
                  <span>Workshop Load Summary</span>
                  <span aria-hidden="true">Workshop Load Summary</span>
                </span>
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('workstations')}
                className="min-h-[38px] px-3.5 py-2 rounded-md border border-[var(--line)] bg-[var(--ground)] text-xs font-mono font-bold text-[var(--ink)] hover:border-[var(--accent)] transition-colors cursor-pointer"
              >
                <span className="roll">
                  <span>Station Hand-Off Queues</span>
                  <span aria-hidden="true">Station Hand-Off Queues</span>
                </span>
              </button>
              <button
                type="button"
                onClick={() => setIsAuthenticated(false)}
                className="min-h-[38px] px-3.5 py-2 rounded-md border border-[var(--line)] bg-[var(--ground)] text-xs font-mono font-bold text-[var(--ink)] hover:border-[var(--accent)] transition-colors cursor-pointer"
              >
                <span className="roll">
                  <span>Switch Role Portal</span>
                  <span aria-hidden="true">Switch Role Portal</span>
                </span>
              </button>
            </div>
          </div>

          <div className="pt-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs font-mono text-[var(--muted)]">
            <span>
              6-Station Sample Line (01 Material Setting to 06 Assembling) · 0.5&nbsp;pr Tolerance · Mandatory FST ISO-17707 Gate
            </span>
            <span>WIB (UTC+7) · Serang, Banten, Indonesia</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
