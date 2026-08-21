import React, { useState, useEffect } from "react";
import {
  Teacher,
  ClassGroup,
  PeriodSlot,
  Substitution,
  AbsenceRecord,
  ViewTab,
  ShiftType,
  SubstitutionStatus,
} from "./types";
import {
  INITIAL_CLASSES,
  INITIAL_PERIODS,
  INITIAL_TEACHERS,
  INITIAL_SUBSTITUTIONS,
  INITIAL_ABSENCES,
  getTodayDateString,
} from "./data/initialData";
import { Header } from "./components/Header";
import { QuadroDiario } from "./components/QuadroDiario";
import { WizardNovaSubstituicao } from "./components/WizardNovaSubstituicao";
import { GradeHoraria } from "./components/GradeHoraria";
import { RelatoriosEstatisticas } from "./components/RelatoriosEstatisticas";
import { ModalSheetsStatus } from "./components/ModalSheetsStatus";
import { exportSubstitutionsToCSV } from "./utils/helpers";

const STORAGE_KEYS = {
  TEACHERS: "substituifacil_teachers_v1",
  CLASSES: "substituifacil_classes_v1",
  SUBSTITUTIONS: "substituifacil_substitutions_v1",
  ABSENCES: "substituifacil_absences_v1",
};

function deduplicateTeachers(list: Teacher[]): Teacher[] {
  const seenIds = new Set<string>();
  const seenNames = new Set<string>();
  return list
    .filter((t) => {
      const lowerName = t.name.toLowerCase().trim();
      if (seenIds.has(t.id) || seenNames.has(lowerName)) {
        return false;
      }
      seenIds.add(t.id);
      seenNames.add(lowerName);
      return true;
    })
    .map((t) => {
      const seenSlots = new Set<string>();
      const uniqueSchedule = t.schedule.filter((s) => {
        const key = `${s.dayOfWeek}-${s.periodNumber}`;
        if (seenSlots.has(key)) return false;
        seenSlots.add(key);
        return true;
      });
      return { ...t, schedule: uniqueSchedule };
    })
    .sort((a, b) => a.name.localeCompare(b.name, "pt-BR", { sensitivity: "base" }));
}

