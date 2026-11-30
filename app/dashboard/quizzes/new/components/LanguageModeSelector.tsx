import { Languages, Check } from "lucide-react";
import { ALL_LANGUAGES, LANGUAGE_META, LanguageCode } from "@/utils/quizLanguages";

interface Props {
  questionMode: "normal" | "multilang";
  languages: LanguageCode[];
  onChangeMode: (mode: "normal" | "multilang") => void;
  onChangeLanguages: (langs: LanguageCode[]) => void;
}

export default function LanguageModeSelector({
  questionMode,
  languages,
  onChangeMode,
  onChangeLanguages,
}: Props) {
  const toggleLanguage = (code: LanguageCode) => {
    if (languages.includes(code)) {
      if (languages.length <= 1) return; // Keep at least 1 language selected
      onChangeLanguages(languages.filter((l) => l !== code));
    } else {
      onChangeLanguages([...languages, code]);
    }
  };

  return (
    <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 mb-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center shrink-0">
            <Languages className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-lg font-bold text-slate-900">Question Language Setup</h2>
            <p className="text-xs text-slate-500">
              Choose standard single-language or multi-language columns (Eng, Mal, Arb, Urd).
            </p>
          </div>
        </div>

        <div className="inline-flex rounded-xl bg-slate-100 p-1 shrink-0">
          <button
            type="button"
            onClick={() => onChangeMode("normal")}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all ${
              questionMode === "normal"
                ? "bg-white text-blue-600 shadow-sm"
                : "text-slate-600 hover:text-slate-900"
            }`}
          >
            Normal Questions
          </button>
          <button
            type="button"
            onClick={() => onChangeMode("multilang")}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all ${
              questionMode === "multilang"
                ? "bg-white text-indigo-600 shadow-sm"
                : "text-slate-600 hover:text-slate-900"
            }`}
          >
            Multiple Languages
          </button>
        </div>
      </div>

      {questionMode === "multilang" && (
        <div className="mt-5 pt-4 border-t border-slate-100 space-y-3">
          <p className="text-xs font-bold text-slate-600 uppercase tracking-wider">
            Select Languages (in order — first selected is Default)
          </p>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {ALL_LANGUAGES.map((code) => {
              const meta = LANGUAGE_META[code];
              const orderIndex = languages.indexOf(code);
              const isSelected = orderIndex !== -1;

              return (
                <button
                  key={code}
                  type="button"
                  onClick={() => toggleLanguage(code)}
                  className={`flex items-center justify-between p-3 rounded-xl border-2 text-left transition-all ${
                    isSelected
                      ? "border-indigo-600 bg-indigo-50/70 text-indigo-900"
                      : "border-slate-200 bg-white text-slate-600 hover:border-slate-300"
                  }`}
                >
                  <div>
                    <div className="font-bold text-sm flex items-center gap-1.5">
                      {meta.short}
                      <span className="text-[11px] font-medium text-slate-500">
                        ({meta.label})
                      </span>
                    </div>
                    <div className="text-[11px] mt-0.5 font-semibold text-indigo-600">
                      {isSelected
                        ? orderIndex === 0
                          ? "1st (Default)"
                          : `${orderIndex + 1}${orderIndex === 1 ? "nd" : orderIndex === 2 ? "rd" : "th"} Column`
                        : meta.dir === "rtl"
                        ? "RTL Support"
                        : "Click to add"}
                    </div>
                  </div>
                  <div
                    className={`w-5 h-5 rounded-md flex items-center justify-center border ${
                      isSelected
                        ? "bg-indigo-600 border-indigo-600 text-white"
                        : "border-slate-300 bg-white"
                    }`}
                  >
                    {isSelected && <Check className="w-3.5 h-3.5" />}
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
