export type CountyId = 'snohomish' | 'king' | 'pierce' | 'skagit' | 'wa-emd';

export interface CountyEsfEntry {
  number: string;
  title: string;
  scope: string;
  status: 'AVAILABLE' | 'NOT_INCLUDED' | 'PENDING_UPLOAD';
  sourceFile?: string;
}

export interface CountyCempProfile {
  id: CountyId;
  name: string;
  agencyLabel: string;
  basePlanDoc: string;
  portalUrl?: string;
  loadStatus: 'LOADED' | 'PENDING_UPLOAD';
  notes: string;
  esfs: CountyEsfEntry[];
}

const STANDARD_ESF_TITLES: Array<{ num: string; title: string; scope: string }> = [
  { num: 'ESF 1', title: 'Transportation', scope: 'Aviation, highway/arterial restoration, transit, rail, and ferry corridor coordination.' },
  { num: 'ESF 2', title: 'Communications', scope: 'Public safety radio, telecom restoration, EAS/WEA coordination, and backup networks.' },
  { num: 'ESF 3', title: 'Public Works & Engineering', scope: 'Debris management, road clearance, water/wastewater, and infrastructure assessment.' },
  { num: 'ESF 4', title: 'Firefighting', scope: 'Structural and wildland fire coordination, mutual aid, and fire defense board support.' },
  { num: 'ESF 5', title: 'Information & Planning', scope: 'Situational awareness, SitReps, IAPs, resource tracking, and EOC coordination.' },
  { num: 'ESF 6', title: 'Mass Care, Emergency Assistance, Housing & Human Services', scope: 'Shelters, warming centers, feeding, family reunification, and functional needs.' },
  { num: 'ESF 7', title: 'Logistics Management & Resource Support', scope: 'Staging areas, procurement, resource requests (ICS-213RR), and vendor coordination.' },
  { num: 'ESF 8', title: 'Public Health & Medical Services', scope: 'EMS, hospital decompression, medical surge, behavioral health, and fatality management.' },
  { num: 'ESF 9', title: 'Search & Rescue', scope: 'Land, water, swiftwater, and urban search and rescue coordination.' },
  { num: 'ESF 10', title: 'Oil & Hazardous Materials Response', scope: 'Spills, hazmat containment, environmental monitoring, and plume safety.' },
  { num: 'ESF 11', title: 'Agriculture & Natural Resources', scope: 'Animal/livestock care, food safety, and natural/cultural resource protection.' },
  { num: 'ESF 12', title: 'Energy', scope: 'Electric power restoration, natural gas, generator support, and fuel supply.' },
  { num: 'ESF 13', title: 'Public Safety & Security', scope: 'Law enforcement coordination, traffic control, scene safety, and access management.' },
  { num: 'ESF 14', title: 'Cross-Sector Business & Infrastructure (Legacy: Long-Term Recovery)', scope: 'Repurposed from legacy Long-Term Recovery (now in NDRF). Coordinates banking/POS, supply chains, private-sector lifelines, and cross-sector infrastructure resilience.' },
  { num: 'ESF 15', title: 'External Affairs', scope: 'Public information, Joint Information Center (JIC), warnings, and elected-official updates.' },
];

