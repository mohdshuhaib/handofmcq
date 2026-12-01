import { useState, useRef } from "react";
import { Settings2, Trash2, UserPlus, CalendarDays, X, UploadCloud, Download, Users, Plus } from "lucide-react";
import * as XLSX from "xlsx";
import { QuizState, IntroField, AllowedUser } from "../types";

interface Props {
  quiz: QuizState;
  onChange: (quiz: QuizState) => void;
  onApplyDefaultMarkToAll?: (mark: number) => void;
}

export default function QuizSettings({ quiz, onChange, onApplyDefaultMarkToAll }: Props) {
  const [newUserId, setNewUserId] = useState("");
  const [newUserName, setNewUserName] = useState("");
  const [newUserCollege, setNewUserCollege] = useState("");
  const [userUploadMsg, setUserUploadMsg] = useState("");
  const userFileRef = useRef<HTMLInputElement>(null);

  const updateField = (field: keyof QuizState, value: any) => {
    onChange({ ...quiz, [field]: value });
  };

  // FIX: Safely translate the absolute ISO database string back into local browser time for the input
  const formatForInput = (isoString: string | null) => {
    if (!isoString) return "";
    const date = new Date(isoString);
    if (isNaN(date.getTime())) return "";

    // Shift the time by the user's local timezone offset so we get the exact local numbers
    const offset = date.getTimezoneOffset();
    const localDate = new Date(date.getTime() - (offset * 60 * 1000));
    return localDate.toISOString().slice(0, 16); // Outputs exact YYYY-MM-DDThh:mm
  };

  return (
    <div className="space-y-6 mb-8">
      {/* --- GENERAL SETTINGS CARD --- */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6">
        <div className="flex items-center gap-2 mb-4 border-b border-slate-100 pb-4">
          <Settings2 className="w-5 h-5 text-blue-600" />
          <h2 className="text-lg font-bold text-slate-900">General Settings</h2>
        </div>

        <div className="space-y-5 font-anek">
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Quiz Title *</label>
            <input
              type="text"
              placeholder="e.g. Midterm History Exam"
              value={quiz.title}
              onChange={e => updateField("title", e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-4 py-2.5 focus:border-blue-600 focus:ring-1 focus:ring-blue-600 outline-none"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Description (Optional)</label>
            <textarea
              placeholder="Instructions or notes for the respondents..."
              value={quiz.description}
              onChange={e => updateField("description", e.target.value)}
              rows={3}
              className="w-full rounded-lg border border-slate-300 px-4 py-2.5 focus:border-blue-600 focus:ring-1 focus:ring-blue-600 outline-none resize-none"
            />
          </div>

          {/* --- SCHEDULING SECTION WITH CLEAR BUTTONS --- */}
          <div className="grid sm:grid-cols-2 gap-6 pt-4 border-t border-slate-100">
            <div>
              <label className="text-sm font-medium text-slate-700 mb-1 flex items-center gap-1.5">
                <CalendarDays className="w-4 h-4 text-slate-400" /> Start Time (Optional)
              </label>
              <div className="flex items-center gap-2">
                <input
                  type="datetime-local"
                  value={formatForInput(quiz.start_time)}
                  onChange={e => {
                    if (!e.target.value) {
                      updateField("start_time", null);
                    } else {
                      // Browser automatically parses this as Local Time
                      const localDate = new Date(e.target.value);
                      updateField("start_time", localDate.toISOString());
                    }
                  }}
                  className="w-full rounded-lg border border-slate-300 px-4 py-2 focus:border-blue-600 outline-none"
                />
                {quiz.start_time && (
                  <button
                    type="button"
                    onClick={() => updateField("start_time", null)}
                    className="p-2 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors shrink-0"
                    title="Clear Start Time"
                  >
                    <X className="w-5 h-5" />
                  </button>
                )}
              </div>
            </div>
            <div>
              <label className="text-sm font-medium text-slate-700 mb-1 flex items-center gap-1.5">
                <CalendarDays className="w-4 h-4 text-slate-400" /> End Time (Optional)
              </label>
              <div className="flex items-center gap-2">
                <input
                  type="datetime-local"
                  value={formatForInput(quiz.end_time)}
                  onChange={e => {
                    if (!e.target.value) {
                      updateField("end_time", null);
                    } else {
                      const localDate = new Date(e.target.value);
                      updateField("end_time", localDate.toISOString());
                    }
                  }}
                  className="w-full rounded-lg border border-slate-300 px-4 py-2 focus:border-blue-600 outline-none"
                />
                {quiz.end_time && (
                  <button
                    type="button"
                    onClick={() => updateField("end_time", null)}
                    className="p-2 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors shrink-0"
                    title="Clear End Time"
                  >
                    <X className="w-5 h-5" />
                  </button>
                )}
              </div>
            </div>
          </div>

          <div className="grid sm:grid-cols-2 gap-6 pt-4 border-t border-slate-100">
            {/* Precise Timer Inputs */}
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Time Limit</label>
              <div className="flex items-center gap-2">

                {/* Minutes Input */}
                <input
                  type="number"
                  min="0"
                  placeholder="Min"
                  value={typeof quiz.time_limit_seconds === 'number' ? Math.floor(quiz.time_limit_seconds / 60).toString() : ""}
                  onChange={e => {
                    if (e.target.value === "") {
                      const currentSecs = typeof quiz.time_limit_seconds === 'number' ? quiz.time_limit_seconds % 60 : 0;
                      updateField("time_limit_seconds", currentSecs === 0 ? null : currentSecs);
                      return;
                    }
                    const mins = parseInt(e.target.value) || 0;
                    const currentSecs = typeof quiz.time_limit_seconds === 'number' ? quiz.time_limit_seconds % 60 : 0;
                    updateField("time_limit_seconds", (mins * 60) + currentSecs);
                  }}
                  className="w-full rounded-lg border border-slate-300 px-4 py-2 focus:border-blue-600 outline-none"
                />
                <span className="text-slate-500 font-medium">m</span>

                {/* Seconds Input */}
                <input
                  type="number"
                  min="0"
                  max="59"
                  placeholder="Sec"
                  value={typeof quiz.time_limit_seconds === 'number' ? (quiz.time_limit_seconds % 60).toString() : ""}
                  onChange={e => {
                    if (e.target.value === "") {
                      const currentMins = typeof quiz.time_limit_seconds === 'number' ? Math.floor(quiz.time_limit_seconds / 60) : 0;
                      updateField("time_limit_seconds", currentMins === 0 ? null : currentMins * 60);
                      return;
                    }
                    const secs = parseInt(e.target.value) || 0;
                    const currentMins = typeof quiz.time_limit_seconds === 'number' ? Math.floor(quiz.time_limit_seconds / 60) : 0;
                    updateField("time_limit_seconds", (currentMins * 60) + secs);
                  }}
                  className="w-full rounded-lg border border-slate-300 px-4 py-2 focus:border-blue-600 outline-none"
                />
                <span className="text-slate-500 font-medium">s</span>

              </div>
            </div>

            <div className="flex flex-col justify-center gap-4 mt-2">
              <label className="flex items-center gap-3 cursor-pointer">
                <input
                  type="checkbox"
                  checked={quiz.shuffle_questions}
                  onChange={e => updateField("shuffle_questions", e.target.checked)}
                  className="w-5 h-5 rounded border-slate-300 text-blue-600 focus:ring-blue-600"
                />
                <span className="text-sm font-medium text-slate-700">Shuffle Questions</span>
              </label>

              <label className="flex items-center gap-3 cursor-pointer">
                <input
                  type="checkbox"
                  checked={quiz.show_results}
                  onChange={e => updateField("show_results", e.target.checked)}
                  className="w-5 h-5 rounded border-slate-300 text-blue-600 focus:ring-blue-600"
                />
                <span className="text-sm font-medium text-slate-700">Show score after submission</span>
              </label>
            </div>
          </div>

          <div className="grid sm:grid-cols-2 gap-6 pt-4 border-t border-slate-100">
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">
                Proctoring Warning Limit
              </label>
              <select
                value={quiz.max_warnings || 3}
                onChange={e => updateField("max_warnings", parseInt(e.target.value, 10))}
                className="w-full rounded-lg border border-slate-300 px-4 py-2.5 bg-white focus:border-blue-600 focus:ring-1 focus:ring-blue-600 outline-none text-sm font-medium text-slate-700"
              >
                <option value={1}>1 Warning (Strictest - Auto-submit on 1st violation)</option>
                <option value={2}>2 Warnings</option>
                <option value={3}>3 Warnings (Default)</option>
                <option value={4}>4 Warnings</option>
                <option value={5}>5 Warnings (Lenient)</option>
              </select>
              <p className="text-xs text-slate-500 mt-1">
                Auto-submits the exam if a participant reaches this many tab-switch warnings.
              </p>
            </div>
          </div>

          {/* --- MARKING SYSTEM SECTION --- */}
          <div className="pt-4 border-t border-slate-100">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-3">
              <div>
                <label className="block text-sm font-bold text-slate-800">
                  Marking System (Correct / Wrong / Skip)
                </label>
                <p className="text-xs text-slate-500">
                  Set default marks for correct, wrong (negative), and skipped questions.
                </p>
              </div>
              {onApplyDefaultMarkToAll && (
                <button
                  type="button"
                  onClick={() => onApplyDefaultMarkToAll(quiz.default_correct_mark ?? 1)}
                  className="text-xs font-bold text-blue-600 hover:text-blue-700 bg-blue-50 hover:bg-blue-100 px-3 py-1.5 rounded-lg transition-colors self-start sm:self-auto"
                >
                  Apply Correct Mark to All Questions
                </button>
              )}
            </div>

            <div className="grid sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-bold text-green-700 mb-1">
                  Correct Answer Mark
                </label>
                <input
                  type="number"
                  step="any"
                  min="0"
                  value={quiz.default_correct_mark ?? 1}
                  onChange={e => updateField("default_correct_mark", e.target.value === "" ? 1 : parseFloat(e.target.value))}
                  className="w-full rounded-lg border border-green-300 bg-green-50/40 px-3 py-2 text-sm font-bold text-slate-900 focus:border-green-600 outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-red-600 mb-1">
                  Wrong Answer Mark (e.g. -1 or 0)
                </label>
                <input
                  type="number"
                  step="any"
                  value={quiz.default_wrong_mark ?? 0}
                  onChange={e => updateField("default_wrong_mark", e.target.value === "" ? 0 : parseFloat(e.target.value))}
                  className="w-full rounded-lg border border-red-200 bg-red-50/30 px-3 py-2 text-sm font-bold text-slate-900 focus:border-red-500 outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-amber-700 mb-1">
                  Skipped Question Mark (e.g. 0 or -1)
                </label>
                <input
                  type="number"
                  step="any"
                  value={quiz.default_skip_mark ?? 0}
                  onChange={e => updateField("default_skip_mark", e.target.value === "" ? 0 : parseFloat(e.target.value))}
                  className="w-full rounded-lg border border-amber-200 bg-amber-50/30 px-3 py-2 text-sm font-bold text-slate-900 focus:border-amber-500 outline-none"
                />
              </div>
            </div>
          </div>

          <div className="grid sm:grid-cols-2 gap-6 pt-4 border-t border-slate-100">
            <div className="flex items-center mt-2">
              <label className="flex items-center gap-3 cursor-pointer">
                <input
                  type="checkbox"
                  checked={quiz.require_password}
                  onChange={e => updateField("require_password", e.target.checked)}
                  className="w-5 h-5 rounded border-slate-300 text-blue-600 focus:ring-blue-600"
                />
                <span className="text-sm font-medium text-slate-700">Require Password to enter</span>
              </label>
            </div>
            {quiz.require_password && (
              <div>
                <input
                  type="text"
                  placeholder="Enter quiz password"
                  value={quiz.quiz_password}
                  onChange={e => updateField("quiz_password", e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-4 py-2 focus:border-blue-600 focus:ring-1 focus:ring-blue-600 outline-none"
                />
              </div>
            )}
          </div>
        </div>
      </div>

      {/* --- DYNAMIC INTRO FORM BUILDER CARD --- */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-4 border-b border-slate-100 pb-4">
          <div className="flex items-center gap-2">
            <UserPlus className="w-5 h-5 text-blue-600" />
            <div>
              <h2 className="text-lg font-bold text-slate-900">Candidate Information Form</h2>
              <p className="text-sm text-slate-500">Choose how participants identify themselves before starting.</p>
            </div>
          </div>

          {/* Mode Toggle */}
          <div className="inline-flex rounded-xl bg-slate-100 p-1 shrink-0">
            <button
              type="button"
              onClick={() => updateField("candidate_mode", "normal")}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all ${
                (quiz.candidate_mode || "normal") === "normal"
                  ? "bg-white text-blue-600 shadow-sm"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              Normal Form
            </button>
            <button
              type="button"
              onClick={() => updateField("candidate_mode", "restricted")}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all ${
                quiz.candidate_mode === "restricted"
                  ? "bg-white text-blue-600 shadow-sm"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              Give Your User (ID Login)
            </button>
          </div>
        </div>

        {(quiz.candidate_mode || "normal") === "normal" ? (
          <div className="space-y-4 font-anek">
            {(!quiz.intro_fields || quiz.intro_fields.length === 0) && (
              <div className="p-4 bg-slate-50 border border-slate-200 rounded-lg text-sm text-slate-600 text-center">
                No custom fields added. Candidates will only be asked for their "Full Name" by default.
              </div>
            )}

            {quiz.intro_fields?.map((field, index) => (
              <div key={field.id} className="flex flex-col gap-3 bg-slate-50 p-4 rounded-xl border border-slate-200">
                <div className="flex flex-col sm:flex-row gap-3 items-start w-full">
                  <input
                    type="text"
                    placeholder="Field Label (e.g. Email, Class, Roll No)"
                    value={field.label}
                    onChange={(e) => {
                      const newFields = [...quiz.intro_fields];
                      newFields[index].label = e.target.value;
                      updateField("intro_fields", newFields);
                    }}
                    className="flex-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-blue-600"
                  />

                  <div className="flex items-center gap-2 w-full sm:w-auto shrink-0">
                    <select
                      value={field.type}
                      onChange={(e) => {
                        const newFields = [...quiz.intro_fields];
                        newFields[index].type = e.target.value as any;

                        if (e.target.value === 'select' && (!newFields[index].options || newFields[index].options.length === 0)) {
                          newFields[index].options = ["Class A", "Class B"];
                        }
                        updateField("intro_fields", newFields);
                      }}
                      className="flex-1 sm:w-36 rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none bg-white focus:border-blue-600"
                    >
                      <option value="text">Short Text</option>
                      <option value="email">Email</option>
                      <option value="tel">Phone Number</option>
                      <option value="select">Dropdown</option>
                    </select>

                    <button
                      type="button"
                      onClick={() => {
                        updateField("intro_fields", quiz.intro_fields.filter(f => f.id !== field.id));
                      }}
                      className="p-2 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors shrink-0"
                      title="Remove Field"
                    >
                      <Trash2 className="w-5 h-5" />
                    </button>
                  </div>
                </div>

                {field.type === 'select' && (
                  <div className="w-full pl-1 border-l-4 border-blue-400 mt-1">
                    <input
                      type="text"
                      placeholder="Separate options with commas (e.g. Math, Science, Art)"
                      value={field.options?.join(",") || ""}
                      onChange={(e) => {
                        const newFields = [...quiz.intro_fields];
                        newFields[index].options = e.target.value.split(",");
                        updateField("intro_fields", newFields);
                      }}
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-blue-600 ml-2"
                    />
                    <p className="text-xs text-slate-500 mt-1 ml-2">Type your choices separated by a comma.</p>
                  </div>
                )}
              </div>
            ))}

            <button
              type="button"
              onClick={() => {
                const newField: IntroField = { id: crypto.randomUUID(), label: "", type: "text", required: true };
                updateField("intro_fields", [...(quiz.intro_fields || []), newField]);
              }}
              className="text-sm font-semibold text-blue-600 hover:text-blue-700 hover:bg-blue-50 px-4 py-2 rounded-lg transition-colors inline-block mt-2"
            >
              + Add Custom Field
            </button>
          </div>
        ) : (
          /* --- GIVE YOUR USER MODE --- */
          <div className="space-y-5 font-anek">
            <div className="p-4 rounded-xl bg-blue-50/70 border border-blue-200 text-sm text-blue-900">
              Only participants whose <strong>ID</strong> is in this list can enter the quiz. When they enter their ID, their <strong>Name</strong> and <strong>College</strong> will be displayed automatically.
            </div>

            {/* Bulk Upload & Template Download */}
            <div className="flex flex-col sm:flex-row gap-3">
              <input
                type="file"
                accept=".xlsx, .xls, .csv"
                className="hidden"
                ref={userFileRef}
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (!file) return;
                  const reader = new FileReader();
                  reader.onload = (evt) => {
                    try {
                      const wb = XLSX.read(evt.target?.result, { type: "binary" });
                      const ws = wb.Sheets[wb.SheetNames[0]];
                      const rows = XLSX.utils.sheet_to_json(ws, { header: 1 }) as any[][];
                      const imported: AllowedUser[] = [];
                      for (let i = 1; i < rows.length; i++) {
                        const row = rows[i];
                        if (!row || !row[0]) continue;
                        const id = String(row[0]).trim();
                        const name = String(row[1] || "").trim();
                        const college = String(row[2] || "").trim();
                        if (id && name) {
                          imported.push({ id, name, college });
                        }
                      }
                      if (imported.length > 0) {
                        const existingMap = new Map<string, AllowedUser>();
                        (quiz.allowed_users || []).forEach((u) => existingMap.set(u.id.toLowerCase(), u));
                        imported.forEach((u) => existingMap.set(u.id.toLowerCase(), u));
                        updateField("allowed_users", Array.from(existingMap.values()));
                        setUserUploadMsg(`Imported ${imported.length} user(s) successfully.`);
                      } else {
                        setUserUploadMsg("No valid rows found. Use columns: id, name, college.");
                      }
                    } catch {
                      setUserUploadMsg("Failed to read Excel/CSV file.");
                    }
                    if (userFileRef.current) userFileRef.current.value = "";
                  };
                  reader.readAsBinaryString(file);
                }}
              />
              <button
                type="button"
                onClick={() => userFileRef.current?.click()}
                className="flex-1 py-3 px-4 border-2 border-dashed border-blue-300 bg-blue-50 rounded-xl text-blue-700 font-semibold text-sm hover:bg-blue-100 transition-all flex items-center justify-center gap-2"
              >
                <UploadCloud className="w-4 h-4" /> Bulk Upload Users (Excel/CSV)
              </button>
              <button
                type="button"
                onClick={() => {
                  const ws = XLSX.utils.aoa_to_sheet([
                    ["id", "name", "college"],
                    ["ST101", "Ahammed Ali", "MES College"],
                    ["ST102", "Fathima Noor", "Farook College"],
                  ]);
                  ws["!cols"] = [{ wch: 16 }, { wch: 25 }, { wch: 30 }];
                  const wb = XLSX.utils.book_new();
                  XLSX.utils.book_append_sheet(wb, ws, "Users");
                  XLSX.writeFile(wb, "Allowed_Users_Template.xlsx");
                }}
                className="py-3 px-5 border border-slate-200 bg-white rounded-xl text-slate-700 font-semibold text-sm hover:bg-slate-50 transition-all flex items-center justify-center gap-2"
              >
                <Download className="w-4 h-4" /> Download Template
              </button>
            </div>

            {userUploadMsg && (
              <p className="text-xs font-semibold text-blue-700 bg-blue-50 px-3 py-2 rounded-lg border border-blue-100">
                {userUploadMsg}
              </p>
            )}

            {/* Manual Add Row */}
            <div className="grid sm:grid-cols-4 gap-2 bg-slate-50 p-3 rounded-xl border border-slate-200">
              <input
                type="text"
                placeholder="ID (e.g. ST101)"
                value={newUserId}
                onChange={(e) => setNewUserId(e.target.value)}
                className="rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white outline-none focus:border-blue-600"
              />
              <input
                type="text"
                placeholder="Full Name"
                value={newUserName}
                onChange={(e) => setNewUserName(e.target.value)}
                className="rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white outline-none focus:border-blue-600"
              />
              <input
                type="text"
                placeholder="College Name"
                value={newUserCollege}
                onChange={(e) => setNewUserCollege(e.target.value)}
                className="rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white outline-none focus:border-blue-600"
              />
              <button
                type="button"
                onClick={() => {
                  const id = newUserId.trim();
                  const name = newUserName.trim();
                  const college = newUserCollege.trim();
                  if (!id || !name) return;
                  const filtered = (quiz.allowed_users || []).filter(
                    (u) => u.id.toLowerCase() !== id.toLowerCase()
                  );
                  updateField("allowed_users", [...filtered, { id, name, college }]);
                  setNewUserId("");
                  setNewUserName("");
                  setNewUserCollege("");
                }}
                className="rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-sm font-bold px-4 py-2 flex items-center justify-center gap-1.5"
              >
                <Plus className="w-4 h-4" /> Add User
              </button>
            </div>

            {/* List of Allowed Users */}
            <div className="border border-slate-200 rounded-xl overflow-hidden">
              <div className="bg-slate-50 px-4 py-2.5 border-b border-slate-200 flex items-center justify-between">
                <span className="text-xs font-bold text-slate-600 flex items-center gap-1.5">
                  <Users className="w-4 h-4 text-blue-600" />
                  Registered Users ({quiz.allowed_users?.length || 0})
                </span>
                {(quiz.allowed_users?.length || 0) > 0 && (
                  <button
                    type="button"
                    onClick={() => updateField("allowed_users", [])}
                    className="text-xs font-bold text-red-600 hover:underline"
                  >
                    Clear All
                  </button>
                )}
              </div>

              {(!quiz.allowed_users || quiz.allowed_users.length === 0) ? (
                <div className="p-6 text-center text-sm text-slate-500">
                  No users added yet. Add manually above or upload an Excel sheet.
                </div>
              ) : (
                <div className="max-h-60 overflow-y-auto divide-y divide-slate-100">
                  {quiz.allowed_users.map((u) => (
                    <div key={u.id} className="px-4 py-2.5 flex items-center justify-between gap-3 hover:bg-slate-50 text-sm">
                      <div className="flex flex-wrap items-center gap-2 sm:gap-4 min-w-0">
                        <span className="px-2 py-0.5 rounded bg-blue-50 text-blue-700 font-mono text-xs font-bold">
                          {u.id}
                        </span>
                        <span className="font-bold text-slate-900 truncate">{u.name}</span>
                        {u.college && (
                          <span className="text-xs text-slate-500 truncate">• {u.college}</span>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          updateField(
                            "allowed_users",
                            (quiz.allowed_users || []).filter((x) => x.id !== u.id)
                          )
                        }
                        className="p-1.5 text-slate-400 hover:text-red-600 rounded-lg shrink-0"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}