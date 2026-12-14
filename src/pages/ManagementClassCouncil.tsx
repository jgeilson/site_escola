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
  AlertCircle,
  BarChart3,
  TrendingUp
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

export default function ManagementClassCouncil() {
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
  const [deliberationDecisions, setDeliberationDecisions] = useState<Record<string, 'promover' | 'prog_parcial'>>(() => {
    try {
      const saved = localStorage.getItem('management_council_deliberations_v1');
      return saved ? JSON.parse(saved) : {};
    } catch {
      return {};
    }
  });
  const [showStats, setShowStats] = useState(false);
  const [detailModal, setDetailModal] = useState<{
    studentName: string;
    focusedSubject?: string;
  } | null>(null);
  const [simulatedFinalGrade, setSimulatedFinalGrade] = useState('');

  useEffect(() => {
    try {
      localStorage.setItem('management_council_deliberations_v1', JSON.stringify(deliberationDecisions));
    } catch {
      // ignore storage quota errors
    }
  }, [deliberationDecisions]);

  const toggleDeliberationDecision = (studentName: string, choice: 'promover' | 'prog_parcial') => {
    if (!selectedClass) return;
    const key = `${selectedClass}::${studentName}`;
    setDeliberationDecisions((prev) => {
      const next = { ...prev };
      if (next[key] === choice) {
        delete next[key];
      } else {
        next[key] = choice;
      }
      return next;
    });
  };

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
    const isFinalCouncilMode = isAnnualMode && averageMode === 'final';
    const councilPromCount = isFinalCouncilMode
      ? students.filter(s => s.status === 'deliberation' && deliberationDecisions[`${selectedClass}::${s.name}`] === 'promover').length
      : 0;
    const councilPpCount = isFinalCouncilMode
      ? students.filter(s => s.status === 'deliberation' && deliberationDecisions[`${selectedClass}::${s.name}`] === 'prog_parcial').length
      : 0;

    const okStudents = students.filter(s => s.status === 'ok').length;
    const approvalRate = ((okStudents / totalStudents) * 100).toFixed(1);
    const effectiveApprovalRate = (((okStudents + councilPromCount) / totalStudents) * 100).toFixed(1);

    // General Class Average
    let totalGradesSum = 0;
    let totalGradesCount = 0;

    // Subject Ranking & Raio-X enrichment
    const subjectFailureCount: { [key: string]: number } = {};
    const subjectMetrics: {
      [key: string]: {
        sum: number;
        launched: number;
        closed: number;
        approvedClosed: number;
        below5: number;
        overTen: number;
      };
    } = {};

    // Area Averages
    const areaGrades: { [key: string]: { sum: number; count: number } } = {
      'Matemática': { sum: 0, count: 0 },
      'Ciências da Natureza': { sum: 0, count: 0 },
      'Ciências Humanas': { sum: 0, count: 0 },
      'Linguagens': { sum: 0, count: 0 }
    };

    // Bimester Evolution across 1..4
    const bimAcc = [1, 2, 3, 4].map((bimNum) => ({
      bimNum,
      sum: 0,
      launched: 0,
      passing: 0,
      totalPairs: 0,
    }));

    // Grade distribution & mode-specific diagnostics
    const bandCounts = [0, 0, 0, 0];
    let totalPairsAll = 0;
    let closedAnnualPairs = 0;
    let annualFinalCases = 0;
    let viableFinalCases = 0;
    let overTenFinalCases = 0;
    let viableNeedSum = 0;
    let openAnnualPairs = 0;

    let closedFinalOutcomePairs = 0;
    let examEligible = 0;
    let examTaken = 0;
    let recoveredInFinal = 0;
    let failedInFinal = 0;
    let missingFinalExam = 0;

    let bimLaunchedCount = 0;
    let bimMissingCount = 0;
    let bimAbove6Count = 0;
    let bimBelow5Count = 0;

    students.forEach(student => {
      const studentHasAnyAnnual = student.grades.some(
        (g) => computeSubjectDisplay(g, 'all', 'final').hasAnyLaunched
      );

      student.grades.forEach(g => {
        totalPairsAll++;
        const subjStat = subjectMetrics[g.subject] || {
          sum: 0,
          launched: 0,
          closed: 0,
          approvedClosed: 0,
          below5: 0,
          overTen: 0,
        };

        // Accumulate 1..4 bimester stats
        [1, 2, 3, 4].forEach((bNum, idx) => {
          bimAcc[idx].totalPairs++;
          const bv = parseBimesterValue(g[`b${bNum}` as keyof SubjectGrade] as string);
          if (!isNaN(bv)) {
            bimAcc[idx].sum += bv;
            bimAcc[idx].launched++;
            if (bv >= 6) bimAcc[idx].passing++;
          }
        });

        const info = computeSubjectDisplay(g, selectedBimester, averageMode);
        if (info.value >= 0) {
          const val = info.value;
          totalGradesSum += val;
          totalGradesCount++;
          subjStat.sum += val;
          subjStat.launched++;

          const area = getAreaForSubject(g.subject);
          if (areaGrades[area]) {
            areaGrades[area].sum += val;
            areaGrades[area].count++;
          }

          if (info.isBelowAverage) {
            subjectFailureCount[g.subject] = (subjectFailureCount[g.subject] || 0) + 1;
          }
        }

        if (isAnnualMode) {
          const target = computeAnnualTargetInfo(g);
          if (averageMode === 'annual') {
            if (target.validCount === 4) {
              closedAnnualPairs++;
              subjStat.closed++;
              if (target.annualAvg < 4) bandCounts[0]++;
              else if (target.annualAvg < 6) bandCounts[1]++;
              else if (target.annualAvg < 8) bandCounts[2]++;
              else bandCounts[3]++;

              if (target.annualAvg >= 6) {
                subjStat.approvedClosed++;
              } else {
                annualFinalCases++;
                if (target.neededFinal > 10) {
                  overTenFinalCases++;
                  subjStat.overTen++;
                } else {
                  viableFinalCases++;
                  viableNeedSum += target.neededFinal;
                }
              }
            } else {
              openAnnualPairs++;
            }
          } else if (studentHasAnyAnnual && target.validCount === 4) {
            closedFinalOutcomePairs++;
            subjStat.closed++;
            if (target.annualAvg >= 6) {
              subjStat.approvedClosed++;
              if (target.annualAvg < 8) bandCounts[2]++;
              else bandCounts[3]++;
            } else {
              examEligible++;
              if (target.hasFinalExam && target.finalAverage !== null) {
                examTaken++;
                if (target.finalAverage >= 5) {
                  recoveredInFinal++;
                  subjStat.approvedClosed++;
                  if (target.finalAverage < 6) bandCounts[1]++;
                  else if (target.finalAverage < 8) bandCounts[2]++;
                  else bandCounts[3]++;
                } else {
                  failedInFinal++;
                  subjStat.below5++;
                  bandCounts[0]++;
                }
              } else {
                missingFinalExam++;
                subjStat.below5++;
                bandCounts[0]++;
              }
            }
          }
        } else {
          const bimVal = parseBimesterValue(g[`b${selectedBimester}` as keyof SubjectGrade] as string);
          if (isNaN(bimVal)) {
            bimMissingCount++;
          } else {
            bimLaunchedCount++;
            subjStat.closed++;
            if (bimVal < 4) bandCounts[0]++;
            else if (bimVal < 6) bandCounts[1]++;
            else if (bimVal < 8) bandCounts[2]++;
            else bandCounts[3]++;

            if (bimVal < 5) {
              bimBelow5Count++;
              subjStat.below5++;
            }
            if (bimVal >= 6) {
              bimAbove6Count++;
              subjStat.approvedClosed++;
            }
          }
        }

        subjectMetrics[g.subject] = subjStat;
      });
    });

    const classAverage = totalGradesCount > 0 ? (totalGradesSum / totalGradesCount).toFixed(1) : '0.0';
    const classAvgNum = parseFloat(classAverage);

    const sortedSubjects = Object.entries(subjectFailureCount)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5)
      .map(([subject, count]) => {
        const m = subjectMetrics[subject];
        const avgStr = m && m.launched > 0 ? (m.sum / m.launched).toFixed(1) : '-';
        const passRatePct = m && m.closed > 0 ? Math.round((m.approvedClosed / m.closed) * 100) : null;
        return {
          subject,
          count,
          avgStr,
          passRatePct,
          below5: m?.below5 || 0,
          overTen: m?.overTen || 0,
        };
      });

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

    const allBimesterEvolution = bimAcc.map((b) => ({
      bimNum: b.bimNum,
      avg: b.launched > 0 ? b.sum / b.launched : null,
      launchPct: b.totalPairs > 0 ? Math.round((b.launched / b.totalPairs) * 100) : 0,
      passPct: b.launched > 0 ? Math.round((b.passing / b.launched) * 100) : 0,
    }));

    const currBimNum = !isAnnualMode ? parseInt(selectedBimester, 10) : 4;
    const visibleBimesters = isAnnualMode
      ? allBimesterEvolution
      : allBimesterEvolution.filter(
          (b) => b.bimNum === currBimNum || (b.bimNum < currBimNum && b.avg !== null)
        );

    let evolutionDelta: { diff: number; label: string } | null = null;
    if (isAnnualMode) {
      const b1 = allBimesterEvolution[0]?.avg;
      const b4 = allBimesterEvolution[3]?.avg;
      if (b1 !== null && b4 !== null) {
        evolutionDelta = { diff: b4 - b1, label: '1º → 4º Bim' };
      }
    } else {
      const currEntry = visibleBimesters.find((b) => b.bimNum === currBimNum);
      const prevEntries = visibleBimesters.filter((b) => b.bimNum < currBimNum && b.avg !== null);
      const prevEntry = prevEntries.length > 0 ? prevEntries[prevEntries.length - 1] : null;
      if (currEntry && currEntry.avg !== null && prevEntry && prevEntry.avg !== null) {
        evolutionDelta = { diff: currEntry.avg - prevEntry.avg, label: `vs ${prevEntry.bimNum}º Bim` };
      }
    }

    const bandTotal = isAnnualMode
      ? averageMode === 'annual'
        ? closedAnnualPairs
        : closedFinalOutcomePairs
      : bimLaunchedCount;

    const gradeBands =
      isAnnualMode && averageMode === 'final'
        ? [
            { label: '< 5,0 (Ret.)', count: bandCounts[0], pct: bandTotal > 0 ? Math.round((bandCounts[0] / bandTotal) * 100) : 0, barClass: 'bg-red-500', textClass: 'text-red-600' },
            { label: '5,0 - 5,9', count: bandCounts[1], pct: bandTotal > 0 ? Math.round((bandCounts[1] / bandTotal) * 100) : 0, barClass: 'bg-amber-500', textClass: 'text-amber-600' },
            { label: '6,0 - 7,9', count: bandCounts[2], pct: bandTotal > 0 ? Math.round((bandCounts[2] / bandTotal) * 100) : 0, barClass: 'bg-sky-500', textClass: 'text-sky-600' },
            { label: '8,0 - 10', count: bandCounts[3], pct: bandTotal > 0 ? Math.round((bandCounts[3] / bandTotal) * 100) : 0, barClass: 'bg-emerald-500', textClass: 'text-emerald-600' },
          ]
        : [
            { label: '0,0 - 3,9', count: bandCounts[0], pct: bandTotal > 0 ? Math.round((bandCounts[0] / bandTotal) * 100) : 0, barClass: 'bg-red-500', textClass: 'text-red-600' },
            { label: '4,0 - 5,9', count: bandCounts[1], pct: bandTotal > 0 ? Math.round((bandCounts[1] / bandTotal) * 100) : 0, barClass: 'bg-amber-500', textClass: 'text-amber-600' },
            { label: '6,0 - 7,9', count: bandCounts[2], pct: bandTotal > 0 ? Math.round((bandCounts[2] / bandTotal) * 100) : 0, barClass: 'bg-sky-500', textClass: 'text-sky-600' },
            { label: '8,0 - 10', count: bandCounts[3], pct: bandTotal > 0 ? Math.round((bandCounts[3] / bandTotal) * 100) : 0, barClass: 'bg-emerald-500', textClass: 'text-emerald-600' },
          ];

    return {
      approvalRate,
      effectiveApprovalRate,
      councilPromCount,
      councilPpCount,
      classAverage,
      sortedSubjects,
      areaAverages,
      mostCriticalArea,
      visibleBimesters,
      evolutionDelta,
      gradeBands,
      bandTotal,
      totalPairsAll,
      annualInsights: {
        closedAnnualPairs,
        openAnnualPairs,
        annualFinalCases,
        viableFinalCases,
        overTenFinalCases,
        viableNeedAvg: viableFinalCases > 0 ? (viableNeedSum / viableFinalCases).toFixed(1) : null,
        closedPct: totalPairsAll > 0 ? Math.round((closedAnnualPairs / totalPairsAll) * 100) : 0,
      },
      finalInsights: {
        examEligible,
        examTaken,
        recoveredInFinal,
        failedInFinal,
        missingFinalExam,
        recoveryRatePct: examTaken > 0 ? Math.round((recoveredInFinal / examTaken) * 100) : 0,
      },
      bimesterInsights: {
        launchedCount: bimLaunchedCount,
        missingCount: bimMissingCount,
        above6Count: bimAbove6Count,
        below5Count: bimBelow5Count,
        launchPct: totalPairsAll > 0 ? Math.round((bimLaunchedCount / totalPairsAll) * 100) : 0,
        passPct: bimLaunchedCount > 0 ? Math.round((bimAbove6Count / bimLaunchedCount) * 100) : 0,
        below5Pct: bimLaunchedCount > 0 ? Math.round((bimBelow5Count / bimLaunchedCount) * 100) : 0,
      },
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

    const exportStudents = students.filter((s) => {
      if (filterStatus === 'all') return true;
      if (s.status === filterStatus) return true;
      const decision = deliberationDecisions[`${selectedClass}::${s.name}`];
      if (isFinalPdf && filterStatus === 'ok' && s.status === 'deliberation' && decision === 'promover') return true;
      if (isFinalPdf && filterStatus === 'partial_progression' && s.status === 'deliberation' && decision === 'prog_parcial') return true;
      return false;
    });

    const formatPtNum = (val: number, decimals = 1) => val.toFixed(decimals).replace('.', ',');
    const formatPct = (num: number, den: number) => (den > 0 ? `${Math.round((num / den) * 100)}%` : '0%');

    const bimesterStats = [1, 2, 3, 4].map((bimNum) => {
      let sum = 0;
      let launched = 0;
      let passing = 0;
      let totalPairs = 0;
      exportStudents.forEach((s) => {
        s.grades.forEach((g) => {
          totalPairs++;
          const val = parseBimesterValue(g[`b${bimNum}` as keyof SubjectGrade] as string);
          if (!isNaN(val)) {
            sum += val;
            launched++;
            if (val >= 6) passing++;
          }
        });
      });
      return {
        bimNum,
        avg: launched > 0 ? sum / launched : null,
        launched,
        passing,
        totalPairs,
      };
    });

    const getAnnualStatusLabel = (s: StudentCouncilData) => {
      const decisionKey = `${selectedClass}::${s.name}`;
      const decision = deliberationDecisions[decisionKey];
      if (s.status === 'retention') return 'RETENÇÃO';
      if (s.status === 'partial_progression') return 'PROG. PARCIAL';
      if (s.status === 'deliberation') {
        if (decision === 'promover') return 'APROV. PELO CONSELHO';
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

      // Quarto bloco na sequência: Estudo Estatístico da Turma (Pré-Avaliação Final)
      doc.addPage();
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(14);
      doc.setTextColor(15, 23, 42);
      doc.text('Estudo Estatístico da Turma — Pré-Avaliação Final', 14, 13);

      doc.setFontSize(10);
      doc.setTextColor(30, 41, 59);
      doc.text(`Turma: ${selectedClass}  •  Data: ${now}`, 196, 13, { align: 'right' });

      type AnnualSubjectStat = {
        subject: string;
        totalStudents: number;
        approved: number;
        inFinal: number;
        overTen: number;
        open: number;
        closedSum: number;
        launchedSum: number;
        launchedCount: number;
      };

      const annualSubjMap = new Map<string, AnnualSubjectStat>();
      let totalAnnualClosed = 0;
      let sumAnnualClosed = 0;
      let totalFinalCases = 0;
      let viableFinalCases = 0;
      let viableNeedSum = 0;
      let overTenFinalCases = 0;
      let totalPairsAll = 0;
      const annualBands = [0, 0, 0, 0]; // <4, 4-5.9, 6-7.9, 8-10

      exportStudents.forEach((s) => {
        const hasAnyLaunched = s.grades.some(
          (g) => computeSubjectDisplay(g, 'all', 'annual').hasAnyLaunched
        );

        s.grades.forEach((g) => {
          totalPairsAll++;
          const stat = annualSubjMap.get(g.subject) || {
            subject: g.subject,
            totalStudents: 0,
            approved: 0,
            inFinal: 0,
            overTen: 0,
            open: 0,
            closedSum: 0,
            launchedSum: 0,
            launchedCount: 0,
          };
          stat.totalStudents++;

          if (!hasAnyLaunched) {
            stat.open++;
            annualSubjMap.set(g.subject, stat);
            return;
          }

          const target = computeAnnualTargetInfo(g);
          if (target.validCount > 0 && target.annualAvg >= 0) {
            stat.launchedSum += target.annualAvg;
            stat.launchedCount++;
          }

          if (target.validCount === 4) {
            totalAnnualClosed++;
            sumAnnualClosed += target.annualAvg;
            stat.closedSum += target.annualAvg;

            if (target.annualAvg < 4) annualBands[0]++;
            else if (target.annualAvg < 6) annualBands[1]++;
            else if (target.annualAvg < 8) annualBands[2]++;
            else annualBands[3]++;

            if (target.annualAvg >= 6) {
              stat.approved++;
            } else {
              stat.inFinal++;
              totalFinalCases++;
              if (target.neededFinal > 10) {
                stat.overTen++;
                overTenFinalCases++;
              } else {
                viableFinalCases++;
                viableNeedSum += target.neededFinal;
              }
            }
          } else {
            stat.open++;
          }

          annualSubjMap.set(g.subject, stat);
        });
      });

      // Row 1: Evolução Bimestral (5 cards)
      const b1Avg = bimesterStats[0].avg;
      const b4Avg = bimesterStats[3].avg;
      const trendDiff = b1Avg !== null && b4Avg !== null ? b4Avg - b1Avg : null;
      const evoCards = [
        ...bimesterStats.map((b) => ({
          title: `${b.bimNum}º BIMESTRE`,
          value: b.avg !== null ? formatPtNum(b.avg) : 'S/N',
          sub: `${formatPct(b.passing, b.launched)} >=6 • ${formatPct(b.launched, b.totalPairs)} lanç.`,
          isAccent: false,
        })),
        {
          title: 'MÉDIA ANUAL (4 BIM.)',
          value: totalAnnualClosed > 0 ? formatPtNum(sumAnnualClosed / totalAnnualClosed) : 'S/N',
          sub:
            trendDiff !== null
              ? `1º->4º: ${trendDiff >= 0 ? '+' : ''}${formatPtNum(trendDiff)} pts`
              : `${totalAnnualClosed} fechadas`,
          isAccent: true,
        },
      ];

      const evoW = 34.8;
      const evoGap = 2;
      const evoY = 19;
      const evoH = 16;

      evoCards.forEach((c, idx) => {
        const x = 14 + idx * (evoW + evoGap);
        doc.setFillColor(c.isAccent ? 239 : 248, c.isAccent ? 246 : 250, c.isAccent ? 255 : 252);
        doc.setDrawColor(c.isAccent ? 191 : 226, c.isAccent ? 219 : 232, c.isAccent ? 254 : 240);
        doc.setLineWidth(0.3);
        doc.roundedRect(x, evoY, evoW, evoH, 1.5, 1.5, 'FD');

        doc.setFont('helvetica', 'bold');
        doc.setFontSize(6.2);
        doc.setTextColor(100, 116, 139);
        doc.text(c.title, x + 2.2, evoY + 4.2);

        doc.setFontSize(10.5);
        doc.setTextColor(c.isAccent ? 30 : 15, c.isAccent ? 64 : 23, c.isAccent ? 175 : 42);
        doc.text(c.value, x + 2.2, evoY + 10);

        doc.setFont('helvetica', 'normal');
        doc.setFontSize(6.3);
        doc.setTextColor(71, 85, 105);
        doc.text(c.sub, x + 2.2, evoY + 14.2);
      });

      // Row 2: 2 side-by-side panels (Viabilidade da Final + Distribuição das Médias)
      const panelY = 38;
      const panelH = 24;
      const panelW = 89;

      // Left Panel: Viabilidade
      doc.setFillColor(255, 251, 235);
      doc.setDrawColor(253, 230, 138);
      doc.roundedRect(14, panelY, panelW, panelH, 1.5, 1.5, 'FD');

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(7.5);
      doc.setTextColor(180, 83, 9);
      doc.text('VIABILIDADE NA AVALIAÇÃO FINAL (4 BIM. FECHADOS)', 16.5, panelY + 5);

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(7.8);
      doc.setTextColor(51, 65, 85);
      doc.text(`Ocorrências em Final: ${totalFinalCases}`, 16.5, panelY + 9.8);

      doc.setFont('helvetica', 'bold');
      doc.setTextColor(5, 150, 105);
      doc.text(
        `Viáveis (<=10,0): ${viableFinalCases} (${formatPct(viableFinalCases, totalFinalCases)})`,
        16.5,
        panelY + 14.8
      );
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(7.2);
      doc.setTextColor(71, 85, 105);
      doc.text(
        `Média nec.: ${viableFinalCases > 0 ? formatPtNum(viableNeedSum / viableFinalCases) : '-'}`,
        63,
        panelY + 14.8
      );

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(7.8);
      doc.setTextColor(overTenFinalCases > 0 ? 185 : 100, overTenFinalCases > 0 ? 28 : 116, overTenFinalCases > 0 ? 28 : 139);
      doc.text(
        `Inviáveis (>10,0): ${overTenFinalCases} (${formatPct(overTenFinalCases, totalFinalCases)})`,
        16.5,
        panelY + 19.8
      );

      // Right Panel: Distribuição por Faixas
      const rightPanelX = 107;
      doc.setFillColor(248, 250, 252);
      doc.setDrawColor(203, 213, 225);
      doc.roundedRect(rightPanelX, panelY, panelW, panelH, 1.5, 1.5, 'FD');

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(7.5);
      doc.setTextColor(30, 41, 59);
      doc.text('DISTRIBUIÇÃO DAS MÉDIAS ANUAIS (4 BIM. FECHADOS)', rightPanelX + 2.5, panelY + 5);

      const bandDefs = [
        { label: '0,0 - 3,9', count: annualBands[0], color: [185, 28, 28] as [number, number, number] },
        { label: '4,0 - 5,9', count: annualBands[1], color: [180, 83, 9] as [number, number, number] },
        { label: '6,0 - 7,9', count: annualBands[2], color: [3, 105, 161] as [number, number, number] },
        { label: '8,0 - 10', count: annualBands[3], color: [5, 150, 105] as [number, number, number] },
      ];

      bandDefs.forEach((b, idx) => {
        const bx = rightPanelX + 3 + idx * 21.5;
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(6.8);
        doc.setTextColor(100, 116, 139);
        doc.text(b.label, bx, panelY + 10.2);

        const countStr = `${b.count}`;
        doc.setFontSize(9.5);
        doc.setTextColor(...b.color);
        doc.text(countStr, bx, panelY + 15.2);
        const countW = doc.getTextWidth(countStr);

        doc.setFont('helvetica', 'normal');
        doc.setFontSize(6.6);
        doc.setTextColor(71, 85, 105);
        doc.text(`(${formatPct(b.count, totalAnnualClosed)})`, bx + countW + 1.2, panelY + 15.2);
      });

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(6.8);
      doc.setTextColor(100, 116, 139);
      doc.text(
        `Base fechada: ${totalAnnualClosed} de ${totalPairsAll} notas (${formatPct(totalAnnualClosed, totalPairsAll)})`,
        rightPanelX + 2.5,
        panelY + 21.2
      );

      // Row 3: Raio-X por Disciplina
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(9);
      doc.setTextColor(30, 41, 59);
      doc.text('Raio-X por Disciplina (ordenado por menor taxa de aprovação)', 14, 67);

      const sortedAnnualSubj = Array.from(annualSubjMap.values()).sort((a, b) => {
        const closedA = a.approved + a.inFinal;
        const closedB = b.approved + b.inFinal;
        const rateA = closedA > 0 ? a.approved / closedA : 2;
        const rateB = closedB > 0 ? b.approved / closedB : 2;
        if (rateA !== rateB) return rateA - rateB;
        if (b.inFinal !== a.inFinal) return b.inFinal - a.inFinal;
        return a.subject.localeCompare(b.subject, 'pt-BR');
      });

      autoTable(doc, {
        startY: 69.5,
        rowPageBreak: 'avoid',
        head: [[
          'Disciplina',
          'Média',
          '>= 6,0',
          'Av. Final',
          '> 10,0',
          'Em Aberto',
          '% Aprovação',
        ]],
        body: sortedAnnualSubj.map((st) => {
          const closed = st.approved + st.inFinal;
          const avgStr =
            closed > 0
              ? formatPtNum(st.closedSum / closed)
              : st.launchedCount > 0
              ? `${formatPtNum(st.launchedSum / st.launchedCount)}*`
              : 'S/N';
          const rateStr = closed > 0 ? formatPct(st.approved, closed) : '-';
          return [
            st.subject,
            avgStr,
            `${st.approved} (${formatPct(st.approved, st.totalStudents)})`,
            `${st.inFinal} (${formatPct(st.inFinal, st.totalStudents)})`,
            st.overTen.toString(),
            `${st.open} (${formatPct(st.open, st.totalStudents)})`,
            rateStr,
          ];
        }),
        headStyles: {
          fillColor: [30, 41, 59],
          textColor: [255, 255, 255],
          fontSize: 8,
          halign: 'center',
        },
        bodyStyles: {
          fontSize: 8,
          valign: 'middle',
          cellPadding: { top: 2, bottom: 2, left: 2.5, right: 2.5 },
        },
        columnStyles: {
          0: { cellWidth: 44, fontStyle: 'bold', textColor: [15, 23, 42], halign: 'left' },
          1: { cellWidth: 18, halign: 'center', fontStyle: 'bold' },
          2: { cellWidth: 22, halign: 'center' },
          3: { cellWidth: 24, halign: 'center' },
          4: { cellWidth: 20, halign: 'center', fontStyle: 'bold' },
          5: { cellWidth: 24, halign: 'center' },
          6: { cellWidth: 30, halign: 'center', fontStyle: 'bold' },
        },
        alternateRowStyles: { fillColor: [248, 250, 252] },
        didParseCell: (data) => {
          if (data.section === 'head' && data.column.index === 0) {
            data.cell.styles.halign = 'left';
          }
          if (data.section === 'body' && data.column.index === 4) {
            const val = parseInt(data.cell.text[0] || '0', 10);
            data.cell.styles.textColor = val > 0 ? [185, 28, 28] : [148, 163, 184];
          }
          if (data.section === 'body' && data.column.index === 6) {
            const txt = data.cell.text[0] || '';
            if (txt.endsWith('%')) {
              const pct = parseInt(txt, 10);
              if (pct >= 75) data.cell.styles.textColor = [5, 150, 105];
              else if (pct >= 50) data.cell.styles.textColor = [180, 83, 9];
              else data.cell.styles.textColor = [185, 28, 28];
            } else {
              data.cell.styles.textColor = [148, 163, 184];
            }
          }
        },
      });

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

      const councilPromCount = exportStudents.filter(
        (s) => s.status === 'deliberation' && deliberationDecisions[`${selectedClass}::${s.name}`] === 'promover'
      ).length;
      const councilPpCount = exportStudents.filter(
        (s) => s.status === 'deliberation' && deliberationDecisions[`${selectedClass}::${s.name}`] === 'prog_parcial'
      ).length;
      const promCount = exportStudents.filter((s) => s.status === 'ok').length + councilPromCount;
      const delibCount = exportStudents.filter(
        (s) => s.status === 'deliberation' && !deliberationDecisions[`${selectedClass}::${s.name}`]
      ).length;
      const ppCount = exportStudents.filter((s) => s.status === 'partial_progression').length + councilPpCount;
      const retCount = exportStudents.filter((s) => s.status === 'retention').length;

      doc.setFontSize(9.5);
      doc.setTextColor(51, 65, 85);
      doc.text(
        `Resultado Final: ${exportStudents.length} alunos | Promovidos: ${promCount}${councilPromCount > 0 ? ` (${councilPromCount} conselho)` : ''} | Deliberação: ${delibCount} | Prog. Parcial: ${ppCount} | Retenção: ${retCount}`,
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
        rowPageBreak: 'avoid',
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
          2: { cellWidth: 44 },
          3: { cellWidth: 94 },
        },
        alternateRowStyles: { fillColor: [248, 250, 252] },
        didParseCell: (data) => {
          if (data.section === 'body' && data.column.index === 2) {
            const text = data.cell.text[0] || '';
            if (text === 'RETENÇÃO') data.cell.styles.textColor = [239, 68, 68];
            if (text === 'PROG. PARCIAL' || text === 'PROG. PARCIAL (CONSELHO)') data.cell.styles.textColor = [234, 88, 12];
            if (text === 'DELIBERAÇÃO (1 DISC.)') data.cell.styles.textColor = [245, 158, 11];
            if (text === 'PROMOVIDO' || text === 'APROV. PELO CONSELHO') data.cell.styles.textColor = [16, 185, 129];
            data.cell.styles.fontStyle = 'bold';
          }
        },
      });

      // Segunda seção: Estudo Estatístico da Turma — Resultado Final (Landscape 297x210mm)
      doc.addPage();
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(14);
      doc.setTextColor(6, 95, 70);
      doc.text('Estudo Estatístico da Turma — Resultado Final', 14, 13);

      doc.setFontSize(10.5);
      doc.setTextColor(30, 41, 59);
      doc.text(`Turma: ${selectedClass}`, 283, 13, { align: 'right' });

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8.5);
      doc.setTextColor(100, 116, 139);
      doc.text(
        'Balanço de aprovações, efetividade da Avaliação Final, impacto do Conselho e desempenho por disciplina',
        14,
        18.5
      );
      doc.text(`Data: ${now}`, 283, 18.5, { align: 'right' });

      type FinalSubjectStat = {
        subject: string;
        totalStudents: number;
        approvedDirect: number;
        approvedViaFinal: number;
        eligibleForFinal: number;
        retainedAfterFinal: number;
        openOrNoGrades: number;
        annualSum: number;
        finalOutcomeSum: number;
      };

      const finalSubjMap = new Map<string, FinalSubjectStat>();
      let examEligible = 0;
      let examTaken = 0;
      let recoveredInFinal = 0;
      let failedInFinal = 0;
      let missingFinalExam = 0;
      let totalClosedFinal = 0;
      const finalBands = [0, 0, 0, 0]; // <5 (retido), 5-5.9 (aprov c/ final), 6-7.9 (regular), 8-10 (destaque)

      exportStudents.forEach((s) => {
        const hasAnyLaunched = s.grades.some(
          (g) => computeSubjectDisplay(g, 'all', 'final').hasAnyLaunched
        );

        s.grades.forEach((g) => {
          const stat = finalSubjMap.get(g.subject) || {
            subject: g.subject,
            totalStudents: 0,
            approvedDirect: 0,
            approvedViaFinal: 0,
            eligibleForFinal: 0,
            retainedAfterFinal: 0,
            openOrNoGrades: 0,
            annualSum: 0,
            finalOutcomeSum: 0,
          };
          stat.totalStudents++;

          if (!hasAnyLaunched) {
            stat.openOrNoGrades++;
            finalSubjMap.set(g.subject, stat);
            return;
          }

          const target = computeAnnualTargetInfo(g);
          if (target.validCount === 4) {
            totalClosedFinal++;
            stat.annualSum += target.annualAvg;

            if (target.annualAvg >= 6) {
              stat.approvedDirect++;
              stat.finalOutcomeSum += target.annualAvg;
              if (target.annualAvg < 8) finalBands[2]++;
              else finalBands[3]++;
            } else {
              stat.eligibleForFinal++;
              examEligible++;
              if (target.hasFinalExam && target.finalAverage !== null) {
                examTaken++;
                stat.finalOutcomeSum += target.finalAverage;
                if (target.finalAverage >= 5) {
                  stat.approvedViaFinal++;
                  recoveredInFinal++;
                  if (target.finalAverage < 6) finalBands[1]++;
                  else if (target.finalAverage < 8) finalBands[2]++;
                  else finalBands[3]++;
                } else {
                  stat.retainedAfterFinal++;
                  failedInFinal++;
                  finalBands[0]++;
                }
              } else {
                missingFinalExam++;
                stat.retainedAfterFinal++;
                stat.finalOutcomeSum += target.annualAvg;
                finalBands[0]++;
              }
            }
          } else {
            stat.openOrNoGrades++;
          }

          finalSubjMap.set(g.subject, stat);
        });
      });

      const directPromCount = exportStudents.filter((s) => s.status === 'ok').length;
      const totalExport = exportStudents.length;

      // 3 summary panels across 269mm (87 + 4 + 87 + 4 + 87)
      const fPanelY = 22;
      const fPanelH = 26;
      const fPanelW = 87;

      // Panel 1: Desfecho da Turma
      doc.setFillColor(236, 253, 245);
      doc.setDrawColor(167, 243, 208);
      doc.setLineWidth(0.3);
      doc.roundedRect(14, fPanelY, fPanelW, fPanelH, 1.5, 1.5, 'FD');

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(7.5);
      doc.setTextColor(6, 95, 70);
      doc.text('DESFECHO FINAL DA TURMA', 16.5, fPanelY + 5);

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(7.8);
      doc.setTextColor(30, 41, 59);
      doc.text(`Promovidos Diretos: ${directPromCount} (${formatPct(directPromCount, totalExport)})`, 16.5, fPanelY + 10.2);

      doc.setFont('helvetica', 'bold');
      doc.setTextColor(5, 150, 105);
      doc.text(`Aprov. pelo Conselho: ${councilPromCount} (${formatPct(councilPromCount, totalExport)})`, 16.5, fPanelY + 14.8);

      doc.setFont('helvetica', 'normal');
      doc.setTextColor(234, 88, 12);
      doc.text(
        `Prog. Parcial: ${ppCount} (${formatPct(ppCount, totalExport)})${councilPpCount > 0 ? ` [${councilPpCount} cons.]` : ''}`,
        16.5,
        fPanelY + 19.4
      );
      doc.setTextColor(retCount > 0 ? 185 : 100, retCount > 0 ? 28 : 116, retCount > 0 ? 28 : 139);
      doc.text(
        `Retenção: ${retCount} (${formatPct(retCount, totalExport)})${delibCount > 0 ? `  •  Delib.: ${delibCount}` : ''}`,
        16.5,
        fPanelY + 23.8
      );

      // Panel 2: Efetividade da Avaliação Final
      const p2X = 105;
      doc.setFillColor(255, 251, 235);
      doc.setDrawColor(253, 230, 138);
      doc.roundedRect(p2X, fPanelY, fPanelW, fPanelH, 1.5, 1.5, 'FD');

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(7.5);
      doc.setTextColor(180, 83, 9);
      doc.text('EFETIVIDADE DA AVALIAÇÃO FINAL', p2X + 2.5, fPanelY + 5);

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(7.8);
      doc.setTextColor(51, 65, 85);
      doc.text(`Convocados (4 bim., M.A < 6,0): ${examEligible}`, p2X + 2.5, fPanelY + 10.2);

      doc.setFont('helvetica', 'bold');
      doc.setTextColor(5, 150, 105);
      doc.text(
        `Recuperados (>= 5,0): ${recoveredInFinal} (${formatPct(recoveredInFinal, examTaken)} realiz.)`,
        p2X + 2.5,
        fPanelY + 14.8
      );

      doc.setFont('helvetica', 'normal');
      doc.setTextColor(185, 28, 28);
      doc.text(
        `Retidos após Final (< 5,0): ${failedInFinal} (${formatPct(failedInFinal, examTaken)} realiz.)`,
        p2X + 2.5,
        fPanelY + 19.4
      );
      doc.setTextColor(100, 116, 139);
      doc.text(`Sem nota da Final lançada (S/N): ${missingFinalExam}`, p2X + 2.5, fPanelY + 23.8);

      // Panel 3: Faixas Finais & Evolução Bimestral
      const p3X = 196;
      doc.setFillColor(248, 250, 252);
      doc.setDrawColor(203, 213, 225);
      doc.roundedRect(p3X, fPanelY, fPanelW, fPanelH, 1.5, 1.5, 'FD');

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(7.5);
      doc.setTextColor(30, 41, 59);
      doc.text('FAIXAS FINAIS & EVOLUÇÃO BIMESTRAL', p3X + 2.5, fPanelY + 5);

      const finalBandDefs = [
        { label: '< 5,0 (Ret.)', count: finalBands[0], color: [185, 28, 28] as [number, number, number] },
        { label: '5,0 - 5,9', count: finalBands[1], color: [180, 83, 9] as [number, number, number] },
        { label: '6,0 - 7,9', count: finalBands[2], color: [3, 105, 161] as [number, number, number] },
        { label: '8,0 - 10', count: finalBands[3], color: [5, 150, 105] as [number, number, number] },
      ];

      finalBandDefs.forEach((b, idx) => {
        const bx = p3X + 2.5 + idx * 21;
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(6.4);
        doc.setTextColor(100, 116, 139);
        doc.text(b.label, bx, fPanelY + 10);

        const countStr = `${b.count}`;
        doc.setFontSize(9);
        doc.setTextColor(...b.color);
        doc.text(countStr, bx, fPanelY + 14.8);
        const countW = doc.getTextWidth(countStr);

        doc.setFont('helvetica', 'normal');
        doc.setFontSize(6.2);
        doc.setTextColor(71, 85, 105);
        doc.text(`(${formatPct(b.count, totalClosedFinal)})`, bx + countW + 1.1, fPanelY + 14.8);
      });

      const evoLine = bimesterStats
        .map((b) => `${b.bimNum}º: ${b.avg !== null ? formatPtNum(b.avg) : 'S/N'}`)
        .join('  |  ');
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(6.8);
      doc.setTextColor(71, 85, 105);
      doc.text('Médias Bim.:', p3X + 2.5, fPanelY + 20.5);
      doc.setFont('helvetica', 'normal');
      doc.text(evoLine, p3X + 2.5, fPanelY + 24);

      // Raio-X Pós-Final por Disciplina
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(9);
      doc.setTextColor(30, 41, 59);
      doc.text('Raio-X Pós-Final por Disciplina (ordenado por menor taxa de aprovação)', 14, 53);

      const sortedFinalSubj = Array.from(finalSubjMap.values()).sort((a, b) => {
        const closedA = a.approvedDirect + a.approvedViaFinal + a.retainedAfterFinal;
        const closedB = b.approvedDirect + b.approvedViaFinal + b.retainedAfterFinal;
        const rateA = closedA > 0 ? (a.approvedDirect + a.approvedViaFinal) / closedA : 2;
        const rateB = closedB > 0 ? (b.approvedDirect + b.approvedViaFinal) / closedB : 2;
        if (rateA !== rateB) return rateA - rateB;
        if (b.retainedAfterFinal !== a.retainedAfterFinal) return b.retainedAfterFinal - a.retainedAfterFinal;
        return a.subject.localeCompare(b.subject, 'pt-BR');
      });

      autoTable(doc, {
        startY: 55.5,
        rowPageBreak: 'avoid',
        head: [[
          'Disciplina',
          'Média Anual',
          'Média Final',
          'Aprov. Direta',
          'Aprov. na Final',
          'Retidas (Pós-Final)',
          'Em Aberto / S/N',
          'Taxa Aprovação',
        ]],
        body: sortedFinalSubj.map((st) => {
          const closed = st.approvedDirect + st.approvedViaFinal + st.retainedAfterFinal;
          const totalApproved = st.approvedDirect + st.approvedViaFinal;
          return [
            st.subject,
            closed > 0 ? formatPtNum(st.annualSum / closed) : 'S/N',
            closed > 0 ? formatPtNum(st.finalOutcomeSum / closed) : 'S/N',
            `${st.approvedDirect} (${formatPct(st.approvedDirect, st.totalStudents)})`,
            st.eligibleForFinal > 0 ? `${st.approvedViaFinal} / ${st.eligibleForFinal}` : '0',
            `${st.retainedAfterFinal} (${formatPct(st.retainedAfterFinal, st.totalStudents)})`,
            st.openOrNoGrades.toString(),
            closed > 0 ? formatPct(totalApproved, closed) : '-',
          ];
        }),
        headStyles: { fillColor: [5, 150, 105], fontSize: 8.2, halign: 'center' },
        bodyStyles: { fontSize: 8, valign: 'middle', cellPadding: { top: 2, bottom: 2, left: 2.5, right: 2.5 } },
        columnStyles: {
          0: { cellWidth: 62, fontStyle: 'bold', textColor: [15, 23, 42], halign: 'left' },
          1: { cellWidth: 26, halign: 'center' },
          2: { cellWidth: 26, halign: 'center', fontStyle: 'bold' },
          3: { cellWidth: 30, halign: 'center' },
          4: { cellWidth: 32, halign: 'center' },
          5: { cellWidth: 34, halign: 'center', fontStyle: 'bold' },
          6: { cellWidth: 29, halign: 'center' },
          7: { cellWidth: 30, halign: 'center', fontStyle: 'bold' },
        },
        alternateRowStyles: { fillColor: [248, 250, 252] },
        didParseCell: (data) => {
          if (data.section === 'head' && data.column.index === 0) {
            data.cell.styles.halign = 'left';
          }
          if (data.section === 'body' && data.column.index === 5) {
            const val = parseInt(data.cell.text[0] || '0', 10);
            data.cell.styles.textColor = val > 0 ? [185, 28, 28] : [148, 163, 184];
          }
          if (data.section === 'body' && data.column.index === 7) {
            const txt = data.cell.text[0] || '';
            if (txt.endsWith('%')) {
              const pct = parseInt(txt, 10);
              if (pct >= 75) data.cell.styles.textColor = [5, 150, 105];
              else if (pct >= 50) data.cell.styles.textColor = [180, 83, 9];
              else data.cell.styles.textColor = [185, 28, 28];
            } else {
              data.cell.styles.textColor = [148, 163, 184];
            }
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
      rowPageBreak: 'avoid',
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

    // Estudo Estatístico do Bimestre Individual
    doc.addPage();
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(14);
    doc.setTextColor(15, 23, 42);
    doc.text(`Estudo Estatístico da Turma — ${selectedBimester}º Bimestre`, 14, 13);

    doc.setFontSize(10);
    doc.setTextColor(30, 41, 59);
    doc.text(`Turma: ${selectedClass}  •  Data: ${now}`, 196, 13, { align: 'right' });

    type BimSubjectStat = {
      subject: string;
      totalStudents: number;
      launched: number;
      above6: number;
      below5: number;
      missing: number;
      sum: number;
    };

    const bimSubjMap = new Map<string, BimSubjectStat>();
    const bimBands = [0, 0, 0, 0]; // <4, 4-5.9, 6-7.9, 8-10
    let bimTotalPairs = 0;
    let bimLaunched = 0;
    let bimSum = 0;
    let bimAbove6 = 0;
    let bimBelow6 = 0;

    exportStudents.forEach((s) => {
      s.grades.forEach((g) => {
        bimTotalPairs++;
        const st = bimSubjMap.get(g.subject) || {
          subject: g.subject,
          totalStudents: 0,
          launched: 0,
          above6: 0,
          below5: 0,
          missing: 0,
          sum: 0,
        };
        st.totalStudents++;

        const val = parseBimesterValue(g[`b${selectedBimester}` as keyof SubjectGrade] as string);
        if (isNaN(val)) {
          st.missing++;
        } else {
          st.launched++;
          st.sum += val;
          bimLaunched++;
          bimSum += val;

          if (val < 4) bimBands[0]++;
          else if (val < 6) bimBands[1]++;
          else if (val < 8) bimBands[2]++;
          else bimBands[3]++;

          if (val < 5) {
            st.below5++;
          }
          if (val >= 6) {
            st.above6++;
            bimAbove6++;
          } else {
            bimBelow6++;
          }
        }
        bimSubjMap.set(g.subject, st);
      });
    });

    const totalExportBim = exportStudents.length;
    const regCount = exportStudents.filter((s) => s.status === 'ok').length;
    const warnCount = exportStudents.filter((s) => s.status === 'warning').length;
    const critCount = exportStudents.filter((s) => s.status === 'critical').length;
    const infreqCount = exportStudents.filter((s) => s.status === 'infrequente').length;

    // Row 1: 4 cards (44mm each, gap 2mm = 182mm)
    const bimCards = [
      {
        title: `MÉDIA (${selectedBimester}º BIM.)`,
        value: bimLaunched > 0 ? formatPtNum(bimSum / bimLaunched) : 'S/N',
        sub: `${formatPct(bimAbove6, bimLaunched)} >=6 • ${formatPct(bimLaunched, bimTotalPairs)} lanç.`,
        fill: [239, 246, 255] as [number, number, number],
        border: [191, 219, 254] as [number, number, number],
        text: [30, 64, 175] as [number, number, number],
      },
      {
        title: 'REGULARES',
        value: `${regCount} (${formatPct(regCount, totalExportBim)})`,
        sub: '0 disciplinas abaixo',
        fill: [236, 253, 245] as [number, number, number],
        border: [167, 243, 208] as [number, number, number],
        text: [5, 150, 105] as [number, number, number],
      },
      {
        title: 'ATENÇÃO (1-2 DISC.)',
        value: `${warnCount} (${formatPct(warnCount, totalExportBim)})`,
        sub: 'Acompanhamento',
        fill: [255, 251, 235] as [number, number, number],
        border: [253, 230, 138] as [number, number, number],
        text: [180, 83, 9] as [number, number, number],
      },
      {
        title: 'CRÍTICOS / INFREQ.',
        value: `${critCount} / ${infreqCount}`,
        sub: `${formatPct(critCount, totalExportBim)} crít. • ${formatPct(infreqCount, totalExportBim)} s/n`,
        fill: [254, 242, 242] as [number, number, number],
        border: [254, 202, 202] as [number, number, number],
        text: [185, 28, 28] as [number, number, number],
      },
    ];

    const bCardW = 44;
    const bCardGap = 2;
    const bCardY = 19;
    const bCardH = 16;

    bimCards.forEach((c, idx) => {
      const x = 14 + idx * (bCardW + bCardGap);
      doc.setFillColor(...c.fill);
      doc.setDrawColor(...c.border);
      doc.setLineWidth(0.3);
      doc.roundedRect(x, bCardY, bCardW, bCardH, 1.5, 1.5, 'FD');

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(6.2);
      doc.setTextColor(100, 116, 139);
      doc.text(c.title, x + 2.2, bCardY + 4.2);

      doc.setFontSize(10.5);
      doc.setTextColor(...c.text);
      doc.text(c.value, x + 2.2, bCardY + 10);

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(6.3);
      doc.setTextColor(71, 85, 105);
      doc.text(c.sub, x + 2.2, bCardY + 14.2);
    });

    // Row 2: 2 side-by-side panels (Comparativo Bimestral + Distribuição das Notas)
    const bPanelY = 38;
    const bPanelH = 24;
    const bPanelW = 89;

    // Left panel: Comparativo Bimestral & Pendências
    doc.setFillColor(248, 250, 252);
    doc.setDrawColor(203, 213, 225);
    doc.roundedRect(14, bPanelY, bPanelW, bPanelH, 1.5, 1.5, 'FD');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.5);
    doc.setTextColor(30, 41, 59);
    doc.text('EVOLUÇÃO BIMESTRAL & PENDÊNCIAS', 16.5, bPanelY + 5);

    const currBimNum = parseInt(selectedBimester, 10);
    const visibleBimesterStats = bimesterStats.filter(
      (b) => b.bimNum === currBimNum || (b.bimNum < currBimNum && b.avg !== null)
    );

    visibleBimesterStats.forEach((b, idx) => {
      const bx = 16.5 + idx * 21.2;
      const isCurrent = b.bimNum === currBimNum;
      doc.setFont('helvetica', isCurrent ? 'bold' : 'normal');
      doc.setFontSize(6.8);
      doc.setTextColor(isCurrent ? 30 : 100, isCurrent ? 64 : 116, isCurrent ? 175 : 139);
      doc.text(`${b.bimNum}º Bim.`, bx, bPanelY + 10);

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(9.2);
      doc.setTextColor(isCurrent ? 30 : 15, isCurrent ? 64 : 23, isCurrent ? 175 : 42);
      doc.text(b.avg !== null ? formatPtNum(b.avg) : 'S/N', bx, bPanelY + 15);
    });

    if (visibleBimesterStats.length === 1) {
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(7);
      doc.setTextColor(148, 163, 184);
      doc.text('Sem bimestres anteriores lançados', 40, bPanelY + 14.5);
    }

    const currAvg = bimesterStats[currBimNum - 1]?.avg ?? null;
    const prevAvg = currBimNum > 1 ? bimesterStats[currBimNum - 2]?.avg ?? null : null;
    const bimDiff = currAvg !== null && prevAvg !== null ? currAvg - prevAvg : null;

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.2);
    doc.setTextColor(71, 85, 105);
    const leftFooter =
      bimDiff !== null
        ? `Var. vs ${currBimNum - 1}º Bim: ${bimDiff >= 0 ? '+' : ''}${formatPtNum(bimDiff)} pts  •  Abaixo de 6,0: ${bimBelow6}`
        : `Notas abaixo de 6,0: ${bimBelow6}  •  Sem nota (S/N): ${bimTotalPairs - bimLaunched}`;
    doc.text(leftFooter, 16.5, bPanelY + 21.2);

    // Right panel: Distribuição das Notas do Bimestre
    const bRightX = 107;
    doc.setFillColor(248, 250, 252);
    doc.setDrawColor(203, 213, 225);
    doc.roundedRect(bRightX, bPanelY, bPanelW, bPanelH, 1.5, 1.5, 'FD');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.5);
    doc.setTextColor(30, 41, 59);
    doc.text(`DISTRIBUIÇÃO DAS NOTAS (${selectedBimester}º BIMESTRE)`, bRightX + 2.5, bPanelY + 5);

    const bimBandDefs = [
      { label: '0,0 - 3,9', count: bimBands[0], color: [185, 28, 28] as [number, number, number] },
      { label: '4,0 - 5,9', count: bimBands[1], color: [180, 83, 9] as [number, number, number] },
      { label: '6,0 - 7,9', count: bimBands[2], color: [3, 105, 161] as [number, number, number] },
      { label: '8,0 - 10', count: bimBands[3], color: [5, 150, 105] as [number, number, number] },
    ];

    bimBandDefs.forEach((b, idx) => {
      const bx = bRightX + 3 + idx * 21.5;
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(6.8);
      doc.setTextColor(100, 116, 139);
      doc.text(b.label, bx, bPanelY + 10.2);

      const countStr = `${b.count}`;
      doc.setFontSize(9.5);
      doc.setTextColor(...b.color);
      doc.text(countStr, bx, bPanelY + 15.2);
      const countW = doc.getTextWidth(countStr);

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(6.6);
      doc.setTextColor(71, 85, 105);
      doc.text(`(${formatPct(b.count, bimLaunched)})`, bx + countW + 1.2, bPanelY + 15.2);
    });

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(6.8);
    doc.setTextColor(100, 116, 139);
    doc.text(
      `Base lançada: ${bimLaunched} de ${bimTotalPairs} notas (${formatPct(bimLaunched, bimTotalPairs)})`,
      bRightX + 2.5,
      bPanelY + 21.2
    );

    // Row 3: Raio-X por Disciplina
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9);
    doc.setTextColor(30, 41, 59);
    doc.text(`Raio-X por Disciplina — ${selectedBimester}º Bimestre (ordenado por menor taxa de aprovação)`, 14, 67);

    const sortedBimSubj = Array.from(bimSubjMap.values()).sort((a, b) => {
      const rateA = a.launched > 0 ? a.above6 / a.launched : 2;
      const rateB = b.launched > 0 ? b.above6 / b.launched : 2;
      if (rateA !== rateB) return rateA - rateB;
      if (b.below5 !== a.below5) return b.below5 - a.below5;
      return a.subject.localeCompare(b.subject, 'pt-BR');
    });

    autoTable(doc, {
      startY: 69.5,
      rowPageBreak: 'avoid',
      head: [[
        'Disciplina',
        'Média',
        '< 5,0',
        'S/N',
        '% Aprovação (>= 6,0)',
      ]],
      body: sortedBimSubj.map((st) => [
        st.subject,
        st.launched > 0 ? formatPtNum(st.sum / st.launched) : 'S/N',
        `${st.below5} (${formatPct(st.below5, st.totalStudents)})`,
        `${st.missing} (${formatPct(st.missing, st.totalStudents)})`,
        st.launched > 0 ? `${st.above6}/${st.launched} (${formatPct(st.above6, st.launched)})` : '-',
      ]),
      headStyles: {
        fillColor: [30, 41, 59],
        textColor: [255, 255, 255],
        fontSize: 8,
        halign: 'center',
      },
      bodyStyles: {
        fontSize: 8,
        valign: 'middle',
        cellPadding: { top: 2, bottom: 2, left: 2.5, right: 2.5 },
      },
      columnStyles: {
        0: { cellWidth: 56, fontStyle: 'bold', textColor: [15, 23, 42], halign: 'left' },
        1: { cellWidth: 24, halign: 'center', fontStyle: 'bold' },
        2: { cellWidth: 34, halign: 'center', fontStyle: 'bold' },
        3: { cellWidth: 30, halign: 'center' },
        4: { cellWidth: 38, halign: 'center', fontStyle: 'bold' },
      },
      alternateRowStyles: { fillColor: [248, 250, 252] },
      didParseCell: (data) => {
        if (data.section === 'head' && data.column.index === 0) {
          data.cell.styles.halign = 'left';
        }
        if (data.section === 'body' && data.column.index === 2) {
          const val = parseInt(data.cell.text[0] || '0', 10);
          data.cell.styles.textColor = val > 0 ? [185, 28, 28] : [148, 163, 184];
        }
        if (data.section === 'body' && data.column.index === 4) {
          const txt = data.cell.text[0] || '';
          const match = txt.match(/\((\d+)%\)/);
          if (match) {
            const pct = parseInt(match[1], 10);
            if (pct >= 75) data.cell.styles.textColor = [5, 150, 105];
            else if (pct >= 50) data.cell.styles.textColor = [180, 83, 9];
            else data.cell.styles.textColor = [185, 28, 28];
          } else {
            data.cell.styles.textColor = [148, 163, 184];
          }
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
    const decision = deliberationDecisions[`${selectedClass}::${s.name}`];
    const isFinalCouncilMode = isAnnualMode && averageMode === 'final';
    const matchesStatus =
      filterStatus === 'all' ||
      s.status === filterStatus ||
      (isFinalCouncilMode && filterStatus === 'ok' && s.status === 'deliberation' && decision === 'promover') ||
      (isFinalCouncilMode && filterStatus === 'partial_progression' && s.status === 'deliberation' && decision === 'prog_parcial') ||
      (filterStatus === 'missing' && s.grades.some(g => checkIsMissing(g, selectedBimester)));
    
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
    <DashboardLayout role="gestao">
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
                          <div className="space-y-4 pt-4">
                            <div className="grid lg:grid-cols-2 gap-4">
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
                                      <div className="flex items-baseline gap-2 mb-1">
                                        <p className="text-3xl font-black text-white">
                                          {isAnnualMode && averageMode === 'final' ? stats.effectiveApprovalRate : stats.approvalRate}%
                                        </p>
                                        {isAnnualMode && averageMode === 'final' && stats.councilPromCount > 0 && (
                                          <span className="text-[10px] font-bold text-emerald-300">
                                            +{stats.councilPromCount} conselho
                                          </span>
                                        )}
                                      </div>
                                      <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                                        {isAnnualMode && averageMode === 'final' && stats.councilPromCount > 0
                                          ? 'Aprovação Total'
                                          : 'Aprovação Imediata'}
                                      </p>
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

                              {/* Right: Risk Ranking enriched with Raio-X metrics */}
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
                                    stats.sortedSubjects.map((item, idx) => (
                                      <button
                                        key={item.subject}
                                        onClick={() => setFilterSubject(item.subject === filterSubject ? null : item.subject)}
                                        className={`w-full flex items-center justify-between p-3 rounded-2xl transition-all border ${
                                          filterSubject === item.subject
                                            ? 'bg-primary border-primary text-white shadow-lg shadow-primary/20 scale-[1.02]'
                                            : 'bg-slate-50 border-transparent hover:border-slate-200 hover:bg-white active:scale-95'
                                        }`}
                                      >
                                        <div className="flex items-center gap-3 min-w-0">
                                          <div className={`size-8 rounded-xl flex items-center justify-center text-[11px] font-black shadow-sm shrink-0 ${
                                            filterSubject === item.subject ? 'bg-white/20 text-white' : 'bg-white text-slate-800'
                                          }`}>
                                            #{idx + 1}
                                          </div>
                                          <div className="text-left min-w-0">
                                            <p className="font-black text-sm text-inherit tracking-tight truncate">{item.subject}</p>
                                            <p className={`text-[10px] truncate ${filterSubject === item.subject ? 'text-white/75' : 'text-slate-400'}`}>
                                              {((item.count / students.length) * 100).toFixed(0)}% da turma • Média {item.avgStr}
                                              {item.passRatePct !== null ? ` • ${item.passRatePct}% aprov.` : ''}
                                              {isAnnualMode && averageMode === 'annual' && item.overTen > 0 ? ` • ${item.overTen} >10,0` : ''}
                                              {(!isAnnualMode || averageMode === 'final') && item.below5 > 0 ? ` • ${item.below5} <5,0` : ''}
                                            </p>
                                          </div>
                                        </div>
                                        <div className="flex flex-col items-end gap-1.5 min-w-[70px] shrink-0 ml-2">
                                          <span className={`text-xs font-black ${
                                            filterSubject === item.subject ? 'text-white' : 'text-red-600'
                                          }`}>{item.count} alunos</span>
                                          <div className={`w-16 h-1 rounded-full overflow-hidden ${
                                            filterSubject === item.subject ? 'bg-white/20' : 'bg-slate-200'
                                          }`}>
                                            <motion.div
                                              initial={{ width: 0 }}
                                              animate={{ width: `${(item.count / students.length) * 100}%` }}
                                              className={`h-full ${filterSubject === item.subject ? 'bg-white' : 'bg-red-500'}`}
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

                            {/* Complementary Statistical Study Row */}
                            <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
                              {/* Card 1: Evolução Bimestral */}
                              <div className="bg-white rounded-3xl p-5 border border-slate-100 shadow-sm flex flex-col justify-between">
                                <div className="flex items-center justify-between gap-2 mb-4">
                                  <div className="flex items-center gap-2">
                                    <TrendingUp size={14} className="text-primary" />
                                    <h4 className="text-[11px] font-black text-slate-400 uppercase tracking-widest">
                                      Evolução Bimestral
                                    </h4>
                                  </div>
                                  {stats.evolutionDelta && (
                                    <span className={`text-[10px] font-black px-2 py-0.5 rounded-lg ${
                                      stats.evolutionDelta.diff >= 0
                                        ? 'bg-emerald-50 text-emerald-700'
                                        : 'bg-red-50 text-red-700'
                                    }`}>
                                      {stats.evolutionDelta.diff >= 0 ? '+' : ''}
                                      {stats.evolutionDelta.diff.toFixed(1).replace('.', ',')} pts ({stats.evolutionDelta.label})
                                    </span>
                                  )}
                                </div>

                                <div className={`grid gap-2.5 ${
                                  stats.visibleBimesters.length === 1
                                    ? 'grid-cols-1'
                                    : stats.visibleBimesters.length === 2
                                    ? 'grid-cols-2'
                                    : stats.visibleBimesters.length === 3
                                    ? 'grid-cols-3'
                                    : 'grid-cols-2 sm:grid-cols-4'
                                }`}>
                                  {stats.visibleBimesters.map((bim) => {
                                    const isActiveBim = !isAnnualMode && bim.bimNum === parseInt(selectedBimester, 10);
                                    return (
                                      <div
                                        key={bim.bimNum}
                                        className={`rounded-2xl p-3 border transition-colors ${
                                          isActiveBim
                                            ? 'bg-slate-800 border-slate-800 text-white'
                                            : 'bg-slate-50 border-slate-100 text-slate-800'
                                        }`}
                                      >
                                        <p className={`text-[10px] font-black uppercase tracking-wider ${
                                          isActiveBim ? 'text-slate-300' : 'text-slate-400'
                                        }`}>
                                          {bim.bimNum}º Bim
                                        </p>
                                        <p className="text-xl font-black mt-0.5">
                                          {bim.avg !== null ? bim.avg.toFixed(1).replace('.', ',') : 'S/N'}
                                        </p>
                                        <p className={`text-[10px] font-bold mt-0.5 ${
                                          isActiveBim ? 'text-slate-300' : 'text-slate-500'
                                        }`}>
                                          {bim.avg !== null ? `${bim.passPct}% ≥6 • ${bim.launchPct}%` : 'Sem notas'}
                                        </p>
                                      </div>
                                    );
                                  })}
                                </div>

                                {!isAnnualMode && stats.visibleBimesters.length === 1 && (
                                  <p className="text-[10px] text-slate-400 font-medium mt-3">
                                    Sem bimestres anteriores lançados para comparação.
                                  </p>
                                )}
                              </div>

                              {/* Card 2: Distribuição por Faixas de Nota */}
                              <div className="bg-white rounded-3xl p-5 border border-slate-100 shadow-sm flex flex-col justify-between">
                                <div className="flex items-center justify-between gap-2 mb-4">
                                  <div className="flex items-center gap-2">
                                    <BarChart3 size={14} className="text-slate-600" />
                                    <h4 className="text-[11px] font-black text-slate-400 uppercase tracking-widest">
                                      Distribuição de Notas
                                    </h4>
                                  </div>
                                  <span className="text-[10px] font-bold text-slate-400">
                                    {stats.bandTotal} {isAnnualMode ? 'fechadas' : 'lançadas'}
                                  </span>
                                </div>

                                <div className="h-2.5 w-full rounded-full bg-slate-100 overflow-hidden flex mb-4">
                                  {stats.gradeBands.map((band) => (
                                    <div
                                      key={band.label}
                                      style={{ width: `${stats.bandTotal > 0 ? (band.count / stats.bandTotal) * 100 : 0}%` }}
                                      className={`${band.barClass} h-full transition-all duration-300`}
                                      title={`${band.label}: ${band.count} (${band.pct}%)`}
                                    />
                                  ))}
                                </div>

                                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                                  {stats.gradeBands.map((band) => (
                                    <div key={band.label} className="bg-slate-50 rounded-2xl p-2.5 border border-slate-100">
                                      <div className="flex items-center gap-1.5 mb-1">
                                        <span className={`size-2 rounded-full ${band.barClass} shrink-0`} />
                                        <span className="text-[10px] font-bold text-slate-500 truncate">{band.label}</span>
                                      </div>
                                      <p className={`text-lg font-black leading-tight ${band.textClass}`}>
                                        {band.count}
                                      </p>
                                      <p className="text-[10px] font-bold text-slate-400">{band.pct}%</p>
                                    </div>
                                  ))}
                                </div>
                              </div>

                              {/* Card 3: Diagnóstico do Período */}
                              {isAnnualMode ? (
                                averageMode === 'annual' ? (
                                  <div className="bg-white rounded-3xl p-5 border border-slate-100 shadow-sm flex flex-col justify-between">
                                    <div className="flex items-center justify-between gap-2 mb-4">
                                      <div className="flex items-center gap-2">
                                        <AlertCircle size={14} className="text-amber-500" />
                                        <h4 className="text-[11px] font-black text-slate-400 uppercase tracking-widest">
                                          Viabilidade na Aval. Final
                                        </h4>
                                      </div>
                                      <span className="text-[10px] font-bold text-slate-500 bg-slate-100 px-2 py-0.5 rounded-lg">
                                        {stats.annualInsights.closedPct}% fechadas
                                      </span>
                                    </div>

                                    <div className="grid grid-cols-2 gap-2.5">
                                      <div className="bg-emerald-50/70 border border-emerald-100 rounded-2xl p-3">
                                        <p className="text-[10px] font-black text-emerald-700 uppercase">Viáveis (≤ 10,0)</p>
                                        <p className="text-xl font-black text-emerald-700 mt-0.5">
                                          {stats.annualInsights.viableFinalCases}
                                        </p>
                                        <p className="text-[10px] font-bold text-emerald-600/80">
                                          {stats.annualInsights.viableNeedAvg
                                            ? `Média nec.: ${stats.annualInsights.viableNeedAvg.replace('.', ',')}`
                                            : 'Sem ocorrências'}
                                        </p>
                                      </div>

                                      <div className="bg-red-50/70 border border-red-100 rounded-2xl p-3">
                                        <p className="text-[10px] font-black text-red-700 uppercase">Inviáveis (&gt; 10,0)</p>
                                        <p className="text-xl font-black text-red-700 mt-0.5">
                                          {stats.annualInsights.overTenFinalCases}
                                        </p>
                                        <p className="text-[10px] font-bold text-red-600/80">
                                          de {stats.annualInsights.annualFinalCases} em Final
                                        </p>
                                      </div>
                                    </div>

                                    <p className="text-[10px] font-bold text-slate-400 mt-3">
                                      Base fechada: {stats.annualInsights.closedAnnualPairs} de {stats.totalPairsAll} notas ({stats.annualInsights.openAnnualPairs} em aberto)
                                    </p>
                                  </div>
                                ) : (
                                  <div className="bg-white rounded-3xl p-5 border border-slate-100 shadow-sm flex flex-col justify-between">
                                    <div className="flex items-center justify-between gap-2 mb-4">
                                      <div className="flex items-center gap-2">
                                        <CheckCircle2 size={14} className="text-emerald-600" />
                                        <h4 className="text-[11px] font-black text-slate-400 uppercase tracking-widest">
                                          Efetividade da Final
                                        </h4>
                                      </div>
                                      <span className="text-[10px] font-bold text-slate-500 bg-slate-100 px-2 py-0.5 rounded-lg">
                                        {stats.finalInsights.examEligible} convocados
                                      </span>
                                    </div>

                                    <div className="grid grid-cols-3 gap-2">
                                      <div className="bg-emerald-50/70 border border-emerald-100 rounded-2xl p-2.5">
                                        <p className="text-[10px] font-black text-emerald-700 uppercase">Recup.</p>
                                        <p className="text-lg font-black text-emerald-700 mt-0.5">
                                          {stats.finalInsights.recoveredInFinal}
                                        </p>
                                        <p className="text-[10px] font-bold text-emerald-600/80">
                                          {stats.finalInsights.recoveryRatePct}% realiz.
                                        </p>
                                      </div>

                                      <div className="bg-red-50/70 border border-red-100 rounded-2xl p-2.5">
                                        <p className="text-[10px] font-black text-red-700 uppercase">Retidos</p>
                                        <p className="text-lg font-black text-red-700 mt-0.5">
                                          {stats.finalInsights.failedInFinal}
                                        </p>
                                        <p className="text-[10px] font-bold text-red-600/80">&lt; 5,0</p>
                                      </div>

                                      <div className="bg-slate-50 border border-slate-200 rounded-2xl p-2.5">
                                        <p className="text-[10px] font-black text-slate-600 uppercase">Sem Final</p>
                                        <p className="text-lg font-black text-slate-800 mt-0.5">
                                          {stats.finalInsights.missingFinalExam}
                                        </p>
                                        <p className="text-[10px] font-bold text-slate-400">S/N</p>
                                      </div>
                                    </div>

                                    <p className="text-[10px] font-bold text-slate-500 mt-3">
                                      {(stats.councilPromCount > 0 || stats.councilPpCount > 0)
                                        ? `Deliberação do Conselho: ${stats.councilPromCount} aprov. • ${stats.councilPpCount} prog. parcial`
                                        : `Realizaram a Final: ${stats.finalInsights.examTaken} de ${stats.finalInsights.examEligible} ocorrências`}
                                    </p>
                                  </div>
                                )
                              ) : (
                                <div className="bg-white rounded-3xl p-5 border border-slate-100 shadow-sm flex flex-col justify-between">
                                  <div className="flex items-center justify-between gap-2 mb-4">
                                    <div className="flex items-center gap-2">
                                      <AlertCircle size={14} className="text-red-500" />
                                      <h4 className="text-[11px] font-black text-slate-400 uppercase tracking-widest">
                                        Raio-X do {selectedBimester}º Bimestre
                                      </h4>
                                    </div>
                                    <span className="text-[10px] font-bold text-slate-500 bg-slate-100 px-2 py-0.5 rounded-lg">
                                      {stats.bimesterInsights.launchPct}% lançado
                                    </span>
                                  </div>

                                  <div className="grid grid-cols-3 gap-2">
                                    <div className="bg-red-50/70 border border-red-100 rounded-2xl p-2.5">
                                      <p className="text-[10px] font-black text-red-700 uppercase">Notas &lt; 5,0</p>
                                      <p className="text-lg font-black text-red-700 mt-0.5">
                                        {stats.bimesterInsights.below5Count}
                                      </p>
                                      <p className="text-[10px] font-bold text-red-600/80">
                                        {stats.bimesterInsights.below5Pct}% lanç.
                                      </p>
                                    </div>

                                    <div className="bg-amber-50/70 border border-amber-100 rounded-2xl p-2.5">
                                      <p className="text-[10px] font-black text-amber-700 uppercase">Sem Nota</p>
                                      <p className="text-lg font-black text-amber-700 mt-0.5">
                                        {stats.bimesterInsights.missingCount}
                                      </p>
                                      <p className="text-[10px] font-bold text-amber-600/80">S/N</p>
                                    </div>

                                    <div className="bg-emerald-50/70 border border-emerald-100 rounded-2xl p-2.5">
                                      <p className="text-[10px] font-black text-emerald-700 uppercase">Taxa ≥ 6,0</p>
                                      <p className="text-lg font-black text-emerald-700 mt-0.5">
                                        {stats.bimesterInsights.passPct}%
                                      </p>
                                      <p className="text-[10px] font-bold text-emerald-600/80">
                                        {stats.bimesterInsights.above6Count} notas
                                      </p>
                                    </div>
                                  </div>

                                  <p className="text-[10px] font-bold text-slate-400 mt-3">
                                    {stats.bimesterInsights.launchedCount} de {stats.totalPairsAll} notas lançadas neste bimestre
                                  </p>
                                </div>
                              )}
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
                {isAnnualMode ? (() => {
                  const isFinalCouncilMode = averageMode === 'final';
                  const councilProm = isFinalCouncilMode
                    ? students.filter(s => s.status === 'deliberation' && deliberationDecisions[`${selectedClass}::${s.name}`] === 'promover').length
                    : 0;
                  const councilPp = isFinalCouncilMode
                    ? students.filter(s => s.status === 'deliberation' && deliberationDecisions[`${selectedClass}::${s.name}`] === 'prog_parcial').length
                    : 0;
                  const pendingDelib = students.filter(s => s.status === 'deliberation').length - councilProm - councilPp;
                  return (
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
                          subtitle: councilPp > 0 ? `2-3 disc. • ${councilPp} conselho` : '2 ou 3 disc.',
                          count: students.filter(s => s.status === 'partial_progression').length + councilPp,
                          borderClass: 'border-orange-100',
                          iconBgClass: 'bg-orange-50 text-orange-600',
                          labelClass: 'text-orange-600/70',
                          countClass: 'text-orange-900',
                          icon: TrendingDown
                        },
                        {
                          label: 'Deliberação',
                          subtitle: (councilProm + councilPp) > 0 ? `1 disc. • ${councilProm + councilPp} decididos` : '1 disc.',
                          count: pendingDelib,
                          borderClass: 'border-amber-100',
                          iconBgClass: 'bg-amber-50 text-amber-600',
                          labelClass: 'text-amber-600/70',
                          countClass: 'text-amber-900',
                          icon: AlertCircle
                        },
                        {
                          label: 'Promovidos',
                          subtitle: councilProm > 0 ? `0 disc. • ${councilProm} p/ conselho` : '0 disc.',
                          count: students.filter(s => s.status === 'ok').length + councilProm,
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
                  );
                })() : (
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
                                    averageMode === 'final' ? (
                                      <div className="flex flex-col gap-1.5">
                                        {decision === 'promover' ? (
                                          <>
                                            <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-50 text-emerald-700 text-[11px] font-black uppercase tracking-wider border border-emerald-200 w-fit whitespace-nowrap">
                                              <CheckCircle2 size={13} className="text-emerald-600 shrink-0" />
                                              Aprov. pelo Conselho
                                            </span>
                                            <p className="text-[10px] font-bold text-emerald-600 ml-1">
                                              1 disc. • Aprovação por deliberação
                                            </p>
                                          </>
                                        ) : decision === 'prog_parcial' ? (
                                          <>
                                            <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-orange-50 text-orange-700 text-[11px] font-black uppercase tracking-wider border border-orange-200 w-fit whitespace-nowrap">
                                              <div className="size-1.5 rounded-full bg-orange-500" />
                                              Prog. Parcial (Conselho)
                                            </span>
                                            <p className="text-[10px] font-bold text-orange-600 ml-1">
                                              1 disc. • Decisão do conselho
                                            </p>
                                          </>
                                        ) : (
                                          <>
                                            <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-amber-50 text-amber-700 text-[11px] font-black uppercase tracking-wider border border-amber-200 w-fit">
                                              <div className="size-1.5 rounded-full bg-amber-500" />
                                              Deliberação
                                            </span>
                                            <p className="text-[10px] font-bold text-amber-500 ml-1">
                                              1 disciplina{student.incompleteCount > 0 ? ` • ${student.incompleteCount} em aberto` : ''}
                                            </p>
                                          </>
                                        )}
                                        <div className="inline-flex items-center gap-1 bg-slate-100 p-0.5 rounded-lg w-fit">
                                          <button
                                            type="button"
                                            onClick={() => toggleDeliberationDecision(student.name, 'promover')}
                                            className={`px-2 py-0.5 rounded-md text-[10px] font-bold transition-all ${
                                              decision === 'promover'
                                                ? 'bg-emerald-600 text-white shadow-sm'
                                                : 'text-slate-500 hover:text-slate-800'
                                            }`}
                                          >
                                            Aprov. Conselho
                                          </button>
                                          <button
                                            type="button"
                                            onClick={() => toggleDeliberationDecision(student.name, 'prog_parcial')}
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
                                    ) : (
                                      <div className="flex flex-col gap-1">
                                        <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-amber-50 text-amber-700 text-[11px] font-black uppercase tracking-wider border border-amber-200 w-fit">
                                          <div className="size-1.5 rounded-full bg-amber-500" />
                                          Deliberação
                                        </span>
                                        <p className="text-[10px] font-bold text-amber-500 ml-1">
                                          1 disciplina{student.incompleteCount > 0 ? ` • ${student.incompleteCount} em aberto` : ''}
                                        </p>
                                      </div>
                                    )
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
                    <div className="flex flex-wrap items-center gap-2.5">
                      <h3 className="text-xl font-black text-slate-900 leading-tight">{modalStudent.name}</h3>
                      {isAnnualMode && averageMode === 'final' && modalStudent.status === 'deliberation' && (() => {
                        const modalDecision = deliberationDecisions[`${selectedClass}::${modalStudent.name}`];
                        if (modalDecision === 'promover') {
                          return (
                            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-50 text-emerald-700 border border-emerald-200 text-xs font-black">
                              <CheckCircle2 size={13} />
                              Aprovado pelo Conselho
                            </span>
                          );
                        }
                        if (modalDecision === 'prog_parcial') {
                          return (
                            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-orange-50 text-orange-700 border border-orange-200 text-xs font-black">
                              Prog. Parcial (Conselho)
                            </span>
                          );
                        }
                        return (
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-amber-50 text-amber-700 border border-amber-200 text-xs font-black">
                            Em Deliberação (1 disciplina)
                          </span>
                        );
                      })()}
                    </div>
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
                  {isAnnualMode && averageMode === 'final' && modalStudent.status === 'deliberation' && (() => {
                    const modalDecision = deliberationDecisions[`${selectedClass}::${modalStudent.name}`];
                    return (
                      <div className="flex flex-wrap items-center justify-between gap-3 bg-slate-50 border border-slate-200/80 rounded-2xl px-4 py-3">
                        <div className="text-xs font-bold text-slate-600">
                          Deliberação do Conselho Final (apenas 1 disciplina abaixo da média):
                        </div>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => toggleDeliberationDecision(modalStudent.name, 'promover')}
                            className={`px-3 py-1.5 rounded-xl text-xs font-black transition-all border ${
                              modalDecision === 'promover'
                                ? 'bg-emerald-600 text-white border-emerald-600 shadow-sm'
                                : 'bg-white text-slate-600 border-slate-200 hover:border-emerald-300 hover:text-emerald-700'
                            }`}
                          >
                            Aprovar pelo Conselho
                          </button>
                          <button
                            type="button"
                            onClick={() => toggleDeliberationDecision(modalStudent.name, 'prog_parcial')}
                            className={`px-3 py-1.5 rounded-xl text-xs font-black transition-all border ${
                              modalDecision === 'prog_parcial'
                                ? 'bg-orange-600 text-white border-orange-600 shadow-sm'
                                : 'bg-white text-slate-600 border-slate-200 hover:border-orange-300 hover:text-orange-700'
                            }`}
                          >
                            Prog. Parcial
                          </button>
                        </div>
                      </div>
                    );
                  })()}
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
