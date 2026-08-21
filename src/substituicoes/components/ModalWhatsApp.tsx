import React, { useState } from "react";
import { Substitution, Teacher } from "../types";
import { generateWhatsAppMessage, getWhatsAppLink } from "../utils/helpers";
import { MessageSquare, Copy, Check, ExternalLink, X } from "lucide-react";

interface ModalWhatsAppProps {
  substitution: Substitution;
  substituteTeacher?: Teacher;
  onClose: () => void;
}

export const ModalWhatsApp: React.FC<ModalWhatsAppProps> = ({
  substitution,
  substituteTeacher,
  onClose,
}) => {
  const [copied, setCopied] = useState<boolean>(false);

  const phone = substituteTeacher?.phone || "(11) 98765-4321";

  const messageText = generateWhatsAppMessage({
    substituteTeacher: substituteTeacher || {
      id: substitution.substituteTeacherId,
      name: substitution.substituteTeacherName,
      phone,
      email: "",
      mainSubject: substitution.subject,
      secondarySubjects: [],
      knowledgeArea: "Linguagens",
      shift: substitution.shift,
      weeklyHours: 20,
      substitutionsThisMonth: 0,
      substitutionsTotal: 0,
      bankHoursBalance: 0,
      status: "ativo",
      schedule: [],
    },
    absentTeacherName: substitution.originalTeacherName,
    classGroupName: substitution.classGroupName,
    subject: substitution.subject,
    periodLabel: substitution.periodLabel,
    periodTime: substitution.periodTime,
    date: substitution.date,
    lessonPlanTopic: substitution.lessonPlan?.topic,
    room: substitution.room,
  });

  const waLink = getWhatsAppLink(phone, messageText);

  const handleCopy = () => {
    navigator.clipboard.writeText(messageText);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl border border-zinc-200 shadow-xl max-w-lg w-full p-6 space-y-4">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-zinc-100 pb-3">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center">
              <MessageSquare className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-zinc-900">
                Notificação WhatsApp para o Substituto
              </h3>
              <p className="text-[11px] text-zinc-500">
                {substitution.substituteTeacherName} ({phone})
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

        {/* Message Preview Box */}
        <div className="space-y-2">
          <label className="text-xs font-semibold text-zinc-700 block">
            Pré-visualização do Texto Formatado:
          </label>
          <div className="bg-emerald-50/40 border border-emerald-200/80 rounded-xl p-3.5 text-xs text-zinc-800 font-mono whitespace-pre-wrap leading-relaxed max-h-60 overflow-y-auto">
            {messageText}
          </div>
        </div>

        {/* Actions */}
        <div className="pt-3 border-t border-zinc-100 flex flex-col sm:flex-row items-center justify-between gap-3">
          <button
            onClick={handleCopy}
            className="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg border border-zinc-200 hover:bg-zinc-50 text-zinc-700 text-xs font-semibold transition-colors"
          >
            {copied ? (
              <>
                <Check className="w-3.5 h-3.5 text-emerald-600" />
                <span>Copiado com sucesso!</span>
              </>
            ) : (
              <>
                <Copy className="w-3.5 h-3.5 text-zinc-500" />
                <span>Copiar Mensagem</span>
              </>
            )}
          </button>

          <a
            href={waLink}
            target="_blank"
            rel="noreferrer"
            className="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 px-5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-xs transition-colors"
          >
            <ExternalLink className="w-3.5 h-3.5" />
            <span>Abrir no WhatsApp</span>
          </a>
        </div>
      </div>
    </div>
  );
};
