import { Teacher, SubstituteCandidate, Substitution, AbsenceRecord, CoTeachingStatus } from "../types";
import { getWeekDateRange } from "./helpers";

/**
 * Checks co-teaching status for a specific class slot on a given date.
 * Rule: In co-teaching, a substitute is only needed if ALL assigned teachers are absent on the date.
 */
export function getCoTeachingStatusForSlot({
  teachers,
  absences,
  currentAbsentTeacherId,
  date,
  dayOfWeek,
  periodNumber,
  classGroupId,
}: {
  teachers: Teacher[];
  absences: AbsenceRecord[];
  currentAbsentTeacherId: string;
  date: string;
  dayOfWeek: 1 | 2 | 3 | 4 | 5;
  periodNumber: number;
  classGroupId: string;
}): CoTeachingStatus {
  // Find all teachers assigned to this class, dayOfWeek, and periodNumber
  const assignedTeachers = teachers.filter((t) =>
    t.schedule.some(
      (s) =>
        s.dayOfWeek === dayOfWeek &&
        s.periodNumber === periodNumber &&
        s.classGroupId === classGroupId
    )
  );

  const isCoTeaching = assignedTeachers.length > 1;

  // Helper to test if a teacher is absent on `date`
  const isTeacherAbsentOnDate = (teacherId: string) => {
    if (teacherId === currentAbsentTeacherId) return true;
    return absences.some(
      (a) =>
        a.teacherId === teacherId &&
        a.status !== "cancelada" &&
        date >= a.startDate &&
        date <= a.endDate
    );
  };

  const absentTeachers = assignedTeachers.filter((t) => isTeacherAbsentOnDate(t.id));
  const presentTeachers = assignedTeachers.filter((t) => !isTeacherAbsentOnDate(t.id));

  // If not co-teaching, needs substitution since the teacher is absent
  // If co-teaching, ONLY needs substitution if ALL assigned teachers are absent on this day!
  const needsSubstitution = !isCoTeaching || (assignedTeachers.length > 0 && presentTeachers.length === 0);

  return {
    isCoTeaching,
    assignedTeachers,
    absentTeachers,
    presentTeachers,
    needsSubstitution,
  };
}

