import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';

export interface ReportCardGrade {
  subject: string;
  b1: string | number;
  b2: string | number;
  b3: string | number;
  b4: string | number;
  sum?: string | number;
  validBimesters?: number;
  average: string | number;
  finalExam?: string | number;
  finalAverage: string | number;
  status: string;
}

export const OFFICIAL_SUBJECTS = [
  'Matemática',
  'Biologia',
  'Física',
  'Química',
  'História',
  'Geografia',
  'Sociologia',
  'Filosofia',
  'Português',
  'Ed. Física',
  'Inglês',
  'Espanhol',
  'Artes',
];

const SUBJECT_ALIASES: Record<string, string[]> = {
  'Matemática': ['mat', 'matematica'],
  'Biologia': ['bio', 'biologia'],
  'Física': ['fis', 'fisica'],
  'Química': ['qui', 'quimica'],
  'História': ['his', 'historia'],
  'Geografia': ['geo', 'geografia'],
  'Sociologia': ['soc', 'sociologia'],
  'Filosofia': ['fil', 'filosofia'],
  'Português': ['por', 'portugues', 'lingua portuguesa'],
  'Ed. Física': ['ed.f', 'ed f', 'ed fisica', 'ed. fisica', 'educacao fisica'],
  'Inglês': ['ing', 'ingles', 'lingua inglesa'],
  'Espanhol': ['esp', 'espanhol', 'lingua espanhola'],
  'Artes': ['art', 'arte', 'artes'],
};

