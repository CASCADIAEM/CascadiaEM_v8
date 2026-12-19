import { describe, expect, it } from 'vitest';
import { ACTIVATION_LEVELS, ACTIVATION_PHASES } from '../context/ActivationContext';
import { OPERATOR_POSITIONS } from '../context/PositionContext';
import { getModuleAccess, resolveOperatorDisplayName } from '../services/auth/rbac';
import {
  calculateWorkerDutyMinutes,
  formatDutyDuration,
  type EmergencyWorkerRecord,
} from '../modules/eocOperations/eocOpsStore';
import {
  DEFAULT_DISCIPLINE_LAYERS,
  DISCIPLINE_LAYERS_META,
} from '../modules/GisModule/utils/disciplineCopLayers';

describe('EOC Operations, Activation Posture, RBAC, Worker Duty & Discipline COP', () => {
  it('defines exact Activation Phases (1–3) and Activation Levels (4–1)', () => {
    expect(ACTIVATION_PHASES.map((p) => p.id)).toEqual(['PHASE_1', 'PHASE_2', 'PHASE_3']);
    expect(ACTIVATION_PHASES[0].summary).toContain('Review plans');
    expect(ACTIVATION_PHASES[1].summary).toContain('deploy EOC computers');
    expect(ACTIVATION_PHASES[2].summary).toContain('Initial Operating Report (IOR)');

    expect(ACTIVATION_LEVELS.map((l) => l.title)).toEqual([
      'Level 4 — Steady State',
      'Level 3 — Monitoring',
      'Level 2 — Partial Activation',
      'Level 1 — Full Activation',
    ]);

    expect(ACTIVATION_LEVELS.map((l) => l.headerLabel)).toEqual([
      'LEVEL-4 | STEADY STATE',
      'LEVEL-3 | MONITORING',
      'LEVEL-2 | PARTIAL ACTIVATION',
      'LEVEL-1 | FULL ACTIVATION',
    ]);
  });

  it('includes ICS EOC roles plus Police, Fire, Public Works, CERT, ESF, and Partner Agency seats', () => {
    const ids = OPERATOR_POSITIONS.map((p) => p.id);
    expect(ids).toEqual(
      expect.arrayContaining([
        'watch-officer',
        'duty-supervisor',
        'eoc-manager',
        'operations',
        'planning',
        'logistics',
        'finance',
        'admin',
        'agency-liaison',
        'police-esf13',
        'fire-esf4',
        'public-works-esf3',
        'cert-volunteer',
        'esf-coordination',
        'partner-liaison',
      ])
    );
    expect(ids).not.toContain('administration');
  });

  it('enforces module-level RBAC restricting Finance and System edits by role', () => {
    expect(getModuleAccess('FINANCE', 'finance-fema').level).toBe('MANAGE');
    expect(getModuleAccess('ADMIN', 'finance-fema').level).toBe('MANAGE');
    expect(getModuleAccess('WATCH_OFFICER', 'finance-fema').level).toBe('READ_ONLY');
    expect(getModuleAccess('FIELD_RESPONDER', 'finance-fema').level).toBe('READ_ONLY');
    expect(getModuleAccess('LIAISON_READ_ONLY', 'finance-fema').level).toBe('READ_ONLY');

    expect(getModuleAccess('WATCH_OFFICER', 'watch-officer-desk').level).toBe('MANAGE');
    expect(getModuleAccess('WATCH_OFFICER', 'watch-center').level).toBe('MANAGE');
    expect(getModuleAccess('WATCH_OFFICER', 'eoc-comms-board').level).toBe('MANAGE');
    expect(getModuleAccess('WATCH_OFFICER', 'appliance-control').level).toBe('READ_ONLY');

    expect(getModuleAccess('LIAISON_READ_ONLY', 'watch-center').level).toBe('READ_ONLY');
    expect(getModuleAccess('LIAISON_READ_ONLY', 'eoc-comms-board').level).toBe('READ_ONLY');
    expect(getModuleAccess('LIAISON_READ_ONLY', 'gis-cop-suite').level).toBe('READ_ONLY');
  });

  it('calculates Emergency Worker Time on Duty across completed and active shifts', () => {
    const startMs = Date.UTC(2026, 11, 10, 8, 0, 0);
    const nowMs = Date.UTC(2026, 11, 10, 10, 45, 0); // +2h 45m active shift
    const worker: EmergencyWorkerRecord = {
      id: 'ew-1',
      incidentId: 'inc-1',
      fullName: 'Samira Chen',
      agencyOrDiscipline: 'Edmonds CERT',
      assignedPosition: 'CERT / Community Volunteers',
      badgeNumber: 'CERT-104',
      qualification: 'WA Emergency Worker',
      contactInfo: 'Ch 4',
      status: 'CHECKED_IN',
      activeShiftStart: new Date(startMs).toISOString(),
      completedShifts: [
        {
          checkIn: '2026-12-09T14:00:00Z',
          checkOut: '2026-12-09T18:30:00Z',
          durationMinutes: 270, // 4h 30m
        },
      ],
      registeredAt: '2026-12-09T14:00:00Z',
      registeredBy: 'watch@cascadia-em.local',
    };

    const totalMins = calculateWorkerDutyMinutes(worker, nowMs);
    expect(totalMins).toBe(270 + 165); // 435 minutes = 7h 15m
    expect(formatDutyDuration(totalMins)).toBe('7h 15m');
  });

  it('exposes all 6 Discipline & ESF Common Operating Picture (COP) layers', () => {
    expect(DISCIPLINE_LAYERS_META.map((m) => m.key)).toEqual([
      'police',
      'fire',
      'publicWorks',
      'cert',
      'esf',
      'partner',
    ]);
    expect(Object.keys(DEFAULT_DISCIPLINE_LAYERS)).toHaveLength(6);
  });

  it('resolves operator full name for top header identity display', () => {
    expect(
      resolveOperatorDisplayName({ displayName: 'Michael', actorId: 'admin@cascadia-em.com' })
    ).toBe('Michael Fearnehough');
    expect(
      resolveOperatorDisplayName({ displayName: 'Duty EOC Administrator', actorId: 'admin@cascadia-em.local' })
    ).toBe('Michael Fearnehough');
    expect(
      resolveOperatorDisplayName({ displayName: 'Jordan Rivera', actorId: 'jordan@cascadia-em.com' })
    ).toBe('Jordan Rivera');
  });
});
