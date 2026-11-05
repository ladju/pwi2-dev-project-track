import React, { useEffect, useState } from 'react';
import {
  BOMItem,
  ComplianceTestStatus,
  DevelopmentStage,
  ErpAlert,
  FitComment,
  FootwearProject,
  MaterialArrivalRecord,
  SourcingStatus,
} from '../types/footwear';
import { UserRoleSession } from '../types/factoryOutput';
import {
  canPerformAdminAction,
  CriticalPathReport,
  FOOTWEAR_STAGES,
  formatPairsCount,
  getProjectProcessBreakdown,
  isFSTRequiredForStage,
  PROCESS_LABELS,
  PROCESS_SEQUENCE,
  SourcingReadinessReport,
} from '../utils/footwearErpLogic';
import { formatDateMMDDYYYY } from '../utils/dateUtils';
import { ProjectOverview } from './ProjectOverview';
import { MaterialSourcingTable } from './MaterialSourcingTable';
import { SampleRoomTracker } from './SampleRoomTracker';
import { MilestoneTimeline } from './MilestoneTimeline';
import {
  AlertTriangle,
  Camera,
  CheckCircle2,
  Clipboard,
  Clock,
  Download,
  FileText,
  FlaskConical,
  Layers,
  Lock,
  Package,
  Plane,
  Plus,
  ShieldCheck,
  SlidersHorizontal,
  TestTube2,
  X,
} from 'lucide-react';
import { extractImageFromPasteEvent } from '../utils/imagePasteHelper';

export type StyleDrawerTab = 'overview' | 'materials' | 'samples' | 'milestones';

interface StyleInspectorDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  project: FootwearProject;
  initialTab?: StyleDrawerTab;
  currentUser: UserRoleSession;
  sourcingReport: SourcingReadinessReport;
  criticalPath: CriticalPathReport;
  alerts: ErpAlert[];
  daysUntilXF: number;
  simulatedDelayDays: number;
  onSimulateDelay: (days: number) => void;
  onOpenAddMaterial: () => void;
  onOpenExportTechPack: () => void;
  onOpenLabDipModal: (item: BOMItem) => void;
  onUpdateSourcingStatus: (itemId: string, status: SourcingStatus) => void;
  onUpdateTestStatus: (itemId: string, status: ComplianceTestStatus) => void;
  onToggleCriticalRisk: (itemId: string) => void;
  onDeleteItem: (itemId: string) => void;
  onAddArrivalRecord: (
    projectId: string,
    bomItemId: string,
    record: MaterialArrivalRecord
  ) => void;
  onUpdateProjectStage: (
    projectId: string,
    newStage: DevelopmentStage,
    options?: { adminOverrideFst?: boolean; markFstPassed?: boolean }
  ) => { allowed: boolean; reason: string };
  activeSampleId: string;
  onSelectSample: (sampleId: string) => void;
  onToggleResolveComment: (sampleId: string, commentId: string) => void;
  onAddComment: (
    sampleId: string,
    area: FitComment['area'],
    severity: FitComment['severity'],
    comment: string,
    author: string
  ) => void;
  onUpdateSampleDecision: (sampleId: string, decision: 'approved' | 'rejected') => void;
  onToggleCompleteMilestone: (milestoneId: string) => void;
  onUpdateProjectImage?: (projectId: string, imageUrl: string) => void;
  onOpenPasteImage?: (project: FootwearProject) => void;
}

