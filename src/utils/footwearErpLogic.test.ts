import test from 'node:test';
import assert from 'node:assert/strict';
import { 
  getStagesForTrack, 
  INLINE_STAGES, 
  SPEED_SMU_STAGES, 
  PULLOVER_STAGES, 
  XTR_STAGES,
  FOOTWEAR_STAGES,
  calculateBOMCost,
  isFSTRequiredForStage,
  getNextProcess,
  canAdvanceProjectProcess,
  canPerformAdminAction,
  calculateProcessPerformanceAnalytics,
  calculateProjectOverviewSummary,
  calculateProcessMetricsFromStyles,
  validateAdminPin,
  buildEightStageGanttItems,
  shiftIsoDateByDays,
  normalizeHalfPairQuantity,
  getProjectProcessBreakdown,
  getProjectActiveWipProcesses,
  applyProgressiveProcessHandoff,
  canAdvanceDevelopmentStage,
  advanceProjectDevelopmentStage,
} from './footwearErpLogic';
import { formatDateMMDDYYYY, formatWibDateTime } from './dateUtils';
import { BOMItem, FootwearProject } from '../types/footwear';
import { UserRoleSession, ProcessHandoffLog } from '../types/factoryOutput';
import { initialProcessMetrics } from '../data/mockFactoryOutput';

test('getStagesForTrack correctly returns inline calendar stages', () => {
  const inlineStages = getStagesForTrack('inline');
  assert.equal(inlineStages.length, 6);
  assert.equal(inlineStages[0].id, 'gtm_1');
  assert.equal(inlineStages[1].id, 'gtm_2');
  assert.equal(inlineStages[2].id, 'line_confirm');
  assert.equal(inlineStages[3].id, 'reline_confirm');
  assert.equal(inlineStages[4].id, 'salesman_sample');
  assert.equal(inlineStages[5].id, 'production_confirm');
});

test('getStagesForTrack correctly returns SPEED and SMU rounds', () => {
  const speedStages = getStagesForTrack('speed');
  assert.equal(speedStages.length, 4);
  assert.equal(speedStages[0].id, 'round_1');
  assert.equal(speedStages[1].id, 'round_2');
  assert.equal(speedStages[2].id, 'round_3');
  assert.equal(speedStages[3].id, 'production_confirm');

  const smuStages = getStagesForTrack('smu');
  assert.deepEqual(smuStages, speedStages);
});

test('getStagesForTrack correctly returns Pullover trial rounds', () => {
  const pulloverStages = getStagesForTrack('pullover');
  assert.equal(pulloverStages.length, 4);
  assert.equal(pulloverStages[0].id, 'pullover_round_1');
  assert.equal(pulloverStages[1].id, 'pullover_round_2');
  assert.equal(pulloverStages[2].id, 'pullover_round_3');
  assert.equal(pulloverStages[3].id, 'pullover_confirm');
});

test('getStagesForTrack correctly returns XTR workshop stages', () => {
  const xtrStages = getStagesForTrack('xtr');
  assert.equal(xtrStages.length, 4);
  assert.equal(xtrStages[0].id, 'xtr_prep');
  assert.equal(xtrStages[1].id, 'xtr_cutting_stitching');
  assert.equal(xtrStages[2].id, 'xtr_assembly');
  assert.equal(xtrStages[3].id, 'xtr_ready');
});

test('calculateBOMCost calculates projected FOB with overhead accurately', () => {
  const mockBOM = [
    {
      id: 'item-1',
      componentName: 'Upper Mesh',
      materialCode: 'MSH-01',
      materialName: 'Engineered Jacquard Mesh',
      category: 'upper',
      yieldPerPair: 0.35,
      unit: 'm²',
      unitCostUSD: 10,
      leadTimeWeeks: 4,
      sourcingStatus: 'bulk_ordered',
      supplierName: 'Best Textile',
      supplierCountry: 'Taiwan',
    },
    {
      id: 'item-2',
      componentName: 'Rubber Outsole',
      materialCode: 'RBR-01',
      materialName: 'High Abrasion Rubber',
      category: 'sole',
      yieldPerPair: 1,
      unit: 'pair',
      unitCostUSD: 5,
      leadTimeWeeks: 3,
      sourcingStatus: 'bulk_delivered',
      supplierName: 'Sole Tech',
      supplierCountry: 'Indonesia',
    }
  ] as unknown as BOMItem[];

  // material = (0.35 * 10) + (1 * 5) = 3.50 + 5.00 = 8.50
  // overhead = 8.50 * 0.38 = 3.23
  // projected = 8.50 + 3.23 = 11.73
  const cost = calculateBOMCost(mockBOM, 12.00);
  assert.equal(cost.totalMaterialCost, 8.50);
  assert.equal(cost.projectedFOB, 11.73);
  assert.equal(cost.varianceFromTarget, -0.27);
});

