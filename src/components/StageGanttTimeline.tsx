import React, { useState, useMemo, useRef } from 'react';
import { DevelopmentStage, FootwearProject } from '../types/footwear';
import {
  buildEightStageGanttItems,
  EightStageGanttItem,
  shiftIsoDateByDays,
} from '../utils/footwearErpLogic';
import { formatDateMMDDYYYY, formatWibDateTime } from '../utils/dateUtils';
import { Language, ThemeMode } from '../utils/i18n';
import {
  Calendar,
  GripHorizontal,
  FlaskConical,
  ChevronLeft,
  ChevronRight,
  Sparkles,
  ArrowRight,
} from 'lucide-react';

interface StageGanttTimelineProps {
  project: FootwearProject;
  projects: FootwearProject[];
  onSelectProject: (projectId: string) => void;
  onUpdateStageMilestoneDate: (
    projectId: string,
    stageId: DevelopmentStage,
    newPlannedDate: string,
    newStartDate?: string,
    newStatus?: 'completed' | 'on_track' | 'at_risk' | 'delayed'
  ) => void;
  onUpdateProjectStage?: (projectId: string, newStage: DevelopmentStage) => void;
  lang?: Language;
  theme?: ThemeMode;
}

interface GanttDragLog {
  stageLabel: string;
  previousDate: string;
  newDate: string;
  deltaDays: number;
  timestampWib: string;
}

