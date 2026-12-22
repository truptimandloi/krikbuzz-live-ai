import { env } from '../config/env.js';

const MODERATION_TIMEOUT_MS = 3000;

const LEET_MAP = Object.freeze({
  '0': 'o',
  '1': 'i',
  '3': 'e',
  '4': 'a',
  '5': 's',
  '7': 't',
  '@': 'a',
  $: 's',
});

// Baseline deterministic filter catches severe abuse/profanity/threats without external calls
const ABUSIVE_PATTERNS = Object.freeze([
  { reason: 'Profanity or abusive language detected.', pattern: /\b(fuck|fucker|fucking|motherfucker|shithead|bullshit|asshole|bitch|bastard|cunt|dickhead|slut|whore)\b/i },
  { reason: 'Harassment or threat detected.', pattern: /\b(kill yourself|kys|go die|i will kill you|threaten to kill)\b/i },
  { reason: 'Hate speech or slur detected.', pattern: /\b(nigger|faggot|retard|chink|kike|spic)\b/i },
  { reason: 'Severe insult detected.', pattern: /\b(you are pathetic|you are trash|you are worthless|shut the fuck up|stfu)\b/i },
]);

const normalizeForModeration = (text) => {
  const lowered = text.toLowerCase();
  const deLeeted = lowered.replace(/[013457@$]/g, (char) => LEET_MAP[char] || char);
  // Collapse obfuscated separators between letters (e.g., "f*u*c*k", "f.u.c.k")
  const dePunctuated = deLeeted.replace(/([a-z])[*._\-]+(?=[a-z])/g, '$1');
  // Collapse repeated characters (e.g., "fuuuuck" -> "fuuck")
  const squashed = dePunctuated.replace(/([a-z])\1{2,}/g, '$1$1');
  return squashed;
};

export const runBaselineModeration = (message) => {
  const candidates = [message, normalizeForModeration(message)];

  for (const candidate of candidates) {
    for (const rule of ABUSIVE_PATTERNS) {
      if (rule.pattern.test(candidate)) {
        return {
          allowed: false,
          source: 'baseline',
          reason: rule.reason,
        };
      }
    }
  }

  return {
    allowed: true,
    source: 'baseline',
    reason: null,
  };
};

const parseGeminiModerationJson = (rawText) => {
  if (typeof rawText !== 'string') {
    return null;
  }

  const trimmed = rawText
    .replace(/^```json\s*/i, '')
    .replace(/^```\s*/i, '')
    .replace(/```\s*$/i, '')
    .trim();

  try {
    const parsed = JSON.parse(trimmed);
    if (typeof parsed.abusive === 'boolean') {
      return {
        allowed: !parsed.abusive,
        source: 'gemini',
        reason: parsed.abusive
          ? String(parsed.reason || 'Message flagged as abusive by AI moderation.')
          : null,
      };
    }
  } catch {
    return null;
  }

  return null;
};

export const runGeminiModeration = async (message, options = {}) => {
  const apiKey = options.apiKey ?? env.geminiApiKey;
  const model = options.model ?? env.geminiModerationModel;
  const fetchFn = options.fetchFn ?? globalThis.fetch;

  if (!apiKey || typeof fetchFn !== 'function') {
    return null;
  }

  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
    model
  )}:generateContent?key=${encodeURIComponent(apiKey)}`;

  const prompt = [
    'You are a strict real-time sports chat moderation classifier.',
    'Classify whether the following cricket fan chat message contains hate speech, slurs, harassment, threats, sexual abuse, or severe profanity.',
    'Friendly banter, cricket excitement, and normal cheering are allowed.',
    'Respond ONLY with raw JSON: {"abusive": boolean, "reason": string}.',
    `Message: ${JSON.stringify(message)}`,
  ].join('\n');

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), MODERATION_TIMEOUT_MS);

  try {
    const response = await fetchFn(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [{ parts: [{ text: prompt }] }],
        generationConfig: {
          temperature: 0,
          responseMimeType: 'application/json',
        },
      }),
      signal: controller.signal,
    });

    if (!response.ok) {
      return null;
    }

    const payload = await response.json();
    const text = payload?.candidates?.[0]?.content?.parts?.[0]?.text;
    return parseGeminiModerationJson(text);
  } catch {
    // Gracefully fall back to baseline moderation if Gemini times out or is unavailable
    return null;
  } finally {
    clearTimeout(timeout);
  }
};

let customModerator = null;

export const setCustomModerator = (fn) => {
  customModerator = fn;
};

export const moderateChatMessage = async (message) => {
  const baseline = runBaselineModeration(message);
  if (!baseline.allowed) {
    return baseline;
  }

  if (typeof customModerator === 'function') {
    const result = await customModerator(message);
    if (result && typeof result.allowed === 'boolean') {
      return result;
    }
  }

  if (env.geminiApiKey) {
    const geminiResult = await runGeminiModeration(message);
    if (geminiResult) {
      return geminiResult;
    }
  }

  return baseline;
};