test('isFSTRequiredForStage enforces mandatory FST testing on GTM and Line/Reline confirm stages only', () => {
  assert.equal(isFSTRequiredForStage('gtm_1'), true);
  assert.equal(isFSTRequiredForStage('gtm_2'), true);
  assert.equal(isFSTRequiredForStage('line_confirm'), true);
  assert.equal(isFSTRequiredForStage('reline_confirm'), true);

  // Other stages should NOT mandate FST lab testing
  assert.equal(isFSTRequiredForStage('salesman_sample'), false);
  assert.equal(isFSTRequiredForStage('production_confirm'), false);
  assert.equal(isFSTRequiredForStage('fsc'), false);
  assert.equal(isFSTRequiredForStage('round_1'), false);
  assert.equal(isFSTRequiredForStage('pullover_round_1'), false);
  assert.equal(isFSTRequiredForStage('xtr'), false);
});

test('formatDateMMDDYYYY strictly formats dates into MM/DD/YYYY', () => {
  assert.equal(formatDateMMDDYYYY('2026-10-24'), '10/24/2026');
  assert.equal(formatDateMMDDYYYY('2027-01-05'), '01/05/2027');
  assert.equal(formatDateMMDDYYYY('2026-12-31'), '12/31/2026');
  assert.equal(formatDateMMDDYYYY(new Date(2026, 7, 19)), '08/19/2026');
  assert.equal(formatDateMMDDYYYY(undefined), '—');
});

test('formatWibDateTime provides date in MM/DD/YYYY and time with WIB suffix', () => {
  const result = formatWibDateTime(new Date('2026-06-15T08:30:00Z'));
  assert.match(result.dateStr, /^\d{2}\/\d{2}\/\d{4}$/);
  assert.ok(result.timeStr.includes('WIB'));
  assert.ok(result.fullStr.includes('WIB'));
});

test('getNextProcess advances sequentially and supports Cutting branching to Subcont or straight to Preparation', () => {
  assert.equal(getNextProcess('material_setting'), 'cutting');
  // Standard Cutting -> Subcont (when 2nd process is needed)
  assert.equal(getNextProcess('cutting'), 'subcont');
  assert.equal(getNextProcess('cutting', { skipSubcont: false }), 'subcont');
  // Direct Cutting -> Preparation (when no 2nd process / subcont is needed)
  assert.equal(getNextProcess('cutting', { skipSubcont: true }), 'preparation');
  assert.equal(getNextProcess('subcont'), 'preparation');
  assert.equal(getNextProcess('preparation'), 'sewing');
  assert.equal(getNextProcess('sewing'), 'assembling');
  assert.equal(getNextProcess('assembling'), 'completed');
  assert.equal(getNextProcess('completed'), 'completed');
});

test('canAdvanceProjectProcess allows Cutting PIC to hand off either to Subcont or straight to Preparation', () => {
  const cuttingPic: UserRoleSession = {
    id: 'role-cutting',
    role: 'process_pic',
    processKey: 'cutting',
    name: 'Joko Susilo',
    badgeId: 'PIC-CT-02',
    title: 'Cutting PIC',
  };

  const toSubcont = canAdvanceProjectProcess(cuttingPic, 'cutting', undefined, { skipSubcont: false });
  assert.equal(toSubcont.allowed, true);
  assert.equal(toSubcont.nextProcess, 'subcont');

  const straightToPrep = canAdvanceProjectProcess(cuttingPic, 'cutting', undefined, { skipSubcont: true });
  assert.equal(straightToPrep.allowed, true);
  assert.equal(straightToPrep.nextProcess, 'preparation');
});

