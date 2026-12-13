import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { ActivationProvider } from '../context/ActivationContext';
import { DensityProvider } from '../context/DensityContext';
import { ExerciseProvider } from '../context/ExerciseContext';
import { PositionProvider } from '../context/PositionContext';
import Dashboard from '../modules/Dashboard';
import {
  DASHBOARD_DENSITY_OPTIONS,
  getNextRotationView,
  summarizePrioritySignals,
  summarizeRegionalEocBoard,
  WALLBOARD_ROTATION_VIEWS,
} from '../modules/dashboard/dashboardDisplayModel';
import { createDefaultJurisdictionEocState } from '../modules/watchOfficer/jurisdictionEocStatusStore';
import type { HazardSignal } from '../modules/watchOfficer/types';

describe('EOC & Watch Center Dashboard Display Modes, Rotation & Plain NIMS At-a-Glance View', () => {
  it('cycles wallboard display rotation views cleanly without touching OVERVIEW or cloud polling', () => {
    expect(WALLBOARD_ROTATION_VIEWS).toEqual([
      'POSTURE_SIGNALS',
      'REGIONAL_TELEMETRY',
      'OPERATIONS_LOG',
    ]);
    expect(getNextRotationView('OVERVIEW')).toBe('POSTURE_SIGNALS');
    expect(getNextRotationView('POSTURE_SIGNALS')).toBe('REGIONAL_TELEMETRY');
    expect(getNextRotationView('REGIONAL_TELEMETRY')).toBe('OPERATIONS_LOG');
    expect(getNextRotationView('OPERATIONS_LOG')).toBe('POSTURE_SIGNALS');
    expect(DASHBOARD_DENSITY_OPTIONS.map((o) => o.label)).toEqual([
      'Compact / Wallboard',
      'Standard / Desktop',
      'Touch / Field',
    ]);
  });

  it('summarizes priority signals and regional EOC jurisdiction posture accurately', () => {
    const signals: HazardSignal[] = [
      {
        id: 'sig-crit',
        source: 'USGS',
        severity: 'CRITICAL',
        title: 'M5.2 Earthquake — 8 km W of Edmonds, WA',
        summary: 'Tsunami Warning issued.',
        timestamp: '2026-12-12T18:00:00.000Z',
        region: '8 km W of Edmonds, WA',
        lat: 47.81,
        lon: -122.42,
        magnitude: 5.2,
        tsunamiFlag: true,
        verified: true,
      },
      {
        id: 'sig-unconf',
        source: 'SOCIAL_LEAD',
        severity: 'ADVISORY',
        title: '[UNCONFIRMED] Localized flooding reported',
        summary: 'Social lead pending confirmation.',
        timestamp: '2026-12-12T18:05:00.000Z',
        region: 'Snohomish County, WA',
        verified: false,
      },
    ];

    const summary = summarizePrioritySignals(signals);
    expect(summary.activeCount).toBe(2);
    expect(summary.criticalCount).toBe(1);
    expect(summary.tsunamiCount).toBe(1);
    expect(summary.unconfirmedCount).toBe(1);

    const defaultEoc = createDefaultJurisdictionEocState();
    const regional = summarizeRegionalEocBoard(defaultEoc);
    expect(regional.unreportedCount).toBe(5);
    expect(regional.activatedCount).toBe(0);
    expect(regional.rows.every((r) => r.statusText === 'UNREPORTED')).toBe(true);
  });

  it('renders WCAG 2.1 AA at-a-glance Dashboard with density modes, wallboard rotation controls, and plain NIMS language', () => {
    const html = renderToStaticMarkup(
      React.createElement(
        ExerciseProvider,
        null,
        React.createElement(
          DensityProvider,
          null,
          React.createElement(
            PositionProvider,
            null,
            React.createElement(
              ActivationProvider,
              null,
              React.createElement(Dashboard, { initialView: 'OVERVIEW' })
            )
          )
        )
      )
    );

    expect(html).toContain('EOC &amp; Watch Center Dashboard');
    expect(html).toContain('Compact / Wallboard');
    expect(html).toContain('Standard / Desktop');
    expect(html).toContain('Touch / Field');
    expect(html).toContain('Rotate Display');
    expect(html).toContain('Priority Hazard Signals');
    expect(html).toContain('Regional EOC Status &amp; System Health');
    expect(html).toContain('Active Watch Center Log &amp; Operations Summary');
    expect(html).toContain('FEMA PA Threshold');
    expect(html).toContain('role="progressbar"');
    // Plain NIMS wording — no militarized "tactical" labels
    expect(html.toLowerCase()).not.toContain('tactical');
  });
});
