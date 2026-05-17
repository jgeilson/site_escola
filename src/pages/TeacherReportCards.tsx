import { useState, useEffect } from 'react';
import DashboardLayout from '../components/DashboardLayout';
import { Search, Loader2, Printer, ChevronLeft, User, FileText, Download } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';

export default function TeacherReportCards() {
  const [classes, setClasses] = useState<string[]>([]);
  const [selectedClass, setSelectedClass] = useState('');
  const [students, setStudents] = useState<any[]>([]);
  const [selectedStudent, setSelectedStudent] = useState<any>(null);
  const [studentGrades, setStudentGrades] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [gradesLoading, setGradesLoading] = useState(false);

  const officialSubjects = [
    'Matemática', 'Biologia', 'Física', 'Química', 'História', 
    'Geografia', 'Sociologia', 'Filosofia', 'Português', 
    'Ed. Física', 'Inglês', 'Espanhol', 'Artes'
  ];

  useEffect(() => {
    const fetchClasses = async () => {
      try {
        const response = await fetch('/api/management/classes');
        if (response.ok) {
          const data = await response.json();
          setClasses(data);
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
      const response = await fetch(`/api/management/students?className=${className}`);
      if (response.ok) {
        const data = await response.json();
        setStudents(data);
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
    setStudents([]);
    if (className) {
      fetchStudents(className);
    }
  };

  const fetchStudentGrades = async (studentName: string) => {
    const student = students.find(s => s.name === studentName);
    if (!student) return;

    setGradesLoading(true);
    setSelectedStudent(student);
    try {
      const response = await fetch(`/api/student/grades/${encodeURIComponent(student.name)}`);
      
      if (!response.ok) {
        const text = await response.text();
        console.error('Server error response:', text);
        throw new Error(`Falha ao buscar notas: ${response.status}`);
      }
      
      const contentType = response.headers.get("content-type");
      if (!contentType || !contentType.includes("application/json")) {
        const text = await response.text();
        console.error('Non-JSON response received:', text);
        throw new Error('O servidor retornou uma resposta inválida (não JSON)');
      }

      const data = await response.json();
      
      const normalize = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
      
      const subjectAbbreviations: { [key: string]: string[] } = {
        'Matemática': ['mat'],
        'Biologia': ['bio'],
        'Física': ['fis'],
        'Química': ['qui'],
        'História': ['his'],
        'Geografia': ['geo'],
        'Sociologia': ['soc'],
        'Filosofia': ['fil'],
        'Português': ['por'],
        'Ed. Física': ['ed.f', 'ed. física', 'educação física'],
        'Inglês': ['ing'],
        'Espanhol': ['esp'],
        'Artes': ['art']
      };

      const mergedGrades = officialSubjects.map(subject => {
        const normalizedSubject = normalize(subject);
        const abbreviations = subjectAbbreviations[subject] || [];
        
        const existing = data.find((g: any) => {
          const normalizedGradeSubject = normalize(g.subject || '');
          return normalizedGradeSubject === normalizedSubject || abbreviations.includes(normalizedGradeSubject);
        });
        
        return existing || {
          subject,
          b1: '', b2: '', b3: '', b4: '',
          average: '', finalExam: '', finalAverage: '',
          status: 'Cursando'
        };
      });

      setStudentGrades(mergedGrades);
    } catch (err) {
      console.error('Error fetching grades:', err);
    } finally {
      setGradesLoading(false);
    }
  };

  const [isGeneratingPdf, setIsGeneratingPdf] = useState(false);
  const [pdfError, setPdfError] = useState('');

  const handleDownloadPdf = () => {
    if (!selectedStudent || isGeneratingPdf) return;
    
    setIsGeneratingPdf(true);
    setPdfError('');
    
    try {
      const doc = new jsPDF();
      
      doc.setFontSize(18);
      doc.text(`Boletim Escolar - ${selectedStudent.name}`, 14, 22);
      
      doc.setFontSize(11);
      doc.setTextColor(100);
      doc.text(`Turma: ${selectedStudent.class || selectedClass}`, 14, 30);
      
      autoTable(doc, {
        startY: 40,
        headStyles: { fillColor: [15, 23, 42] }, // slate-900
        head: [['Disciplina', 'Bim. 1', 'Bim. 2', 'Bim. 3', 'Bim. 4', 'Média', 'Rec.', 'M. Final']],
        body: studentGrades.map(g => [
          g.subject,
          g.b1 || '-',
          g.b2 || '-',
          g.b3 || '-',
          g.b4 || '-',
          g.average || '-',
          g.finalExam || '-',
          g.finalAverage || '-'
        ]),
      });

      doc.save(`Boletim_${selectedStudent.name.replace(/\s+/g, '_')}.pdf`);
    } catch (err: any) {
      console.error('Erro ao gerar PDF:', err);
      setPdfError(err?.message || 'Houve um problema ao gerar o PDF da página. Tente novamente.');
    } finally {
      setIsGeneratingPdf(false);
    }
  };

  return (
    <DashboardLayout role="docente">
      <div className="mb-8 print:hidden">
        <h1 className="text-3xl font-black text-slate-900">Consulta de Boletins</h1>
        <p className="text-slate-500">Acesso aos boletins oficiais de todos os estudantes</p>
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
            <div className="bg-white p-8 rounded-3xl border border-slate-100 shadow-sm">
              <h2 className="text-xl font-bold text-slate-900 mb-6">Selecionar Estudante</h2>
              <div className="grid md:grid-cols-2 gap-6">
                <div className="space-y-2">
                  <label className="text-xs font-black text-slate-400 uppercase tracking-widest px-1">Turma</label>
                  <select 
                    value={selectedClass}
                    onChange={(e) => handleClassChange(e.target.value)}
                    className="w-full px-5 py-4 bg-slate-50 border-none rounded-2xl text-slate-900 font-bold focus:ring-2 focus:ring-emerald-600/20 outline-none transition-all appearance-none cursor-pointer"
                  >
                    <option value="">Selecione a turma</option>
                    {classes.map(c => <option key={c} value={c}>{c}</option>)}
                  </select>
                </div>

                <div className="space-y-2">
                  <label className="text-xs font-black text-slate-400 uppercase tracking-widest px-1">Aluno</label>
                  <div className="relative">
                    <select 
                      disabled={!selectedClass || loading}
                      onChange={(e) => fetchStudentGrades(e.target.value)}
                      className="w-full px-5 py-4 bg-slate-50 border-none rounded-2xl text-slate-900 font-bold focus:ring-2 focus:ring-emerald-600/20 outline-none transition-all appearance-none cursor-pointer disabled:opacity-50"
                    >
                      <option value="">{loading ? 'Carregando alunos...' : 'Selecione o aluno'}</option>
                      {students.map((s, idx) => <option key={`${s.id}-${idx}`} value={s.name}>{s.name}</option>)}
                    </select>
                    {loading && (
                      <div className="absolute right-4 top-1/2 -translate-y-1/2">
                        <Loader2 className="animate-spin text-emerald-600" size={20} />
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </div>
          </motion.div>
        ) : (
          <motion.div
            key="report"
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.95 }}
            className="space-y-6"
          >
    <div className="flex flex-col gap-2">
              <div className="flex justify-between items-center print:hidden">
                <button 
                  onClick={() => setSelectedStudent(null)}
                  className="flex items-center gap-2 text-slate-500 hover:text-slate-900 font-bold transition-colors"
                >
                  <ChevronLeft size={20} />
                  Voltar para busca
                </button>
                <button 
                  onClick={handleDownloadPdf}
                  disabled={isGeneratingPdf}
                  className="flex items-center gap-2 bg-slate-900 text-white px-6 py-3 rounded-xl font-bold hover:bg-emerald-600 transition-all shadow-lg disabled:opacity-50 disabled:bg-slate-900"
                >
                  {isGeneratingPdf ? <Loader2 className="animate-spin" size={20} /> : <Download size={20} />}
                  {isGeneratingPdf ? 'Gerando...' : 'Salvar PDF'}
                </button>
              </div>
              {pdfError && (
                <div className="bg-red-50 text-red-600 p-4 rounded-xl border border-red-100 flex items-center justify-end font-medium text-sm">
                  {pdfError}
                </div>
              )}
            </div>

            {gradesLoading ? (
              <div className="flex flex-col items-center justify-center py-20">
                <Loader2 className="animate-spin text-emerald-600 mb-4" size={48} />
                <p className="text-slate-500 font-bold">Carregando boletim...</p>
              </div>
            ) : (
              <div className="animate-in fade-in duration-500" id="report-card">
                <div className="bg-white rounded-3xl border border-slate-100 shadow-sm overflow-hidden">
                  <div className="bg-slate-900 text-white p-6">
                    <h3 className="text-xl font-bold">{selectedStudent.name}</h3>
                    <p className="text-slate-400">Turma: {selectedStudent.class || selectedClass}</p>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse print:text-xs">
                      <thead>
                        <tr className="bg-slate-50 border-b border-slate-100 text-[10px] md:text-xs uppercase tracking-widest text-slate-500 font-bold">
                          <th className="p-2 md:p-4 min-w-[150px]">Disciplina</th>
                          <th className="p-2 md:p-4 text-center">Bim. 1</th>
                          <th className="p-2 md:p-4 text-center">Bim. 2</th>
                          <th className="p-2 md:p-4 text-center">Bim. 3</th>
                          <th className="p-2 md:p-4 text-center">Bim. 4</th>
                          <th className="p-2 md:p-4 text-center text-slate-800">Média</th>
                          <th className="p-2 md:p-4 text-center">Rec.</th>
                          <th className="p-2 md:p-4 text-center text-emerald-800">M. Final</th>
                        </tr>
                      </thead>
                      <tbody>
                        {studentGrades.map((grade, idx) => (
                          <tr key={idx} className="border-b border-slate-50 hover:bg-slate-50/50 transition-colors">
                            <td className="p-2 md:p-4 font-bold text-slate-900">{grade.subject}</td>
                            <td className="p-2 md:p-4 text-center text-slate-600 font-medium">{grade.b1 || '-'}</td>
                            <td className="p-2 md:p-4 text-center text-slate-600 font-medium">{grade.b2 || '-'}</td>
                            <td className="p-2 md:p-4 text-center text-slate-600 font-medium">{grade.b3 || '-'}</td>
                            <td className="p-2 md:p-4 text-center text-slate-600 font-medium">{grade.b4 || '-'}</td>
                            <td className="p-2 md:p-4 text-center font-bold text-slate-900 bg-slate-50/50 print:bg-transparent">{grade.average || '-'}</td>
                            <td className="p-2 md:p-4 text-center text-amber-600 font-medium">{grade.finalExam || '-'}</td>
                            <td className="p-2 md:p-4 text-center font-black text-emerald-600 bg-emerald-50/50 print:bg-transparent">{grade.finalAverage || '-'}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </DashboardLayout>
  );
}