test('calculateProcessPerformanceAnalytics computes average hours per process, identifies bottlenecks, and tracks Cutting branching', () => {
  const sampleLogs: ProcessHandoffLog[] = [
    {
      id: 'h-1',
      projectId: 'p1',
      projectName: 'Style A',
      productCode: 'C1',
      fromProcess: 'cutting',
      toProcess: 'subcont',
      timestampWib: '11/01/2026 10:00:00 WIB',
      durationHours: 14,
      slaTargetHours: 16,
      authorizedByName: 'Joko Susilo',
      authorizedByBadge: 'PIC-CT-02',
      authorizedRole: 'process_pic',
    },
    {
      id: 'h-2',
      projectId: 'p2',
      projectName: 'Style B',
      productCode: 'C2',
      fromProcess: 'cutting',
      toProcess: 'preparation',
      timestampWib: '11/01/2026 12:00:00 WIB',
      durationHours: 16,
      slaTargetHours: 16,
      authorizedByName: 'Joko Susilo',
      authorizedByBadge: 'PIC-CT-02',
      authorizedRole: 'process_pic',
    },
    {
      id: 'h-3',
      projectId: 'p1',
      projectName: 'Style A',
      productCode: 'C1',
      fromProcess: 'subcont',
      toProcess: 'preparation',
      timestampWib: '11/02/2026 10:00:00 WIB',
      durationHours: 32,
      slaTargetHours: 24,
      authorizedByName: 'Agus Setiawan',
      authorizedByBadge: 'PIC-SB-03',
      authorizedRole: 'process_pic',
    },
  ];

  const report = calculateProcessPerformanceAnalytics(sampleLogs);
  const cuttingStat = report.processMetrics.find((m) => m.processKey === 'cutting')!;
  const subcontStat = report.processMetrics.find((m) => m.processKey === 'subcont')!;

  assert.equal(cuttingStat.avgHours, 15);
  assert.equal(cuttingStat.isBottleneck, false);

  assert.equal(subcontStat.avgHours, 32);
  assert.equal(subcontStat.isBottleneck, true);
  assert.equal(report.primaryBottleneck?.processKey, 'subcont');

  // Cutting branching: 1 to subcont, 1 direct to preparation (50%)
  assert.equal(report.cuttingBranching.totalCuttingHandoffs, 2);
  assert.equal(report.cuttingBranching.toSubcontCount, 1);
  assert.equal(report.cuttingBranching.directToPrepCount, 1);
  assert.equal(report.cuttingBranching.directToPrepPercent, 50);
});

test('canPerformAdminAction restricts Line Sheet import, BOM changes, and PIC edits to Super Admin only', () => {
  const adminUser: UserRoleSession = {
    id: 'role-admin',
    role: 'admin',
    name: 'Rizky Pratama',
    badgeId: 'ADM-001',
    title: 'Super Admin',
  };
  const cuttingPic: UserRoleSession = {
    id: 'role-cutting',
    role: 'process_pic',
    processKey: 'cutting',
    name: 'Joko Susilo',
    badgeId: 'PIC-CT-02',
    title: 'Cutting PIC',
  };

  assert.equal(canPerformAdminAction(adminUser), true);
  assert.equal(canPerformAdminAction(cuttingPic), false);
});

