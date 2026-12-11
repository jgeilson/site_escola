import { useState, useEffect, useMemo } from 'react';
import DashboardLayout from './DashboardLayout';
import OfficialReportCard from './OfficialReportCard';
import {
  Search,
  Loader2,
  Printer,
  ChevronLeft,
  Download,
  Eye,
  FileText,
  Users,
  AlertCircle,
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import {
  ReportCardGrade,
  exportReportCardPdf,
  formatGradeDisplay,
  mergeReportCardGrades,
  parseClassDisplay,
  parseGradeNumber,
  summarizeReportCard,
} from '../utils/reportCardUtils';

interface StaffReportCardsViewProps {
  role: 'gestao' | 'docente' | 'secretaria';
  title: string;
  subtitle: string;
}

export default function StaffReportCardsView({
  role,
  title,
  subtitle,
}: StaffReportCardsViewProps) {
  const [classes, setClasses] = useState<string[]>([]);
  const [selectedClass, setSelectedClass] = useState('');
  const [students, setStudents] = useState<any[]>([]);
  const [studentSearch, setStudentSearch] = useState('');
  const [selectedStudent, setSelectedStudent] = useState<any>(null);
  const [studentGrades, setStudentGrades] = useState<ReportCardGrade[]>([]);
  const [loading, setLoading] = useState(false);
  const [gradesLoading, setGradesLoading] = useState(false);
  const [gradesError, setGradesError] = useState('');
  const [viewMode, setViewMode] = useState<'official' | 'summary'>('official');
  const [isGeneratingPdf, setIsGeneratingPdf] = useState(false);

  useEffect(() => {
    const fetchClasses = async () => {
      try {
        const response = await fetch('/api/management/classes');
        if (response.ok) {
          const data = await response.json();
          setClasses(Array.isArray(data) ? data : []);
        }
      } catch (error) {
        console.error('Error fetching classes:', error);
      }
    };
    fetchClasses();
  }, []);

  const fetchStudents = async (className: string) => {
    setLoading(true);
    try {
      const response = await fetch(`/api/management/students?className=${encodeURIComponent(className)}`);
      if (response.ok) {
        const data = await response.json();
        setStudents(Array.isArray(data) ? data : []);
      }
    } catch (error) {
      console.error('Error fetching students:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleClassChange = (className: string) => {
    setSelectedClass(className);
    setSelectedStudent(null);
    setStudentGrades([]);
    setGradesError('');
    setStudentSearch('');
    setStudents([]);
    if (className) {
      fetchStudents(className);
    }
  };

  const filteredStudents = useMemo(() => {
    const term = studentSearch.trim().toLowerCase();
    if (!term) return students;
    return students.filter((s) => (s.name || '').toLowerCase().includes(term));
  }, [students, studentSearch]);

  const fetchStudentGrades = async (studentName: string) => {
    if (!studentName) return;
    const student = students.find((s) => s.name === studentName);
    if (!student) return;

    setGradesLoading(true);
    setGradesError('');
    setSelectedStudent(student);
    try {
      const classParam = student.class || selectedClass;
      const url = `/api/student/grades/${encodeURIComponent(student.name)}${
        classParam ? `?className=${encodeURIComponent(classParam)}` : ''
      }`;
      const response = await fetch(url);

      if (!response.ok) {
        throw new Error(`Falha ao buscar notas (${response.status})`);
      }

      const contentType = response.headers.get('content-type');
      if (!contentType || !contentType.includes('application/json')) {
        throw new Error('O servidor retornou uma resposta inválida.');
      }

      const data = await response.json();
      setStudentGrades(mergeReportCardGrades(data));
    } catch (err: any) {
      console.error('Error fetching grades:', err);
      setGradesError(err?.message || 'Erro ao carregar notas do estudante.');
      setStudentGrades(mergeReportCardGrades([]));
    } finally {
      setGradesLoading(false);
    }
  };

  const handlePrint = () => {
    window.print();
  };

  const classInfo = useMemo(() => {
    const classStr = selectedStudent?.class || selectedClass || '';
    return parseClassDisplay(classStr);
  }, [selectedStudent, selectedClass]);

  const summary = useMemo(() => summarizeReportCard(studentGrades), [studentGrades]);

  const handleDownloadPdf = () => {
    if (!selectedStudent || isGeneratingPdf) return;
    setIsGeneratingPdf(true);
    try {
      exportReportCardPdf({
        studentName: selectedStudent.name,
        grade: classInfo.displayGrade,
        classGroup: classInfo.displayClass,
        grades: studentGrades,
      });
    } catch (err) {
      console.error('Erro ao gerar PDF:', err);
      setGradesError('Não foi possível gerar o PDF do boletim.');
    } finally {
      setIsGeneratingPdf(false);
    }
  };

  const getStatusBadgeClass = (status: string) => {
    const s = (status || '').toUpperCase();
    if (s === 'APROVADO') return 'bg-emerald-100 text-emerald-700';
    if (s === 'REPROVADO') return 'bg-red-100 text-red-700';
    if (s === 'AVAL. FINAL') return 'bg-amber-100 text-amber-700';
    return 'bg-blue-100 text-blue-700';
  };

  const toneStyles: Record<string, string> = {
    emerald: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    amber: 'bg-amber-50 text-amber-700 border-amber-200',
    red: 'bg-red-50 text-red-700 border-red-200',
    blue: 'bg-blue-50 text-blue-700 border-blue-200',
    slate: 'bg-slate-50 text-slate-600 border-slate-200',
  };

  return (
    <DashboardLayout role={role}>
      <div className="mb-8 print:hidden">
        <h1 className="text-3xl font-black text-slate-900 tracking-tight">{title}</h1>
        <p className="text-slate-500 text-sm">{subtitle}</p>
      </div>

      <AnimatePresence mode="wait">
        {!selectedStudent ? (
          <motion.div
            key="search"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
            className="space-y-6 print:hidden"
          >
            <div className="bg-white p-6 md:p-8 rounded-3xl border border-slate-100 shadow-sm space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <h2 className="text-xl font-bold text-slate-900">Selecionar Estudante</h2>
                {selectedClass && !loading && (
                  <span className="text-xs font-bold text-slate-500 flex items-center gap-1.5">
                    <Users size={14} />
                    {students.length} estudante(s) ativo(s) em {selectedClass}
                  </span>
                )}
              </div>

              <div className="grid md:grid-cols-2 gap-6">
                <div className="space-y-2">
                  <label className="text-xs font-black text-slate-400 uppercase tracking-widest px-1">
                    Turma
                  </label>
                  <select
                    value={selectedClass}
                    onChange={(e) => handleClassChange(e.target.value)}
                    className="w-full px-5 py-4 bg-slate-50 border border-slate-200/60 rounded-2xl text-slate-900 font-bold focus:ring-2 focus:ring-primary/20 outline-none transition-all cursor-pointer"
                  >
                    <option value="">Selecione a turma</option>
                    {classes.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-2">
                  <label className="text-xs font-black text-slate-400 uppercase tracking-widest px-1">
                    Aluno
                  </label>
                  <div className="relative">
                    <select
                      value=""
                      disabled={!selectedClass || loading}
                      onChange={(e) => fetchStudentGrades(e.target.value)}
                      className="w-full px-5 py-4 bg-slate-50 border border-slate-200/60 rounded-2xl text-slate-900 font-bold focus:ring-2 focus:ring-primary/20 outline-none transition-all cursor-pointer disabled:opacity-50"
                    >
                      <option value="">
                        {loading ? 'Carregando alunos...' : 'Selecione o aluno'}
                      </option>
                      {students.map((s, idx) => (
                        <option key={`${s.id}-${idx}`} value={s.name}>
                          {s.name}
                        </option>
                      ))}
                    </select>
                    {loading && (
                      <div className="absolute right-4 top-1/2 -translate-y-1/2">
                        <Loader2 className="animate-spin text-primary" size={20} />
                      </div>
                    )}
                  </div>
                </div>
              </div>

              {selectedClass && !loading && students.length > 0 && (
                <div className="pt-4 border-t border-slate-100 space-y-4">
                  <div className="relative">
                    <Search
                      size={18}
                      className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400"
                    />
                    <input
                      type="text"
                      value={studentSearch}
                      onChange={(e) => setStudentSearch(e.target.value)}
                      placeholder="Filtrar estudante da turma pelo nome..."
                      className="w-full pl-11 pr-4 py-3 bg-slate-50 border border-slate-200/60 rounded-xl text-sm font-medium text-slate-900 placeholder:text-slate-400 focus:ring-2 focus:ring-primary/20 outline-none"
                    />
                  </div>

                  <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-2.5 max-h-[340px] overflow-y-auto pr-1">
                    {filteredStudents.map((student, idx) => (
                      <button
                        key={`${student.id}-${idx}`}
                        type="button"
                        onClick={() => fetchStudentGrades(student.name)}
                        className="text-left p-3.5 rounded-xl border border-slate-100 bg-slate-50/70 hover:bg-white hover:border-slate-300 hover:shadow-sm transition-all flex items-center justify-between gap-2 group"
                      >
                        <span className="text-sm font-bold text-slate-800 group-hover:text-slate-950 truncate">
                          {student.name}
                        </span>
                        <FileText
                          size={16}
                          className="text-slate-300 group-hover:text-primary shrink-0 transition-colors"
                        />
                      </button>
                    ))}
                    {filteredStudents.length === 0 && (
                      <p className="col-span-full text-sm text-slate-400 text-center py-4">
                        Nenhum estudante encontrado com "{studentSearch}".
                      </p>
                    )}
                  </div>
                </div>
              )}
            </div>
          </motion.div>
        ) : (
          <motion.div
            key="report"
            initial={{ opacity: 0, scale: 0.98 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.98 }}
            className="space-y-6"
          >
            <div className="flex flex-wrap justify-between items-center gap-3 print:hidden">
              <button
                onClick={() => setSelectedStudent(null)}
                className="flex items-center gap-2 text-slate-500 hover:text-slate-900 font-bold transition-colors text-sm"
              >
                <ChevronLeft size={20} />
                Voltar para busca
              </button>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  onClick={() => setViewMode(viewMode === 'official' ? 'summary' : 'official')}
                  className="flex items-center gap-2 bg-white border border-slate-200 text-slate-800 px-4 py-2.5 rounded-xl font-bold text-sm hover:bg-slate-50 transition-all shadow-sm"
                >
                  <Eye size={18} />
                  {viewMode === 'official' ? 'Visão Analítica' : 'Modelo Oficial'}
                </button>
                <button
                  onClick={handleDownloadPdf}
                  disabled={gradesLoading || isGeneratingPdf}
                  className="flex items-center gap-2 bg-white border border-slate-200 text-slate-800 px-4 py-2.5 rounded-xl font-bold text-sm hover:bg-slate-50 transition-all shadow-sm disabled:opacity-50"
                >
                  {isGeneratingPdf ? (
                    <Loader2 className="animate-spin" size={18} />
                  ) : (
                    <Download size={18} />
                  )}
                  Salvar PDF
                </button>
                <button
                  onClick={handlePrint}
                  disabled={gradesLoading}
                  className="flex items-center gap-2 bg-slate-900 text-white px-5 py-2.5 rounded-xl font-bold text-sm hover:bg-primary transition-all shadow-lg shadow-slate-900/10 disabled:opacity-50"
                >
                  <Printer size={18} />
                  Imprimir Boletim
                </button>
              </div>
            </div>

            {gradesError && (
              <div className="bg-red-50 border border-red-200 text-red-700 p-4 rounded-2xl flex items-center gap-3 text-sm font-bold print:hidden">
                <AlertCircle size={18} />
                {gradesError}
              </div>
            )}

            {gradesLoading ? (
              <div className="flex flex-col items-center justify-center py-20">
                <Loader2 className="animate-spin text-primary mb-4" size={48} />
                <p className="text-slate-500 font-bold text-sm">Gerando boletim oficial...</p>
              </div>
            ) : (
              <>
                {/* Resumo Rápido (não sai na impressão) */}
                <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 print:hidden">
                  <div className="bg-white p-4 rounded-2xl border border-slate-100 shadow-sm">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                      Média Geral
                    </p>
                    <p className="text-2xl font-black text-slate-900 mt-1">
                      {summary.overallAverage !== null
                        ? summary.overallAverage.toFixed(1).replace('.', ',')
                        : '-'}
                    </p>
                  </div>
                  <div className="bg-white p-4 rounded-2xl border border-slate-100 shadow-sm">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                      Aprovadas
                    </p>
                    <p className="text-2xl font-black text-emerald-600 mt-1">
                      {summary.approvedCount}
                    </p>
                  </div>
                  <div className="bg-white p-4 rounded-2xl border border-slate-100 shadow-sm">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                      Aval. Final
                    </p>
                    <p className="text-2xl font-black text-amber-600 mt-1">
                      {summary.finalExamCount}
                    </p>
                  </div>
                  <div className="bg-white p-4 rounded-2xl border border-slate-100 shadow-sm">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                      Reprovadas
                    </p>
                    <p className="text-2xl font-black text-red-600 mt-1">
                      {summary.failedCount}
                    </p>
                  </div>
                  <div
                    className={`p-4 rounded-2xl border shadow-sm col-span-2 sm:col-span-1 flex flex-col justify-center ${
                      toneStyles[summary.overallTone]
                    }`}
                  >
                    <p className="text-[11px] font-bold uppercase tracking-wider opacity-75">
                      Resultado
                    </p>
                    <p className="text-sm font-black mt-1 leading-tight">{summary.overallLabel}</p>
                  </div>
                </div>

                {viewMode === 'official' ? (
                  <div className="animate-in fade-in duration-300">
                    <OfficialReportCard
                      studentName={selectedStudent.name}
                      grade={classInfo.displayGrade}
                      classGroup={classInfo.displayClass}
                      grades={studentGrades}
                    />
                  </div>
                ) : (
                  <>
                    <div className="bg-white rounded-3xl border border-slate-100 shadow-sm overflow-hidden print:hidden">
                      <div className="bg-slate-900 text-white p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                        <div>
                          <h3 className="text-xl font-black">{selectedStudent.name}</h3>
                          <p className="text-slate-400 text-sm">
                            Turma: {selectedStudent.class || selectedClass}
                          </p>
                        </div>
                        <span className="text-xs font-bold uppercase tracking-wider text-slate-300">
                          {summary.withGradesCount} de {summary.totalSubjects} disciplinas com notas
                        </span>
                      </div>

                      <div className="overflow-x-auto">
                        <table className="w-full text-left border-collapse">
                          <thead>
                            <tr className="bg-slate-50 border-b border-slate-100 text-[10px] md:text-xs uppercase tracking-wider text-slate-500 font-black">
                              <th className="p-3 md:p-4 min-w-[150px]">Disciplina</th>
                              <th className="p-3 md:p-4 text-center">1º Bim</th>
                              <th className="p-3 md:p-4 text-center">2º Bim</th>
                              <th className="p-3 md:p-4 text-center">3º Bim</th>
                              <th className="p-3 md:p-4 text-center">4º Bim</th>
                              <th className="p-3 md:p-4 text-center text-slate-800">Média Anual</th>
                              <th className="p-3 md:p-4 text-center text-amber-700">Nota da Final</th>
                              <th className="p-3 md:p-4 text-center text-slate-900">Média Final</th>
                              <th className="p-3 md:p-4 text-center">Situação</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-50 text-sm">
                            {studentGrades.map((g, idx) => {
                              const b1 = parseGradeNumber(g.b1);
                              const b2 = parseGradeNumber(g.b2);
                              const b3 = parseGradeNumber(g.b3);
                              const b4 = parseGradeNumber(g.b4);
                              const avg = parseGradeNumber(g.average);
                              const finalExam = parseGradeNumber(g.finalExam);
                              const finalAvg = parseGradeNumber(g.finalAverage);
                              const statusText = (g.status || 'CURSANDO').toUpperCase();

                              return (
                                <tr key={idx} className="hover:bg-slate-50/60 transition-colors">
                                  <td className="p-3 md:p-4 font-bold text-slate-900">{g.subject}</td>
                                  <td className={`p-3 md:p-4 text-center font-medium ${!isNaN(b1) && b1 < 6 ? 'text-red-600' : 'text-slate-600'}`}>
                                    {formatGradeDisplay(g.b1)}
                                  </td>
                                  <td className={`p-3 md:p-4 text-center font-medium ${!isNaN(b2) && b2 < 6 ? 'text-red-600' : 'text-slate-600'}`}>
                                    {formatGradeDisplay(g.b2)}
                                  </td>
                                  <td className={`p-3 md:p-4 text-center font-medium ${!isNaN(b3) && b3 < 6 ? 'text-red-600' : 'text-slate-600'}`}>
                                    {formatGradeDisplay(g.b3)}
                                  </td>
                                  <td className={`p-3 md:p-4 text-center font-medium ${!isNaN(b4) && b4 < 6 ? 'text-red-600' : 'text-slate-600'}`}>
                                    {formatGradeDisplay(g.b4)}
                                  </td>
                                  <td className={`p-3 md:p-4 text-center font-black bg-slate-50/70 ${!isNaN(avg) && avg < 6 ? 'text-red-600' : 'text-slate-900'}`}>
                                    {formatGradeDisplay(g.average)}
                                  </td>
                                  <td className="p-3 md:p-4 text-center font-bold text-amber-700">
                                    {formatGradeDisplay(g.finalExam)}
                                  </td>
                                  <td className={`p-3 md:p-4 text-center font-black bg-slate-50/70 ${!isNaN(finalAvg) ? (finalAvg >= 5 ? 'text-emerald-700' : 'text-red-600') : 'text-slate-400'}`}>
                                    {formatGradeDisplay(g.finalAverage)}
                                  </td>
                                  <td className="p-3 md:p-4 text-center">
                                    <span className={`inline-block px-2.5 py-1 text-[10px] font-black rounded-md uppercase ${getStatusBadgeClass(statusText)}`}>
                                      {statusText}
                                    </span>
                                  </td>
                                </tr>
                              );
                            })}
                          </tbody>
                        </table>
                      </div>
                    </div>

                    {/* Versão oficial oculta apenas para impressão quando estiver na Visão Analítica */}
                    <div className="hidden print:block">
                      <OfficialReportCard
                        studentName={selectedStudent.name}
                        grade={classInfo.displayGrade}
                        classGroup={classInfo.displayClass}
                        grades={studentGrades}
                      />
                    </div>
                  </>
                )}
              </>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </DashboardLayout>
  );
}
