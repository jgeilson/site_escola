import React, { useState, useRef } from "react";
import * as XLSX from "xlsx";
import {
  Upload,
  FileSpreadsheet,
  CheckCircle2,
  AlertCircle,
  X,
  Layers,
  Users,
  Eye,
  RefreshCw
} from "lucide-react";
import {
  parseExcelWorkbook,
  ParseResult,
  applyParsedScheduleToAppData
} from "../utils/excelScheduleParser";
import { Teacher, ClassGroup } from "../types";

interface ModalImportarGradeProps {
  isOpen: boolean;
  onClose: () => void;
  existingTeachers: Teacher[];
  existingClasses: ClassGroup[];
  onApplySchedule: (updatedTeachers: Teacher[], updatedClasses: ClassGroup[]) => void;
}

export const ModalImportarGrade: React.FC<ModalImportarGradeProps> = ({
  isOpen,
  onClose,
  existingTeachers,
  existingClasses,
  onApplySchedule,
}) => {
  const [fileName, setFileName] = useState<string>("");
  const [parseResult, setParseResult] = useState<ParseResult | null>(null);
  const [previewTabIdx, setPreviewTabIdx] = useState<number>(0);
  const [isProcessing, setIsProcessing] = useState<boolean>(false);
  const [errorMessage, setErrorMessage] = useState<string>("");
  const [appliedSuccess, setAppliedSuccess] = useState<boolean>(false);
  const [overwriteOption, setOverwriteOption] = useState<"overwrite" | "merge">("overwrite");

  const fileInputRef = useRef<HTMLInputElement>(null);

  if (!isOpen) return null;

  // Handle file selection
  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;
    processFile(files[0]);
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      processFile(e.dataTransfer.files[0]);
    }
  };

  const processFile = (file: File) => {
    setIsProcessing(true);
    setErrorMessage("");
    setFileName(file.name);
    setAppliedSuccess(false);

    const reader = new FileReader();
    reader.onload = (evt) => {
      try {
        const buffer = evt.target?.result;
        if (!buffer) throw new Error("Não foi possível ler o arquivo.");

        const workbook = XLSX.read(buffer, { type: "array" });
        const result = parseExcelWorkbook(workbook);

        if (result.classesParsed.length === 0) {
          throw new Error("Nenhuma aba com aulas válidas foi identificada na planilha.");
        }

        setParseResult(result);
        setPreviewTabIdx(0);
      } catch (err: any) {
        console.error("Erro ao ler planilha:", err);
        setErrorMessage(
          err?.message || "Ocorreu um erro ao processar o arquivo. Verifique se o formato é compatível."
        );
        setParseResult(null);
      } finally {
        setIsProcessing(false);
      }
    };

    reader.onerror = () => {
      setErrorMessage("Erro de leitura do arquivo.");
      setIsProcessing(false);
    };

    reader.readAsArrayBuffer(file);
  };

  // Apply to app
  const handleApply = () => {
    if (!parseResult) return;

    const { updatedTeachers, updatedClasses } = applyParsedScheduleToAppData(
      parseResult,
      existingTeachers,
      existingClasses,
      overwriteOption === "overwrite"
    );

    onApplySchedule(updatedTeachers, updatedClasses);
    setAppliedSuccess(true);

    setTimeout(() => {
      onClose();
    }, 1200);
  };

  const activePreviewClass = parseResult?.classesParsed[previewTabIdx];

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-zinc-900/60 backdrop-blur-xs flex items-center justify-center p-4 sm:p-6">
      <div className="bg-white rounded-2xl shadow-2xl border border-zinc-200 w-full max-w-4xl max-h-[92vh] flex flex-col overflow-hidden animate-in fade-in zoom-in-95 duration-200">
        
        {/* Modal Header */}
        <div className="px-6 py-4 border-b border-zinc-200 flex items-center justify-between bg-zinc-50/70">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-emerald-600 flex items-center justify-center text-white shadow-xs">
              <FileSpreadsheet className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-zinc-900 leading-tight">
                Importar Grade
              </h3>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-zinc-400 hover:text-zinc-700 hover:bg-zinc-100 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Modal Body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          
          {/* FILE UPLOAD AREA */}
          <div className="space-y-4">
            <div
              onDragOver={(e) => e.preventDefault()}
              onDrop={handleDrop}
              onClick={() => fileInputRef.current?.click()}
              className="border-2 border-dashed border-zinc-300 hover:border-indigo-500 bg-zinc-50/60 hover:bg-indigo-50/20 rounded-2xl p-8 text-center cursor-pointer transition-all flex flex-col items-center justify-center gap-3 group"
            >
              <input
                ref={fileInputRef}
                type="file"
                accept=".xlsx,.xls,.csv"
                onChange={handleFileChange}
                className="hidden"
              />
              <div className="w-12 h-12 rounded-xl bg-indigo-100 group-hover:bg-indigo-600 group-hover:text-white text-indigo-600 flex items-center justify-center transition-colors shadow-2xs">
                <Upload className="w-6 h-6" />
              </div>
              <div>
                <p className="text-sm font-semibold text-zinc-900">
                  Selecionar ou arrastar planilha
                </p>
                <p className="text-xs text-zinc-500 mt-0.5">
                  Formatos aceitos: .xlsx, .xls
                </p>
              </div>
              {fileName && (
                <div className="mt-2 inline-flex items-center gap-2 px-3 py-1 rounded-full bg-indigo-50 text-indigo-700 border border-indigo-200 text-xs font-semibold">
                  <FileSpreadsheet className="w-3.5 h-3.5" />
                  <span>{fileName}</span>
                </div>
              )}
            </div>
          </div>

          {/* PROCESSING SPINNER */}
          {isProcessing && (
            <div className="p-8 text-center flex flex-col items-center justify-center gap-3">
              <RefreshCw className="w-8 h-8 text-indigo-600 animate-spin" />
              <p className="text-sm font-semibold text-zinc-700">Lendo e estruturando os horários da planilha...</p>
            </div>
          )}

          {/* ERROR ALERT */}
          {errorMessage && (
            <div className="p-4 bg-rose-50 border border-rose-200 rounded-xl text-xs text-rose-800 flex items-start gap-3 animate-in fade-in">
              <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
              <div>
                <span className="font-bold block">Erro no processamento da planilha</span>
                <p className="mt-0.5">{errorMessage}</p>
              </div>
            </div>
          )}

          {/* PARSE RESULTS & PREVIEW */}
          {parseResult && (
            <div className="space-y-5 border-t border-zinc-200 pt-5 animate-in fade-in">
              
              {/* Summary Stats Cards */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="p-3.5 bg-emerald-50 rounded-xl border border-emerald-200 flex items-center gap-3">
                  <div className="w-9 h-9 rounded-lg bg-emerald-100 text-emerald-700 flex items-center justify-center font-bold">
                    <Layers className="w-5 h-5" />
                  </div>
                  <div>
                    <span className="text-lg font-bold text-emerald-950 leading-none block">
                      {parseResult.classesParsed.length}
                    </span>
                    <span className="text-[11px] text-emerald-800 font-medium">
                      Turmas / Abas Detectadas
                    </span>
                  </div>
                </div>

                <div className="p-3.5 bg-indigo-50 rounded-xl border border-indigo-200 flex items-center gap-3">
                  <div className="w-9 h-9 rounded-lg bg-indigo-100 text-indigo-700 flex items-center justify-center font-bold">
                    <Users className="w-5 h-5" />
                  </div>
                  <div>
                    <span className="text-lg font-bold text-indigo-950 leading-none block">
                      {parseResult.detectedTeachers.length}
                    </span>
                    <span className="text-[11px] text-indigo-800 font-medium">
                      Professores Identificados
                    </span>
                  </div>
                </div>

                <div className="p-3.5 bg-amber-50 rounded-xl border border-amber-200 flex items-center gap-3">
                  <div className="w-9 h-9 rounded-lg bg-amber-100 text-amber-700 flex items-center justify-center font-bold">
                    <CheckCircle2 className="w-5 h-5" />
                  </div>
                  <div>
                    <span className="text-lg font-bold text-amber-950 leading-none block">
                      {parseResult.totalSlots}
                    </span>
                    <span className="text-[11px] text-amber-800 font-medium">
                      Aulas Semanais Mapeadas
                    </span>
                  </div>
                </div>
              </div>

              {/* Special Sheets Status (Planejamento e Folga) */}
              {(parseResult.planningSlotsCount > 0 || parseResult.dayOffSlotsCount > 0) && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="p-3 bg-amber-50/80 border border-amber-200 rounded-xl flex items-center gap-2.5">
                    <div className="w-2.5 h-2.5 rounded-full bg-amber-500 shrink-0" />
                    <div>
                      <span className="text-xs font-bold text-amber-950 block">
                        Aba Planejamento ({parseResult.planningSlotsCount} alocações)
                      </span>
                      <span className="text-[11px] text-amber-800 leading-tight block">
                        Horários reservados. Usados para substituição apenas se não houver professor livre.
                      </span>
                    </div>
                  </div>

                  <div className="p-3 bg-slate-100 border border-slate-300 rounded-xl flex items-center gap-2.5">
                    <div className="w-2.5 h-2.5 rounded-full bg-slate-600 shrink-0" />
                    <div>
                      <span className="text-xs font-bold text-slate-900 block">
                        Aba Folga ({parseResult.dayOffSlotsCount} alocações)
                      </span>
                      <span className="text-[11px] text-slate-700 leading-tight block">
                        Horários bloqueados. Professores em folga não serão sugeridos para substituição.
                      </span>
                    </div>
                  </div>
                </div>
              )}

              {/* Detected Teachers Chips */}
              <div>
                <span className="text-xs font-bold text-zinc-700 block mb-2">
                  Professores identificados na planilha:
                </span>
                <div className="flex flex-wrap gap-1.5 max-h-24 overflow-y-auto p-2 bg-zinc-50 rounded-xl border border-zinc-200">
                  {parseResult.detectedTeachers.map((teacher, idx) => (
                    <span
                      key={idx}
                      className="px-2.5 py-1 rounded-md text-[11px] font-medium bg-white text-zinc-800 border border-zinc-200 shadow-2xs"
                    >
                      {teacher}
                    </span>
                  ))}
                </div>
              </div>

              {/* Import Mode Selector */}
              <div className="p-3.5 bg-zinc-50 border border-zinc-200 rounded-xl">
                <span className="text-xs font-bold text-zinc-900 block mb-2">
                  Modo de Aplicação da Grade:
                </span>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <label
                    onClick={() => setOverwriteOption("overwrite")}
                    className={`p-3 rounded-lg border text-left cursor-pointer transition-all flex items-start gap-2.5 ${
                      overwriteOption === "overwrite"
                        ? "bg-indigo-50/80 border-indigo-300 text-indigo-950 ring-1 ring-indigo-500"
                        : "bg-white border-zinc-200 text-zinc-700 hover:bg-zinc-100/60"
                    }`}
                  >
                    <input
                      type="radio"
                      name="importMode"
                      checked={overwriteOption === "overwrite"}
                      onChange={() => setOverwriteOption("overwrite")}
                      className="mt-0.5 text-indigo-600 focus:ring-indigo-500"
                    />
                    <div>
                      <span className="text-xs font-bold block">
                        Substituir e reescrever toda a grade (Recomendado)
                      </span>
                      <span className="text-[11px] text-zinc-500 block leading-tight mt-0.5">
                        Limpa turmas e professores de teste antigos e cadastra estritamente as {parseResult.classesParsed.length} turmas e {parseResult.detectedTeachers.length} professores da sua planilha.
                      </span>
                    </div>
                  </label>

                  <label
                    onClick={() => setOverwriteOption("merge")}
                    className={`p-3 rounded-lg border text-left cursor-pointer transition-all flex items-start gap-2.5 ${
                      overwriteOption === "merge"
                        ? "bg-indigo-50/80 border-indigo-300 text-indigo-950 ring-1 ring-indigo-500"
                        : "bg-white border-zinc-200 text-zinc-700 hover:bg-zinc-100/60"
                    }`}
                  >
                    <input
                      type="radio"
                      name="importMode"
                      checked={overwriteOption === "merge"}
                      onChange={() => setOverwriteOption("merge")}
                      className="mt-0.5 text-indigo-600 focus:ring-indigo-500"
                    />
                    <div>
                      <span className="text-xs font-bold block">
                        Mesclar com turmas existentes
                      </span>
                      <span className="text-[11px] text-zinc-500 block leading-tight mt-0.5">
                        Mantém as turmas já cadastradas e apenas atualiza ou adiciona as novas.
                      </span>
                    </div>
                  </label>
                </div>
              </div>

              {/* Tab Selector to preview each sheet */}
              <div>
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs font-bold text-zinc-800 flex items-center gap-1.5">
                    <Eye className="w-3.5 h-3.5 text-zinc-500" />
                    Pré-visualização por Turma (Aba):
                  </span>
                  <span className="text-[11px] text-zinc-500">
                    Aba {previewTabIdx + 1} de {parseResult.classesParsed.length}
                  </span>
                </div>

                {/* Tab Pill Buttons */}
                <div className="flex items-center gap-1.5 overflow-x-auto pb-2 scrollbar-none">
                  {parseResult.classesParsed.map((cls, idx) => (
                    <button
                      key={idx}
                      onClick={() => setPreviewTabIdx(idx)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap transition-all flex items-center gap-1.5 ${
                        previewTabIdx === idx
                          ? "bg-indigo-600 text-white shadow-2xs"
                          : "bg-zinc-100 text-zinc-700 hover:bg-zinc-200"
                      }`}
                    >
                      <span>{cls.className}</span>
                      <span
                        className={`text-[10px] px-1 rounded-full ${
                          previewTabIdx === idx ? "bg-indigo-800 text-white" : "bg-zinc-200 text-zinc-700"
                        }`}
                      >
                        {cls.slots.length} aulas
                      </span>
                    </button>
                  ))}
                </div>

                {/* Active Sheet Table Preview */}
                {activePreviewClass && (
                  <div className="border border-zinc-200 rounded-xl overflow-x-auto bg-white shadow-2xs mt-2">
                    <table className="w-full text-left text-xs border-collapse min-w-[650px]">
                      <thead>
                        <tr className="bg-zinc-50 border-b border-zinc-200 text-[11px] font-bold text-zinc-600">
                          <th className="p-2.5 w-24">Aula</th>
                          <th className="p-2.5 border-l border-zinc-200">Segunda</th>
                          <th className="p-2.5 border-l border-zinc-200">Terça</th>
                          <th className="p-2.5 border-l border-zinc-200">Quarta</th>
                          <th className="p-2.5 border-l border-zinc-200">Quinta</th>
                          <th className="p-2.5 border-l border-zinc-200">Sexta</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-zinc-100">
                        {[
                          { num: 1, time: "07:30" },
                          { num: 2, time: "08:20" },
                          { num: 3, time: "09:30" },
                          { num: 4, time: "10:20" },
                          { num: 5, time: "11:10" },
                          { num: 6, time: "13:20" },
                          { num: 7, time: "14:10" },
                        ].map(({ num, time }) => (
                          <tr key={num} className="hover:bg-zinc-50/50">
                            <td className="p-2.5 font-bold text-zinc-700 bg-zinc-50/40 whitespace-nowrap">
                              <div>{num}ª Aula</div>
                              <div className="text-[10px] text-zinc-400 font-normal">{time}</div>
                            </td>
                            {[1, 2, 3, 4, 5].map((dayNum) => {
                              const slot = activePreviewClass.slots.find(
                                (s) => s.dayOfWeek === dayNum && s.periodNumber === num
                              );

                              return (
                                <td key={dayNum} className="p-2 border-l border-zinc-200/70 align-top">
                                  {slot ? (
                                    <div className="p-1.5 bg-emerald-50/80 rounded border border-emerald-200 text-center">
                                      <span className="font-bold text-emerald-950 block text-[11px] uppercase truncate">
                                        {slot.subject}
                                      </span>
                                      <span className="text-[10px] text-emerald-700 font-semibold block truncate">
                                        {slot.teacherName || "Sem prof."}
                                      </span>
                                    </div>
                                  ) : (
                                    <div className="p-1.5 bg-zinc-50/50 rounded border border-dashed border-zinc-200 text-center">
                                      <span className="text-[10px] text-zinc-400 italic">Vago</span>
                                    </div>
                                  )}
                                </td>
                              );
                            })}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>
          )}

          {appliedSuccess && (
            <div className="p-4 bg-emerald-50 border border-emerald-200 rounded-xl text-xs text-emerald-900 flex items-center gap-3 animate-in fade-in">
              <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
              <div>
                <span className="font-bold block">Grade horária atualizada com sucesso!</span>
                <p className="text-emerald-800">
                  Todas as turmas, professores e horários livres (janelas) foram recalculados.
                </p>
              </div>
            </div>
          )}
        </div>

        {/* Modal Footer */}
        <div className="px-6 py-4 border-t border-zinc-200 bg-zinc-50 flex items-center justify-between gap-3">
          <button
            onClick={onClose}
            className="px-4 py-2 text-xs font-semibold text-zinc-700 hover:bg-zinc-200 rounded-lg transition-colors"
          >
            Cancelar
          </button>

          <button
            onClick={handleApply}
            disabled={!parseResult || appliedSuccess}
            className="px-5 py-2.5 bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white rounded-xl text-xs font-bold transition-all shadow-xs flex items-center gap-2"
          >
            <CheckCircle2 className="w-4 h-4" />
            <span>Confirmar e Salvar Grade ({parseResult?.totalSlots || 0} aulas)</span>
          </button>
        </div>

      </div>
    </div>
  );
};