test('calculateProjectOverviewSummary accurately computes total BOM items, days remaining until XF, and stage progress percentage', () => {
  const mockProject = {
    id: 'proj-aerostride',
    name: 'AeroStride Carbon Elite',
    productCode: 'FW27-RUN-001',
    season: 'S1-27',
    trackType: 'inline',
    currentStage: 'line_confirm', // 3rd of 6 inline stages -> 50%
    targetXFDate: '2026-12-18', // 47 days from 2026-11-01
    bom: [
      { id: 'b1', sourcingStatus: 'bulk_delivered', criticalPathRisk: false, labDipStatus: 'approved', testStatus: 'passed' },
      { id: 'b2', sourcingStatus: 'swatch_approved', criticalPathRisk: false, labDipStatus: 'approved', testStatus: 'passed' },
      { id: 'b3', sourcingStatus: 'delayed', criticalPathRisk: true, labDipStatus: 'pending', testStatus: 'pending' },
      { id: 'b4', sourcingStatus: 'bulk_ordered', criticalPathRisk: false, labDipStatus: 'approved', testStatus: 'passed' },
    ],
    milestones: [
      { id: 'm1', title: 'Tooling Freeze', isCriticalPath: true, status: 'on_track', delayDays: 0, plannedDate: '2026-11-15' },
    ],
    samples: [],
  } as unknown as FootwearProject;

  const summary = calculateProjectOverviewSummary(mockProject, '2026-11-01');
  assert.equal(summary.totalBomItems, 4);
  assert.equal(summary.approvedBomItems, 2);
  assert.equal(summary.atRiskBomItems, 1);
  assert.equal(summary.bomReadinessPercentage, 50);
  assert.equal(summary.daysRemainingUntilXF, 47);
  assert.equal(summary.isXFOverdue, false);
  assert.equal(summary.currentStageStep, 3);
  assert.equal(summary.totalTrackStages, 6);
  assert.equal(summary.stageProgressPercentage, 50);
  assert.equal(summary.currentStageShortLabel, 'Line Confirm');
});

test('calculateProcessMetricsFromStyles computes Completed Output, Active WIP, and Scheduled Plan directly from each style quantity', () => {
  const mockProjects = [
    {
      id: 'p1',
      name: 'Style Alpha',
      productCode: 'FW27-001',
      currentProcess: 'sewing', // completed material_setting, cutting, subcont, preparation
      orderVolumePairs: 200,
      requiresSubcont: true,
    },
    {
      id: 'p2',
      name: 'Style Beta (No Subcont)',
      productCode: 'FW27-002',
      currentProcess: 'preparation', // completed material_setting, cutting; skipped subcont
      orderVolumePairs: 150,
      requiresSubcont: false,
    },
    {
      id: 'p3',
      name: 'Style Gamma',
      productCode: 'FW27-003',
      currentProcess: 'cutting', // completed material_setting; currently in cutting WIP
      orderVolumePairs: 100,
      requiresSubcont: true,
    },
  ] as unknown as FootwearProject[];

  const calculated = calculateProcessMetricsFromStyles(mockProjects, initialProcessMetrics);
  const matSetting = calculated.find((m) => m.key === 'material_setting')!;
  const cutting = calculated.find((m) => m.key === 'cutting')!;
  const subcont = calculated.find((m) => m.key === 'subcont')!;
  const prep = calculated.find((m) => m.key === 'preparation')!;
  const sewing = calculated.find((m) => m.key === 'sewing')!;

  // All 3 styles (200 + 150 + 100 = 450 prs) have completed Material Setting
  assert.equal(matSetting.liveOutput, 450);
  assert.equal(matSetting.wipBufferPairs, 0);
  assert.equal(matSetting.dailyPlan, 450);

  // p1 (200) + p2 (150) = 350 prs completed Cutting; p3 (100) is active in Cutting WIP
  assert.equal(cutting.liveOutput, 350);
  assert.equal(cutting.wipBufferPairs, 100);
  assert.equal(cutting.dailyPlan, 450);

  // Only p1 (200) and p3 (100) require Subcont (300 prs plan); only p1 (200) completed Subcont
  assert.equal(subcont.liveOutput, 200);
  assert.equal(subcont.wipBufferPairs, 0);
  assert.equal(subcont.dailyPlan, 300);

  // p1 (200) completed Preparation; p2 (150) is active in Preparation WIP
  assert.equal(prep.liveOutput, 200);
  assert.equal(prep.wipBufferPairs, 150);
  assert.equal(prep.dailyPlan, 450);

  // p1 (200) is active in Sewing WIP; 0 completed Sewing yet
  assert.equal(sewing.liveOutput, 0);
  assert.equal(sewing.wipBufferPairs, 200);
  assert.equal(sewing.dailyPlan, 450);
});

