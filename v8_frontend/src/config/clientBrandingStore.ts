import { useEffect, useState } from 'react';
import { CEM_BRANDING } from './branding';

export type OperatingAuthorityMode =
  | 'CASCADIA_DIRECT'
  | 'CLIENT_SELF_MANAGED'
  | 'CASCADIA_ON_BEHALF_OF_CLIENT';

export interface ClientBrandingProfile {
  operatingMode: OperatingAuthorityMode;
  clientOrganization: string;
  clientShortName: string;
  clientLogoDataUrl: string | null;
  clientWebsite: string;
  clientEmail: string;
  clientPoc: string;
  clientCopyright: string;
  operatingCenterName: string;
}

export interface ResolvedReportBranding {
  operatingMode: OperatingAuthorityMode;
  headerOrganization: string;
  operatingAuthorityLine: string;
  logoPath: string;
  website: string;
  email: string;
  poc: string;
  copyright: string;
  footerContactLine: string;
  isOnBehalfOf: boolean;
}

const STORAGE_KEY = 'cem_v8_client_branding_profile_v1';
const BRANDING_EVENT = 'cem-client-branding-updated';

export const DEFAULT_CLIENT_BRANDING_PROFILE: ClientBrandingProfile = {
  operatingMode: 'CASCADIA_DIRECT',
  clientOrganization: '',
  clientShortName: '',
  clientLogoDataUrl: null,
  clientWebsite: '',
  clientEmail: '',
  clientPoc: '',
  clientCopyright: '',
  operatingCenterName: 'Cascadia Watch Center',
};

export interface ClientBrandingPreset {
  id: string;
  label: string;
  description: string;
  profile: ClientBrandingProfile;
}

export const CLIENT_BRANDING_PRESETS: ClientBrandingPreset[] = [
  {
    id: 'cascadia-direct',
    label: 'Cascadia Emergency Management, LLC (Direct)',
    description: 'Default Cascadia Watch Center identity and attribution.',
    profile: { ...DEFAULT_CLIENT_BRANDING_PROFILE },
  },
  {
    id: 'edmonds-on-behalf-of',
    label: 'City of Edmonds, WA (Cascadia On Behalf Of Client)',
    description:
      'Displays City of Edmonds branding while clearly attributing Cascadia Watch Center as the operating watch authority.',
    profile: {
      operatingMode: 'CASCADIA_ON_BEHALF_OF_CLIENT',
      clientOrganization: 'City of Edmonds, WA — Office of Emergency Management',
      clientShortName: 'City of Edmonds, WA',
      clientLogoDataUrl: null,
      clientWebsite: 'www.edmondswa.gov',
      clientEmail: 'watchcenter@cascadia-em.com',
      clientPoc: 'Michael B. Fearnehough, Chief (Watch Center POC)',
      clientCopyright: '',
      operatingCenterName: 'Cascadia Watch Center',
    },
  },
  {
    id: 'client-self-managed',
    label: 'Client Self-Managed EOC Template',
    description: 'Client manages its own watch center/EOC with custom logo, contact block, and attribution.',
    profile: {
      operatingMode: 'CLIENT_SELF_MANAGED',
      clientOrganization: 'Municipal Emergency Management Office',
      clientShortName: 'Municipal EOC',
      clientLogoDataUrl: null,
      clientWebsite: 'www.example-jurisdiction.gov',
      clientEmail: 'eoc@example-jurisdiction.gov',
      clientPoc: 'Emergency Management Coordinator',
      clientCopyright: '© 2026 Municipal Emergency Management Office. All rights reserved.',
      operatingCenterName: 'Municipal Watch Center',
    },
  },
];

export function loadClientBrandingProfile(): ClientBrandingProfile {
  try {
    if (typeof window === 'undefined' || !window.localStorage) {
      return { ...DEFAULT_CLIENT_BRANDING_PROFILE };
    }
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return { ...DEFAULT_CLIENT_BRANDING_PROFILE };
    const parsed = JSON.parse(raw) as Partial<ClientBrandingProfile>;
    return {
      ...DEFAULT_CLIENT_BRANDING_PROFILE,
      ...parsed,
      operatingMode:
        parsed.operatingMode === 'CLIENT_SELF_MANAGED' ||
        parsed.operatingMode === 'CASCADIA_ON_BEHALF_OF_CLIENT'
          ? parsed.operatingMode
          : 'CASCADIA_DIRECT',
    };
  } catch {
    return { ...DEFAULT_CLIENT_BRANDING_PROFILE };
  }
}

