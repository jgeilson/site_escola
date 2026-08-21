import React from "react";
import { ViewTab, ShiftType } from "../types";
import {
  Calendar,
  Clock,
  BarChart3,
  CalendarDays,
  Sparkles,
  Download,
  CheckCircle2,
  AlertTriangle,
  GraduationCap,
} from "lucide-react";
import { getDayOfWeekNameBR, getDayOfWeekFromDate } from "../utils/helpers";

interface HeaderProps {
  currentTab: ViewTab;
  setCurrentTab: (tab: ViewTab) => void;
  selectedDate: string;
  setSelectedDate: (date: string) => void;
  selectedShift: ShiftType;
  setSelectedShift: (shift: ShiftType) => void;
  pendingCount: number;
  confirmedCount: number;
  totalSubstitutionsToday: number;
  onExportCSV: () => void;
  onOpenSheetsStatus: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  currentTab,
  setCurrentTab,
  selectedDate,
  setSelectedDate,
  selectedShift,
  setSelectedShift,
  pendingCount,
  confirmedCount,
  totalSubstitutionsToday,
  onExportCSV,
  onOpenSheetsStatus,
}) => {
  const dayOfWeekNumber = getDayOfWeekFromDate(selectedDate);
  const dayOfWeekName = getDayOfWeekNameBR(dayOfWeekNumber);

  return (
    <header className="bg-white border-b border-zinc-200 sticky top-0 z-30 shadow-xs">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between py-3.5 gap-4">
          
          {/* Logo & School Identity */}
          <div className="flex items-center justify-between w-full md:w-auto">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-indigo-600 flex items-center justify-center text-white shadow-xs">
                <GraduationCap className="w-5 h-5" />
              </div>
              <div>
                <h1 className="text-base font-bold text-zinc-900 leading-tight">
                  Substituição de Aulas
                </h1>
              </div>
            </div>

            {/* Shift Selector (Mobile) */}
            <div className="flex md:hidden bg-zinc-100 p-0.5 rounded-lg text-xs font-medium">
              <button
                onClick={() => setSelectedShift("manha")}
                className={`px-2.5 py-1 rounded-md transition-all ${
                  selectedShift === "manha"
                    ? "bg-white text-indigo-700 shadow-2xs font-semibold"
                    : "text-zinc-600 hover:text-zinc-900"
                }`}
              >
                Manhã
              </button>
              <button
                onClick={() => setSelectedShift("tarde")}
                className={`px-2.5 py-1 rounded-md transition-all ${
                  selectedShift === "tarde"
                    ? "bg-white text-indigo-700 shadow-2xs font-semibold"
                    : "text-zinc-600 hover:text-zinc-900"
                }`}
              >
                Tarde
              </button>
            </div>
          </div>

          {/* Controls & Quick Stats */}
          <div className="flex flex-wrap items-center gap-3 justify-between md:justify-end">
            
            {/* Shift Selector (Desktop) */}
            <div className="hidden md:flex bg-zinc-100 p-0.5 rounded-lg text-xs font-medium">
              <button
                onClick={() => setSelectedShift("manha")}
                className={`px-3 py-1.5 rounded-md transition-all ${
                  selectedShift === "manha"
                    ? "bg-white text-indigo-700 shadow-2xs font-semibold"
                    : "text-zinc-600 hover:text-zinc-900"
                }`}
              >
                Manhã
              </button>
              <button
                onClick={() => setSelectedShift("tarde")}
                className={`px-3 py-1.5 rounded-md transition-all ${
                  selectedShift === "tarde"
                    ? "bg-white text-indigo-700 shadow-2xs font-semibold"
                    : "text-zinc-600 hover:text-zinc-900"
                }`}
              >
                Tarde
              </button>
            </div>

            {/* Badges / Counters */}
            <div className="flex items-center gap-2 text-xs">
              <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-emerald-50 text-emerald-800 border border-emerald-200 font-medium">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                <span>{confirmedCount} Confirmadas hoje</span>
              </div>
              {pendingCount > 0 && (
                <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-amber-50 text-amber-800 border border-amber-200 font-medium animate-pulse">
                  <AlertTriangle className="w-3.5 h-3.5 text-amber-600" />
                  <span>{pendingCount} Pendente{pendingCount > 1 ? "s" : ""}</span>
                </div>
              )}
            </div>

            {/* Date Input with helper */}
            <div className="flex items-center gap-2 bg-zinc-50 border border-zinc-200 rounded-lg px-3 py-1.5 shadow-2xs">
              <Calendar className="w-4 h-4 text-zinc-500" />
              <input
                id="header-date-picker"
                type="date"
                value={selectedDate}
                onChange={(e) => setSelectedDate(e.target.value)}
                className="bg-transparent text-xs font-semibold text-zinc-800 focus:outline-none cursor-pointer"
              />
              <span className="text-xs text-zinc-500 font-medium hidden md:inline border-l border-zinc-200 pl-2">
                {dayOfWeekName}
              </span>
            </div>

            {/* Quick action buttons */}
            <div className="flex items-center gap-1.5">
              <button
                id="btn-export-csv"
                onClick={onExportCSV}
                title="Exportar dados para planilha CSV"
                className="inline-flex items-center gap-1 text-xs font-medium text-zinc-700 bg-white border border-zinc-200 hover:bg-zinc-50 px-2.5 py-1.5 rounded-lg transition-colors cursor-pointer"
              >
                <Download className="w-3.5 h-3.5 text-zinc-500" />
                <span className="hidden sm:inline">CSV</span>
              </button>
            </div>
          </div>
        </div>
        
        {/* Navigation Tabs */}
        <nav className="flex space-x-1 border-t border-zinc-100 overflow-x-auto py-1 scrollbar-none">
          <button
            onClick={() => setCurrentTab("grade_horaria")}
            className={`flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-medium transition-colors shrink-0 ${
              currentTab === "grade_horaria"
                ? "bg-indigo-50 text-indigo-700 font-semibold"
                : "text-zinc-600 hover:bg-zinc-50 hover:text-zinc-900"
            }`}
          >
            <Clock className="w-4 h-4" />
            <span>Grade Horária</span>
          </button>

          <button
            onClick={() => setCurrentTab("quadro_diario")}
            className={`flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-medium transition-colors shrink-0 ${
              currentTab === "quadro_diario"
                ? "bg-indigo-50 text-indigo-700 font-semibold"
                : "text-zinc-600 hover:bg-zinc-50 hover:text-zinc-900"
            }`}
          >
            <CalendarDays className="w-4 h-4" />
            <span>Quadro Diário de Faltas</span>
          </button>

          <button
            onClick={() => setCurrentTab("nova_substituicao")}
            className={`flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-medium transition-colors shrink-0 ${
              currentTab === "nova_substituicao"
                ? "bg-indigo-50 text-indigo-700 font-semibold"
                : "text-zinc-600 hover:bg-zinc-50 hover:text-zinc-900"
            }`}
          >
            <Sparkles className="w-4 h-4" />
            <span>Nova Substituição</span>
          </button>

          <button
            onClick={() => setCurrentTab("relatorios")}
            className={`flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-medium transition-colors shrink-0 ${
              currentTab === "relatorios"
                ? "bg-indigo-50 text-indigo-700 font-semibold"
                : "text-zinc-600 hover:bg-zinc-50 hover:text-zinc-900"
            }`}
          >
            <BarChart3 className="w-4 h-4" />
            <span>Relatórios & Estatísticas</span>
          </button>
        </nav>

      </div>
    </header>
  );
};
