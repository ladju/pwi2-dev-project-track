import React, { useState } from 'react';
import { FactoryProcessKey, ProcessOutputMetric } from '../types/factoryOutput';
import { FootwearProject } from '../types/footwear';
import {
  PROCESS_LABELS,
  getProjectCurrentProcess,
  doesProjectRequireSubcont,
  normalizeHalfPairQuantity,
  formatPairsCount,
} from '../utils/footwearErpLogic';
import { Language, ThemeMode, translations } from '../utils/i18n';
import { D3WipBufferChart } from './D3WipBufferChart';
import {
  Activity,
  BarChart3,
  TrendingUp,
  AlertTriangle,
  CheckCircle2,
  ArrowRight,
  Download,
  Layers,
  Maximize2,
  Minimize2,
  Package,
  Edit3,
  Check,
} from 'lucide-react';

interface FactoryProcessOutputChartProps {
  metrics: ProcessOutputMetric[];
  projects?: FootwearProject[];
  onUpdateProjectQuantity?: (projectId: string, newQuantityPairs: number) => void;
  onOpenExportModal?: (defaultProcess?: FactoryProcessKey) => void;
  isAdmin?: boolean;
  lang?: Language;
  theme?: ThemeMode;
}

export const FactoryProcessOutputChart: React.FC<FactoryProcessOutputChartProps> = ({
  metrics,
  projects = [],
  onUpdateProjectQuantity,
  onOpenExportModal,
  isAdmin = true,
  lang = 'en',
  theme = 'dark',
}) => {
  const t = translations[lang];
  const [selectedProcessKey, setSelectedProcessKey] = useState<FactoryProcessKey | 'all'>('all');
  const [activeViewMode, setActiveViewMode] = useState<
    'd3_wip_bottleneck' | 'comparison_bars' | 'process_pipeline' | 'style_qty_matrix'
  >('comparison_bars');
  const [isCollapsed, setIsCollapsed] = useState(false);

  // Inline style quantity editing state
  const [editingStyleId, setEditingStyleId] = useState<string | null>(null);
  const [draftQty, setDraftQty] = useState<string>('');

  const handleStartEditQty = (project: FootwearProject) => {
    setEditingStyleId(project.id);
    setDraftQty(String(project.orderVolumePairs));
  };

  const handleCommitEditQty = (projectId: string) => {
    const parsed = normalizeHalfPairQuantity(Number(draftQty), 0.5);
    if (onUpdateProjectQuantity) {
      onUpdateProjectQuantity(projectId, parsed);
    }
    setEditingStyleId(null);
  };

  // Portfolio-level style quantity totals
  const totalPortfolioStyles = projects.length;
  const totalPortfolioPairs = projects.reduce((sum, p) => sum + (Number(p.orderVolumePairs) || 0), 0);
  const finishedStyles = projects.filter((p) => getProjectCurrentProcess(p) === 'completed');
  const finishedPairs = finishedStyles.reduce((sum, p) => sum + (Number(p.orderVolumePairs) || 0), 0);
  const activeInPipelinePairs = totalPortfolioPairs - finishedPairs;

  // Aggregated process stage metrics
  const totalDailyPlan = metrics.reduce((sum, m) => sum + m.dailyPlan, 0);
  const totalLiveOutput = metrics.reduce((sum, m) => sum + m.liveOutput, 0);
  const overallEfficiency =
    totalDailyPlan > 0 ? Math.round((totalLiveOutput / totalDailyPlan) * 100) : 0;
  const bottleneckStations = metrics.filter((m) => m.status === 'bottleneck_slip');
  const dangerouslyLowWipStations = metrics.filter((m) => m.wipBufferPairs < 350);

  const isLight = theme === 'light';

  const getStatusBadge = (status: ProcessOutputMetric['status']) => {
    switch (status) {
      case 'optimal':
        return (
          <span className="inline-flex items-center gap-1 text-[10px] font-mono font-bold px-2 py-0.5 rounded bg-emerald-500/10 text-emerald-400 border border-emerald-500/30">
            <CheckCircle2 className="w-2.5 h-2.5" />
            <span>Optimal Flow</span>
          </span>
        );
      case 'on_track':
        return (
          <span className="inline-flex items-center gap-1 text-[10px] font-mono font-bold px-2 py-0.5 rounded bg-blue-500/10 text-blue-400 border border-blue-500/30">
            <Activity className="w-2.5 h-2.5" />
            <span>On Track</span>
          </span>
        );
      case 'bottleneck_slip':
        return (
          <span className="inline-flex items-center gap-1 text-[10px] font-mono font-bold px-2 py-0.5 rounded bg-rose-500/20 text-rose-300 border border-rose-500/40">
            <AlertTriangle className="w-2.5 h-2.5 text-rose-400" />
            <span>Bottleneck Watch</span>
          </span>
        );
      default:
        return (
          <span className="inline-flex items-center gap-1 text-[10px] font-mono px-2 py-0.5 rounded bg-slate-800 text-slate-400">
            <span>Standby</span>
          </span>
        );
    }
  };

  return (
    <div
      className={`border rounded-xl shadow-lg overflow-hidden transition-all ${
        isLight ? 'bg-white border-slate-200' : 'bg-slate-900 border-slate-800'
      }`}
    >
      {/* Header Bar */}
      <div
        className={`p-4 sm:p-5 border-b flex flex-col md:flex-row md:items-center justify-between gap-4 ${
          isLight ? 'bg-slate-50/80 border-slate-200' : 'bg-slate-950/40 border-slate-800'
        }`}
      >
        <div>
          <div className="flex items-center gap-2.5 flex-wrap">
            <div
              className={`p-1.5 rounded-lg border ${
                isLight
                  ? 'bg-emerald-50 text-emerald-700 border-emerald-300'
                  : 'bg-emerald-500/10 text-emerald-400 border-emerald-500/30'
              }`}
            >
              <BarChart3 className="w-4 h-4" />
            </div>
            <h3
              className={`text-base font-bold tracking-tight flex items-center gap-2 flex-wrap ${
                isLight ? 'text-slate-900' : 'text-white'
              }`}
            >
              <span>{t.plantOutputTitle}</span>
              <span
                className={`text-[10px] font-mono uppercase px-2 py-0.5 rounded border ${
                  isLight
                    ? 'bg-emerald-100 text-emerald-800 border-emerald-300'
                    : 'bg-emerald-950 text-emerald-300 border-emerald-800'
                }`}
              >
                {lang === 'id'
                  ? 'Output Dihitung dari Kuantitas Setiap Style'
                  : 'Counted Directly by Each Style Quantity'}
              </span>
            </h3>
          </div>
          <p className={`text-xs mt-1 ${isLight ? 'text-slate-600' : 'text-slate-400'}`}>
            {lang === 'id'
              ? 'Output selesai dan antrean WIP pada setiap proses dihitung otomatis dari jumlah pasang (prs) masing-masing style yang melewati stasiun kerja.'
              : 'Each process’s Completed Output and Active WIP are automatically calculated by summing the pair quantities (prs) of the styles completed or queued at that process.'}
          </p>
        </div>

        {/* Action Controls */}
        <div className="flex flex-wrap items-center gap-2">
          {/* View Mode Toggle */}
          <div
            className={`flex items-center border rounded-lg p-0.5 text-xs ${
              isLight ? 'bg-slate-100 border-slate-200' : 'bg-slate-950 border-slate-800'
            }`}
          >
            <button
              onClick={() => setActiveViewMode('comparison_bars')}
              className={`px-2.5 py-1 rounded-md font-medium transition-all cursor-pointer ${
                activeViewMode === 'comparison_bars'
                  ? isLight
                    ? 'bg-white text-emerald-700 font-bold shadow-sm border border-slate-200'
                    : 'bg-emerald-600/30 text-emerald-300 font-semibold shadow-sm border border-emerald-500/40'
                  : isLight
                  ? 'text-slate-600 hover:text-slate-900'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              {lang === 'id' ? 'Output per Style & Proses' : 'Output by Style Qty'}
            </button>
            <button
              onClick={() => setActiveViewMode('style_qty_matrix')}
              className={`px-2.5 py-1 rounded-md font-medium transition-all cursor-pointer ${
                activeViewMode === 'style_qty_matrix'
                  ? isLight
                    ? 'bg-white text-emerald-700 font-bold shadow-sm border border-slate-200'
                    : 'bg-emerald-600/30 text-emerald-300 font-semibold shadow-sm border border-emerald-500/40'
                  : isLight
                  ? 'text-slate-600 hover:text-slate-900'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              {lang === 'id' ? 'Tabel Kuantitas Style' : 'Style Quantities Table'}
            </button>
            <button
              onClick={() => setActiveViewMode('d3_wip_bottleneck')}
              className={`flex items-center gap-1.5 px-2.5 py-1 rounded-md font-medium transition-all cursor-pointer ${
                activeViewMode === 'd3_wip_bottleneck'
                  ? isLight
                    ? 'bg-white text-emerald-700 font-bold shadow-sm border border-slate-200'
                    : 'bg-emerald-600/30 text-emerald-300 font-semibold shadow-sm border border-emerald-500/40'
                  : isLight
                  ? 'text-slate-600 hover:text-slate-900'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <span>{t.d3WipBufferView}</span>
              {dangerouslyLowWipStations.length > 0 && (
                <span className="flex items-center gap-0.5 px-1.5 py-0.2 rounded-full bg-rose-500 text-white font-mono text-[9px] font-bold">
                  <AlertTriangle className="w-2.5 h-2.5" />
                  <span>{dangerouslyLowWipStations.length}</span>
                </span>
              )}
            </button>
            <button
              onClick={() => setActiveViewMode('process_pipeline')}
              className={`px-2.5 py-1 rounded-md font-medium transition-all cursor-pointer ${
                activeViewMode === 'process_pipeline'
                  ? isLight
                    ? 'bg-white text-slate-900 font-bold shadow-sm border border-slate-200'
                    : 'bg-slate-800 text-white font-semibold shadow-sm'
                  : isLight
                  ? 'text-slate-600 hover:text-slate-900'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              {t.flowPipelineView}
            </button>
          </div>

          {/* Export Data Button */}
          {onOpenExportModal && (
            <button
              onClick={() =>
                onOpenExportModal(selectedProcessKey === 'all' ? undefined : selectedProcessKey)
              }
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-emerald-500/10 text-emerald-300 border border-emerald-500/40 hover:bg-emerald-500/20 transition-colors shadow-sm cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>{t.exportProductionData}</span>
            </button>
          )}

          {/* Collapse/Expand Toggle */}
          <button
            onClick={() => setIsCollapsed(!isCollapsed)}
            aria-label={isCollapsed ? 'Expand process output chart' : 'Collapse process output chart'}
            className="p-1.5 rounded-lg bg-slate-950 text-slate-400 hover:text-white border border-slate-800 hover:bg-slate-800 transition-colors cursor-pointer"
          >
            {isCollapsed ? <Maximize2 className="w-4 h-4" /> : <Minimize2 className="w-4 h-4" />}
          </button>
        </div>
      </div>

      {!isCollapsed && (
        <div className="p-4 sm:p-5 space-y-5">
          {/* Global Style-Quantity KPI Metric Strips */}
          <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-5 gap-3">
            <div
              className={`p-3 rounded-lg border ${
                isLight ? 'bg-slate-50 border-slate-200' : 'bg-slate-950/80 border-slate-800'
              }`}
            >
              <span
                className={`text-[10px] font-mono block uppercase ${
                  isLight ? 'text-slate-500' : 'text-slate-400'
                }`}
              >
                {lang === 'id' ? 'Total Kuantitas Semua Style' : 'Total Portfolio Style Qty'}
              </span>
              <div className="flex items-baseline gap-1 mt-1">
                <span
                  className={`text-xl font-bold font-mono ${
                    isLight ? 'text-slate-900' : 'text-white'
                  }`}
                >
                  {totalPortfolioPairs.toLocaleString()}
                </span>
                <span className={`text-xs font-mono ${isLight ? 'text-slate-500' : 'text-slate-400'}`}>
                  {t.prs}
                </span>
              </div>
              <span className="text-[10px] font-mono text-slate-500">
                Across {totalPortfolioStyles} active &amp; completed styles
              </span>
            </div>

            <div
              className={`p-3 rounded-lg border ${
                isLight ? 'bg-slate-50 border-slate-200' : 'bg-slate-950/80 border-slate-800'
              }`}
            >
              <span
                className={`text-[10px] font-mono block uppercase ${
                  isLight ? 'text-slate-500' : 'text-slate-400'
                }`}
              >
                {lang === 'id' ? 'WIP Aktif di 6 Proses' : 'Active WIP in 6 Processes'}
              </span>
              <div className="flex items-baseline gap-1 mt-1">
                <span
                  className={`text-xl font-bold font-mono ${
                    isLight ? 'text-cyan-700' : 'text-cyan-400'
                  }`}
                >
                  {activeInPipelinePairs.toLocaleString()}
                </span>
                <span className={`text-xs font-mono ${isLight ? 'text-slate-500' : 'text-slate-400'}`}>
                  {t.prs}
                </span>
              </div>
              <span className="text-[10px] font-mono text-slate-500">
                {totalPortfolioStyles - finishedStyles.length} styles currently in workstations
              </span>
            </div>

            <div
              className={`p-3 rounded-lg border ${
                isLight
                  ? 'bg-emerald-50/80 border-emerald-300'
                  : 'bg-emerald-950/10 border-emerald-900/60'
              }`}
            >
              <span
                className={`text-[10px] font-mono block uppercase font-bold ${
                  isLight ? 'text-emerald-800' : 'text-emerald-400'
                }`}
              >
                {lang === 'id' ? 'Kumulatif Output Proses' : 'Cumulative Process Output'}
              </span>
              <div className="flex items-baseline gap-1 mt-1">
                <span
                  className={`text-xl font-bold font-mono ${
                    isLight ? 'text-emerald-800' : 'text-emerald-300'
                  }`}
                >
                  {totalLiveOutput.toLocaleString()}
                </span>
                <span
                  className={`text-xs font-mono ${
                    isLight ? 'text-emerald-700' : 'text-emerald-400'
                  }`}
                >
                  {t.prs}
                </span>
              </div>
              <span
                className={`text-[10px] font-mono block mt-0.5 ${
                  isLight ? 'text-emerald-700' : 'text-emerald-400'
                }`}
              >
                Sum of completed style quantities per stage
              </span>
            </div>

            <div
              className={`p-3 rounded-lg border ${
                isLight ? 'bg-slate-50 border-slate-200' : 'bg-slate-950/80 border-slate-800'
              }`}
            >
              <span
                className={`text-[10px] font-mono block uppercase ${
                  isLight ? 'text-slate-500' : 'text-slate-400'
                }`}
              >
                {lang === 'id' ? 'Pencapaian Tahap Proses' : 'Stage Output Completion'}
              </span>
              <div className="flex items-baseline gap-1 mt-1">
                <span
                  className={`text-xl font-bold font-mono ${
                    overallEfficiency >= 50
                      ? isLight
                        ? 'text-emerald-700'
                        : 'text-emerald-400'
                      : isLight
                      ? 'text-amber-700'
                      : 'text-amber-400'
                  }`}
                >
                  {overallEfficiency}%
                </span>
                <span className={`text-xs font-mono ${isLight ? 'text-slate-500' : 'text-slate-400'}`}>
                  of scheduled prs
                </span>
              </div>
              <span className="text-[10px] font-mono text-slate-500">
                {finishedStyles.length} style(s) ({finishedPairs.toLocaleString()} prs) 100% finished
              </span>
            </div>

            <div
              className={`p-3 rounded-lg border col-span-2 sm:col-span-1 ${
                isLight ? 'bg-slate-50 border-slate-200' : 'bg-slate-950/80 border-slate-800'
              }`}
            >
              <span
                className={`text-[10px] font-mono block uppercase ${
                  isLight ? 'text-slate-500' : 'text-slate-400'
                }`}
              >
                {t.bottlenecksLabel}
              </span>
              <div className="flex items-center gap-1.5 mt-1">
                {bottleneckStations.length > 0 ? (
                  <>
                    <span className="text-xl font-bold font-mono text-rose-500">
                      {bottleneckStations.length}
                    </span>
                    <span
                      className={`text-xs font-mono font-semibold ${
                        isLight ? 'text-rose-600' : 'text-rose-300'
                      }`}
                    >
                      {t.bottleneckSlip}
                    </span>
                  </>
                ) : (
                  <>
                    <CheckCircle2
                      className={`w-5 h-5 ${isLight ? 'text-emerald-600' : 'text-emerald-400'}`}
                    />
                    <span
                      className={`text-xs font-mono font-bold ${
                        isLight ? 'text-emerald-700' : 'text-emerald-300'
                      }`}
                    >
                      {t.clearPipeline}
                    </span>
                  </>
                )}
              </div>
              <span
                className={`text-[10px] font-mono truncate block ${
                  bottleneckStations.length > 0
                    ? isLight
                      ? 'text-rose-600 font-semibold'
                      : 'text-rose-400'
                    : 'text-slate-500'
                }`}
              >
                {bottleneckStations.length > 0
                  ? bottleneckStations.map((b) => b.name).join(', ')
                  : 'All stations balanced'}
              </span>
            </div>
          </div>

          {/* VIEW 0: D3-BASED WIP BUFFER BOTTLENECK CHART */}
          {activeViewMode === 'd3_wip_bottleneck' && (
            <D3WipBufferChart metrics={metrics} lang={lang} theme={theme} />
          )}

          {/* VIEW 1: OUTPUT & WIP BY STYLE QUANTITY (PER PROCESS) */}
          {activeViewMode === 'comparison_bars' && (
            <div className="space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-slate-400 pb-2 border-b border-slate-800 font-mono">
                <span>
                  Process Output &amp; WIP Breakdown by Style Quantity (1. Material Setting &rarr; 6.
                  Assembling)
                </span>
                <div className="flex items-center gap-4 text-[11px]">
                  <span className="flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-sm bg-emerald-500 inline-block"></span>
                    <span>Completed Style Output (prs)</span>
                  </span>
                  <span className="flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-sm bg-amber-400 inline-block"></span>
                    <span>Active Queue WIP Styles (prs)</span>
                  </span>
                  <span className="flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-sm bg-cyan-500 inline-block"></span>
                    <span>Total Scheduled Style Qty (prs)</span>
                  </span>
                </div>
              </div>

              <div className="space-y-3">
                {metrics.map((process, idx) => {
                  const completedList = process.completedStyles || [];
                  const activeList = process.activeWipStyles || [];
                  const planAchievementPercent =
                    process.dailyPlan > 0
                      ? Math.round((process.liveOutput / process.dailyPlan) * 100)
                      : 0;
                  const wipPercent =
                    process.dailyPlan > 0
                      ? Math.round((process.wipBufferPairs / process.dailyPlan) * 100)
                      : 0;
                  const isSelected = selectedProcessKey === process.key;

                  return (
                    <div
                      key={process.key}
                      onClick={() => setSelectedProcessKey(isSelected ? 'all' : process.key)}
                      className={`p-4 rounded-xl border transition-all cursor-pointer ${
                        isSelected
                          ? isLight
                            ? 'bg-emerald-50/70 border-emerald-500 ring-1 ring-emerald-500/30 shadow-md'
                            : 'bg-slate-800/90 border-emerald-500 ring-1 ring-emerald-500/30 shadow-md'
                          : isLight
                          ? 'bg-slate-50 border-slate-200 hover:border-slate-300'
                          : 'bg-slate-950/70 border-slate-800/80 hover:bg-slate-950 hover:border-slate-700'
                      }`}
                    >
                      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                        {/* Process Header */}
                        <div className="flex items-center gap-3 min-w-[240px]">
                          <span className="w-7 h-7 rounded-lg bg-slate-800 font-mono text-xs font-bold flex items-center justify-center text-emerald-400 border border-slate-700">
                            0{idx + 1}
                          </span>
                          <div>
                            <div className="flex items-center gap-2">
                              <h4
                                className={`text-sm font-bold ${
                                  isLight ? 'text-slate-900' : 'text-white'
                                }`}
                              >
                                {process.name}
                              </h4>
                              {getStatusBadge(process.status)}
                            </div>
                            <p className="text-[11px] text-slate-400 font-mono mt-0.5">
                              PIC: {process.supervisor} · { completedList.length } Styles Done ·{' '}
                              {activeList.length} Styles in WIP
                            </p>
                          </div>
                        </div>

                        {/* Stacked Style-Quantity Progress Bar */}
                        <div className="flex-1 max-w-xl space-y-1.5">
                          <div className="flex items-center justify-between text-[11px] font-mono">
                            <span className="text-emerald-400 font-bold">
                              Completed Output: {process.liveOutput.toLocaleString()} prs (
                              {completedList.length} styles)
                            </span>
                            <span className="text-amber-400 font-bold">
                              Active WIP: {process.wipBufferPairs.toLocaleString()} prs (
                              {activeList.length} styles)
                            </span>
                          </div>

                          <div className="w-full bg-slate-900 rounded-full h-3 overflow-hidden border border-slate-800 flex">
                            <div
                              title={`Completed Output: ${process.liveOutput.toLocaleString()} prs`}
                              className="h-full bg-gradient-to-r from-emerald-500 to-teal-400 transition-all duration-500"
                              style={{ width: `${planAchievementPercent}%` }}
                            />
                            <div
                              title={`Active WIP in Queue: ${process.wipBufferPairs.toLocaleString()} prs`}
                              className="h-full bg-amber-400/90 transition-all duration-500"
                              style={{ width: `${wipPercent}%` }}
                            />
                          </div>

                          <div className="flex items-center justify-between text-[10px] font-mono text-slate-400">
                            <span>
                              {planAchievementPercent}% of scheduled style quantities completed
                            </span>
                            <span>
                              Total Routed Styles: {process.dailyPlan.toLocaleString()} prs (
                              {process.plannedStylesCount || 0} styles)
                            </span>
                          </div>
                        </div>

                        {/* Right Summary Pill */}
                        <div className="flex items-center justify-between sm:justify-end gap-4 text-xs font-mono shrink-0 pt-2 lg:pt-0 border-t lg:border-t-0 border-slate-800">
                          <div className="text-right">
                            <span className="text-[10px] text-slate-400 block">
                              Completed Output
                            </span>
                            <span className="font-bold text-emerald-400 text-sm">
                              {process.liveOutput.toLocaleString()} prs
                            </span>
                          </div>
                          <div className="text-right">
                            <span className="text-[10px] text-slate-400 block">Active WIP</span>
                            <span
                              className={`font-bold text-sm ${
                                process.wipBufferPairs < 350 ? 'text-rose-400' : 'text-amber-300'
                              }`}
                            >
                              {process.wipBufferPairs.toLocaleString()} prs
                            </span>
                          </div>
                        </div>
                      </div>

                      {/* Style-by-Style Quantity Breakdown Pills */}
                      <div className="mt-3 pt-2.5 border-t border-slate-800/70 grid grid-cols-1 md:grid-cols-2 gap-2.5 text-[11px]">
                        {/* Active WIP Styles at this workstation */}
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="font-mono text-[10px] uppercase text-amber-400 font-semibold mr-1">
                            In Queue WIP ({activeList.length}):
                          </span>
                          {activeList.length === 0 ? (
                            <span className="text-slate-500 font-mono">0 styles waiting</span>
                          ) : (
                            activeList.map((st) => (
                              <span
                                key={st.id}
                                className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-amber-500/10 border border-amber-500/30 text-amber-200 font-mono"
                              >
                                <span className="truncate max-w-[140px]">{st.name}</span>
                                <strong className="text-amber-300">
                                  {st.quantityPairs.toLocaleString()} prs
                                </strong>
                              </span>
                            ))
                          )}
                        </div>

                        {/* Completed Styles that contributed to this process's output */}
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="font-mono text-[10px] uppercase text-emerald-400 font-semibold mr-1">
                            Completed Output ({completedList.length}):
                          </span>
                          {completedList.length === 0 ? (
                            <span className="text-slate-500 font-mono">None completed yet</span>
                          ) : (
                            completedList.map((st) => (
                              <span
                                key={st.id}
                                className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-emerald-500/10 border border-emerald-500/30 text-emerald-200 font-mono"
                              >
                                <span className="truncate max-w-[130px]">{st.name}</span>
                                <strong className="text-emerald-300">
                                  +{st.quantityPairs.toLocaleString()} prs
                                </strong>
                              </span>
                            ))
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* VIEW 2: STYLE QUANTITIES & PROCESS ACCOUNTING TABLE (EDITABLE PER STYLE) */}
          {activeViewMode === 'style_qty_matrix' && (
            <div className="space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-2 border-b border-slate-800">
                <div>
                  <h4 className="text-xs font-bold uppercase tracking-wider text-emerald-400 font-mono">
                    Style Quantity &amp; Process Output Accounting Matrix ({projects.length} Styles)
                  </h4>
                  <p className="text-xs text-slate-400 mt-0.5">
                    Every style’s pair quantity (<strong>Style Qty</strong>) is automatically
                    counted as <strong>Completed Output</strong> for all processes prior to its
                    active workstation, and as <strong>Active WIP</strong> for its current
                    workstation.
                  </p>
                </div>
                <span className="text-xs font-mono text-slate-300 bg-slate-950 px-3 py-1.5 rounded-lg border border-slate-800">
                  Total Portfolio: <strong className="text-emerald-400">{totalPortfolioPairs.toLocaleString()} prs</strong>
                </span>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="border-b border-slate-800 bg-slate-950/80 font-mono text-[10px] uppercase text-slate-400">
                      <th className="py-2.5 px-3">Style &amp; Code</th>
                      <th className="py-2.5 px-3">Track / Stage</th>
                      <th className="py-2.5 px-3">Style Qty (Pairs)</th>
                      <th className="py-2.5 px-3">Active Process (WIP)</th>
                      <th className="py-2.5 px-3">Processes Counted in Output</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/80">
                    {projects.map((proj) => {
                      const currentProc = getProjectCurrentProcess(proj);
                      const needsSub = doesProjectRequireSubcont(proj);
                      const isEditing = editingStyleId === proj.id;

                      const completedProcs = metrics
                        .filter((m) =>
                          (m.completedStyles || []).some((cs) => cs.id === proj.id)
                        )
                        .map((m) => m.name);

                      return (
                        <tr key={proj.id} className="hover:bg-slate-800/30">
                          <td className="py-2.5 px-3">
                            <div className="font-bold text-white">{proj.name}</div>
                            <div className="text-[11px] font-mono text-slate-400">
                              {proj.productCode || proj.sku} · {proj.season}
                            </div>
                          </td>
                          <td className="py-2.5 px-3 font-mono text-[11px]">
                            <span className="uppercase px-1.5 py-0.5 rounded bg-slate-800 text-slate-300 mr-1.5">
                              {proj.trackType}
                            </span>
                            <span className="text-slate-400">
                              {proj.currentStage.replace('_', ' ')}
                            </span>
                          </td>
                          <td className="py-2.5 px-3 font-mono">
                            {isEditing ? (
                              <div className="flex items-center gap-1.5">
                                <input
                                  type="number"
                                  min={0.5}
                                  step={0.5}
                                  aria-label={`Style quantity in pairs for ${proj.name}`}
                                  value={draftQty}
                                  onChange={(e) => setDraftQty(e.target.value)}
                                  className="w-24 px-2 py-1 rounded bg-slate-950 border border-emerald-500 text-white font-mono text-xs font-bold"
                                />
                                <button
                                  type="button"
                                  onClick={() => handleCommitEditQty(proj.id)}
                                  className="px-2 py-1 rounded bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-bold flex items-center gap-1 cursor-pointer"
                                >
                                  <Check className="w-3 h-3" />
                                  <span>Save</span>
                                </button>
                              </div>
                            ) : (
                              <div className="flex items-center gap-2">
                                <span className="text-sm font-extrabold text-emerald-400">
                                  {formatPairsCount(proj.orderVolumePairs)} prs
                                </span>
                                {onUpdateProjectQuantity && isAdmin && (
                                  <button
                                    type="button"
                                    onClick={() => handleStartEditQty(proj)}
                                    title={`Edit pair quantity for ${proj.name} (0.5 pr increments supported)`}
                                    className="p-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white transition-colors cursor-pointer"
                                  >
                                    <Edit3 className="w-3 h-3" />
                                  </button>
                                )}
                              </div>
                            )}
                          </td>
                          <td className="py-2.5 px-3 font-mono">
                            {currentProc === 'completed' ? (
                              <span className="px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 text-[11px] font-bold">
                                All 6 Processes Completed
                              </span>
                            ) : (
                              <span className="px-2 py-0.5 rounded bg-amber-500/15 text-amber-300 border border-amber-500/30 text-[11px] font-bold">
                                {PROCESS_LABELS[currentProc]} ({proj.orderVolumePairs.toLocaleString()}{' '}
                                prs WIP)
                              </span>
                            )}
                          </td>
                          <td className="py-2.5 px-3">
                            {completedProcs.length === 0 ? (
                              <span className="text-[11px] font-mono text-slate-500">
                                In 1st Process (Material Setting): 0 completed processes yet
                              </span>
                            ) : (
                              <div className="flex flex-wrap gap-1">
                                {completedProcs.map((pName) => (
                                  <span
                                    key={pName}
                                    className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-emerald-950/80 text-emerald-300 border border-emerald-800"
                                  >
                                    ✓ {pName} (+{proj.orderVolumePairs} prs)
                                  </span>
                                ))}
                                {!needsSub &&
                                  completedProcs.includes('Cutting') &&
                                  !completedProcs.includes('Subcont Process') && (
                                    <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-slate-800 text-slate-400">
                                      Skipped Subcont
                                    </span>
                                  )}
                              </div>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* VIEW 3: PROCESS FLOW PIPELINE WITH STYLE-COUNTED WIP & OUTPUT */}
          {activeViewMode === 'process_pipeline' && (
            <div className="space-y-4">
              <div className="text-xs text-slate-400 font-mono pb-1 border-b border-slate-800">
                Continuous Factory Flow Pipeline (Output &amp; WIP Summed from Style Quantities)
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-6 gap-3">
                {metrics.map((process, i) => {
                  const achievement =
                    process.dailyPlan > 0
                      ? Math.round((process.liveOutput / process.dailyPlan) * 100)
                      : 0;
                  const isBottleneck = process.status === 'bottleneck_slip';
                  const completedCount = (process.completedStyles || []).length;
                  const activeCount = (process.activeWipStyles || []).length;

                  return (
                    <div
                      key={process.key}
                      className={`relative p-3.5 rounded-xl border flex flex-col justify-between ${
                        isBottleneck
                          ? 'bg-rose-950/20 border-rose-500/50 shadow-md ring-1 ring-rose-500/20'
                          : 'bg-slate-950/80 border-slate-800'
                      }`}
                    >
                      <div>
                        <div className="flex items-center justify-between text-xs mb-2">
                          <span className="w-5 h-5 rounded-full bg-slate-800 text-slate-200 font-mono text-[11px] font-bold flex items-center justify-center">
                            {i + 1}
                          </span>
                          <span
                            className={`text-[10px] font-mono font-bold ${
                              isBottleneck ? 'text-rose-400' : 'text-emerald-400'
                            }`}
                          >
                            {achievement}% Done
                          </span>
                        </div>

                        <h4 className="text-xs font-bold text-white">{process.name}</h4>
                        <p className="text-[10px] text-slate-400 font-mono mt-0.5">
                          PIC: {process.supervisor}
                        </p>
                      </div>

                      <div className="my-3 space-y-1.5 font-mono text-[11px]">
                        <div className="flex justify-between text-slate-400">
                          <span>Style Output:</span>
                          <strong className="text-emerald-400 font-bold">
                            {process.liveOutput.toLocaleString()} {t.prs} ({completedCount})
                          </strong>
                        </div>
                        <div className="flex justify-between text-slate-400">
                          <span>Active WIP:</span>
                          <span
                            className={
                              process.wipBufferPairs < 350
                                ? 'text-rose-400 font-bold'
                                : 'text-amber-300 font-bold'
                            }
                          >
                            {process.wipBufferPairs.toLocaleString()} {t.prs} ({activeCount})
                          </span>
                        </div>
                        <div className="flex justify-between text-slate-400 pt-1 border-t border-slate-900">
                          <span>Routed Plan:</span>
                          <span className="text-slate-200">
                            {process.dailyPlan.toLocaleString()} {t.prs}
                          </span>
                        </div>
                      </div>

                      {i < metrics.length - 1 && (
                        <div className="hidden lg:block absolute -right-3 top-1/2 -translate-y-1/2 z-10 p-0.5 rounded-full bg-slate-900 border border-slate-700 text-slate-400">
                          <ArrowRight className="w-3 h-3" />
                        </div>
                      )}

                      <div className="pt-2 border-t border-slate-800/80 flex items-center justify-between text-[10px] font-mono text-slate-400">
                        <span>{completedCount} Styles Done</span>
                        <span>{activeCount} in Queue</span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Footer Info Notice */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 p-3 rounded-lg bg-slate-950/60 border border-slate-800/80 text-xs text-slate-400 font-mono">
            <div className="flex items-center gap-2">
              <Package className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
              <span>
                Process output and WIP are strictly derived from each style’s pair quantity (
                <strong>Style Qty</strong>). Handing off a style to the next process automatically
                adds its pair quantity to the completed process’s output.
              </span>
            </div>
            {onOpenExportModal && (
              <button
                onClick={() => onOpenExportModal()}
                className="text-emerald-400 hover:text-emerald-300 font-semibold underline underline-offset-2 whitespace-nowrap self-end sm:self-auto cursor-pointer"
              >
                Launch Export Center &rarr;
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
