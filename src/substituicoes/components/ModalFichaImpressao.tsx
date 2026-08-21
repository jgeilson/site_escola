import React from "react";
import { Substitution } from "../types";
import { formatISODateBR } from "../utils/helpers";
import { Printer, X, GraduationCap } from "lucide-react";

interface ModalFichaImpressaoProps {
  substitution: Substitution;
  onClose: () => void;
}

export const ModalFichaImpressao: React.FC<ModalFichaImpressaoProps> = ({
  substitution,
  onClose,
}) => {
  const handlePrint = () => {
    window.print();
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl border border-zinc-200 shadow-xl max-w-2xl w-full p-6 space-y-5 max-h-[90vh] overflow-y-auto">
        {/* Modal Controls (Not printed) */}
        <div className="flex items-center justify-between border-b border-zinc-100 pb-3 print:hidden">
          <h3 className="text-sm font-bold text-zinc-900">
            Ficha de Substituição Escolar (Impressão)
          </h3>
          <div className="flex items-center gap-2">
            <button
              onClick={handlePrint}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold transition-colors"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>Imprimir Ficha</span>
            </button>
            <button
              onClick={onClose}
              className="p-1 rounded-lg text-zinc-400 hover:text-zinc-600 hover:bg-zinc-100"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Printable Document Area */}
        <div className="border border-zinc-300 p-6 rounded-xl bg-white space-y-5 text-zinc-900 printable-area">
          {/* Header */}
          <div className="border-b-2 border-zinc-800 pb-4 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-lg bg-zinc-900 text-white flex items-center justify-center font-bold">
                <GraduationCap className="w-6 h-6" />
              </div>
              <div>
                <h1 className="text-base font-black uppercase tracking-wider">
                  Colégio & Escola de Educação Básica
                </h1>
                <p className="text-xs text-zinc-600">
                  Coordenação Pedagógica • Guia de Substituição de Aula
                </p>
              </div>
            </div>
            <div className="text-right text-xs">
              <span className="font-bold block">Reg. Nº {substitution.id.slice(-6).toUpperCase()}</span>
              <span className="text-zinc-500">{formatISODateBR(substitution.date)}</span>
            </div>
          </div>

          {/* Core Info Grid */}
          <div className="grid grid-cols-2 gap-4 text-xs bg-zinc-50 p-4 rounded-lg border border-zinc-200">
            <div>
              <span className="text-zinc-500 block uppercase text-[10px] font-bold">
                Professor(a) Substituto(a)
              </span>
              <strong className="text-sm text-zinc-900">{substitution.substituteTeacherName}</strong>
            </div>

            <div>
              <span className="text-zinc-500 block uppercase text-[10px] font-bold">
                Professor(a) Ausente
              </span>
              <strong className="text-sm text-zinc-700">{substitution.originalTeacherName}</strong>
            </div>

            <div>
              <span className="text-zinc-500 block uppercase text-[10px] font-bold">
                Turma & Sala
              </span>
              <span className="font-bold text-zinc-800">
                {substitution.classGroupName} {substitution.room ? `(${substitution.room})` : ""}
              </span>
            </div>

            <div>
              <span className="text-zinc-500 block uppercase text-[10px] font-bold">
                Horário & Aula
              </span>
              <span className="font-bold text-zinc-800">
                {substitution.periodLabel} ({substitution.periodTime})
              </span>
            </div>

            <div className="col-span-2">
              <span className="text-zinc-500 block uppercase text-[10px] font-bold">
                Disciplina
              </span>
              <span className="font-bold text-indigo-900">{substitution.subject}</span>
            </div>
          </div>

          {/* Lesson Plan Section */}
          <div className="space-y-2 text-xs">
            <h4 className="font-bold text-zinc-900 uppercase text-[11px] tracking-wider border-b border-zinc-200 pb-1">
              Orientações Pedagógicas & Conteúdo a Ser Ministrado
            </h4>

            <div className="p-3 bg-zinc-50 rounded-lg border border-zinc-200 space-y-2">
              <div>
                <strong className="text-zinc-800 block font-bold">Tema da Aula:</strong>
                <p className="text-zinc-700 mt-0.5">
                  {substitution.lessonPlan?.topic || "Atividades dirigidas e revisão da disciplina."}
                </p>
              </div>

              <div>
                <strong className="text-zinc-800 block font-bold">Instruções / Tarefas:</strong>
                <p className="text-zinc-700 mt-0.5 whitespace-pre-wrap">
                  {substitution.lessonPlan?.instructions ||
                    "Orientar os estudantes na realização dos exercícios do livro didático e registrar o conteúdo no diário de classe."}
                </p>
              </div>

              {substitution.lessonPlan?.materialsNeeded && (
                <div>
                  <strong className="text-zinc-800 block font-bold">Materiais:</strong>
                  <p className="text-zinc-700 mt-0.5">
                    {substitution.lessonPlan.materialsNeeded}
                  </p>
                </div>
              )}
            </div>
          </div>

          {/* Observations Box */}
          <div className="border border-dashed border-zinc-300 rounded-lg p-3 text-xs min-h-[70px]">
            <span className="text-[10px] font-bold uppercase text-zinc-400 block mb-1">
              Anotações e Ocorrências da Aula (Preenchimento do Substituto):
            </span>
          </div>

          {/* Signature lines */}
          <div className="pt-8 grid grid-cols-2 gap-8 text-center text-xs">
            <div>
              <div className="border-t border-zinc-800 pt-1 font-semibold text-zinc-800">
                Assinatura do(a) Professor(a) Substituto(a)
              </div>
            </div>
            <div>
              <div className="border-t border-zinc-800 pt-1 font-semibold text-zinc-800">
                Visto da Coordenação Pedagógica
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
