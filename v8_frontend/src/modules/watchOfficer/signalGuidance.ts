import type { EvaluatedSignal } from './signalTriageEngine';
import { WA_SEOC_REGIONAL_SEED } from '../contacts/seocContactsSeed';

export interface ExtractedSignalContact {
  pointOfContact: string | null;
  phone: string | null;
  email: string | null;
  links: string[];
}

export interface SignalGuidance {
  sourceType: 'AI-Drafted';
  whatThisIs: string;
  whyThisPriority: string;
  recommendedAction: string;
  contact: ExtractedSignalContact;
}

const RELAY_DOMAIN_PATTERN = /(?:^|\.)(?:everbridge\.net|alertsense\.com|ravealert\.com|nixle\.com)$/i;
const NO_REPLY_EMAIL_PATTERN = /^(?:no[-_.]?reply|do[-_.]?not[-_.]?reply|mailer-daemon|bounce|notifications?)@/i;

function cleanPointOfContact(raw: string): string {
  return raw
    .replace(/\s*\(\s*(?:everbridge|alertsense|rave(?:\s+alert)?|nixle)\s*\)/gi, '')
    .replace(/\s*(?:\/|·|\||-|–)\s*(?:everbridge|alertsense|rave(?:\s+alert)?|nixle)\b/gi, '')
    .replace(/\s+\b(?:everbridge|alertsense)\b/gi, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function stripHtmlNoise(raw: string): string {
  if (!raw) return '';
  let text = raw
    .replace(/<!doctype[^>]*>/gi, ' ')
    .replace(/<!--[\s\S]*?-->/g, ' ')
    .replace(/<head[\s\S]*?<\/head>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&quot;/gi, '"')
    // Inline email image / CID / Esri tracking placeholders
    .replace(/\[\s*cid:[^\]]+\]/gi, ' ')
    .replace(/\bcid:[^\s)]+\.(?:png|jpe?g|gif|webp|bmp)\b/gi, ' ')
    .replace(/\bimage\d+\.(?:png|jpe?g|gif|webp|bmp)\b/gi, ' ')
    .replace(/\[\s*eri_[a-f0-9-]+\s*\]/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  // Strip common greeting preambles so Summary starts with operational substance
  text = text.replace(
    /^(?:(?:good\s+(?:morning|afternoon|evening)|hello(?:\s+(?:all|everyone|team|partners))?|hi(?:\s+(?:all|everyone|team|partners))?|dear\s+[^,!.]{2,40}|greetings(?:\s+all)?|partners)\s*[,!.:—\-]+\s*)+/i,
    ''
  );
  // Also strip leading "What:" label if left behind from structured email alerts
  text = text.replace(/^what\s*:\s*/i, '').trim();
  return text;
}

/**
 * Extracts point of contact, phone number, email, and reference links from
 * an incoming signal's text and metadata using local deterministic parsing
 * (zero cloud polling). Strips mass-notification relay platforms (Everbridge,
 * AlertSense, no-reply senders) so only actionable contacts & links appear.
 */
export function extractSignalContactInfo(item: EvaluatedSignal): ExtractedSignalContact {
  const sig = item.signal;
  const rawText = [sig.summary || '', sig.title || ''].join('\n');

  // Phone numbers (North American formats)
  const phoneMatch = rawText.match(
    /(?:\+?1[-.\s]?)?(?:\(\d{3}\)|\d{3})[-.\s]\d{3}[-.\s]\d{4}/
  );
  const phone = phoneMatch ? phoneMatch[0].trim() : null;

  // Replyable email addresses inside message body (exclude noreply / automated relays)
  const allEmails = rawText.match(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi) || [];
  const replyableEmail =
    allEmails.find((addr) => {
      const domain = addr.split('@')[1] || '';
      return !NO_REPLY_EMAIL_PATTERN.test(addr) && !RELAY_DOMAIN_PATTERN.test(domain);
    }) || null;

  // Explicit Point of Contact label or signature block (e.g., "Thank you,\nKCOEM Duty Officer")
  let pointOfContact: string | null = null;
  const pocMatch = rawText.match(
    /(?:Point of Contact|POC|Contact|Prepared by|Questions\? Contact)\s*[:\-–]\s*([^\n\r|;]{3,70})/i
  );
  const sigBlockMatch = rawText.match(
    /(?:Thank\s*you|Thanks|Regards|Respectfully|Sincerely),?\s*\n\s*([^\n\r]{3,60})/i
  );

  if (pocMatch?.[1]) {
    pointOfContact = cleanPointOfContact(pocMatch[1]);
  } else if (sigBlockMatch?.[1]) {
    pointOfContact = cleanPointOfContact(sigBlockMatch[1]);
  } else if (sig.detectedAgency === 'KING_COUNTY_ALERTSENSE') {
    pointOfContact = 'KCOEM Duty Officer';
  } else if (sig.sourceLabel) {
    pointOfContact = cleanPointOfContact(sig.sourceLabel);
  }

  // Unique HTTPS/HTTP links from body + structured URL fields (skip Everbridge/AlertSense relay links)
  const urlCandidates: string[] = [];
  if (sig.sourceUrl) urlCandidates.push(sig.sourceUrl);
  if (sig.url) urlCandidates.push(sig.url);
  if (sig.messageUrl) urlCandidates.push(sig.messageUrl);
  const bodyUrls = rawText.match(/https?:\/\/[^\s<>)"'\]}]+/gi) || [];
  urlCandidates.push(...bodyUrls);

  const seen = new Set<string>();
  const links: string[] = [];
  for (const rawUrl of urlCandidates) {
    const cleaned = rawUrl.replace(/[.,;!?]+$/, '').trim();
    if (!cleaned || seen.has(cleaned)) continue;
    try {
      const parsed = new URL(cleaned);
      if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') continue;
      if (RELAY_DOMAIN_PATTERN.test(parsed.hostname)) continue;
      seen.add(cleaned);
      links.push(cleaned);
      if (links.length >= 3) break;
    } catch {
      // Ignore malformed URLs
    }
  }

  // Fall back to static official Duty Desk directory (seocContactsSeed) when relay emails omit phone/email
  let finalPhone = phone;
  let finalEmail = replyableEmail;
  if (!finalPhone || !finalEmail) {
    const isKingCounty =
      sig.detectedAgency === 'KING_COUNTY_ALERTSENSE' ||
      /\bkcoem\b|\bking county\b/i.test(`${pointOfContact || ''} ${sig.sourceLabel || ''} ${sig.title}`);
    const isWaEmd =
      sig.detectedAgency === 'WA_EMD_EVERBRIDGE' ||
      /\bwa\s?emd\b|\bseoc\b|\bstate eoc\b/i.test(`${pointOfContact || ''} ${sig.sourceLabel || ''} ${sig.title}`);

    const matchedDesk = isKingCounty
      ? WA_SEOC_REGIONAL_SEED.find((c) => c.id === 'SEOC-KING-OEM')
      : isWaEmd
        ? WA_SEOC_REGIONAL_SEED.find((c) => c.id === 'SEOC-WA-EMD-DUTY' || c.name.includes('WA EMD'))
        : undefined;

    if (matchedDesk) {
      if (!finalPhone && matchedDesk.contactInfo.phoneWork) {
        finalPhone = matchedDesk.contactInfo.phoneWork;
      }
      if (!finalEmail && matchedDesk.contactInfo.emailWork) {
        finalEmail = matchedDesk.contactInfo.emailWork;
      }
    }
  }

  return {
    pointOfContact: pointOfContact || null,
    phone: finalPhone,
    email: finalEmail,
    links,
  };
}

/**
 * Generates plain-language, NIMS-aligned triage guidance for an incoming
 * hazard signal or email briefing. Runs deterministically on local data
 * (zero cloud polling) and is always labeled AI-Drafted so Watch Officers
 * can verify before escalating or publishing.
 */
export function buildSignalGuidance(item: EvaluatedSignal): SignalGuidance {
  const {
    signal: sig,
    tier,
    inWashingtonState,
    isPnwPriorityZone,
    distanceToWaBorderMiles,
    isLocalPugetSound,
    isImmediateLifeSafety,
    hasTsunamiMessage,
    pagerTier,
  } = item;

  const isEmail = sig.source === 'GMAIL_INTAKE';
  const titleLower = sig.title.toLowerCase();
  const isQuake =
    sig.source === 'USGS' ||
    sig.detectedAgency === 'USGS' ||
    /\b(earthquake|quake|seismic|tremor)\b/i.test(sig.title);
  const magMatch = sig.title.match(/\bM\s?(\d+(?:\.\d+)?)\b|\b(\d+(?:\.\d+)?)\s*(?:mag|magnitude)\b/i);
  const magnitude = magMatch ? parseFloat(magMatch[1] || magMatch[2]) : null;
  const isWeather =
    sig.source === 'NWS_NOAA' ||
    sig.detectedAgency === 'NWS/NOAA' ||
    /\b(wind|storm|winter|snow|ice|flood|rain|gale|advisory|watch|warning)\b/i.test(sig.title);
  const isCyber = /\b(cyber|ransomware|outage|ics|cisa|phishing|malware|vulnerability)\b/i.test(
    titleLower
  );
  const isMeetingOrBrief = /\b(meeting\s+notes|briefing|call|agenda|schedule|maintenance|update)\b/i.test(
    titleLower
  );

  // 1. Plain-language "What this is" (strip any leftover HTML/CSS/comments defensively)
  const cleanedSummary = stripHtmlNoise(sig.summary || '');
  const looksLikeRawHtmlOrJunk =
    cleanedSummary.length < 12 || /^what:\s*$/i.test(cleanedSummary);
  let whatThisIs =
    cleanedSummary && !looksLikeRawHtmlOrJunk
      ? cleanedSummary.slice(0, 240)
      : `Incoming ${isEmail ? 'email alert' : 'public feed signal'} from ${cleanPointOfContact(sig.sourceLabel || sig.source)} regarding "${sig.title}".`;

  if (!cleanedSummary || looksLikeRawHtmlOrJunk) {
    if (isQuake) {
      const magText = magnitude !== null ? `magnitude ${magnitude.toFixed(1)}` : 'reported';
      whatThisIs = `A ${magText} earthquake notice${sig.region ? ` near ${sig.region}` : ''}.`;
    } else if (isCyber) {
      whatThisIs = 'A cybersecurity or critical-infrastructure advisory that may affect IT, comms, or vendor systems.';
    } else if (isMeetingOrBrief) {
      whatThisIs = 'A routine coordination briefing, meeting summary, or operational notice delivered by email.';
    } else if (isWeather) {
      whatThisIs = `A weather advisory or forecast notice${sig.region ? ` covering ${sig.region}` : ''}.`;
    }
  }

  // 2. "Why it has this priority"
  const locationParts: string[] = [];
  if (isLocalPugetSound) {
    locationParts.push('inside the local Puget Sound watch area');
  } else if (inWashingtonState) {
    locationParts.push('within Washington State');
  } else if (isPnwPriorityZone) {
    locationParts.push('within the PNW priority zone (WA/OR/ID)');
  } else if (typeof distanceToWaBorderMiles === 'number' && Number.isFinite(distanceToWaBorderMiles)) {
    locationParts.push(`~${Math.round(distanceToWaBorderMiles)} miles outside the WA border`);
  } else {
    locationParts.push('outside the local WA/PNW watch area');
  }

  const displayAgency = cleanPointOfContact(sig.sourceLabel || sig.source);
  let whyThisPriority = `Rated ${tier} based on source agency (${displayAgency}) and location (${locationParts.join(', ')}).`;

  if (hasTsunamiMessage || isImmediateLifeSafety) {
    whyThisPriority = `Flagged ${tier} due to immediate life-safety or tsunami indicators requiring urgent verification.`;
  } else if (isQuake && magnitude !== null && magnitude < 3.5 && !inWashingtonState) {
    whyThisPriority = `Rated ${tier}: small earthquake (M${magnitude.toFixed(1)}) ${locationParts.join(', ')} — unlikely to cause shaking, damage, or tsunami impacts locally.`;
  } else if (pagerTier) {
    whyThisPriority = `USGS PAGER alert level is ${pagerTier}, located ${locationParts.join(', ')}.`;
  } else if (isMeetingOrBrief && tier !== 'RED' && tier !== 'ORANGE') {
    whyThisPriority = `Rated ${tier}: informational email with no active warning or immediate life-safety trigger detected.`;
  }

  // 3. "Recommended Watch Action"
  let recommendedAction: string;
  if (hasTsunamiMessage || isImmediateLifeSafety || tier === 'RED') {
    recommendedAction =
      'Verify immediately with the issuing agency, notify the Duty Officer, and draft a Spot Report or Executive SitRep entry.';
  } else if (tier === 'ORANGE') {
    recommendedAction =
      'Review full details now, brief the Duty Officer at the next check-in, and consider promoting to a Pre-Incident Advisory.';
  } else if (isQuake && magnitude !== null && magnitude < 3.5 && !isLocalPugetSound) {
    recommendedAction =
      'Monitor only — no local action required. Acknowledge to clear from your active queue unless felt locally.';
  } else if (isCyber) {
    recommendedAction =
      'Route to IT / Cyber liaison for awareness and verify whether any local systems or vendors are affected.';
  } else if (isMeetingOrBrief) {
    recommendedAction =
      'Skim for action items or scheduling changes; log key decisions to the Watch Log if relevant and acknowledge.';
  } else if (isWeather) {
    recommendedAction =
      'Check the Weather & Hazards tab for current timing/impacts and note any hill/road, utility, or warming-center triggers.';
  } else {
    recommendedAction =
      'Review the source link if needed. Log to the Watch Center Log for situational awareness or acknowledge to clear.';
  }

  return {
    sourceType: 'AI-Drafted',
    whatThisIs,
    whyThisPriority,
    recommendedAction,
    contact: extractSignalContactInfo(item),
  };
}
