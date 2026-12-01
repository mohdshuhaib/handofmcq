import { useRef, useState } from "react";
import { Trash2, CheckCircle2, Circle, Plus, Award, ImagePlus, X, Loader2 } from "lucide-react";
import { Question } from "../types";
import { LANGUAGE_META, LanguageCode } from "@/utils/quizLanguages";
import { compressImageToWebP } from "@/utils/imageCompressor";

interface Props {
  question: Question;
  index: number;
  canDelete: boolean;
  languages?: LanguageCode[];
  onChange: (updatedQuestion: Question) => void;
  onDelete: () => void;
}

export default function QuestionCard({
  question,
  index,
  canDelete,
  languages,
  onChange,
  onDelete,
}: Props) {
  const imageInputRef = useRef<HTMLInputElement>(null);
  const [isCompressingImage, setIsCompressingImage] = useState(false);
  const [imageSizeKB, setImageSizeKB] = useState<number | null>(null);

  const isMultiLang = Boolean(languages && languages.length > 0);
  const activeLangs = languages && languages.length > 0 ? languages : (["eng"] as LanguageCode[]);

  const gridColsClass =
    activeLangs.length === 1
      ? "grid-cols-1"
      : activeLangs.length === 2
      ? "grid-cols-1 md:grid-cols-2"
      : activeLangs.length === 3
      ? "grid-cols-1 md:grid-cols-3"
      : "grid-cols-1 md:grid-cols-2 xl:grid-cols-4";

  const updateText = (text: string) => onChange({ ...question, text });

  const updateTranslatedText = (lang: LanguageCode, value: string) => {
    const nextTranslations = { ...(question.translations || {}), [lang]: value };
    onChange({
      ...question,
      text: lang === activeLangs[0] ? value : question.text,
      translations: nextTranslations,
    });
  };

  const updatePoints = (points: number) => onChange({ ...question, points });

  const addOption = () => {
    onChange({
      ...question,
      options: [...question.options, { id: crypto.randomUUID(), text: "", isCorrect: false, translations: {} }],
    });
  };

  const updateOptionText = (optId: string, text: string) => {
    onChange({
      ...question,
      options: question.options.map((o) => (o.id === optId ? { ...o, text } : o)),
    });
  };

  const updateOptionTranslatedText = (optId: string, lang: LanguageCode, value: string) => {
    onChange({
      ...question,
      options: question.options.map((o) => {
        if (o.id !== optId) return o;
        const nextTranslations = { ...(o.translations || {}), [lang]: value };
        return {
          ...o,
          text: lang === activeLangs[0] ? value : o.text,
          translations: nextTranslations,
        };
      }),
    });
  };

  const removeOption = (optId: string) => {
    if (question.options.length <= 2) return;
    onChange({
      ...question,
      options: question.options.filter((o) => o.id !== optId),
    });
  };

  const setCorrectOption = (optId: string) => {
    onChange({
      ...question,
      options: question.options.map((o) => ({ ...o, isCorrect: o.id === optId })),
    });
  };

  const addStatement = () => {
    if (isMultiLang) {
      onChange({
        ...question,
        multiStatements: [...(question.multiStatements || []), {}],
      });
    } else {
      onChange({
        ...question,
        statements: [...(question.statements || []), ""],
      });
    }
  };

  const updateStatementText = (sIdx: number, text: string) => {
    const newStatements = [...(question.statements || [])];
    newStatements[sIdx] = text;
    onChange({ ...question, statements: newStatements });
  };

  const updateMultiStatementText = (sIdx: number, lang: LanguageCode, value: string) => {
    const newStatements = [...(question.multiStatements || [])];
    newStatements[sIdx] = { ...(newStatements[sIdx] || {}), [lang]: value };
    onChange({ ...question, multiStatements: newStatements });
  };

  const removeStatement = (sIdx: number) => {
    if (isMultiLang) {
      const next = [...(question.multiStatements || [])];
      next.splice(sIdx, 1);
      onChange({ ...question, multiStatements: next });
    } else {
      const next = [...(question.statements || [])];
      next.splice(sIdx, 1);
      onChange({ ...question, statements: next });
    }
  };

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setIsCompressingImage(true);
    try {
      const { dataUrl, sizeKB } = await compressImageToWebP(file);
      setImageSizeKB(sizeKB);
      onChange({ ...question, imageUrl: dataUrl });
    } catch (err) {
      alert("Could not process image. Please try another image file.");
    } finally {
      setIsCompressingImage(false);
      if (imageInputRef.current) imageInputRef.current.value = "";
    }
  };

  const removeImage = () => {
    setImageSizeKB(null);
    onChange({ ...question, imageUrl: undefined });
  };

  return (
    <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden mb-6">
      <div className="bg-slate-50 border-b border-slate-200 p-4 flex justify-between items-center gap-4">
        <span className="font-bold text-slate-700">Question {index + 1}</span>

        <div className="flex items-center gap-3">
          <div className="flex items-center bg-white border border-slate-200 rounded-lg overflow-hidden shadow-sm">
            <div className="bg-slate-100 px-3 py-1.5 border-r border-slate-200 flex items-center gap-1.5 text-slate-600">
              <Award className="w-4 h-4" />
              <span className="text-xs font-bold uppercase tracking-wider">Marks</span>
            </div>
            <input
              type="number"
              min="1"
              value={question.points || 1}
              onChange={(e) => updatePoints(parseInt(e.target.value) || 1)}
              className="w-16 px-3 py-1.5 text-sm font-bold text-slate-900 outline-none text-center focus:bg-blue-50 transition-colors"
            />
          </div>

          {canDelete && (
            <button
              type="button"
              onClick={onDelete}
              className="text-slate-400 hover:text-red-600 transition-colors p-1"
            >
              <Trash2 className="w-5 h-5" />
            </button>
          )}
        </div>
      </div>

      <div className="p-6 space-y-6 font-anek">
        {/* QUESTION INPUT(S) */}
        {isMultiLang ? (
          <div className={`grid gap-4 ${gridColsClass}`}>
            {activeLangs.map((lang, lIdx) => {
              const meta = LANGUAGE_META[lang];
              const val = question.translations?.[lang] ?? (lIdx === 0 ? question.text : "");
              return (
                <div key={lang} className="space-y-1.5">
                  <label className="flex items-center justify-between text-xs font-bold text-slate-500">
                    <span>
                      {meta.label} ({meta.short})
                    </span>
                    {lIdx === 0 && (
                      <span className="px-1.5 py-0.5 bg-indigo-50 text-indigo-600 rounded text-[10px]">
                        Default
                      </span>
                    )}
                  </label>
                  <input
                    type="text"
                    dir={meta.dir}
                    placeholder={`Question in ${meta.label}...`}
                    value={val}
                    onChange={(e) => updateTranslatedText(lang, e.target.value)}
                    className={`w-full text-base font-medium rounded-lg border border-slate-300 px-3 py-2 focus:border-blue-600 focus:ring-1 focus:ring-blue-600 outline-none placeholder:text-slate-300 ${
                      meta.dir === "rtl" ? "text-right" : "text-left"
                    }`}
                  />
                </div>
              );
            })}
          </div>
        ) : (
          <input
            type="text"
            placeholder="Type your question here..."
            value={question.text}
            onChange={(e) => updateText(e.target.value)}
            className="w-full text-lg font-medium border-b-2 border-slate-200 px-0 py-2 focus:border-blue-600 focus:ring-0 outline-none placeholder:text-slate-300"
          />
        )}

        {/* QUESTION IMAGE PREVIEW (UNDER QUESTION TEXT) */}
        {question.imageUrl && (
          <div className="relative rounded-xl border border-slate-200 bg-slate-50 p-3 flex flex-col items-center gap-2">
            <img
              src={question.imageUrl}
              alt={`Question ${index + 1} visual`}
              className="max-h-64 w-auto object-contain rounded-lg"
            />
            <div className="flex items-center gap-3 text-xs">
              <span className="px-2 py-0.5 rounded bg-emerald-100 text-emerald-800 font-bold">
                WebP {imageSizeKB ? `• ${imageSizeKB} KB` : "Optimized"}
              </span>
              <button
                type="button"
                onClick={() => imageInputRef.current?.click()}
                className="font-bold text-blue-600 hover:underline"
              >
                Change Image
              </button>
              <button
                type="button"
                onClick={removeImage}
                className="font-bold text-red-600 hover:underline flex items-center gap-0.5"
              >
                <X className="w-3.5 h-3.5" /> Remove
              </button>
            </div>
          </div>
        )}

        {/* STATEMENTS (NORMAL OR MULTILANG) */}
        {!isMultiLang && question.statements !== undefined && question.statements.length > 0 && (
          <div className="space-y-3 pl-4 border-l-2 border-indigo-200 ml-2 mt-4">
            <h4 className="text-xs font-bold text-indigo-500 uppercase tracking-widest mb-2">
              Sub-Statements
            </h4>
            {question.statements.map((stmt, sIndex) => (
              <div key={sIndex} className="flex items-center gap-3">
                <span className="text-sm font-bold text-slate-400 w-6 shrink-0">
                  {String.fromCharCode(97 + sIndex)})
                </span>
                <input
                  type="text"
                  placeholder={`Statement ${sIndex + 1}`}
                  value={stmt}
                  onChange={(e) => updateStatementText(sIndex, e.target.value)}
                  className="flex-1 rounded-lg border border-slate-200 px-4 py-2 outline-none focus:border-indigo-600 transition-colors bg-white"
                />
                <button
                  type="button"
                  onClick={() => removeStatement(sIndex)}
                  className="shrink-0 text-slate-300 hover:text-red-500 p-2"
                  title="Remove Statement"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>
        )}

        {isMultiLang &&
          question.multiStatements !== undefined &&
          question.multiStatements.length > 0 && (
            <div className="space-y-3 pl-4 border-l-2 border-indigo-200 ml-2 mt-4">
              <h4 className="text-xs font-bold text-indigo-500 uppercase tracking-widest mb-2">
                Sub-Statements
              </h4>
              {question.multiStatements.map((stmtObj, sIndex) => (
                <div key={sIndex} className="flex items-start gap-3">
                  <span className="text-sm font-bold text-slate-400 w-6 shrink-0 pt-2">
                    {String.fromCharCode(97 + sIndex)})
                  </span>
                  <div className={`flex-1 grid gap-2 ${gridColsClass}`}>
                    {activeLangs.map((lang) => {
                      const meta = LANGUAGE_META[lang];
                      return (
                        <input
                          key={lang}
                          type="text"
                          dir={meta.dir}
                          placeholder={`Statement ${sIndex + 1} (${meta.short})`}
                          value={stmtObj[lang] || ""}
                          onChange={(e) => updateMultiStatementText(sIndex, lang, e.target.value)}
                          className={`w-full rounded-lg border border-slate-200 px-3 py-2 text-sm outline-none focus:border-indigo-600 bg-white ${
                            meta.dir === "rtl" ? "text-right" : "text-left"
                          }`}
                        />
                      );
                    })}
                  </div>
                  <button
                    type="button"
                    onClick={() => removeStatement(sIndex)}
                    className="shrink-0 text-slate-300 hover:text-red-500 p-2"
                    title="Remove Statement"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>
          )}

        {/* OPTIONS */}
        <div className="space-y-3">
          {question.options.map((opt, oIndex) => (
            <div key={opt.id} className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => setCorrectOption(opt.id)}
                className={`shrink-0 ${
                  opt.isCorrect ? "text-green-500" : "text-slate-300 hover:text-slate-400"
                }`}
              >
                {opt.isCorrect ? (
                  <CheckCircle2 className="w-6 h-6" />
                ) : (
                  <Circle className="w-6 h-6" />
                )}
              </button>

              {isMultiLang ? (
                <div className={`flex-1 grid gap-2 ${gridColsClass}`}>
                  {activeLangs.map((lang, lIdx) => {
                    const meta = LANGUAGE_META[lang];
                    const val = opt.translations?.[lang] ?? (lIdx === 0 ? opt.text : "");
                    return (
                      <input
                        key={lang}
                        type="text"
                        dir={meta.dir}
                        placeholder={`Option ${oIndex + 1} (${meta.short})`}
                        value={val}
                        onChange={(e) => updateOptionTranslatedText(opt.id, lang, e.target.value)}
                        className={`w-full rounded-lg border px-3 py-2 text-sm outline-none transition-colors ${
                          opt.isCorrect
                            ? "border-green-300 bg-green-50/30 focus:border-green-500"
                            : "border-slate-200 focus:border-blue-600"
                        } ${meta.dir === "rtl" ? "text-right" : "text-left"}`}
                      />
                    );
                  })}
                </div>
              ) : (
                <input
                  type="text"
                  placeholder={`Option ${oIndex + 1}`}
                  value={opt.text}
                  onChange={(e) => updateOptionText(opt.id, e.target.value)}
                  className={`flex-1 rounded-lg border px-4 py-2 outline-none transition-colors ${
                    opt.isCorrect
                      ? "border-green-300 bg-green-50/30 focus:border-green-500"
                      : "border-slate-200 focus:border-blue-600"
                  }`}
                />
              )}

              <button
                type="button"
                onClick={() => removeOption(opt.id)}
                className="shrink-0 text-slate-300 hover:text-red-500 p-2 disabled:opacity-30 disabled:hover:text-slate-300"
                disabled={question.options.length <= 2}
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          ))}
        </div>

        <div className="flex flex-wrap gap-6 mt-4 pt-4 border-t border-slate-100">
          <input
            type="file"
            accept="image/*"
            className="hidden"
            ref={imageInputRef}
            onChange={handleImageUpload}
          />
          <button
            type="button"
            onClick={addOption}
            className="text-sm font-semibold text-blue-600 hover:text-blue-700 flex items-center gap-1 transition-colors"
          >
            <Plus className="w-4 h-4" /> Add Option
          </button>
          <button
            type="button"
            onClick={addStatement}
            className="text-sm font-semibold text-indigo-600 hover:text-indigo-700 flex items-center gap-1 transition-colors"
          >
            <Plus className="w-4 h-4" /> Add Sub-Statement (a, b, c)
          </button>
          <button
            type="button"
            disabled={isCompressingImage}
            onClick={() => imageInputRef.current?.click()}
            className="text-sm font-semibold text-emerald-600 hover:text-emerald-700 flex items-center gap-1.5 transition-colors disabled:opacity-50"
          >
            {isCompressingImage ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" /> Compressing WebP...
              </>
            ) : (
              <>
                <ImagePlus className="w-4 h-4" /> {question.imageUrl ? "Change Image" : "Add Image (Auto WebP)"}
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
