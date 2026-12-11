import { useState, useEffect, useMemo } from 'react';
import DashboardLayout from '../components/DashboardLayout';
import { Download, Loader2, Eye, Printer, Award, Calculator, AlertTriangle } from 'lucide-react';
import OfficialReportCard from '../components/OfficialReportCard';
import {
  ReportCardGrade,
  exportReportCardPdf,
  formatGradeDisplay,
  mergeReportCardGrades,
  parseClassDisplay,
  parseGradeNumber,
  summarizeReportCard,
} from '../utils/reportCardUtils';

export default function StudentReportCard() {
  const [grades, setGrades] = useState<ReportCardGrade[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [showOfficial, setShowOfficial] = useState(false);
  const [user, setUser] = useState<any>(null);
  const [isGeneratingPdf, setIsGeneratingPdf] = useState(false);

  useEffect(() => {
    const fetchGrades = async () => {
      try {
        const userStr = sessionStorage.getItem('user');
        if (!userStr) return;
        const userData = JSON.parse(userStr);
        setUser(userData);

        const query = userData.meta
          ? `?className=${encodeURIComponent(userData.meta)}`
          : '';
        const response = await fetch(
          `/api/student/grades/${encodeURIComponent(userData.username)}${query}`
        );

        if (!response.ok) {
          const text = await response.text();
          console.error('Server error response:', text);
          throw new Error(`Falha ao buscar notas: ${response.status}`);
        }

        const contentType = response.headers.get('content-type');
        if (!contentType || !contentType.includes('application/json')) {
          const text = await response.text();
          console.error('Non-JSON response received:', text);
          throw new Error('O servidor retornou uma resposta inválida (não JSON)');
        }

        const data = await response.json();
        setGrades(mergeReportCardGrades(data));
      } catch (err: any) {
        setError(err.message);
      } finally {
        setLoading(false);
      }
    };

    fetchGrades();
  }, []);

  const classInfo = useMemo(() => parseClassDisplay(user?.meta || ''), [user]);
  const summary = useMemo(() => summarizeReportCard(grades), [grades]);
  const currentYear = new Date().getFullYear();

  const handlePrint = () => {
    window.print();
  };

  const handleDownloadPdf = () => {
    if (isGeneratingPdf) return;
    setIsGeneratingPdf(true);
    try {
      exportReportCardPdf({
        studentName: user?.name || 'Estudante',
        grade: classInfo.displayGrade,
        classGroup: classInfo.displayClass,
        grades,
      });
    } catch (err) {
      console.error('Erro ao gerar PDF:', err);
      setError('Não foi possível gerar o PDF do boletim.');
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

  if (loading) {
    return (
      <DashboardLayout role="estudante">
        <div className="flex items-center justify-center h-64">
          <Loader2 className="animate-spin text-primary" size={48} />
        </div>
      </DashboardLayout>
    );
  }

  return (
    <DashboardLayout role="estudante">
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 mb-8 print:hidden">
        <div>
          <h1 className="text-3xl font-black text-slate-900">Boletim Escolar</h1>
          <p className="text-slate-500">
            Acompanhamento de notas do ano letivo {currentYear}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            onClick={() => setShowOfficial(!showOfficial)}
            className="flex items-center gap-2 bg-white border border-slate-200 text-slate-900 px-5 py-3 rounded-xl font-bold hover:bg-slate-50 transition-all shadow-sm text-sm"
          >
            <Eye size={18} />
            {showOfficial ? 'Ver Resumo' : 'Ver Modelo Oficial'}
          </button>
          <button
            onClick={handleDownloadPdf}
            disabled={isGeneratingPdf}
            className="flex items-center gap-2 bg-white border border-slate-200 text-slate-900 px-5 py-3 rounded-xl font-bold hover:bg-slate-50 transition-all shadow-sm text-sm disabled:opacity-50"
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
            className="flex items-center gap-2 bg-slate-900 text-white px-5 py-3 rounded-xl font-bold hover:bg-primary transition-all shadow-lg shadow-slate-900/10 text-sm"
          >
            <Printer size={18} />
            Imprimir
          </button>
        </div>
      </div>

      {error && (
        <div className="bg-red-50 text-red-600 p-4 rounded-xl mb-6 font-bold print:hidden">
          {error}
        </div>
      )}

      {showOfficial ? (
        <div className="animate-in fade-in duration-500">
          <OfficialReportCard
            studentName={user?.name || 'Estudante'}
            grade={classInfo.displayGrade}
            classGroup={classInfo.displayClass}
            grades={grades}
          />
        </div>
      ) : (
        <div className="animate-in slide-in-from-bottom-4 duration-500 space-y-8">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 print:hidden">
            <div className="bg-white p-6 rounded-3xl border border-slate-100 shadow-sm flex items-center gap-4">
              <div className="size-12 rounded-2xl bg-blue-50 text-blue-600 flex items-center justify-center shrink-0">
                <Calculator size={22} />
              </div>
              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-slate-400">
                  Média Geral
                </p>
                <p className="text-2xl font-black text-slate-900">
                  {summary.overallAverage !== null
                    ? summary.overallAverage.toFixed(1).replace('.', ',')
                    : '-'}
                </p>
              </div>
            </div>

            <div className="bg-white p-6 rounded-3xl border border-slate-100 shadow-sm flex items-center gap-4">
              <div className="size-12 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0">
                <Award size={22} />
              </div>
              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-slate-400">
                  Disciplinas Aprovadas
                </p>
                <p className="text-2xl font-black text-emerald-600">
                  {summary.approvedCount}{' '}
                  <span className="text-sm font-bold text-slate-400">
                    de {summary.totalSubjects}
                  </span>
                </p>
              </div>
            </div>

            <div className="bg-white p-6 rounded-3xl border border-slate-100 shadow-sm flex items-center gap-4">
              <div className="size-12 rounded-2xl bg-amber-50 text-amber-600 flex items-center justify-center shrink-0">
                <AlertTriangle size={22} />
              </div>
              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-slate-400">
                  Situação Atual
                </p>
                <p className="text-lg font-black text-slate-900">{summary.overallLabel}</p>
                {summary.finalExamCount > 0 && (
                  <p className="text-xs text-amber-700 font-medium">
                    Final: (Média Anual × 0,6 + Nota × 0,4) ≥ 5,0
                  </p>
                )}
              </div>
            </div>
          </div>

          <div className="bg-white rounded-3xl border border-slate-100 shadow-sm overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-slate-50 text-slate-500 text-[10px] font-black uppercase tracking-widest border-b border-slate-100">
                    <th className="px-5 py-4 min-w-[150px]">Disciplina</th>
                    <th className="px-4 py-4 text-center">1º Bim</th>
                    <th className="px-4 py-4 text-center">2º Bim</th>
                    <th className="px-4 py-4 text-center">3º Bim</th>
                    <th className="px-4 py-4 text-center">4º Bim</th>
                    <th className="px-4 py-4 text-center text-slate-700">Média Anual</th>
                    <th className="px-4 py-4 text-center text-amber-700">Nota da Final</th>
                    <th className="px-4 py-4 text-center text-slate-900">Média Final</th>
                    <th className="px-5 py-4 text-center">Situação</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-50 text-sm">
                  {grades.length > 0 ? (
                    grades.map((item, idx) => {
                      const b1 = parseGradeNumber(item.b1);
                      const b2 = parseGradeNumber(item.b2);
                      const b3 = parseGradeNumber(item.b3);
                      const b4 = parseGradeNumber(item.b4);
                      const avg = parseGradeNumber(item.average);
                      const finalAvg = parseGradeNumber(item.finalAverage);
                      const statusText = (item.status || 'CURSANDO').toUpperCase();

                      return (
                        <tr key={idx} className="hover:bg-slate-50/60 transition-colors">
                          <td className="px-5 py-4 font-bold text-slate-900">{item.subject}</td>
                          <td className={`px-4 py-4 text-center font-medium ${!isNaN(b1) && b1 < 6 ? 'text-red-600' : 'text-slate-600'}`}>
                            {formatGradeDisplay(item.b1)}
                          </td>
                          <td className={`px-4 py-4 text-center font-medium ${!isNaN(b2) && b2 < 6 ? 'text-red-600' : 'text-slate-600'}`}>
                            {formatGradeDisplay(item.b2)}
                          </td>
                          <td className={`px-4 py-4 text-center font-medium ${!isNaN(b3) && b3 < 6 ? 'text-red-600' : 'text-slate-600'}`}>
                            {formatGradeDisplay(item.b3)}
                          </td>
                          <td className={`px-4 py-4 text-center font-medium ${!isNaN(b4) && b4 < 6 ? 'text-red-600' : 'text-slate-600'}`}>
                            {formatGradeDisplay(item.b4)}
                          </td>
                          <td className={`px-4 py-4 text-center font-black bg-slate-50/70 ${!isNaN(avg) && avg < 6 ? 'text-red-600' : 'text-slate-900'}`}>
                            {formatGradeDisplay(item.average)}
                          </td>
                          <td className="px-4 py-4 text-center font-bold text-amber-700">
                            {formatGradeDisplay(item.finalExam)}
                          </td>
                          <td className={`px-4 py-4 text-center font-black bg-slate-50/70 ${!isNaN(finalAvg) ? (finalAvg >= 5 ? 'text-emerald-700' : 'text-red-600') : 'text-slate-400'}`}>
                            {formatGradeDisplay(item.finalAverage)}
                          </td>
                          <td className="px-5 py-4 text-center">
                            <span className={`inline-block px-2.5 py-1 text-[10px] font-black rounded-md uppercase ${getStatusBadgeClass(statusText)}`}>
                              {statusText}
                            </span>
                          </td>
                        </tr>
                      );
                    })
                  ) : (
                    <tr>
                      <td colSpan={9} className="px-6 py-10 text-center text-slate-400 font-medium">
                        Nenhuma nota encontrada para este aluno.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* Print only version of the official card if not showing it on screen */}
      {!showOfficial && (
        <div className="hidden print:block">
          <OfficialReportCard
            studentName={user?.name || 'Estudante'}
            grade={classInfo.displayGrade}
            classGroup={classInfo.displayClass}
            grades={grades}
          />
        </div>
      )}
    </DashboardLayout>
  );
}
