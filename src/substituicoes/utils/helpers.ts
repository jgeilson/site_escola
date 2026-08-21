import { Substitution, Teacher, ClassGroup, PeriodSlot } from "../types";

export function formatISODateBR(isoDate: string): string {
  if (!isoDate) return "";
  const parts = isoDate.split("-");
  if (parts.length === 3) {
    return `${parts[2]}/${parts[1]}/${parts[0]}`;
  }
  return isoDate;
}

export function getDayOfWeekFromDate(dateStr: string): 1 | 2 | 3 | 4 | 5 {
  const [year, month, day] = dateStr.split("-").map(Number);
  const d = new Date(year, month - 1, day);
  const dayIndex = d.getDay(); // 0 = Sunday, 1 = Monday, 6 = Saturday
  if (dayIndex >= 1 && dayIndex <= 5) {
    return dayIndex as 1 | 2 | 3 | 4 | 5;
  }
  return 1; // Default to Monday if weekend
}

export function getDayOfWeekNameBR(dayNumber: number): string {
  const map: Record<number, string> = {
    1: "Segunda-feira",
    2: "Terça-feira",
    3: "Quarta-feira",
    4: "Quinta-feira",
    5: "Sexta-feira",
    6: "Sábado",
    0: "Domingo",
  };
  return map[dayNumber] || "Segunda-feira";
}

/**
 * Returns the Monday (start) and Friday (end) ISO date strings (YYYY-MM-DD)
 * for the week containing the given date string.
 */
export function getWeekDateRange(dateStr?: string): { startOfWeek: string; endOfWeek: string; label: string } {
  let target: Date;
  if (dateStr) {
    const [y, m, d] = dateStr.split("-").map(Number);
    target = new Date(y, m - 1, d);
  } else {
    target = new Date();
  }

  const day = target.getDay(); // 0 (Sun) to 6 (Sat)
  // Distance from Monday (1)
  const diffToMonday = day === 0 ? -6 : 1 - day;
  const monday = new Date(target);
  monday.setDate(target.getDate() + diffToMonday);

  const friday = new Date(monday);
  friday.setDate(monday.getDate() + 4);

  const formatToISO = (d: Date) => {
    const year = d.getFullYear();
    const month = String(d.getMonth() + 1).padStart(2, "0");
    const dayDate = String(d.getDate()).padStart(2, "0");
    return `${year}-${month}-${dayDate}`;
  };

  const startOfWeek = formatToISO(monday);
  const endOfWeek = formatToISO(friday);

  const label = `${formatISODateBR(startOfWeek)} a ${formatISODateBR(endOfWeek)}`;

  return { startOfWeek, endOfWeek, label };
}

// Generate formatted WhatsApp message for substitute teacher
export function generateWhatsAppMessage({
  substituteTeacher,
  absentTeacherName,
  classGroupName,
  subject,
  periodLabel,
  periodTime,
  date,
  lessonPlanTopic,
  room,
}: {
  substituteTeacher: Teacher;
  absentTeacherName: string;
  classGroupName: string;
  subject: string;
  periodLabel: string;
  periodTime: string;
  date: string;
  lessonPlanTopic?: string;
  room?: string;
}): string {
  const firstName = substituteTeacher.name.split(" ")[0];
  const dateBR = formatISODateBR(date);

  let msg = `*Aviso de Substituição de Aula - Coordenação Pedagógica*\n\n`;
  msg += `Olá, *${firstName}*! Tudo bem?\n\n`;
  msg += `Você foi escalado(a) para uma substituição de aula conforme os dados abaixo:\n\n`;
  msg += `📅 *Data:* ${dateBR}\n`;
  msg += `⏰ *Horário:* ${periodLabel} (${periodTime})\n`;
  msg += `🏫 *Turma:* ${classGroupName}${room ? ` (${room})` : ""}\n`;
  msg += `📚 *Disciplina:* ${subject}\n`;
  msg += `👤 *Professor(a) Ausente:* ${absentTeacherName}\n`;
  if (lessonPlanTopic) {
    msg += `📝 *Conteúdo / Orientações:* ${lessonPlanTopic}\n`;
  }
  msg += `\nFavor confirmar o recebimento desta mensagem e sua disponibilidade.\n`;
  msg += `Obrigado pelo apoio pedagógico! 🎓`;

  return msg;
}

// Clean phone number for wa.me link (Brazilian standard)
export function getWhatsAppLink(phone: string, message: string): string {
  const cleanPhone = phone.replace(/\D/g, "");
  const formattedPhone = cleanPhone.startsWith("55") ? cleanPhone : `55${cleanPhone}`;
  return `https://wa.me/${formattedPhone}?text=${encodeURIComponent(message)}`;
}

// Clean CSV export for Substitutions (without ID, Sala, Status, Atribuição)
export function exportSubstitutionsToCSV(substitutions: Substitution[]): void {
  if (!substitutions || substitutions.length === 0) {
    alert("Não há substituições para exportar.");
    return;
  }

  const headers = [
    "Data",
    "Aula",
    "Horário",
    "Turma",
    "Disciplina",
    "Prof. Ausente",
    "Prof. Substituto",
  ];

  const rows = substitutions.map((sub) => [
    formatISODateBR(sub.date),
    sub.periodLabel || `${sub.periodNumber || 1}ª Aula`,
    sub.periodTime || "",
    sub.classGroupName || "",
    sub.subject || "",
    sub.originalTeacherName || "",
    sub.substituteTeacherName || "",
  ]);

  const csvContent =
    "\uFEFF" +
    [
      headers.join(";"),
      ...rows.map((row) =>
        row.map((cell) => `"${(cell || "").replace(/"/g, '""')}"`).join(";")
      ),
    ].join("\n");

  const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.setAttribute("href", url);
  link.setAttribute(
    "download",
    `substituicoes_${new Date().toISOString().slice(0, 10)}.csv`
  );
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

// Export Statistics & Ranking to CSV
export function exportStatsRankingToCSV(
  ranking: Array<{
    teacherName: string;
    subsCount: number;
    hoursBank: number;
    absencesCount: number;
    subjects: string[];
  }>
): void {
  if (!ranking || ranking.length === 0) {
    alert("Não há dados de estatísticas para exportar.");
    return;
  }

  const headers = [
    "Professor",
    "Substituições Realizadas",
    "Saldo Banco de Horas (Aulas)",
    "Faltas/Ausências",
    "Disciplinas",
  ];

  const rows = ranking.map((r) => [
    r.teacherName,
    r.subsCount.toString(),
    r.hoursBank.toString(),
    r.absencesCount.toString(),
    (r.subjects || []).join(", "),
  ]);

  const csvContent =
    "\uFEFF" +
    [
      headers.join(";"),
      ...rows.map((row) =>
        row.map((cell) => `"${(cell || "").replace(/"/g, '""')}"`).join(";")
      ),
    ].join("\n");

  const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.setAttribute("href", url);
  link.setAttribute(
    "download",
    `relatorio_estatisticas_${new Date().toISOString().slice(0, 10)}.csv`
  );
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}