export const COUNTY_CEMP_PROFILES: CountyCempProfile[] = [
  {
    id: 'snohomish',
    name: 'Snohomish County',
    agencyLabel: 'Snohomish County DEM',
    basePlanDoc: 'SnoCo CEMP Base Plan 2019_Final_SIGNED.pdf',
    portalUrl: 'https://snohomishcountywa.gov/2244/County-Emergency-Plan',
    loadStatus: 'LOADED',
    notes: '14 ESF Annex PDFs verified in Drive (ESF 1–13 and ESF 15). ESF 14 is absent from the published county set.',
    esfs: STANDARD_ESF_TITLES.map((item) => {
      const esfNum = item.num.replace('ESF ', '');
      if (esfNum === '14') {
        return {
          number: item.num,
          title: item.title,
          scope: item.scope,
          status: 'NOT_INCLUDED' as const,
        };
      }
      return {
        number: item.num,
        title: item.title,
        scope: item.scope,
        status: 'AVAILABLE' as const,
        sourceFile: `SnoCo_CEMP_ESF ${esfNum}_123119_Final.pdf`,
      };
    }),
  },
  {
    id: 'king',
    name: 'King County',
    agencyLabel: 'King County OEM',
    basePlanDoc: 'King_County_CEMP_Base_Plan_2020_02_17.pdf',
    loadStatus: 'LOADED',
    notes: 'Base Plan and consolidated ESF Annexes PDF verified in Drive. Also references regional Extreme Weather, Equity, Biological, and Debris annexes.',
    esfs: STANDARD_ESF_TITLES.map((item) => ({
      number: item.num,
      title: item.title,
      scope: item.scope,
      status: 'AVAILABLE' as const,
      sourceFile: 'King_County_ESF_Annexes_Updated_June.pdf',
    })),
  },
  {
    id: 'pierce',
    name: 'Pierce County',
    agencyLabel: 'Pierce County DEM',
    basePlanDoc: '2020 Pierce County CEMP Basic Plan Update + Appendices I & II',
    loadStatus: 'LOADED',
    notes:
      'Complete 15/15 ESF set verified in Drive (ESF 1–15 + 2020 LEP Comm Plan), plus IS-Annexes (incl. Mount Rainier Volcanic Incident Plan, 3.3 MB) and SA1–SA9 (incl. Emergency Debris & EOC Plan).',
    esfs: STANDARD_ESF_TITLES.map((item) => {
      const esfNum = item.num.replace('ESF ', '');
      const yearPrefix = esfNum === '10' ? '2018' : '2020';
      return {
        number: item.num,
        title: item.title,
        scope: item.scope,
        status: 'AVAILABLE' as const,
        sourceFile: `${yearPrefix} Pierce County ESF${esfNum}.pdf`,
      };
    }),
  },
  {
    id: 'skagit',
    name: 'Skagit County',
    agencyLabel: 'Skagit County OEM',
    basePlanDoc: 'cemp2022.pdf (37.2 MB)',
    loadStatus: 'LOADED',
    notes: 'CEMP 2022, HMP Base Plan + Vol 2 (2020), and LEPC HazMat Plan verified in Drive.',
    esfs: STANDARD_ESF_TITLES.map((item) => ({
      number: item.num,
      title: item.title,
      scope: item.scope,
      status: 'AVAILABLE' as const,
      sourceFile: 'cemp2022.pdf',
    })),
  },
  {
    id: 'wa-emd',
    name: 'Washington State',
    agencyLabel: 'WA State EMD',
    basePlanDoc: '2024-CEMP-Base-Plan-Update.pdf (4.7 MB) · Response-Plan_FINAL-(20260413).pdf (2.6 MB)',
    loadStatus: 'LOADED',
    notes:
      'State library verified across 12 Drive subfolders (CEMP, Response Plan, ESF 1–2, Catastrophic, Core Capabilities, Contacts, Executive Playbook, SEHMP, Restoration, Strategic Plan, Templates). Individual staff phone rosters stay sovereign-isolated outside Git.',
    esfs: STANDARD_ESF_TITLES.map((item) => {
      const esfNum = item.num.replace('ESF ', '');
      if (esfNum === '1') {
        return {
          number: item.num,
          title: item.title,
          scope: item.scope,
          status: 'AVAILABLE' as const,
          sourceFile: 'ESF-1-Transportation-2024-(1).pdf + ESF-1-Template.docx',
        };
      }
      if (esfNum === '2') {
        return {
          number: item.num,
          title: item.title,
          scope: item.scope,
          status: 'AVAILABLE' as const,
          sourceFile: 'ESF-2-Communications-2021.pdf + ESF-2-Template.docx',
        };
      }
      if (esfNum === '14') {
        return {
          number: item.num,
          title: item.title,
          scope: item.scope,
          status: 'NOT_INCLUDED' as const,
          sourceFile: 'longtermrecoveryguide-final2012.pdf',
        };
      }
      return {
        number: item.num,
        title: item.title,
        scope: item.scope,
        status: 'AVAILABLE' as const,
        sourceFile: `Templates/ESF-${esfNum}-Template.docx`,
      };
    }),
  },
];

export interface StateLibraryFolder {
  folder: string;
  status: 'READY' | 'EMPTY';
  highlights: string;
}

export const WA_EMD_LIBRARY_FOLDERS: StateLibraryFolder[] = [
  { folder: 'CEMP', status: 'READY', highlights: '2024-CEMP-Base-Plan-Update.pdf (4.7 MB)' },
  { folder: 'Response Plan', status: 'READY', highlights: 'Response-Plan_FINAL-(20260413).pdf (2.6 MB)' },
  { folder: 'ESF', status: 'READY', highlights: 'ESF-1 Transportation (2024), ESF-2 Communications (2021)' },
  { folder: 'Catastrophic', status: 'READY', highlights: 'CIA-Plan.pdf, Catastrophic Incident Planning Framework + 7 PDFs' },
  { folder: 'Core Capabilities', status: 'READY', highlights: 'Core-Capability-Development-Sheets.pdf & User Guide' },
  { folder: 'Contacts', status: 'READY', highlights: '11-01-2026 Org Chart & Statewide Contact List (sovereign-isolated)' },
  { folder: 'Executive Playbook', status: 'READY', highlights: '3 files (2 PDFs + 4.3 MB DOCX)' },
  { folder: 'Hazard Mitigation Plan', status: 'READY', highlights: '2023_WA_SEHMP_20251028.pdf (12.7 MB)' },
  { folder: 'Restoration', status: 'READY', highlights: 'longtermrecoveryguide-final2012.pdf & 6234fb0ad067a.pdf' },
  { folder: 'Strategic Plan', status: 'READY', highlights: 'EMD33 Strategic Plan.pdf (3.8 MB)' },
  { folder: 'Templates', status: 'READY', highlights: 'Local CEMP Template & Guide + ESF 1–13/15 DOCX templates' },
  { folder: 'Coordination Plan', status: 'EMPTY', highlights: 'Pending upload (.DS_Store only)' },
];

export function filterCountyEsfs(
  esfs: CountyEsfEntry[],
  searchQuery: string,
): CountyEsfEntry[] {
  const q = searchQuery.trim().toLowerCase();
  if (!q) return esfs;
  return esfs.filter(
    (e) =>
      e.number.toLowerCase().includes(q) ||
      e.title.toLowerCase().includes(q) ||
      e.scope.toLowerCase().includes(q),
  );
}