export function saveClientBrandingProfile(
  patch: Partial<ClientBrandingProfile>
): ClientBrandingProfile {
  const next: ClientBrandingProfile = {
    ...loadClientBrandingProfile(),
    ...patch,
  };
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
      window.dispatchEvent(new CustomEvent(BRANDING_EVENT, { detail: next }));
    }
  } catch {
    // Ignore storage quota / SSR errors cleanly
  }
  return next;
}

export function resetClientBrandingProfile(): ClientBrandingProfile {
  return saveClientBrandingProfile({ ...DEFAULT_CLIENT_BRANDING_PROFILE });
}

export function resolveReportBranding(
  input?: Partial<ClientBrandingProfile>
): ResolvedReportBranding {
  const profile: ClientBrandingProfile = {
    ...DEFAULT_CLIENT_BRANDING_PROFILE,
    ...(input ?? loadClientBrandingProfile()),
  };

  const clientOrg = profile.clientOrganization.trim();
  const clientShort = profile.clientShortName.trim() || clientOrg;
  const centerName = profile.operatingCenterName.trim() || 'Cascadia Watch Center';
  const website = profile.clientWebsite.trim() || CEM_BRANDING.website;
  const email = profile.clientEmail.trim() || CEM_BRANDING.email;
  const poc = profile.clientPoc.trim() || CEM_BRANDING.principalAuthority;
  const logoPath = profile.clientLogoDataUrl?.trim() || CEM_BRANDING.logoPath;

  if (profile.operatingMode === 'CLIENT_SELF_MANAGED') {
    const headerOrganization = clientOrg || CEM_BRANDING.organization;
    const copyright = profile.clientCopyright.trim() || CEM_BRANDING.copyright;
    return {
      operatingMode: 'CLIENT_SELF_MANAGED',
      headerOrganization,
      operatingAuthorityLine: '',
      logoPath,
      website,
      email,
      poc,
      copyright,
      footerContactLine: `${headerOrganization} (${website} | ${email}) · POC: ${poc}`,
      isOnBehalfOf: false,
    };
  }

  if (profile.operatingMode === 'CASCADIA_ON_BEHALF_OF_CLIENT') {
    const headerOrganization = clientOrg || CEM_BRANDING.organization;
    const targetName = clientShort || 'Client Jurisdiction';
    const operatingAuthorityLine = `Issued by ${centerName} on behalf of ${targetName}`;
    const customCopyright = profile.clientCopyright.trim();
    const copyright = customCopyright
      ? `${customCopyright} · Operated by ${CEM_BRANDING.organization} (${CEM_BRANDING.copyright})`
      : CEM_BRANDING.copyright;
    return {
      operatingMode: 'CASCADIA_ON_BEHALF_OF_CLIENT',
      headerOrganization,
      operatingAuthorityLine,
      logoPath,
      website,
      email,
      poc,
      copyright,
      footerContactLine: `${headerOrganization} · ${operatingAuthorityLine} (${website} | ${email}) · POC: ${poc}`,
      isOnBehalfOf: true,
    };
  }

  return {
    operatingMode: 'CASCADIA_DIRECT',
    headerOrganization: CEM_BRANDING.organization,
    operatingAuthorityLine: '',
    logoPath: CEM_BRANDING.logoPath,
    website: CEM_BRANDING.website,
    email: CEM_BRANDING.email,
    poc: CEM_BRANDING.principalAuthority,
    copyright: CEM_BRANDING.copyright,
    footerContactLine: `${CEM_BRANDING.organization} (${CEM_BRANDING.website} | ${CEM_BRANDING.email}) · POC: ${CEM_BRANDING.principalAuthority}`,
    isOnBehalfOf: false,
  };
}

export function useClientBranding(): {
  profile: ClientBrandingProfile;
  resolved: ResolvedReportBranding;
  updateProfile: (patch: Partial<ClientBrandingProfile>) => void;
  resetProfile: () => void;
} {
  const [profile, setProfile] = useState<ClientBrandingProfile>(() =>
    loadClientBrandingProfile()
  );

  useEffect(() => {
    const handleSync = () => {
      setProfile(loadClientBrandingProfile());
    };
    window.addEventListener(BRANDING_EVENT, handleSync);
    window.addEventListener('storage', handleSync);
    return () => {
      window.removeEventListener(BRANDING_EVENT, handleSync);
      window.removeEventListener('storage', handleSync);
    };
  }, []);

  return {
    profile,
    resolved: resolveReportBranding(profile),
    updateProfile: (patch) => {
      setProfile(saveClientBrandingProfile(patch));
    },
    resetProfile: () => {
      setProfile(resetClientBrandingProfile());
    },
  };
}
