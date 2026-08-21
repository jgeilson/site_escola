import React, { useState } from "react";
import * as XLSX from "xlsx";
import { Teacher, ClassGroup, PeriodSlot, Substitution, TeacherScheduleSlot } from "../types";
import { getDayOfWeekNameBR } from "../utils/helpers";
import {
  Calendar,
  Clock,
  Users,
  Grid,
  Sparkles,
  Search,
  Filter,
  CheckCircle2,
  AlertCircle,
  FileSpreadsheet,
  Download,
  Upload,
  Plus,
  Edit3,
  BookOpen,
  LayoutGrid,
  Table as TableIcon
} from "lucide-react";
import { ModalImportarGrade } from "./ModalImportarGrade";
import { ModalEditarAula } from "./ModalEditarAula";
import { generateSchoolTemplateWorkbook } from "../utils/excelScheduleParser";

interface GradeHorariaProps {
  teachers: Teacher[];
  classes: ClassGroup[];
  periods: PeriodSlot[];
  substitutions: Substitution[];
  selectedDate: string;
  onUpdateTeachers: (teachers: Teacher[]) => void;
  onUpdateClasses: (classes: ClassGroup[]) => void;
}

export const GradeHoraria: React.FC<GradeHorariaProps> = ({
  teachers,
  classes,
  periods,
  substitutions,
  selectedDate,
  onUpdateTeachers,
  onUpdateClasses,
}) => {
  const [activeViewMode, setActiveViewMode] = useState<"aba_turma" | "quadro_geral" | "professores">("aba_turma");
  const [selectedClassId, setSelectedClassId] = useState<string>(classes[0]?.id || "");
  const [selectedDay, setSelectedDay] = useState<1 | 2 | 3 | 4 | 5>(1);
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [isImportModalOpen, setIsImportModalOpen] = useState<boolean>(false);

  // Edit slot modal state
  const [editingSlot, setEditingSlot] = useState<{
    dayOfWeek: 1 | 2 | 3 | 4 | 5;
    periodNumber: number;
    classGroup: ClassGroup;
    currentTeacher?: Teacher;
    currentSubject?: string;
  } | null>(null);

  const days: Array<{ day: 1 | 2 | 3 | 4 | 5; label: string; short: string }> = [
    { day: 1, label: "Segunda-feira", short: "Segunda" },
    { day: 2, label: "Terça-feira", short: "Terça" },
    { day: 3, label: "Quarta-feira", short: "Quarta" },
    { day: 4, label: "Quinta-feira", short: "Quinta" },
    { day: 5, label: "Sexta-feira", short: "Sexta" },
  ];

  // Active class for single sheet view
  const currentClass = classes.find((c) => c.id === selectedClassId) || classes[0];

  // Filter and sort teachers alphabetically by name
  const filteredTeachers = teachers
    .filter((t) => {
      if (!searchQuery.trim()) return true;
      const q = searchQuery.toLowerCase();
      return (
        t.name.toLowerCase().includes(q) ||
        t.mainSubject.toLowerCase().includes(q) ||
        t.knowledgeArea.toLowerCase().includes(q)
      );
    })
    .sort((a, b) => a.name.localeCompare(b.name, "pt-BR", { sensitivity: "base" }));

  // Filter classes
  const filteredClasses = classes.filter((c) => {
    if (!searchQuery.trim()) return true;
    const q = searchQuery.toLowerCase();
    return (
      c.name.toLowerCase().includes(q) ||
      c.room.toLowerCase().includes(q) ||
      c.segment.toLowerCase().includes(q)
    );
  });

  // Handler to apply imported schedule
  const handleApplySchedule = (updatedTeachers: Teacher[], updatedClasses: ClassGroup[]) => {
    onUpdateTeachers(updatedTeachers);
    onUpdateClasses(updatedClasses);
    if (updatedClasses.length > 0) {
      setSelectedClassId(updatedClasses[0].id);
    }
  };

  // Download template directly
  const handleDownloadTemplate = () => {
    const buffer = generateSchoolTemplateWorkbook();
    const blob = new Blob([buffer], {
      type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "Modelo_Grade_Horaria_Escola_Por_Abas.xlsx";
    a.click();
    URL.revokeObjectURL(url);
  };

  // Handler to save single slot change
  const handleSaveSlot = (
    dayOfWeek: 1 | 2 | 3 | 4 | 5,
    periodNumber: number,
    classGroupId: string,
    teacherId: string | null,
    subject: string
  ) => {
    const targetClass = classes.find((c) => c.id === classGroupId);
    if (!targetClass) return;

    // Remove this slot from all teachers first
    const newTeachers = teachers.map((t) => {
      const filteredSchedule = t.schedule.filter(
        (s) =>
          !(
            s.dayOfWeek === dayOfWeek &&
            s.periodNumber === periodNumber &&
            s.classGroupId === classGroupId
          )
      );

      // If this teacher is the selected one, add the slot
      if (teacherId && t.id === teacherId) {
        const cleanedSchedule = filteredSchedule.filter(
          (s) => !(s.dayOfWeek === dayOfWeek && s.periodNumber === periodNumber)
        );

        cleanedSchedule.push({
          dayOfWeek,
          periodNumber,
          classGroupId: targetClass.id,
          classGroupName: targetClass.name,
          subject: subject || t.mainSubject,
          isFreeWindow: false,
        });

        return {
          ...t,
          schedule: cleanedSchedule,
        };
      }

      return {
        ...t,
        schedule: filteredSchedule,
      };
    });

    onUpdateTeachers(newTeachers);
  };

  // Export current schedule to multi-tab Excel
  const handleExportFullScheduleExcel = () => {
    const wb = XLSX.utils.book_new();

    for (const cls of classes) {
      const wsData: any[][] = [
        ["HORÁRIO", "Segunda", "Terça", "Quarta", "Quinta", "Sexta"],
      ];

      for (const period of periods) {
        // Add interval banner before period 3
        if (period.periodNumber === 3) {
          wsData.push(["INTERVALO (09:10 às 09:30)", "", "", "", "", ""]);
        }
        // Add lunch banner before period 6
        if (period.periodNumber === 6) {
          wsData.push(["ALMOÇO (12:00 às 13:20)", "", "", "", "", ""]);
        }

        const row: string[] = [period.startTime];

        for (let day = 1 as 1 | 2 | 3 | 4 | 5; day <= 5; day++) {
          const teacher = teachers.find((t) =>
            t.schedule.some(
              (s) =>
                s.dayOfWeek === day &&
                s.periodNumber === period.periodNumber &&
                s.classGroupId === cls.id
            )
          );

          const slot = teacher?.schedule.find(
            (s) =>
              s.dayOfWeek === day &&
              s.periodNumber === period.periodNumber &&
              s.classGroupId === cls.id
          );

          if (teacher) {
            row.push(`${(slot?.subject || teacher.mainSubject).toUpperCase()}\n${teacher.name.toUpperCase()}`);
          } else {
            row.push("");
          }
        }
        wsData.push(row);
      }

      const ws = XLSX.utils.aoa_to_sheet(wsData);
      XLSX.utils.book_append_sheet(wb, ws, cls.name.replace(/[:\\/?*\[\]]/g, "_").slice(0, 31));
    }

    XLSX.writeFile(wb, `Grade_Horaria_Escolar_${new Date().toISOString().slice(0, 10)}.xlsx`);
  };

  // Helper to find teacher and slot for a given day, period, class
  const getSlotInfo = (clsId: string, day: 1 | 2 | 3 | 4 | 5, periodNum: number) => {
    const assignedTeachers = teachers.filter((t) =>
      t.schedule.some(
        (s) =>
          s.dayOfWeek === day &&
          s.periodNumber === periodNum &&
          s.classGroupId === clsId
      )
    );

    if (assignedTeachers.length === 0) return null;

    const primaryTeacher = assignedTeachers[0];
    const slot = primaryTeacher.schedule.find(
      (s) =>
        s.dayOfWeek === day &&
        s.periodNumber === periodNum &&
        s.classGroupId === clsId
    );

    const teacherNames = assignedTeachers.map((t) => t.name.replace(/^Profª?\.?\s*/i, "")).join(", ");

    return {
      primaryTeacher,
      allTeachers: assignedTeachers,
      subject: slot?.subject || primaryTeacher.mainSubject,
      teacherNames,
    };
  };

  return (
    <div className="space-y-6">
      {/* Top Banner: Module Title & Actions */}
      <div className="bg-white rounded-2xl border border-zinc-200 p-6 shadow-2xs">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-lg bg-indigo-50 text-indigo-600 flex items-center justify-center font-bold">
                <TableIcon className="w-4 h-4" />
              </div>
              <div>
                <h2 className="text-xl font-bold text-zinc-900 leading-tight">
                  Horário Atual
                </h2>
              </div>
            </div>
          </div>

          {/* Action Buttons */}
          <div className="flex flex-wrap items-center gap-2">
            <button
              id="btn-import-spreadsheet"
              onClick={() => setIsImportModalOpen(true)}
              className="inline-flex items-center gap-2 px-3.5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-xs font-semibold transition-all shadow-xs"
            >
              <Upload className="w-3.5 h-3.5" />
              <span>Importar Planilha</span>
            </button>
          </div>
        </div>

        {/* View Mode Selector Tabs */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mt-5 pt-5 border-t border-zinc-100">
          <div className="flex items-center gap-1 bg-zinc-100 p-1 rounded-xl">
            <button
              id="view-mode-aba-turma"
              onClick={() => setActiveViewMode("aba_turma")}
              className={`flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-bold transition-all ${
                activeViewMode === "aba_turma"
                  ? "bg-white text-zinc-900 shadow-2xs"
                  : "text-zinc-600 hover:text-zinc-900"
              }`}
            >
              <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-600" />
              <span>Grade Geral</span>
            </button>

            <button
              id="view-mode-quadro-geral"
              onClick={() => setActiveViewMode("quadro_geral")}
              className={`flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-bold transition-all ${
                activeViewMode === "quadro_geral"
                  ? "bg-white text-zinc-900 shadow-2xs"
                  : "text-zinc-600 hover:text-zinc-900"
              }`}
            >
              <LayoutGrid className="w-3.5 h-3.5 text-indigo-600" />
              <span>Grade Por Dia</span>
            </button>

            <button
              id="view-mode-professores"
              onClick={() => setActiveViewMode("professores")}
              className={`flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-bold transition-all ${
                activeViewMode === "professores"
                  ? "bg-white text-zinc-900 shadow-2xs"
                  : "text-zinc-600 hover:text-zinc-900"
              }`}
            >
              <Users className="w-3.5 h-3.5 text-indigo-600" />
              <span>Grade Por Professores</span>
            </button>
          </div>

          {(activeViewMode === "quadro_geral" || activeViewMode === "professores") && (
            <div className="flex items-center gap-1.5 overflow-x-auto pb-1 scrollbar-none">
              {days.map((d) => (
                <button
                  key={d.day}
                  onClick={() => setSelectedDay(d.day)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap transition-all ${
                    selectedDay === d.day
                      ? "bg-indigo-600 text-white shadow-xs"
                      : "bg-zinc-50 text-zinc-700 hover:bg-zinc-100 border border-zinc-200"
                  }`}
                >
                  {d.short}
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* MODE 1: VISUAL DA PLANILHA (ABA POR TURMA - IDÊNTICO À IMAGEM) */}
      {activeViewMode === "aba_turma" && currentClass && (
        <div className="space-y-4">
          {/* Class Tabs (Like Excel Sheets at bottom/top) */}
          <div className="bg-white p-3 rounded-2xl border border-zinc-200 shadow-2xs">
            <div className="flex items-center justify-between gap-3 mb-2 px-1">
              <span className="text-xs font-bold text-zinc-700 flex items-center gap-1.5">
                <FileSpreadsheet className="w-4 h-4 text-emerald-600" />
                Selecione a Turma:
              </span>
              <span className="text-[11px] text-zinc-500 font-medium">
                {classes.length} Turmas disponíveis
              </span>
            </div>

            <div className="flex items-center gap-1.5 overflow-x-auto pb-1 scrollbar-none">
              {classes.map((cls) => (
                <button
                  key={cls.id}
                  onClick={() => setSelectedClassId(cls.id)}
                  className={`px-4 py-2 rounded-xl text-xs font-bold whitespace-nowrap transition-all border ${
                    selectedClassId === cls.id
                      ? "bg-emerald-600 text-white border-emerald-600 shadow-xs"
                      : "bg-zinc-50 text-zinc-700 hover:bg-zinc-100 border-zinc-200"
                  }`}
                >
                  {cls.name}
                </button>
              ))}
            </div>
          </div>

          {/* Spreadsheet Table: Formatted Exactly like the user's Excel image */}
          <div className="bg-white rounded-2xl border border-zinc-300 overflow-hidden shadow-sm">
            {/* Class Title Header */}
            <div className="bg-zinc-800 text-white px-5 py-3 flex items-center justify-between">
              <div>
                <span className="text-xs uppercase tracking-wider text-zinc-400 font-semibold">Grade Horária da Turma</span>
                <h3 className="text-base font-extrabold text-white">{currentClass.name}</h3>
              </div>
              <div className="text-right">
                <span className="text-xs text-zinc-300 font-medium">
                  {currentClass.room || "Sala Principal"} • {currentClass.segment}
                </span>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-center border-collapse min-w-[750px]">
                <thead>
                  {/* Excel Blue Header Row: #1e70ba */}
                  <tr className="bg-[#1e70ba] text-white font-bold text-xs">
                    <th className="p-3 w-28 border border-[#175b97] uppercase tracking-wide">
                      HORÁRIO
                    </th>
                    <th className="p-3 border border-[#175b97] w-1/5">Segunda</th>
                    <th className="p-3 border border-[#175b97] w-1/5">Terça</th>
                    <th className="p-3 border border-[#175b97] w-1/5">Quarta</th>
                    <th className="p-3 border border-[#175b97] w-1/5">Quinta</th>
                    <th className="p-3 border border-[#175b97] w-1/5">Sexta</th>
                  </tr>
                </thead>
                <tbody className="text-xs font-medium">
                  {/* Aula 1 (07:30) */}
                  <tr>
                    <td className="p-3 font-bold bg-[#f2f2f2] text-zinc-800 border border-zinc-300">
                      07:30
                    </td>
                    {[1, 2, 3, 4, 5].map((dayNum) => {
                      const slot = getSlotInfo(currentClass.id, dayNum as 1 | 2 | 3 | 4 | 5, 1);
                      return (
                        <td
                          key={dayNum}
                          onClick={() =>
                            setEditingSlot({
                              dayOfWeek: dayNum as 1 | 2 | 3 | 4 | 5,
                              periodNumber: 1,
                              classGroup: currentClass,
                              currentTeacher: slot?.primaryTeacher,
                              currentSubject: slot?.subject,
                            })
                          }
                          className={`p-2.5 border border-zinc-300 cursor-pointer transition-all hover:ring-2 hover:ring-indigo-400 ${
                            slot ? "bg-[#e2f0d9] text-[#274e13]" : "bg-white hover:bg-zinc-50"
                          }`}
                        >
                          {slot ? (
                            <div className="py-1">
                              <div className="font-bold text-[12px] uppercase leading-tight">
                                {slot.subject}
                              </div>
                              <div className="text-[11px] font-semibold text-[#38761d] mt-1">
                                {slot.teacherNames}
                              </div>
                            </div>
                          ) : (
                            <span className="text-[11px] text-zinc-300 italic">+ Vazio</span>
                          )}
                        </td>
                      );
                    })}
                  </tr>

                  {/* Aula 2 (08:20) */}
                  <tr>
                    <td className="p-3 font-bold bg-[#f2f2f2] text-zinc-800 border border-zinc-300">
                      08:20
                    </td>
                    {[1, 2, 3, 4, 5].map((dayNum) => {
                      const slot = getSlotInfo(currentClass.id, dayNum as 1 | 2 | 3 | 4 | 5, 2);
                      return (
                        <td
                          key={dayNum}
                          onClick={() =>
                            setEditingSlot({
                              dayOfWeek: dayNum as 1 | 2 | 3 | 4 | 5,
                              periodNumber: 2,
                              classGroup: currentClass,
                              currentTeacher: slot?.primaryTeacher,
                              currentSubject: slot?.subject,
                            })
                          }
                          className={`p-2.5 border border-zinc-300 cursor-pointer transition-all hover:ring-2 hover:ring-indigo-400 ${
                            slot ? "bg-[#e2f0d9] text-[#274e13]" : "bg-white hover:bg-zinc-50"
                          }`}
                        >
                          {slot ? (
                            <div className="py-1">
                              <div className="font-bold text-[12px] uppercase leading-tight">
                                {slot.subject}
                              </div>
                              <div className="text-[11px] font-semibold text-[#38761d] mt-1">
                                {slot.teacherNames}
                              </div>
                            </div>
                          ) : (
                            <span className="text-[11px] text-zinc-300 italic">+ Vazio</span>
                          )}
                        </td>
                      );
                    })}
                  </tr>

                  {/* INTERVALO BANNER ROW: #d9e1f2 */}
                  <tr className="bg-[#d9e1f2] text-[#203764] font-bold text-xs">
                    <td colSpan={6} className="p-2 border border-zinc-300 text-center tracking-wide">
                      INTERVALO (09:10 às 09:30)
                    </td>
                  </tr>

                  {/* Aula 3 (09:30) */}
                  <tr>
                    <td className="p-3 font-bold bg-[#f2f2f2] text-zinc-800 border border-zinc-300">
                      09:30
                    </td>
                    {[1, 2, 3, 4, 5].map((dayNum) => {
                      const slot = getSlotInfo(currentClass.id, dayNum as 1 | 2 | 3 | 4 | 5, 3);
                      return (
                        <td
                          key={dayNum}
                          onClick={() =>
                            setEditingSlot({
                              dayOfWeek: dayNum as 1 | 2 | 3 | 4 | 5,
                              periodNumber: 3,
                              classGroup: currentClass,
                              currentTeacher: slot?.primaryTeacher,
                              currentSubject: slot?.subject,
                            })
                          }
                          className={`p-2.5 border border-zinc-300 cursor-pointer transition-all hover:ring-2 hover:ring-indigo-400 ${
                            slot ? "bg-[#e2f0d9] text-[#274e13]" : "bg-white hover:bg-zinc-50"
                          }`}
                        >
                          {slot ? (
                            <div className="py-1">
                              <div className="font-bold text-[12px] uppercase leading-tight">
                                {slot.subject}
                              </div>
                              <div className="text-[11px] font-semibold text-[#38761d] mt-1">
                                {slot.teacherNames}
                              </div>
                            </div>
                          ) : (
                            <span className="text-[11px] text-zinc-300 italic">+ Vazio</span>
                          )}
                        </td>
                      );
                    })}
                  </tr>

                  {/* Aula 4 (10:20) */}
                  <tr>
                    <td className="p-3 font-bold bg-[#f2f2f2] text-zinc-800 border border-zinc-300">
                      10:20
                    </td>
                    {[1, 2, 3, 4, 5].map((dayNum) => {
                      const slot = getSlotInfo(currentClass.id, dayNum as 1 | 2 | 3 | 4 | 5, 4);
                      return (
                        <td
                          key={dayNum}
                          onClick={() =>
                            setEditingSlot({
                              dayOfWeek: dayNum as 1 | 2 | 3 | 4 | 5,
                              periodNumber: 4,
                              classGroup: currentClass,
                              currentTeacher: slot?.primaryTeacher,
                              currentSubject: slot?.subject,
                            })
                          }
                          className={`p-2.5 border border-zinc-300 cursor-pointer transition-all hover:ring-2 hover:ring-indigo-400 ${
                            slot ? "bg-[#e2f0d9] text-[#274e13]" : "bg-white hover:bg-zinc-50"
                          }`}
                        >
                          {slot ? (
                            <div className="py-1">
                              <div className="font-bold text-[12px] uppercase leading-tight">
                                {slot.subject}
                              </div>
                              <div className="text-[11px] font-semibold text-[#38761d] mt-1">
                                {slot.teacherNames}
                              </div>
                            </div>
                          ) : (
                            <span className="text-[11px] text-zinc-300 italic">+ Vazio</span>
                          )}
                        </td>
                      );
                    })}
                  </tr>

                  {/* Aula 5 (11:10) */}
                  <tr>
                    <td className="p-3 font-bold bg-[#f2f2f2] text-zinc-800 border border-zinc-300">
                      11:10
                    </td>
                    {[1, 2, 3, 4, 5].map((dayNum) => {
                      const slot = getSlotInfo(currentClass.id, dayNum as 1 | 2 | 3 | 4 | 5, 5);
                      return (
                        <td
                          key={dayNum}
                          onClick={() =>
                            setEditingSlot({
                              dayOfWeek: dayNum as 1 | 2 | 3 | 4 | 5,
                              periodNumber: 5,
                              classGroup: currentClass,
                              currentTeacher: slot?.primaryTeacher,
                              currentSubject: slot?.subject,
                            })
                          }
                          className={`p-2.5 border border-zinc-300 cursor-pointer transition-all hover:ring-2 hover:ring-indigo-400 ${
                            slot ? "bg-[#e2f0d9] text-[#274e13]" : "bg-white hover:bg-zinc-50"
                          }`}
                        >
                          {slot ? (
                            <div className="py-1">
                              <div className="font-bold text-[12px] uppercase leading-tight">
                                {slot.subject}
                              </div>
                              <div className="text-[11px] font-semibold text-[#38761d] mt-1">
                                {slot.teacherNames}
                              </div>
                            </div>
                          ) : (
                            <span className="text-[11px] text-zinc-300 italic">+ Vazio</span>
                          )}
                        </td>
                      );
                    })}
                  </tr>

                  {/* ALMOÇO BANNER ROW: #f8cbad */}
                  <tr className="bg-[#f8cbad] text-[#833c0c] font-bold text-xs">
                    <td colSpan={6} className="p-2.5 border border-zinc-300 text-center tracking-wide">
                      ALMOÇO (12:00 às 13:20)
                    </td>
                  </tr>

                  {/* Aula 6 (13:20) */}
                  <tr>
                    <td className="p-3 font-bold bg-[#f2f2f2] text-zinc-800 border border-zinc-300">
                      13:20
                    </td>
                    {[1, 2, 3, 4, 5].map((dayNum) => {
                      const slot = getSlotInfo(currentClass.id, dayNum as 1 | 2 | 3 | 4 | 5, 6);
                      return (
                        <td
                          key={dayNum}
                          onClick={() =>
                            setEditingSlot({
                              dayOfWeek: dayNum as 1 | 2 | 3 | 4 | 5,
                              periodNumber: 6,
                              classGroup: currentClass,
                              currentTeacher: slot?.primaryTeacher,
                              currentSubject: slot?.subject,
                            })
                          }
                          className={`p-2.5 border border-zinc-300 cursor-pointer transition-all hover:ring-2 hover:ring-indigo-400 ${
                            slot ? "bg-[#e2f0d9] text-[#274e13]" : "bg-white hover:bg-zinc-50"
                          }`}
                        >
                          {slot ? (
                            <div className="py-1">
                              <div className="font-bold text-[12px] uppercase leading-tight">
                                {slot.subject}
                              </div>
                              <div className="text-[11px] font-semibold text-[#38761d] mt-1">
                                {slot.teacherNames}
                              </div>
                            </div>
                          ) : (
                            <span className="text-[11px] text-zinc-300 italic">+ Vazio</span>
                          )}
                        </td>
                      );
                    })}
                  </tr>

                  {/* Aula 7 (14:10) */}
                  <tr>
                    <td className="p-3 font-bold bg-[#f2f2f2] text-zinc-800 border border-zinc-300">
                      14:10
                    </td>
                    {[1, 2, 3, 4, 5].map((dayNum) => {
                      const slot = getSlotInfo(currentClass.id, dayNum as 1 | 2 | 3 | 4 | 5, 7);
                      return (
                        <td
                          key={dayNum}
                          onClick={() =>
                            setEditingSlot({
                              dayOfWeek: dayNum as 1 | 2 | 3 | 4 | 5,
                              periodNumber: 7,
                              classGroup: currentClass,
                              currentTeacher: slot?.primaryTeacher,
                              currentSubject: slot?.subject,
                            })
                          }
                          className={`p-2.5 border border-zinc-300 cursor-pointer transition-all hover:ring-2 hover:ring-indigo-400 ${
                            slot ? "bg-[#e2f0d9] text-[#274e13]" : "bg-white hover:bg-zinc-50"
                          }`}
                        >
                          {slot ? (
                            <div className="py-1">
                              <div className="font-bold text-[12px] uppercase leading-tight">
                                {slot.subject}
                              </div>
                              <div className="text-[11px] font-semibold text-[#38761d] mt-1">
                                {slot.teacherNames}
                              </div>
                            </div>
                          ) : (
                            <span className="text-[11px] text-zinc-300 italic">+ Vazio</span>
                          )}
                        </td>
                      );
                    })}
                  </tr>
                </tbody>
              </table>
            </div>

            <div className="bg-zinc-50 p-3 text-center border-t border-zinc-200 text-xs text-zinc-500 flex items-center justify-center gap-2">
              <Edit3 className="w-3.5 h-3.5 text-zinc-400" />
              <span>Dica: Clique em qualquer célula para alterar a disciplina ou o(s) professor(es) da turma.</span>
            </div>
          </div>
        </div>
      )}

      {/* MODE 2: QUADRO GERAL (TODAS AS TURMAS) */}
      {activeViewMode === "quadro_geral" && (
        <div className="space-y-4">
          <div className="bg-white p-4 rounded-2xl border border-zinc-200 shadow-2xs flex items-center justify-between">
            <div className="relative w-full sm:w-80">
              <Search className="w-4 h-4 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder="Buscar turma ou sala..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-9 pr-3 py-2 text-xs rounded-xl border border-zinc-200 bg-zinc-50 focus:bg-white focus:outline-none focus:ring-1 focus:ring-indigo-500"
              />
            </div>
            <span className="text-xs font-semibold text-zinc-600">
              Exibindo aulas de {getDayOfWeekNameBR(selectedDay)}
            </span>
          </div>

          <div className="bg-white rounded-2xl border border-zinc-200 overflow-hidden shadow-2xs">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse min-w-[850px]">
                <thead>
                  <tr className="bg-zinc-50 border-b border-zinc-200 text-[11px] font-bold text-zinc-600 uppercase tracking-wider">
                    <th className="p-4 w-48">Turma</th>
                    {periods.map((period) => (
                      <th key={period.periodNumber} className="p-3 text-center border-l border-zinc-200">
                        <div className="text-zinc-900 font-bold">{period.name}</div>
                        <div className="text-[10px] text-zinc-400 font-normal">
                          {period.startTime} - {period.endTime}
                        </div>
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-100 text-xs">
                  {filteredClasses.map((cls) => (
                    <tr key={cls.id} className="hover:bg-zinc-50/50 transition-colors">
                      <td className="p-4 font-medium text-zinc-900 bg-zinc-50/40">
                        <div className="font-bold text-zinc-900 text-sm">{cls.name}</div>
                        <div className="text-[11px] text-zinc-500 mt-0.5">{cls.room || "Sala padrão"}</div>
                      </td>

                      {periods.map((period) => {
                        const slot = getSlotInfo(cls.id, selectedDay, period.periodNumber);
                        return (
                          <td
                            key={period.periodNumber}
                            onClick={() =>
                              setEditingSlot({
                                dayOfWeek: selectedDay,
                                periodNumber: period.periodNumber,
                                classGroup: cls,
                                currentTeacher: slot?.primaryTeacher,
                                currentSubject: slot?.subject,
                              })
                            }
                            className="p-2.5 text-center border-l border-zinc-200/80 align-middle cursor-pointer hover:bg-indigo-50/30 transition-all"
                          >
                            {slot ? (
                              <div className="p-2 rounded-xl bg-[#e2f0d9] border border-[#c5e0b4] text-[#274e13] text-center shadow-2xs">
                                <span className="font-bold block text-xs truncate">
                                  {slot.subject}
                                </span>
                                <span className="text-[10px] font-semibold block truncate mt-0.5">
                                  {slot.teacherNames}
                                </span>
                              </div>
                            ) : (
                              <div className="p-2 rounded-xl bg-zinc-50 text-zinc-400 border border-dashed border-zinc-200 text-center">
                                <span className="text-[10px] block font-medium">+ Definir</span>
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
          </div>
        </div>
      )}

      {/* MODE 3: QUADRO DE PROFESSORES & JANELAS */}
      {activeViewMode === "professores" && (
        <div className="space-y-4">
          <div className="bg-white p-4 rounded-2xl border border-zinc-200 shadow-2xs flex items-center justify-between">
            <div className="relative w-full sm:w-80">
              <Search className="w-4 h-4 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder="Buscar professor ou disciplina..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-9 pr-3 py-2 text-xs rounded-xl border border-zinc-200 bg-zinc-50 focus:bg-white focus:outline-none focus:ring-1 focus:ring-indigo-500"
              />
            </div>
            <span className="text-xs font-semibold text-zinc-600">
              Exibindo aulas de {getDayOfWeekNameBR(selectedDay)}
            </span>
          </div>

          <div className="bg-white rounded-2xl border border-zinc-200 overflow-hidden shadow-2xs">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse min-w-[850px]">
                <thead>
                  <tr className="bg-zinc-50 border-b border-zinc-200 text-[11px] font-bold text-zinc-600 uppercase tracking-wider">
                    <th className="p-4 w-60">Professor(a) / Disciplina</th>
                    {periods.map((period) => (
                      <th key={period.periodNumber} className="p-3 text-center border-l border-zinc-200">
                        <div className="text-zinc-900 font-bold">{period.name}</div>
                        <div className="text-[10px] text-zinc-400 font-normal">
                          {period.startTime} - {period.endTime}
                        </div>
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-100 text-xs">
                  {filteredTeachers.map((teacher) => (
                    <tr key={teacher.id} className="hover:bg-zinc-50/50 transition-colors">
                      <td className="p-4 font-medium text-zinc-900 bg-zinc-50/40">
                        <div className="font-bold text-zinc-900 text-sm">{teacher.name}</div>
                        <div className="text-[11px] text-zinc-500 flex items-center gap-1.5 mt-0.5">
                          <span className="font-semibold text-indigo-700 bg-indigo-50 px-2 py-0.5 rounded-md border border-indigo-100">
                            {teacher.mainSubject}
                          </span>
                          <span>• {teacher.knowledgeArea}</span>
                        </div>
                      </td>

                      {periods.map((period) => {
                        const slot = teacher.schedule.find(
                          (s) => s.dayOfWeek === selectedDay && s.periodNumber === period.periodNumber
                        );

                        const isTeaching = !!slot?.classGroupId;
                        const isDayOff = slot?.activityType === "folga" || !!slot?.isDayOff;
                        const isPlanning = slot?.activityType === "planejamento" || !!slot?.isPlanning;
                        const isFreeWindow = !isTeaching && !isDayOff && !isPlanning;

                        return (
                          <td
                            key={period.periodNumber}
                            className={`p-2.5 text-center border-l border-zinc-200/80 align-middle ${
                              isTeaching
                                ? "bg-white"
                                : isDayOff
                                ? "bg-slate-50/70"
                                : isPlanning
                                ? "bg-amber-50/40"
                                : "bg-emerald-50/30"
                            }`}
                          >
                            {isTeaching ? (
                              <div className="p-2 rounded-xl bg-indigo-50/80 border border-indigo-100 text-center shadow-2xs">
                                <span className="font-bold text-zinc-900 block text-xs truncate">
                                  {slot?.classGroupName}
                                </span>
                                <span className="text-[10px] text-indigo-700 font-semibold block truncate">
                                  {slot?.subject || teacher.mainSubject}
                                </span>
                              </div>
                            ) : isDayOff ? (
                              <div className="p-2 rounded-xl bg-slate-100 text-slate-700 border border-slate-200 text-center">
                                <span className="text-[10px] font-bold block text-slate-700 uppercase tracking-wider">
                                  Folga
                                </span>
                                <span className="text-[9px] text-slate-500 font-medium">Indisponível</span>
                              </div>
                            ) : isPlanning ? (
                              <div className="p-2 rounded-xl bg-amber-50 text-amber-900 border border-amber-200 text-center">
                                <span className="text-[10px] font-bold block text-amber-800 uppercase tracking-wider">
                                  Planejamento
                                </span>
                                <span className="text-[9px] text-amber-700 font-medium">Contingência</span>
                              </div>
                            ) : (
                              <div className="p-2 rounded-xl bg-emerald-50 text-emerald-800 border border-emerald-200 text-center">
                                <span className="text-[10px] font-bold block text-emerald-700 uppercase tracking-wider">
                                  Janela Livre
                                </span>
                                <span className="text-[9px] text-emerald-600 font-medium">Disponível</span>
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
          </div>
        </div>
      )}

      {/* Spreadsheet Import Modal */}
      <ModalImportarGrade
        isOpen={isImportModalOpen}
        onClose={() => setIsImportModalOpen(false)}
        existingTeachers={teachers}
        existingClasses={classes}
        onApplySchedule={handleApplySchedule}
      />

      {/* Single Slot Edit Modal */}
      {editingSlot && (
        <ModalEditarAula
          isOpen={!!editingSlot}
          onClose={() => setEditingSlot(null)}
          dayOfWeek={editingSlot.dayOfWeek}
          periodNumber={editingSlot.periodNumber}
          classGroup={editingSlot.classGroup}
          currentTeacher={editingSlot.currentTeacher}
          currentSubject={editingSlot.currentSubject}
          allTeachers={teachers}
          onSaveSlot={handleSaveSlot}
        />
      )}
    </div>
  );
};
