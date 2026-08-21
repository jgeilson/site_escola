import React, { useState, useMemo } from "react";
import {
  Substitution,
  ShiftType,
  Teacher,
  ClassGroup,
  PeriodSlot,
  AbsenceRecord,
  SubstitutionStatus,
} from "../types";
import { INITIAL_PERIODS } from "../data/initialData";
import {
  Search,
  Filter,
  Clock,
  PlusCircle,
  Trash2,
  ArrowRight,
  ChevronDown,
  UserX,
  AlertTriangle,
  RotateCcw,
} from "lucide-react";
import { formatISODateBR, getDayOfWeekNameBR, getDayOfWeekFromDate } from "../utils/helpers";
import { ModalGerenciarAusencias } from "./ModalGerenciarAusencias";

interface QuadroDiarioProps {
  selectedDate: string;
  selectedShift?: ShiftType;
  substitutions: Substitution[];
  absences?: AbsenceRecord[];
  teachers?: Teacher[];
  classes?: ClassGroup[];
  periods?: PeriodSlot[];
  onUpdateSubstitutionStatus: (subId: string, status: SubstitutionStatus) => void;
  onDeleteSubstitution: (subId: string) => void;
  onDeleteAbsence?: (absenceId: string, deleteRelatedSubstitutions?: boolean) => void;
  onDeleteAllSubstitutionsOnDate?: (date: string) => void;
  onClearAllAbsencesAndTests?: () => void;
  onNewSubstitutionClick: () => void;
}

