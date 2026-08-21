import React, { useState } from "react";
import { Substitution } from "../types";
import { formatISODateBR } from "../utils/helpers";
import { BookOpen, Sparkles, X, Save, CheckCircle2, Loader2 } from "lucide-react";

interface ModalPlanoAulaProps {
  substitution: Substitution;
  onClose: () => void;
  onSavePlan: (updatedSub: Substitution) => void;
}

export const ModalPlanoAula: React.FC<ModalPlanoAulaProps> = ({
  substitution,
  onClose,
  onSavePlan,
}) => {
  const [topic, setTopic] = useState<string>(substitution.lessonPlan?.topic || "");
  const [instructions, setInstructions] = useState<string>(
    substitution.lessonPlan?.instructions || ""
  );
  const [materials, setMaterials] = useState<string>(
    substitution.lessonPlan?.materialsNeeded || ""
  );
  const [isGenerating, setIsGenerating] = useState<boolean>(false);
  const [savedSuccess, setSavedSuccess] = useState<boolean>(false);

  const handleGenerateAI = async () => {
    setIsGenerating(true);
    try {
      const res = await fetch("/api/gemini/emergency-plan", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          subject: substitution.subject,
          classGroup: substitution.classGroupName,
          topic: topic || `Conteúdo programático de ${substitution.subject}`,
          durationMinutes: 50,
        }),
      });

      const json = await res.json();
      if (json.success && json.data) {
        const data = json.data;
        setTopic(data.title || topic);
        setInstructions(
          Array.isArray(data.stepByStep)
            ? data.stepByStep.join("\n\n")
            : data.objective || "Atividade prática em sala."
        );
        if (data.materialsNeeded) {
          setMaterials(data.materialsNeeded);
        }
      } else {
        // Fallback
        setTopic(`Revisão e Prática Guiada: ${substitution.subject}`);
        setInstructions(
          "1. Abertura (10 min): Revisão dos conceitos principais no quadro.\n2. Desenvolvimento (25 min): Resolução de exercícios do livro didático em duplas.\n3. Fechamento (15 min): Correção conjunta e recolhimento das folhas de resolução."
        );
        setMaterials("Quadro branco, livro didático da turma e folhas de papel almaço.");
      }
    } catch {
      setTopic(`Atividade Contextualizada de ${substitution.subject}`);
      setInstructions("Aplicação de exercícios do livro didático e suporte aos estudantes.");
    } finally {
      setIsGenerating(false);
    }
  };

  const handleSave = () => {
    const updated: Substitution = {
      ...substitution,
      lessonPlan: {
        topic,
        instructions,
        materialsNeeded: materials,
      },
      updatedAt: new Date().toISOString(),
    };
    onSavePlan(updated);
    setSavedSuccess(true);
    setTimeout(() => {
      onClose();
    }, 600);
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl border border-zinc-200 shadow-xl max-w-lg w-full p-6 space-y-4">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-zinc-100 pb-3">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg bg-indigo-50 text-indigo-600 flex items-center justify-center">
              <BookOpen className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-zinc-900">
                Plano de Aula
              </h3>
              <p className="text-[11px] text-zinc-500">
                {substitution.classGroupName} • {substitution.subject} • {substitution.periodLabel}
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1 rounded-lg text-zinc-400 hover:text-zinc-600 hover:bg-zinc-100"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Teachers info pill */}
        <div className="bg-zinc-50 p-2.5 rounded-lg border border-zinc-200/70 text-xs flex items-center justify-between">
          <span className="text-zinc-600">
            Ausente: <strong>{substitution.originalTeacherName}</strong>
          </span>
          <span className="text-emerald-700 font-semibold">
            Substituto: <strong>{substitution.substituteTeacherName}</strong>
          </span>
        </div>

        {/* AI Action Header */}
        <div className="flex items-center justify-between bg-zinc-50 border border-zinc-200 rounded-lg p-3">
          <div>
            <span className="text-xs font-semibold text-zinc-800 block">
              Sugestão de Roteiro
            </span>
            <span className="text-[11px] text-zinc-500">
              Gerar proposta de atividades para a aula
            </span>
          </div>
          <button
            onClick={handleGenerateAI}
            disabled={isGenerating}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold transition-colors shrink-0 cursor-pointer shadow-2xs"
          >
            {isGenerating ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Sparkles className="w-3.5 h-3.5" />
            )}
            <span>{isGenerating ? "Gerando..." : "Gerar com IA"}</span>
          </button>
        </div>

        {/* Form Fields */}
        <div className="space-y-3 text-xs">
          <div>
            <label className="font-semibold text-zinc-700 block mb-1">
              Tema / Título da Atividade *
            </label>
            <input
              type="text"
              value={topic}
              onChange={(e) => setTopic(e.target.value)}
              placeholder="Ex: Resolução de Exercícios de Álgebra / Capítulo 4"
              className="w-full bg-zinc-50 border border-zinc-200 rounded-lg p-2.5 text-zinc-900 focus:bg-white focus:outline-none focus:ring-1 focus:ring-indigo-500"
            />
          </div>

          <div>
            <label className="font-semibold text-zinc-700 block mb-1">
              Roteiro & Instruções para o Substituto *
            </label>
            <textarea
              rows={4}
              value={instructions}
              onChange={(e) => setInstructions(e.target.value)}
              placeholder="Descreva o passo a passo da aula (ex: leitura prévia, páginas do livro, tarefas a entregar)..."
              className="w-full bg-zinc-50 border border-zinc-200 rounded-lg p-2.5 text-zinc-900 focus:bg-white focus:outline-none focus:ring-1 focus:ring-indigo-500"
            />
          </div>

          <div>
            <label className="font-semibold text-zinc-700 block mb-1">
              Materiais Necessários (Opcional)
            </label>
            <input
              type="text"
              value={materials}
              onChange={(e) => setMaterials(e.target.value)}
              placeholder="Ex: Livro didático volume 2, folhas de atividades na coordenação"
              className="w-full bg-zinc-50 border border-zinc-200 rounded-lg p-2.5 text-zinc-900 focus:bg-white focus:outline-none focus:ring-1 focus:ring-indigo-500"
            />
          </div>
        </div>

        {/* Footer */}
        <div className="pt-3 border-t border-zinc-100 flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-lg text-zinc-600 hover:bg-zinc-100 text-xs font-semibold"
          >
            Cancelar
          </button>
          <button
            type="button"
            onClick={handleSave}
            className="inline-flex items-center gap-1.5 px-5 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold shadow-xs transition-colors"
          >
            {savedSuccess ? (
              <>
                <CheckCircle2 className="w-4 h-4 text-white" />
                <span>Salvo!</span>
              </>
            ) : (
              <>
                <Save className="w-4 h-4" />
                <span>Salvar Plano</span>
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
};
