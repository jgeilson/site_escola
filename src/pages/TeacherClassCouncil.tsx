import { useState, useEffect, useMemo } from 'react';
import DashboardLayout from '../components/DashboardLayout';
import { 
  School, 
  Users, 
  Search, 
  ChevronRight, 
  Loader2, 
  AlertTriangle, 
  CheckCircle2, 
  FileText,
  TrendingDown,
  Filter,
  X,
  Target,
  AlertCircle
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';

interface SubjectGrade {
  subject: string;
  b1: string;
  b2: string;
  b3: string;
  b4: string;
  finalExam?: string;
  average: number;
  annualAverage?: number;
  finalAverage?: number | null;
  validBimesters?: number;
  gradesSum?: number;
  isPartial?: boolean;
}

interface RawStudentCouncilData {
  name: string;
  grades: SubjectGrade[];
}

type CouncilStatus =
  | 'critical'
  | 'warning'
  | 'ok'
  | 'infrequente'
  | 'deliberation'
  | 'partial_progression'
  | 'retention';

interface StudentCouncilData extends RawStudentCouncilData {
  criticalCount: number;
  incompleteCount: number;
  status: CouncilStatus;
}

type AverageMode = 'annual' | 'final';

const parseBimesterValue = (raw: string | undefined | null): number => {
  if (raw === '-' || raw === null || raw === undefined || raw === '') return NaN;
  const parsed = parseFloat(raw.toString().replace(',', '.'));
  return !isNaN(parsed) && parsed >= 0 ? parsed : NaN;
};

const computeAnnualTargetInfo = (g: SubjectGrade) => {
  const rawList = [g.b1, g.b2, g.b3, g.b4];
  const bVals = rawList.map((raw) => parseBimesterValue(raw));
  const validVals = bVals.filter((v) => !isNaN(v));
  const validCount = validVals.length;
  const missingCount = 4 - validCount;
  const sum = validVals.reduce((a, b) => a + b, 0);
  const annualAvg = validCount > 0 ? parseFloat((sum / 4).toFixed(1)) : -1;
  const launchedAvg = validCount > 0 ? parseFloat((sum / validCount).toFixed(1)) : -1;
  const neededFor24 = parseFloat(Math.max(0, 24 - sum).toFixed(1));
  const rawNeededFinal = validCount > 0 && annualAvg < 6 ? Math.max(0, (5 - annualAvg * 0.6) / 0.4) : 0;
  const neededFinal =
    validCount > 0 && annualAvg < 6
      ? parseFloat((Math.ceil((rawNeededFinal - 1e-9) * 10) / 10).toFixed(1))
      : 0;
  const finalExamVal = parseBimesterValue(g.finalExam);
  const hasFinalExam = validCount === 4 && annualAvg < 6 && !isNaN(finalExamVal);
  const finalAverage = hasFinalExam
    ? parseFloat((annualAvg * 0.6 + finalExamVal * 0.4).toFixed(1))
    : null;

  let statusText = '';
  let tone: 'emerald' | 'amber' | 'red' | 'slate' = 'slate';

  if (validCount === 0) {
    statusText = 'Sem notas lançadas';
    tone = 'slate';
  } else if (validCount === 4) {
    if (annualAvg >= 6) {
      statusText = 'Média atingida';
      tone = 'emerald';
    } else if (hasFinalExam && finalAverage !== null) {
      if (finalAverage >= 5) {
        statusText = 'Aprovado na Final';
        tone = 'emerald';
      } else {
        statusText = 'Retido na Final';
        tone = 'red';
      }
    } else if (neededFinal <= 10) {
      statusText = `Final: precisa de ${neededFinal.toFixed(1).replace('.', ',')}`;
      tone = 'amber';
    } else {
      statusText = `Final: inviável (${neededFinal.toFixed(1).replace('.', ',')})`;
      tone = 'red';
    }
  } else if (missingCount === 1) {
    if (neededFor24 <= 0) {
      statusText = 'Garantida (≥ 24 pts)';
      tone = 'emerald';
    } else if (neededFor24 <= 10) {
      statusText = `Precisa de ${neededFor24.toFixed(1).replace('.', ',')} no aberto`;
      tone = 'amber';
    } else {
      statusText = 'Vai p/ Final (> 10,0)';
      tone = 'red';
    }
  } else {
    const maxPossible = missingCount * 10;
    if (neededFor24 <= 0) {
      statusText = 'Garantida (≥ 24 pts)';
      tone = 'emerald';
    } else if (neededFor24 > maxPossible) {
      statusText = 'Vai p/ Final (máx. < 24)';
      tone = 'red';
    } else {
      const avgPerMissing = (neededFor24 / missingCount).toFixed(1).replace('.', ',');
      statusText = `Faltam ${neededFor24.toFixed(1).replace('.', ',')} pts (${avgPerMissing}/bim)`;
      tone = 'amber';
    }
  }

  return {
    rawList,
    bVals,
    validCount,
    missingCount,
    sum: parseFloat(sum.toFixed(1)),
    annualAvg,
    launchedAvg,
    neededFor24,
    neededFinal,
    finalExamVal,
    hasFinalExam,
    finalAverage,
    statusText,
    tone
  };
};

export default function TeacherClassCouncil() {
  const [classes, setClasses] = useState<string[]>([]);
  const [selectedClass, setSelectedClass] = useState<string>('');
  const [rawStudents, setRawStudents] = useState<RawStudentCouncilData[]>([]);
  const [loading, setLoading] = useState(false);
  const [studentsLoading, setStudentsLoading] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [filterStatus, setFilterStatus] = useState<'all' | CouncilStatus | 'missing'>('all');
  const [gradeFilter, setGradeFilter] = useState<'all' | 'low' | 'missing'>('all');
  const [filterSubject, setFilterSubject] = useState<string | null>(null);
  const [selectedBimester, setSelectedBimester] = useState<'all' | '1' | '2' | '3' | '4'>('all');
  const [averageMode, setAverageMode] = useState<AverageMode>('annual');
  const [deliberationDecisions, setDeliberationDecisions] = useState<Record<string, 'promover' | 'prog_parcial'>>({});
  const [showStats, setShowStats] = useState(false);
  const [detailModal, setDetailModal] = useState<{
    studentName: string;
    focusedSubject?: string;
  } | null>(null);
  const [simulatedFinalGrade, setSimulatedFinalGrade] = useState('');

  const isAnnualMode = selectedBimester === 'all';

  useEffect(() => {
    setSimulatedFinalGrade('');
  }, [detailModal?.studentName, detailModal?.focusedSubject]);

  useEffect(() => {
    if (!detailModal) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setDetailModal(null);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [detailModal]);

  const computeSubjectDisplay = (
    g: SubjectGrade,
    bim: string = selectedBimester,
    mode: AverageMode = averageMode
  ) => {
    if (bim !== 'all') {
      const raw = g[`b${bim}` as keyof SubjectGrade] as string;
      const val = parseBimesterValue(raw);
      if (isNaN(val)) {
        return {
          isMissing: true,
          hasAnyLaunched: false,
          value: -1,
          display: 'S/N',
          missingBadge: 'S/N',
          isBelowAverage: false,
          usedFinal: false
        };
      }
      return {
        isMissing: false,
        hasAnyLaunched: true,
        value: val,
        display: raw.toString().replace('.', ','),
        missingBadge: 'S/N',
        isBelowAverage: val >= 0 && val < 6,
        usedFinal: false
      };
    }

    const bVals = [1, 2, 3, 4].map((b) =>
      parseBimesterValue(g[`b${b}` as keyof SubjectGrade] as string)
    );
    const allValid = bVals.filter((v) => !isNaN(v));

    if (allValid.length === 0) {
      return {
        isMissing: true,
        hasAnyLaunched: false,
        value: -1,
        display: 'S/N',
        missingBadge: 'S/N',
        isBelowAverage: false,
        usedFinal: false
      };
    }

    // Annual / Final Mode: compute /4 when at least 1 grade exists (0.0 counts as valid),
    // use dark missing-style card whenever any of the 4 bimesters is unfilled,
    // and in Final Mode apply Column G Final Exam when all 4 bimesters exist and annual avg < 6.0
    const sumAll = allValid.reduce((a, b) => a + b, 0);
    const val = parseFloat((sumAll / 4).toFixed(1));
    const isIncomplete = allValid.length < 4;
    const finalExamVal = parseBimesterValue(g.finalExam);

    if (mode === 'final' && !isIncomplete && val < 6 && !isNaN(finalExamVal)) {
      const finalVal = parseFloat((val * 0.6 + finalExamVal * 0.4).toFixed(1));
      return {
        isMissing: false,
        hasAnyLaunched: true,
        value: finalVal,
        display: finalVal.toFixed(1),
        missingBadge: finalVal.toFixed(1),
        isBelowAverage: finalVal < 5,
        usedFinal: true
      };
    }

    return {
      isMissing: isIncomplete,
      hasAnyLaunched: true,
      value: val,
      display: val.toFixed(1),
      missingBadge: val.toFixed(1),
      isBelowAverage: val >= 0 && val < 6,
      usedFinal: false
    };
  };

  const checkIsMissing = (g: SubjectGrade, bim: string) => {
    return computeSubjectDisplay(g, bim, averageMode).isMissing;
  };

  useEffect(() => {
    setFilterStatus('all');
  }, [isAnnualMode]);

  const students: StudentCouncilData[] = useMemo(() => {
    return rawStudents.map((s) => {
      let criticalCount = 0;
      let incompleteCount = 0;
      let hasAnyGrade = false;

      s.grades.forEach((g) => {
        const info = computeSubjectDisplay(g, selectedBimester, averageMode);
        if (info.hasAnyLaunched) {
          hasAnyGrade = true;
          if (info.isMissing) {
            incompleteCount++;
          }
        }
        if (info.isBelowAverage) {
          criticalCount++;
        }
      });

      let status: CouncilStatus = 'ok';
      if (isAnnualMode) {
        if (!hasAnyGrade || criticalCount > 3) {
          status = 'retention';
        } else if (criticalCount === 1) {
          status = 'deliberation';
        } else if (criticalCount === 2 || criticalCount === 3) {
          status = 'partial_progression';
        }
      } else {
        if (!hasAnyGrade) {
          status = 'infrequente';
        } else if (criticalCount >= 3) {
          status = 'critical';
        } else if (criticalCount > 0) {
          status = 'warning';
        }
      }

      return {
        ...s,
        criticalCount,
        incompleteCount,
        status
      };
    });
  }, [rawStudents, selectedBimester, averageMode, isAnnualMode]);

  const modalStudent = useMemo(
    () => (detailModal ? students.find((s) => s.name === detailModal.studentName) || null : null),
    [detailModal, students]
  );

  useEffect(() => {
    fetchClasses();
  }, []);

  const areasConhecimento = {
    'Matemática': ['Matemática', 'Mat'],
    'Ciências da Natureza': ['Biologia', 'Bio', 'Física', 'Fis', 'Química', 'Qui'],
    'Ciências Humanas': ['História', 'His', 'Geografia', 'Geo', 'Sociologia', 'Soc', 'Filosofia', 'Fil'],
    'Linguagens': ['Português', 'Por', 'Ed. Física', 'Educacao Fisica', 'Ed.F', 'Inglês', 'Ing', 'Espanhol', 'Esp', 'Artes', 'Art']
  };

  const getAreaForSubject = (subject: string) => {
    const norm = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
    const sNorm = norm(subject);
    
    for (const [area, subjects] of Object.entries(areasConhecimento)) {
      if (subjects.some(sub => norm(sub) === sNorm || sNorm.includes(norm(sub)))) {
        return area;
      }
    }
    return 'Outros';
  };

  const stats = (() => {
    if (students.length === 0) return null;

    const totalStudents = students.length;
    const okStudents = students.filter(s => s.status === 'ok').length;
    const approvalRate = ((okStudents / totalStudents) * 100).toFixed(1);

    // General Class Average
    let totalGradesSum = 0;
    let totalGradesCount = 0;
    
    // Subject Ranking
    const subjectFailureCount: { [key: string]: number } = {};
    
    // Area Averages
    const areaGrades: { [key: string]: { sum: number, count: number } } = {
      'Matemática': { sum: 0, count: 0 },
      'Ciências da Natureza': { sum: 0, count: 0 },
      'Ciências Humanas': { sum: 0, count: 0 },
      'Linguagens': { sum: 0, count: 0 }
    };

    students.forEach(student => {
      student.grades.forEach(g => {
        const info = computeSubjectDisplay(g, selectedBimester, averageMode);
        if (info.value >= 0) {
          const val = info.value;
          totalGradesSum += val;
          totalGradesCount++;

          const area = getAreaForSubject(g.subject);
          if (areaGrades[area]) {
            areaGrades[area].sum += val;
            areaGrades[area].count++;
          }

          if (info.isBelowAverage) {
            subjectFailureCount[g.subject] = (subjectFailureCount[g.subject] || 0) + 1;
          }
        }
      });
    });

    const classAverage = totalGradesCount > 0 ? (totalGradesSum / totalGradesCount).toFixed(1) : '0.0';
    const classAvgNum = parseFloat(classAverage);
    
    const sortedSubjects = Object.entries(subjectFailureCount)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5);

    const areaAverages = Object.entries(areaGrades).map(([name, data]) => {
      const avg = data.count > 0 ? (data.sum / data.count).toFixed(1) : '0.0';
      const avgNum = parseFloat(avg);
      return {
        name,
        avg,
        deviation: classAvgNum > 0 ? avgNum - classAvgNum : 0,
        count: data.count
      };
    });

    const mostCriticalArea = [...areaAverages]
      .filter(a => a.count > 0)
      .sort((a, b) => parseFloat(a.avg) - parseFloat(b.avg))[0] || null;

    return {
      approvalRate,
      classAverage,
      sortedSubjects,
      areaAverages,
      mostCriticalArea
    };
  })();

  const fetchClasses = async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/management/classes?source=grades');
      const data = await res.json();
      if (Array.isArray(data)) {
        setClasses(data);
      }
    } catch (err) {
      console.error('Error fetching classes:', err);
    } finally {
      setLoading(false);
    }
  };

  const fetchClassGrades = async (className: string) => {
    setStudentsLoading(true);
    try {
      const res = await fetch(`/api/management/class/grades/${encodeURIComponent(className)}`);
      const data = await res.json();
      if (Array.isArray(data)) {
        setRawStudents(data);
      } else {
        setRawStudents([]);
      }
    } catch (err) {
      console.error('Error fetching class grades:', err);
      setRawStudents([]);
    } finally {
      setStudentsLoading(false);
    }
  };

  const handleClassSelect = (className: string) => {
    setSelectedClass(className);
    setFilterSubject(null);
    fetchClassGrades(className);
  };

  const exportToPDF = () => {
    if (!students.length || !selectedClass) return;

    const isFinalPdf = isAnnualMode && averageMode === 'final';
    const isAnnualPdf = isAnnualMode && averageMode === 'annual';
    const doc = new jsPDF({ orientation: isFinalPdf ? 'landscape' : 'portrait' });
    const now = new Date().toLocaleDateString('pt-BR');

    const exportStudents = students.filter(
      (s) => filterStatus === 'all' || s.status === filterStatus
    );

    const getAnnualStatusLabel = (s: StudentCouncilData) => {
      const decisionKey = `${selectedClass}::${s.name}`;
      const decision = deliberationDecisions[decisionKey];
      if (s.status === 'retention') return 'RETENÇÃO';
      if (s.status === 'partial_progression') return 'PROG. PARCIAL';
      if (s.status === 'deliberation') {
        if (decision === 'promover') return 'PROMOVIDO (CONSELHO)';
        if (decision === 'prog_parcial') return 'PROG. PARCIAL (CONSELHO)';
        return 'DELIBERAÇÃO (1 DISC.)';
      }
      return 'PROMOVIDO';
    };

    const getBimesterStatusLabel = (s: StudentCouncilData) => {
      if (s.status === 'critical') return 'CRÍTICO';
      if (s.status === 'warning') return 'ATENÇÃO';
      if (s.status === 'infrequente') return 'INFREQUENTE';
      return 'REGULAR';
    };

    if (isAnnualPdf) {
      // Compact top header
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(14);
      doc.setTextColor(15, 23, 42);
      doc.text('Relatório Anual — Pré-Avaliação Final', 14, 13);

      doc.setFontSize(10.5);
      doc.setTextColor(30, 41, 59);
      doc.text(`Turma: ${selectedClass}`, 196, 13, { align: 'right' });

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8.5);
      doc.setTextColor(100, 116, 139);
      doc.text('Critério: Média Anual >= 6,0 (4 bimestres)  •  Nota máxima da Final: 10,0', 14, 18.5);
      doc.text(`Data: ${now}`, 196, 18.5, { align: 'right' });

      type PdfCellLine =
        | { kind: 'sectionTitle'; text: string; tone: 'amber' | 'slate' }
        | {
            kind: 'finalPair';
            left: { text: string; overTen: boolean };
            right?: { text: string; overTen: boolean };
          }
        | { kind: 'openLine'; text: string }
        | { kind: 'ok'; text: string };

      let readyCount = 0;
      let finalStudentsCount = 0;
      let onlyOpenCount = 0;
      let overTenStudentsCount = 0;

      const cellLayouts: PdfCellLine[][] = [];
      doc.setFontSize(8);

      const tableData = exportStudents.map((s) => {
        const hasAnyLaunched = s.grades.some(
          (g) => computeSubjectDisplay(g, 'all', 'annual').hasAnyLaunched
        );

        const finalItems: Array<{ text: string; overTen: boolean }> = [];
        const openSubjects: string[] = [];

        if (hasAnyLaunched) {
          s.grades.forEach((g) => {
            const target = computeAnnualTargetInfo(g);
            if (target.validCount === 4) {
              if (target.annualAvg < 6) {
                const overTen = target.neededFinal > 10;
                const needStr = target.neededFinal.toFixed(1).replace('.', ',');
                finalItems.push({
                  text: overTen
                    ? `${g.subject}: ${needStr} (>10,0)`
                    : `${g.subject}: ${needStr}`,
                  overTen,
                });
              }
            } else {
              openSubjects.push(g.subject);
            }
          });
        }

        const hasFinal = finalItems.length > 0;
        const hasOverTen = finalItems.some((item) => item.overTen);
        const hasOpen = !hasAnyLaunched || openSubjects.length > 0;

        if (!hasFinal && !hasOpen) readyCount++;
        else if (hasFinal) finalStudentsCount++;
        else onlyOpenCount++;

        if (hasOverTen) overTenStudentsCount++;

        const layout: PdfCellLine[] = [];

        if (!hasAnyLaunched) {
          layout.push({ kind: 'sectionTitle', text: 'Em aberto:', tone: 'slate' });
          layout.push({
            kind: 'openLine',
            text: 'Todas as disciplinas sem notas lançadas',
          });
        } else if (!hasFinal && !hasOpen) {
          layout.push({ kind: 'ok', text: 'Sem pendências (todas >= 6,0)' });
        } else {
          if (finalItems.length > 0) {
            layout.push({
              kind: 'sectionTitle',
              text: `Avaliação Final (${finalItems.length}):`,
              tone: 'amber',
            });

            doc.setFont('helvetica', 'normal');
            doc.setFontSize(8);
            let idx = 0;
            while (idx < finalItems.length) {
              const current = finalItems[idx];
              const next = finalItems[idx + 1];
              const currentTooWide = doc.getTextWidth(current.text) > 54;
              const nextTooWide = next ? doc.getTextWidth(next.text) > 54 : false;

              if (next && !currentTooWide && !nextTooWide) {
                layout.push({ kind: 'finalPair', left: current, right: next });
                idx += 2;
              } else {
                layout.push({ kind: 'finalPair', left: current });
                idx += 1;
              }
            }
          }

          if (openSubjects.length > 0) {
            layout.push({
              kind: 'sectionTitle',
              text: `Em aberto (${openSubjects.length}):`,
              tone: 'slate',
            });
            doc.setFont('helvetica', 'normal');
            doc.setFontSize(8);
            const wrappedOpen = doc.splitTextToSize(openSubjects.join(', '), 111) as string[];
            wrappedOpen.forEach((line) => {
              layout.push({ kind: 'openLine', text: line });
            });
          }
        }

        cellLayouts.push(layout);

        const pendingCount = !hasAnyLaunched
          ? s.grades.length
          : finalItems.length + openSubjects.length;

        return [
          s.name,
          pendingCount.toString(),
          Array(Math.max(1, layout.length)).fill(' ').join('\n'),
        ];
      });

      // Highlighted mutually exclusive summary cards (total = ready + final + onlyOpen)
      const cards = [
        {
          label: 'TOTAL DE ALUNOS',
          value: exportStudents.length.toString(),
          fill: [241, 245, 249] as [number, number, number],
          border: [203, 213, 225] as [number, number, number],
          text: [15, 23, 42] as [number, number, number],
        },
        {
          label: 'SEM PENDÊNCIAS',
          value: readyCount.toString(),
          fill: [236, 253, 245] as [number, number, number],
          border: [167, 243, 208] as [number, number, number],
          text: [5, 150, 105] as [number, number, number],
        },
        {
          label: 'EM AVALIAÇÃO FINAL',
          value:
            overTenStudentsCount > 0
              ? `${finalStudentsCount} (${overTenStudentsCount} >10)`
              : finalStudentsCount.toString(),
          fill: [255, 251, 235] as [number, number, number],
          border: [253, 230, 138] as [number, number, number],
          text: [180, 83, 9] as [number, number, number],
        },
        {
          label: 'APENAS EM ABERTO',
          value: onlyOpenCount.toString(),
          fill: [240, 249, 255] as [number, number, number],
          border: [186, 230, 253] as [number, number, number],
          text: [3, 105, 161] as [number, number, number],
        },
      ];

      const cardW = 44;
      const cardGap = 2;
      const cardY = 21.5;
      const cardH = 9.5;

      cards.forEach((c, idx) => {
        const x = 14 + idx * (cardW + cardGap);
        doc.setFillColor(...c.fill);
        doc.setDrawColor(...c.border);
        doc.setLineWidth(0.3);
        doc.roundedRect(x, cardY, cardW, cardH, 1.5, 1.5, 'FD');

        doc.setFont('helvetica', 'bold');
        doc.setFontSize(6.5);
        doc.setTextColor(100, 116, 139);
        doc.text(c.label, x + 2.5, cardY + 3.4);

        doc.setFontSize(10);
        doc.setTextColor(...c.text);
        doc.text(c.value, x + 2.5, cardY + 8);
      });

      autoTable(doc, {
        startY: 33.5,
        head: [['Aluno', 'Qtd.', 'Situação por disciplina']],
        body: tableData,
        rowPageBreak: 'avoid',
        headStyles: {
          fillColor: [30, 41, 59],
          textColor: [255, 255, 255],
          fontSize: 8.5,
          fontStyle: 'bold',
          cellPadding: { top: 2.5, bottom: 2.5, left: 3, right: 3 },
        },
        bodyStyles: {
          fontSize: 8,
          valign: 'middle',
          cellPadding: { top: 2.3, bottom: 2.3, left: 3, right: 3 },
        },
        columnStyles: {
          0: { cellWidth: 50, fontStyle: 'bold', textColor: [15, 23, 42], fontSize: 8.5 },
          1: { cellWidth: 14, halign: 'center', fontStyle: 'bold', fontSize: 8.5 },
          2: { cellWidth: 118 },
        },
        alternateRowStyles: { fillColor: [248, 250, 252] },
        didParseCell: (data) => {
          if (data.section === 'head' && data.column.index === 1) {
            data.cell.styles.halign = 'center';
          }
          if (data.section === 'body' && data.column.index === 1) {
            const val = parseInt(data.cell.text[0] || '0', 10);
            data.cell.styles.textColor = val === 0 ? [5, 150, 105] : [51, 65, 85];
          }
        },
        didDrawCell: (data) => {
          if (data.section === 'body' && data.column.index === 2) {
            const layout = cellLayouts[data.row.index];
            if (!layout || layout.length === 0) return;

            const padTop = 2.3;
            const padBottom = 2.3;
            const availH = Math.max(4, data.cell.height - padTop - padBottom);
            const stepY = availH / layout.length;
            const leftX = data.cell.x + 3;
            const rightX = data.cell.x + 60;

            layout.forEach((line, lineIdx) => {
              const y = data.cell.y + padTop + stepY * lineIdx + stepY * 0.72;
              doc.setFontSize(8);

              if (line.kind === 'ok') {
                doc.setFont('helvetica', 'bold');
                doc.setTextColor(5, 150, 105);
                doc.text(line.text, leftX, y);
              } else if (line.kind === 'sectionTitle') {
                doc.setFont('helvetica', 'bold');
                if (line.tone === 'amber') doc.setTextColor(180, 83, 9);
                else doc.setTextColor(71, 85, 105);
                doc.text(line.text, leftX, y);
              } else if (line.kind === 'openLine') {
                doc.setFont('helvetica', 'normal');
                doc.setTextColor(71, 85, 105);
                doc.text(line.text, leftX, y);
              } else if (line.kind === 'finalPair') {
                const drawItem = (item: { text: string; overTen: boolean }, xPos: number) => {
                  if (item.overTen) {
                    doc.setFont('helvetica', 'bold');
                    doc.setTextColor(185, 28, 28);
                  } else {
                    doc.setFont('helvetica', 'normal');
                    doc.setTextColor(146, 64, 14);
                  }
                  doc.text(item.text, xPos, y);
                };
                drawItem(line.left, leftX);
                if (line.right) {
                  drawItem(line.right, rightX);
                }
              }
            });
          }
        },
      });

      // Segundo relatório na sequência: Listas por Disciplina (apenas 4 bimestres finalizados e Média Anual < 6,0)
      const subjectFinalMap = new Map<
        string,
        Array<{ studentName: string; annualAvg: number; neededFinal: number }>
      >();

      exportStudents.forEach((s) => {
        s.grades.forEach((g) => {
          const target = computeAnnualTargetInfo(g);
          if (target.validCount === 4 && target.annualAvg < 6) {
            const list = subjectFinalMap.get(g.subject) || [];
            list.push({
              studentName: s.name,
              annualAvg: target.annualAvg,
              neededFinal: target.neededFinal,
            });
            subjectFinalMap.set(g.subject, list);
          }
        });
      });

      const disciplinesWithFinal = Array.from(subjectFinalMap.entries()).sort((a, b) =>
        a[0].localeCompare(b[0], 'pt-BR')
      );

      doc.addPage();
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(14);
      doc.setTextColor(15, 23, 42);
      doc.text('Listas por Disciplina — Recuperação Final', 14, 13);

      doc.setFontSize(10.5);
      doc.setTextColor(30, 41, 59);
      doc.text(`Turma: ${selectedClass}`, 196, 13, { align: 'right' });

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8.5);
      doc.setTextColor(100, 116, 139);
      doc.text(
        'Somente disciplinas com média anual < 6,0 e sem pendências.',
        14,
        18.5
      );
      doc.text(`Data: ${now}`, 196, 18.5, { align: 'right' });

      if (disciplinesWithFinal.length === 0) {
        doc.setFontSize(10);
        doc.setTextColor(71, 85, 105);
        doc.text(
          'Nenhuma disciplina possui estudantes com os 4 bimestres finalizados em recuperação final.',
          14,
          30
        );
      } else {
        let currentY = 24;
        disciplinesWithFinal.forEach(([subjectName, list]) => {
          const sortedList = [...list].sort((a, b) =>
            a.studentName.localeCompare(b.studentName, 'pt-BR')
          );

          if (currentY > 245) {
            doc.addPage();
            currentY = 16;
          }

          autoTable(doc, {
            startY: currentY,
            rowPageBreak: 'avoid',
            head: [
              [
                {
                  content: `${subjectName} — ${sortedList.length} ${
                    sortedList.length === 1 ? 'aluno' : 'alunos'
                  } em recuperação final`,
                  colSpan: 4,
                  styles: {
                    fillColor: [30, 41, 59],
                    textColor: [255, 255, 255],
                    halign: 'left',
                    fontSize: 9,
                    fontStyle: 'bold',
                  },
                },
              ],
              ['Nº', 'Estudante', 'Média Anual', 'Nota Necessária na Final'],
            ],
            body: sortedList.map((item, idx) => {
              const overTen = item.neededFinal > 10;
              const needStr = item.neededFinal.toFixed(1).replace('.', ',');
              return [
                (idx + 1).toString(),
                item.studentName,
                item.annualAvg.toFixed(1).replace('.', ','),
                overTen ? `${needStr} (>10,0)` : needStr,
              ];
            }),
            headStyles: { fillColor: [71, 85, 105], fontSize: 8.5 },
            bodyStyles: { fontSize: 8.5, valign: 'middle' },
            columnStyles: {
              0: { cellWidth: 14, halign: 'center' },
              1: { fontStyle: 'bold', textColor: [15, 23, 42] },
              2: { cellWidth: 30, halign: 'center' },
              3: { cellWidth: 48, halign: 'center', fontStyle: 'bold' },
            },
            alternateRowStyles: { fillColor: [248, 250, 252] },
            didParseCell: (data) => {
              if (data.section === 'body' && data.column.index === 3) {
                const text = data.cell.text[0] || '';
                data.cell.styles.textColor = text.includes('>10,0')
                  ? [185, 28, 28]
                  : [180, 83, 9];
              }
            },
          });

          currentY = ((doc as any).lastAutoTable?.finalY || currentY) + 7;
        });
      }

      // Terceiro relatório na sequência: Listas por Disciplina para Mural (apenas nomes, sem notas)
      doc.addPage();
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(14);
      doc.setTextColor(15, 23, 42);
      doc.text('Avaliação Final — Listas por Disciplina (Mural)', 14, 13);

      doc.setFontSize(10);
      doc.setTextColor(30, 41, 59);
      doc.text(`Turma: ${selectedClass}  •  Data: ${now}`, 196, 13, { align: 'right' });

      if (disciplinesWithFinal.length === 0) {
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(10);
        doc.setTextColor(71, 85, 105);
        doc.text(
          'Nenhuma disciplina possui estudantes convocados para a Avaliação Final.',
          14,
          24
        );
      } else {
        let muralY = 19;
        disciplinesWithFinal.forEach(([subjectName, list]) => {
          const sortedList = [...list].sort((a, b) =>
            a.studentName.localeCompare(b.studentName, 'pt-BR')
          );

          if (muralY > 245) {
            doc.addPage();
            muralY = 16;
          }

          autoTable(doc, {
            startY: muralY,
            rowPageBreak: 'avoid',
            head: [
              [
                {
                  content: `${subjectName} — ${sortedList.length} ${
                    sortedList.length === 1 ? 'estudante' : 'estudantes'
                  }`,
                  colSpan: 2,
                  styles: {
                    fillColor: [30, 41, 59],
                    textColor: [255, 255, 255],
                    halign: 'left',
                    fontSize: 9.5,
                    fontStyle: 'bold',
                  },
                },
              ],
              ['Nº', 'Estudante'],
            ],
            body: sortedList.map((item, idx) => [
              (idx + 1).toString(),
              item.studentName,
            ]),
            headStyles: { fillColor: [71, 85, 105], fontSize: 8.5 },
            bodyStyles: { fontSize: 9, valign: 'middle' },
            columnStyles: {
              0: { cellWidth: 16, halign: 'center' },
              1: { fontStyle: 'bold', textColor: [15, 23, 42] },
            },
            alternateRowStyles: { fillColor: [248, 250, 252] },
          });

          muralY = ((doc as any).lastAutoTable?.finalY || muralY) + 7;
        });
      }

      doc.save(`Conselho_${selectedClass}_Media_Anual.pdf`);
      return;
    }

    if (isFinalPdf) {
      doc.setFontSize(18);
      doc.setTextColor(6, 95, 70);
      doc.text('Ata Final de Conselho de Classe (Pós-Avaliação Final)', 14, 18);

      doc.setFontSize(10.5);
      doc.setTextColor(100, 116, 139);
      doc.text(
        `Turma: ${selectedClass} | Critério Final: (Média Anual × 0,6 + Nota da Final × 0,4) >= 5,0 | Data: ${now}`,
        14,
        26
      );

      const promCount = exportStudents.filter((s) => s.status === 'ok').length;
      const delibCount = exportStudents.filter((s) => s.status === 'deliberation').length;
      const ppCount = exportStudents.filter((s) => s.status === 'partial_progression').length;
      const retCount = exportStudents.filter((s) => s.status === 'retention').length;

      doc.setFontSize(9.5);
      doc.setTextColor(51, 65, 85);
      doc.text(
        `Resultado Final: ${exportStudents.length} alunos | Promovidos: ${promCount} | Deliberação: ${delibCount} | Prog. Parcial: ${ppCount} | Retenção: ${retCount}`,
        14,
        33
      );

      const tableData = exportStudents.map((s) => {
        const hasAnyLaunched = s.grades.some(
          (g) => computeSubjectDisplay(g, 'all', 'final').hasAnyLaunched
        );

        const finalDetails = s.grades
          .map((g) => {
            const target = computeAnnualTargetInfo(g);
            if (target.validCount === 4 && target.annualAvg < 6) {
              const maStr = target.annualAvg.toFixed(1).replace('.', ',');
              if (target.hasFinalExam && target.finalAverage !== null) {
                const nfStr = target.finalExamVal.toFixed(1).replace('.', ',');
                const mfStr = target.finalAverage.toFixed(1).replace('.', ',');
                return `${g.subject}: M.A ${maStr} | Final ${nfStr} | M.F ${mfStr} (${target.finalAverage >= 5 ? 'Aprov.' : 'Ret.'})`;
              }
              return `${g.subject}: M.A ${maStr} | Final: S/N`;
            }
            if (target.hasFinalExam && target.finalAverage !== null) {
              return `${g.subject}: Final ${target.finalExamVal.toFixed(1).replace('.', ',')} | M.F ${target.finalAverage.toFixed(1).replace('.', ',')}`;
            }
            return null;
          })
          .filter(Boolean) as string[];

        const retainedSubjects = s.grades
          .filter((g) => computeSubjectDisplay(g, 'all', 'final').isBelowAverage)
          .map((g) => {
            const info = computeSubjectDisplay(g, 'all', 'final');
            return `${g.subject} (${info.display.replace('.', ',')})`;
          });

        return [
          s.name,
          s.criticalCount.toString(),
          getAnnualStatusLabel(s),
          !hasAnyLaunched ? 'Sem notas lançadas' : finalDetails.join('\n') || 'Aprovado direto (sem final)',
          !hasAnyLaunched ? 'Sem notas lançadas' : retainedSubjects.join(', ') || '-',
        ];
      });

      autoTable(doc, {
        startY: 39,
        head: [[
          'Aluno',
          'Retidas',
          'Resultado Final',
          'Avaliações Finais (M. Anual / Nota da Final / M. Final)',
          'Disciplinas Retidas (Pós-Final)',
        ]],
        body: tableData,
        headStyles: { fillColor: [5, 150, 105], fontSize: 9 },
        bodyStyles: { fontSize: 8.5, valign: 'middle' },
        columnStyles: {
          0: { cellWidth: 52, fontStyle: 'bold' },
          1: { cellWidth: 18, halign: 'center' },
          2: { cellWidth: 42 },
          3: { cellWidth: 96 },
        },
        alternateRowStyles: { fillColor: [248, 250, 252] },
        didParseCell: (data) => {
          if (data.section === 'body' && data.column.index === 2) {
            const text = data.cell.text[0] || '';
            if (text === 'RETENÇÃO') data.cell.styles.textColor = [239, 68, 68];
            if (text === 'PROG. PARCIAL' || text === 'PROG. PARCIAL (CONSELHO)') data.cell.styles.textColor = [234, 88, 12];
            if (text === 'DELIBERAÇÃO (1 DISC.)') data.cell.styles.textColor = [245, 158, 11];
            if (text === 'PROMOVIDO' || text === 'PROMOVIDO (CONSELHO)') data.cell.styles.textColor = [16, 185, 129];
            data.cell.styles.fontStyle = 'bold';
          }
        },
      });

      doc.save(`Conselho_${selectedClass}_Resultado_Final.pdf`);
      return;
    }

    // Bimester export (1º–4º Bim)
    doc.setFontSize(20);
    doc.setTextColor(30, 41, 59);
    doc.text('Ata de Conselho de Classe', 14, 22);

    const periodLabel = `${selectedBimester}º Bimestre`;
    doc.setFontSize(12);
    doc.setTextColor(100, 116, 139);
    doc.text(`Turma: ${selectedClass} | Período: ${periodLabel}`, 14, 32);
    doc.text(`Data: ${now}`, 14, 38);

    const tableData = exportStudents.map((s) => {
      const criticalSubjects = s.grades
        .filter((g) => computeSubjectDisplay(g, selectedBimester, averageMode).isBelowAverage)
        .map((g) => g.subject);

      return [
        s.name,
        s.criticalCount.toString(),
        getBimesterStatusLabel(s),
        criticalSubjects.join(', ') || '-',
      ];
    });

    autoTable(doc, {
      startY: 45,
      head: [['Aluno', 'Disciplinas Abaixo', 'Situação', 'Disciplinas']],
      body: tableData,
      headStyles: { fillColor: [30, 41, 59] },
      alternateRowStyles: { fillColor: [248, 250, 252] },
      didParseCell: (data) => {
        if (data.section === 'body' && data.column.index === 2) {
          const text = data.cell.text[0] || '';
          if (text === 'CRÍTICO') data.cell.styles.textColor = [239, 68, 68];
          if (text === 'ATENÇÃO') data.cell.styles.textColor = [245, 158, 11];
          if (text === 'REGULAR') data.cell.styles.textColor = [16, 185, 129];
          if (text === 'INFREQUENTE') data.cell.styles.textColor = [100, 116, 139];
          data.cell.styles.fontStyle = 'bold';
        }
      },
    });

    doc.save(`Conselho_${selectedClass}_${selectedBimester}Bim.pdf`);
  };

  const totalMissingGradesInClass = students.reduce((acc, s) => {
    return acc + s.grades.filter(g => checkIsMissing(g, selectedBimester)).length;
  }, 0);

  const studentsWithMissingGradesCount = students.filter(s => 
    s.grades.some(g => checkIsMissing(g, selectedBimester))
  ).length;

  const filteredStudents = students.filter(s => {
    const matchesSearch = s.name.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesStatus = filterStatus === 'all' || s.status === filterStatus || (filterStatus === 'missing' && s.grades.some(g => checkIsMissing(g, selectedBimester)));
    
    const matchesSubject = !filterSubject || s.grades.some(g => {
      if (g.subject !== filterSubject) return false;
      if (gradeFilter === 'missing') return checkIsMissing(g, selectedBimester);
      return true;
    });

    const matchesGradeFilter = gradeFilter === 'all' || 
      (gradeFilter === 'missing' && s.grades.some(g => checkIsMissing(g, selectedBimester))) ||
      (gradeFilter === 'low' && s.grades.some(g => computeSubjectDisplay(g, selectedBimester, averageMode).isBelowAverage));
    
    return matchesSearch && matchesStatus && matchesSubject && matchesGradeFilter;
  });

  return (
    <DashboardLayout role="docente">
      <div className="mb-8">
        <h1 className="text-3xl font-black text-slate-900">Conselho de Classe</h1>
        <p className="text-slate-500">Monitoramento pedagógico e suporte à decisão</p>
      </div>

      <div className="space-y-6">
        {/* Header Bar: Turmas Selection */}
        <div className="bg-white p-4 rounded-3xl border border-slate-100 shadow-sm flex flex-col md:flex-row md:items-center gap-3">
          <div className="flex items-center gap-2 px-1 text-slate-500 shrink-0">
            <School size={18} className="text-slate-600" />
            <span className="text-xs font-black uppercase tracking-widest">Turmas:</span>
          </div>

          <div className="flex items-center gap-2 flex-wrap flex-1">
            {loading && classes.length === 0 ? (
              <div className="flex items-center gap-2 py-1 px-3 text-slate-400 text-sm">
                <Loader2 className="animate-spin text-primary" size={18} />
                <span>Carregando turmas...</span>
              </div>
            ) : (
              classes.map((cls) => (
                <button
                  key={cls}
                  onClick={() => handleClassSelect(cls)}
                  className={`flex items-center gap-2 px-4 py-2 rounded-2xl text-sm font-bold transition-all ${
                    selectedClass === cls 
                      ? 'bg-slate-800 text-white shadow-md shadow-slate-900/15 scale-[1.02]' 
                      : 'bg-slate-50 hover:bg-slate-100 text-slate-700 border border-slate-200/80'
                  }`}
                >
                  <School size={15} className={selectedClass === cls ? 'text-white' : 'text-slate-400'} />
                  <span>{cls}</span>
                </button>
              ))
            )}
          </div>
        </div>

        {/* Main: Students List */}
        <div className="w-full">
          <AnimatePresence mode="wait">
            {!selectedClass ? (
              <motion.div 
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                className="bg-slate-50 border-2 border-dashed border-slate-200 rounded-3xl p-12 flex flex-col items-center justify-center text-center"
              >
                <div className="size-16 rounded-full bg-white flex items-center justify-center text-slate-300 mb-4 shadow-sm">
                  <Users size={32} />
                </div>
                <h3 className="text-lg font-bold text-slate-900">Inicie o Conselho</h3>
                <p className="text-slate-500 max-w-xs">Selecione uma turma para analisar o desempenho acadêmico dos alunos.</p>
              </motion.div>
            ) : studentsLoading ? (
              <div className="flex flex-col items-center justify-center py-20">
                <Loader2 className="animate-spin text-slate-800 mb-4" size={48} />
                <p className="text-slate-500 font-bold">Consolidando notas da turma...</p>
              </div>
            ) : (
              <motion.div
                key={selectedClass}
                initial={{ opacity: 0, x: 20 }}
                animate={{ opacity: 1, x: 0 }}
                className="space-y-6"
              >
                {/* Tools Bar & Bimester Filter */}
                <div className="space-y-4">
                  <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                    <div className="flex flex-wrap items-center gap-3">
                      <div className="relative w-full md:w-64">
                        <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={16} />
                        <input 
                          type="text"
                          placeholder="Buscar aluno..."
                          value={searchTerm}
                          onChange={(e) => setSearchTerm(e.target.value)}
                          className="w-full pl-10 pr-4 py-2 bg-white border border-slate-200 rounded-xl text-sm focus:ring-2 focus:ring-slate-800/20 outline-none"
                        />
                      </div>
                      <div className="flex flex-wrap items-center bg-white border border-slate-200 rounded-xl p-1">
                        {(isAnnualMode
                          ? ([
                              { id: 'all', label: 'Tudo' },
                              { id: 'retention', label: 'Retenção' },
                              { id: 'partial_progression', label: 'Prog. Parcial' },
                              { id: 'deliberation', label: 'Deliberação' },
                              { id: 'ok', label: 'Promovido' },
                            ] as const)
                          : ([
                              { id: 'all', label: 'Tudo' },
                              { id: 'critical', label: 'Crítico' },
                              { id: 'warning', label: 'Atenção' },
                              { id: 'ok', label: 'Regular' },
                              { id: 'infrequente', label: 'Infrequente' },
                            ] as const)
                        ).map((item) => (
                          <button
                            key={item.id}
                            onClick={() => setFilterStatus(item.id)}
                            className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
                              filterStatus === item.id 
                                ? 'bg-slate-100 text-slate-900' 
                                : 'text-slate-400 hover:text-slate-600'
                            }`}
                          >
                            {item.label}
                          </button>
                        ))}
                      </div>
                    </div>
                    <button
                      onClick={() => setShowStats(!showStats)}
                      className={`flex items-center gap-2 px-4 py-2 rounded-xl font-bold text-sm transition-all border ${
                        showStats 
                          ? 'bg-primary text-white border-primary shadow-lg shadow-primary/20' 
                          : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                      }`}
                    >
                      <TrendingDown size={18} />
                      Dashboard
                    </button>
                    <button
                      onClick={exportToPDF}
                      className="flex items-center gap-2 bg-slate-800 text-white px-6 py-2 rounded-xl font-bold text-sm hover:bg-slate-700 transition-all shadow-lg shadow-slate-800/20"
                    >
                      <FileText size={18} />
                      {isAnnualMode
                        ? (averageMode === 'annual' ? 'Exportar PDF Anual' : 'Exportar PDF Final')
                        : 'Exportar PDF'}
                    </button>
                  </div>

                    <AnimatePresence>
                      {showStats && stats && (
                        <motion.div
                          initial={{ opacity: 0, height: 0 }}
                          animate={{ opacity: 1, height: 'auto' }}
                          exit={{ opacity: 0, height: 0 }}
                          className="overflow-hidden"
                        >
                          <div className="grid lg:grid-cols-2 gap-4 pt-4">
                            {/* Left: General Stats */}
                            <div className="bg-slate-800 text-white rounded-3xl p-6 shadow-xl relative overflow-hidden flex flex-col justify-between">
                              <div className="absolute top-0 right-0 p-8 opacity-10">
                                <School size={120} />
                              </div>
                              <div className="relative z-10 flex flex-col h-full">
                                <div className="flex items-center justify-between mb-8">
                                  <h3 className="text-xs font-black text-slate-400 uppercase tracking-widest flex items-center gap-2">
                                    <Target size={14} className="text-primary" />
                                    Métricas da Turma
                                  </h3>
                                  {stats.mostCriticalArea && (
                                    <span className="text-[9px] bg-red-500/20 text-red-300 px-2 py-1 rounded-full border border-red-500/30 font-black uppercase tracking-wider">
                                      {stats.mostCriticalArea.name} em Alerta
                                    </span>
                                  )}
                                </div>

                                <div className="grid grid-cols-2 gap-4 mb-10">
                                  <div className="bg-white/5 backdrop-blur-sm rounded-2xl p-4 border border-white/10">
                                    <p className="text-3xl font-black text-white mb-1">{stats.approvalRate}%</p>
                                    <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Aprovação Imediata</p>
                                  </div>
                                  <div className="bg-white/5 backdrop-blur-sm rounded-2xl p-4 border border-white/10">
                                    <p className="text-3xl font-black text-white mb-1">{stats.classAverage}</p>
                                    <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Média Geral</p>
                                  </div>
                                </div>
                                
                                <div className="mt-auto space-y-4">
                                  <p className="text-[10px] font-black text-slate-400 uppercase tracking-wider border-b border-white/5 pb-2">Desempenho por Área</p>
                                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-8 gap-y-4">
                                    {stats.areaAverages.map(area => (
                                      <div key={area.name} className="group">
                                        <div className="flex items-center justify-between mb-1.5">
                                          <span className="text-[11px] font-bold text-slate-300 truncate">{area.name}</span>
                                          <span className={`text-xs font-black ${parseFloat(area.avg) >= 6 ? 'text-emerald-400' : parseFloat(area.avg) >= 5 ? 'text-amber-400' : 'text-red-400'}`}>
                                            {area.avg}
                                          </span>
                                        </div>
                                        <div className="h-1 bg-white/5 rounded-full overflow-hidden">
                                          <motion.div 
                                            initial={{ width: 0 }}
                                            animate={{ width: `${(parseFloat(area.avg) / 10) * 100}%` }}
                                            className={`h-full rounded-full ${parseFloat(area.avg) >= 6 ? 'bg-emerald-500' : parseFloat(area.avg) >= 5 ? 'bg-amber-500' : 'bg-red-500'}`}
                                          />
                                        </div>
                                        {area.deviation !== 0 && (
                                          <p className={`text-[9px] font-black mt-1 ${area.deviation > 0 ? 'text-emerald-400/70' : 'text-red-400/70'}`}>
                                            {area.deviation > 0 ? '↑' : '↓'} {Math.abs(area.deviation).toFixed(1)} pts em relação à média
                                          </p>
                                        )}
                                      </div>
                                    ))}
                                  </div>
                                </div>
                              </div>
                            </div>
  
                                                   <div className="bg-white rounded-3xl p-6 border border-slate-100 shadow-sm flex flex-col">
                              <div className="flex items-center justify-between mb-6">
                                <div className="flex items-center gap-2">
                                  <AlertTriangle size={14} className="text-red-500" />
                                  <h3 className="text-xs font-black text-slate-400 uppercase tracking-widest">Ranking de Risco</h3>
                                </div>
                                {filterSubject && (
                                  <button 
                                    onClick={() => setFilterSubject(null)}
                                    className="text-[10px] font-black text-primary uppercase bg-primary/5 px-2 py-1 rounded-lg hover:bg-primary/10 transition-colors"
                                  >
                                    Ver Todos
                                  </button>
                                )}
                              </div>
                              <div className="space-y-2 flex-grow">
                                {stats.sortedSubjects.length > 0 ? (
                                  stats.sortedSubjects.map(([subject, count], idx) => (
                                    <button
                                      key={subject}
                                      onClick={() => setFilterSubject(subject === filterSubject ? null : subject)}
                                      className={`w-full flex items-center justify-between p-3 rounded-2xl transition-all border ${
                                        filterSubject === subject 
                                          ? 'bg-primary border-primary text-white shadow-lg shadow-primary/20 scale-[1.02]' 
                                          : 'bg-slate-50 border-transparent hover:border-slate-200 hover:bg-white active:scale-95'
                                      }`}
                                    >
                                      <div className="flex items-center gap-3">
                                        <div className={`size-8 rounded-xl flex items-center justify-center text-[11px] font-black shadow-sm ${
                                          filterSubject === subject ? 'bg-white/20 text-white' : 'bg-white text-slate-800'
                                        }`}>
                                          #{idx + 1}
                                        </div>
                                        <div className="text-left">
                                          <p className="font-black text-sm text-inherit tracking-tight">{subject}</p>
                                          <p className={`text-[10px] ${filterSubject === subject ? 'text-white/70' : 'text-slate-400'}`}>
                                            {((count / students.length) * 100).toFixed(0)}% da turma
                                          </p>
                                        </div>
                                      </div>
                                      <div className="flex flex-col items-end gap-1.5 min-w-[70px]">
                                        <span className={`text-xs font-black ${
                                          filterSubject === subject ? 'text-white' : 'text-red-600'
                                        }`}>{count} alunos</span>
                                        <div className={`w-16 h-1 rounded-full overflow-hidden ${
                                          filterSubject === subject ? 'bg-white/20' : 'bg-slate-200'
                                        }`}>
                                          <motion.div 
                                            initial={{ width: 0 }}
                                            animate={{ width: `${(count / students.length) * 100}%` }}
                                            className={`h-full ${filterSubject === subject ? 'bg-white' : 'bg-red-500'}`}
                                          />
                                        </div>
                                      </div>
                                    </button>
                                  ))
                                ) : (
                                  <div className="flex flex-col items-center justify-center py-12 text-center">
                                    <div className="size-12 rounded-full bg-emerald-50 text-emerald-500 flex items-center justify-center mb-3">
                                      <CheckCircle2 size={24} />
                                    </div>
                                    <p className="text-sm font-black text-slate-600">Excelência Acadêmica!</p>
                                    <p className="text-xs text-slate-400 px-4">Nenhuma disciplina possui alunos com média abaixo de 6.0.</p>
                                  </div>
                                )}
                              </div>
                              <div className="mt-6 pt-4 border-t border-slate-100 flex items-center justify-center gap-2">
                                <Filter size={12} className="text-slate-400" />
                                <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Clique na disciplina para filtrar a lista</p>
                              </div>
                            </div>
                          </div>
                        </motion.div>
                      )}
                    </AnimatePresence>
  
                    <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 bg-white p-2 border border-slate-100 rounded-2xl shadow-sm relative z-20">
                      <div className="flex flex-wrap items-center gap-4 overflow-x-auto no-scrollbar">
                        <div className="flex items-center">
                          <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-2 mr-4 shrink-0">BIMESTRE:</span>
                          <div className="flex items-center gap-1">
                            {(['all', '1', '2', '3', '4'] as const).map((bim) => (
                              <button
                                key={bim}
                                onClick={() => setSelectedBimester(bim)}
                                className={`px-4 py-2 rounded-xl text-xs font-black transition-all shrink-0 ${
                                  selectedBimester === bim
                                    ? 'bg-slate-800 text-white shadow-md'
                                    : 'text-slate-400 hover:bg-slate-100 hover:text-slate-600'
                                }`}
                              >
                                {bim === 'all' ? 'Média Atual' : `${bim}º BIM`}
                              </button>
                            ))}
                          </div>
                        </div>

                        {selectedBimester === 'all' && (
                          <div className="flex items-center border-t sm:border-t-0 sm:border-l border-slate-100 pt-2 sm:pt-0 sm:pl-4">
                            <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest mr-3 shrink-0">CÁLCULO:</span>
                            <div className="flex items-center gap-1 bg-slate-50 p-1 rounded-xl">
                              {[
                                { id: 'annual' as const, label: 'Anual' },
                                { id: 'final' as const, label: 'Final' }
                              ].map((mode) => (
                                <button
                                  key={mode.id}
                                  type="button"
                                  onClick={() => setAverageMode(mode.id)}
                                  className={`px-3 py-1.5 rounded-lg text-[11px] font-bold transition-all shrink-0 ${
                                    averageMode === mode.id
                                      ? 'bg-white text-slate-900 shadow-sm'
                                      : 'text-slate-400 hover:text-slate-700'
                                  }`}
                                >
                                  {mode.label}
                                </button>
                              ))}
                            </div>
                          </div>
                        )}
                      </div>
                      
                      {(filterStatus !== 'all' || gradeFilter !== 'all' || filterSubject || searchTerm) && (
                        <button 
                          onClick={() => {
                            setFilterStatus('all');
                            setGradeFilter('all');
                            setFilterSubject(null);
                            setSearchTerm('');
                          }}
                          className="flex items-center justify-center gap-2 px-4 py-2 text-xs font-black text-red-500 bg-red-50 hover:bg-red-100 rounded-xl transition-colors border border-red-100 shrink-0"
                        >
                          <X size={14} />
                          Limpar Filtros
                        </button>
                      )}
                    </div>
                  </div>
  
                  {filterSubject && (
                    <motion.div 
                      initial={{ opacity: 0, y: -10 }}
                      animate={{ opacity: 1, y: 0 }}
                      className="flex items-center gap-2 bg-primary text-white px-4 py-2 rounded-xl w-fit shadow-md mb-2"
                    >
                      <Target size={14} />
                      <span className="text-xs font-bold uppercase tracking-wider">Filtrando por: {filterSubject}</span>
                      <button 
                        onClick={() => setFilterSubject(null)}
                        className="ml-2 hover:bg-white/20 p-1 rounded-lg transition-colors"
                      >
                        <X size={14} />
                      </button>
                    </motion.div>
                  )}

                {/* Legend/Summary */}
                {isAnnualMode ? (
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                    {[
                      {
                        label: 'Retenção',
                        subtitle: 'Acima de 3 disc.',
                        count: students.filter(s => s.status === 'retention').length,
                        borderClass: 'border-red-100',
                        iconBgClass: 'bg-red-50 text-red-600',
                        labelClass: 'text-red-600/70',
                        countClass: 'text-red-900',
                        icon: AlertTriangle
                      },
                      {
                        label: 'Prog. Parcial',
                        subtitle: '2 ou 3 disc.',
                        count: students.filter(s => s.status === 'partial_progression').length,
                        borderClass: 'border-orange-100',
                        iconBgClass: 'bg-orange-50 text-orange-600',
                        labelClass: 'text-orange-600/70',
                        countClass: 'text-orange-900',
                        icon: TrendingDown
                      },
                      {
                        label: 'Deliberação',
                        subtitle: '1 disc.',
                        count: students.filter(s => s.status === 'deliberation').length,
                        borderClass: 'border-amber-100',
                        iconBgClass: 'bg-amber-50 text-amber-600',
                        labelClass: 'text-amber-600/70',
                        countClass: 'text-amber-900',
                        icon: AlertCircle
                      },
                      {
                        label: 'Promovidos',
                        subtitle: '0 disc.',
                        count: students.filter(s => s.status === 'ok').length,
                        borderClass: 'border-emerald-100',
                        iconBgClass: 'bg-emerald-50 text-emerald-600',
                        labelClass: 'text-emerald-600/70',
                        countClass: 'text-emerald-900',
                        icon: CheckCircle2
                      },
                    ].map((item) => (
                      <div key={item.label} className={`bg-white border-2 ${item.borderClass} p-4 rounded-3xl flex items-center gap-3.5 shadow-sm hover:shadow-md transition-shadow`}>
                        <div className={`size-10 rounded-2xl ${item.iconBgClass} flex items-center justify-center shrink-0`}>
                          <item.icon size={20} />
                        </div>
                        <div className="min-w-0">
                          <p className={`text-[10px] font-black ${item.labelClass} uppercase tracking-widest truncate`}>{item.label}</p>
                          <div className="flex items-baseline gap-2">
                            <h4 className={`text-2xl font-black ${item.countClass}`}>{item.count}</h4>
                            <span className="text-[10px] font-bold text-slate-400 truncate">{item.subtitle}</span>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                    {[
                      { label: 'Críticos', count: students.filter(s => s.status === 'critical').length, borderClass: 'border-red-100', iconBgClass: 'bg-red-50 text-red-600', labelClass: 'text-red-600/70', countClass: 'text-red-900', icon: AlertTriangle },
                      { label: 'Atenção', count: students.filter(s => s.status === 'warning').length, borderClass: 'border-amber-100', iconBgClass: 'bg-amber-50 text-amber-600', labelClass: 'text-amber-600/70', countClass: 'text-amber-900', icon: TrendingDown },
                      { label: 'Regulares', count: students.filter(s => s.status === 'ok').length, borderClass: 'border-emerald-100', iconBgClass: 'bg-emerald-50 text-emerald-600', labelClass: 'text-emerald-600/70', countClass: 'text-emerald-900', icon: CheckCircle2 },
                      { label: 'Infrequentes', count: students.filter(s => s.status === 'infrequente').length, borderClass: 'border-slate-200', iconBgClass: 'bg-slate-100 text-slate-600', labelClass: 'text-slate-600/70', countClass: 'text-slate-900', icon: Users },
                    ].map((item) => (
                      <div key={item.label} className={`bg-white border-2 ${item.borderClass} p-4 rounded-3xl flex items-center gap-4 shadow-sm hover:shadow-md transition-shadow`}>
                        <div className={`size-10 rounded-2xl ${item.iconBgClass} flex items-center justify-center`}>
                          <item.icon size={20} />
                        </div>
                        <div>
                          <p className={`text-[10px] font-black ${item.labelClass} uppercase tracking-widest`}>{item.label}</p>
                          <h4 className={`text-2xl font-black ${item.countClass}`}>{item.count}</h4>
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                {/* Table */}
                <div className="bg-white rounded-3xl border border-slate-100 shadow-xl shadow-slate-200/20 overflow-hidden">
                  <div className="overflow-x-auto">
                    <table className="w-full text-left">
                      <thead>
                        <tr className="bg-slate-50/80 backdrop-blur-md sticky top-0 z-10 text-slate-400 text-xs font-black uppercase tracking-wider border-b border-slate-100">
                          <th className="px-5 py-4.5 w-56 lg:w-64">Aluno</th>
                          <th className="px-4 py-4.5 w-44 lg:w-48">Situação</th>
                          <th className="px-5 py-4.5">
                            {gradeFilter === 'missing' 
                              ? 'Disciplinas com Nota Pendente (S/N)'
                              : gradeFilter === 'low'
                              ? 'Disciplinas Abaixo da Média (< 6.0)'
                              : (selectedBimester === 'all'
                                  ? (averageMode === 'annual'
                                      ? 'Todas as Disciplinas (Média Anual)'
                                      : 'Todas as Disciplinas (Média Final)')
                                  : `Todas as Disciplinas (${selectedBimester}º BIM)`)
                            }
                          </th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-50">
                        {filteredStudents.length > 0 ? (
                          filteredStudents.map((student, idx) => {
                            const studentMissingCount = student.grades.filter(g => checkIsMissing(g, selectedBimester)).length;
                            const decisionKey = `${selectedClass}::${student.name}`;
                            const decision = deliberationDecisions[decisionKey];

                            return (
                              <tr key={idx} className="group hover:bg-slate-50/80 transition-all duration-200">
                                <td className="px-5 py-4 align-middle">
                                  <button
                                    type="button"
                                    onClick={() => setDetailModal({ studentName: student.name })}
                                    className="text-left font-black text-slate-800 text-[15px] hover:text-primary transition-colors leading-snug cursor-pointer"
                                  >
                                    {student.name}
                                  </button>
                                </td>
                                <td className="px-4 py-4 align-middle">
                                  {student.status === 'retention' ? (
                                    <div className="flex flex-col gap-1">
                                      <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-red-50 text-red-700 text-[11px] font-black uppercase tracking-wider border border-red-100 w-fit">
                                        <div className="size-1.5 rounded-full bg-red-500 animate-pulse" />
                                        Retenção
                                      </span>
                                      <p className="text-[10px] font-bold text-red-400 ml-1">
                                        {student.criticalCount > 0 ? (
                                          <>
                                            {student.criticalCount} disciplinas
                                            {student.incompleteCount > 0 ? ` • ${student.incompleteCount} em aberto` : ''}
                                          </>
                                        ) : (
                                          'Sem notas lançadas'
                                        )}
                                      </p>
                                    </div>
                                  ) : student.status === 'partial_progression' ? (
                                    <div className="flex flex-col gap-1">
                                      <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-orange-50 text-orange-700 text-[11px] font-black uppercase tracking-wider border border-orange-200 w-fit whitespace-nowrap">
                                        <div className="size-1.5 rounded-full bg-orange-500" />
                                        Prog. Parcial
                                      </span>
                                      <p className="text-[10px] font-bold text-orange-500 ml-1">
                                        {student.criticalCount} disciplinas
                                        {student.incompleteCount > 0 ? ` • ${student.incompleteCount} em aberto` : ''}
                                      </p>
                                    </div>
                                  ) : student.status === 'deliberation' ? (
                                    <div className="flex flex-col gap-1.5">
                                      <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-amber-50 text-amber-700 text-[11px] font-black uppercase tracking-wider border border-amber-200 w-fit">
                                        <div className="size-1.5 rounded-full bg-amber-500" />
                                        {decision === 'promover'
                                          ? 'Promovido'
                                          : decision === 'prog_parcial'
                                            ? 'Prog. Parcial'
                                            : 'Deliberação'}
                                      </span>
                                      <p className="text-[10px] font-bold text-amber-500 ml-1">
                                        1 disciplina{student.incompleteCount > 0 ? ` • ${student.incompleteCount} em aberto` : ''}
                                      </p>
                                      <div className="inline-flex items-center gap-1 bg-slate-100 p-0.5 rounded-lg w-fit">
                                        <button
                                          type="button"
                                          onClick={() =>
                                            setDeliberationDecisions(prev => ({
                                              ...prev,
                                              [decisionKey]: prev[decisionKey] === 'promover' ? undefined as any : 'promover'
                                            }))
                                          }
                                          className={`px-2 py-0.5 rounded-md text-[10px] font-bold transition-all ${
                                            decision === 'promover'
                                              ? 'bg-emerald-600 text-white shadow-sm'
                                              : 'text-slate-500 hover:text-slate-800'
                                          }`}
                                        >
                                          Promover
                                        </button>
                                        <button
                                          type="button"
                                          onClick={() =>
                                            setDeliberationDecisions(prev => ({
                                              ...prev,
                                              [decisionKey]: prev[decisionKey] === 'prog_parcial' ? undefined as any : 'prog_parcial'
                                            }))
                                          }
                                          className={`px-2 py-0.5 rounded-md text-[10px] font-bold transition-all ${
                                            decision === 'prog_parcial'
                                              ? 'bg-orange-600 text-white shadow-sm'
                                              : 'text-slate-500 hover:text-slate-800'
                                          }`}
                                        >
                                          Prog. Parcial
                                        </button>
                                      </div>
                                    </div>
                                  ) : student.status === 'critical' ? (
                                    <div className="flex flex-col gap-1">
                                      <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-red-50 text-red-700 text-[11px] font-black uppercase tracking-wider border border-red-100 w-fit">
                                        <div className="size-1.5 rounded-full bg-red-500 animate-pulse" />
                                        Crítico
                                      </span>
                                      <p className="text-[10px] font-bold text-red-400 ml-1">{student.criticalCount} pendências</p>
                                    </div>
                                  ) : student.status === 'warning' ? (
                                    <div className="flex flex-col gap-1">
                                      <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-amber-50 text-amber-700 text-[11px] font-black uppercase tracking-wider border border-amber-100 w-fit">
                                        <div className="size-1.5 rounded-full bg-amber-500" />
                                        Atenção
                                      </span>
                                      <p className="text-[10px] font-bold text-amber-400 ml-1">{student.criticalCount} pendências</p>
                                    </div>
                                  ) : student.status === 'infrequente' ? (
                                    <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-50 text-slate-600 text-[11px] font-black uppercase tracking-wider border border-slate-200 w-fit">
                                      <div className="size-1.5 rounded-full bg-slate-400" />
                                      Infrequente
                                    </span>
                                  ) : (
                                    <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-50 text-emerald-700 text-[11px] font-black uppercase tracking-wider border border-emerald-100 w-fit">
                                      <div className="size-1.5 rounded-full bg-emerald-500" />
                                      {isAnnualMode ? 'Promovido' : 'Regular'}
                                    </span>
                                  )}
                                </td>
                                <td className="px-4 py-4 align-middle">
                                  <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2.5 w-full">
                                     {student.grades.filter(g => {
                                       if (filterSubject && g.subject !== filterSubject) return false;
                                       const info = computeSubjectDisplay(g, selectedBimester, averageMode);
                                       
                                       if (gradeFilter === 'missing') return info.isMissing;
                                       if (gradeFilter === 'low') {
                                         return info.value >= 0 && info.value < 6;
                                       }

                                       if (filterStatus === 'all') return true;
                                       if (
                                         filterStatus === 'critical' ||
                                         filterStatus === 'warning' ||
                                         filterStatus === 'deliberation' ||
                                         filterStatus === 'partial_progression' ||
                                         filterStatus === 'retention'
                                       ) {
                                         return info.isMissing || info.isBelowAverage;
                                       }
                                       return true;
                                     }).map((g, i) => {
                                       const info = computeSubjectDisplay(g, selectedBimester, averageMode);

                                       if (info.isMissing) {
                                         return (
                                           <motion.div 
                                             whileHover={{ scale: 1.02 }}
                                             key={i}
                                             onClick={() => setDetailModal({ studentName: student.name, focusedSubject: g.subject })}
                                             className="flex items-center justify-between gap-2 px-3 py-2 bg-slate-900 hover:bg-black text-slate-100 rounded-xl border border-slate-800 shadow-sm transition-colors cursor-pointer"
                                           >
                                             <span className="font-extrabold text-[13px] text-slate-200 whitespace-nowrap tracking-wide" title={g.subject}>{g.subject}</span>
                                             <span className="bg-amber-400 text-slate-950 px-2 py-0.5 rounded-lg text-xs font-black shrink-0">
                                               {info.missingBadge}
                                             </span>
                                           </motion.div>
                                         );
                                       }

                                       const val = info.value;
                                       const isRed = info.usedFinal ? val < 5 : (!isNaN(val) && val < 5);
                                       const isYellow = info.usedFinal ? false : (!isNaN(val) && val >= 5 && val < 6);

                                       let pillBg = 'bg-slate-50/90 hover:bg-slate-100';
                                       let pillText = 'text-slate-700';
                                       let pillBorder = 'border-slate-200';
                                       let badgeBg = 'bg-slate-700';

                                       if (isRed) {
                                         pillBg = 'bg-red-50 hover:bg-red-100/80';
                                         pillText = 'text-red-700';
                                         pillBorder = 'border-red-200';
                                         badgeBg = 'bg-red-500';
                                       } else if (isYellow) {
                                         pillBg = 'bg-amber-50 hover:bg-amber-100/80';
                                         pillText = 'text-amber-700';
                                         pillBorder = 'border-amber-200';
                                         badgeBg = 'bg-amber-500';
                                       }

                                       return (
                                         <motion.div 
                                           whileHover={{ scale: 1.02 }}
                                           key={i}
                                           onClick={() => setDetailModal({ studentName: student.name, focusedSubject: g.subject })}
                                           className={`flex items-center justify-between gap-2 px-3 py-2 ${pillBg} ${pillText} rounded-xl border ${pillBorder} shadow-sm transition-colors cursor-pointer`}
                                         >
                                           <span className="font-extrabold text-[13px] whitespace-nowrap tracking-wide" title={g.subject}>{g.subject}</span>
                                           <span className={`${badgeBg} text-white px-2 py-0.5 rounded-lg text-xs font-black shrink-0`}>
                                             {info.display}
                                           </span>
                                         </motion.div>
                                       );
                                     })}
                                    {student.criticalCount === 0 && studentMissingCount === 0 && filterStatus !== 'all' && (
                                      <div className="col-span-full flex items-center gap-2 text-emerald-500 py-1.5">
                                        <div className="size-2 rounded-full bg-emerald-500" />
                                        <span className="text-xs font-black uppercase tracking-wider italic">Desempenho Pleno</span>
                                      </div>
                                    )}
                                  </div>
                                </td>
                              </tr>
                            );
                          })
                        ) : (
                          <tr>
                            <td colSpan={3} className="px-6 py-20 text-center">
                              <div className="flex flex-col items-center justify-center max-w-xs mx-auto">
                                <div className="size-12 rounded-full bg-slate-50 flex items-center justify-center text-slate-300 mb-4">
                                  <Filter size={24} />
                                </div>
                                <h4 className="text-slate-900 font-black text-sm uppercase">Nenhum resultado</h4>
                                <p className="text-slate-400 text-xs mt-1">Refine seus filtros para encontrar alunos nesta turma.</p>
                                <button 
                                  onClick={() => {
                                    setFilterStatus('all');
                                    setFilterSubject(null);
                                    setSearchTerm('');
                                  }}
                                  className="mt-4 text-xs font-black text-primary underline underline-offset-4"
                                >
                                  Limpar todos os filtros
                                </button>
                              </div>
                            </td>
                          </tr>
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>

      <AnimatePresence>
        {detailModal && modalStudent && (() => {
          const focusedGrade = detailModal.focusedSubject
            ? modalStudent.grades.find((g) => g.subject === detailModal.focusedSubject) || null
            : null;
          const focusedTarget = focusedGrade ? computeAnnualTargetInfo(focusedGrade) : null;

          const toneBadgeClass = (tone: 'emerald' | 'amber' | 'red' | 'slate') => {
            if (tone === 'emerald') return 'bg-emerald-50 text-emerald-700 border-emerald-200';
            if (tone === 'amber') return 'bg-amber-50 text-amber-700 border-amber-200';
            if (tone === 'red') return 'bg-red-50 text-red-700 border-red-200';
            return 'bg-slate-100 text-slate-600 border-slate-200';
          };

          const bimesterCellClass = (val: number) => {
            if (isNaN(val)) return 'bg-slate-900 text-amber-400';
            if (val < 5) return 'bg-red-100 text-red-700';
            if (val < 6) return 'bg-amber-100 text-amber-700';
            return 'bg-slate-100 text-slate-800';
          };

          return (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setDetailModal(null)}
              className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-sm flex items-center justify-center p-4"
            >
              <motion.div
                initial={{ opacity: 0, scale: 0.96, y: 12 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.96, y: 12 }}
                onClick={(e) => e.stopPropagation()}
                className="bg-white rounded-3xl shadow-2xl border border-slate-100 w-full max-w-5xl max-h-[90vh] flex flex-col overflow-hidden"
              >
                <div className="px-6 py-5 border-b border-slate-100 flex items-start justify-between gap-4 bg-slate-50/70">
                  <div>
                    <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1">
                      {selectedClass} • Detalhamento Bimestral
                    </p>
                    <h3 className="text-xl font-black text-slate-900 leading-tight">{modalStudent.name}</h3>
                  </div>
                  <button
                    type="button"
                    onClick={() => setDetailModal(null)}
                    className="p-2 rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors"
                  >
                    <X size={20} />
                  </button>
                </div>

                <div className="p-6 overflow-y-auto space-y-5">
                  {focusedGrade && focusedTarget && (
                    <div className="bg-slate-50 border border-slate-200/80 rounded-2xl p-4 space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-black uppercase tracking-wider text-slate-400">Disciplina:</span>
                          <span className="text-base font-black text-slate-900">{focusedGrade.subject}</span>
                        </div>
                        <span className={`px-3 py-1 rounded-xl text-xs font-black border ${toneBadgeClass(focusedTarget.tone)}`}>
                          {focusedTarget.statusText}
                        </span>
                      </div>

                      <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-2.5">
                        {[0, 1, 2, 3].map((idx) => {
                          const val = focusedTarget.bVals[idx];
                          const raw = focusedTarget.rawList[idx];
                          return (
                            <div key={idx} className="bg-white border border-slate-200/80 rounded-xl p-2.5 text-center">
                              <p className="text-[10px] font-black text-slate-400 uppercase tracking-wider mb-1">
                                {idx + 1}º Bim
                              </p>
                              <span className={`inline-block px-2.5 py-0.5 rounded-lg text-xs font-black ${bimesterCellClass(val)}`}>
                                {isNaN(val) ? 'S/N' : raw.toString().replace('.', ',')}
                              </span>
                            </div>
                          );
                        })}
                        <div className="bg-white border border-slate-200/80 rounded-xl p-2.5 text-center">
                          <p className="text-[10px] font-black text-slate-400 uppercase tracking-wider mb-1">Soma</p>
                          <span className="text-sm font-black text-slate-800">
                            {focusedTarget.validCount > 0 ? focusedTarget.sum.toFixed(1).replace('.', ',') : 'S/N'}
                          </span>
                          <span className="text-[10px] font-bold text-slate-400"> / 24</span>
                        </div>
                        <div className="bg-white border border-slate-200/80 rounded-xl p-2.5 text-center">
                          <p className="text-[10px] font-black text-slate-400 uppercase tracking-wider mb-1">Média Anual</p>
                          {focusedTarget.validCount === 0 ? (
                            <span className="inline-block px-2.5 py-0.5 rounded-lg text-xs font-black bg-slate-900 text-amber-400">
                              S/N
                            </span>
                          ) : focusedTarget.missingCount > 0 ? (
                            <span className="inline-block px-2.5 py-0.5 rounded-lg text-xs font-black bg-slate-900 text-amber-400">
                              {focusedTarget.annualAvg.toFixed(1).replace('.', ',')}
                            </span>
                          ) : (
                            <span className={`inline-block px-2.5 py-0.5 rounded-lg text-xs font-black ${bimesterCellClass(focusedTarget.annualAvg)}`}>
                              {focusedTarget.annualAvg.toFixed(1).replace('.', ',')}
                            </span>
                          )}
                        </div>
                        <div className="bg-white border border-slate-200/80 rounded-xl p-2.5 text-center">
                          <p className="text-[10px] font-black text-slate-400 uppercase tracking-wider mb-1">Nota da Final</p>
                          {!isNaN(focusedTarget.finalExamVal) ? (
                            <span className="inline-block px-2.5 py-0.5 rounded-lg text-xs font-black bg-slate-100 text-slate-800">
                              {focusedGrade.finalExam?.toString().replace('.', ',')}
                            </span>
                          ) : (
                            <span className="text-sm font-bold text-slate-400">-</span>
                          )}
                        </div>
                        <div className="bg-white border border-slate-200/80 rounded-xl p-2.5 text-center">
                          <p className="text-[10px] font-black text-slate-400 uppercase tracking-wider mb-1">Média Final</p>
                          {focusedTarget.hasFinalExam && focusedTarget.finalAverage !== null ? (
                            <span
                              className={`inline-block px-2.5 py-0.5 rounded-lg text-xs font-black ${
                                focusedTarget.finalAverage >= 5
                                  ? 'bg-emerald-100 text-emerald-700'
                                  : 'bg-red-100 text-red-700'
                              }`}
                            >
                              {focusedTarget.finalAverage.toFixed(1).replace('.', ',')}
                            </span>
                          ) : focusedTarget.validCount === 4 && focusedTarget.annualAvg >= 6 ? (
                            <span className="inline-block px-2.5 py-0.5 rounded-lg text-xs font-black bg-emerald-100 text-emerald-700">
                              {focusedTarget.annualAvg.toFixed(1).replace('.', ',')}
                            </span>
                          ) : (
                            <span className="text-sm font-bold text-slate-400">-</span>
                          )}
                        </div>
                      </div>

                      {focusedTarget.validCount === 4 && focusedTarget.annualAvg < 6 && (() => {
                        const simVal = parseBimesterValue(simulatedFinalGrade);
                        const hasSim = !isNaN(simVal) && simVal <= 10;
                        const simulatedFinalAvg = hasSim
                          ? parseFloat((focusedTarget.annualAvg * 0.6 + simVal * 0.4).toFixed(1))
                          : null;

                        return (
                          <div className="pt-2 border-t border-slate-200/80 flex flex-wrap items-center justify-between gap-3">
                            {focusedTarget.hasFinalExam && focusedTarget.finalAverage !== null ? (
                              <p className="text-xs font-bold text-slate-600">
                                Avaliação Final lançada:{' '}
                                <span className={`font-black ${focusedTarget.finalAverage >= 5 ? 'text-emerald-700' : 'text-red-600'}`}>
                                  Média Final {focusedTarget.finalAverage.toFixed(1).replace('.', ',')} (
                                  {focusedTarget.finalAverage >= 5 ? 'Aprovado' : 'Retido'})
                                </span>
                              </p>
                            ) : (
                              <p className="text-xs font-bold text-slate-600">
                                Avaliação Final (Média ≥ 5,0):{' '}
                                {focusedTarget.neededFinal <= 10 ? (
                                  <span className="font-black text-amber-700">
                                    precisa de {focusedTarget.neededFinal.toFixed(1).replace('.', ',')}
                                  </span>
                                ) : (
                                  <span className="font-black text-red-600">
                                    inviável (precisaria de {focusedTarget.neededFinal.toFixed(1).replace('.', ',')})
                                  </span>
                                )}
                              </p>
                            )}

                            <div className="flex items-center gap-2">
                              <label className="text-[11px] font-bold text-slate-500">Simular Final:</label>
                              <input
                                type="text"
                                inputMode="decimal"
                                placeholder="0,0"
                                value={simulatedFinalGrade}
                                onChange={(e) => setSimulatedFinalGrade(e.target.value)}
                                className="w-16 px-2.5 py-1 bg-white border border-slate-300 rounded-lg text-xs font-black text-slate-800 text-center focus:outline-none focus:ring-2 focus:ring-slate-800/20"
                              />
                              {simulatedFinalAvg !== null && (
                                <span
                                  className={`px-2.5 py-1 rounded-lg text-[11px] font-black border ${
                                    simulatedFinalAvg >= 5
                                      ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                      : 'bg-red-50 text-red-700 border-red-200'
                                  }`}
                                >
                                  Final: {simulatedFinalAvg.toFixed(1).replace('.', ',')} •{' '}
                                  {simulatedFinalAvg >= 5 ? 'Aprovado' : 'Abaixo de 5,0'}
                                </span>
                              )}
                            </div>
                          </div>
                        );
                      })()}
                    </div>
                  )}

                  <div className="border border-slate-200/80 rounded-2xl overflow-hidden">
                    <div className="overflow-x-auto">
                      <table className="w-full text-left text-xs">
                        <thead>
                          <tr className="bg-slate-50 text-slate-400 text-[10px] font-black uppercase tracking-wider border-b border-slate-200/80">
                            <th className="px-4 py-3">Disciplina</th>
                            <th className="px-2.5 py-3 text-center">1º Bim</th>
                            <th className="px-2.5 py-3 text-center">2º Bim</th>
                            <th className="px-2.5 py-3 text-center">3º Bim</th>
                            <th className="px-2.5 py-3 text-center">4º Bim</th>
                            <th className="px-2.5 py-3 text-center">Soma</th>
                            <th className="px-2.5 py-3 text-center">Média Anual</th>
                            <th className="px-2.5 py-3 text-center">Nota da Final</th>
                            <th className="px-2.5 py-3 text-center">Média Final</th>
                            <th className="px-4 py-3">Situação / Meta</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {modalStudent.grades.map((g) => {
                            const target = computeAnnualTargetInfo(g);
                            const isFocused = detailModal.focusedSubject === g.subject;
                            return (
                              <tr
                                key={g.subject}
                                onClick={() => setDetailModal({ studentName: modalStudent.name, focusedSubject: g.subject })}
                                className={`cursor-pointer transition-colors ${
                                  isFocused ? 'bg-slate-100/90' : 'hover:bg-slate-50'
                                }`}
                              >
                                <td className="px-4 py-2.5 font-extrabold text-slate-800 whitespace-nowrap">
                                  {g.subject}
                                </td>
                                {[0, 1, 2, 3].map((idx) => {
                                  const val = target.bVals[idx];
                                  const raw = target.rawList[idx];
                                  return (
                                    <td key={idx} className="px-2.5 py-2.5 text-center">
                                      <span className={`inline-block min-w-[36px] px-2 py-0.5 rounded-md font-black ${bimesterCellClass(val)}`}>
                                        {isNaN(val) ? 'S/N' : raw.toString().replace('.', ',')}
                                      </span>
                                    </td>
                                  );
                                })}
                                <td className="px-2.5 py-2.5 text-center font-black text-slate-700">
                                  {target.validCount > 0 ? target.sum.toFixed(1).replace('.', ',') : '-'}
                                </td>
                                <td className="px-2.5 py-2.5 text-center">
                                  {target.validCount === 0 ? (
                                    <span className="inline-block min-w-[36px] px-2 py-0.5 rounded-md font-black bg-slate-900 text-amber-400">
                                      S/N
                                    </span>
                                  ) : target.missingCount > 0 ? (
                                    <span className="inline-block min-w-[36px] px-2 py-0.5 rounded-md font-black bg-slate-900 text-amber-400">
                                      {target.annualAvg.toFixed(1).replace('.', ',')}
                                    </span>
                                  ) : (
                                    <span className={`inline-block min-w-[36px] px-2 py-0.5 rounded-md font-black ${bimesterCellClass(target.annualAvg)}`}>
                                      {target.annualAvg.toFixed(1).replace('.', ',')}
                                    </span>
                                  )}
                                </td>
                                <td className="px-2.5 py-2.5 text-center font-black text-slate-700">
                                  {!isNaN(target.finalExamVal) ? g.finalExam?.toString().replace('.', ',') : '-'}
                                </td>
                                <td className="px-2.5 py-2.5 text-center">
                                  {target.hasFinalExam && target.finalAverage !== null ? (
                                    <span
                                      className={`inline-block min-w-[36px] px-2 py-0.5 rounded-md font-black ${
                                        target.finalAverage >= 5
                                          ? 'bg-emerald-100 text-emerald-700'
                                          : 'bg-red-100 text-red-700'
                                      }`}
                                    >
                                      {target.finalAverage.toFixed(1).replace('.', ',')}
                                    </span>
                                  ) : target.validCount === 4 && target.annualAvg >= 6 ? (
                                    <span className="inline-block min-w-[36px] px-2 py-0.5 rounded-md font-black bg-emerald-100 text-emerald-700">
                                      {target.annualAvg.toFixed(1).replace('.', ',')}
                                    </span>
                                  ) : (
                                    <span className="text-slate-400 font-bold">-</span>
                                  )}
                                </td>
                                <td className="px-4 py-2.5 whitespace-nowrap">
                                  <span className={`inline-block px-2.5 py-0.5 rounded-lg text-[11px] font-bold border ${toneBadgeClass(target.tone)}`}>
                                    {target.statusText}
                                  </span>
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </div>
              </motion.div>
            </motion.div>
          );
        })()}
      </AnimatePresence>
    </DashboardLayout>
  );
}
