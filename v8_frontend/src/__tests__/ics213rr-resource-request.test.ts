import { describe, expect, it, beforeEach } from 'vitest';
import {
  appendIcs213rrRequest,
  calculateEstimatedTotalCost,
  clearIcs213rrRequests,
  createIcs213rrRequest,
  formatIcs213rrExportText,
  getIcs213rrStorageKey,
  loadIcs213rrRequests,
  updateIcs213rrStatus,
} from '../modules/resourceRequest/ics213rrStore';
import { EOC_MODULE_REGISTRY } from '../registry/ModuleRegistry';
import { DEFAULT_ACTIVE_MODULE_IDS } from '../components/shell/sidebarTreeConfig';

describe('ICS-213RR Resource Request Tracker', () => {
  beforeEach(() => {
    clearIcs213rrRequests(false);
    clearIcs213rrRequests(true);
  });

  it('creates a typed resource request and calculates cost totals', () => {
    const req = createIcs213rrRequest({
      incidentName: 'Puget Sound Windstorm',
      priority: 'Urgent',
      quantity: 2,
      kindAndType: 'Type 1 Mobile Generator',
      description: '100kW trailer-mounted generators with fuel support for shelter.',
      deliveryLocation: 'Edmonds Staging Area',
      requestedBy: 'logistics',
      estimatedCostUsd: 4500,
      isExercise: false,
      sequenceNumber: 1,
    });

    expect(req.requestNumber).toMatch(/^RR-\d{8}-001$/);
    expect(req.requestedBy).toBe('LOGISTICS');
    expect(req.status).toBe('Submitted');
    expect(calculateEstimatedTotalCost([req])).toBe(4500);
  });

  it('isolates Exercise Mode requests from Live requests and updates status', () => {
    expect(getIcs213rrStorageKey(false)).not.toBe(getIcs213rrStorageKey(true));

    const exReq = createIcs213rrRequest({
      incidentName: '[SYSTEM TEST] ROUTINE DIAGNOSTIC DRILL',
      priority: 'Routine',
      quantity: 1,
      kindAndType: 'Mobile Comms Unit',
      description: 'Simulated VHF repeater deployment.',
      deliveryLocation: 'EOC North Lot',
      requestedBy: 'COMMS',
      estimatedCostUsd: 1200,
      isExercise: true,
      sequenceNumber: 7,
    });

    appendIcs213rrRequest(true, exReq);
    expect(loadIcs213rrRequests(false)).toHaveLength(0);
    expect(loadIcs213rrRequests(true)).toHaveLength(1);
    expect(exReq.requestNumber).toMatch(/^EX-RR-\d{8}-007$/);

    const updated = updateIcs213rrStatus(true, exReq.id, 'En Route');
    expect(updated[0].status).toBe('En Route');
  });

  it('formats ICS-213RR export summary with Exercise prefix', () => {
    const req = createIcs213rrRequest({
      incidentName: 'Drill',
      priority: 'Low',
      quantity: 4,
      kindAndType: 'Light Tower',
      description: 'Portable LED light towers.',
      deliveryLocation: 'Staging B',
      requestedBy: 'OPERATIONS',
      estimatedCostUsd: 800,
      isExercise: true,
      sequenceNumber: 2,
    });

    const text = formatIcs213rrExportText([req], true);
    expect(text).toContain('[EXERCISE] ICS FORM 213RR — RESOURCE REQUEST SUMMARY');
    expect(text).toContain('Estimated Cost Total: $800');
    expect(text).toContain('Cascadia Emergency Management, LLC');
  });

  it('is registered in EOC_MODULE_REGISTRY and DEFAULT_ACTIVE_MODULE_IDS', () => {
    expect(EOC_MODULE_REGISTRY.some((m) => m.id === 'ics-213rr-resource-request')).toBe(true);
    expect(DEFAULT_ACTIVE_MODULE_IDS).toContain('ics-213rr-resource-request');
  });
});