export const StageGanttTimeline: React.FC<StageGanttTimelineProps> = ({
  project,
  projects,
  onSelectProject,
  onUpdateStageMilestoneDate,
  onUpdateProjectStage,
  lang = 'en',
  theme = 'dark',
}) => {
  const isLight = theme === 'light';

  // Build all 8 development stages (GTM 1 through XTR) for the active project
  const stageItems = useMemo(
    () => buildEightStageGanttItems(project),
    [project]
  );

  // Drag-and-drop state
  const [draggingStageId, setDraggingStageId] = useState<DevelopmentStage | null>(
    null
  );
  const [hoverSlotDate, setHoverSlotDate] = useState<{
    stageId: DevelopmentStage;
    dateStr: string;
  } | null>(null);
  const [lastDragUpdate, setLastDragUpdate] = useState<GanttDragLog | null>(
    null
  );

  // Pointer drag state for smooth horizontal dragging
  const trackRefs = useRef<Record<string, HTMLDivElement | null>>({});
  const [pointerDragState, setPointerDragState] = useState<{
    stageId: DevelopmentStage;
    initialX: number;
    initialPlannedDate: string;
    initialStartDate: string;
    previewDeltaDays: number;
  } | null>(null);

  // Compute overall timeline bounds (min start date to max target/XF date + padding)
  const timelineBounds = useMemo(() => {
    const datesMs: number[] = [];
    stageItems.forEach((item) => {
      const s = new Date(`${item.startDate}T00:00:00Z`).getTime();
      const e = new Date(`${item.plannedDate}T00:00:00Z`).getTime();
      if (!isNaN(s)) datesMs.push(s);
      if (!isNaN(e)) datesMs.push(e);
    });
    const xfMs = new Date(`${project.targetXFDate}T00:00:00Z`).getTime();
    if (!isNaN(xfMs)) datesMs.push(xfMs);

    const minRaw = datesMs.length > 0 ? Math.min(...datesMs) : Date.now();
    const maxRaw =
      datesMs.length > 0 ? Math.max(...datesMs) : Date.now() + 180 * 86400000;

    // Pad by 14 days before earliest start and 21 days after latest date
    const minMs = minRaw - 14 * 86400000;
    const maxMs = Math.max(maxRaw + 21 * 86400000, minMs + 90 * 86400000);
    const totalDays = Math.max(
      30,
      Math.round((maxMs - minMs) / (1000 * 60 * 60 * 24))
    );

    // Create 12 evenly spaced calendar drop slots across the timeline (grid-cols-12)
    const slotCount = 12;
    const slots: { index: number; isoDate: string; label: string; leftPct: number }[] =
      [];
    for (let i = 0; i < slotCount; i++) {
      const ratio = i / (slotCount - 1);
      const slotMs = minMs + ratio * (maxMs - minMs);
      const d = new Date(slotMs);
      const y = d.getUTCFullYear();
      const m = String(d.getUTCMonth() + 1).padStart(2, '0');
      const day = String(d.getUTCDate()).padStart(2, '0');
      const isoDate = `${y}-${m}-${day}`;
      slots.push({
        index: i,
        isoDate,
        label: `${m}/${day}/${String(y).slice(-2)}`,
        leftPct: ratio * 100,
      });
    }

    return {
      minMs,
      maxMs,
      totalDays,
      slots,
      xfMs: !isNaN(xfMs) ? xfMs : null,
    };
  }, [stageItems, project.targetXFDate]);

  const dateToPercent = (isoDate: string): number => {
    const ms = new Date(`${isoDate}T00:00:00Z`).getTime();
    if (isNaN(ms)) return 0;
    const pct =
      ((ms - timelineBounds.minMs) /
        (timelineBounds.maxMs - timelineBounds.minMs)) *
      100;
    return Math.min(92, Math.max(2, pct));
  };

  const applyStageDateChange = (
    item: EightStageGanttItem,
    newPlannedDate: string
  ) => {
    if (!newPlannedDate || newPlannedDate === item.plannedDate) return;
    const oldEndMs = new Date(`${item.plannedDate}T00:00:00Z`).getTime();
    const newEndMs = new Date(`${newPlannedDate}T00:00:00Z`).getTime();
    if (isNaN(oldEndMs) || isNaN(newEndMs)) return;

    const deltaDays = Math.round((newEndMs - oldEndMs) / (1000 * 60 * 60 * 24));
    if (deltaDays === 0) return;

    const newStartDate = shiftIsoDateByDays(item.startDate, deltaDays);
    onUpdateStageMilestoneDate(
      project.id,
      item.stageId,
      newPlannedDate,
      newStartDate,
      item.status
    );

    const wib = formatWibDateTime(new Date());
    setLastDragUpdate({
      stageLabel: `${item.stageNumber}. ${item.shortLabel}`,
      previousDate: item.plannedDate,
      newDate: newPlannedDate,
      deltaDays,
      timestampWib: wib.fullStr,
    });
  };

  // HTML5 Drag & Drop Handlers
  const handleDragStart = (
    e: React.DragEvent<HTMLElement>,
    item: EightStageGanttItem
  ) => {
    setDraggingStageId(item.stageId);
    e.dataTransfer.setData('text/plain', item.stageId);
    e.dataTransfer.effectAllowed = 'move';
  };

  const handleDragOverSlot = (
    e: React.DragEvent<HTMLDivElement>,
    targetStageId: DevelopmentStage,
    slotDate: string
  ) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
    if (
      !hoverSlotDate ||
      hoverSlotDate.stageId !== targetStageId ||
      hoverSlotDate.dateStr !== slotDate
    ) {
      setHoverSlotDate({ stageId: targetStageId, dateStr: slotDate });
    }
  };

  const handleDropOnSlot = (
    e: React.DragEvent<HTMLDivElement>,
    rowItem: EightStageGanttItem,
    slotDate: string
  ) => {
    e.preventDefault();
    const draggedId =
      (e.dataTransfer.getData('text/plain') as DevelopmentStage) ||
      draggingStageId ||
      rowItem.stageId;
    const targetItem =
      stageItems.find((s) => s.stageId === draggedId) || rowItem;
    applyStageDateChange(targetItem, slotDate);
    setDraggingStageId(null);
    setHoverSlotDate(null);
  };

  const handleDropOnTrack = (
    e: React.DragEvent<HTMLDivElement>,
    rowItem: EightStageGanttItem
  ) => {
    e.preventDefault();
    const trackEl = trackRefs.current[rowItem.stageId];
    const draggedId =
      (e.dataTransfer.getData('text/plain') as DevelopmentStage) ||
      draggingStageId ||
      rowItem.stageId;
    const targetItem =
      stageItems.find((s) => s.stageId === draggedId) || rowItem;

    if (trackEl) {
      const rect = trackEl.getBoundingClientRect();
      const ratio = Math.min(
        1,
        Math.max(0, (e.clientX - rect.left) / Math.max(1, rect.width))
      );
      const targetMs =
        timelineBounds.minMs +
        ratio * (timelineBounds.maxMs - timelineBounds.minMs);
      const d = new Date(targetMs);
      const isoDate = `${d.getUTCFullYear()}-${String(
        d.getUTCMonth() + 1
      ).padStart(2, '0')}-${String(d.getUTCDate()).padStart(2, '0')}`;
      applyStageDateChange(targetItem, isoDate);
    }
    setDraggingStageId(null);
    setHoverSlotDate(null);
  };

  // Pointer Dragging for smooth horizontal bar dragging
  const handlePointerDownBar = (
    e: React.PointerEvent<HTMLDivElement>,
    item: EightStageGanttItem
  ) => {
    if (
      (e.target as HTMLElement).tagName === 'INPUT' ||
      (e.target as HTMLElement).tagName === 'BUTTON'
    ) {
      return;
    }
    e.currentTarget.setPointerCapture(e.pointerId);
    setPointerDragState({
      stageId: item.stageId,
      initialX: e.clientX,
      initialPlannedDate: item.plannedDate,
      initialStartDate: item.startDate,
      previewDeltaDays: 0,
    });
  };

  const handlePointerMoveBar = (
    e: React.PointerEvent<HTMLDivElement>,
    item: EightStageGanttItem
  ) => {
    if (!pointerDragState || pointerDragState.stageId !== item.stageId) return;
    const trackEl = trackRefs.current[item.stageId];
    if (!trackEl) return;
    const rect = trackEl.getBoundingClientRect();
    const deltaPx = e.clientX - pointerDragState.initialX;
    const deltaDays = Math.round(
      (deltaPx / Math.max(1, rect.width)) * timelineBounds.totalDays
    );
    if (deltaDays !== pointerDragState.previewDeltaDays) {
      setPointerDragState((prev) =>
        prev ? { ...prev, previewDeltaDays: deltaDays } : null
      );
    }
  };

  const handlePointerUpBar = (
    e: React.PointerEvent<HTMLDivElement>,
    item: EightStageGanttItem
  ) => {
    if (!pointerDragState || pointerDragState.stageId !== item.stageId) return;
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
    if (pointerDragState.previewDeltaDays !== 0) {
      const nextDate = shiftIsoDateByDays(
        pointerDragState.initialPlannedDate,
        pointerDragState.previewDeltaDays
      );
      applyStageDateChange(item, nextDate);
    }
    setPointerDragState(null);
  };

  const completedStagesCount = stageItems.filter(
    (s) => s.status === 'completed'
  ).length;
  const currentStageObj =
    stageItems.find((s) => s.isCurrentStage) || stageItems[0];
  const xfPct = timelineBounds.xfMs
    ? dateToPercent(project.targetXFDate)
    : null;

  return (
    <div className="space-y-4" data-testid="stage-gantt-timeline-view">
      {/* Top Header & Active Project Switcher */}
      <div
        className={`rounded-2xl border p-4 shadow-sm transition-colors ${
          isLight
            ? 'bg-white border-slate-200 text-slate-900'
            : 'bg-slate-900 border-slate-800 text-slate-100'
        }`}
      >
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 pb-3 border-b border-slate-800/60">
          <div className="flex items-start gap-3">
            <div
              className={`w-9 h-9 rounded-xl flex items-center justify-center border shrink-0 ${
                isLight
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-700'
                  : 'bg-emerald-500/15 border-emerald-500/30 text-emerald-400'
              }`}
            >
              <Calendar className="w-4 h-4" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-base font-extrabold tracking-tight">
                  {lang === 'id'
                    ? 'Timeline Gantt 8 Tahap Pengembangan (GTM 1 → XTR)'
                    : '8-Stage Development Gantt Timeline (GTM 1 → XTR)'}
                </h2>
                <span
                  className={`text-[10px] font-mono font-bold uppercase px-2 py-0.5 rounded border ${
                    isLight
                      ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                      : 'bg-emerald-950/70 text-emerald-300 border-emerald-800'
                  }`}
                >
                  DRAG &amp; DROP MILESTONES
                </span>
              </div>
              <p
                className={`text-xs mt-0.5 ${
                  isLight ? 'text-slate-500' : 'text-slate-400'
                }`}
              >
                {lang === 'id'
                  ? 'Visualisasi seluruh 8 tahap pengembangan (GTM 1 hingga XTR) untuk model aktif. Seret & lepas (drag & drop) bar milestone untuk memperbarui tanggal (MM/DD/YYYY).'
                  : 'Visualizes all 8 footwear development stages (GTM 1 through XTR) for the active project. Drag and drop any milestone bar along the timeline to update dates (MM/DD/YYYY).'}
              </p>
            </div>
          </div>

          {/* Active Style Selector */}
          <div className="flex flex-wrap items-center gap-3">
            <div
              className={`flex items-center gap-2 px-3 py-1.5 rounded-xl border text-xs ${
                isLight
                  ? 'bg-slate-50 border-slate-200 text-slate-800'
                  : 'bg-slate-950 border-slate-800 text-slate-200'
              }`}
            >
              <span className="font-mono text-[10px] uppercase font-bold text-emerald-500">
                {lang === 'id' ? 'Model Aktif:' : 'Active Project:'}
              </span>
              <select
                aria-label="Select Active Project for Gantt Timeline"
                value={project.id}
                onChange={(e) => onSelectProject(e.target.value)}
                className={`bg-transparent font-bold text-xs outline-none cursor-pointer ${
                  isLight ? 'text-slate-900' : 'text-white'
                }`}
              >
                {projects.map((p) => (
                  <option
                    key={p.id}
                    value={p.id}
                    className={
                      isLight
                        ? 'bg-white text-slate-900'
                        : 'bg-slate-900 text-white'
                    }
                  >
                    {p.name} ({p.productCode || p.sku}) | {p.season}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>

        {/* 4 Summary KPI Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 pt-3">
          <div
            className={`rounded-xl border p-3 ${
              isLight
                ? 'bg-slate-50 border-slate-200'
                : 'bg-slate-950/70 border-slate-800/80'
            }`}
          >
            <div className="text-[10px] font-mono uppercase tracking-wider text-slate-400">
              {lang === 'id' ? 'Cakupan 8 Tahap' : '8-Stage Pipeline Progress'}
            </div>
            <div className="mt-0.5 flex items-baseline gap-2">
              <span className="text-lg font-extrabold font-mono text-emerald-400">
                {completedStagesCount} / 8
              </span>
              <span className="text-xs font-mono text-slate-400">
                ({Math.round((completedStagesCount / 8) * 100)}% Done)
              </span>
            </div>
            <div className="text-[10px] text-slate-400 mt-0.5">
              GTM 1 → GTM 2 → Line → Reline → SS → Prod → FSC → XTR
            </div>
          </div>

          <div
            className={`rounded-xl border p-3 ${
              isLight
                ? 'bg-slate-50 border-slate-200'
                : 'bg-slate-950/70 border-slate-800/80'
            }`}
          >
            <div className="text-[10px] font-mono uppercase tracking-wider text-slate-400">
              {lang === 'id' ? 'Tahap Aktif Saat Ini' : 'Current Active Stage'}
            </div>
            <div className="mt-0.5 flex items-center gap-2">
              <span className="text-sm font-extrabold text-cyan-400">
                {currentStageObj.stageNumber}. {currentStageObj.shortLabel}
              </span>
              <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-cyan-500/15 text-cyan-300 border border-cyan-500/30">
                {formatDateMMDDYYYY(currentStageObj.plannedDate)}
              </span>
            </div>
            <div className="text-[10px] text-slate-400 mt-0.5">
              {project.name} • {project.orderVolumePairs.toLocaleString()} prs
            </div>
          </div>

          <div
            className={`rounded-xl border p-3 ${
              isLight
                ? 'bg-slate-50 border-slate-200'
                : 'bg-slate-950/70 border-slate-800/80'
            }`}
          >
            <div className="text-[10px] font-mono uppercase tracking-wider text-slate-400">
              {lang === 'id'
                ? 'Gerbang Uji Lab FST Wajib'
                : 'Mandatory FST Lab Gates'}
            </div>
            <div className="mt-0.5 flex items-baseline gap-2">
              <span className="text-lg font-extrabold font-mono text-amber-400">
                4 Gates
              </span>
              <span className="text-xs font-mono text-slate-400">
                GTM 1, GTM 2, Line, Reline
              </span>
            </div>
            <div className="text-[10px] text-slate-400 mt-0.5">
              FST Status:{' '}
              <strong className="uppercase text-slate-200">
                {project.fstTest?.status || 'pending'}
              </strong>
            </div>
          </div>

          <div
            className={`rounded-xl border p-3 ${
              isLight
                ? 'bg-slate-50 border-slate-200'
                : 'bg-slate-950/70 border-slate-800/80'
            }`}
          >
            <div className="text-[10px] font-mono uppercase tracking-wider text-slate-400">
              {lang === 'id' ? 'Target Ex-Factory (XF)' : 'Target Ex-Factory (XF)'}
            </div>
            <div className="mt-0.5 flex items-baseline gap-2">
              <span className="text-lg font-extrabold font-mono text-amber-300">
                {formatDateMMDDYYYY(project.targetXFDate)}
              </span>
            </div>
            <div className="text-[10px] text-slate-400 mt-0.5">
              ETD: {formatDateMMDDYYYY(project.targetETD)} • ETA:{' '}
              {formatDateMMDDYYYY(project.targetETA)}
            </div>
          </div>
        </div>

        {/* Live Drag-and-Drop Feedback Banner */}
        {lastDragUpdate && (
          <div
            data-testid="gantt-drag-feedback"
            className={`mt-3 px-3.5 py-2 rounded-xl border flex flex-wrap items-center justify-between gap-2 text-xs font-mono ${
              isLight
                ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                : 'bg-emerald-950/40 border-emerald-800/70 text-emerald-200'
            }`}
          >
            <div className="flex items-center gap-2">
              <Sparkles className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
              <span>
                Updated <strong>{lastDragUpdate.stageLabel}</strong> milestone date:{' '}
                <span className="line-through opacity-70">
                  {formatDateMMDDYYYY(lastDragUpdate.previousDate)}
                </span>{' '}
                <ArrowRight className="w-3.5 h-3.5 inline mx-1 text-emerald-400" />
                <strong className="text-emerald-400 underline">
                  {formatDateMMDDYYYY(lastDragUpdate.newDate)}
                </strong>{' '}
                (
                {lastDragUpdate.deltaDays > 0
                  ? `+${lastDragUpdate.deltaDays}d`
                  : `${lastDragUpdate.deltaDays}d`}
                )
              </span>
            </div>
            <span className="text-[11px] opacity-80">
              Saved at {lastDragUpdate.timestampWib}
            </span>
          </div>
        )}
      </div>

      {/* Main Interactive 8-Stage Gantt Chart Matrix */}
      <div
        className={`rounded-2xl border overflow-hidden shadow-sm ${
          isLight
            ? 'bg-white border-slate-200 text-slate-900'
            : 'bg-slate-900 border-slate-800 text-slate-100'
        }`}
      >
        {/* Gantt Legend & Instructions Bar */}
        <div
          className={`px-4 py-2.5 border-b flex flex-wrap items-center justify-between gap-3 text-xs ${
            isLight
              ? 'bg-slate-50 border-slate-200 text-slate-600'
              : 'bg-slate-950/80 border-slate-800 text-slate-400'
          }`}
        >
          <div className="flex flex-wrap items-center gap-4">
            <span className="font-bold text-slate-200 flex items-center gap-1.5">
              <GripHorizontal className="w-4 h-4 text-emerald-400" />
              {lang === 'id'
                ? 'Seret (Drag & Drop) bar tahap ke kolom tanggal untuk mengubah jadwal:'
                : 'Drag & drop any stage milestone bar across the timeline columns to update dates:'}
            </span>
            <span className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 inline-block" />
              Completed Stage
            </span>
            <span className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-cyan-400 inline-block" />
              Active Current Stage
            </span>
            <span className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-indigo-500 inline-block" />
              Scheduled Stage
            </span>
            <span className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-amber-400 inline-block" />
              Target XF Line ({formatDateMMDDYYYY(project.targetXFDate)})
            </span>
          </div>
        </div>

        {/* Gantt Table Header (Left Stage Info + Right 12-Column Timeline Date Scale) */}
        <div className="overflow-x-auto">
          <div className="min-w-[1040px]">
            <div
              className={`grid grid-cols-12 border-b text-[11px] font-mono uppercase tracking-wider ${
                isLight
                  ? 'bg-slate-100/80 border-slate-200 text-slate-600'
                  : 'bg-slate-950 border-slate-800 text-slate-400'
              }`}
            >
              <div className="col-span-4 px-4 py-2.5 border-r border-slate-800/60 flex items-center justify-between">
                <span>Development Stage (1. GTM 1 → 8. XTR)</span>
                <span>Target Date</span>
              </div>
              <div className="col-span-8 relative">
                <div className="grid grid-cols-12 text-center">
                  {timelineBounds.slots.map((slot) => (
                    <div
                      key={slot.index}
                      className="text-[10px] font-mono py-2.5 border-r last:border-r-0 border-slate-800/40"
                      title={`Timeline Date Slot: ${formatDateMMDDYYYY(
                        slot.isoDate
                      )}`}
                    >
                      {slot.label}
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* 8 Development Stage Rows */}
            <div className="divide-y divide-slate-800/60">
              {stageItems.map((item) => {
                const isPointerDraggingThis =
                  pointerDragState?.stageId === item.stageId;
                const previewPlannedDate = isPointerDraggingThis
                  ? shiftIsoDateByDays(
                      pointerDragState.initialPlannedDate,
                      pointerDragState.previewDeltaDays
                    )
                  : item.plannedDate;
                const previewStartDate = isPointerDraggingThis
                  ? shiftIsoDateByDays(
                      pointerDragState.initialStartDate,
                      pointerDragState.previewDeltaDays
                    )
                  : item.startDate;

                const startPct = dateToPercent(previewStartDate);
                const endPct = dateToPercent(previewPlannedDate);
                const leftPct = Math.min(startPct, endPct);
                const widthPct = Math.max(14, Math.abs(endPct - startPct));

                const isCompleted = item.status === 'completed';
                const isActive = item.isCurrentStage;

                const barColorClass = isCompleted
                  ? 'bg-emerald-600/95 border-emerald-400 text-white shadow-emerald-950/50'
                  : isActive
                  ? 'bg-cyan-500 border-cyan-300 text-slate-950 font-extrabold shadow-cyan-950/50 ring-2 ring-cyan-400/40'
                  : item.isOptionalBypassed
                  ? 'bg-slate-800/95 border-slate-600 text-slate-200 border-dashed'
                  : 'bg-indigo-600/95 border-indigo-400 text-white shadow-indigo-950/50';

                return (
                  <div
                    key={item.stageId}
                    data-testid={`gantt-stage-row-${item.stageId}`}
                    className={`grid grid-cols-12 items-center transition-colors ${
                      isActive
                        ? isLight
                          ? 'bg-cyan-50/40'
                          : 'bg-cyan-950/15'
                        : isLight
                        ? 'hover:bg-slate-50/80'
                        : 'hover:bg-slate-900/60'
                    }`}
                  >
                    {/* Left Column: Stage Metadata + Quick Date Controls */}
                    <div className="col-span-4 px-4 py-2 border-r border-slate-800/60 flex flex-col gap-1.5">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 min-w-0">
                          <span
                            className={`w-5 h-5 rounded-md font-mono text-[11px] font-extrabold flex items-center justify-center shrink-0 border ${
                              isCompleted
                                ? 'bg-emerald-500/20 text-emerald-400 border-emerald-500/40'
                                : isActive
                                ? 'bg-cyan-500/20 text-cyan-300 border-cyan-400/50'
                                : 'bg-slate-800 text-slate-400 border-slate-700'
                            }`}
                          >
                            {item.stageNumber}
                          </span>
                          <span
                            className={`text-xs font-bold truncate ${
                              isLight ? 'text-slate-900' : 'text-white'
                            }`}
                          >
                            {item.shortLabel}
                          </span>
                          {isActive && (
                            <span className="text-[9px] font-mono font-bold uppercase px-1.5 py-0.2 rounded bg-cyan-500/20 text-cyan-300 border border-cyan-500/40 shrink-0">
                              Active
                            </span>
                          )}
                          {item.isMandatoryFst && (
                            <span
                              title="Mandatory Factory Sample Testing (FST) Lab Gate"
                              className="text-[9px] font-mono font-semibold px-1.5 py-0.2 rounded bg-amber-500/15 text-amber-300 border border-amber-500/30 flex items-center gap-0.5 shrink-0"
                            >
                              <FlaskConical className="w-2.5 h-2.5" />
                              FST
                            </span>
                          )}
                          {item.isOptionalBypassed && (
                            <span className="text-[9px] font-mono px-1.5 py-0.2 rounded bg-slate-800 text-slate-400 border border-slate-700 shrink-0">
                              Optional
                            </span>
                          )}
                        </div>

                        {/* Formatted MM/DD/YYYY Target Date Badge */}
                        <span
                          data-testid={`gantt-stage-date-${item.stageId}`}
                          className={`font-mono text-[11px] font-bold px-2 py-0.5 rounded border shrink-0 ${
                            isActive
                              ? 'bg-cyan-950/60 text-cyan-300 border-cyan-700/60'
                              : isCompleted
                              ? 'bg-emerald-950/50 text-emerald-300 border-emerald-800/60'
                              : isLight
                              ? 'bg-slate-100 text-slate-800 border-slate-300'
                              : 'bg-slate-950 text-slate-200 border-slate-800'
                          }`}
                        >
                          {formatDateMMDDYYYY(previewPlannedDate)}
                        </span>
                      </div>

                      {/* Bottom Row of Left Cell: Quick Nudge (-7d / +7d), Exact Date Input & Set Active Stage */}
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            data-testid={`gantt-nudge-minus-${item.stageId}`}
                            onClick={() =>
                              applyStageDateChange(
                                item,
                                shiftIsoDateByDays(item.plannedDate, -7)
                              )
                            }
                            title="Shift stage milestone earlier by 7 days (-7d)"
                            className={`px-1.5 py-0.5 rounded text-[10px] font-mono border transition-colors cursor-pointer flex items-center gap-0.5 ${
                              isLight
                                ? 'bg-slate-100 border-slate-300 text-slate-700 hover:bg-slate-200'
                                : 'bg-slate-950 border-slate-800 text-slate-300 hover:bg-slate-800'
                            }`}
                          >
                            <ChevronLeft className="w-2.5 h-2.5" />
                            7d
                          </button>
                          <button
                            type="button"
                            data-testid={`gantt-nudge-plus-${item.stageId}`}
                            onClick={() =>
                              applyStageDateChange(
                                item,
                                shiftIsoDateByDays(item.plannedDate, 7)
                              )
                            }
                            title="Shift stage milestone later by 7 days (+7d)"
                            className={`px-1.5 py-0.5 rounded text-[10px] font-mono border transition-colors cursor-pointer flex items-center gap-0.5 ${
                              isLight
                                ? 'bg-slate-100 border-slate-300 text-slate-700 hover:bg-slate-200'
                                : 'bg-slate-950 border-slate-800 text-slate-300 hover:bg-slate-800'
                            }`}
                          >
                            +7d
                            <ChevronRight className="w-2.5 h-2.5" />
                          </button>
                          <input
                            type="date"
                            aria-label={`Set target date for ${item.shortLabel}`}
                            data-testid={`gantt-date-input-${item.stageId}`}
                            value={item.plannedDate}
                            onChange={(e) => {
                              if (e.target.value) {
                                applyStageDateChange(item, e.target.value);
                              }
                            }}
                            className={`ml-1 px-1.5 py-0.5 rounded text-[10px] font-mono border outline-none cursor-pointer ${
                              isLight
                                ? 'bg-white border-slate-300 text-slate-800'
                                : 'bg-slate-950 border-slate-800 text-slate-300'
                            }`}
                          />
                        </div>

                        {onUpdateProjectStage && !isActive && (
                          <button
                            type="button"
                            onClick={() =>
                              onUpdateProjectStage(project.id, item.stageId)
                            }
                            className="text-[10px] font-mono text-slate-400 hover:text-cyan-400 transition-colors cursor-pointer"
                          >
                            Set Current
                          </button>
                        )}
                      </div>
                    </div>

                    {/* Right Column: Interactive Drag-and-Drop Timeline Track */}
                    <div
                      ref={(el) => {
                        trackRefs.current[item.stageId] = el;
                      }}
                      onDragOver={(e) => e.preventDefault()}
                      onDrop={(e) => handleDropOnTrack(e, item)}
                      className="col-span-8 relative h-12 select-none flex items-center"
                    >
                      {/* 12 Interactive Calendar Drop Slots */}
                      <div className="absolute inset-0 grid grid-cols-12">
                        {timelineBounds.slots.map((slot) => {
                          const isHovered =
                            hoverSlotDate?.stageId === item.stageId &&
                            hoverSlotDate?.dateStr === slot.isoDate;
                          return (
                            <div
                              key={slot.index}
                              data-testid={`gantt-drop-slot-${item.stageId}-${slot.index}`}
                              data-slot-date={slot.isoDate}
                              onDragOver={(e) =>
                                handleDragOverSlot(e, item.stageId, slot.isoDate)
                              }
                              onDrop={(e) =>
                                handleDropOnSlot(e, item, slot.isoDate)
                              }
                              onClick={() =>
                                applyStageDateChange(item, slot.isoDate)
                              }
                              title={`Click or drop milestone here to set ${
                                item.shortLabel
                              } target date to ${formatDateMMDDYYYY(
                                slot.isoDate
                              )}`}
                              className={`h-full border-r last:border-r-0 transition-colors cursor-pointer ${
                                isHovered
                                  ? 'bg-emerald-500/25 border-emerald-400'
                                  : isLight
                                  ? 'border-slate-200/70 hover:bg-emerald-500/5'
                                  : 'border-slate-800/40 hover:bg-emerald-500/5'
                              }`}
                            />
                          );
                        })}
                      </div>

                      {/* Target Ex-Factory (XF) Vertical Reference Marker */}
                      {xfPct !== null && (
                        <div
                          style={{ left: `${xfPct}%` }}
                          title={`Target Ex-Factory (XF): ${formatDateMMDDYYYY(
                            project.targetXFDate
                          )}`}
                          className="absolute top-0 bottom-0 w-0.5 bg-amber-400/70 pointer-events-none z-10"
                        />
                      )}

                      {/* Draggable Stage Milestone Bar */}
                      <div
                        draggable={true}
                        data-testid={`gantt-milestone-bar-${item.stageId}`}
                        onDragStart={(e) => handleDragStart(e, item)}
                        onDragEnd={() => {
                          setDraggingStageId(null);
                          setHoverSlotDate(null);
                        }}
                        onPointerDown={(e) => handlePointerDownBar(e, item)}
                        onPointerMove={(e) => handlePointerMoveBar(e, item)}
                        onPointerUp={(e) => handlePointerUpBar(e, item)}
                        style={{
                          left: `${leftPct}%`,
                          width: `${widthPct}%`,
                          minWidth: '148px',
                        }}
                        title={`Drag ${item.shortLabel} (${formatDateMMDDYYYY(
                          previewStartDate
                        )} → ${formatDateMMDDYYYY(
                          previewPlannedDate
                        )}) to reschedule`}
                        className={`absolute h-7 rounded-lg border px-2 flex items-center justify-between gap-1.5 text-[10px] font-mono shadow-md cursor-grab active:cursor-grabbing z-20 transition-shadow ${barColorClass}`}
                      >
                        <div className="flex items-center gap-1 min-w-0 truncate">
                          <GripHorizontal className="w-3 h-3 shrink-0 opacity-80" />
                          <span className="truncate font-bold">
                            {item.stageNumber}. {item.shortLabel}
                          </span>
                        </div>

                        <div className="flex items-center gap-1 shrink-0">
                          <span className="text-[10px] opacity-95">
                            {formatDateMMDDYYYY(previewPlannedDate)}
                          </span>
                          {/* Milestone Diamond Node at Right Edge */}
                          <span className="w-2 h-2 rotate-45 bg-white/95 border border-slate-900 rounded-[1px] shrink-0" />
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