function deduplicateSubstitutions(list: Substitution[]): Substitution[] {
  const seen = new Set<string>();
  return list.filter((sub) => {
    const key = `${sub.date}-${sub.periodNumber}-${sub.classGroupId}-${sub.originalTeacherId}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

function deduplicateAbsences(list: AbsenceRecord[]): AbsenceRecord[] {
  const seen = new Set<string>();
  return list.filter((abs) => {
    const key = `${abs.teacherId}-${abs.startDate}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

export function SubstituicoesApp() {
  const [currentTab, setCurrentTab] = useState<ViewTab>("quadro_diario");
  const [selectedDate, setSelectedDate] = useState<string>(getTodayDateString());
  const [selectedShift, setSelectedShift] = useState<ShiftType>("manha");
  const [isSheetsModalOpen, setIsSheetsModalOpen] = useState(false);
  const [isSyncing, setIsSyncing] = useState(false);
  const [isInitialLoadFinished, setIsInitialLoadFinished] = useState(false);

  // Local Storage State
  const [teachers, setTeachers] = useState<Teacher[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.TEACHERS);
      return saved ? deduplicateTeachers(JSON.parse(saved)) : deduplicateTeachers(INITIAL_TEACHERS);
    } catch {
      return deduplicateTeachers(INITIAL_TEACHERS);
    }
  });

  const [classes, setClasses] = useState<ClassGroup[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.CLASSES);
      return saved ? JSON.parse(saved) : INITIAL_CLASSES;
    } catch {
      return INITIAL_CLASSES;
    }
  });

  const [periods] = useState<PeriodSlot[]>(INITIAL_PERIODS);

  const [substitutions, setSubstitutions] = useState<Substitution[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.SUBSTITUTIONS);
      const parsed = saved ? JSON.parse(saved) : INITIAL_SUBSTITUTIONS;
      return deduplicateSubstitutions(parsed.filter((s: Substitution) => s.id !== "sub-1"));
    } catch {
      return deduplicateSubstitutions(INITIAL_SUBSTITUTIONS);
    }
  });

  const [absences, setAbsences] = useState<AbsenceRecord[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.ABSENCES);
      return saved ? deduplicateAbsences(JSON.parse(saved)) : deduplicateAbsences(INITIAL_ABSENCES);
    } catch {
      return deduplicateAbsences(INITIAL_ABSENCES);
    }
  });

  // Load initial data from Google Sheets API if available
  useEffect(() => {
    const loadFromSheets = async () => {
      try {
        const res = await fetch("/api/sheets/load", { method: "POST" });
        const json = await res.json();
        if (res.ok && json.success && json.data) {
          if (json.data.teachers && json.data.teachers.length > 0) {
            setTeachers(deduplicateTeachers(json.data.teachers));
          }
          if (json.data.classes && json.data.classes.length > 0) {
            setClasses(json.data.classes);
          }
          if (json.data.substitutions && json.data.substitutions.length > 0) {
            setSubstitutions(deduplicateSubstitutions(json.data.substitutions));
          }
          if (json.data.absences && json.data.absences.length > 0) {
            setAbsences(deduplicateAbsences(json.data.absences));
          }
        }
      } catch (e) {
        console.log("[Google Sheets Load Notice]: Usando dados locais.", e);
      } finally {
        setIsInitialLoadFinished(true);
      }
    };
    loadFromSheets();
  }, []);

  // Sync to Google Sheets
  const syncToSheets = async (overrideData?: {
    teachers?: Teacher[];
    classes?: ClassGroup[];
    substitutions?: Substitution[];
    absences?: AbsenceRecord[];
  }) => {
    const payload = {
      teachers: overrideData?.teachers ?? teachers,
      classes: overrideData?.classes ?? classes,
      substitutions: overrideData?.substitutions ?? substitutions,
      absences: overrideData?.absences ?? absences,
    };
    try {
      await fetch("/api/sheets/sync", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
    } catch (err) {
      console.error("[Google Sheets Auto-Sync Error]:", err);
    }
  };

  const handleManualSync = async () => {
    setIsSyncing(true);
    try {
      const res = await fetch("/api/sheets/sync", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ teachers, classes, substitutions, absences }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || "Erro ao sincronizar com Google Sheets.");
      }
    } catch (e) {
      console.error("Manual sync error:", e);
    } finally {
      setIsSyncing(false);
    }
  };

  // Auto-sync timer on changes
  useEffect(() => {
    if (!isInitialLoadFinished) return;
    const timer = setTimeout(() => {
      syncToSheets();
    }, 1500);
    return () => clearTimeout(timer);
  }, [teachers, classes, substitutions, absences, isInitialLoadFinished]);

  const handleUpdateTeachers = (newTeachers: Teacher[]) => {
    setTeachers(newTeachers);
    syncToSheets({ teachers: newTeachers });
  };

  const handleUpdateClasses = (newClasses: ClassGroup[]) => {
    setClasses(newClasses);
    syncToSheets({ classes: newClasses });
  };

  // Save changes to localStorage
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.TEACHERS, JSON.stringify(teachers));
    } catch (e) {
      console.error("Error saving teachers to localStorage:", e);
    }
  }, [teachers]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.CLASSES, JSON.stringify(classes));
    } catch (e) {
      console.error("Error saving classes to localStorage:", e);
    }
  }, [classes]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.SUBSTITUTIONS, JSON.stringify(substitutions));
    } catch (e) {
      console.error("Error saving substitutions to localStorage:", e);
    }
  }, [substitutions]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.ABSENCES, JSON.stringify(absences));
    } catch (e) {
      console.error("Error saving absences to localStorage:", e);
    }
  }, [absences]);

  const handleUpdateStatus = (id: string, newStatus: SubstitutionStatus) => {
    setSubstitutions((prev) =>
      prev.map((sub) =>
        sub.id === id ? { ...sub, substituteStatus: newStatus, status: newStatus } : sub
      )
    );
  };

  const handleDeleteSubstitution = (id: string) => {
    setSubstitutions((prev) => prev.filter((sub) => sub.id !== id));
  };

  const handleDeleteAllSubstitutionsOnDate = (date: string) => {
    setSubstitutions((prev) => prev.filter((sub) => sub.date !== date));
  };

  const handleClearAllSubstitutions = () => {
    setSubstitutions([]);
  };

  const handleDeleteAbsence = (absenceId: string, deleteRelatedSubstitutions: boolean = true) => {
    const targetAbsence = absences.find((a) => a.id === absenceId);
    if (!targetAbsence) {
      setAbsences((prev) => prev.filter((a) => a.id !== absenceId));
      return;
    }
    setAbsences((prev) => prev.filter((a) => a.id !== absenceId));
    if (deleteRelatedSubstitutions) {
      setSubstitutions((prev) =>
        prev.filter((sub) => {
          if (sub.absenceId && sub.absenceId === absenceId) return false;
          if (
            sub.date === targetAbsence.startDate &&
            sub.originalTeacherId === targetAbsence.teacherId
          ) {
            return false;
          }
          return true;
        })
      );
    }
  };

  const handleClearAllAbsencesAndTests = () => {
    setAbsences([]);
    setSubstitutions([]);
  };

  const handleSaveSubstitutionsWizard = (
    newSubs: Substitution[],
    newAbsence: AbsenceRecord | AbsenceRecord[]
  ) => {
    const absencesArray = Array.isArray(newAbsence) ? newAbsence : [newAbsence];

    setSubstitutions((prev) => {
      const newKeys = new Set(
        newSubs.map((s) => `${s.date}-${s.periodNumber}-${s.classGroupId}-${s.originalTeacherId}`)
      );
      const filteredPrev = prev.filter(
        (s) => !newKeys.has(`${s.date}-${s.periodNumber}-${s.classGroupId}-${s.originalTeacherId}`)
      );
      return deduplicateSubstitutions([...newSubs, ...filteredPrev]);
    });

    setAbsences((prev) => {
      const newAbsenceKeys = new Set(absencesArray.map((a) => `${a.teacherId}-${a.startDate}`));
      const filteredPrev = prev.filter((a) => !newAbsenceKeys.has(`${a.teacherId}-${a.startDate}`));
      return deduplicateAbsences([...absencesArray, ...filteredPrev]);
    });

    setCurrentTab("quadro_diario");
  };

  const daySubs = substitutions.filter((s) => s.date === selectedDate);
  const pendingCount = daySubs.filter((s) => s.status === "pendente").length;
  const confirmedCount = daySubs.filter(
    (s) => s.status === "confirmada" || s.status === "concluida"
  ).length;

  return (
    <div className="bg-zinc-50 rounded-2xl shadow-xs overflow-hidden text-zinc-900 border border-zinc-200">
      <Header
        currentTab={currentTab}
        setCurrentTab={setCurrentTab}
        selectedDate={selectedDate}
        setSelectedDate={setSelectedDate}
        selectedShift={selectedShift}
        setSelectedShift={setSelectedShift}
        pendingCount={pendingCount}
        confirmedCount={confirmedCount}
        totalSubstitutionsToday={daySubs.length}
        onExportCSV={() => exportSubstitutionsToCSV(substitutions)}
        onOpenSheetsStatus={() => setIsSheetsModalOpen(true)}
      />

      {isSheetsModalOpen && (
        <ModalSheetsStatus
          onClose={() => setIsSheetsModalOpen(false)}
          onSync={handleManualSync}
          isSyncing={isSyncing}
        />
      )}

      <div className="p-4 sm:p-6 lg:p-8">
        {currentTab === "grade_horaria" && (
          <GradeHoraria
            teachers={teachers}
            classes={classes}
            periods={periods}
            substitutions={substitutions}
            selectedDate={selectedDate}
            onUpdateTeachers={handleUpdateTeachers}
            onUpdateClasses={handleUpdateClasses}
          />
        )}
        {currentTab === "quadro_diario" && (
          <QuadroDiario
            teachers={teachers}
            classes={classes}
            periods={periods}
            substitutions={substitutions}
            absences={absences}
            selectedDate={selectedDate}
            selectedShift={selectedShift}
            onUpdateSubstitutionStatus={handleUpdateStatus}
            onDeleteSubstitution={handleDeleteSubstitution}
            onDeleteAbsence={handleDeleteAbsence}
            onDeleteAllSubstitutionsOnDate={handleDeleteAllSubstitutionsOnDate}
            onClearAllAbsencesAndTests={handleClearAllAbsencesAndTests}
            onNewSubstitutionClick={() => setCurrentTab("nova_substituicao")}
          />
        )}
        {currentTab === "nova_substituicao" && (
          <WizardNovaSubstituicao
            teachers={teachers}
            classes={classes}
            periods={periods}
            absences={absences}
            substitutions={substitutions}
            defaultDate={selectedDate}
            onSaveSubstitutions={handleSaveSubstitutionsWizard}
            onCancel={() => setCurrentTab("quadro_diario")}
          />
        )}
        {currentTab === "relatorios" && (
          <RelatoriosEstatisticas
            teachers={teachers}
            substitutions={substitutions}
            absences={absences}
            onDeleteSubstitution={handleDeleteSubstitution}
            onClearAllSubstitutions={handleClearAllSubstitutions}
          />
        )}
      </div>
    </div>
  );
}
