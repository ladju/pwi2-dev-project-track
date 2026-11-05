import React, { useMemo, useState } from 'react';
import { FootwearProject } from '../types/footwear';
import {
  FactoryProcessKey,
  ProcessOutputMetric,
  ProcessPIC,
  UserRoleSession,
} from '../types/factoryOutput';
import {
  canPerformAdminAction,
  formatPairsCount,
  getProjectActiveWipProcesses,
  getProjectProcessBreakdown,
  PROCESS_LABELS,
  PROCESS_SEQUENCE,
  roundToHalfPair,
} from '../utils/footwearErpLogic';
import {
  AlertTriangle,
  ArrowRight,
  BarChart3,
  Camera,
  CheckCircle2,
  ClipboardList,
  Eye,
  Factory,
  Layers,
  Pencil,
  Search,
  UserCheck,
} from 'lucide-react';

interface WorkshopLoadSummaryProps {
  projects: FootwearProject[];
  processMetrics: ProcessOutputMetric[];
  processPics: ProcessPIC[];
  currentUser: UserRoleSession;
  onOpenStationQueue: (processKey: FactoryProcessKey) => void;
  onInspectProject: (projectId: string) => void;
  showAnalytics?: boolean;
  onToggleAnalytics?: () => void;
  onOpenPasteImage?: (project: FootwearProject) => void;
  onEditStationPic?: (processKey: FactoryProcessKey) => void;
}

