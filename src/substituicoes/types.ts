export type KnowledgeArea =
  | "Linguagens"
  | "Matemática"
  | "Ciências da Natureza"
  | "Ciências Humanas"
  | "Ensino Religioso e Diversificada";

export type ShiftType = "manha" | "tarde" | "noite";

export type SubstitutionStatus =
  | "pendente"
  | "confirmada"
  | "recusada"
  | "concluida"
  | "cancelada";

export type PaymentType = "substituicao_regular" | "banco_horas" | "hora_extra" | "carga_regular";

export type AbsenceReason =
  | "licenca_medica"
  | "falta_justificada"
  | "falta_injustificada"
  | "capacitacao"
  | "folga_eleitoral"
  | "declaracao"
  | "licenca_maternidade_paternidade"
  | "outro"
  | string;

export interface PeriodSlot {
  periodNumber: number; // 1 to 7
  name: string; // "1ª Aula", "2ª Aula", etc.
  startTime: string; // "07:30"
  endTime: string; // "08:20"
  shift: ShiftType;
}

export interface ClassGroup {
  id: string;
  name: string; // "1º Ano A", "2º Ano B", "1º Ano EM", etc.
  grade: string; // "6º Ano", "1º Médio"
  segment: "Fundamental II" | "Ensino Médio";
  shift: ShiftType;
  room: string;
  studentsCount: number;
}

export interface TeacherScheduleSlot {
  dayOfWeek: 1 | 2 | 3 | 4 | 5; // 1 = Monday, 5 = Friday
  periodNumber: number; // 1 to 7
  classGroupId?: string; // If assigned to a class, or undefined if FREE window ("Janela")
  classGroupName?: string;
  subject?: string;
  isFreeWindow?: boolean; // true if teacher is on site / contracted and has a completely free window
  activityType?: "aula" | "janela_livre" | "planejamento" | "folga";
  isPlanning?: boolean; // true if teacher is in Planning/Hora-Atividade
  isDayOff?: boolean; // true if teacher is on Day Off / Tarde de folga
}

export interface Teacher {
  id: string;
  name: string;
  email: string;
  phone: string;
  photoUrl?: string;
  mainSubject: string;
  secondarySubjects: string[];
  knowledgeArea: KnowledgeArea;
  shift: ShiftType;
  weeklyHours: number;
  substitutionsThisMonth: number;
  substitutionsTotal: number;
  bankHoursBalance: number; // in hours or lessons (e.g. +4 or -2)
  status: "ativo" | "afastado" | "licenca";
  schedule: TeacherScheduleSlot[];
}

export interface AffectedLesson {
  date: string;
  dayOfWeek: 1 | 2 | 3 | 4 | 5;
  periodNumber: number;
  classGroupId: string;
  classGroupName: string;
  subject: string;
  room: string;
}

export interface LessonPlanInfo {
  topic: string;
  instructions: string;
  materialsNeeded?: string;
  activities?: string[];
  homeworkOrOutput?: string;
}

export interface AbsenceRecord {
  id: string;
  teacherId: string;
  teacherName: string;
  startDate: string;
  endDate: string;
  reason: AbsenceReason;
  reasonDescription: string;
  status: "registrada" | "em_andamento" | "coberta_total" | "coberta_parcial" | "cancelada";
  affectedLessons: AffectedLesson[];
  createdAt: string;
}

export interface Substitution {
  id: string;
  absenceId?: string;
  date: string; // YYYY-MM-DD
  dayOfWeek: 1 | 2 | 3 | 4 | 5;
  periodNumber: number;
  periodLabel: string;
  periodTime: string;
  shift: ShiftType;
  classGroupId: string;
  classGroupName: string;
  room: string;
  subject: string;
  originalTeacherId: string;
  originalTeacherName: string;
  substituteTeacherId: string;
  substituteTeacherName: string;
  substituteStatus: SubstitutionStatus;
  paymentType: PaymentType;
  lessonPlan: LessonPlanInfo;
  notes?: string;
  isAiAssisted?: boolean;
  matchScore?: number;
  matchReasons?: string[];
  createdAt: string;
  updatedAt: string;
}

export interface SubstituteCandidate {
  teacher: Teacher;
  score: number;
  matchReasons: string[];
  isAvailable: boolean;
  isPlanningTime?: boolean; // Teacher is in planning/hora-atividade (usable only as last resort)
  conflictReason?: string;
  isSameSubject: boolean;
  isSameArea: boolean;
  teachesSameClass: boolean;
  hasFreeWindow: boolean;
  substitutionsThisMonth: number;
  regularLessonsCount: number; // Aulas regulares atribuídas na grade
  weeklySubstitutionsCount: number; // Substituições realizadas/agendadas na semana
  totalWeeklyClasses: number; // Aulas regulares + substituições
  remainingCapacity: number; // 27 - totalWeeklyClasses
  isOverWeeklyLimit: boolean; // totalWeeklyClasses >= 27
}

export interface SchoolStats {
  totalSubstitutionsMonth: number;
  pendingSubstitutions: number;
  confirmedSubstitutions: number;
  coverageRate: number; // e.g. 96.5%
  totalAbsenceHours: number;
  topSubstitutes: { teacherName: string; count: number }[];
  absencesByReason: { reason: AbsenceReason; count: number }[];
}

export interface CoTeachingStatus {
  isCoTeaching: boolean;
  assignedTeachers: Teacher[];
  absentTeachers: Teacher[];
  presentTeachers: Teacher[];
  needsSubstitution: boolean;
}

export type ViewTab =
  | "grade_horaria"
  | "quadro_diario"
  | "nova_substituicao"
  | "relatorios";
