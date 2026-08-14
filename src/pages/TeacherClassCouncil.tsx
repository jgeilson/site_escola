import { useState, useEffect } from 'react';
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
  average: number;
}

interface StudentCouncilData {
  name: string;
  grades: SubjectGrade[];
  criticalCount: number;
  status: 'critical' | 'warning' | 'ok' | 'infrequente';
}

export default function TeacherClassCouncil() {
  const [classes, setClasses] = useState<string[]>([]);
  const [selectedClass, setSelectedClass] = useState<string>('');
  const [students, setStudents] = useState<StudentCouncilData[]>([]);
  const [loading, setLoading] = useState(false);
  const [studentsLoading, setStudentsLoading] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [filterStatus, setFilterStatus] = useState<'all' | 'critical' | 'warning' | 'ok' | 'infrequente' | 'missing'>('all');
  const [gradeFilter, setGradeFilter] = useState<'all' | 'low' | 'missing'>('all');
  const [filterSubject, setFilterSubject] = useState<string | null>(null);
  const [selectedBimester, setSelectedBimester] = useState<'all' | '1' | '2' | '3' | '4'>('all');
  const [showStats, setShowStats] = useState(false);

  const checkIsMissing = (g: SubjectGrade, bim: string) => {
    if (bim === 'all') {
      return g.average === undefined || g.average === null || g.average < 0;
    }
    const raw = g[`b${bim}` as keyof SubjectGrade];
    return raw === '-' || raw === null || raw === undefined || raw === '' || isNaN(parseFloat((raw || '').toString().replace(',', '.')));
  };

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
        let val = NaN;
        if (selectedBimester === 'all') {
          val = g.average;
        } else {
          const raw = g[`b${selectedBimester}` as keyof SubjectGrade];
          if (raw !== '-' && raw !== null && raw !== undefined) {
             val = parseFloat(raw.toString().replace(',', '.'));
          }
        }
        
        if (!isNaN(val) && val >= 0) {
          totalGradesSum += val;
          totalGradesCount++;

          const area = getAreaForSubject(g.subject);
          if (areaGrades[area]) {
            areaGrades[area].sum += val;
            areaGrades[area].count++;
          }

          if (val < 6) {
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

  useEffect(() => {
    if (selectedClass) {
      applyFiltersAndStatus();
    }
  }, [selectedBimester]);

  const applyFiltersAndStatus = () => {
    setStudents(prev => prev.map(s => {
      let criticalCount = 0;
      
      if (selectedBimester === 'all') {
        criticalCount = s.grades.filter((g: any) => g.average >= 0 && g.average < 6).length;
      } else {
        const bKey = `b${selectedBimester}` as keyof SubjectGrade;
        criticalCount = s.grades.filter((g: any) => {
          const raw = g[bKey];
          if (raw === '-' || raw === null || raw === undefined) return false;
          const val = parseFloat(raw.toString().replace(',', '.'));
          return !isNaN(val) && val < 6;
        }).length;
      }

      let status: 'critical' | 'warning' | 'ok' | 'infrequente' = 'ok';
      
      // Check if student has ANY valid grade (average >= 0)
      const hasAnyGrade = s.grades.some((g: any) => g.average >= 0);
      
      if (!hasAnyGrade) {
        status = 'infrequente';
      } else if (criticalCount >= 3) {
        status = 'critical';
      } else if (criticalCount > 0) {
        status = 'warning';
      }
      
      return { ...s, criticalCount, status };
    }));
  };

  const fetchClasses = async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/management/classes');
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
      
      const processedStudents = data.map((s: any) => {
        let criticalCount = 0;
        if (selectedBimester === 'all') {
          criticalCount = s.grades.filter((g: any) => g.average >= 0 && g.average < 6).length;
        } else {
          const bKey = `b${selectedBimester}` as keyof SubjectGrade;
          criticalCount = s.grades.filter((g: any) => {
            const raw = g[bKey];
            if (raw === '-' || raw === null || raw === undefined) return false;
            const val = parseFloat(raw.toString().replace(',', '.'));
            return !isNaN(val) && val < 6;
          }).length;
        }

        let status: 'critical' | 'warning' | 'ok' | 'infrequente' = 'ok';
        
        // Check if student has ANY valid grade
        const hasAnyGrade = s.grades.some((g: any) => g.average >= 0);
        
        if (!hasAnyGrade) {
          status = 'infrequente';
        } else if (criticalCount >= 3) {
          status = 'critical';
        } else if (criticalCount > 0) {
          status = 'warning';
        }
        
        return {
          ...s,
          criticalCount,
          status
        };
      });

      setStudents(processedStudents);
    } catch (err) {
      console.error('Error fetching class grades:', err);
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

    const doc = new jsPDF();
    const now = new Date().toLocaleDateString('pt-BR');

    doc.setFontSize(20);
    doc.setTextColor(30, 41, 59);
    doc.text('Ata de Conselho de Classe', 14, 22);
    
    doc.setFontSize(12);
    doc.setTextColor(100, 116, 139);
    doc.text(`Turma: ${selectedClass} | Bimestre: ${selectedBimester === 'all' ? 'Todos (Média)' : selectedBimester + 'º Bim'}`, 14, 32);
    doc.text(`Data: ${now}`, 14, 38);

    const tableData = students
      .filter(s => filterStatus === 'all' || s.status === filterStatus)
      .map(s => {
        const criticalSubjects = selectedBimester === 'all' 
          ? s.grades.filter(g => g.average >= 0 && g.average < 6).map(g => g.subject)
          : s.grades.filter(g => {
              const bKey = `b${selectedBimester}` as keyof SubjectGrade;
              const raw = g[bKey];
              if (raw === '-' || raw === null || raw === undefined) return false;
              const val = parseFloat(raw.toString().replace(',', '.'));
              return !isNaN(val) && val < 6;
            }).map(g => g.subject);

        return [
          s.name,
          s.criticalCount.toString(),
          s.status === 'critical' ? 'CRÍTICO' : 
          s.status === 'warning' ? 'ATENÇÃO' : 
          s.status === 'infrequente' ? 'INFREQUENTE' : 'REGULAR',
          criticalSubjects.join(', ') || '-'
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
          if (data.cell.text[0] === 'CRÍTICO') data.cell.styles.textColor = [239, 68, 68];
          if (data.cell.text[0] === 'ATENÇÃO') data.cell.styles.textColor = [245, 158, 11];
          if (data.cell.text[0] === 'REGULAR') data.cell.styles.textColor = [16, 185, 129];
          if (data.cell.text[0] === 'INFREQUENTE') data.cell.styles.textColor = [100, 116, 139];
          data.cell.styles.fontStyle = 'bold';
        }
      }
    });

    doc.save(`Conselho_${selectedClass}_Bim${selectedBimester}.pdf`);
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
      (gradeFilter === 'low' && s.grades.some(g => {
        if (checkIsMissing(g, selectedBimester)) return false;
        const raw = selectedBimester === 'all' ? g.average.toFixed(1) : (g[`b${selectedBimester}` as keyof SubjectGrade] || '0').toString();
        const val = parseFloat(raw.replace(',', '.'));
        return !isNaN(val) && val < 6;
      }));
    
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
                      <div className="flex items-center bg-white border border-slate-200 rounded-xl p-1">
                        {(['all', 'critical', 'warning', 'ok', 'infrequente'] as const).map((status) => (
                          <button
                            key={status}
                            onClick={() => setFilterStatus(status)}
                            className={`px-3 py-1.5 rounded-lg text-xs font-bold capitalize transition-all ${
                              filterStatus === status 
                                ? 'bg-slate-100 text-slate-900' 
                                : 'text-slate-400 hover:text-slate-600'
                            }`}
                          >
                            {status === 'all' ? 'Tudo' : 
                             status === 'critical' ? 'Crítico' : 
                             status === 'warning' ? 'Atenção' : 
                             status === 'infrequente' ? 'Infrequente' : 'Regular'}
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
                      Exportar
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
  
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-2 border border-slate-100 rounded-2xl shadow-sm relative z-20">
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
                <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                  {[
                    { label: 'Críticos', count: students.filter(s => s.status === 'critical').length, color: 'red', icon: AlertTriangle },
                    { label: 'Atenção', count: students.filter(s => s.status === 'warning').length, color: 'amber', icon: TrendingDown },
                    { label: 'Regulares', count: students.filter(s => s.status === 'ok').length, color: 'emerald', icon: CheckCircle2 },
                    { label: 'Infrequentes', count: students.filter(s => s.status === 'infrequente').length, color: 'slate', icon: Users },
                  ].map((item) => (
                    <div key={item.label} className={`bg-white border-2 border-${item.color}-100 p-4 rounded-3xl flex items-center gap-4 shadow-sm hover:shadow-md transition-shadow`}>
                      <div className={`size-10 rounded-2xl bg-${item.color}-50 text-${item.color}-600 flex items-center justify-center`}>
                        <item.icon size={20} />
                      </div>
                      <div>
                        <p className={`text-[10px] font-black text-${item.color}-600/70 uppercase tracking-widest`}>{item.label}</p>
                        <h4 className={`text-2xl font-black text-${item.color}-900`}>{item.count}</h4>
                      </div>
                    </div>
                  ))}
                </div>

                {/* Table */}
                <div className="bg-white rounded-3xl border border-slate-100 shadow-xl shadow-slate-200/20 overflow-hidden">
                  <div className="overflow-x-auto">
                    <table className="w-full text-left">
                      <thead>
                        <tr className="bg-slate-50/80 backdrop-blur-md sticky top-0 z-10 text-slate-400 text-xs font-black uppercase tracking-wider border-b border-slate-100">
                          <th className="px-5 py-4.5 w-56 lg:w-64">Aluno</th>
                          <th className="px-4 py-4.5 w-36 lg:w-40">Situação</th>
                          <th className="px-5 py-4.5">
                            {gradeFilter === 'missing' 
                              ? 'Disciplinas com Nota Pendente (S/N)'
                              : gradeFilter === 'low'
                              ? 'Disciplinas Abaixo da Média (< 6.0)'
                              : (selectedBimester === 'all' ? 'Todas as Disciplinas (Média)' : `Todas as Disciplinas (${selectedBimester}º BIM)`)
                            }
                          </th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-50">
                        {filteredStudents.length > 0 ? (
                          filteredStudents.map((student, idx) => {
                            const studentMissingCount = student.grades.filter(g => checkIsMissing(g, selectedBimester)).length;

                            return (
                              <tr key={idx} className="group hover:bg-slate-50/80 transition-all duration-200">
                                <td className="px-5 py-4 align-middle">
                                  <p className="font-black text-slate-800 text-[15px] group-hover:text-primary transition-colors leading-snug">{student.name}</p>
                                </td>
                                <td className="px-4 py-4 align-middle">
                                  {student.status === 'critical' ? (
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
                                      Regular
                                    </span>
                                  )}
                                </td>
                                <td className="px-4 py-4 align-middle">
                                  <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2.5 w-full">
                                     {student.grades.filter(g => {
                                       if (filterSubject && g.subject !== filterSubject) return false;
                                       const isMissing = checkIsMissing(g, selectedBimester);
                                       
                                       if (gradeFilter === 'missing') return isMissing;
                                       if (gradeFilter === 'low') {
                                         if (isMissing) return false;
                                         const raw = selectedBimester === 'all' ? g.average.toFixed(1) : (g[`b${selectedBimester}` as keyof SubjectGrade] || '0').toString();
                                         const val = parseFloat(raw.replace(',', '.'));
                                         return !isNaN(val) && val < 6;
                                       }

                                       if (filterStatus === 'all') return true;
                                       if (filterStatus === 'critical' || filterStatus === 'warning') {
                                         if (isMissing) return true;
                                         const raw = selectedBimester === 'all' ? g.average.toFixed(1) : (g[`b${selectedBimester}` as keyof SubjectGrade] || '0').toString();
                                         const val = parseFloat(raw.replace(',', '.'));
                                         return !isNaN(val) && val < 6;
                                       }
                                       return true;
                                     }).map((g, i) => {
                                       const isMissing = checkIsMissing(g, selectedBimester);

                                       if (isMissing) {
                                         return (
                                           <motion.div 
                                             whileHover={{ scale: 1.02 }}
                                             key={i} 
                                             title={`Sem lançamento de nota em ${g.subject}`}
                                             className="flex items-center justify-between gap-2 px-3 py-2 bg-slate-900 hover:bg-black text-slate-100 rounded-xl border border-slate-800 shadow-sm transition-colors cursor-default"
                                           >
                                             <span className="font-extrabold text-[13px] text-slate-200 whitespace-nowrap tracking-wide" title={g.subject}>{g.subject}</span>
                                             <span className="bg-amber-400 text-slate-950 px-2 py-0.5 rounded-lg text-xs font-black shrink-0">
                                               S/N
                                             </span>
                                           </motion.div>
                                         );
                                       }

                                       const displayedGrade = selectedBimester === 'all' 
                                         ? g.average.toFixed(1) 
                                         : (g[`b${selectedBimester}` as keyof SubjectGrade] || '0').toString().replace('.', ',');
                                       
                                       const valStr = displayedGrade.replace(',', '.');
                                       const val = parseFloat(valStr);
                                       const isRed = !isNaN(val) && val < 5;
                                       const isYellow = !isNaN(val) && val >= 5 && val < 6;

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
                                           className={`flex items-center justify-between gap-2 px-3 py-2 ${pillBg} ${pillText} rounded-xl border ${pillBorder} shadow-sm transition-colors cursor-default`}
                                         >
                                           <span className="font-extrabold text-[13px] whitespace-nowrap tracking-wide" title={g.subject}>{g.subject}</span>
                                           <span className={`${badgeBg} text-white px-2 py-0.5 rounded-lg text-xs font-black shrink-0`}>
                                             {displayedGrade}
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
    </DashboardLayout>
  );
}