test('validateAdminPin enforces PIN 1234 for admin sign-in and allows process_pic without PIN', () => {
  assert.equal(validateAdminPin('1234', 'admin').valid, true);
  assert.equal(validateAdminPin(' 1234 ', 'admin').valid, true);
  assert.equal(validateAdminPin('', 'admin').valid, false);
  assert.equal(validateAdminPin('0000', 'admin').valid, false);
  assert.equal(validateAdminPin('', 'process_pic').valid, true);
});

test('buildEightStageGanttItems generates all 8 development stages (GTM 1 through XTR) and respects dragged stageSchedule dates', () => {
  const mockProject = {
    id: 'proj-aerostride',
    name: 'AeroStride Carbon Pro 2',
    productCode: 'PC-2027-AR01',
    trackType: 'inline',
    currentStage: 'gtm_2',
    isRelineRequired: false,
    orderVolumePairs: 540,
    targetXFDate: '2027-03-28',
    stageSchedule: {
      line_confirm: {
        stageId: 'line_confirm',
        startDate: '2026-12-01',
        plannedDate: '2026-12-22',
      },
    },
    milestones: [],
  } as unknown as FootwearProject;

  const items = buildEightStageGanttItems(mockProject);
  assert.equal(items.length, 8);
  assert.deepEqual(
    items.map((i) => i.stageId),
    [
      'gtm_1',
      'gtm_2',
      'line_confirm',
      'reline_confirm',
      'salesman_sample',
      'production_confirm',
      'fsc',
      'xtr',
    ]
  );

  // gtm_1 is before currentStage (gtm_2) -> completed
  assert.equal(items[0].status, 'completed');
  // gtm_2 is currentStage -> isCurrentStage = true
  assert.equal(items[1].isCurrentStage, true);
  // line_confirm uses custom stageSchedule dates
  assert.equal(items[2].plannedDate, '2026-12-22');
  assert.equal(items[2].startDate, '2026-12-01');
  // shiftIsoDateByDays shifts dates accurately
  assert.equal(shiftIsoDateByDays('2026-12-22', 7), '2026-12-29');
});

test('normalizeHalfPairQuantity preserves 0.5 half-pair increments and enforces minimum 0.5 pr', () => {
  assert.equal(normalizeHalfPairQuantity(0.5), 0.5);
  assert.equal(normalizeHalfPairQuantity(5.5), 5.5);
  assert.equal(normalizeHalfPairQuantity(22.4), 22.5);
  assert.equal(normalizeHalfPairQuantity(0), 0.5);
});

test('applyProgressiveProcessHandoff supports overlapping 0.5 half-pair handoffs and Close Station with Shortfall', () => {
  const baseStyle = {
    id: 'proj-sample-half',
    name: 'AeroStride Sample Lot',
    productCode: 'FW27-SMP-01',
    currentStage: 'gtm_2',
    trackType: 'inline',
    currentProcess: 'cutting',
    orderVolumePairs: 10,
    requiresSubcont: true,
  } as unknown as FootwearProject;

  // Step 1: Hand off 5.5 prs from Cutting -> Subcont
  const step1 = applyProgressiveProcessHandoff(baseStyle, {
    fromProcess: 'cutting',
    quantityPairs: 5.5,
  });
  assert.equal(step1.handedOffPairs, 5.5);
  assert.equal(step1.remainingWipAtFrom, 4.5);

  const bd1 = getProjectProcessBreakdown(step1.updatedProject);
  assert.equal(bd1.cutting.completedPairs, 5.5);
  assert.equal(bd1.cutting.wipPairs, 4.5);
  assert.equal(bd1.subcont.incomingPairs, 5.5);
  assert.equal(bd1.subcont.wipPairs, 5.5);

  // Style is simultaneously active in both Cutting (4.5 prs) and Subcont (5.5 prs)
  assert.deepEqual(getProjectActiveWipProcesses(step1.updatedProject), ['cutting', 'subcont']);

  // Step 2: Hand off 4.0 more prs from Cutting and Close Station with Shortfall (0.5 pr pulled for FST lab test)
  const step2 = applyProgressiveProcessHandoff(step1.updatedProject, {
    fromProcess: 'cutting',
    quantityPairs: 4.0,
    closeWithShortfall: true,
  });
  assert.equal(step2.closedWithShortfall, true);

  const bd2 = getProjectProcessBreakdown(step2.updatedProject);
  assert.equal(bd2.cutting.completedPairs, 9.5);
  assert.equal(bd2.cutting.wipPairs, 0);
  assert.equal(bd2.cutting.shortfallPairs, 0.5);
  assert.equal(bd2.cutting.isStationDone, true);

  // Downstream stations now have effective deliverable target adjusted to 9.5 prs
  assert.equal(bd2.subcont.effectivePlanPairs, 9.5);
  assert.equal(bd2.subcont.wipPairs, 9.5);
  assert.equal(bd2.assembling.effectivePlanPairs, 9.5);
});

