import React, { useState } from "react";
import { Teacher, KnowledgeArea } from "../types";
import {
  Users,
  Search,
  Plus,
  Clock,
  Award,
  CheckCircle2,
  AlertTriangle,
  Edit2,
  UserCheck,
  Building2,
  TrendingUp,
  PlusCircle,
  MinusCircle
} from "lucide-react";

interface ProfessoresBancoHorasProps {
  teachers: Teacher[];
  onAddTeacher: (teacher: Teacher) => void;
  onUpdateTeacher: (teacher: Teacher) => void;
  onAdjustBankHours: (teacherId: string, delta: number) => void;
}

export const ProfessoresBancoHoras: React.FC<ProfessoresBancoHorasProps> = ({
  teachers,
  onAddTeacher,
  onUpdateTeacher,
  onAdjustBankHours,
}) => {
  const [searchTerm, setSearchTerm] = useState<string>("");
  const [filterArea, setFilterArea] = useState<string>("todas");
  const [isModalOpen, setIsModalOpen] = useState<boolean>(false);
  const [editingTeacher, setEditingTeacher] = useState<Teacher | null>(null);

  // Form states for new/edit teacher
  const [formName, setFormName] = useState<string>("");
  const [formEmail, setFormEmail] = useState<string>("");
  const [formPhone, setFormPhone] = useState<string>("");
  const [formSubject, setFormSubject] = useState<string>("Matemática");
  const [formArea, setFormArea] = useState<KnowledgeArea>("Matemática");
  const [formWeeklyHours, setFormWeeklyHours] = useState<number>(20);

  const areas: KnowledgeArea[] = [
    "Linguagens",
    "Matemática",
    "Ciências da Natureza",
    "Ciências Humanas",
    "Ensino Religioso e Diversificada",
  ];

  // Filtered teachers list
  const filteredTeachers = teachers.filter((t) => {
    if (filterArea !== "todas" && t.knowledgeArea !== filterArea) return false;
    if (searchTerm.trim()) {
      const q = searchTerm.toLowerCase();
      return (
        t.name.toLowerCase().includes(q) ||
        t.mainSubject.toLowerCase().includes(q) ||
        t.email.toLowerCase().includes(q)
      );
    }
    return true;
  }).sort((a, b) => a.name.localeCompare(b.name));

  // Calculate totals
  const totalMonthlySubs = teachers.reduce((acc, t) => acc + t.substitutionsThisMonth, 0);
  const totalBankBalance = teachers.reduce((acc, t) => acc + t.bankHoursBalance, 0);

  const handleOpenAdd = () => {
    setEditingTeacher(null);
    setFormName("");
    setFormEmail("");
    setFormPhone("");
    setFormSubject("Matemática");
    setFormArea("Matemática");
    setFormWeeklyHours(20);
    setIsModalOpen(true);
  };

  const handleOpenEdit = (t: Teacher) => {
    setEditingTeacher(t);
    setFormName(t.name);
    setFormEmail(t.email);
    setFormPhone(t.phone);
    setFormSubject(t.mainSubject);
    setFormArea(t.knowledgeArea);
    setFormWeeklyHours(t.weeklyHours);
    setIsModalOpen(true);
  };

  const handleSaveTeacher = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formName.trim()) return;

    if (editingTeacher) {
      const updated: Teacher = {
        ...editingTeacher,
        name: formName,
        email: formEmail,
        phone: formPhone,
        mainSubject: formSubject,
        knowledgeArea: formArea,
        weeklyHours: Number(formWeeklyHours),
      };
      onUpdateTeacher(updated);
    } else {
      const newTeacher: Teacher = {
        id: `t-${Date.now()}`,
        name: formName,
        email: formEmail,
        phone: formPhone,
        mainSubject: formSubject,
        secondarySubjects: [],
        knowledgeArea: formArea,
        shift: "manha",
        weeklyHours: Number(formWeeklyHours),
        substitutionsThisMonth: 0,
        substitutionsTotal: 0,
        bankHoursBalance: 0,
        status: "ativo",
        schedule: [
          { dayOfWeek: 1, periodNumber: 1, isFreeWindow: true },
          { dayOfWeek: 1, periodNumber: 2, isFreeWindow: true },
          { dayOfWeek: 1, periodNumber: 3, isFreeWindow: true },
          { dayOfWeek: 1, periodNumber: 4, isFreeWindow: true },
          { dayOfWeek: 1, periodNumber: 5, isFreeWindow: true },
          { dayOfWeek: 1, periodNumber: 6, isFreeWindow: true },
        ],
      };
      onAddTeacher(newTeacher);
    }
    setIsModalOpen(false);
  };

  return (
    <div className="space-y-6">
      {/* Top Banner */}
      <div className="bg-white rounded-xl border border-zinc-200 p-5 shadow-2xs">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h2 className="text-xl font-bold text-zinc-900">
              Professores & Banco de Horas de Substituição
            </h2>
            <p className="text-xs text-zinc-500 mt-1">
              Controle de carga horária, aulas extras lecionadas e compensações de substituição pedagógica.
            </p>
          </div>

          <button
            id="btn-add-teacher"
            onClick={handleOpenAdd}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold shadow-xs transition-colors self-start md:self-auto"
          >
            <Plus className="w-4 h-4" />
            <span>Cadastrar Professor</span>
          </button>
        </div>

        {/* Summary Indicators */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mt-4 pt-4 border-t border-zinc-100">
          <div className="bg-zinc-50 rounded-lg p-3 border border-zinc-200/80">
            <span className="text-[11px] font-medium text-zinc-500">Corpo Docente Ativo</span>
            <div className="text-lg font-bold text-zinc-900 mt-0.5">{teachers.length} Professores</div>
          </div>
          <div className="bg-indigo-50/60 rounded-lg p-3 border border-indigo-200/80">
            <span className="text-[11px] font-medium text-indigo-800">Substituições Realizadas no Mês</span>
            <div className="text-lg font-bold text-indigo-900 mt-0.5">{totalMonthlySubs} aulas cobertas</div>
          </div>
          <div className="bg-emerald-50/60 rounded-lg p-3 border border-emerald-200/80">
            <span className="text-[11px] font-medium text-emerald-800">Saldo Geral de Banco de Horas</span>
            <div className="text-lg font-bold text-emerald-900 mt-0.5">+{totalBankBalance} horas acumuladas</div>
          </div>
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div className="flex flex-col sm:flex-row items-center justify-between gap-3 bg-white p-3.5 rounded-xl border border-zinc-200 shadow-2xs">
        <div className="relative w-full sm:w-72">
          <Search className="w-4 h-4 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="Buscar por nome ou disciplina..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full pl-9 pr-3 py-1.5 text-xs rounded-lg border border-zinc-200 bg-zinc-50 focus:bg-white focus:outline-none focus:ring-1 focus:ring-indigo-500"
          />
        </div>

        {/* Knowledge Area Pills */}
        <div className="flex items-center gap-1.5 w-full sm:w-auto overflow-x-auto pb-1 sm:pb-0">
          <button
            onClick={() => setFilterArea("todas")}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors ${
              filterArea === "todas"
                ? "bg-zinc-900 text-white"
                : "bg-zinc-100 text-zinc-600 hover:bg-zinc-200"
            }`}
          >
            Todas as Áreas
          </button>
          {areas.map((area) => (
            <button
              key={area}
              onClick={() => setFilterArea(area)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors ${
                filterArea === area
                  ? "bg-indigo-600 text-white"
                  : "bg-indigo-50/70 text-indigo-700 hover:bg-indigo-100 border border-indigo-100"
              }`}
            >
              {area}
            </button>
          ))}
        </div>
      </div>

      {/* Teachers Cards Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {filteredTeachers.map((teacher) => (
          <div
            key={teacher.id}
            className="bg-white rounded-xl border border-zinc-200 p-4.5 shadow-2xs hover:shadow-xs transition-all flex flex-col justify-between"
          >
            <div>
              {/* Header Info */}
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h3 className="text-sm font-bold text-zinc-900">
                    {teacher.name}
                  </h3>
                  <div className="flex items-center gap-1.5 mt-1">
                    <span className="text-[11px] font-bold px-2 py-0.5 rounded-md bg-indigo-50 text-indigo-700 border border-indigo-200">
                      {teacher.mainSubject}
                    </span>
                    <span className="text-[11px] text-zinc-500">
                      {teacher.knowledgeArea}
                    </span>
                  </div>
                </div>

                <button
                  onClick={() => handleOpenEdit(teacher)}
                  title="Editar Professor"
                  className="p-1.5 text-zinc-400 hover:text-zinc-700 hover:bg-zinc-100 rounded-lg transition-colors"
                >
                  <Edit2 className="w-3.5 h-3.5" />
                </button>
              </div>

              {/* Workload & Bank stats */}
              <div className="mt-4 pt-3 border-t border-zinc-100 grid grid-cols-2 gap-2 text-xs">
                <div className="bg-zinc-50 p-2 rounded-lg border border-zinc-200/60">
                  <span className="text-[10px] text-zinc-500 block">Substituições no Mês</span>
                  <span className="font-bold text-zinc-900 text-sm">
                    {teacher.substitutionsThisMonth} aulas
                  </span>
                </div>

                <div className="bg-emerald-50/60 p-2 rounded-lg border border-emerald-200/60">
                  <span className="text-[10px] text-emerald-700 font-medium block">Banco de Horas</span>
                  <span className="font-bold text-emerald-900 text-sm">
                    +{teacher.bankHoursBalance}h
                  </span>
                </div>
              </div>
            </div>

            {/* Quick Adjust Bank Hours */}
            <div className="mt-4 pt-3 border-t border-zinc-100 flex items-center justify-between">
              <span className="text-[11px] text-zinc-500 font-medium">Ajuste de Horas:</span>
              <div className="flex items-center gap-1.5">
                <button
                  onClick={() => onAdjustBankHours(teacher.id, -1)}
                  title="Abater 1 hora de compensação"
                  className="inline-flex items-center gap-1 px-2 py-1 rounded bg-zinc-100 hover:bg-zinc-200 text-zinc-700 text-xs font-semibold transition-colors"
                >
                  <MinusCircle className="w-3 h-3 text-zinc-500" />
                  <span>-1h</span>
                </button>
                <button
                  onClick={() => onAdjustBankHours(teacher.id, 1)}
                  title="Creditar 1 hora extra"
                  className="inline-flex items-center gap-1 px-2 py-1 rounded bg-emerald-50 hover:bg-emerald-100 text-emerald-800 text-xs font-semibold border border-emerald-200 transition-colors"
                >
                  <PlusCircle className="w-3 h-3 text-emerald-600" />
                  <span>+1h</span>
                </button>
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Modal Add / Edit Teacher */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-zinc-200 shadow-xl max-w-md w-full p-6 space-y-4">
            <h3 className="text-base font-bold text-zinc-900">
              {editingTeacher ? "Editar Professor" : "Cadastrar Novo Professor"}
            </h3>

            <form onSubmit={handleSaveTeacher} className="space-y-3 text-xs">
              <div>
                <label className="font-semibold text-zinc-700 block mb-1">Nome Completo *</label>
                <input
                  type="text"
                  required
                  placeholder="Ex: Profª. Camila Albuquerque"
                  value={formName}
                  onChange={(e) => setFormName(e.target.value)}
                  className="w-full bg-zinc-50 border border-zinc-200 rounded-lg p-2.5 text-zinc-800 focus:bg-white focus:outline-none focus:ring-1 focus:ring-indigo-500"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-semibold text-zinc-700 block mb-1">Disciplina Principal *</label>
                  <input
                    type="text"
                    required
                    placeholder="Ex: Matemática"
                    value={formSubject}
                    onChange={(e) => setFormSubject(e.target.value)}
                    className="w-full bg-zinc-50 border border-zinc-200 rounded-lg p-2.5 text-zinc-800 focus:bg-white focus:outline-none focus:ring-1 focus:ring-indigo-500"
                  />
                </div>

                <div>
                  <label className="font-semibold text-zinc-700 block mb-1">Área do Conhecimento *</label>
                  <select
                    value={formArea}
                    onChange={(e) => setFormArea(e.target.value as KnowledgeArea)}
                    className="w-full bg-zinc-50 border border-zinc-200 rounded-lg p-2.5 text-zinc-800 focus:bg-white focus:outline-none"
                  >
                    {areas.map((a) => (
                      <option key={a} value={a}>
                        {a}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="font-semibold text-zinc-700 block mb-1">Carga Semanal (horas)</label>
                <input
                  type="number"
                  value={formWeeklyHours}
                  onChange={(e) => setFormWeeklyHours(Number(e.target.value))}
                  className="w-full bg-zinc-50 border border-zinc-200 rounded-lg p-2.5 text-zinc-800 focus:bg-white focus:outline-none"
                />
              </div>

              <div className="pt-4 border-t border-zinc-100 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-4 py-2 rounded-lg text-zinc-600 hover:bg-zinc-100 font-semibold"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white font-bold transition-colors"
                >
                  Salvar Professor
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
