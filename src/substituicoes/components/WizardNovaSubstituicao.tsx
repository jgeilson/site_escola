import React, { useState, useMemo } from "react";
import {
  Teacher,
  ClassGroup,
  PeriodSlot,
  Substitution,
  AbsenceRecord,
  AbsenceReason,
  SubstituteCandidate,
  PaymentType,
  AffectedLesson,
} from "../types";
import { INITIAL_PERIODS, REASON_LABELS } from "../data/initialData";
import { findBestSubstitutes, getCoTeachingStatusForSlot } from "../utils/matcher";
import { getDayOfWeekFromDate, getDayOfWeekNameBR } from "../utils/helpers";
import confetti from "canvas-confetti";
import {
  UserX,
  CheckCircle2,
  AlertCircle,
  ArrowRight,
  ArrowLeft,
  Trash2,
  Users,
  Sparkles,
} from "lucide-react";

interface WizardNovaSubstituicaoProps {
  teachers: Teacher[];
  classes: ClassGroup[];
  periods: PeriodSlot[];
  absences: AbsenceRecord[];
  substitutions: Substitution[];
  defaultDate: string;
  onSaveSubstitutions: (newSubstitutions: Substitution[], newAbsence: AbsenceRecord | AbsenceRecord[]) => void;
  onCancel: () => void;
}

interface AbsentTeacherConfig {
  teacherId: string;
  reason: AbsenceReason;
  reasonDescription: string;
}

interface AllocationSlot {
  absentTeacherId: string;
  absentTeacherName: string;
  lesson: AffectedLesson;
  candidates: SubstituteCandidate[];
  selectedTeacherId: string;
  selectedTeacherName: string;
  matchScore: number;
  matchReasons: string[];
  isAiAssisted: boolean;
  paymentType: PaymentType;
  lessonPlanTopic: string;
  lessonPlanInstructions: string;
  isCoTeachingAllAbsent?: boolean;
  coTeachersList?: string[];
}

interface CoveredCoTeachingSlot {
  absentTeacherName: string;
  periodNumber: number;
  classGroupName: string;
  subject: string;
  presentCoTeachers: Teacher[];
}

