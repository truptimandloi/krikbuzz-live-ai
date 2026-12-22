import { env } from '../config/env.js';

/**
 * Sends a text generation prompt to the Gemini REST API with strict timeout
 * and safe error handling (never logs API keys or URLs containing secrets).
 */
export const callGeminiGenerateContent = async ({
  prompt,
  model,
  apiKey = env.geminiApiKey,
  timeoutMs = env.geminiTimeoutMs,
  temperature = 0.2,
  maxOutputTokens = 160,
  fetchFn = globalThis.fetch,
}) => {
  if (!apiKey || typeof fetchFn !== 'function') {
    return null;
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
    model
  )}:generateContent?key=${encodeURIComponent(apiKey)}`;

  try {
    const response = await fetchFn(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [{ parts: [{ text: prompt }] }],
        generationConfig: {
          temperature,
          maxOutputTokens,
        },
      }),
      signal: controller.signal,
    });

    if (!response.ok) {
      return null;
    }

    const payload = await response.json();
    const text = payload?.candidates?.[0]?.content?.parts?.[0]?.text;
    if (typeof text !== 'string' || text.trim().length === 0) {
      return null;
    }

    return text.trim();
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
};
