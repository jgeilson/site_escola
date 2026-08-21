import React, { useState } from "react";
import { AbsenceRecord, Substitution } from "../types";
import { REASON_LABELS } from "../data/initialData";
import { formatISODateBR, getDayOfWeekFromDate, getDayOfWeekNameBR } from "../utils/helpers";
import {
  UserX,
  Trash2,
  Calendar,
  AlertCircle,
  Clock,
  BookOpen,
  ChevronRight,
  Sparkles,
  CheckCircle2
} from "lucide-react";

interface ModalGerenciarAusenciasProps {
  isOpen: boolean;
  onClose: () => void;
  absences: AbsenceRecord[];
  substitutions: Substitution[];
  selectedDate: string;
  onDeleteAbsence: (absenceId: string, deleteRelatedSubstitutions?: boolean) => void;
  onDeleteAllTestAbsences?: () => void;
  onNewAbsenceClick?: () => void;
}

export const ModalGerenciarAusencias: React.FC<ModalGerenciarAusenciasProps> = ({
  isOpen,
  onClose,
  absences,
  substitutions,
  selectedDate,
  onDeleteAbsence,
  onDeleteAllTestAbsences,
  onNewAbsenceClick,
}) => {
  const [filterMode, setFilterMode] = useState<"all" | "selectedDate">("all");
  const [searchFilter, setSearchFilter] = useState("");

  if (!isOpen) return null;

  const filteredAbsences = absences.filter((abs) => {
    if (filterMode === "selectedDate" && abs.startDate !== selectedDate) {
      return false;
    }
    if (searchFilter.trim()) {
      const q = searchFilter.toLowerCase();
      const nameMatch = (abs.teacherName || "").toLowerCase().includes(q);
      const descMatch = (abs.reasonDescription || "").toLowerCase().includes(q);
      return nameMatch || descMatch;
    }
    return true;
  });

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-zinc-900/60 backdrop-blur-xs animate-in fade-in duration-200">
      <div className="bg-white rounded-2xl border border-zinc-200 shadow-2xl max-w-2xl w-full max-h-[85vh] flex flex-col overflow-hidden">
        {/* Header */}
        <div className="px-6 py-4 border-b border-zinc-100 flex items-center justify-between bg-zinc-50/50">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-rose-100 text-rose-700 flex items-center justify-center font-bold">
              <UserX className="w-4.5 h-4.5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-zinc-900">
                Faltas e Ausências
              </h3>
            </div>
          </div>

          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-zinc-400 hover:text-zinc-700 hover:bg-zinc-100 transition-colors"
          >
            ✕
          </button>
        </div>

        {/* Controls / Filter Bar */}
        <div className="px-6 py-3 border-b border-zinc-100 bg-white flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex items-center gap-2">
            <div className="flex bg-zinc-100 p-0.5 rounded-lg text-xs font-medium">
              <button
                onClick={() => setFilterMode("all")}
                className={`px-3 py-1 rounded-md transition-all ${
                  filterMode === "all"
                    ? "bg-white text-zinc-900 font-bold shadow-2xs"
                    : "text-zinc-600 hover:text-zinc-900"
                }`}
              >
                Todas ({absences.length})
              </button>
              <button
                onClick={() => setFilterMode("selectedDate")}
                className={`px-3 py-1 rounded-md transition-all ${
                  filterMode === "selectedDate"
                    ? "bg-white text-zinc-900 font-bold shadow-2xs"
                    : "text-zinc-600 hover:text-zinc-900"
                }`}
              >
                Do Dia ({absences.filter((a) => a.startDate === selectedDate).length})
              </button>
            </div>

            <input
              type="text"
              placeholder="Buscar por professor..."
              value={searchFilter}
              onChange={(e) => setSearchFilter(e.target.value)}
              className="text-xs px-2.5 py-1 bg-zinc-50 border border-zinc-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-indigo-500 w-40 sm:w-52"
            />
          </div>

          {absences.length > 0 && onDeleteAllTestAbsences && (
            <button
              onClick={() => {
                if (
                  window.confirm(
                    "Deseja remover TODAS as ausências e limpar os testes de substituição acumulados?"
                  )
                ) {
                  onDeleteAllTestAbsences();
                }
              }}
              className="text-xs text-rose-600 hover:text-rose-700 hover:bg-rose-50 font-semibold px-2.5 py-1 rounded-lg border border-rose-200 transition-colors flex items-center gap-1"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Limpar Todas</span>
            </button>
          )}
        </div>

        {/* List of Absences */}
        <div className="flex-1 overflow-y-auto p-6 space-y-3">
          {filteredAbsences.length === 0 ? (
            <div className="text-center py-10">
              <div className="w-12 h-12 rounded-xl bg-zinc-100 text-zinc-400 flex items-center justify-center mx-auto mb-2">
                <CheckCircle2 className="w-6 h-6 text-emerald-500" />
              </div>
              <h4 className="text-sm font-semibold text-zinc-800">
                Nenhum registro de falta encontrado
              </h4>
              <p className="text-xs text-zinc-500 mt-1">
                {filterMode === "selectedDate"
                  ? `Não há faltas registradas para a data ${formatISODateBR(selectedDate)}.`
                  : "Todos os registros estão limpos."}
              </p>
            </div>
          ) : (
            filteredAbsences.map((abs) => {
              let key = abs.reason || "outro";
              if (key === "declaracao_medica") key = "licenca_medica";
              else if (key === "capacitacao_curso") key = "capacitacao";
              else if (key === "compromisso_institucional") key = "capacitacao";
              else if (key === "motivo_particular") key = "declaracao";
              else if (key === "outros") key = "outro";
              
              const reasonInfo = REASON_LABELS[key] || { label: abs.reason || "Falta" };
              const dayNum = getDayOfWeekFromDate(abs.startDate);
              const dayName = getDayOfWeekNameBR(dayNum);

              // Find related substitutions
              const relatedSubs = substitutions.filter(
                (s) =>
                  s.absenceId === abs.id ||
                  (s.date === abs.startDate && s.originalTeacherId === abs.teacherId)
              );

              return (
                <div
                  key={abs.id}
                  className="p-4 rounded-xl border border-zinc-200 bg-white hover:border-zinc-300 hover:shadow-2xs transition-all flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                >
                  <div className="space-y-1.5 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-bold text-sm text-zinc-900">
                        {abs.teacherName}
                      </span>
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-rose-50 text-rose-800 border border-rose-200">
                        {reasonInfo.label}
                      </span>
                      <span className="px-2 py-0.5 rounded text-[10px] font-medium bg-zinc-100 text-zinc-700">
                        {formatISODateBR(abs.startDate)} ({dayName})
                      </span>
                    </div>

                    {abs.reasonDescription && (
                      <p className="text-xs text-zinc-600 italic">
                        "{abs.reasonDescription}"
                      </p>
                    )}

                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-zinc-500 pt-1">
                      <span className="flex items-center gap-1">
                        <Clock className="w-3.5 h-3.5 text-zinc-400" />
                        {abs.affectedLessons?.length || relatedSubs.length} aula(s) afetada(s)
                      </span>

                      {relatedSubs.length > 0 && (
                        <span className="flex items-center gap-1 text-indigo-600 font-medium">
                          <BookOpen className="w-3.5 h-3.5" />
                          {relatedSubs.length} substituição(ões) vinculada(s)
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Actions */}
                  <div className="flex items-center gap-2 self-end sm:self-center">
                    <button
                      onClick={() => {
                        const hasSubs = relatedSubs.length > 0;
                        const msg = hasSubs
                          ? `Excluir a falta de ${abs.teacherName} do dia ${formatISODateBR(
                              abs.startDate
                            )}?\n\nExistem ${
                              relatedSubs.length
                            } aula(s) substituída(s) vinculadas que também serão removidas.`
                          : `Excluir o registro de falta de ${abs.teacherName} do dia ${formatISODateBR(
                              abs.startDate
                            )}?`;

                        if (window.confirm(msg)) {
                          onDeleteAbsence(abs.id, true);
                        }
                      }}
                      className="px-3 py-1.5 rounded-lg border border-red-200 bg-red-50 hover:bg-red-100 text-red-700 text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer"
                      title="Excluir falta e substituições geradas"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Excluir Falta</span>
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Footer */}
        <div className="px-6 py-3 border-t border-zinc-100 bg-zinc-50 flex items-center justify-between text-xs text-zinc-500">
          <span>Total: {filteredAbsences.length} registro(s)</span>
          <button
            onClick={onClose}
            className="px-4 py-1.5 rounded-lg bg-zinc-200 hover:bg-zinc-300 text-zinc-800 font-semibold transition-colors"
          >
            Fechar
          </button>
        </div>
      </div>
    </div>
  );
};
