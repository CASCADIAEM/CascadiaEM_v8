import { CEM_BRANDING } from '../../config/branding';
import {
  resolveReportBranding,
  type ResolvedReportBranding,
} from '../../config/clientBrandingStore';

export function escapeTemplateText(input: string): string {
  return String(input)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

const REQUIRED_TEMPLATE_MARKERS = [
  'data-locked-template="true"',
  'data-locked-slot="agency-seal"',
  'data-locked-slot="cem-footer"',
] as const;

/**
 * Verifies the locked HTML report template retains its immutable header,
 * agency seal slot, and Cascadia Emergency Management, LLC footer structure.
 */
export function assertLockedTemplateIntegrity(templateHtml: string): void {
  for (const marker of REQUIRED_TEMPLATE_MARKERS) {
    if (!templateHtml.includes(marker)) {
      throw new Error(`LOCKED_TEMPLATE_VIOLATION: Missing immutable marker ${marker}`);
    }
  }
}

/**
 * Populates ONLY structured data slots inside a locked HTML template.
 * Branding, typography, Deep Navy & Gold styles, agency seal, and footer
 * attribution are fixed from CEM_BRANDING and cannot be overridden by content.
 */
export function populateLockedTemplate(
  templateHtml: string,
  textSlots: Record<string, string>,
  trustedFragments: Record<string, string> = {},
  brandingOverride?: ResolvedReportBranding
): string {
  assertLockedTemplateIntegrity(templateHtml);

  const brand = brandingOverride ?? resolveReportBranding();
  const authorityBannerHtml = brand.operatingAuthorityLine
    ? `<div class="authority-sub">${escapeTemplateText(brand.operatingAuthorityLine)}</div>`
    : '';

  let output = templateHtml
    .replaceAll('{{AGENCY_SEAL_PATH}}', escapeTemplateText(brand.logoPath))
    .replaceAll('{{BRAND_ORG}}', escapeTemplateText(brand.headerOrganization))
    .replaceAll('{{BRAND_WEBSITE}}', escapeTemplateText(brand.website))
    .replaceAll('{{BRAND_EMAIL}}', escapeTemplateText(brand.email))
    .replaceAll('{{BRAND_AUTHORITY}}', escapeTemplateText(brand.poc))
    .replaceAll('{{BRAND_COPYRIGHT}}', escapeTemplateText(brand.copyright))
    .replaceAll('{{BRAND_FRAMEWORK}}', escapeTemplateText(CEM_BRANDING.framework))
    .replaceAll('{{OPERATING_AUTHORITY_LINE}}', escapeTemplateText(brand.operatingAuthorityLine))
    .replaceAll('{{OPERATING_AUTHORITY_BANNER}}', authorityBannerHtml);

  for (const [key, value] of Object.entries(textSlots)) {
    output = output.replaceAll(`{{${key}}}`, escapeTemplateText(value));
  }

  for (const [key, fragment] of Object.entries(trustedFragments)) {
    output = output.replaceAll(`{{${key}}}`, fragment);
  }

  // Strip any unpopulated placeholder tokens so literal {{TOKEN}} never appears in output
  output = output.replace(/\(\{\{[A-Z0-9_]+\}\}\)/g, '').replace(/\{\{[A-Z0-9_]+\}\}/g, '');

  return output;
}
