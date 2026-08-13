import { useState, useEffect } from 'react';
import DashboardLayout from '../components/DashboardLayout';
import { Search, Loader2, Printer, ChevronLeft, User } from 'lucide-react';
import OfficialReportCard from '../components/OfficialReportCard';
import { motion, AnimatePresence } from 'motion/react';

export default function SecretariaReportCards() {
  const [classes, setClasses] = useState<string[]>([]);
  const [selectedClass, setSelectedClass] = useState('');
  const [students, setStudents] = useState<any[]>([]);
  const [selectedStudent, setSelectedStudent] = useState<any>(null);
  const [studentGrades, setStudentGrades] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [gradesLoading, setGradesLoading] = useState(false);

  // Official subjects list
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
      // Use student name as username for the grades endpoint as per server.ts logic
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

  const handlePrint = () => {
    window.print();
  };

  return (
    <DashboardLayout role="secretaria">
      <div className="mb-8 print:hidden">
        <h1 className="text-3xl font-black text-slate-900 font-sans tracking-tight">Boletins Escolares</h1>
        <p className="text-slate-500 text-sm">Emissão e consulta de boletins oficiais dos estudantes</p>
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
                    className="w-full px-5 py-4 bg-slate-50 border-none rounded-2xl text-slate-900 font-bold focus:ring-2 focus:ring-primary/20 outline-none transition-all appearance-none cursor-pointer"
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
                      className="w-full px-5 py-4 bg-slate-50 border-none rounded-2xl text-slate-900 font-bold focus:ring-2 focus:ring-primary/20 outline-none transition-all appearance-none cursor-pointer disabled:opacity-50"
                    >
                      <option value="">{loading ? 'Carregando alunos...' : 'Selecione o aluno'}</option>
                      {students.map((s, idx) => <option key={`${s.id}-${idx}`} value={s.name}>{s.name}</option>)}
                    </select>
                    {loading && (
                      <div className="absolute right-4 top-1/2 -translate-y-1/2">
                        <Loader2 className="animate-spin text-primary" size={20} />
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
            <div className="flex justify-between items-center print:hidden">
              <button 
                onClick={() => setSelectedStudent(null)}
                className="flex items-center gap-2 text-slate-500 hover:text-slate-900 font-bold transition-colors text-sm"
              >
                <ChevronLeft size={20} />
                Voltar para busca
              </button>
              <button 
                onClick={handlePrint}
                className="flex items-center gap-2 bg-slate-900 text-white px-6 py-3 rounded-xl font-bold hover:bg-indigo-650 transition-all shadow-lg shadow-slate-900/10 text-sm"
              >
                <Printer size={20} />
                Imprimir Boletim
              </button>
            </div>

            {gradesLoading ? (
              <div className="flex flex-col items-center justify-center py-20">
                <Loader2 className="animate-spin text-primary mb-4" size={48} />
                <p className="text-slate-500 font-bold text-sm">Gerando boletim oficial...</p>
              </div>
            ) : (
              <div className="animate-in fade-in duration-500">
                {(() => {
                  const classStr = selectedStudent.class || '';
                  let displayGrade = '3º Ano';
                  let displayClass = 'A';
                  
                  if (classStr.length === 2 && /^[1-9][A-Z]$/.test(classStr)) {
                    displayGrade = `${classStr[0]}ª`;
                    displayClass = classStr[1];
                  } else if (classStr.includes(' ')) {
                    const parts = classStr.split(' ');
                    displayGrade = parts.slice(0, 2).join(' ');
                    displayClass = parts.slice(2).join(' ') || 'A';
                  } else {
                    displayGrade = classStr || '3º Ano';
                  }

                  return (
                    <OfficialReportCard 
                      studentName={selectedStudent.name} 
                      grade={displayGrade} 
                      classGroup={displayClass} 
                      grades={studentGrades}
                    />
                  );
                })()}
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </DashboardLayout>
  );
}
