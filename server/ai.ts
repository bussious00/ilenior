import { GoogleGenAI, ThinkingLevel, Type, type Schema } from '@google/genai';

const PRIMARY_MODEL = 'gemini-4-hydrogen';
const FALLBACK_MODEL = 'gemini-3.1-flash-lite';
const PUBLIC_API_FALLBACK_MODEL = 'gemini-2.5-flash';
const MAX_ATTEMPTS_PER_MODEL = 3;

export class AiServiceError extends Error {
  statusCode: number;

  constructor(message: string, statusCode = 500) {
    super(message);
    this.name = 'AiServiceError';
    this.statusCode = statusCode;
  }
}

export function resolveGeminiApiKey(): string {
  const candidates = [
    process.env.GEMINI_API_KEY,
    process.env.GOOGLE_GENERATIVE_AI_API_KEY,
    process.env.GOOGLE_API_KEY,
    process.env.GOOGLE_AI_API_KEY,
    process.env.GEMINI_KEY,
    process.env.API_KEY,
    process.env.GENAI_API_KEY,
    process.env.VITE_GEMINI_API_KEY,
    process.env.NEXT_PUBLIC_GEMINI_API_KEY,
  ];
  for (const raw of candidates) {
    if (!raw) continue;
    const cleaned = raw.trim().replace(/^["']|["']$/g, '').trim();
    if (cleaned && cleaned !== 'MY_GEMINI_API_KEY') {
      return cleaned;
    }
  }
  return '';
}

function getAiClient(): GoogleGenAI {
  const apiKey = resolveGeminiApiKey();
  if (!apiKey) {
    throw new AiServiceError(
      'API key Gemini belum terbaca di environment server. Tambahkan GEMINI_API_KEY atau GOOGLE_GENERATIVE_AI_API_KEY di Settings > Secrets (AI Studio) atau Environment Variables Vercel lalu redeploy.',
      503
    );
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function extractErrorMeta(err: unknown): { status: number | null; text: string } {
  if (!err) return { status: null, text: '' };
  const record = err as Record<string, unknown>;
  const rawMessage = typeof record.message === 'string' ? record.message : String(err);
  let status: number | null =
    typeof record.status === 'number'
      ? record.status
      : typeof record.statusCode === 'number'
        ? record.statusCode
        : typeof record.code === 'number'
          ? record.code
          : null;

  let text = rawMessage;
  if (rawMessage.trim().startsWith('{')) {
    try {
      const parsed = JSON.parse(rawMessage) as {
        error?: { code?: number; status?: string; message?: string };
        code?: number;
        status?: string;
        message?: string;
      };
      const nested = parsed.error ?? parsed;
      if (typeof nested.code === 'number' && !status) {
        status = nested.code;
      }
      text = `${nested.status ?? ''} ${nested.message ?? ''}`.trim();
    } catch {
      // Keep raw message for internal classification only
    }
  }

  return { status, text: text.toLowerCase() };
}

function isRetryableError(err: unknown): boolean {
  const { status, text } = extractErrorMeta(err);
  if (status !== null && [429, 500, 502, 503, 504].includes(status)) {
    return true;
  }
  return (
    text.includes('503') ||
    text.includes('429') ||
    text.includes('unavailable') ||
    text.includes('high demand') ||
    text.includes('overloaded') ||
    text.includes('resource_exhausted') ||
    text.includes('rate limit') ||
    text.includes('temporarily') ||
    text.includes('fetch failed') ||
    text.includes('econnreset') ||
    text.includes('etimedout')
  );
}

export function normalizeAiError(err: unknown): AiServiceError {
  if (err instanceof AiServiceError) return err;
  const { status, text } = extractErrorMeta(err);

  if (
    status === 503 ||
    status === 429 ||
    text.includes('503') ||
    text.includes('429') ||
    text.includes('unavailable') ||
    text.includes('high demand') ||
    text.includes('overloaded') ||
    text.includes('resource_exhausted')
  ) {
    return new AiServiceError(
      'Server AI sedang padat, silakan klik ulang dalam beberapa detik.',
      503
    );
  }

  if (
    status === 401 ||
    status === 403 ||
    text.includes('api_key_invalid') ||
    text.includes('permission_denied') ||
    text.includes('api key')
  ) {
    if (!resolveGeminiApiKey()) {
      return new AiServiceError(
        'API key Gemini belum terbaca di environment server. Tambahkan GEMINI_API_KEY atau GOOGLE_GENERATIVE_AI_API_KEY di Settings > Secrets (AI Studio) atau Environment Variables Vercel lalu redeploy.',
        503
      );
    }
    return new AiServiceError(
      'Permintaan ke layanan AI ditolak. Pastikan nilai GEMINI_API_KEY / GOOGLE_GENERATIVE_AI_API_KEY valid, aktif, dan memiliki kuota.',
      503
    );
  }

  if (
    text.includes('fetch failed') ||
    text.includes('network') ||
    text.includes('etimedout') ||
    text.includes('econnreset') ||
    text.includes('abort')
  ) {
    return new AiServiceError(
      'Koneksi ke server AI terganggu sementara, silakan klik ulang.',
      503
    );
  }

  return new AiServiceError(
    'Permintaan AI belum dapat diproses saat ini. Silakan klik ulang dalam beberapa detik.',
    500
  );
}

function parseCleanJson<T>(rawText: string | undefined): T {
  const cleaned = (rawText ?? '{}')
    .trim()
    .replace(/^```json\s*/i, '')
    .replace(/^```\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();
  return JSON.parse(cleaned) as T;
}

async function generateJsonWithRetry<T>(params: {
  contents: string;
  systemInstruction: string;
  responseSchema: Schema;
  thinkingLevel?: ThinkingLevel;
  fallbackTemperature?: number;
  seed?: number;
}): Promise<T> {
  const ai = getAiClient();
  const modelsToTry = [PRIMARY_MODEL, FALLBACK_MODEL, PUBLIC_API_FALLBACK_MODEL];
  let lastError: unknown = null;

  for (const model of modelsToTry) {
    for (let attempt = 1; attempt <= MAX_ATTEMPTS_PER_MODEL; attempt++) {
      try {
        const isPrimary = model === PRIMARY_MODEL;
        const response = await ai.models.generateContent({
          model,
          contents: params.contents,
          config: {
            systemInstruction: params.systemInstruction,
            responseMimeType: 'application/json',
            responseSchema: params.responseSchema,
            ...(isPrimary
              ? {
                  thinkingConfig: {
                    thinkingLevel: params.thinkingLevel ?? ThinkingLevel.LOW,
                  },
                  seed: params.seed ?? 42,
                }
              : {
                  temperature: params.fallbackTemperature ?? 0.15,
                }),
          },
        });

        return parseCleanJson<T>(response.text);
      } catch (err) {
        lastError = err;
        const { status, text } = extractErrorMeta(err);

        if (status === 401 || text.includes('api_key_invalid') || text.includes('api key not valid')) {
          throw normalizeAiError(err);
        }

        if (status === 404 || status === 400 || status === 403) {
          break;
        }

        const retryable = isRetryableError(err);
        if (!retryable) {
          break;
        }

        if (attempt < MAX_ATTEMPTS_PER_MODEL) {
          const delayMs = attempt === 1 ? 1100 : 1800;
          await sleep(delayMs);
        }
      }
    }
  }

  throw normalizeAiError(lastError);
}

const DEEPL_LANG_MAP: Record<string, string> = {
  English: 'EN',
  Indonesian: 'ID',
  Japanese: 'JA',
  Korean: 'KO',
  Russian: 'RU',
  French: 'FR',
  Italian: 'IT',
  German: 'DE',
  Spanish: 'ES',
};

async function tryDeepLTranslate(params: {
  text: string;
  sourceLang: string;
  targetLang: string;
}): Promise<{ text: string; detectedSourceLang?: string } | null> {
  const apiKey = process.env.DEEPL_API_KEY?.trim();
  const targetCode = DEEPL_LANG_MAP[params.targetLang];
  if (!apiKey || !targetCode) return null;

  const endpoint = apiKey.endsWith(':fx')
    ? 'https://api-free.deepl.com/v2/translate'
    : 'https://api.deepl.com/v2/translate';

  const sourceCode =
    params.sourceLang && params.sourceLang !== 'Auto-detect'
      ? DEEPL_LANG_MAP[params.sourceLang]
      : undefined;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 6000);
  try {
    const res = await fetch(endpoint, {
      method: 'POST',
      signal: controller.signal,
      headers: {
        Authorization: `DeepL-Auth-Key ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        text: [params.text],
        target_lang: targetCode,
        ...(sourceCode ? { source_lang: sourceCode } : {}),
      }),
    });
    if (!res.ok) return null;
    const data = (await res.json()) as {
      translations?: Array<{ text?: string; detected_source_language?: string }>;
    };
    const first = data.translations?.[0];
    if (!first?.text) return null;
    return {
      text: first.text,
      detectedSourceLang: first.detected_source_language,
    };
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

export interface TranslationResult {
  primaryTranslation: string;
  literaryVariant: string;
  alternativePhrasings: string[];
  detectedSourceLanguage: string;
  grammarAndDictionNotes: string;
}

export async function translateWording(params: {
  text: string;
  sourceLang: string;
  targetLang: string;
  register: string;
}): Promise<TranslationResult> {
  const deeplDraft = await tryDeepLTranslate({
    text: params.text,
    sourceLang: params.sourceLang,
    targetLang: params.targetLang,
  });

  if (deeplDraft?.text && !resolveGeminiApiKey()) {
    return {
      primaryTranslation: deeplDraft.text,
      literaryVariant: deeplDraft.text,
      alternativePhrasings: [deeplDraft.text],
      detectedSourceLanguage: deeplDraft.detectedSourceLang || params.sourceLang || 'Auto-detected',
      grammarAndDictionNotes:
        'Diterjemahkan langsung via DeepL neural baseline (Gemini API key tidak tersedia di server untuk variasi literer tambahan).',
    };
  }

  const referenceBlock = deeplDraft
    ? `\nDeepL neural baseline translation (verify nuance and emotional fidelity):\n"""\n${deeplDraft.text}\n"""\n`
    : '';

  const result = await generateJsonWithRetry<TranslationResult>({
    thinkingLevel: ThinkingLevel.LOW,
    fallbackTemperature: 0.15,
    seed: 42,
    systemInstruction:
      'You are a precision literary translator for ilenior wording studio. Preserve exact core meaning, emotional subtext, and grammatical integrity with minimal creative drift. Pay special attention to Japanese (particles, keigo vs plain register), Korean (honorifics / jondaetmal vs banmal), Russian (cases, aspect, poetic diction), Latin/European idioms, and code-switched / mix-language texts so idioms and tone are never mistranslated. Also provide 2-3 broad alternative phrasings in the target language across slightly different cadences while staying faithful to the original meaning, plus concise grammar/context notes. Return strictly valid JSON matching the schema.',
    contents: `Translate the following text accurately and faithfully.
Source language: ${params.sourceLang}
Target language: ${params.targetLang}
Desired register / tone: ${params.register}${referenceBlock}
Text to translate:
"""
${params.text}
"""`,
    responseSchema: {
      type: Type.OBJECT,
      properties: {
        primaryTranslation: {
          type: Type.STRING,
          description:
            'Accurate, faithful translation preserving original meaning, emotional nuance, and line breaks.',
        },
        literaryVariant: {
          type: Type.STRING,
          description:
            'Slightly elevated editorial/poetic variant that still preserves exact core meaning.',
        },
        alternativePhrasings: {
          type: Type.ARRAY,
          description:
            '2 to 3 faithful alternative phrasings offering wider tonal range (concise, lyrical, understated) without altering meaning.',
          items: { type: Type.STRING },
        },
        detectedSourceLanguage: {
          type: Type.STRING,
          description:
            'Detected source language (including Mix language note if multiple languages appear).',
        },
        grammarAndDictionNotes: {
          type: Type.STRING,
          description:
            'Short practical notes on word context, nuance, particles/honorifics/case (for JA/KO/RU/mix language) to prevent misinterpretation.',
        },
      },
      required: [
        'primaryTranslation',
        'literaryVariant',
        'alternativePhrasings',
        'detectedSourceLanguage',
        'grammarAndDictionNotes',
      ],
    },
  });

  if (deeplDraft?.text && params.register === 'Literary & faithful') {
    return {
      ...result,
      primaryTranslation: result.primaryTranslation || deeplDraft.text,
    };
  }
  return result;
}

export interface ParaphraseResult {
  paraphrasedText: string;
  alternateDraft: string;
  thesaurusSuggestions: Array<{
    original: string;
    replacement: string;
    nuance: string;
  }>;
}

function applyDeterministicWritingStyle(text: string, writingStyle: string): string {
  if (!text) return text;
  if (writingStyle === 'UPPERCASE') {
    return text.toUpperCase();
  }
  if (writingStyle === 'lowercase') {
    return text.toLowerCase();
  }
  if (writingStyle === 'Sentence case') {
    const lowered = text.toLowerCase();
    return lowered
      .replace(
        /(^\s*|[.!?]\s+|\n\s*)([a-z\u00C0-\u024F\u0400-\u04FF])/g,
        (_, prefix: string, ch: string) => `${prefix}${ch.toUpperCase()}`
      )
      .replace(/\bi\b/g, 'I')
      .replace(/\bi'([a-z]+)/g, "I'$1");
  }
  return text;
}

export async function paraphraseWording(params: {
  text: string;
  mode: string;
  pov?: string;
  writingStyle?: string;
  language: string;
}): Promise<ParaphraseResult> {
  const pov = params.pov || 'Keep original POV';
  const writingStyle = params.writingStyle || 'Preserve natural';

  const result = await generateJsonWithRetry<ParaphraseResult>({
    thinkingLevel: ThinkingLevel.LOW,
    fallbackTemperature: 0.2,
    seed: 42,
    systemInstruction:
      'CRITICAL SYSTEM RULE: Never change the core meaning of the original text. Every fact, emotion, relationship, and intent in the source text must stay 100% intact. You are a master editorial copywriter and lexicographer for ilenior. Apply the requested Point of View (1st person, 2nd person, 3rd person, or keep original) consistently across EVERY sentence, pronoun, and verb conjugation without mixing POVs. Apply the requested Writing Style casing consistently across the entire text. Provide a broad, rich set of 8 to 14 accurate thesaurus, obscure, or Shakespearean replacement suggestions with clear definitions and thematic nuance notes so the admin has wide vocabulary options while verifying exact meaning fidelity.',
    contents: `Paraphrase and refine the following text strictly following all studio constraints.
Mode: ${params.mode}
Point of View (POV): ${pov}
Writing Style / Casing: ${writingStyle}
Output language: ${params.language}

Source text:
"""
${params.text}
"""`,
    responseSchema: {
      type: Type.OBJECT,
      properties: {
        paraphrasedText: {
          type: Type.STRING,
          description:
            'Primary rewritten text preserving exact core meaning, consistent POV, and requested writing style.',
        },
        alternateDraft: {
          type: Type.STRING,
          description:
            'A second stylistic variation with distinct editorial cadence while keeping core meaning, POV, and writing style consistent.',
        },
        thesaurusSuggestions: {
          type: Type.ARRAY,
          description:
            '8 to 14 replacement word/phrase suggestions covering broad lexical registers with clear definitions and thematic fit.',
          items: {
            type: Type.OBJECT,
            properties: {
              original: { type: Type.STRING, description: 'Original word or simple phrase.' },
              replacement: {
                type: Type.STRING,
                description: 'Suggested thesaurus, obscure, or Shakespearean replacement.',
              },
              nuance: {
                type: Type.STRING,
                description: 'Concise definition/meaning + note on thematic accuracy.',
              },
            },
            required: ['original', 'replacement', 'nuance'],
          },
        },
      },
      required: ['paraphrasedText', 'alternateDraft', 'thesaurusSuggestions'],
    },
  });

  return {
    ...result,
    paraphrasedText: applyDeterministicWritingStyle(result.paraphrasedText, writingStyle),
    alternateDraft: applyDeterministicWritingStyle(result.alternateDraft, writingStyle),
  };
}

export interface ConceptExplorationResult {
  conceptTitle: string;
  aestheticDirection: string;
  colorPalette: Array<{ name: string; hex: string }>;
  typographyDirection: string;
  historicalAndStoicAngles: string[];
  curatedDictionBank: Array<{ word: string; meaning: string }>;
  sources?: Array<{ title: string; uri: string }>;
}

async function runGroundedConceptResearch(params: {
  themeInput: string;
  accountType: string;
  language: string;
}): Promise<{
  notes: string;
  sources: Array<{ title: string; uri: string }>;
}> {
  const ai = getAiClient();
  const modelsToTry = [PRIMARY_MODEL, FALLBACK_MODEL, PUBLIC_API_FALLBACK_MODEL];

  for (const model of modelsToTry) {
    try {
      const response = await ai.models.generateContent({
        model,
        contents: `Conduct a broad, accurate editorial, historical, philosophical (Stoic), etymological, and aesthetic research brief on:
Theme/keywords: ${params.themeInput}
Account/context: ${params.accountType}
Language focus: ${params.language}

Cover:
1. Authentic historical context, art/literary movements, architecture, or real cultural references related to the keywords.
2. Stoic or classical philosophical concepts and Latin/Greek/obscure etymologies tied to this motif.
3. Typography, print ephemera, color associations, and broad rare vocabulary.`,
        config: {
          tools: [{ googleSearch: {} }],
        },
      });

      const chunks = response.candidates?.[0]?.groundingMetadata?.groundingChunks;
      const seen = new Set<string>();
      const sources: Array<{ title: string; uri: string }> = [];
      if (Array.isArray(chunks)) {
        for (const chunk of chunks) {
          const web = (chunk as { web?: { uri?: string; title?: string } }).web;
          if (web?.uri && !seen.has(web.uri)) {
            seen.add(web.uri);
            sources.push({
              title: web.title?.trim() || web.uri,
              uri: web.uri,
            });
          }
        }
      }

      if (response.text?.trim()) {
        return {
          notes: response.text.trim(),
          sources: sources.slice(0, 6),
        };
      }
    } catch (err) {
      const { status, text } = extractErrorMeta(err);
      if (status === 401 || text.includes('api_key_invalid') || text.includes('api key not valid')) {
        throw normalizeAiError(err);
      }
      // If search grounding fails on this model or is unsupported, try next or fall back cleanly
    }
  }

  return { notes: '', sources: [] };
}

export async function exploreConcept(params: {
  themeInput: string;
  accountType: string;
  language: string;
}): Promise<ConceptExplorationResult> {
  const grounded = await runGroundedConceptResearch(params).catch(() => ({
    notes: '',
    sources: [] as Array<{ title: string; uri: string }>,
  }));

  const researchContext = grounded.notes
    ? `\n\nVerified web-grounded research notes (incorporate accurate historical, literary, and lexical findings without inventing facts):\n"""\n${grounded.notes.slice(0, 4500)}\n"""`
    : '';

  const result = await generateJsonWithRetry<ConceptExplorationResult>({
    thinkingLevel: ThinkingLevel.MEDIUM,
    fallbackTemperature: 0.3,
    seed: 42,
    systemInstruction:
      'You are the lead literary & aesthetic research director for ilenior wording studio. Produce a broad, accurate, immediately actionable creative dossier containing: (a) core aesthetic concept, authentic historical/literary background, and Stoic/philosophical angles (4 to 6 concrete points); (b) typography mood, casing, spacing, visual motif rhythm + 4 to 6 harmonious color palette hex swatches; and (c) a broad curated bank of 10 to 14 relevant obscure, archaic, or elevated thesaurus words complete with accurate definitions and etymology/usage notes. Never output filler or mention AI.',
    contents: `Explore an editorial concept, aesthetic direction, typography mood, historical/Stoic angles, and broad curated obscure diction bank for a wording commission.
Theme / Reference keywords: ${params.themeInput}
Account type: ${params.accountType}
Preferred language: ${params.language}${researchContext}`,
    responseSchema: {
      type: Type.OBJECT,
      properties: {
        conceptTitle: { type: Type.STRING },
        aestheticDirection: {
          type: Type.STRING,
          description:
            'Comprehensive aesthetic direction, sensory atmosphere, and narrative framing ready for wording.',
        },
        colorPalette: {
          type: Type.ARRAY,
          description: '4 to 6 harmonious hex swatches.',
          items: {
            type: Type.OBJECT,
            properties: {
              name: { type: Type.STRING },
              hex: { type: Type.STRING },
            },
            required: ['name', 'hex'],
          },
        },
        typographyDirection: {
          type: Type.STRING,
          description: 'Typography mood, casing style, pairing references, and minimal ornament rhythm.',
        },
        historicalAndStoicAngles: {
          type: Type.ARRAY,
          description: '4 to 6 concrete, factually accurate historical references and Stoic philosophical angles.',
          items: { type: Type.STRING },
        },
        curatedDictionBank: {
          type: Type.ARRAY,
          description: '10 to 14 obscure, archaic, or elevated thesaurus words complete with accurate definitions.',
          items: {
            type: Type.OBJECT,
            properties: {
              word: { type: Type.STRING },
              meaning: { type: Type.STRING },
            },
            required: ['word', 'meaning'],
          },
        },
      },
      required: [
        'conceptTitle',
        'aestheticDirection',
        'colorPalette',
        'typographyDirection',
        'historicalAndStoicAngles',
        'curatedDictionBank',
      ],
    },
  });

  return {
    ...result,
    sources: grounded.sources,
  };
}