export function findBestSubstitutes({
  teachers,
  absences,
  substitutions,
  absentTeacherId,
  allAbsentTeacherIds = [],
  currentlyAssignedInPeriod = [],
  date,
  dayOfWeek,
  periodNumber,
  subject,
  classGroupId,
  knowledgeArea,
  absentTeacher,
}: {
  teachers: Teacher[];
  absences: AbsenceRecord[];
  substitutions: Substitution[];
  absentTeacherId: string;
  allAbsentTeacherIds?: string[];
  currentlyAssignedInPeriod?: string[];
  date: string;
  dayOfWeek: 1 | 2 | 3 | 4 | 5;
  periodNumber: number;
  subject: string;
  classGroupId: string;
  knowledgeArea?: string;
  absentTeacher?: Teacher;
}): SubstituteCandidate[] {
  // 1. Identify teachers who are absent on this date
  const absentTeacherIds = new Set(
    absences
      .filter((abs) => {
        if (abs.status === "cancelada") return false;
        return date >= abs.startDate && date <= abs.endDate;
      })
      .map((abs) => abs.teacherId)
  );
  absentTeacherIds.add(absentTeacherId);
  allAbsentTeacherIds.forEach((id) => absentTeacherIds.add(id));

  // 2. Identify teachers who already have a substitution at this exact date & period
  const busyInSubstitutionTeacherIds = new Set(
    substitutions
      .filter(
        (sub) =>
          sub.date === date &&
          sub.periodNumber === periodNumber &&
          sub.substituteStatus !== "cancelada" &&
          sub.substituteStatus !== "recusada"
      )
      .map((sub) => sub.substituteTeacherId)
  );
  currentlyAssignedInPeriod.forEach((id) => busyInSubstitutionTeacherIds.add(id));

  const candidates: SubstituteCandidate[] = [];

  for (const teacher of teachers) {
    // Skip if teacher is the absent one, or not active
    if (teacher.id === absentTeacherId) continue;
    if (teacher.status !== "ativo") continue;

    // Calculate weekly assigned classes from schedule
    const regularLessonsCount = (teacher.schedule || []).filter(
      (slot) => !!slot.classGroupId || slot.activityType === "aula"
    ).length;

    // Count substitutions assigned to this teacher specifically IN THE SAME WEEK (Mon-Fri) as `date`
    const { startOfWeek, endOfWeek } = getWeekDateRange(date);
    const weeklySubstitutionsCount = (substitutions || []).filter(
      (sub) =>
        sub.substituteTeacherId === teacher.id &&
        sub.substituteStatus !== "cancelada" &&
        sub.substituteStatus !== "recusada" &&
        sub.date >= startOfWeek &&
        sub.date <= endOfWeek
    ).length;

    const totalWeeklyClasses = regularLessonsCount + weeklySubstitutionsCount;
    const MAX_WEEKLY_CLASSES = 27;
    const remainingCapacity = Math.max(0, MAX_WEEKLY_CLASSES - totalWeeklyClasses);
    const isOverWeeklyLimit = totalWeeklyClasses >= MAX_WEEKLY_CLASSES;

    // Check if teacher is absent today
    if (absentTeacherIds.has(teacher.id)) {
      candidates.push({
        teacher,
        score: 0,
        matchReasons: ["Ausente na data"],
        isAvailable: false,
        conflictReason: "Professor(a) ausente na data",
        isSameSubject: false,
        isSameArea: false,
        teachesSameClass: false,
        hasFreeWindow: false,
        substitutionsThisMonth: teacher.substitutionsThisMonth,
        regularLessonsCount,
        weeklySubstitutionsCount,
        totalWeeklyClasses,
        remainingCapacity,
        isOverWeeklyLimit,
      });
      continue;
    }

    // Check if already booked for another substitution in this period
    if (busyInSubstitutionTeacherIds.has(teacher.id)) {
      candidates.push({
        teacher,
        score: 0,
        matchReasons: ["Já escalado em outra substituição"],
        isAvailable: false,
        conflictReason: "Já escalado em outra substituição neste horário",
        isSameSubject: false,
        isSameArea: false,
        teachesSameClass: false,
        hasFreeWindow: false,
        substitutionsThisMonth: teacher.substitutionsThisMonth,
        regularLessonsCount,
        weeklySubstitutionsCount,
        totalWeeklyClasses,
        remainingCapacity,
        isOverWeeklyLimit,
      });
      continue;
    }

    // Check teacher's normal weekly timetable slot at this dayOfWeek and period
    const regularSlot = teacher.schedule.find(
      (slot) => slot.dayOfWeek === dayOfWeek && slot.periodNumber === periodNumber
    );

    // If regularSlot has a classGroupId assigned, teacher is busy teaching their own class
    const isTeachingRegularClass = !!regularSlot?.classGroupId;
    const isCoTeacherForThisClass = isTeachingRegularClass && regularSlot?.classGroupId === classGroupId;

    if (isTeachingRegularClass && !isCoTeacherForThisClass) {
      candidates.push({
        teacher,
        score: 5,
        matchReasons: [`Em aula regular com ${regularSlot?.classGroupName || "outra turma"}`],
        isAvailable: false,
        conflictReason: `Em aula na ${regularSlot?.classGroupName || "outra turma"} (${regularSlot?.subject || "Aula"})`,
        isSameSubject: teacher.mainSubject.toLowerCase() === subject.toLowerCase(),
        isSameArea: teacher.knowledgeArea === knowledgeArea,
        teachesSameClass: false,
        hasFreeWindow: false,
        isPlanningTime: false,
        substitutionsThisMonth: teacher.substitutionsThisMonth,
        regularLessonsCount,
        weeklySubstitutionsCount,
        totalWeeklyClasses,
        remainingCapacity,
        isOverWeeklyLimit,
      });
      continue;
    }

    // Check if teacher is in Day Off / Tarde de Folga (NOT available)
    const isDayOff = regularSlot?.activityType === "folga" || !!regularSlot?.isDayOff;
    if (isDayOff) {
      candidates.push({
        teacher,
        score: 0,
        matchReasons: ["Em dia/tarde de Folga"],
        isAvailable: false,
        conflictReason: "Em Folga / Tarde Livre (Indisponível)",
        isSameSubject: teacher.mainSubject.toLowerCase() === subject.toLowerCase(),
        isSameArea: teacher.knowledgeArea === knowledgeArea,
        teachesSameClass: false,
        hasFreeWindow: false,
        isPlanningTime: false,
        substitutionsThisMonth: teacher.substitutionsThisMonth,
        regularLessonsCount,
        weeklySubstitutionsCount,
        totalWeeklyClasses,
        remainingCapacity,
        isOverWeeklyLimit,
      });
      continue;
    }

    // Check if teacher is in Planning / Hora-Atividade (available ONLY if no real free window exists)
    const isPlanningTime = regularSlot?.activityType === "planejamento" || !!regularSlot?.isPlanning;

    let score = isPlanningTime ? 12 : 40; // Base score: Real free window gets high priority; Planning gets secondary
    const matchReasons: string[] = [];

    if (isCoTeacherForThisClass) {
      score = 200; // Massive priority for co-teachers
      matchReasons.push("Codocente da turma (Já presente)");
    } else if (!isPlanningTime) {
      matchReasons.push("Janela Livre (Disponível)");
    }

    // Check 27 weekly classes ceiling rule (regular classes + substitutions <= 27)
    if (isOverWeeklyLimit) {
      score -= 30; // Strong penalty for teachers at or above 27 weekly classes
      matchReasons.push(`⚠️ Teto semanal atingido (${totalWeeklyClasses}/27 aulas)`);
    } else {
      score += Math.min(15, remainingCapacity * 2); // Priority to teachers with available capacity
      matchReasons.push(`Carga: ${totalWeeklyClasses}/27 aulas`);
    }

    // Check subject affinity
    const isSameMainSubject =
      teacher.mainSubject.toLowerCase().includes(subject.toLowerCase()) ||
      subject.toLowerCase().includes(teacher.mainSubject.toLowerCase());
    const isSecondarySubject = teacher.secondarySubjects.some((s) =>
      s.toLowerCase().includes(subject.toLowerCase())
    );

    const isSameSubject = isSameMainSubject || isSecondarySubject;

    if (isSameMainSubject) {
      score += 45;
      matchReasons.push(`Mesma disciplina (${teacher.mainSubject})`);
    } else if (isSecondarySubject) {
      score += 30;
      matchReasons.push(`Afinidade na disciplina secundária`);
    }

    // Check knowledge area affinity
    const isSameArea =
      !!knowledgeArea &&
      (teacher.knowledgeArea === knowledgeArea ||
        (knowledgeArea === "Matemática" && teacher.mainSubject === "Física") ||
        (knowledgeArea === "Ciências da Natureza" &&
          (teacher.mainSubject === "Física" || teacher.mainSubject === "Química" || teacher.mainSubject.includes("Biologia"))));

    if (isSameArea && !isSameSubject) {
      score += 20;
      matchReasons.push(`Mesma área (${teacher.knowledgeArea})`);
    }

    // Check if teacher leciona para esta mesma turma em outro dia/horário (bom conhecimento dos alunos)
    const teachesThisClass = teacher.schedule.some((slot) => slot.classGroupId === classGroupId);
    if (teachesThisClass) {
      score += 15;
      matchReasons.push("Já leciona para esta turma");
    }

    // Check adjacent periods presence (if teacher has class right before or after)
    const hasPreviousClass = teacher.schedule.some(
      (slot) => slot.dayOfWeek === dayOfWeek && slot.periodNumber === periodNumber - 1 && slot.classGroupId
    );
    const hasNextClass = teacher.schedule.some(
      (slot) => slot.dayOfWeek === dayOfWeek && slot.periodNumber === periodNumber + 1 && slot.classGroupId
    );

    if (hasPreviousClass || hasNextClass) {
      score += 10;
      matchReasons.push("Presente na escola no período adjacente");
    }

    candidates.push({
      teacher,
      score: Math.max(5, score), // Removed 100 cap so 200 points for co-teachers can win
      matchReasons,
      isAvailable: true,
      isSameSubject,
      isSameArea,
      teachesSameClass: teachesThisClass,
      hasFreeWindow: !isPlanningTime,
      isPlanningTime: isPlanningTime,
      substitutionsThisMonth: teacher.substitutionsThisMonth,
      regularLessonsCount,
      weeklySubstitutionsCount,
      totalWeeklyClasses,
      remainingCapacity,
      isOverWeeklyLimit,
    });
  }

  // Sort candidates:
  // 1. Available teachers with real free window first
  // 2. Available teachers in planning time second (if no other teacher available)
  // 3. Unavailable teachers last (in class, day off, absent)
  // 4. By score descending
  return candidates.sort((a, b) => {
    if (a.isAvailable && !b.isAvailable) return -1;
    if (!a.isAvailable && b.isAvailable) return 1;

    if (a.isAvailable && b.isAvailable) {
      // Prioritize teachers with real free window over teachers in planning time
      const aIsRealFree = !a.isPlanningTime;
      const bIsRealFree = !b.isPlanningTime;
      if (aIsRealFree && !bIsRealFree) return -1;
      if (!aIsRealFree && bIsRealFree) return 1;

      return b.score - a.score;
    }
    return 0;
  });
}
