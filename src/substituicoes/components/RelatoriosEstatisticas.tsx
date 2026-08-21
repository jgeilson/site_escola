import React, { useState, useMemo } from "react";
import { Substitution, AbsenceRecord, Teacher } from "../types";
import { REASON_LABELS } from "../data/initialData";
import { formatISODateBR, exportSubstitutionsToCSV, exportStatsRankingToCSV, getWeekDateRange } from "../utils/helpers";
import {
  CheckCircle2,
  AlertTriangle,
  FileSpreadsheet,
  Printer,
  TrendingUp,
  PieChart,
  GraduationCap,
  Trash2,
  Search,
  Filter,
  Users,
  Calendar,
  X,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";

interface RelatoriosEstatisticasProps {
  substitutions: Substitution[];
  absences: AbsenceRecord[];
  teachers: Teacher[];
  onDeleteSubstitution?: (subId: string) => void;
  onClearAllSubstitutions?: () => void;
}

export const RelatoriosEstatisticas: React.FC<RelatoriosEstatisticasProps> = ({
  substitutions,
  absences,
  teachers,
  onDeleteSubstitution,
  onClearAllSubstitutions,
}) => {
  // Filters State
  const [selectedTeacherId, setSelectedTeacherId] = useState<string>("all");
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [startDate, setStartDate] = useState<string>("");
  const [endDate, setEndDate] = useState<string>("");

  // Week selection for workload/capacity monitoring (Monday to Friday)
  const [workloadDate, setWorkloadDate] = useState<string>(() => new Date().toISOString().slice(0, 10));

  const currentWeekInfo = useMemo(() => {
    return getWeekDateRange(workloadDate);
  }, [workloadDate]);

  const handlePrevWeek = () => {
    const [y, m, d] = workloadDate.split("-").map(Number);
    const date = new Date(y, m - 1, d);
    date.setDate(date.getDate() - 7);
    setWorkloadDate(date.toISOString().slice(0, 10));
  };

  const handleNextWeek = () => {
    const [y, m, d] = workloadDate.split("-").map(Number);
    const date = new Date(y, m - 1, d);
    date.setDate(date.getDate() + 7);
    setWorkloadDate(date.toISOString().slice(0, 10));
  };

  const handleCurrentWeek = () => {
    setWorkloadDate(new Date().toISOString().slice(0, 10));
  };

  // Filtered substitutions
  const filteredSubstitutions = useMemo(() => {
    return substitutions.filter((sub) => {
      // Date range filter
      if (startDate && sub.date < startDate) return false;
      if (endDate && sub.date > endDate) return false;

      // Teacher filter (both substitute and absent)
      if (selectedTeacherId !== "all") {
        if (
          sub.substituteTeacherId !== selectedTeacherId &&
          sub.originalTeacherId !== selectedTeacherId
        ) {
          return false;
        }
      }

      // Search query (term, class, teacher name)
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const matchClass = (sub.classGroupName || "").toLowerCase().includes(q);
        const matchSubject = (sub.subject || "").toLowerCase().includes(q);
        const matchOrig = (sub.originalTeacherName || "").toLowerCase().includes(q);
        const matchSub = (sub.substituteTeacherName || "").toLowerCase().includes(q);
        const matchDate = (sub.date || "").includes(q) || formatISODateBR(sub.date).includes(q);
        if (!matchClass && !matchSubject && !matchOrig && !matchSub && !matchDate) {
          return false;
        }
      }

      return true;
    });
  }, [substitutions, startDate, endDate, selectedTeacherId, searchQuery]);

  // Filtered absences
  const filteredAbsences = useMemo(() => {
    return absences.filter((abs) => {
      if (startDate && abs.date < startDate) return false;
      if (endDate && abs.date > endDate) return false;
      if (selectedTeacherId !== "all" && abs.teacherId !== selectedTeacherId) return false;
      return true;
    });
  }, [absences, startDate, endDate, selectedTeacherId]);

  // Aggregate stats (based on filtered data or global)
  const totalSubs = filteredSubstitutions.length;
  const confirmedSubs = filteredSubstitutions.filter(
    (s) => s.substituteStatus === "confirmada" || s.substituteStatus === "concluida"
  ).length;
  const pendingSubs = filteredSubstitutions.filter((s) => s.substituteStatus === "pendente").length;
  const coverageRate = totalSubs > 0 ? Math.round((confirmedSubs / totalSubs) * 100) : 100;

  // Absences by reason
  const reasonCounts: Record<string, number> = {};
  for (const abs of filteredAbsences) {
    let key = abs.reason || "outro";
    // Legacy mappings for backwards compatibility
    if (key === "declaracao_medica") key = "licenca_medica";
    else if (key === "capacitacao_curso") key = "capacitacao";
    else if (key === "compromisso_institucional") key = "capacitacao";
    else if (key === "motivo_particular") key = "declaracao";
    else if (key === "outros") key = "outro";
    
    reasonCounts[key] = (reasonCounts[key] || 0) + 1;
  }

  // Teacher Ranking / Workload strictly per weekly period (Monday to Friday of the selected week)
  const teacherRanking = useMemo(() => {
    const { startOfWeek, endOfWeek } = currentWeekInfo;

    return (teachers || [])
      .map((t) => {
        // Regular weekly classes in grade schedule (Monday to Friday)
        const regularClasses = (t?.schedule || []).filter(
          (s) => !!s.classGroupId || s.activityType === "aula"
        ).length;

        // Substitutions performed specifically in this selected week
        const weekSubsCount = (substitutions || []).filter(
          (s) =>
            s.substituteTeacherId === t.id &&
            s.substituteStatus !== "cancelada" &&
            s.substituteStatus !== "recusada" &&
            s.date >= startOfWeek &&
            s.date <= endOfWeek
        ).length;

        // All-time substitutions count (for historical record)
        const allTimeSubsCount = (substitutions || []).filter(
          (s) =>
            s.substituteTeacherId === t.id &&
            s.substituteStatus !== "cancelada" &&
            s.substituteStatus !== "recusada"
        ).length;

        // Absences in this week
        const teacherWeekAbsencesCount = (absences || []).filter(
          (a) => a.teacherId === t.id && a.date >= startOfWeek && a.date <= endOfWeek
        ).length;

        // Total classes in this week (regular + substitutions this week)
        const totalClassesWeek = regularClasses + weekSubsCount;
        const remainingCapacity = Math.max(0, 27 - totalClassesWeek);
        const isAtLimit = totalClassesWeek >= 27;

        return {
          id: t.id,
          name: t.name,
          subjects: Array.isArray(t?.subjects) ? t.subjects : (t?.mainSubject ? [t.mainSubject] : []),
          regularClasses,
          weekSubsCount,
          subsCount: weekSubsCount,
          allTimeSubsCount,
          absencesCount: teacherWeekAbsencesCount,
          hoursBank: t.hoursBank || 0,
          totalClasses: totalClassesWeek,
          remainingCapacity,
          isAtLimit,
          loadPercentage: Math.min(100, Math.round((totalClassesWeek / 27) * 100)),
        };
      })
      .sort((a, b) => b.totalClasses - a.totalClasses || b.weekSubsCount - a.weekSubsCount);
  }, [teachers, substitutions, absences, currentWeekInfo]);

  const handlePrintReport = () => {
    window.print();
  };

  const handleResetFilters = () => {
    setSelectedTeacherId("all");
    setSearchQuery("");
    setStartDate("");
    setEndDate("");
  };

  const hasActiveFilters =
    selectedTeacherId !== "all" ||
    searchQuery.trim() !== "" ||
    startDate !== "" ||
    endDate !== "";

  return (
    <div className="space-y-6">
      {/* Top Header Card */}
      <div className="bg-white rounded-xl border border-zinc-200 p-5 shadow-2xs">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="text-base font-bold text-zinc-900">
              Relatórios & Estatísticas
            </h2>
            <p className="text-xs text-zinc-500 mt-0.5">
              Consolidado de faltas, coberturas de aulas e carga horária docente
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => exportSubstitutionsToCSV(filteredSubstitutions)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white border border-zinc-200 hover:bg-zinc-50 text-zinc-800 text-xs font-semibold shadow-2xs transition-colors cursor-pointer"
              title="Exportar substituições filtradas para CSV limpo"
            >
              <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-600" />
              <span>Exportar CSV</span>
            </button>

            <button
              onClick={() =>
                exportStatsRankingToCSV(
                  teacherRanking.map((t) => ({
                    teacherName: t.name,
                    subsCount: t.subsCount,
                    hoursBank: t.hoursBank,
                    absencesCount: t.absencesCount,
                    subjects: t.subjects,
                  }))
                )
              }
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white border border-zinc-200 hover:bg-zinc-50 text-zinc-800 text-xs font-semibold shadow-2xs transition-colors cursor-pointer"
              title="Exportar ranking de professores para CSV"
            >
              <Users className="w-3.5 h-3.5 text-indigo-600" />
              <span>Ranking CSV</span>
            </button>

            <button
              onClick={handlePrintReport}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold shadow-xs transition-colors cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>Imprimir</span>
            </button>
          </div>
        </div>

        {/* Big Numbers KPI Cards */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mt-5 pt-4 border-t border-zinc-100">
          <div className="bg-indigo-50/70 border border-indigo-100 rounded-xl p-4">
            <div className="flex items-center justify-between text-indigo-700">
              <span className="text-xs font-bold uppercase tracking-wider">Taxa de Cobertura</span>
              <TrendingUp className="w-4 h-4" />
            </div>
            <div className="text-2xl font-black text-indigo-950 mt-1">{coverageRate}%</div>
            <span className="text-[11px] text-indigo-600 mt-0.5 block">
              {confirmedSubs} de {totalSubs} aulas cobertas
            </span>
          </div>

          <div className="bg-emerald-50/70 border border-emerald-100 rounded-xl p-4">
            <div className="flex items-center justify-between text-emerald-700">
              <span className="text-xs font-bold uppercase tracking-wider">Aulas Substituídas</span>
              <CheckCircle2 className="w-4 h-4" />
            </div>
            <div className="text-2xl font-black text-emerald-950 mt-1">{confirmedSubs}</div>
            <span className="text-[11px] text-emerald-600 mt-0.5 block">
              Horas-aula ministradas
            </span>
          </div>

          <div className="bg-amber-50/70 border border-amber-100 rounded-xl p-4">
            <div className="flex items-center justify-between text-amber-700">
              <span className="text-xs font-bold uppercase tracking-wider">Pendências</span>
              <AlertTriangle className="w-4 h-4" />
            </div>
            <div className="text-2xl font-black text-amber-950 mt-1">{pendingSubs}</div>
            <span className="text-[11px] text-amber-600 mt-0.5 block">
              Aguardando confirmação
            </span>
          </div>

          <div className="bg-zinc-50 border border-zinc-200 rounded-xl p-4">
            <div className="flex items-center justify-between text-zinc-600">
              <span className="text-xs font-bold uppercase tracking-wider">Faltas Registradas</span>
              <Calendar className="w-4 h-4" />
            </div>
            <div className="text-2xl font-black text-zinc-900 mt-1">{filteredAbsences.length}</div>
            <span className="text-[11px] text-zinc-500 mt-0.5 block">
              Ocorrências docentes no filtro
            </span>
          </div>
        </div>
      </div>

      {/* Filter Control Bar */}
      <div className="bg-white rounded-xl border border-zinc-200 p-4 shadow-2xs space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Filter className="w-4 h-4 text-zinc-500" />
            <span className="text-xs font-bold text-zinc-800">Filtros de Análise</span>
          </div>

          {hasActiveFilters && (
            <button
              onClick={handleResetFilters}
              className="inline-flex items-center gap-1 text-xs font-semibold text-rose-600 hover:text-rose-700 hover:underline cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
              <span>Limpar Filtros</span>
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
          {/* Search */}
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-zinc-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Buscar turma, professor..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-8 pr-2.5 py-1.5 text-xs rounded-lg border border-zinc-200 bg-zinc-50 focus:bg-white focus:outline-none focus:ring-1 focus:ring-indigo-500"
            />
          </div>

          {/* Teacher Selector */}
          <div>
            <select
              value={selectedTeacherId}
              onChange={(e) => setSelectedTeacherId(e.target.value)}
              className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-zinc-200 bg-zinc-50 focus:bg-white focus:outline-none focus:ring-1 focus:ring-indigo-500 font-medium text-zinc-800"
            >
              <option value="all">Todos os Professores</option>
              {[...teachers]
                .sort((a, b) => a.name.localeCompare(b.name))
                .map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name}
                  </option>
                ))}
            </select>
          </div>

          {/* Date Start */}
          <div className="flex items-center gap-1.5">
            <span className="text-[11px] text-zinc-500 font-medium whitespace-nowrap">De:</span>
            <input
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="w-full px-2 py-1 text-xs rounded-lg border border-zinc-200 bg-zinc-50 focus:bg-white focus:outline-none focus:ring-1 focus:ring-indigo-500"
            />
          </div>

          {/* Date End */}
          <div className="flex items-center gap-1.5">
            <span className="text-[11px] text-zinc-500 font-medium whitespace-nowrap">Até:</span>
            <input
              type="date"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              className="w-full px-2 py-1 text-xs rounded-lg border border-zinc-200 bg-zinc-50 focus:bg-white focus:outline-none focus:ring-1 focus:ring-indigo-500"
            />
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Absences by Reason Breakdown */}
        <div className="bg-white rounded-xl border border-zinc-200 p-5 shadow-2xs">
          <div className="flex items-center gap-2 mb-4">
            <PieChart className="w-4 h-4 text-indigo-600" />
            <h3 className="text-sm font-bold text-zinc-900">
              Distribuição de Faltas por Motivo
            </h3>
          </div>

          <div className="space-y-3">
            {Object.entries(REASON_LABELS).map(([reasonKey, reasonMeta]) => {
              const count = reasonCounts[reasonKey] || 0;
              const total = filteredAbsences.length;
              const pct = total > 0 ? Math.round((count / total) * 100) : 0;

              return (
                <div key={reasonKey} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-zinc-700">{reasonMeta.label}</span>
                    <span className="font-bold text-zinc-900">
                      {count} ({pct}%)
                    </span>
                  </div>
                  <div className="w-full bg-zinc-100 h-2 rounded-full overflow-hidden">
                    <div
                      className="bg-indigo-600 h-full rounded-full transition-all duration-500"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Teacher Workload & 27-Lesson Capacity */}
        <div className="bg-white rounded-xl border border-zinc-200 p-5 shadow-2xs">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-3 pb-3 border-b border-zinc-100">
            <div>
              <div className="flex items-center gap-2">
                <GraduationCap className="w-4 h-4 text-indigo-600" />
                <h3 className="text-sm font-bold text-zinc-900">
                  Carga Semanal & Teto de 27 Aulas
                </h3>
              </div>
              <p className="text-[11px] text-zinc-500 mt-0.5">
                Contagem semanal: Segunda a Sexta ({currentWeekInfo.label})
              </p>
            </div>

            {/* Week navigation buttons */}
            <div className="flex items-center gap-1 bg-zinc-50 p-1 rounded-lg border border-zinc-200">
              <button
                onClick={handlePrevWeek}
                className="p-1 rounded hover:bg-white text-zinc-600 hover:text-zinc-900 transition-colors"
                title="Semana anterior"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
              </button>
              <button
                onClick={handleCurrentWeek}
                className="px-2 py-0.5 text-[10px] font-bold text-indigo-700 hover:bg-white rounded transition-colors"
                title="Ir para a semana atual"
              >
                Hoje
              </button>
              <button
                onClick={handleNextWeek}
                className="p-1 rounded hover:bg-white text-zinc-600 hover:text-zinc-900 transition-colors"
                title="Próxima semana"
              >
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          <div className="space-y-3 max-h-[340px] overflow-y-auto pr-1">
            {teacherRanking.map((teacher, idx) => (
              <div
                key={teacher.id || idx}
                className="p-3 rounded-lg bg-zinc-50 border border-zinc-200/80 text-xs space-y-2"
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span
                      className={`w-5 h-5 rounded-full flex items-center justify-center font-bold text-[10px] ${
                        idx === 0
                          ? "bg-amber-100 text-amber-800"
                          : idx === 1
                          ? "bg-zinc-200 text-zinc-700"
                          : "bg-zinc-100 text-zinc-500"
                      }`}
                    >
                      {idx + 1}
                    </span>
                    <div>
                      <span className="font-bold text-zinc-900 block">{teacher.name}</span>
                      <span className="text-[10px] text-zinc-500">
                        {teacher.regularClasses} regulares + {teacher.weekSubsCount} subs. nesta semana
                        {teacher.allTimeSubsCount > teacher.weekSubsCount && (
                          <span className="text-zinc-400 font-normal"> ({teacher.allTimeSubsCount} no total geral)</span>
                        )}
                      </span>
                    </div>
                  </div>

                  <div className="text-right">
                    <span
                      className={`font-bold text-xs ${
                        teacher.isAtLimit
                          ? "text-rose-700 font-black"
                          : teacher.totalClasses >= 24
                          ? "text-amber-700"
                          : "text-indigo-900"
                      }`}
                    >
                      {teacher.totalClasses} / 27 aulas
                    </span>
                    <span className="text-[10px] text-zinc-500 block">
                      {teacher.isAtLimit
                        ? "Teto atingido na semana"
                        : `Restam ${teacher.remainingCapacity} vaga${teacher.remainingCapacity === 1 ? "" : "s"}`}
                    </span>
                  </div>
                </div>

                {/* Progress bar to 27 classes limit */}
                <div className="w-full bg-zinc-200 h-1.5 rounded-full overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all duration-500 ${
                      teacher.isAtLimit
                        ? "bg-rose-500"
                        : teacher.totalClasses >= 24
                        ? "bg-amber-500"
                        : "bg-indigo-600"
                    }`}
                    style={{ width: `${teacher.loadPercentage}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Printable / Viewable Report Table (Clean Columns) */}
      <div className="bg-white rounded-xl border border-zinc-200 p-6 shadow-2xs space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between border-b border-zinc-100 pb-3 gap-3">
          <div>
            <h3 className="text-sm font-bold text-zinc-900">
              Quadro Geral de Aulas Substituídas ({filteredSubstitutions.length})
            </h3>
            <span className="text-[11px] text-zinc-500">
              {hasActiveFilters
                ? "Exibindo apenas registros que atendem aos filtros aplicados acima."
                : "Histórico completo para conferência da Secretaria Escolar e Direção."}
            </span>
          </div>

          {substitutions.length > 0 && onClearAllSubstitutions && (
            <button
              onClick={() => {
                if (
                  window.confirm(
                    "Deseja excluir TODAS as aulas substituídas cadastradas no histórico?"
                  )
                ) {
                  onClearAllSubstitutions();
                }
              }}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-rose-200 text-rose-700 bg-rose-50 hover:bg-rose-100 text-xs font-semibold transition-colors cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Limpar Histórico</span>
            </button>
          )}
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="bg-zinc-50 text-zinc-600 font-bold uppercase tracking-wider text-[10px] border-b border-zinc-200">
                <th className="p-2.5">Data</th>
                <th className="p-2.5">Aula</th>
                <th className="p-2.5">Turma</th>
                <th className="p-2.5">Disciplina</th>
                <th className="p-2.5">Prof. Ausente</th>
                <th className="p-2.5">Prof. Substituto</th>
                <th className="p-2.5 text-right">Ação</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-100">
              {filteredSubstitutions.length === 0 ? (
                <tr>
                  <td colSpan={7} className="p-8 text-center text-zinc-500 italic">
                    Nenhuma aula substituída encontrada com os filtros selecionados.
                  </td>
                </tr>
              ) : (
                filteredSubstitutions.map((sub) => (
                  <tr key={sub.id} className="hover:bg-zinc-50/50">
                    <td className="p-2.5 font-medium">{formatISODateBR(sub.date)}</td>
                    <td className="p-2.5">{sub.periodLabel || `${sub.periodNumber}ª Aula`}</td>
                    <td className="p-2.5 font-semibold text-zinc-800">{sub.classGroupName}</td>
                    <td className="p-2.5 text-indigo-700 font-medium">{sub.subject}</td>
                    <td className="p-2.5 text-zinc-600">{sub.originalTeacherName}</td>
                    <td className="p-2.5 font-semibold text-zinc-900">{sub.substituteTeacherName}</td>
                    <td className="p-2.5 text-right">
                      {onDeleteSubstitution && (
                        <button
                          onClick={() => {
                            if (
                              window.confirm(
                                `Excluir substituição de ${sub.subject} (${sub.classGroupName}) em ${formatISODateBR(
                                  sub.date
                                )}?`
                              )
                            ) {
                              onDeleteSubstitution(sub.id);
                            }
                          }}
                          className="p-1 rounded text-zinc-400 hover:text-rose-600 hover:bg-rose-50 transition-colors"
                          title="Excluir aula substituída"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