test('advanceProjectDevelopmentStage enforces mandatory FST Gate and resets 6-process tracker to 1. Material Setting', () => {
  const adminUser: UserRoleSession = {
    id: 'role-admin',
    role: 'admin',
    name: 'Rizky Pratama',
    badgeId: 'ADM-001',
    title: 'Super Admin',
  };

  const pendingFstStyle = {
    id: 'proj-fst-check',
    name: 'TerraGrip GTM1',
    productCode: 'TG-01',
    currentStage: 'gtm_1',
    trackType: 'inline',
    currentProcess: 'assembling',
    orderVolumePairs: 12.5,
    fstTest: { status: 'in_progress' },
    processCompletedPairs: {
      material_setting: 12.5,
      cutting: 12.5,
      subcont: 12.5,
      preparation: 12.5,
      sewing: 12.5,
    },
  } as unknown as FootwearProject;

  // Blocked without FST pass or Admin override
  const blocked = advanceProjectDevelopmentStage(pendingFstStyle, 'gtm_2', adminUser);
  assert.equal(blocked.allowed, false);
  assert.equal(canAdvanceDevelopmentStage(pendingFstStyle, 'gtm_2', adminUser).requiresFstApproval, true);

  // Allowed when FST is marked passed (or overridden), and resets 6-process tracker to 1. Material Setting
  const advanced = advanceProjectDevelopmentStage(pendingFstStyle, 'gtm_2', adminUser, {
    markFstPassed: true,
  });
  assert.equal(advanced.allowed, true);
  assert.equal(advanced.updatedProject.currentStage, 'gtm_2');
  assert.equal(advanced.updatedProject.currentProcess, 'material_setting');
  assert.equal(advanced.updatedProject.processCompletedPairs, undefined);
  assert.equal(advanced.updatedProject.fstTest?.status, 'passed');
});

test('viewer role is strictly view-only: blocked from process handoffs and stage changes without requiring PIN', () => {
  const viewerUser: UserRoleSession = {
    id: 'role-viewer',
    role: 'viewer',
    name: 'Factory Auditor',
    badgeId: 'AUD-001',
    title: 'Guest / Auditor (View Only)',
  };

  // 1. PIN check: Viewer bypasses admin PIN check
  const pinCheck = validateAdminPin('', 'viewer');
  assert.equal(pinCheck.valid, true);

  // 2. Process advancement: Strictly forbidden for viewer
  const processCheck = canAdvanceProjectProcess(viewerUser, 'cutting');
  assert.equal(processCheck.allowed, false);
  assert.match(processCheck.reason, /View-only auditor access cannot perform station hand-offs/i);

  // 3. Stage advancement: Strictly forbidden for viewer
  const sampleProject = {
    id: 'proj-viewer-test',
    currentStage: 'gtm_1',
    orderVolumePairs: 10,
    fstTest: { status: 'passed' },
  } as unknown as FootwearProject;

  const stageCheck = canAdvanceDevelopmentStage(sampleProject, 'gtm_2', viewerUser);
  assert.equal(stageCheck.allowed, false);
  assert.match(stageCheck.reason, /View-only auditor access cannot advance development stages/i);
});


