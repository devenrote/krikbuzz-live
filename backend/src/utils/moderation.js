// Fast local abuse / profanity / threat / hate-speech detector.
// Normalizes leetspeak and repeated characters to resist simple bypasses.

const ABUSIVE_PATTERNS = [
  /\bf+u+c+k+\w*/i,
  /\bf[\s*_\-.]{1,4}(?:c?k|ing|ed)/i,
  /\bs+h+i+t+\w*/i,
  /\bs[\s*_\-.]{1,3}t\b/i,
  /\bb+i+t+c+h+\w*/i,
  /\bb[\s*_\-.]{1,2}t?ch\b/i,
  /\ba+s+s+h+o+l+e+\w*/i,
  /\bb+a+s+t+a+r+d+\w*/i,
  /\bd+i+c+k+h+e+a+d+\w*/i,
  /\bm+o+t+h+e+r+f+u+c+k+\w*/i,
  /\bc+u+n+t+\w*/i,
  /\bs+l+u+t+\w*/i,
  /\bw+h+o+r+e+\w*/i,
  /\bn+i+g+g+\w*/i,
  /\bf+a+g+g+o+t+\w*/i,
  /\br+e+t+a+r+d+\w*/i,
  /\bi+d+i+o+t+\b/i,
  /\bm+o+r+o+n+\b/i,
  /\bl+o+s+e+r+\b/i,
  /\bs+t+u+p+i+d+\b/i,
  /\bg+a+r+b+a+g+e+\s+(player|team|human)/i,
  /\bkill\s+(yourself|him|her|them|you)\b/i,
  /\bi\s+(will|am\s+going\s+to)\s+(kill|hurt|destroy)\s+you\b/i,
  /\bgo\s+die\b/i,
  /\bdie\s+in\s+a\s+hole\b/i,
  /\bchutiya\w*/i,
  /\bmadarchod\w*/i,
  /\bbhenchod\w*/i,
  /\bharami\w*/i,
  /\bkamina\w*/i,
  /\bbhosd\w*/i,
];

function normalizeText(text) {
  return String(text || '')
    .toLowerCase()
    .replace(/0/g, 'o')
    .replace(/1/g, 'i')
    .replace(/3/g, 'e')
    .replace(/4/g, 'a')
    .replace(/5/g, 's')
    .replace(/7/g, 't')
    .replace(/@/g, 'a')
    .replace(/\$/g, 's')
    .replace(/!+/g, 'i')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function checkLocalAbuse(text) {
  const raw = String(text || '');
  const normalized = normalizeText(raw);

  for (const pattern of ABUSIVE_PATTERNS) {
    if (pattern.test(raw) || pattern.test(normalized)) {
      return {
        isAbusive: true,
        reason: 'Message contains abusive, harassing, or profane language.',
        source: 'LOCAL',
      };
    }
  }

  return { isAbusive: false, reason: null, source: 'LOCAL' };
}
