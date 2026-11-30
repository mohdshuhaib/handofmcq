import { useRef } from "react";
import { UploadCloud, Download } from "lucide-react";
import * as XLSX from "xlsx";
import { Question, Option } from "../types";
import { LanguageCode } from "@/utils/quizLanguages";

interface Props {
  languages?: LanguageCode[];
  onImport: (questions: Question[]) => void;
  onError: (msg: string) => void;
}

export default function BulkUploadTools({ languages, onImport, onError }: Props) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const isMultiLang = Boolean(languages && languages.length > 0);
  const activeLangs = languages && languages.length > 0 ? languages : (["eng"] as LanguageCode[]);

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (evt) => {
      try {
        const bstr = evt.target?.result;
        const wb = XLSX.read(bstr, { type: "binary" });
        const wsname = wb.SheetNames[0];
        const ws = wb.Sheets[wsname];
        const data = XLSX.utils.sheet_to_json(ws, { header: 1 }) as any[][];

        const importedQuestions: Question[] = [];

        if (isMultiLang && data.length > 1) {
          const headers = (data[0] || []).map((h) => String(h || "").trim().toLowerCase());

          const findCol = (prefix: string, lang: LanguageCode) =>
            headers.findIndex(
              (h) => h === `${prefix} (${lang})` || h === `${prefix}(${lang})`
            );

          const marksCol = headers.findIndex((h) => h.startsWith("marks"));

          for (let i = 1; i < data.length; i++) {
            const row = data[i];
            if (!row || row.every((cell) => !cell)) continue;

            const qTranslations: Partial<Record<LanguageCode, string>> = {};
            activeLangs.forEach((lang) => {
              const col = findCol("question", lang);
              if (col !== -1 && row[col] !== undefined) {
                qTranslations[lang] = String(row[col] || "").trim();
              }
            });

            const primaryQText = qTranslations[activeLangs[0]] || "";
            if (!primaryQText && Object.values(qTranslations).every((v) => !v)) continue;

            // Build options: "correct" + "option1", "option2", "option3"
            const slotPrefixes = ["correct", "option1", "option2", "option3"];
            const options: Option[] = [];

            slotPrefixes.forEach((slotPrefix, slotIdx) => {
              const optTrans: Partial<Record<LanguageCode, string>> = {};
              let hasAnyText = false;

              activeLangs.forEach((lang) => {
                const col = findCol(slotPrefix, lang);
                if (col !== -1 && row[col] !== undefined) {
                  const val = String(row[col] || "").trim();
                  if (val) hasAnyText = true;
                  optTrans[lang] = val;
                }
              });

              if (hasAnyText) {
                options.push({
                  id: crypto.randomUUID(),
                  text: optTrans[activeLangs[0]] || Object.values(optTrans).find(Boolean) || "",
                  isCorrect: slotIdx === 0,
                  translations: optTrans,
                });
              }
            });

            if (options.length < 2) continue;

            // Shuffle options
            for (let j = options.length - 1; j > 0; j--) {
              const k = Math.floor(Math.random() * (j + 1));
              [options[j], options[k]] = [options[k], options[j]];
            }

            const pointsValue =
              marksCol !== -1 ? parseInt(String(row[marksCol])) || 1 : 1;

            importedQuestions.push({
              id: crypto.randomUUID(),
              text: primaryQText,
              translations: qTranslations,
              points: pointsValue,
              options,
            });
          }
        } else {
          // Normal Single-Language Import
          for (let i = 1; i < data.length; i++) {
            const row = data[i];
            if (!row || !row[0]) continue;

            const questionText = String(row[0] || "").trim();
            const rawOptions = [row[1], row[2], row[3], row[4]].filter(Boolean);

            if (rawOptions.length < 2) continue;

            const options = rawOptions.map((optText, idx) => ({
              id: crypto.randomUUID(),
              text: String(optText).trim(),
              isCorrect: idx === 0,
            }));

            for (let j = options.length - 1; j > 0; j--) {
              const k = Math.floor(Math.random() * (j + 1));
              [options[j], options[k]] = [options[k], options[j]];
            }

            const pointsValue = parseInt(String(row[5])) || 1;

            importedQuestions.push({
              id: crypto.randomUUID(),
              text: questionText,
              points: pointsValue,
              options,
            });
          }
        }

        if (importedQuestions.length > 0) {
          onImport(importedQuestions);
          onError("");
        } else {
          onError("Could not find valid questions. Please ensure you are using the correct template format.");
        }
      } catch (err) {
        onError("Error parsing the file. Please upload a valid .xlsx or .csv file.");
      }

      if (fileInputRef.current) fileInputRef.current.value = "";
    };
    reader.readAsBinaryString(file);
  };

  const downloadTemplate = () => {
    const wb = XLSX.utils.book_new();

    if (isMultiLang) {
      const headers: string[] = [];
      const sampleRow: string[] = [];

      // question (lang)
      activeLangs.forEach((lang) => {
        headers.push(`question (${lang})`);
        sampleRow.push(lang === "eng" ? "What is the capital of France?" : `Question (${lang})`);
      });

      // correct (lang)
      activeLangs.forEach((lang) => {
        headers.push(`correct (${lang})`);
        sampleRow.push(lang === "eng" ? "Paris" : `Correct (${lang})`);
      });

      // option1..3 (lang)
      [1, 2, 3].forEach((optNum) => {
        activeLangs.forEach((lang) => {
          headers.push(`option${optNum} (${lang})`);
          sampleRow.push(lang === "eng" ? `Wrong Option ${optNum}` : `Option${optNum} (${lang})`);
        });
      });

      headers.push("marks (optional)");
      sampleRow.push("1");

      const ws = XLSX.utils.aoa_to_sheet([headers, sampleRow]);
      ws["!cols"] = headers.map((h) => ({ wch: h.startsWith("question") ? 35 : 20 }));
      XLSX.utils.book_append_sheet(wb, ws, "MultiLang Template");
      XLSX.writeFile(wb, `MCQ_MultiLang_${activeLangs.join("_")}_Template.xlsx`);
    } else {
      const ws = XLSX.utils.aoa_to_sheet([
        ["Question", "Correct Option", "Wrong Option 1", "Wrong Option 2", "Wrong Option 3", "Marks (Optional)"],
        ["What is the capital of France?", "Paris", "London", "Berlin", "Madrid", "1"],
        ["Which planet is known as the Red Planet?", "Mars", "Earth", "Jupiter", "Venus", "2"],
      ]);
      ws["!cols"] = [{ wch: 40 }, { wch: 20 }, { wch: 20 }, { wch: 20 }, { wch: 20 }, { wch: 15 }];
      XLSX.utils.book_append_sheet(wb, ws, "Template");
      XLSX.writeFile(wb, "MCQ_Template.xlsx");
    }
  };

  return (
    <div className="flex flex-col sm:flex-row gap-4 mb-6">
      <input
        type="file"
        accept=".xlsx, .xls, .csv"
        className="hidden"
        ref={fileInputRef}
        onChange={handleFileUpload}
      />
      <button
        type="button"
        onClick={() => fileInputRef.current?.click()}
        className="flex-1 py-4 border-2 border-dashed border-blue-300 bg-blue-50 rounded-2xl text-blue-700 font-semibold hover:bg-blue-100 transition-all flex items-center justify-center gap-2"
      >
        <UploadCloud className="w-5 h-5" /> Bulk Upload Excel/CSV
        {isMultiLang && (
          <span className="text-xs bg-blue-200/70 px-2 py-0.5 rounded-full">
            {activeLangs.join(" + ").toUpperCase()}
          </span>
        )}
      </button>

      <button
        type="button"
        onClick={downloadTemplate}
        className="sm:w-auto px-6 py-4 border border-slate-200 bg-white rounded-2xl text-slate-600 font-semibold hover:bg-slate-50 transition-all flex items-center justify-center gap-2 shadow-sm"
      >
        <Download className="w-5 h-5" /> Download Template
      </button>
    </div>
  );
}