export const WorkshopLoadSummary: React.FC<WorkshopLoadSummaryProps> = ({
  projects,
  processMetrics,
  processPics,
  currentUser,
  onOpenStationQueue,
  onInspectProject,
  showAnalytics = false,
  onToggleAnalytics,
  onOpenPasteImage,
  onEditStationPic,
}) => {
  const footwearProjects = projects;
  const canEditPic = canPerformAdminAction(currentUser);
  const [selectedStationFilter, setSelectedStationFilter] = useState<
    FactoryProcessKey | 'all_outstanding' | 'completed'
  >('all_outstanding');
  const [hoveredStation, setHoveredStation] = useState<FactoryProcessKey | null>(null);
  const [searchTerm, setSearchTerm] = useState('');

  // Compute station load summaries directly from style breakdowns
  const stationSummaries = useMemo(() => {
    return PROCESS_SEQUENCE.map((key, idx) => {
      const pic = processPics.find((p) => p.processKey === key);
      const metric = processMetrics.find((m) => m.key === key);

      let outstandingPairs = 0;
      let completedPairs = 0;
      let effectivePlanPairs = 0;
      let outstandingStylesCount = 0;
      let completedStylesCount = 0;

      for (const project of footwearProjects) {
        const breakdown = getProjectProcessBreakdown(project);
        const st = breakdown[key];
        if (!st.routesThrough) continue;

        effectivePlanPairs = roundToHalfPair(effectivePlanPairs + st.effectivePlanPairs);
        if (st.wipPairs > 0) {
          outstandingPairs = roundToHalfPair(outstandingPairs + st.wipPairs);
          outstandingStylesCount += 1;
        }
        if (st.completedPairs > 0) {
          completedPairs = roundToHalfPair(completedPairs + st.completedPairs);
          if (st.isStationDone) {
            completedStylesCount += 1;
          }
        }
      }

      const completionPct =
        effectivePlanPairs > 0
          ? Math.min(100, Math.round((completedPairs / effectivePlanPairs) * 100))
          : 0;

      return {
        processKey: key,
        stepNumber: idx + 1,
        stepCode: String(idx + 1).padStart(2, '0'),
        label: PROCESS_LABELS[key],
        shortName: PROCESS_LABELS[key].replace(/^\d+\.\s*/, ''),
        picName: pic?.picName || metric?.supervisor || 'Assigned PIC',
        badgeId: pic?.badgeId || `PIC-0${idx + 1}`,
        outstandingPairs,
        outstandingStylesCount,
        completedPairs,
        completedStylesCount,
        effectivePlanPairs,
        completionPct,
      };
    });
  }, [footwearProjects, processPics, processMetrics]);

  // Aggregate workshop KPIs
  const workshopKpis = useMemo(() => {
    const totalOutstandingPairs = roundToHalfPair(
      stationSummaries.reduce((acc, s) => acc + s.outstandingPairs, 0)
    );

    let activeStylesOnFloor = 0;
    let fullyCompletedStyles = 0;
    let fullyCompletedPairs = 0;

    for (const project of footwearProjects) {
      const activeProcs = getProjectActiveWipProcesses(project);
      const breakdown = getProjectProcessBreakdown(project);
      if (activeProcs.length > 0) {
        activeStylesOnFloor += 1;
      } else if (breakdown.assembling.isStationDone) {
        fullyCompletedStyles += 1;
        fullyCompletedPairs = roundToHalfPair(
          fullyCompletedPairs + breakdown.assembling.completedPairs
        );
      }
    }

    const sortedByLoad = [...stationSummaries].sort(
      (a, b) =>
        b.outstandingPairs - a.outstandingPairs ||
        b.outstandingStylesCount - a.outstandingStylesCount
    );
    const highestLoadStation = sortedByLoad[0] || stationSummaries[0];

    const myStationSummary =
      currentUser.role === 'process_pic' && currentUser.processKey
        ? stationSummaries.find((s) => s.processKey === currentUser.processKey) || null
        : null;

    return {
      totalOutstandingPairs,
      activeStylesOnFloor,
      fullyCompletedStyles,
      fullyCompletedPairs,
      highestLoadStation,
      myStationSummary,
    };
  }, [stationSummaries, footwearProjects, currentUser]);

  // Filter styles for the Outstanding Styles table
  const filteredStyles = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();

    return footwearProjects.filter((project) => {
      if (q) {
        const matchesName = project.name.toLowerCase().includes(q);
        const matchesCode = (project.productCode || project.sku || '')
          .toLowerCase()
          .includes(q);
        const matchesTeam = (project.team || '').toLowerCase().includes(q);
        if (!matchesName && !matchesCode && !matchesTeam) {
          return false;
        }
      }

      const activeProcs = getProjectActiveWipProcesses(project);
      const breakdown = getProjectProcessBreakdown(project);

      if (selectedStationFilter === 'all_outstanding') {
        return activeProcs.length > 0;
      }
      if (selectedStationFilter === 'completed') {
        return activeProcs.length === 0 && breakdown.assembling.isStationDone;
      }
      return breakdown[selectedStationFilter].wipPairs > 0;
    });
  }, [footwearProjects, selectedStationFilter, searchTerm]);

  const activeLoupeStation = useMemo(() => {
    const key =
      hoveredStation ||
      (selectedStationFilter !== 'all_outstanding' && selectedStationFilter !== 'completed'
        ? selectedStationFilter
        : workshopKpis.myStationSummary?.processKey ||
          workshopKpis.highestLoadStation?.processKey ||
          'material_setting');
    return stationSummaries.find((s) => s.processKey === key) || stationSummaries[0];
  }, [hoveredStation, selectedStationFilter, stationSummaries, workshopKpis]);

  return (
    <div className="space-y-8">
      {/* =====================================================================
          SECTION 1: ARCHITECTURAL POSTER HERO & LAST-TICKET TELEMETRY
         ===================================================================== */}
      <section
        aria-labelledby="workshop-poster-heading"
        className="rounded-lg border border-[var(--line)] bg-[var(--surface)] overflow-hidden shadow-xs"
      >
        {/* Top Four-Corner Spec Strip */}
        <div className="px-4 sm:px-6 py-2.5 border-b border-[var(--line)] flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono uppercase tracking-wider text-[var(--muted)] bg-[var(--ground)]/50">
          <div className="flex items-center gap-3">
            <span className="inline-flex items-center gap-1.5 font-bold text-[var(--ink)]">
              <span className="w-2 h-2 rounded-full bg-[var(--accent)]" aria-hidden="true" />
              SPEC TABLE 04 // SERANG BANTEN
            </span>
            <span className="hidden sm:inline">6°06&apos;S 106°09&apos;E</span>
          </div>
          <div className="flex items-center gap-4">
            <span>UNIT PRECISION: 0.5&nbsp;PR (L/R SHOE)</span>
            <span className="hidden md:inline text-[var(--ink)] font-semibold">
              OPERATOR: {currentUser.name} ({currentUser.badgeId})
            </span>
          </div>
        </div>

        {/* Asymmetric 12-Column Poster Composition */}
        <div className="grid grid-cols-1 lg:grid-cols-12 divide-y lg:divide-y-0 lg:divide-x divide-[var(--line)]">
          {/* Left 7 Columns: Poster Display Typography + Primary Stamp Action */}
          <div className="lg:col-span-7 p-6 sm:p-8 flex flex-col justify-between cad-backdrop">
            <div>
              <div className="flex flex-wrap items-center gap-2 mb-3">
                <span className="px-2.5 py-0.5 rounded text-xs font-mono font-bold uppercase tracking-wider bg-[var(--accent)] text-white">
                  Live Floor Telemetry
                </span>
                {currentUser.role === 'process_pic' && workshopKpis.myStationSummary && (
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded text-xs font-mono font-bold bg-emerald-500/15 text-emerald-600 dark:text-emerald-300 border border-emerald-500/30">
                    <UserCheck className="w-3.5 h-3.5" />
                    Assigned Station: {workshopKpis.myStationSummary.label}
                  </span>
                )}
              </div>

              <h1
                id="workshop-poster-heading"
                className="display-poster text-[var(--ink)] select-none"
              >
                WORKSHOP LOAD
              </h1>

              <p className="mt-4 text-sm sm:text-base text-[var(--muted)] max-w-[56ch] leading-relaxed">
                Real-time pair distribution across the six footwear sample stations. Every batch advances by physical last tag in{' '}
                <strong className="text-[var(--ink)] font-semibold">0.5&nbsp;pair</strong> increments from Material Setting through Final Assembling.
              </p>
            </div>

            {/* Primary Role CTA with Motion Verb (.btn-stamp + .roll) */}
            <div className="mt-6 pt-5 border-t border-[var(--line)] flex flex-wrap items-center justify-between gap-4">
              {currentUser.role === 'process_pic' && workshopKpis.myStationSummary ? (
                <button
                  type="button"
                  onClick={() => onOpenStationQueue(workshopKpis.myStationSummary!.processKey)}
                  className="btn-stamp min-h-[44px] inline-flex items-center gap-3 px-5 py-2.5 rounded-md bg-[var(--accent)] text-white text-sm font-bold tracking-wide cursor-pointer shadow-xs"
                >
                  <ClipboardList className="w-4 h-4 shrink-0" />
                  <span>
                    Open My Queue ({workshopKpis.myStationSummary.outstandingStylesCount}&nbsp;styles,{' '}
                    {formatPairsCount(workshopKpis.myStationSummary.outstandingPairs)}&nbsp;prs)
                  </span>
                  <ArrowRight className="w-4 h-4 shrink-0" />
                </button>
              ) : (
                <div className="flex flex-wrap items-center gap-2.5">
                  <button
                    type="button"
                    onClick={() =>
                      onOpenStationQueue(
                        workshopKpis.highestLoadStation?.processKey || 'material_setting'
                      )
                    }
                    className="btn-stamp min-h-[44px] inline-flex items-center gap-3 px-5 py-2.5 rounded-md bg-[var(--accent)] text-white text-sm font-bold tracking-wide cursor-pointer shadow-xs"
                  >
                    <ClipboardList className="w-4 h-4 shrink-0" />
                    <span>Open Station Hand-Off Queues</span>
                    <ArrowRight className="w-4 h-4 shrink-0" />
                  </button>

                  {onToggleAnalytics && (
                    <button
                      type="button"
                      onClick={onToggleAnalytics}
                      className={`min-h-[44px] inline-flex items-center gap-2 px-4 py-2.5 rounded-md border text-xs font-mono font-bold transition-colors cursor-pointer ${
                        showAnalytics
                          ? 'bg-[var(--ink)] text-[var(--ground)] border-[var(--ink)]'
                          : 'bg-[var(--surface)] text-[var(--ink)] border-[var(--line)] hover:border-[var(--accent)]'
                      }`}
                    >
                      <BarChart3 className="w-4 h-4 shrink-0 text-[var(--accent)]" />
                      <span>
                        {showAnalytics ? 'Hide Bottleneck Analytics' : 'Bottleneck & SLA Analytics'}
                      </span>
                    </button>
                  )}
                </div>
              )}

              <div className="text-xs font-mono text-[var(--muted)]">
                ACTIVE LOUPE:{' '}
                <strong className="text-[var(--ink)]">
                  {activeLoupeStation.stepCode} {activeLoupeStation.shortName.toUpperCase()} (
                  {formatPairsCount(activeLoupeStation.outstandingPairs)}&nbsp;PRS)
                </strong>
              </div>
            </div>
          </div>

          {/* Right 5 Columns: 3 Ruled Spec Readouts in Tabular Figures */}
          <div className="lg:col-span-5 grid grid-cols-1 sm:grid-cols-3 lg:grid-cols-1 divide-y sm:divide-y-0 sm:divide-x lg:divide-x-0 lg:divide-y divide-[var(--line)] bg-[var(--surface)]">
            {/* Spec Readout 01: Total Outstanding Load */}
            <div className="p-5 flex flex-col justify-between">
              <div className="flex items-center justify-between text-xs font-mono uppercase tracking-wider text-[var(--muted)]">
                <span>01 // OUTSTANDING WIP LOAD</span>
                <Layers className="w-4 h-4 text-[var(--accent)]" />
              </div>
              <div className="mt-2 flex items-baseline justify-between gap-2">
                <div className="display-numeral text-[var(--ink)]">
                  {formatPairsCount(workshopKpis.totalOutstandingPairs)}
                  <span className="text-base font-mono font-semibold text-[var(--muted)] ml-1.5">
                    PRS
                  </span>
                </div>
                <span className="text-xs font-mono font-semibold px-2 py-0.5 rounded bg-[var(--surface-elevated)] text-[var(--ink)]">
                  {workshopKpis.activeStylesOnFloor} active styles
                </span>
              </div>
              <p className="text-xs text-[var(--muted)] mt-1.5">
                Pairs currently waiting at stations 01 through 06 for PIC handoff.
              </p>
            </div>

            {/* Spec Readout 02: Highest Station Load (Bottleneck Watch) */}
            <div className="p-5 flex flex-col justify-between bg-amber-500/5">
              <div className="flex items-center justify-between text-xs font-mono uppercase tracking-wider text-amber-700 dark:text-amber-300">
                <span>02 // HIGHEST STATION LOAD</span>
                <AlertTriangle className="w-4 h-4 text-amber-600 dark:text-amber-400" />
              </div>
              {workshopKpis.highestLoadStation ? (
                <>
                  <div className="mt-2 flex items-baseline justify-between gap-2">
                    <span className="font-display text-2xl sm:text-3xl font-extrabold text-[var(--ink)] truncate">
                      {workshopKpis.highestLoadStation.stepCode}.{' '}
                      {workshopKpis.highestLoadStation.shortName}
                    </span>
                    <span className="display-numeral text-amber-600 dark:text-amber-400 shrink-0">
                      {formatPairsCount(workshopKpis.highestLoadStation.outstandingPairs)}
                      <span className="text-sm font-mono ml-1">PRS</span>
                    </span>
                  </div>
                  <div className="mt-1.5 flex items-center justify-between gap-2 text-xs text-[var(--muted)]">
                    <span className="truncate">
                      {workshopKpis.highestLoadStation.outstandingStylesCount} styles waiting · PIC:{' '}
                      {workshopKpis.highestLoadStation.picName}
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        onOpenStationQueue(workshopKpis.highestLoadStation.processKey)
                      }
                      className="min-h-[28px] px-2 py-0.5 rounded font-mono font-bold text-amber-800 dark:text-amber-300 bg-amber-500/15 hover:bg-amber-500/25 transition-colors shrink-0 cursor-pointer"
                    >
                      <span>Inspect Queue</span>
                    </button>
                  </div>
                </>
              ) : (
                <p className="text-sm text-[var(--muted)] mt-2">No active station backlog.</p>
              )}
            </div>

            {/* Spec Readout 03: Completed Floor Output */}
            <div className="p-5 flex flex-col justify-between">
              <div className="flex items-center justify-between text-xs font-mono uppercase tracking-wider text-[var(--muted)]">
                <span>03 // COMPLETED 06. ASSEMBLING</span>
                <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
              </div>
              <div className="mt-2 flex items-baseline justify-between gap-2">
                <div className="display-numeral text-emerald-600 dark:text-emerald-400">
                  {formatPairsCount(workshopKpis.fullyCompletedPairs)}
                  <span className="text-base font-mono font-semibold text-[var(--muted)] ml-1.5">
                    PRS
                  </span>
                </div>
                <span className="text-xs font-mono font-semibold px-2 py-0.5 rounded bg-emerald-500/15 text-emerald-700 dark:text-emerald-300">
                  {workshopKpis.fullyCompletedStyles} styles done
                </span>
              </div>
              <p className="text-xs text-[var(--muted)] mt-1.5">
                Finished pairs cleared through all six sample room stations.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* =====================================================================
          SECTION 2: SIGNATURE MOMENT - 6-STATION CONVEYOR & SPEC MATRIX
         ===================================================================== */}
      <section aria-labelledby="station-matrix-heading" className="space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
          <div>
            <div className="text-[11px] font-mono uppercase tracking-wider text-[var(--muted)]">
              SEQUENTIAL SAMPLE PIPELINE // STATIONS 01 TO 06
            </div>
            <h2
              id="station-matrix-heading"
              className="font-display text-2xl sm:text-3xl font-extrabold text-[var(--ink)] mt-0.5"
            >
              6-Station Workshop Conveyor Load
            </h2>
          </div>

          {selectedStationFilter !== 'all_outstanding' && (
            <button
              type="button"
              onClick={() => setSelectedStationFilter('all_outstanding')}
              className="min-h-[36px] self-start sm:self-auto px-3 py-1.5 rounded-md border border-[var(--line)] bg-[var(--surface)] text-xs font-mono font-bold text-[var(--ink)] hover:border-[var(--accent)] transition-colors cursor-pointer"
            >
              <span>Reset Filter (Show All {workshopKpis.activeStylesOnFloor} Active Styles)</span>
            </button>
          )}
        </div>

        {/* Continuous Conveyor Pulse Strip (Moves gently at rest when html.motion is active) */}
        <div
          className="h-2 rounded-t-md border border-b-0 border-[var(--line)] conveyor-pulse"
          aria-hidden="true"
        />

        {/* 6-Station Architectural Matrix */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 border border-[var(--line)] rounded-b-lg bg-[var(--surface)] divide-y sm:divide-y-0 sm:divide-x divide-[var(--line)] overflow-hidden shadow-xs">
          {stationSummaries.map((station) => {
            const isSelected = selectedStationFilter === station.processKey;
            const isMyStation =
              currentUser.role === 'process_pic' &&
              currentUser.processKey === station.processKey;
            const isHighestLoad =
              workshopKpis.highestLoadStation?.processKey === station.processKey &&
              station.outstandingPairs > 0;

            return (
              <article
                key={station.processKey}
                onMouseEnter={() => setHoveredStation(station.processKey)}
                onMouseLeave={() => setHoveredStation(null)}
                className={`p-4 flex flex-col justify-between transition-colors relative ${
                  isSelected
                    ? 'bg-[var(--accent)]/10 ring-2 ring-inset ring-[var(--accent)]'
                    : isMyStation
                    ? 'bg-emerald-500/5'
                    : 'hover:bg-[var(--surface-elevated)]/50'
                }`}
              >
                {/* Top Station Number & Role Stamp */}
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <span className="font-display text-4xl font-black text-[var(--ink)] leading-none">
                      {station.stepCode}
                    </span>
                    <div className="flex flex-col items-end gap-1">
                      {isMyStation && (
                        <span className="px-1.5 py-0.5 rounded text-[10px] font-mono font-bold uppercase bg-emerald-600 text-white">
                          Your Station
                        </span>
                      )}
                      {isHighestLoad && (
                        <span className="px-1.5 py-0.5 rounded text-[10px] font-mono font-bold uppercase bg-amber-500 text-slate-950">
                          Peak Load
                        </span>
                      )}
                      <span className="px-1.5 py-0.5 rounded text-[11px] font-mono font-bold bg-[var(--surface-elevated)] text-[var(--ink)]">
                        {station.outstandingStylesCount}{' '}
                        {station.outstandingStylesCount === 1 ? 'style' : 'styles'}
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-1 mt-2">
                    <h3 className="text-sm font-bold text-[var(--ink)] truncate">
                      {station.shortName}
                    </h3>
                    {canEditPic && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onEditStationPic?.(station.processKey);
                        }}
                        title={`Edit PIC for ${station.shortName} (Super Admin)`}
                        aria-label={`Edit PIC for ${station.shortName}`}
                        className="p-1 rounded-md text-[var(--muted)] hover:text-[var(--accent)] hover:bg-[var(--surface-elevated)] border border-transparent hover:border-[var(--line)] transition-all cursor-pointer shrink-0"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                  <p className="text-[11px] font-mono text-[var(--muted)] truncate">
                    {station.picName} · {station.badgeId}
                  </p>

                  {/* Outstanding Waiting Pairs */}
                  <div className="mt-4 pt-3 border-t border-[var(--line)]">
                    <div className="text-[10px] font-mono uppercase tracking-wider text-[var(--muted)]">
                      Outstanding Waiting
                    </div>
                    <div className="mt-0.5 flex items-baseline justify-between">
                      <span className="font-display text-3xl font-extrabold text-[var(--ink)]">
                        {formatPairsCount(station.outstandingPairs)}
                        <span className="text-xs font-mono font-normal text-[var(--muted)] ml-1">
                          prs
                        </span>
                      </span>
                      <span className="text-xs font-mono font-bold text-emerald-600 dark:text-emerald-400">
                        {station.completionPct}% done
                      </span>
                    </div>
                  </div>

                  {/* Single Mechanical Load Bar */}
                  <div className="mt-2 w-full h-1.5 rounded-full bg-[var(--surface-elevated)] overflow-hidden">
                    <div
                      className="h-full bg-[var(--accent)] transition-all duration-300"
                      style={{ width: `${station.completionPct}%` }}
                    />
                  </div>
                  <div className="mt-1.5 flex items-center justify-between text-[11px] font-mono text-[var(--muted)]">
                    <span>Handed off:</span>
                    <span className="font-semibold text-[var(--ink)]">
                      {formatPairsCount(station.completedPairs)}&nbsp;prs
                    </span>
                  </div>
                </div>

                {/* Station Card Dual Action Footer */}
                <div className="mt-4 pt-3 border-t border-[var(--line)] grid grid-cols-2 gap-1.5">
                  <button
                    type="button"
                    onClick={() =>
                      setSelectedStationFilter(
                        isSelected ? 'all_outstanding' : station.processKey
                      )
                    }
                    className={`min-h-[36px] px-2 py-1.5 rounded text-[11px] font-mono font-bold transition-colors cursor-pointer ${
                      isSelected
                        ? 'bg-[var(--ink)] text-[var(--ground)]'
                        : 'bg-[var(--surface-elevated)] text-[var(--ink)] hover:border-[var(--accent)]'
                    }`}
                  >
                    <span>{isSelected ? 'Filtered' : 'Filter'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => onOpenStationQueue(station.processKey)}
                    className="btn-stamp min-h-[36px] inline-flex items-center justify-center gap-1 px-2 py-1.5 rounded text-[11px] font-mono font-bold border border-[var(--line)] text-[var(--ink)] cursor-pointer"
                  >
                    <span>Queue</span>
                    <ArrowRight className="w-3 h-3 shrink-0" />
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      </section>

      {/* =====================================================================
          SECTION 3: RULED LAST-TICKET LEDGER (ACTIVE STYLES TABLE)
         ===================================================================== */}
      <section
        aria-labelledby="last-ledger-heading"
        className="rounded-lg border border-[var(--line)] bg-[var(--surface)] shadow-xs overflow-hidden"
      >
        <div className="p-4 sm:p-5 border-b border-[var(--line)] flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div>
            <div className="text-[11px] font-mono uppercase tracking-wider text-[var(--muted)]">
              ACTIVE SAMPLE TICKETS // 0.5 PAIR INCREMENT LEDGER
            </div>
            <h2
              id="last-ledger-heading"
              className="font-display text-2xl font-extrabold text-[var(--ink)] mt-0.5"
            >
              {selectedStationFilter === 'all_outstanding'
                ? 'All Styles with Outstanding Workshop Load'
                : selectedStationFilter === 'completed'
                ? 'Completed Styles (Cleared 06. Assembling)'
                : `Outstanding Styles at ${PROCESS_LABELS[selectedStationFilter]}`}
            </h2>
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
            {/* Filter Pills */}
            <div className="flex items-center gap-1.5 overflow-x-auto pb-1 sm:pb-0">
              <button
                type="button"
                onClick={() => setSelectedStationFilter('all_outstanding')}
                className={`min-h-[38px] px-3 py-1.5 rounded-md text-xs font-mono font-bold whitespace-nowrap transition-colors cursor-pointer ${
                  selectedStationFilter === 'all_outstanding'
                    ? 'bg-[var(--ink)] text-[var(--ground)]'
                    : 'bg-[var(--surface-elevated)] text-[var(--ink)]'
                }`}
              >
                <span>Active WIP ({workshopKpis.activeStylesOnFloor})</span>
              </button>

              {currentUser.role === 'process_pic' && currentUser.processKey && (
                <button
                  type="button"
                  onClick={() => setSelectedStationFilter(currentUser.processKey!)}
                  className={`min-h-[38px] px-3 py-1.5 rounded-md text-xs font-mono font-bold whitespace-nowrap transition-colors cursor-pointer ${
                    selectedStationFilter === currentUser.processKey
                      ? 'bg-emerald-600 text-white'
                      : 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                  }`}
                >
                  <span>
                    My Station ({workshopKpis.myStationSummary?.outstandingStylesCount ?? 0})
                  </span>
                </button>
              )}

              <button
                type="button"
                onClick={() => setSelectedStationFilter('completed')}
                className={`min-h-[38px] px-3 py-1.5 rounded-md text-xs font-mono font-bold whitespace-nowrap transition-colors cursor-pointer ${
                  selectedStationFilter === 'completed'
                    ? 'bg-[var(--ink)] text-[var(--ground)]'
                    : 'bg-[var(--surface-elevated)] text-[var(--ink)]'
                }`}
              >
                <span>Completed ({workshopKpis.fullyCompletedStyles})</span>
              </button>
            </div>

            {/* Search Input */}
            <div className="relative">
              <Search className="w-4 h-4 text-[var(--muted)] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Filter style, SKU or team..."
                aria-label="Filter styles by name, code or team"
                className="min-h-[38px] w-full sm:w-56 pl-9 pr-3 py-1.5 text-xs font-mono rounded-md border border-[var(--line)] bg-[var(--ground)] text-[var(--ink)] placeholder:text-[var(--muted)]"
              />
            </div>
          </div>
        </div>

        {filteredStyles.length === 0 ? (
          <div className="p-10 text-center">
            <p className="text-sm font-bold text-[var(--ink)]">
              No styles match the current station filter.
            </p>
            <p className="text-xs text-[var(--muted)] mt-1">
              Switch back to Active WIP or clear the search filter to inspect all workshop tickets.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto relative">
            <table className="w-full text-left border-collapse">
              <thead className="border-b border-[var(--line)] bg-[var(--surface)] text-[11px] font-mono font-bold uppercase tracking-wider text-[var(--muted)]">
                <tr>
                  <th className="py-3 px-3 sm:px-4">Article &amp; Style</th>
                  <th className="py-3 px-2 sm:px-3 text-center whitespace-nowrap">Sourcing</th>
                  <th className="py-3 px-2 sm:px-3 text-center whitespace-nowrap">Dev Stage</th>
                  <th className="py-3 px-2 sm:px-3 text-right whitespace-nowrap">Order Spec</th>
                  <th className="py-3 px-3 sm:px-4">Outstanding Station WIP</th>
                  <th className="py-3 px-2 sm:px-3 text-right whitespace-nowrap">06. Output</th>
                  <th className="py-3 px-3 sm:px-4 text-right sticky right-0 bg-[var(--surface)] border-l border-[var(--line)] shadow-[-6px_0_10px_-4px_rgba(0,0,0,0.12)] z-10 whitespace-nowrap min-w-[180px]">
                    Action
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--line)] text-sm">
                {filteredStyles.map((project, idx) => {
                  const breakdown = getProjectProcessBreakdown(project);
                  const activeProcs = getProjectActiveWipProcesses(project);
                  const primaryQueueKey: FactoryProcessKey =
                    currentUser.role === 'process_pic' &&
                    currentUser.processKey &&
                    breakdown[currentUser.processKey].wipPairs > 0
                      ? currentUser.processKey
                      : activeProcs[0] || 'assembling';

                  return (
                    <tr
                      key={project.id}
                      className="group hover:bg-[var(--surface-elevated)]/40 transition-colors"
                    >
                      <td className="py-3 px-3 sm:px-4 max-w-[240px] lg:max-w-[280px]">
                        <div className="flex items-start gap-2.5">
                          <span className="text-[11px] font-mono text-[var(--muted)] w-5 shrink-0 mt-1">
                            {String(idx + 1).padStart(2, '0')}
                          </span>
                          <div className="relative group/thumb shrink-0">
                            <img
                              src={project.heroImage}
                              alt={`${project.name} sample shoe profile`}
                              width={40}
                              height={40}
                              loading={idx < 4 ? 'eager' : 'lazy'}
                              decoding="async"
                              className="w-10 h-10 rounded object-cover border border-[var(--line)] shrink-0 bg-[var(--ground)]"
                            />
                            {onOpenPasteImage && (
                              <button
                                type="button"
                                onClick={() => onOpenPasteImage(project)}
                                title="Paste or change shoe photo"
                                aria-label={`Paste or change shoe photo for ${project.name}`}
                                className="absolute inset-0 bg-slate-950/70 opacity-0 group-hover/thumb:opacity-100 transition-opacity flex items-center justify-center rounded text-white cursor-pointer"
                              >
                                <Camera className="w-3.5 h-3.5 text-white" />
                              </button>
                            )}
                          </div>
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <span className="font-display text-base font-black tracking-tight text-[var(--ink)] truncate">
                                {project.name}
                              </span>
                              {project.productSequenceId && (
                                <span className="px-1.5 py-0.2 rounded text-[10px] font-mono font-bold uppercase bg-[var(--surface-elevated)] text-[var(--ink)] border border-[var(--line)] shrink-0">
                                  {project.productSequenceId}
                                </span>
                              )}
                            </div>
                            <div
                              className="text-[11px] font-mono text-[var(--muted)] truncate mt-0.5"
                              title={`${project.project || ''} ${project.colorwayName ? `· ${project.colorwayName}` : ''}`}
                            >
                              {project.project && (
                                <strong className="text-[var(--ink)] font-semibold">
                                  {project.project}
                                </strong>
                              )}
                              {project.colorwayName && <span> · {project.colorwayName}</span>}
                            </div>
                            {project.projectType && (
                              <div className="mt-0.5">
                                <span className="inline-block px-1.5 py-0.2 rounded text-[10px] font-mono font-medium bg-amber-500/10 text-amber-700 dark:text-amber-300 border border-amber-500/20 truncate max-w-full">
                                  {project.projectType}
                                </span>
                              </div>
                            )}
                          </div>
                        </div>
                      </td>

                      {/* Sourcing Configuration Column (PWI 3, PWI 5, PWI 2) */}
                      <td className="py-3 px-2 sm:px-3 text-center whitespace-nowrap">
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-xs font-mono font-black tracking-wider bg-[var(--accent)]/15 text-[var(--accent)] border border-[var(--accent)]/30">
                          <Factory className="w-3 h-3 shrink-0" />
                          <span>{project.sourcingConfiguration || project.productionFactory || 'PWI 2'}</span>
                        </span>
                      </td>

                      <td className="py-3 px-2 sm:px-3 text-center whitespace-nowrap">
                        <span className="inline-flex items-center px-2 py-0.5 rounded text-xs font-mono font-bold bg-[var(--surface-elevated)] text-[var(--ink)] uppercase">
                          {String(project.currentStage).replace(/_/g, ' ')}
                        </span>
                      </td>

                      <td className="py-3 px-2 sm:px-3 text-right font-mono font-bold text-[var(--ink)] tabular-nums whitespace-nowrap">
                        {formatPairsCount(project.orderVolumePairs)}&nbsp;prs
                      </td>

                      <td className="py-3 px-3 sm:px-4 max-w-[260px] lg:max-w-[320px]">
                        {activeProcs.length > 0 ? (
                          <div className="flex flex-wrap gap-1">
                            {activeProcs.map((procKey) => {
                              const st = breakdown[procKey];
                              const isMyProc =
                                currentUser.role === 'process_pic' &&
                                currentUser.processKey === procKey;
                              return (
                                <span
                                  key={procKey}
                                  className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-mono font-semibold ${
                                    isMyProc
                                      ? 'bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 border border-emerald-500/40'
                                      : 'bg-[var(--surface-elevated)] text-[var(--ink)] border border-[var(--line)]'
                                  }`}
                                >
                                  <span className="text-[var(--muted)]">{PROCESS_LABELS[procKey]}:</span>
                                  <strong className="font-bold tabular-nums">
                                    {formatPairsCount(st.wipPairs)}&nbsp;prs
                                  </strong>
                                </span>
                              );
                            })}
                          </div>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-xs font-mono font-bold text-emerald-600 dark:text-emerald-400">
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            All Stations Cleared
                          </span>
                        )}
                      </td>

                      <td className="py-3 px-2 sm:px-3 text-right font-mono text-xs text-[var(--muted)] tabular-nums whitespace-nowrap">
                        <strong className="text-[var(--ink)]">
                          {formatPairsCount(breakdown.assembling.completedPairs)}
                        </strong>{' '}
                        / {formatPairsCount(breakdown.assembling.effectivePlanPairs)}&nbsp;prs
                      </td>

                      {/* Sticky Right Action Column: Station Queue & Spec are always pinned & immediately accessible */}
                      <td className="py-3 px-3 sm:px-4 text-right sticky right-0 bg-[var(--surface)] group-hover:bg-[var(--surface-elevated)] border-l border-[var(--line)] shadow-[-6px_0_10px_-4px_rgba(0,0,0,0.12)] z-10 whitespace-nowrap transition-colors">
                        <div className="inline-flex items-center justify-end gap-1.5">
                          {activeProcs.length > 0 && (
                            <button
                              type="button"
                              onClick={() => onOpenStationQueue(primaryQueueKey)}
                              className="btn-stamp min-h-[34px] inline-flex items-center gap-1 px-2.5 py-1 rounded bg-[var(--accent)] text-white text-xs font-mono font-bold cursor-pointer hover:opacity-90 transition-opacity shrink-0 shadow-xs"
                              title={`Open Station Queue for ${PROCESS_LABELS[primaryQueueKey]}`}
                            >
                              <span>Station Queue</span>
                              <ArrowRight className="w-3.5 h-3.5" />
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => onInspectProject(project.id)}
                            className="min-h-[34px] inline-flex items-center gap-1 px-2.5 py-1 rounded border border-[var(--line)] bg-[var(--surface-elevated)] text-[var(--ink)] text-xs font-mono font-bold hover:border-[var(--accent)] transition-colors cursor-pointer shrink-0"
                            title="Open Style Inspector Drawer (Overview, BOM & AWB, Sample Room, Shipment)"
                          >
                            <Eye className="w-3.5 h-3.5" />
                            <span>Spec</span>
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
};
export default WorkshopLoadSummary;