export const QuadroDiario: React.FC<QuadroDiarioProps> = ({
  selectedDate,
  selectedShift = "manha",
  substitutions = [],
  absences = [],
  periods = INITIAL_PERIODS,
  onUpdateSubstitutionStatus,
  onDeleteSubstitution,
  onDeleteAbsence,
  onDeleteAllSubstitutionsOnDate,
  onClearAllAbsencesAndTests,
  onNewSubstitutionClick,
}) => {
  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [isAbsenceModalOpen, setIsAbsenceModalOpen] = useState(false);

  const dayOfWeekNumber = getDayOfWeekFromDate(selectedDate);
  const dayOfWeekName = getDayOfWeekNameBR(dayOfWeekNumber);

  // Filter substitutions for selected date
  const daySubstitutions = useMemo(() => {
    return (substitutions || []).filter((s) => {
      const matchDate = s.date === selectedDate;
      const matchShift =
        selectedShift === "all" ||
        !s.shift ||
        s.shift === selectedShift ||
        (selectedShift === "manha" && (s.periodNumber || 1) <= 5) ||
        (selectedShift === "tarde" && (s.periodNumber || 1) > 5);

      const absentName = s.originalTeacherName || "";
      const subName = s.substituteTeacherName || "";
      const groupName = s.classGroupName || "";
      const subjectName = s.subject || "";

      const matchSearch =
        searchTerm === "" ||
        absentName.toLowerCase().includes(searchTerm.toLowerCase()) ||
        subName.toLowerCase().includes(searchTerm.toLowerCase()) ||
        groupName.toLowerCase().includes(searchTerm.toLowerCase()) ||
        subjectName.toLowerCase().includes(searchTerm.toLowerCase());

      const currentStatus = s.substituteStatus || s.status || "pendente";
      const matchStatus = statusFilter === "all" || currentStatus === statusFilter;

      return matchDate && matchShift && matchSearch && matchStatus;
    });
  }, [substitutions, selectedDate, selectedShift, searchTerm, statusFilter]);

  // Group by period (1 to 7)
  const groupedByPeriod = useMemo(() => {
    const groups: { [key: number]: Substitution[] } = {
      1: [],
      2: [],
      3: [],
      4: [],
      5: [],
      6: [],
      7: [],
    };

    daySubstitutions.forEach((sub) => {
      const pNum = sub.periodNumber || 1;
      if (groups[pNum]) {
        groups[pNum].push(sub);
      } else {
        groups[1].push(sub);
      }
    });

    return groups;
  }, [daySubstitutions]);

  const totalCount = daySubstitutions.length;
  const confirmedCount = daySubstitutions.filter((s) => (s.substituteStatus || s.status) === "confirmada").length;
  const pendingCount = daySubstitutions.filter((s) => (s.substituteStatus || s.status) === "pendente").length;
  const rejectedCount = daySubstitutions.filter((s) => (s.substituteStatus || s.status) === "recusada").length;
  const cancelledCount = daySubstitutions.filter((s) => (s.substituteStatus || s.status) === "cancelada").length;

  const dayAbsencesCount = (absences || []).filter((a) => a.startDate === selectedDate).length;

  const statusStyles: Record<string, { bg: string; text: string; border: string }> = {
    confirmada: { bg: "bg-emerald-50 text-emerald-800", border: "border-emerald-300", text: "text-emerald-800" },
    pendente: { bg: "bg-amber-50 text-amber-800", border: "border-amber-300", text: "text-amber-800" },
    recusada: { bg: "bg-red-50 text-red-800", border: "border-red-300", text: "text-red-800" },
    cancelada: { bg: "bg-zinc-100 text-zinc-700", border: "border-zinc-300", text: "text-zinc-700" },
    concluida: { bg: "bg-blue-50 text-blue-800", border: "border-blue-300", text: "text-blue-800" },
  };

  const currentPeriods = (periods || INITIAL_PERIODS).filter((p) => {
    if (selectedShift === "manha") return p.periodNumber <= 5;
    if (selectedShift === "tarde") return p.periodNumber > 5;
    return true;
  });

  return (
    <div className="space-y-4">
      {/* Top Bar */}
      <div className="bg-white rounded-xl border border-zinc-200 p-4 shadow-2xs">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <h2 className="text-base font-bold text-zinc-900">
              Aulas Substituídas
            </h2>
            <span className="px-2 py-0.5 rounded-md text-xs font-medium bg-zinc-100 text-zinc-700">
              {formatISODateBR(selectedDate)} • {dayOfWeekName}
            </span>
          </div>

          <button
            id="btn-gerenciar-faltas"
            onClick={() => setIsAbsenceModalOpen(true)}
            className="inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg border border-zinc-200 hover:bg-zinc-50 text-zinc-700 text-xs font-semibold shadow-2xs transition-colors cursor-pointer"
          >
            <UserX className="w-3.5 h-3.5 text-rose-600" />
            <span>Faltas ({dayAbsencesCount})</span>
          </button>
        </div>

        {/* Filters and Search */}
        <div className="flex flex-col sm:flex-row items-center gap-2.5 mt-3 pt-3 border-t border-zinc-100">
          <div className="relative w-full sm:flex-1">
            <Search className="w-4 h-4 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Buscar turma, professor ou disciplina..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-9 pr-3 py-1.5 bg-zinc-50 border border-zinc-200 rounded-lg text-xs focus:outline-none focus:ring-1 focus:ring-indigo-500 focus:bg-white transition-all"
            />
          </div>

          <div className="flex items-center gap-2 w-full sm:w-auto">
            <div className="flex items-center gap-1.5 flex-1 sm:flex-initial">
              <Filter className="w-3.5 h-3.5 text-zinc-400 shrink-0" />
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="w-full sm:w-auto py-1.5 px-2.5 bg-zinc-50 border border-zinc-200 rounded-lg text-xs font-medium text-zinc-700 focus:outline-none focus:ring-1 focus:ring-indigo-500"
              >
                <option value="all">Todos ({totalCount})</option>
                <option value="confirmada">Confirmadas ({confirmedCount})</option>
                <option value="pendente">Pendentes ({pendingCount})</option>
                <option value="recusada">Recusadas ({rejectedCount})</option>
                <option value="cancelada">Canceladas ({cancelledCount})</option>
              </select>
            </div>

            {totalCount > 0 && onDeleteAllSubstitutionsOnDate && (
              <button
                onClick={() => {
                  if (
                    window.confirm(
                      `Deseja excluir as ${totalCount} substituição(ões) registradas para o dia ${formatISODateBR(
                        selectedDate
                      )}?`
                    )
                  ) {
                    onDeleteAllSubstitutionsOnDate(selectedDate);
                  }
                }}
                className="text-xs text-rose-600 hover:text-rose-700 hover:bg-rose-50 px-2.5 py-1.5 rounded-lg border border-rose-200 font-semibold transition-colors flex items-center gap-1 shrink-0 cursor-pointer"
                title="Excluir todas as substituições deste dia"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Limpar Dia</span>
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Main List grouped by period */}
      {totalCount === 0 ? (
        <div className="bg-white rounded-xl border border-zinc-200 p-10 text-center">
          <div className="w-10 h-10 rounded-xl bg-zinc-100 text-zinc-400 flex items-center justify-center mx-auto mb-2.5">
            <Clock className="w-5 h-5" />
          </div>
          <h3 className="text-sm font-semibold text-zinc-800">
            Nenhuma substituição neste dia e turno
          </h3>
          {dayAbsencesCount > 0 && (
            <div className="mt-3">
              <button
                onClick={() => setIsAbsenceModalOpen(true)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-rose-50 text-rose-700 hover:bg-rose-100 text-xs font-semibold transition-colors cursor-pointer"
              >
                <UserX className="w-3.5 h-3.5" />
                <span>Ver Faltas ({dayAbsencesCount})</span>
              </button>
            </div>
          )}
        </div>
      ) : (
        <div className="space-y-4">
          {currentPeriods.map((period) => {
            const pNum = period.periodNumber;
            const periodSubs = groupedByPeriod[pNum] || [];
            if (periodSubs.length === 0) return null;

            return (
              <div key={pNum} className="space-y-1.5">
                {/* Period Section Header */}
                <div className="flex items-center gap-2 px-1 text-xs text-zinc-500 font-medium">
                  <span className="font-bold text-zinc-900">
                    {period.name} ({period.startTime} - {period.endTime})
                  </span>
                  <span>•</span>
                  <span>{periodSubs.length} {periodSubs.length === 1 ? "substituição" : "substituições"}</span>
                </div>

                {/* Direct Clean Cards */}
                <div className="space-y-1.5">
                  {periodSubs.map((sub) => {
                    const statusKey = sub.substituteStatus || sub.status || "pendente";
                    const statusStyle = statusStyles[statusKey] || statusStyles.pendente;

                    return (
                      <div
                        key={sub.id}
                        className="bg-white rounded-lg border border-zinc-200 px-4 py-3 hover:border-zinc-300 transition-all flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs"
                      >
                        {/* Turma, Disciplina e Professores */}
                        <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
                          {/* Turma */}
                          <span className="px-2 py-0.5 rounded bg-zinc-100 text-zinc-900 font-bold">
                            {sub.classGroupName}
                          </span>

                          {/* Disciplina */}
                          <span className="font-semibold text-zinc-900">
                            {sub.subject}
                          </span>

                          <span className="text-zinc-300 hidden sm:inline">|</span>

                          {/* Ausente -> Substituto */}
                          <div className="flex items-center gap-1.5">
                            <span className="text-zinc-500">
                              {sub.originalTeacherName}
                            </span>
                            <ArrowRight className="w-3 h-3 text-zinc-400 shrink-0" />
                            <span className="font-semibold text-indigo-700">
                              {sub.substituteTeacherName}
                            </span>
                          </div>
                        </div>

                        {/* Status Interativo e Exclusão */}
                        <div className="flex items-center gap-2 self-end sm:self-center shrink-0">
                          {/* Status Dropdown */}
                          <div className="relative">
                            <select
                              value={statusKey}
                              onChange={(e) =>
                                onUpdateSubstitutionStatus(sub.id, e.target.value as SubstitutionStatus)
                              }
                              className={`appearance-none cursor-pointer pl-2.5 pr-7 py-1 rounded-md text-xs font-semibold border transition-all focus:outline-none focus:ring-1 focus:ring-indigo-500 ${statusStyle.bg} ${statusStyle.border} ${statusStyle.text}`}
                            >
                              <option value="confirmada">Confirmada</option>
                              <option value="pendente">Pendente</option>
                              <option value="recusada">Recusada</option>
                              <option value="cancelada">Cancelada</option>
                            </select>
                            <ChevronDown className="w-3.5 h-3.5 absolute right-2 top-1/2 -translate-y-1/2 pointer-events-none opacity-60" />
                          </div>

                          {/* Botão de Excluir */}
                          <button
                            onClick={() => {
                              if (confirm(`Excluir substituição de ${sub.subject} (${sub.classGroupName})?`)) {
                                onDeleteSubstitution(sub.id);
                              }
                            }}
                            title="Excluir"
                            className="p-1.5 rounded-md text-zinc-400 hover:text-red-600 hover:bg-red-50 transition-colors cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Modal Gerenciar Ausências */}
      <ModalGerenciarAusencias
        isOpen={isAbsenceModalOpen}
        onClose={() => setIsAbsenceModalOpen(false)}
        absences={absences}
        substitutions={substitutions}
        selectedDate={selectedDate}
        onDeleteAbsence={(absenceId, deleteRelated) => {
          if (onDeleteAbsence) {
            onDeleteAbsence(absenceId, deleteRelated);
          }
        }}
        onDeleteAllTestAbsences={onClearAllAbsencesAndTests}
        onNewAbsenceClick={() => {
          setIsAbsenceModalOpen(false);
          onNewSubstitutionClick();
        }}
      />
    </div>
  );
};