export const StyleInspectorDrawer: React.FC<StyleInspectorDrawerProps> = ({
  isOpen,
  onClose,
  project,
  initialTab = 'overview',
  currentUser,
  sourcingReport,
  criticalPath,
  alerts,
  daysUntilXF,
  simulatedDelayDays,
  onSimulateDelay,
  onOpenAddMaterial,
  onOpenExportTechPack,
  onOpenLabDipModal,
  onUpdateSourcingStatus,
  onUpdateTestStatus,
  onToggleCriticalRisk,
  onDeleteItem,
  onAddArrivalRecord,
  onUpdateProjectStage,
  activeSampleId,
  onSelectSample,
  onToggleResolveComment,
  onAddComment,
  onUpdateSampleDecision,
  onToggleCompleteMilestone,
  onUpdateProjectImage,
  onOpenPasteImage,
}) => {
  const [activeSubTab, setActiveSubTab] = useState<StyleDrawerTab>(initialTab);
  const [stageGateFeedback, setStageGateFeedback] = useState<string | null>(null);
  const [pasteFeedback, setPasteFeedback] = useState<string | null>(null);

  // Quick AWB Arrival Logger state inside BOM tab
  const [selectedBomIdForAwb, setSelectedBomIdForAwb] = useState<string>(
    project.bom[0]?.id || ''
  );
  const [awbCode, setAwbCode] = useState('');
  const [courierName, setCourierName] = useState('DHL Express');
  const [arrivedQty, setArrivedQty] = useState('50');

  const isAdmin = canPerformAdminAction(currentUser);

  useEffect(() => {
    setActiveSubTab(initialTab);
    setStageGateFeedback(null);
  }, [initialTab, project.id]);

  useEffect(() => {
    if (project.bom.length > 0 && !project.bom.some((b) => b.id === selectedBomIdForAwb)) {
      setSelectedBomIdForAwb(project.bom[0].id);
    }
  }, [project.bom, selectedBomIdForAwb]);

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

  // Global paste listener when drawer is open
  useEffect(() => {
    if (!isOpen) return;

    const handleDrawerPaste = async (e: ClipboardEvent) => {
      const target = e.target as HTMLElement;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.isContentEditable)
      ) {
        return;
      }

      const imageUrl = await extractImageFromPasteEvent(e);
      if (imageUrl && onUpdateProjectImage) {
        onUpdateProjectImage(project.id, imageUrl);
        setPasteFeedback('Shoe image updated from clipboard paste!');
        setTimeout(() => setPasteFeedback(null), 3500);
      }
    };

    window.addEventListener('paste', handleDrawerPaste);
    return () => window.removeEventListener('paste', handleDrawerPaste);
  }, [isOpen, project.id, onUpdateProjectImage]);

  if (!isOpen) return null;

  const breakdown = getProjectProcessBreakdown(project);
  const requiresFst = isFSTRequiredForStage(project.currentStage);
  const fstPassed = project.fstTest?.status === 'passed';

  const handleStageChange = (
    targetStage: DevelopmentStage,
    options?: { adminOverrideFst?: boolean; markFstPassed?: boolean }
  ) => {
    const res = onUpdateProjectStage(project.id, targetStage, options);
    setStageGateFeedback(res.reason);
  };

  const handleLogAwbArrival = (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAdmin || !selectedBomIdForAwb || !awbCode.trim()) return;
    const qty = Math.max(1, Number(arrivedQty) || 1);
    const targetBom = project.bom.find((b) => b.id === selectedBomIdForAwb);
    const nextBatch = (targetBom?.arrivalHistory?.length || 0) + 1;
    const newRecord: MaterialArrivalRecord = {
      id: `awb-${Date.now()}`,
      batchNumber: nextBatch,
      arrivalDate: new Date().toISOString().split('T')[0],
      airwayBill: awbCode.trim().toUpperCase(),
      courierCarrier: courierName.trim() || 'DHL Express',
      quantityReceived: qty,
      unit: targetBom?.unit || 'm / pcs',
      status: 'accepted',
      inspectorName: currentUser.name,
      warehouseLotNumber: `LOT-${new Date().getFullYear()}-${nextBatch}`,
    };
    onAddArrivalRecord(project.id, selectedBomIdForAwb, newRecord);
    setAwbCode('');
  };

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-slate-950/75 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="style-drawer-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-5xl h-full bg-[var(--ground)] text-[var(--ink)] border-l border-[var(--line)] shadow-2xl flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Style Ticket Header */}
        <div className="p-4 sm:p-6 bg-[var(--surface)] border-b border-[var(--line)]">
          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
            <div className="flex items-start gap-4">
              <div className="relative group shrink-0">
                <img
                  src={project.heroImage}
                  alt={`${project.name} sample shoe`}
                  width={64}
                  height={64}
                  className="w-16 h-16 rounded-md object-cover border border-[var(--line)] shrink-0 bg-[var(--ground)]"
                />
                {onOpenPasteImage && (
                  <button
                    type="button"
                    onClick={() => onOpenPasteImage(project)}
                    title="Paste or change shoe photo (Ctrl+V supported)"
                    aria-label="Paste or change shoe photo"
                    className="absolute inset-0 bg-slate-950/75 opacity-0 group-hover:opacity-100 transition-opacity flex flex-col items-center justify-center rounded-md text-white text-[10px] font-mono cursor-pointer"
                  >
                    <Camera className="w-4 h-4 mb-0.5 text-white" />
                    <span>Change</span>
                  </button>
                )}
              </div>
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="px-2 py-0.5 rounded text-[11px] font-mono font-bold uppercase bg-[var(--accent)] text-white">
                    {project.name}
                  </span>
                  {project.productSequenceId && (
                    <span className="px-2 py-0.5 rounded text-[11px] font-mono font-bold uppercase bg-[var(--surface-elevated)] text-[var(--ink)] border border-[var(--line)]">
                      Seq: {project.productSequenceId}
                    </span>
                  )}
                  <span className="px-2 py-0.5 rounded text-[11px] font-mono font-bold uppercase bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30">
                    Plant: {project.sourcingConfiguration || project.productionFactory || 'PWI 2'}
                  </span>
                  <span className="px-2 py-0.5 rounded text-[11px] font-mono font-bold uppercase bg-[var(--surface-elevated)] text-[var(--ink)]">
                    Stage: {String(project.currentStage).replace(/_/g, ' ')}
                  </span>
                  <span className="px-2 py-0.5 rounded text-[11px] font-mono font-bold bg-[var(--surface-elevated)] text-[var(--ink)]">
                    Qty: {formatPairsCount(project.orderVolumePairs)}&nbsp;prs
                  </span>
                  {onOpenPasteImage && (
                    <button
                      type="button"
                      onClick={() => onOpenPasteImage(project)}
                      className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded text-[11px] font-mono font-bold bg-[var(--surface-elevated)] border border-[var(--line)] text-[var(--ink)] hover:border-[var(--accent)] hover:text-[var(--accent)] transition-colors cursor-pointer"
                      title="Paste image directly (Ctrl+V) or upload file"
                    >
                      <Camera className="w-3 h-3 text-[var(--accent)]" />
                      <span>Paste Photo (Ctrl+V)</span>
                    </button>
                  )}
                  {!isAdmin && (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-mono font-bold bg-emerald-500/15 text-emerald-600 dark:text-emerald-300">
                      <Lock className="w-3 h-3" />
                      Read-Only PIC View
                    </span>
                  )}
                </div>

                <h2
                  id="style-drawer-title"
                  className="font-display text-2xl sm:text-3xl font-extrabold text-[var(--ink)] mt-1"
                >
                  {project.name}
                </h2>

                <div className="text-xs font-mono text-[var(--muted)] mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-1">
                  {project.project && <strong className="text-[var(--ink)]">{project.project}</strong>}
                  {project.colorwayName && <span>· {project.colorwayName}</span>}
                  {project.projectType && (
                    <span className="px-1.5 py-0.2 rounded text-[10px] font-medium bg-amber-500/10 text-amber-700 dark:text-amber-300 border border-amber-500/20">
                      {project.projectType}
                    </span>
                  )}
                </div>
                <p className="text-xs font-mono text-[var(--muted)] mt-1">
                  Team: {project.team} · Season: {project.season} · Developer: {project.developer} · Sourcing: {project.sourcingConfiguration || 'PWI 2'}
                </p>

                {pasteFeedback && (
                  <div className="mt-2.5 p-2 rounded bg-emerald-500/15 border border-emerald-500/30 text-emerald-700 dark:text-emerald-300 text-xs font-mono flex items-center gap-2 animate-in fade-in">
                    <CheckCircle2 className="w-4 h-4 shrink-0" />
                    <span>{pasteFeedback}</span>
                  </div>
                )}
              </div>
            </div>

            {/* Right Header Controls: Target XF Pill + Style Actions + Close */}
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <div className="flex items-center gap-2 px-3 py-1.5 rounded-md border border-[var(--line)] bg-[var(--ground)] text-xs font-mono">
                <span className="text-[var(--muted)]">Target XF:</span>
                <strong className="text-[var(--ink)]">
                  {formatDateMMDDYYYY(project.targetXFDate)}
                </strong>
                <span
                  className={`font-bold px-1.5 py-0.5 rounded text-[11px] ${
                    daysUntilXF < 60
                      ? 'bg-amber-500/20 text-amber-600 dark:text-amber-300'
                      : 'bg-emerald-500/20 text-emerald-600 dark:text-emerald-300'
                  }`}
                >
                  {daysUntilXF >= 0 ? `T-${daysUntilXF}d` : `+${Math.abs(daysUntilXF)}d`}
                </span>
              </div>

              <button
                type="button"
                onClick={onOpenExportTechPack}
                className="min-h-[38px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-[var(--line)] bg-[var(--ground)] text-xs font-mono font-bold text-[var(--ink)] hover:border-[var(--accent)] transition-colors cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Export BOM</span>
              </button>

              {isAdmin && (
                <button
                  type="button"
                  onClick={onOpenAddMaterial}
                  className="btn-stamp min-h-[38px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-[var(--accent)] text-white text-xs font-mono font-bold cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add Material</span>
                </button>
              )}

              <button
                type="button"
                onClick={onClose}
                aria-label="Close style inspector drawer"
                className="min-h-[38px] min-w-[38px] inline-flex items-center justify-center rounded-md border border-[var(--line)] bg-[var(--ground)] text-[var(--ink)] hover:border-[var(--accent)] transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* 4 Sub-Tabs Navigation */}
          <div className="flex items-center gap-2 mt-5 pt-3 border-t border-[var(--line)] overflow-x-auto">
            {[
              { id: 'overview', label: '1. Overview & FST Gate', icon: FileText },
              {
                id: 'materials',
                label: `2. BOM & AWB Arrivals (${project.bom.length})`,
                icon: Package,
              },
              {
                id: 'samples',
                label: `3. Sample Room & Fit (${project.samples.length})`,
                icon: TestTube2,
              },
              {
                id: 'milestones',
                label: `4. Shipment & Delay Sim`,
                icon: Clock,
              },
            ].map((tab) => {
              const Icon = tab.icon;
              const isActive = activeSubTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveSubTab(tab.id as StyleDrawerTab)}
                  className={`min-h-[38px] inline-flex items-center gap-2 px-3.5 py-2 rounded-md text-xs font-mono font-bold whitespace-nowrap transition-colors cursor-pointer ${
                    isActive
                      ? 'bg-[var(--ink)] text-[var(--ground)]'
                      : 'bg-[var(--ground)] text-[var(--muted)] hover:text-[var(--ink)] border border-[var(--line)]'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Scrollable Drawer Body */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-6">
          {/* SUB-TAB 1: OVERVIEW & FST GATE */}
          {activeSubTab === 'overview' && (
            <div className="space-y-6">
              {/* 6-Station Floor Progress & Mandatory FST Gate Card */}
              <div className="rounded-lg border border-[var(--line)] bg-[var(--surface)] p-4 sm:p-5 space-y-4">
                <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                  <div>
                    <div className="flex items-center gap-2">
                      <FlaskConical className="w-4 h-4 text-[var(--accent)]" />
                      <h3 className="text-sm font-bold text-[var(--ink)] uppercase font-mono">
                        Stage Advancement &amp; Mandatory FST ISO-17707 Gate
                      </h3>
                    </div>
                    <p className="text-xs text-[var(--muted)] mt-1">
                      Advancing to a new development stage requires a PASSED FST Lab Test on GTM / Confirm stages and automatically resets the 6-station floor tracker to 01. Material Setting.
                    </p>
                  </div>

                  {/* FST Status Pill & Stage Selector */}
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded text-xs font-mono font-bold ${
                        fstPassed
                          ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-300 border border-emerald-500/30'
                          : requiresFst
                          ? 'bg-rose-500/15 text-rose-600 dark:text-rose-300 border border-rose-500/30'
                          : 'bg-slate-500/15 text-[var(--muted)] border border-[var(--line)]'
                      }`}
                    >
                      {fstPassed ? (
                        <CheckCircle2 className="w-3.5 h-3.5" />
                      ) : (
                        <AlertTriangle className="w-3.5 h-3.5" />
                      )}
                      <span>
                        FST Lab: { (project.fstTest?.status || 'pending').toUpperCase() }
                      </span>
                    </span>

                    {isAdmin && (
                      <>
                        <select
                          aria-label="Change development stage for this style"
                          value={project.currentStage}
                          onChange={(e) =>
                            handleStageChange(e.target.value as DevelopmentStage)
                          }
                          className="min-h-[36px] px-3 py-1.5 rounded border border-[var(--line)] bg-[var(--ground)] text-xs font-mono font-bold text-[var(--ink)]"
                        >
                          {FOOTWEAR_STAGES.map((st) => (
                            <option key={st.id} value={st.id}>
                              {st.number}. {st.shortLabel}
                            </option>
                          ))}
                        </select>

                        {!fstPassed && (
                          <button
                            type="button"
                            onClick={() =>
                              handleStageChange(project.currentStage, {
                                markFstPassed: true,
                              })
                            }
                            className="min-h-[36px] px-3 py-1.5 rounded bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-mono font-bold cursor-pointer"
                          >
                            Mark FST Passed
                          </button>
                        )}
                      </>
                    )}
                  </div>
                </div>

                {stageGateFeedback && (
                  <div className="p-3 rounded border border-amber-500/40 bg-amber-500/10 text-xs font-mono text-[var(--ink)] flex flex-wrap items-center justify-between gap-2">
                    <span>{stageGateFeedback}</span>
                    {isAdmin && requiresFst && !fstPassed && (
                      <button
                        type="button"
                        onClick={() => {
                          const currentIdx = FOOTWEAR_STAGES.findIndex(
                            (s) => s.id === project.currentStage
                          );
                          const nextStage =
                            FOOTWEAR_STAGES[
                              Math.min(FOOTWEAR_STAGES.length - 1, currentIdx + 1)
                            ]?.id || project.currentStage;
                          handleStageChange(nextStage, { adminOverrideFst: true });
                        }}
                        className="px-2.5 py-1 rounded bg-amber-500 text-slate-950 font-bold cursor-pointer"
                      >
                        Admin Override FST &amp; Advance
                      </button>
                    )}
                  </div>
                )}

                {/* 6-Station Mini Breakdown */}
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2 pt-3 border-t border-[var(--line)]">
                  {PROCESS_SEQUENCE.map((procKey) => {
                    const st = breakdown[procKey];
                    return (
                      <div
                        key={procKey}
                        className="p-2.5 rounded border border-[var(--line)] bg-[var(--ground)] text-xs font-mono"
                      >
                        <div className="font-bold text-[var(--ink)] truncate">
                          {PROCESS_LABELS[procKey]}
                        </div>
                        <div className="mt-1 flex items-baseline justify-between">
                          <span className="text-[var(--muted)]">WIP:</span>
                          <strong className="text-[var(--ink)]">
                            {formatPairsCount(st.wipPairs)}&nbsp;prs
                          </strong>
                        </div>
                        <div className="flex items-baseline justify-between text-[11px]">
                          <span className="text-[var(--muted)]">Done:</span>
                          <span className="text-emerald-600 dark:text-emerald-400 font-bold">
                            {formatPairsCount(st.completedPairs)}&nbsp;prs
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              <ProjectOverview
                project={project}
                sourcingReport={sourcingReport}
                criticalPath={criticalPath}
                alerts={alerts}
                onNavigateTab={(tab) => {
                  if (
                    tab === 'materials' ||
                    tab === 'samples' ||
                    tab === 'milestones'
                  ) {
                    setActiveSubTab(tab);
                  }
                }}
                onSelectAlert={() => setActiveSubTab('materials')}
              />
            </div>
          )}

          {/* SUB-TAB 2: BOM & AWB ARRIVALS */}
          {activeSubTab === 'materials' && (
            <div className="space-y-6">
              {/* Quick AWB Customs & Arrival Logger (Admin Only) */}
              {isAdmin && project.bom.length > 0 && (
                <form
                  onSubmit={handleLogAwbArrival}
                  className="rounded-lg border border-[var(--line)] bg-[var(--surface)] p-4 flex flex-wrap items-end gap-3"
                >
                  <div className="flex items-center gap-2 w-full text-xs font-mono font-bold uppercase text-[var(--ink)]">
                    <Plane className="w-4 h-4 text-[var(--accent)]" />
                    <span>Log Material AWB Arrival Record</span>
                  </div>

                  <div className="flex-1 min-w-[180px]">
                    <label className="block text-[11px] font-mono text-[var(--muted)] mb-1">
                      BOM Component
                    </label>
                    <select
                      value={selectedBomIdForAwb}
                      onChange={(e) => setSelectedBomIdForAwb(e.target.value)}
                      className="w-full min-h-[38px] px-2.5 py-1.5 rounded border border-[var(--line)] bg-[var(--ground)] text-xs font-mono text-[var(--ink)]"
                    >
                      {project.bom.map((b) => (
                        <option key={b.id} value={b.id}>
                          {b.componentName} ({b.materialName})
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="w-40">
                    <label className="block text-[11px] font-mono text-[var(--muted)] mb-1">
                      AWB Number
                    </label>
                    <input
                      type="text"
                      value={awbCode}
                      onChange={(e) => setAwbCode(e.target.value)}
                      placeholder="DHL-8829104"
                      className="w-full min-h-[38px] px-2.5 py-1.5 rounded border border-[var(--line)] bg-[var(--ground)] text-xs font-mono text-[var(--ink)]"
                    />
                  </div>

                  <div className="w-32">
                    <label className="block text-[11px] font-mono text-[var(--muted)] mb-1">
                      Courier
                    </label>
                    <input
                      type="text"
                      value={courierName}
                      onChange={(e) => setCourierName(e.target.value)}
                      className="w-full min-h-[38px] px-2.5 py-1.5 rounded border border-[var(--line)] bg-[var(--ground)] text-xs font-mono text-[var(--ink)]"
                    />
                  </div>

                  <div className="w-24">
                    <label className="block text-[11px] font-mono text-[var(--muted)] mb-1">
                      Qty Arrived
                    </label>
                    <input
                      type="number"
                      min={1}
                      value={arrivedQty}
                      onChange={(e) => setArrivedQty(e.target.value)}
                      className="w-full min-h-[38px] px-2.5 py-1.5 rounded border border-[var(--line)] bg-[var(--ground)] text-xs font-mono text-[var(--ink)]"
                    />
                  </div>

                  <button
                    type="submit"
                    className="btn-stamp min-h-[38px] px-4 py-1.5 rounded bg-[var(--accent)] text-white text-xs font-mono font-bold cursor-pointer"
                  >
                    Record Arrival
                  </button>
                </form>
              )}

              <MaterialSourcingTable
                bom={project.bom}
                onOpenAddModal={() => {
                  if (isAdmin) onOpenAddMaterial();
                }}
                onOpenLabDipModal={onOpenLabDipModal}
                onUpdateSourcingStatus={onUpdateSourcingStatus}
                onUpdateTestStatus={onUpdateTestStatus}
                onToggleCriticalRisk={onToggleCriticalRisk}
                onDeleteItem={onDeleteItem}
                isAdmin={isAdmin}
              />
            </div>
          )}

          {/* SUB-TAB 3: SAMPLE ROOM & FIT */}
          {activeSubTab === 'samples' && (
            <SampleRoomTracker
              samples={project.samples}
              activeSampleId={activeSampleId}
              onSelectSample={onSelectSample}
              onToggleResolveComment={onToggleResolveComment}
              onAddComment={onAddComment}
              onUpdateSampleDecision={onUpdateSampleDecision}
            />
          )}

          {/* SUB-TAB 4: SHIPMENT & DELAY SIMULATOR */}
          {activeSubTab === 'milestones' && (
            <MilestoneTimeline
              project={project}
              milestones={project.milestones}
              onToggleCompleteMilestone={onToggleCompleteMilestone}
              onSimulateDelay={onSimulateDelay}
              simulatedDelayDays={simulatedDelayDays}
            />
          )}
        </div>
      </div>
    </div>
  );
};
export default StyleInspectorDrawer;
