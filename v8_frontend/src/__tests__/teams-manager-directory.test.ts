import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import {
  deduplicateActiveUnits,
  findDuplicateUnitConflict,
  generateUniqueUnitCode,
  getAdditionalCrewCount,
  getUnitStatusMeta,
  validateStrikeTeamAssetAddition,
} from '../modules/teams/teamsDirectoryModel';
import type { ICSResource } from '../modules/ResourcesManager';

describe('Teams Manager directory model & guardrails', () => {
  it('deduplicates active units by id, code+name, and name+unitClass while preferring verified/richer entries', () => {
    const rawUnits = [
      {
        id: 'TEAM-1',
        code: 'STRI-10',
        name: 'Strike Team Alpha',
        unitClass: 'STRIKE TEAM',
        status: 'STAGING AREA POOL',
        verified: false,
        members: [],
        createdAt: '2026-07-24T08:00:00.000Z',
      },
      {
        id: 'TEAM-2',
        code: 'STRI-88',
        name: '  STRIKE   TEAM ALPHA ',
        unitClass: 'STRIKE TEAM',
        status: 'DEPLOYED',
        verified: true,
        leaderId: 'P-1',
        members: ['P-1', 'P-2', 'P-2'],
        radioFreq: '154.280 MHz (Tactical 4)',
        createdAt: '2026-07-24T09:00:00.000Z',
      },
      {
        id: 'TEAM-3',
        code: 'TASK-22',
        name: 'Task Force Bravo',
        unitClass: 'TASK FORCE',
        status: 'ASSIGNED',
        members: ['P-3'],
        createdAt: '2026-07-24T09:30:00.000Z',
      },
      {
        id: 'TEAM-4',
        code: 'OLD-99',
        name: 'Retired Unit',
        unitClass: 'SUPPORT UNIT',
        status: 'DEMOBILIZED',
      },
    ];

    const result = deduplicateActiveUnits(rawUnits);
    expect(result.duplicateCount).toBe(1);
    expect(result.units).toHaveLength(2);

    const alpha = result.units.find((u) => u.name === 'STRIKE TEAM ALPHA');
    expect(alpha?.id).toBe('TEAM-2');
    expect(alpha?.verified).toBe(true);
    expect(alpha?.members).toEqual(['P-1', 'P-2']);
    expect(alpha?.radioFreq).toBe('154.280 MHz (Ops Channel 4)');
  });

  it('prevents duplicate unit creation and generates non-colliding callsign codes', () => {
    const { units } = deduplicateActiveUnits([
      {
        id: 'TEAM-1',
        code: 'STRI-10',
        name: 'STRIKE TEAM ALPHA',
        unitClass: 'STRIKE TEAM',
        status: 'STAGING AREA POOL',
      },
    ]);

    expect(findDuplicateUnitConflict(units, 'strike team alpha', 'STRIKE TEAM')?.id).toBe('TEAM-1');
    expect(findDuplicateUnitConflict(units, 'Strike Team Bravo', 'STRIKE TEAM')).toBeNull();

    const nextCode = generateUniqueUnitCode('STRIKE TEAM', ['STRI-10'], 10);
    expect(nextCode).toBe('STRI-11');
  });

  it('computes additional crew count safely without negative numbers and validates Strike Team homogeneity', () => {
    const { units } = deduplicateActiveUnits([
      {
        id: 'TEAM-1',
        code: 'STRI-10',
        name: 'ENGINE STRIKE TEAM 1',
        unitClass: 'STRIKE TEAM',
        status: 'STAGING AREA POOL',
        leaderId: 'LEADER-ONLY',
        members: [],
        assignedResourceIds: ['ENG-1'],
      },
    ]);
    const unit = units[0];
    expect(getAdditionalCrewCount(unit, unit.leaderId)).toBe(0);
    expect(getUnitStatusMeta('STAGING AREA POOL').shortLabel).toBe('STAGING');

    const mockResources = [
      { id: 'ENG-1', kind: 'Fire Engine', typing: 'Type 1', category: 'Apparatus' },
      { id: 'ENG-2', kind: 'Fire Engine', typing: 'Type 1', category: 'Apparatus' },
      { id: 'AMB-1', kind: 'Ambulance', typing: 'Type 2', category: 'Medical' },
    ] as unknown as ICSResource[];

    expect(validateStrikeTeamAssetAddition(unit, mockResources[1], mockResources)).toBeNull();
    expect(validateStrikeTeamAssetAddition(unit, mockResources[2], mockResources)).toContain(
      'NIMS Strike Team rule'
    );
  });

  it('enforces Deep Navy / Light theming and bans legacy black surfaces, alert/confirm, and setInterval in TacticalTeams.tsx', () => {
    const filePath = resolve(__dirname, '../modules/TacticalTeams.tsx');
    const source = readFileSync(filePath, 'utf8');

    expect(source).not.toMatch(/bg-black|bg-zinc-950|bg-\[#0b0c0f\]|bg-\[#090a0d\]|#05070a|#000000/);
    expect(source).not.toMatch(/\b(alert|confirm)\s*\(/);
    expect(source).not.toMatch(/\bsetInterval\s*\(/);
    expect(source).toContain('aria-label=');
    expect(source).toContain('role="dialog"');
    expect(source).toContain('role="alert"');
    expect(source).toContain('cem-teams-row');
  });
});