const normalizeSubject = (s: string): string =>
  (s || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();

export const mergeReportCardGrades = (rawGrades: any[]): ReportCardGrade[] => {
  const safeData = Array.isArray(rawGrades) ? rawGrades : [];
  const usedIndices = new Set<number>();

  const officialRows: ReportCardGrade[] = OFFICIAL_SUBJECTS.map((subject) => {
    const normalizedOfficial = normalizeSubject(subject);
    const aliases = (SUBJECT_ALIASES[subject] || []).map(normalizeSubject);

    const matchIdx = safeData.findIndex((g: any, idx: number) => {
      if (usedIndices.has(idx)) return false;
      const normIncoming = normalizeSubject(g?.subject || '');
      return normIncoming === normalizedOfficial || aliases.includes(normIncoming);
    });

    if (matchIdx !== -1) {
      usedIndices.add(matchIdx);
      const existing = safeData[matchIdx];
      return {
        ...existing,
        subject,
        finalExam: existing.finalExam ?? '',
        finalAverage: existing.final ?? existing.finalAverage ?? '',
        status: existing.status || 'CURSANDO',
      };
    }

    return {
      subject,
      b1: '-',
      b2: '-',
      b3: '-',
      b4: '-',
      sum: '',
      validBimesters: 0,
      average: '',
      finalExam: '',
      finalAverage: '',
      status: 'CURSANDO',
    };
  });

  // Preserve any extra disciplines returned by the spreadsheet so none are silently dropped
  const extraRows: ReportCardGrade[] = safeData
    .filter((_, idx) => !usedIndices.has(idx))
    .map((g: any) => ({
      ...g,
      subject: g.subject || 'Disciplina',
      finalExam: g.finalExam ?? '',
      finalAverage: g.final ?? g.finalAverage ?? '',
      status: g.status || 'CURSANDO',
    }));

  return [...officialRows, ...extraRows];
};

export const parseGradeNumber = (val: string | number | undefined | null): number => {
  if (val === undefined || val === null) return NaN;
  const str = val.toString().trim();
  if (str === '' || str === '-' || str.toUpperCase() === 'S/N' || str.toUpperCase() === 'SN') {
    return NaN;
  }
  const parsed = parseFloat(str.replace(',', '.'));
  return !isNaN(parsed) && parsed >= 0 ? parsed : NaN;
};

export const formatGradeDisplay = (
  val: string | number | undefined | null,
  fallback = '-'
): string => {
  const num = parseGradeNumber(val);
  if (isNaN(num)) return fallback;
  return num.toFixed(1).replace('.', ',');
};

export const computeRowSum = (g: ReportCardGrade): string => {
  if (g.sum !== undefined && g.sum !== null && g.sum !== '') {
    return formatGradeDisplay(g.sum, '-');
  }
  const vals = [g.b1, g.b2, g.b3, g.b4].map(parseGradeNumber).filter((n) => !isNaN(n));
  if (vals.length === 0) return '-';
  return vals.reduce((a, b) => a + b, 0).toFixed(1).replace('.', ',');
};

export const parseClassDisplay = (classStr: string): { displayGrade: string; displayClass: string } => {
  const clean = (classStr || '').trim();
  if (!clean) return { displayGrade: '3º Ano', displayClass: 'A' };

  if (/^[1-9][A-Za-z]$/.test(clean)) {
    return { displayGrade: `${clean[0]}ª`, displayClass: clean[1].toUpperCase() };
  }

  const compactMatch = clean.match(/^([1-9])\s*[ºª°]?\s*(?:ano|s[eé]rie)?\s*[- ]?\s*([A-Za-z])$/i);
  if (compactMatch) {
    return { displayGrade: `${compactMatch[1]}ª`, displayClass: compactMatch[2].toUpperCase() };
  }

  if (clean.includes(' ')) {
    const parts = clean.split(/\s+/);
    if (parts.length >= 2) {
      return {
        displayGrade: parts.slice(0, -1).join(' '),
        displayClass: parts[parts.length - 1],
      };
    }
  }

  return { displayGrade: clean, displayClass: '-' };
};

export interface ReportCardSummary {
  totalSubjects: number;
  withGradesCount: number;
  approvedCount: number;
  finalExamCount: number;
  failedCount: number;
  inProgressCount: number;
  overallAverage: number | null;
  overallLabel: string;
  overallTone: 'emerald' | 'amber' | 'red' | 'blue' | 'slate';
}

export const summarizeReportCard = (grades: ReportCardGrade[]): ReportCardSummary => {
  let withGradesCount = 0;
  let approvedCount = 0;
  let finalExamCount = 0;
  let failedCount = 0;
  let inProgressCount = 0;
  let avgSum = 0;
  let avgCount = 0;

  for (const g of grades) {
    const bVals = [g.b1, g.b2, g.b3, g.b4].map(parseGradeNumber).filter((n) => !isNaN(n));
    if (bVals.length > 0) withGradesCount++;

    const avgNum = parseGradeNumber(g.average);
    const finalNum = parseGradeNumber(g.finalAverage);
    const effective = !isNaN(finalNum) ? finalNum : avgNum;
    if (!isNaN(effective)) {
      avgSum += effective;
      avgCount++;
    }

    const status = (g.status || 'CURSANDO').toUpperCase();
    if (status === 'APROVADO') approvedCount++;
    else if (status === 'AVAL. FINAL') finalExamCount++;
    else if (status === 'REPROVADO') failedCount++;
    else inProgressCount++;
  }

  const overallAverage = avgCount > 0 ? parseFloat((avgSum / avgCount).toFixed(1)) : null;

  let overallLabel = 'Em Curso';
  let overallTone: ReportCardSummary['overallTone'] = 'blue';

  if (withGradesCount === 0) {
    overallLabel = 'Sem Notas Lançadas';
    overallTone = 'slate';
  } else if (finalExamCount > 0) {
    overallLabel = `${finalExamCount} em Aval. Final`;
    overallTone = 'amber';
  } else if (inProgressCount === 0) {
    if (failedCount === 0) {
      overallLabel = 'Promovido';
      overallTone = 'emerald';
    } else if (failedCount === 1) {
      overallLabel = 'Deliberação (1 disc.)';
      overallTone = 'amber';
    } else if (failedCount <= 3) {
      overallLabel = `Prog. Parcial (${failedCount} disc.)`;
      overallTone = 'amber';
    } else {
      overallLabel = `Retido (${failedCount} disc.)`;
      overallTone = 'red';
    }
  } else if (failedCount > 0) {
    overallLabel = `${failedCount} Reprovada(s)`;
    overallTone = 'red';
  }

  return {
    totalSubjects: grades.length,
    withGradesCount,
    approvedCount,
    finalExamCount,
    failedCount,
    inProgressCount,
    overallAverage,
    overallLabel,
    overallTone,
  };
};

export const exportReportCardPdf = ({
  studentName,
  grade,
  classGroup,
  grades,
}: {
  studentName: string;
  grade: string;
  classGroup: string;
  grades: ReportCardGrade[];
}) => {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });

  doc.setFontSize(13);
  doc.setFont('helvetica', 'bold');
  doc.text('ECI EEFM MILTON CAMPOS', 105, 16, { align: 'center' });

  doc.setFontSize(10);
  doc.setFont('helvetica', 'normal');
  doc.text('BOLETIM ESCOLAR OFICIAL', 105, 22, { align: 'center' });

  doc.setFontSize(10);
  doc.setTextColor(30, 41, 59);
  doc.text(`Estudante: ${studentName.toUpperCase()}`, 14, 32);
  doc.text(`Série/Turma: ${grade} ${classGroup !== '-' ? classGroup : ''}`.trim(), 14, 38);
  doc.text(`Emitido em: ${new Date().toLocaleDateString('pt-BR')}`, 196, 38, { align: 'right' });

  autoTable(doc, {
    startY: 44,
    theme: 'grid',
    headStyles: {
      fillColor: [37, 99, 235],
      textColor: [255, 255, 255],
      fontStyle: 'bold',
      fontSize: 8,
      halign: 'center',
    },
    bodyStyles: {
      fontSize: 8,
      textColor: [15, 23, 42],
      halign: 'center',
    },
    columnStyles: {
      0: { halign: 'left', fontStyle: 'bold', cellWidth: 40 },
      8: { fontStyle: 'bold', cellWidth: 24 },
    },
    head: [[
      'Disciplina',
      '1º Bim',
      '2º Bim',
      '3º Bim',
      '4º Bim',
      'M. Anual',
      'Final',
      'M. Final',
      'Situação',
    ]],
    body: grades.map((g) => [
      g.subject,
      formatGradeDisplay(g.b1),
      formatGradeDisplay(g.b2),
      formatGradeDisplay(g.b3),
      formatGradeDisplay(g.b4),
      formatGradeDisplay(g.average),
      formatGradeDisplay(g.finalExam),
      formatGradeDisplay(g.finalAverage),
      (g.status || 'CURSANDO').toUpperCase(),
    ]),
  });

  const finalY = (doc as any).lastAutoTable?.finalY || 140;
  doc.setFontSize(7.5);
  doc.setTextColor(100, 116, 139);
  doc.text(
    'Critério de aprovação: Média Anual >= 6,0 (4 bimestres). Na Avaliação Final: Média Final = (Média Anual × 0,6) + (Nota da Final × 0,4) >= 5,0.',
    14,
    finalY + 8
  );

  const safeName = studentName.replace(/\s+/g, '_').replace(/[^\w\-]/g, '');
  doc.save(`Boletim_${safeName}.pdf`);
};
