import React, { useState } from "react";
import { Teacher, ClassGroup } from "../types";
import { X, Save, Trash2, Clock, Calendar, BookOpen, Users } from "lucide-react";
import { getDayOfWeekNameBR } from "../utils/helpers";

interface ModalEditarAulaProps {
  isOpen: boolean;
  onClose: () => void;
  dayOfWeek: 1 | 2 | 3 | 4 | 5;
  periodNumber: number;
  classGroup: ClassGroup;
  currentTeacher?: Teacher;
  currentSubject?: string;
  allTeachers: Teacher[];
  onSaveSlot: (
    dayOfWeek: 1 | 2 | 3 | 4 | 5,
    periodNumber: number,
    classGroupId: string,
    teacherId: string | null,
    subject: string
  ) => void;
}

export const ModalEditarAula: React.FC<ModalEditarAulaProps> = ({
  isOpen,
  onClose,
  dayOfWeek,
  periodNumber,
  classGroup,
  currentTeacher,
  currentSubject,
  allTeachers,
  onSaveSlot,
}) => {
  const [selectedTeacherId, setSelectedTeacherId] = useState<string>(currentTeacher?.id || "");
  const [subject, setSubject] = useState<string>(
    currentSubject || currentTeacher?.mainSubject || ""
  );

  if (!isOpen) return null;

  const handleTeacherChange = (teacherId: string) => {
    setSelectedTeacherId(teacherId);
    if (teacherId) {
      const t = allTeachers.find((item) => item.id === teacherId);
      if (t && !subject) {
        setSubject(t.mainSubject);
      }
    }
  };

  const handleSave = () => {
    onSaveSlot(dayOfWeek, periodNumber, classGroup.id, selectedTeacherId || null, subject.trim());
    onClose();
  };

  const handleClear = () => {
    onSaveSlot(dayOfWeek, periodNumber, classGroup.id, null, "");
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-zinc-900/50 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl shadow-xl border border-zinc-200 w-full max-w-md overflow-hidden animate-in fade-in zoom-in-95">
        {/* Header */}
        <div className="px-5 py-4 border-b border-zinc-200 flex items-center justify-between bg-zinc-50">
          <div>
            <h3 className="text-sm font-bold text-zinc-900">Editar Atribuição de Aula</h3>
            <p className="text-xs text-zinc-500">
              {classGroup.name} • {getDayOfWeekNameBR(dayOfWeek)} ({periodNumber}ª Aula)
            </p>
          </div>
          <button
            onClick={onClose}
            className="p-1 rounded-lg text-zinc-400 hover:text-zinc-700 hover:bg-zinc-100"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Content */}
        <div className="p-5 space-y-4">
          {/* Teacher Selection */}
          <div>
            <label className="block text-xs font-bold text-zinc-700 mb-1">
              Professor(a) Atribuído:
            </label>
            <select
              value={selectedTeacherId}
              onChange={(e) => handleTeacherChange(e.target.value)}
              className="w-full px-3 py-2 text-xs rounded-xl border border-zinc-200 bg-zinc-50 focus:bg-white focus:ring-1 focus:ring-indigo-500 focus:outline-none"
            >
              <option value="">-- Ninguém (Aula Vaga / Janela) --</option>
              {[...allTeachers]
                .sort((a, b) => a.name.localeCompare(b.name, "pt-BR", { sensitivity: "base" }))
                .map((teacher) => (
                  <option key={teacher.id} value={teacher.id}>
                    {teacher.name} ({teacher.mainSubject} - {teacher.knowledgeArea})
                  </option>
                ))}
            </select>
          </div>

          {/* Subject */}
          <div>
            <label className="block text-xs font-bold text-zinc-700 mb-1">
              Disciplina:
            </label>
            <input
              type="text"
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              placeholder="Ex: Matemática, Língua Portuguesa, História..."
              className="w-full px-3 py-2 text-xs rounded-xl border border-zinc-200 bg-zinc-50 focus:bg-white focus:ring-1 focus:ring-indigo-500 focus:outline-none"
            />
          </div>
        </div>

        {/* Footer */}
        <div className="px-5 py-3.5 border-t border-zinc-200 bg-zinc-50 flex items-center justify-between">
          <button
            type="button"
            onClick={handleClear}
            className="px-3 py-1.5 text-xs font-semibold text-rose-600 hover:bg-rose-50 rounded-lg flex items-center gap-1.5 transition-colors"
          >
            <Trash2 className="w-3.5 h-3.5" />
            Limpar Horário
          </button>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-3 py-1.5 text-xs font-semibold text-zinc-600 hover:bg-zinc-200 rounded-lg transition-colors"
            >
              Cancelar
            </button>
            <button
              type="button"
              onClick={handleSave}
              className="px-4 py-2 text-xs font-bold text-white bg-indigo-600 hover:bg-indigo-700 rounded-xl shadow-xs flex items-center gap-1.5 transition-colors"
            >
              <Save className="w-3.5 h-3.5" />
              Salvar Alteração
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
