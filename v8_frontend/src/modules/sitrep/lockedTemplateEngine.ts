import { CEM_BRANDING } from '../../config/branding';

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
  trustedFragments: Record<string, string> = {}
): string {
  assertLockedTemplateIntegrity(templateHtml);

  let output = templateHtml
    .replaceAll('{{AGENCY_SEAL_PATH}}', CEM_BRANDING.logoPath)
    .replaceAll('{{BRAND_ORG}}', escapeTemplateText(CEM_BRANDING.organization))
    .replaceAll('{{BRAND_WEBSITE}}', escapeTemplateText(CEM_BRANDING.website))
    .replaceAll('{{BRAND_EMAIL}}', escapeTemplateText(CEM_BRANDING.email))
    .replaceAll('{{BRAND_AUTHORITY}}', escapeTemplateText(CEM_BRANDING.principalAuthority))
    .replaceAll('{{BRAND_COPYRIGHT}}', escapeTemplateText(CEM_BRANDING.copyright))
    .replaceAll('{{BRAND_FRAMEWORK}}', escapeTemplateText(CEM_BRANDING.framework));

  for (const [key, value] of Object.entries(textSlots)) {
    output = output.replaceAll(`{{${key}}}`, escapeTemplateText(value));
  }

  for (const [key, fragment] of Object.entries(trustedFragments)) {
    output = output.replaceAll(`{{${key}}}`, fragment);
  }

  return output;
}