export const WizardNovaSubstituicao: React.FC<WizardNovaSubstituicaoProps> = ({
  teachers,
  classes,
  periods,
  absences,
  substitutions,
  defaultDate,
  onSaveSubstitutions,
  onCancel,
}) => {
  const [step, setStep] = useState<1 | 2 | 3>(1);

  // Global Date for the substitution day
  const [startDate, setStartDate] = useState<string>(defaultDate);

  // Individualized absent teachers list
  const [absentConfigs, setAbsentConfigs] = useState<AbsentTeacherConfig[]>([]);
  const [currentSelectId, setCurrentSelectId] = useState<string>("");

  // Step 2 Allocations & Covered slots
  const [allocations, setAllocations] = useState<AllocationSlot[]>([]);
  const [coveredCoTeaching, setCoveredCoTeaching] = useState<CoveredCoTeachingSlot[]>([]);

  // Step 3 Created Results
  const [createdSubstitutions, setCreatedSubstitutions] = useState<Substitution[]>([]);

  const selectedTeacherIds = absentConfigs.map((c) => c.teacherId);
  const selectedTeachers = teachers.filter((t) => selectedTeacherIds.includes(t.id));
  const dayOfWeek = getDayOfWeekFromDate(startDate);
  const dayOfWeekName = getDayOfWeekNameBR(dayOfWeek);

  // Add teacher to absent list with their own individual default reason
  const handleAddTeacher = (id: string) => {
    if (!id) return;
    if (!absentConfigs.some((c) => c.teacherId === id)) {
      setAbsentConfigs((prev) => [
        ...prev,
        {
          teacherId: id,
          reason: "licenca_medica",
          reasonDescription: "",
        },
      ]);
    }
    setCurrentSelectId("");
  };

  // Remove teacher from absent list
  const handleRemoveTeacher = (id: string) => {
    setAbsentConfigs((prev) => prev.filter((c) => c.teacherId !== id));
  };

  // Update specific teacher's reason
  const handleUpdateTeacherReason = (id: string, newReason: AbsenceReason) => {
    setAbsentConfigs((prev) =>
      prev.map((c) => (c.teacherId === id ? { ...c, reason: newReason } : c))
    );
  };

  // Update specific teacher's custom note
  const handleUpdateTeacherNote = (id: string, note: string) => {
    setAbsentConfigs((prev) =>
      prev.map((c) => (c.teacherId === id ? { ...c, reasonDescription: note } : c))
    );
  };

  // When teacher(s) & date are chosen in Step 1, compute affected lessons and populate Step 2
  const handleProceedToStep2 = () => {
    if (absentConfigs.length === 0) {
      alert("Selecione pelo menos um professor ausente para continuar.");
      return;
    }

    const allAllocations: AllocationSlot[] = [];
    const allCoveredSlots: CoveredCoTeachingSlot[] = [];

    // Track assigned substitutes across slots in real time to avoid assigning the same substitute to 2 classes in the same period
    const assignedByPeriod: { [periodNumber: number]: Set<string> } = {
      1: new Set(),
      2: new Set(),
      3: new Set(),
      4: new Set(),
      5: new Set(),
      6: new Set(),
      7: new Set(),
    };

    let totalLessonsFound = 0;

    for (const teacher of selectedTeachers) {
      // Find teacher's assigned classes on this day of week, deduplicating any repeated slot definitions
      const seenSlotKeys = new Set<string>();
      const regularSlots = teacher.schedule.filter((slot) => {
        if (slot.dayOfWeek !== dayOfWeek || !slot.classGroupId) return false;
        const key = `${slot.periodNumber}-${slot.classGroupId}`;
        if (seenSlotKeys.has(key)) return false;
        seenSlotKeys.add(key);
        return true;
      });

      totalLessonsFound += regularSlots.length;

      for (const slot of regularSlots) {
        const coStatus = getCoTeachingStatusForSlot({
          teachers,
          absences,
          currentAbsentTeacherId: teacher.id,
          date: startDate,
          dayOfWeek,
          periodNumber: slot.periodNumber,
          classGroupId: slot.classGroupId!,
        });

        const classGroup = classes.find((c) => c.id === slot.classGroupId);
        const subject = slot.subject || teacher.mainSubject;

        if (coStatus.isCoTeaching && !coStatus.needsSubstitution) {
          // Co-teaching: at least one co-teacher is present! No substitution needed.
          allCoveredSlots.push({
            absentTeacherName: teacher.name,
            periodNumber: slot.periodNumber,
            classGroupName: slot.classGroupName || classGroup?.name || "Turma",
            subject,
            presentCoTeachers: coStatus.presentTeachers,
          });
        } else {
          // Needs substitution
          const affectedLesson: AffectedLesson = {
            date: startDate,
            dayOfWeek,
            periodNumber: slot.periodNumber,
            classGroupId: slot.classGroupId!,
            classGroupName: slot.classGroupName || classGroup?.name || "Turma",
            subject,
            room: classGroup?.room || "Sala Principal",
          };

          const currentlyAssigned: string[] = Array.from(assignedByPeriod[slot.periodNumber] || new Set<string>());

          // Run matcher excluding ALL selected absent teachers and any substitutes already assigned in this period
          const candidateList = findBestSubstitutes({
            teachers,
            absences,
            substitutions,
            absentTeacherId: teacher.id,
            allAbsentTeacherIds: selectedTeacherIds,
            currentlyAssignedInPeriod: currentlyAssigned,
            date: startDate,
            dayOfWeek,
            periodNumber: slot.periodNumber,
            subject,
            classGroupId: slot.classGroupId!,
            knowledgeArea: teacher.knowledgeArea,
            absentTeacher: teacher,
          });

          // Pick top candidate who is available and NOT yet assigned in this period
          const periodSet = assignedByPeriod[slot.periodNumber] || new Set();
          const topCandidate = candidateList.find(
            (c) => c.isAvailable && !periodSet.has(c.teacher.id)
          );

          if (topCandidate && topCandidate.isAvailable) {
            periodSet.add(topCandidate.teacher.id);
            assignedByPeriod[slot.periodNumber] = periodSet;
          }

          allAllocations.push({
            absentTeacherId: teacher.id,
            absentTeacherName: teacher.name,
            lesson: affectedLesson,
            candidates: candidateList,
            selectedTeacherId: topCandidate ? topCandidate.teacher.id : "",
            selectedTeacherName: topCandidate ? topCandidate.teacher.name : "Definir substituto manualmente",
            matchScore: topCandidate ? topCandidate.score : 0,
            matchReasons: topCandidate ? topCandidate.matchReasons : ["Necessita de alocação manual"],
            isAiAssisted: false,
            paymentType: "substituicao_regular",
            lessonPlanTopic: `Atividades de ${subject} para ${affectedLesson.classGroupName}`,
            lessonPlanInstructions: "Acompanhamento da turma e resolução de exercícios.",
            isCoTeachingAllAbsent: coStatus.isCoTeaching && coStatus.needsSubstitution,
            coTeachersList: coStatus.absentTeachers.map((t) => t.name),
          });
        }
      }
    }

    if (totalLessonsFound === 0) {
      alert(`Nenhum dos professores selecionados possui aulas regulares atribuídas na ${dayOfWeekName}.`);
      return;
    }

    // Sort allocations by periodNumber, then absentTeacherName
    allAllocations.sort((a, b) => {
      if (a.lesson.periodNumber !== b.lesson.periodNumber) {
        return a.lesson.periodNumber - b.lesson.periodNumber;
      }
      return a.absentTeacherName.localeCompare(b.absentTeacherName);
    });

    setCoveredCoTeaching(allCoveredSlots);
    setAllocations(allAllocations);
    setStep(2);
  };

  // Change selected substitute for a slot
  const handleSelectSubstitute = (index: number, teacherId: string) => {
    setAllocations((prev) => {
      const updated = [...prev];
      const slot = updated[index];
      const candidate = slot.candidates.find((c) => c.teacher.id === teacherId);

      if (candidate) {
        slot.selectedTeacherId = candidate.teacher.id;
        slot.selectedTeacherName = candidate.teacher.name;
        slot.matchScore = candidate.score;
        slot.matchReasons = candidate.matchReasons;
      } else {
        const directTeacher = teachers.find((t) => t.id === teacherId);
        slot.selectedTeacherId = teacherId;
        slot.selectedTeacherName = directTeacher?.name || "";
        slot.matchScore = 50;
        slot.matchReasons = ["Seleção manual"];
      }
      return updated;
    });
  };

  // Detect if any teacher is assigned to multiple classes in the same period
  const duplicateConflicts = useMemo(() => {
    const byPeriodAndTeacher = new Map<
      string,
      { teacherId: string; teacherName: string; periodNumber: number; classes: string[] }
    >();

    allocations.forEach((alloc) => {
      if (!alloc.selectedTeacherId) return;
      const key = `${alloc.lesson.periodNumber}-${alloc.selectedTeacherId}`;
      const existing = byPeriodAndTeacher.get(key);
      if (existing) {
        existing.classes.push(`${alloc.lesson.classGroupName} (${alloc.lesson.subject})`);
      } else {
        byPeriodAndTeacher.set(key, {
          teacherId: alloc.selectedTeacherId,
          teacherName: alloc.selectedTeacherName,
          periodNumber: alloc.lesson.periodNumber,
          classes: [`${alloc.lesson.classGroupName} (${alloc.lesson.subject})`],
        });
      }
    });

    const conflicts: {
      teacherId: string;
      teacherName: string;
      periodNumber: number;
      count: number;
      classes: string[];
    }[] = [];

    byPeriodAndTeacher.forEach((val) => {
      if (val.classes.length > 1) {
        conflicts.push({
          ...val,
          count: val.classes.length,
        });
      }
    });

    return conflicts;
  }, [allocations]);

  // Finalize and Save with individualized AbsenceRecords
  const handleFinalize = () => {
    if (absentConfigs.length === 0) return;

    // Strict validation: cannot confirm if a teacher is duplicated in the same period
    if (duplicateConflicts.length > 0) {
      const first = duplicateConflicts[0];
      alert(
        `Não é possível confirmar: ${first.teacherName} está alocado(a) em ${first.count} turmas diferentes no ${first.periodNumber}º horário (${first.classes.join(" e ")}).\n\nPor favor, selecione outro professor para uma das turmas para evitar duplicidade de horários.`
      );
      return;
    }

    // Check if any slot is missing a substitute
    const unassignedSlot = allocations.find((a) => !a.selectedTeacherId);
    if (unassignedSlot) {
      if (
        !window.confirm(
          `A aula de ${unassignedSlot.lesson.classGroupName} (${unassignedSlot.lesson.periodNumber}ª Aula) ainda não possui professor substituto selecionado.\n\nDeseja prosseguir mesmo assim?`
        )
      ) {
        return;
      }
    }

    const newAbsences: AbsenceRecord[] = absentConfigs.map((config, idx) => {
      const teacher = teachers.find((t) => t.id === config.teacherId);
      const teacherAllocations = allocations.filter((a) => a.absentTeacherId === config.teacherId);
      return {
        id: `abs-${Date.now()}-${idx}-${config.teacherId}`,
        teacherId: config.teacherId,
        teacherName: teacher?.name || "Professor",
        startDate,
        endDate: startDate,
        reason: config.reason,
        reasonDescription:
          config.reasonDescription || REASON_LABELS[config.reason]?.label || "Falta justificada",
        status: "coberta_total",
        affectedLessons: teacherAllocations.map((a) => a.lesson),
        createdAt: new Date().toISOString(),
      };
    });

    const newSubs: Substitution[] = allocations
      .filter((alloc) => alloc.selectedTeacherId)
      .map((alloc, idx) => {
        const periodObj = INITIAL_PERIODS.find((p) => p.periodNumber === alloc.lesson.periodNumber);
        return {
          id: `sub-${Date.now()}-${idx}-${alloc.lesson.periodNumber}`,
          absenceId: `abs-${Date.now()}-${alloc.absentTeacherId}`,
          date: startDate,
          dayOfWeek,
          periodNumber: alloc.lesson.periodNumber,
          periodLabel: periodObj?.name || `${alloc.lesson.periodNumber}ª Aula`,
          periodTime: periodObj ? `${periodObj.startTime} - ${periodObj.endTime}` : "07:00 - 07:50",
          shift: "manha",
          classGroupId: alloc.lesson.classGroupId,
          classGroupName: alloc.lesson.classGroupName,
          room: alloc.lesson.room,
          subject: alloc.lesson.subject,
          originalTeacherId: alloc.absentTeacherId,
          originalTeacherName: alloc.absentTeacherName,
          substituteTeacherId: alloc.selectedTeacherId,
          substituteTeacherName: alloc.selectedTeacherName,
          substituteStatus: "confirmada",
          paymentType: alloc.paymentType,
          lessonPlan: {
            topic: alloc.lessonPlanTopic,
            instructions: alloc.lessonPlanInstructions,
          },
          isAiAssisted: false,
          matchScore: alloc.matchScore,
          matchReasons: alloc.matchReasons,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        };
      });

    onSaveSubstitutions(newSubs, newAbsences);
    setCreatedSubstitutions(newSubs);
    setStep(3);

    // Festive confetti
    try {
      confetti({
        particleCount: 80,
        spread: 70,
        origin: { y: 0.6 },
      });
    } catch {
      // ignore
    }
  };

  // Helper to check if a substitute is assigned to another slot in the same period
  const isSubstituteAssignedInSamePeriod = (periodNumber: number, candidateId: string, currentSlotIdx: number) => {
    return allocations.some(
      (alloc, idx) =>
        idx !== currentSlotIdx &&
        alloc.lesson.periodNumber === periodNumber &&
        alloc.selectedTeacherId === candidateId
    );
  };

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      {/* Progress Steps */}
      <div className="bg-white rounded-xl border border-zinc-200 p-4 shadow-2xs">
        <div className="grid grid-cols-3 gap-2 text-center">
          <div
            className={`py-2 px-3 rounded-lg border transition-all ${
              step === 1
                ? "bg-indigo-50 border-indigo-200 text-indigo-900 font-bold"
                : "bg-zinc-50 border-zinc-200 text-zinc-600 font-medium"
            }`}
          >
            <span className="text-xs">
              1. Ausências {absentConfigs.length > 0 ? `(${absentConfigs.length})` : ""}
            </span>
          </div>

          <div
            className={`py-2 px-3 rounded-lg border transition-all ${
              step === 2
                ? "bg-indigo-50 border-indigo-200 text-indigo-900 font-bold"
                : "bg-zinc-50 border-zinc-200 text-zinc-400 font-medium"
            }`}
          >
            <span className="text-xs">2. Substitutos</span>
          </div>

          <div
            className={`py-2 px-3 rounded-lg border transition-all ${
              step === 3
                ? "bg-emerald-50 border-emerald-200 text-emerald-800 font-semibold"
                : "bg-zinc-50 border-zinc-200 text-zinc-400 font-medium"
            }`}
          >
            <span className="text-xs">3. Concluído</span>
          </div>
        </div>
      </div>

      {/* STEP 1: Absence Data */}
      {step === 1 && (
        <div className="bg-white rounded-xl border border-zinc-200 p-6 shadow-2xs space-y-5">
          {/* Global Date Select */}
          <div className="space-y-1.5 max-w-sm">
            <label className="text-xs font-semibold text-zinc-700">
              Data das Ausências *
            </label>
            <input
              id="input-absence-date"
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="w-full text-xs bg-zinc-50 border border-zinc-200 rounded-lg p-2.5 font-medium text-zinc-800 focus:bg-white focus:ring-1 focus:ring-indigo-500 focus:outline-none"
            />
            <span className="text-[11px] text-zinc-500 block">
              Dia correspondente: <strong>{dayOfWeekName}</strong>
            </span>
          </div>

          {/* Multiple Absent Teachers Selection with Individualized Details */}
          <div className="space-y-3 pt-3 border-t border-zinc-100">
            <div className="flex items-center justify-between">
              <label className="text-xs font-bold text-zinc-900 flex items-center gap-1.5">
                <UserX className="w-4 h-4 text-red-600" />
                <span>Professores Ausentes no Dia *</span>
              </label>
              {absentConfigs.length > 1 && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-semibold bg-purple-50 text-purple-700 border border-purple-200">
                  <Sparkles className="w-3 h-3" />
                  Alocação conjunta ({absentConfigs.length} ausências individualizadas)
                </span>
              )}
            </div>

            {/* Add Teacher Selector */}
            <div className="flex gap-2">
              <select
                id="select-absent-teacher"
                value={currentSelectId}
                onChange={(e) => handleAddTeacher(e.target.value)}
                className="flex-1 text-xs bg-zinc-50 border border-zinc-200 rounded-lg p-2.5 font-medium text-zinc-800 focus:bg-white focus:ring-1 focus:ring-indigo-500 focus:outline-none"
              >
                <option value="">-- Clique para adicionar professor ausente --</option>
                {teachers
                  .filter((t) => !selectedTeacherIds.includes(t.id))
                  .sort((a, b) => a.name.localeCompare(b.name))
                  .map((teacher) => (
                    <option key={teacher.id} value={teacher.id}>
                      {teacher.name} ({teacher.mainSubject} - {teacher.knowledgeArea})
                    </option>
                  ))}
              </select>
            </div>

            {/* Individualized Cards for Each Absent Teacher */}
            {absentConfigs.length === 0 ? (
              <div className="p-5 rounded-lg bg-zinc-50 border border-dashed border-zinc-300 text-center text-xs text-zinc-500">
                Selecione no campo acima os professores que faltarão nesta data para configurar o motivo individual de cada um.
              </div>
            ) : (
              <div className="space-y-3">
                {absentConfigs.map((config) => {
                  const teacher = teachers.find((t) => t.id === config.teacherId);
                  if (!teacher) return null;

                  const regularSlots = teacher.schedule.filter(
                    (slot) => slot.dayOfWeek === dayOfWeek && slot.classGroupId
                  );

                  return (
                    <div
                      key={config.teacherId}
                      className="p-4 rounded-xl border bg-zinc-50/60 border-zinc-200 space-y-3 text-xs"
                    >
                      {/* Teacher Header Bar */}
                      <div className="flex items-center justify-between border-b border-zinc-200/80 pb-2">
                        <div className="flex items-center gap-2">
                          <span className="w-2 h-2 rounded-full bg-red-500" />
                          <span className="font-bold text-sm text-zinc-900">
                            {teacher.name}
                          </span>
                          <span className="px-2 py-0.5 rounded bg-zinc-200/70 text-zinc-700 text-[11px] font-medium">
                            {teacher.mainSubject}
                          </span>
                          <span className="text-zinc-500 text-[11px]">
                            • {regularSlots.length} {regularSlots.length === 1 ? "aula afetada" : "aulas afetadas"} na {dayOfWeekName}
                          </span>
                        </div>

                        <button
                          onClick={() => handleRemoveTeacher(config.teacherId)}
                          title="Remover professor"
                          className="inline-flex items-center gap-1 text-zinc-400 hover:text-red-600 px-2 py-1 rounded hover:bg-red-50 transition-colors"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span className="text-[11px]">Remover</span>
                        </button>
                      </div>

                      {/* Individual Motive and Note Fields */}
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-1">
                        {/* Motivo Individual */}
                        <div className="space-y-1">
                          <label className="text-[11px] font-semibold text-zinc-600 block">
                            Motivo da Falta de {teacher.name.split(" ")[0]} *
                          </label>
                          <select
                            value={config.reason}
                            onChange={(e) =>
                              handleUpdateTeacherReason(config.teacherId, e.target.value as AbsenceReason)
                            }
                            className="w-full text-xs bg-white border border-zinc-200 rounded-lg p-2 font-medium text-zinc-800 focus:ring-1 focus:ring-indigo-500 focus:outline-none"
                          >
                            {Object.entries(REASON_LABELS).map(([key, val]) => (
                              <option key={key} value={key}>
                                {val.label}
                              </option>
                            ))}
                          </select>
                        </div>

                        {/* Detalhes / Observação Individual */}
                        <div className="space-y-1">
                          <label className="text-[11px] font-semibold text-zinc-600 block">
                            Observação / Justificativa Individual
                          </label>
                          <input
                            type="text"
                            placeholder="Ex: Consulta médica às 08h, Atestado de 1 dia, TRE..."
                            value={config.reasonDescription}
                            onChange={(e) =>
                              handleUpdateTeacherNote(config.teacherId, e.target.value)
                            }
                            className="w-full text-xs bg-white border border-zinc-200 rounded-lg p-2 font-medium text-zinc-800 focus:ring-1 focus:ring-indigo-500 focus:outline-none"
                          />
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {/* Context info for multiple teachers */}
            {absentConfigs.length > 1 && (
              <div className="p-3 rounded-lg bg-indigo-50/70 border border-indigo-200 text-xs text-indigo-900 flex items-start gap-2.5">
                <Users className="w-4 h-4 text-indigo-600 shrink-0 mt-0.5" />
                <p className="leading-relaxed text-[11px]">
                  <strong>Ajuste Conjunto Ativado:</strong> Cada professor terá sua ausência registrada individualmente (com motivo e observação próprios no banco de dados e relatórios), e o sistema encontrará os melhores substitutos simultâneos para não gerar conflito de horário entre as salas.
                </p>
              </div>
            )}
          </div>

          {/* Actions */}
          <div className="flex items-center justify-end gap-3 pt-3 border-t border-zinc-100">
            <button
              onClick={onCancel}
              className="px-4 py-2 rounded-lg border border-zinc-200 text-xs font-semibold text-zinc-600 hover:bg-zinc-50 cursor-pointer"
            >
              Cancelar
            </button>
            <button
              id="btn-step1-proceed"
              onClick={handleProceedToStep2}
              disabled={absentConfigs.length === 0}
              className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 disabled:cursor-not-allowed text-white text-xs font-bold transition-all shadow-xs cursor-pointer"
            >
              <span>Avançar para Alocação</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* STEP 2: Allocations */}
      {step === 2 && (
        <div className="space-y-4">
          {/* Header Summary in Step 2 */}
          <div className="bg-white rounded-xl border border-zinc-200 p-4 shadow-2xs flex flex-wrap items-center justify-between gap-3">
            <div>
              <span className="text-xs font-bold text-zinc-900 block">
                Alocação de Substitutos • {startDate} ({dayOfWeekName})
              </span>
              <p className="text-[11px] text-zinc-500">
                {selectedTeachers.map((t) => t.name).join(" e ")} • Total de {allocations.length} aula(s) para substituir
              </p>
            </div>

            <button
              onClick={() => setStep(1)}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-zinc-200 text-xs font-medium text-zinc-600 hover:bg-zinc-50 cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Editar ausências</span>
            </button>
          </div>

          {/* DUPLICATE CONFLICT WARNING BANNER */}
          {duplicateConflicts.length > 0 && (
            <div className="bg-red-50 border border-red-300 rounded-xl p-4 space-y-2 shadow-2xs">
              <div className="flex items-center gap-2 text-red-900 font-bold text-xs">
                <AlertCircle className="w-4 h-4 text-red-600 shrink-0" />
                <span>Atenção: Conflito de Duplicidade no Mesmo Horário!</span>
              </div>
              <div className="space-y-1.5 text-xs text-red-800">
                {duplicateConflicts.map((c, i) => (
                  <div key={i} className="p-2 rounded bg-white/80 border border-red-200">
                    <strong>{c.teacherName}</strong> está selecionado(a) em <strong>{c.count} turmas</strong> no mesmo <strong>{c.periodNumber}º horário</strong>: {c.classes.join(" e ")}.
                    <span className="block text-[11px] text-red-700 mt-0.5">
                      Por favor, escolha outro substituto para uma das aulas abaixo antes de confirmar.
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Co-teaching preserved alerts */}
          {coveredCoTeaching.length > 0 && (
            <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-3.5 space-y-1.5">
              <span className="text-xs font-bold text-emerald-950 block">
                Aulas Asseguradas por Codocência (Não necessitam de substituto):
              </span>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 text-xs text-emerald-900">
                {coveredCoTeaching.map((cov, i) => {
                  const presentNames = cov.presentCoTeachers.map((t) => t.name).join(", ");
                  return (
                    <div key={i} className="p-2 rounded bg-white/70 border border-emerald-200">
                      <strong>{cov.periodNumber}ª Aula</strong> • {cov.classGroupName} ({cov.subject})
                      <span className="block text-[11px] text-emerald-700">
                        Docente presente: {presentNames} (Ausente: {cov.absentTeacherName})
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* List of Affected Lessons Requiring Substitutions */}
          {allocations.length > 0 && (
            <div className="space-y-3">
              {allocations.map((slot, index) => {
                const periodObj = INITIAL_PERIODS.find((p) => p.periodNumber === slot.lesson.periodNumber);

                return (
                  <div
                    key={index}
                    className="bg-white rounded-xl border border-zinc-200 overflow-hidden shadow-2xs"
                  >
                    {/* Slot Header */}
                    <div className="bg-zinc-50 px-4 py-2.5 border-b border-zinc-200 flex flex-wrap items-center justify-between gap-2 text-xs">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="px-2 py-0.5 rounded-md bg-indigo-600 text-white font-bold">
                          {slot.lesson.periodNumber}ª Aula
                        </span>
                        <span className="font-bold text-zinc-900">
                          {slot.lesson.classGroupName}
                        </span>
                        <span className="text-zinc-600">
                          ({slot.lesson.subject})
                        </span>
                        <span className="text-zinc-400">
                          • {periodObj?.startTime} - {periodObj?.endTime}
                        </span>
                        <span className="px-2 py-0.5 rounded bg-red-50 text-red-700 border border-red-200 font-medium">
                          Ausente: {slot.absentTeacherName}
                        </span>
                      </div>
                    </div>

                    {/* Candidate Selector */}
                    <div className="p-4 space-y-2.5">
                      <label className="text-xs font-semibold text-zinc-700 block">
                        Escolher Professor Substituto:
                      </label>

                      {/* Top Candidates Cards */}
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        {slot.candidates
                          .filter((c) => c.isAvailable)
                          .slice(0, 4)
                          .map((candidate) => {
                            const isSelected = slot.selectedTeacherId === candidate.teacher.id;
                            const isAlreadyAssignedInThisPeriod = isSubstituteAssignedInSamePeriod(
                              slot.lesson.periodNumber,
                              candidate.teacher.id,
                              index
                            );

                            return (
                              <div
                                key={candidate.teacher.id}
                                onClick={() => handleSelectSubstitute(index, candidate.teacher.id)}
                                className={`p-3 rounded-lg border text-xs cursor-pointer transition-all ${
                                  isSelected
                                    ? "bg-indigo-50/80 border-indigo-400 ring-1 ring-indigo-400 shadow-2xs"
                                    : "bg-zinc-50 border-zinc-200 hover:border-zinc-300 hover:bg-zinc-100/60"
                                }`}
                              >
                                <div className="flex items-center justify-between">
                                  <span className="font-bold text-zinc-900">
                                    {candidate.teacher.name}
                                  </span>
                                  <div className="flex items-center gap-1">
                                    {isAlreadyAssignedInThisPeriod && !isSelected && (
                                      <span className="px-1.5 py-0.5 rounded text-[9px] font-bold bg-amber-100 text-amber-900 border border-amber-300">
                                        Em outro aula neste horário
                                      </span>
                                    )}
                                    {candidate.isPlanningTime ? (
                                      <span className="px-1.5 py-0.5 rounded text-[9px] font-bold bg-amber-100 text-amber-800 border border-amber-200">
                                        Planejamento
                                      </span>
                                    ) : (
                                      <span className="px-1.5 py-0.5 rounded text-[9px] font-bold bg-emerald-100 text-emerald-800 border border-emerald-200">
                                        Janela Livre
                                      </span>
                                    )}
                                    <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-zinc-200 text-zinc-700">
                                      {candidate.score}%
                                    </span>
                                  </div>
                                </div>
                                <div className="flex items-center justify-between text-[11px] text-zinc-500 mt-0.5">
                                  <span>{candidate.teacher.mainSubject}</span>
                                  <span className="font-medium text-zinc-700 bg-zinc-100 px-1.5 py-0.2 rounded">
                                    {candidate.totalWeeklyClasses}/27 aulas
                                  </span>
                                </div>
                              </div>
                            );
                          })}
                      </div>

                      {/* Dropdown for other teachers */}
                      <select
                        value={slot.selectedTeacherId}
                        onChange={(e) => handleSelectSubstitute(index, e.target.value)}
                        className="w-full text-xs bg-zinc-50 border border-zinc-200 rounded-lg p-2 font-medium text-zinc-700 focus:bg-white focus:outline-none mt-1"
                      >
                        <option value="">Ou selecione outro professor...</option>
                        {slot.candidates.map((c) => {
                          const isAlreadyInThisPeriod = isSubstituteAssignedInSamePeriod(
                            slot.lesson.periodNumber,
                            c.teacher.id,
                            index
                          );
                          const capacityLabel = `[${c.totalWeeklyClasses}/27 aulas]`;
                          const statusText = isAlreadyInThisPeriod
                            ? "(⚠️ Já alocado em outra turma neste horário)"
                            : !c.isAvailable
                            ? `(${c.conflictReason || "Indisponível"})`
                            : c.isPlanningTime
                            ? "(Em Planejamento)"
                            : "(Janela Livre)";

                          return (
                            <option key={c.teacher.id} value={c.teacher.id}>
                              {c.teacher.name} — {c.teacher.mainSubject} {capacityLabel} {statusText}
                            </option>
                          );
                        })}
                      </select>
                    </div>
                  </div>
                );
              })}

              {/* Step 2 Actions */}
              <div className="flex items-center justify-between pt-4 border-t border-zinc-200 bg-white p-4 rounded-xl">
                <button
                  onClick={() => setStep(1)}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border border-zinc-200 text-xs font-semibold text-zinc-700 hover:bg-zinc-50 cursor-pointer"
                >
                  <ArrowLeft className="w-4 h-4" />
                  <span>Voltar</span>
                </button>

                <button
                  id="btn-confirm-all-subs"
                  onClick={handleFinalize}
                  className="inline-flex items-center gap-2 px-6 py-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold transition-all shadow-xs cursor-pointer"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  <span>Confirmar Todas as Substituições</span>
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* STEP 3: Success Summary */}
      {step === 3 && (
        <div className="bg-white rounded-xl border border-zinc-200 p-6 shadow-2xs text-center space-y-6">
          <div className="w-14 h-14 rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center mx-auto">
            <CheckCircle2 className="w-8 h-8" />
          </div>

          <div>
            <h3 className="text-lg font-bold text-zinc-900">
              Substituições Registradas com Sucesso!
            </h3>
            <p className="text-xs text-zinc-500 mt-1">
              Todas as ausências e substituições foram cadastradas e já constam no Quadro de Substituições.
            </p>
          </div>

          {/* List of confirmed substitutions */}
          {createdSubstitutions.length > 0 && (
            <div className="text-left space-y-2 max-w-2xl mx-auto">
              <span className="text-xs font-bold text-zinc-800 block">
                Resumo das Alocações Realizadas:
              </span>

              <div className="space-y-1.5">
                {createdSubstitutions.map((sub) => (
                  <div
                    key={sub.id}
                    className="bg-zinc-50 border border-zinc-200 rounded-lg p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
                  >
                    <div>
                      <span className="font-bold text-zinc-900">
                        {sub.substituteTeacherName}
                      </span>
                      <span className="text-zinc-500 block text-[11px]">
                        Substituindo <strong>{sub.originalTeacherName}</strong> na {sub.periodLabel}
                      </span>
                    </div>

                    <span className="font-bold text-indigo-900 shrink-0">
                      {sub.classGroupName} • {sub.subject}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="pt-4 border-t border-zinc-100 flex justify-center">
            <button
              onClick={onCancel}
              className="px-6 py-2.5 rounded-lg bg-zinc-900 hover:bg-zinc-800 text-white text-xs font-semibold transition-colors cursor-pointer"
            >
              Ir para o Quadro de Substituições
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
