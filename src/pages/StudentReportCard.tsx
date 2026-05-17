import { useState, useEffect } from 'react';
import DashboardLayout from '../components/DashboardLayout';
import { FileText, Download, TrendingUp, Loader2, Eye, Printer } from 'lucide-react';
import OfficialReportCard from '../components/OfficialReportCard';

export default function StudentReportCard() {
  const [grades, setGrades] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [showOfficial, setShowOfficial] = useState(false);
  const [user, setUser] = useState<any>(null);

  useEffect(() => {
    const fetchGrades = async () => {
      try {
        const userStr = sessionStorage.getItem('user');
        if (!userStr) return;
        const userData = JSON.parse(userStr);
        setUser(userData);
        
        const response = await fetch(`/api/student/grades/${userData.username}`);
        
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
        
        // Ensure all subjects from the official model are present
        const officialSubjects = [
          'Matemática', 'Biologia', 'Física', 'Química', 'História', 
          'Geografia', 'Sociologia', 'Filosofia', 'Português', 
          'Ed. Física', 'Inglês', 'Espanhol', 'Artes'
        ];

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

        setGrades(mergedGrades);
      } catch (err: any) {
        setError(err.message);
      } finally {
        setLoading(false);
      }
    };

    fetchGrades();
  }, []);

  const handlePrint = () => {
    window.print();
  };

  if (loading) {
    return (
      <DashboardLayout>
        <div className="flex items-center justify-center h-64">
          <Loader2 className="animate-spin text-primary" size={48} />
        </div>
      </DashboardLayout>
    );
  }

  return (
    <DashboardLayout>
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 mb-8 print:hidden">
        <div>
          <h1 className="text-3xl font-black text-slate-900">Boletim Escolar</h1>
          <p className="text-slate-500">Acompanhamento de notas do ano letivo 2024</p>
        </div>
        <div className="flex gap-2">
          <button 
            onClick={() => setShowOfficial(!showOfficial)}
            className="flex items-center gap-2 bg-white border border-slate-200 text-slate-900 px-6 py-3 rounded-xl font-bold hover:bg-slate-50 transition-all shadow-sm"
          >
            <Eye size={20} />
            {showOfficial ? 'Ver Dashboard' : 'Ver Modelo Oficial'}
          </button>
          <button 
            onClick={handlePrint}
            className="flex items-center gap-2 bg-slate-900 text-white px-6 py-3 rounded-xl font-bold hover:bg-primary transition-all shadow-lg shadow-slate-900/10"
          >
            <Printer size={20} />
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
          {(() => {
            const classStr = user?.meta || '';
            let displayGrade = '3º Ano';
            let displayClass = 'A';
            
            if (classStr.length === 2 && /^[1-9][A-Z]$/.test(classStr)) {
              displayGrade = `${classStr[0]}ª`;
              displayClass = classStr[1];
            } else if (classStr.includes(' ')) {
              const parts = classStr.split(' ');
              displayGrade = parts.slice(0, 2).join(' ');
              displayClass = parts.slice(2).join(' ') || 'A';
            }

            return (
              <OfficialReportCard 
                studentName={user?.name || 'Estudante'} 
                grade={displayGrade} 
                classGroup={displayClass} 
                grades={grades.map(g => ({
                  ...g,
                  average: g.average || '',
                  finalAverage: g.final || g.finalAverage || '',
                  status: g.status || 'Cursando'
                }))}
              />
            );
          })()}
        </div>
      ) : (
        <div className="animate-in slide-in-from-bottom-4 duration-500">
          <div className="bg-white rounded-3xl border border-slate-100 shadow-sm overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left">
                <thead>
                  <tr className="bg-slate-50 text-slate-400 text-[10px] font-black uppercase tracking-widest">
                    <th className="px-6 py-5">Disciplina</th>
                    <th className="px-6 py-5">1º Bim</th>
                    <th className="px-6 py-5">2º Bim</th>
                    <th className="px-6 py-5">3º Bim</th>
                    <th className="px-6 py-5">4º Bim</th>
                    <th className="px-6 py-5">Média Final</th>
                    <th className="px-6 py-5">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-50">
                  {grades.length > 0 ? (
                    grades.map((item, idx) => (
                      <tr key={idx} className="hover:bg-slate-50/50 transition-colors">
                        <td className="px-6 py-4 font-bold text-slate-900">{item.subject}</td>
                        <td className="px-6 py-4 text-slate-600 font-medium">{item.b1}</td>
                        <td className="px-6 py-4 text-slate-600 font-medium">{item.b2}</td>
                        <td className="px-6 py-4 text-slate-600 font-medium">{item.b3}</td>
                        <td className="px-6 py-4 text-slate-400 font-medium">{item.b4}</td>
                        <td className="px-6 py-4 text-primary font-black">{item.final || item.finalAverage}</td>
                        <td className="px-6 py-4">
                          <span className={`px-3 py-1 text-[10px] font-black rounded-full uppercase ${
                            item.status === 'Aprovado' ? 'bg-emerald-100 text-emerald-700' : 'bg-blue-100 text-blue-700'
                          }`}>
                            {item.status || 'Cursando'}
                          </span>
                        </td>
                      </tr>
                    ))
                  ) : (
                    <tr>
                      <td colSpan={7} className="px-6 py-10 text-center text-slate-400 font-medium">
                        Nenhuma nota encontrada para este aluno.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>

          <div className="mt-8 grid md:grid-cols-2 gap-6 print:hidden">
            <div className="bg-blue-600 p-8 rounded-3xl text-white">
              <TrendingUp size={32} className="mb-4 opacity-50" />
              <h3 className="text-xl font-bold mb-2">Evolução Acadêmica</h3>
              <p className="text-blue-100 text-sm mb-6">Sua média geral subiu 0.4 pontos em relação ao bimestre anterior. Continue assim!</p>
              <div className="h-2 bg-white/20 rounded-full overflow-hidden">
                <div className="h-full bg-white w-[84%]"></div>
              </div>
            </div>
            <div className="bg-white p-8 rounded-3xl border border-slate-100 shadow-sm flex flex-col justify-center">
              <h3 className="font-bold text-slate-900 mb-2">Dica de Estudo</h3>
              <p className="text-slate-500 text-sm">Faltam apenas 15 dias para o início das provas do 4º bimestre. Organize seu cronograma!</p>
            </div>
          </div>
        </div>
      )}
      
      {/* Print only version of the official card if not showing it on screen */}
      {!showOfficial && (
        <div className="hidden print:block">
          {(() => {
            const classStr = user?.meta || '';
            let displayGrade = '3º Ano';
            let displayClass = 'A';
            
            if (classStr.length === 2 && /^[1-9][A-Z]$/.test(classStr)) {
              displayGrade = `${classStr[0]}ª`;
              displayClass = classStr[1];
            } else if (classStr.includes(' ')) {
              const parts = classStr.split(' ');
              displayGrade = parts.slice(0, 2).join(' ');
              displayClass = parts.slice(2).join(' ') || 'A';
            }

            return (
              <OfficialReportCard 
                studentName={user?.name || 'Estudante'} 
                grade={displayGrade} 
                classGroup={displayClass} 
                grades={grades.map(g => ({
                  ...g,
                  average: g.average || '',
                  finalAverage: g.final || g.finalAverage || '',
                  status: g.status || 'Cursando'
                }))}
              />
            );
          })()}
        </div>
      )}
    </DashboardLayout>
  );
}

