export type LanguageCode = "eng" | "mal" | "arb" | "urd";

export const LANGUAGE_META: Record<
  LanguageCode,
  { code: LanguageCode; label: string; short: string; dir: "ltr" | "rtl" }
> = {
  eng: { code: "eng", label: "English", short: "Eng", dir: "ltr" },
  mal: { code: "mal", label: "Malayalam", short: "Mal", dir: "ltr" },
  arb: { code: "arb", label: "Arabic", short: "Arb", dir: "rtl" },
  urd: { code: "urd", label: "Urdu", short: "Urd", dir: "rtl" },
};

export const ALL_LANGUAGES: LanguageCode[] = ["eng", "mal", "arb", "urd"];

export function isRtlLanguage(lang?: string | null): boolean {
  return lang === "arb" || lang === "urd";
}

export function getLocalizedText(
  raw: string | null | undefined,
  lang?: LanguageCode | string | null,
  fallbackOrder: LanguageCode[] = ALL_LANGUAGES
): string {
  if (!raw) return "";
  try {
    if (raw.startsWith("{") && raw.includes('"_type"')) {
      const parsed = JSON.parse(raw);
      if (parsed._type === "multilang" && parsed.translations) {
        if (lang && parsed.translations[lang]) {
          return parsed.translations[lang];
        }
        for (const fb of fallbackOrder) {
          if (parsed.translations[fb]) return parsed.translations[fb];
        }
        const firstVal = Object.values(parsed.translations).find(
          (v) => typeof v === "string" && v.trim().length > 0
        );
        return (firstVal as string) || "";
      }
      if (parsed._type === "complex") {
        return parsed.text || "";
      }
    }
  } catch {
    // plain text fallback
  }
  return raw;
}

export function parseQuestionPayload(raw: string): {
  text: string;
  translations?: Partial<Record<LanguageCode, string>>;
  statements?: string[];
  multiStatements?: Partial<Record<LanguageCode, string>>[];
} {
  if (!raw) return { text: "" };
  try {
    if (raw.startsWith("{") && raw.includes('"_type"')) {
      const parsed = JSON.parse(raw);
      if (parsed._type === "multilang") {
        const translations = parsed.translations || {};
        const firstText =
          translations.eng ||
          Object.values(translations).find((v) => typeof v === "string" && v) ||
          "";
        return {
          text: String(firstText),
          translations,
          multiStatements: Array.isArray(parsed.statements) ? parsed.statements : undefined,
        };
      }
      if (parsed._type === "complex") {
        return {
          text: parsed.text || "",
          statements: Array.isArray(parsed.statements) ? parsed.statements : undefined,
        };
      }
    }
  } catch {
    // ignore
  }
  return { text: raw };
}

export function parseOptionPayload(raw: string): {
  text: string;
  translations?: Partial<Record<LanguageCode, string>>;
} {
  if (!raw) return { text: "" };
  try {
    if (raw.startsWith("{") && raw.includes('"_type"')) {
      const parsed = JSON.parse(raw);
      if (parsed._type === "multilang") {
        const translations = parsed.translations || {};
        const firstText =
          translations.eng ||
          Object.values(translations).find((v) => typeof v === "string" && v) ||
          "";
        return {
          text: String(firstText),
          translations,
        };
      }
    }
  } catch {
    // ignore
  }
  return { text: raw };
}

export function serializeQuestionPayload(
  q: {
    text: string;
    translations?: Partial<Record<LanguageCode, string>>;
    statements?: string[];
    multiStatements?: Partial<Record<LanguageCode, string>>[];
  },
  isMultiLang: boolean,
  languages: LanguageCode[]
): string {
  if (isMultiLang && languages.length > 0) {
    const translations: Partial<Record<LanguageCode, string>> = {};
    languages.forEach((code, idx) => {
      translations[code] = q.translations?.[code] ?? (idx === 0 ? q.text : "");
    });
    const payload: any = { _type: "multilang", translations };
    if (q.multiStatements && q.multiStatements.length > 0) {
      payload.statements = q.multiStatements;
    }
    return JSON.stringify(payload);
  }

  if (q.statements && q.statements.length > 0) {
    return JSON.stringify({ _type: "complex", text: q.text, statements: q.statements });
  }
  return q.text;
}

export function serializeOptionPayload(
  opt: {
    text: string;
    translations?: Partial<Record<LanguageCode, string>>;
  },
  isMultiLang: boolean,
  languages: LanguageCode[]
): string {
  if (isMultiLang && languages.length > 0) {
    const translations: Partial<Record<LanguageCode, string>> = {};
    languages.forEach((code, idx) => {
      translations[code] = opt.translations?.[code] ?? (idx === 0 ? opt.text : "");
    });
    return JSON.stringify({ _type: "multilang", translations });
  }
  return opt.text;
}
