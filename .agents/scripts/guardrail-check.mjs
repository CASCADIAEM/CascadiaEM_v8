import fs from 'node:fs';

const raw = fs.readFileSync(0, 'utf8') || '{}';
const payload = JSON.parse(raw);
const serialized = JSON.stringify(payload.toolInput || payload.args || {});

const blockedPatterns = [
  {
    regex: /hifld-geoplatform\.opendata\.arcgis\.com/i,
    reason: 'Blocked decommissioned DHS HIFLD URL. Use active services1.arcgis.com FeatureServer endpoints.'
  },
  {
    regex: /["']\.env\.production["']|twilio_auth_token/i,
    reason: 'Blocked modification of production credentials or shelved Twilio secrets.'
  },
  {
    regex: /setInterval\s*\([^)]*(firebase|firestore|supabase)/i,
    reason: 'Blocked cloud polling loop. Route frequent reads/writes through local SQLite + PowerSync.'
  }
];

for (const rule of blockedPatterns) {
  if (rule.regex.test(serialized)) {
    process.stdout.write(JSON.stringify({ decision: 'deny', reason: rule.reason }));
    process.exit(0);
  }
}

process.stdout.write(JSON.stringify({ decision: 'allow' }));
