import { useState, useEffect } from 'react';
import DashboardLayout from '../components/DashboardLayout';
import { Calendar, CheckCircle2, XCircle, Clock, Loader2, AlertCircle } from 'lucide-react';

interface AttendanceSummary {
  present: number;
  absent: number;
  justified: number;
  total: number;
  rate: string;
}

interface AttendanceHistory {
  date: string;
  status: string;
}

export default function StudentAttendance() {
  const [summary, setSummary] = useState<AttendanceSummary | null>(null);
  const [history, setHistory] = useState<AttendanceHistory[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetchAttendance();
  }, []);

  const fetchAttendance = async () => {
    setLoading(true);
    setError(null);
    try {
      const user = JSON.parse(sessionStorage.getItem('user') || '{}');
      if (!user.name || !user.meta) {
        throw new Error('Informações do aluno não encontradas. Tente fazer login novamente.');
      }

      const res = await fetch(`/api/student/attendance/${encodeURIComponent(user.name)}?class=${encodeURIComponent(user.meta)}`);
      const data = await res.json();
      
      if (data) {
        setSummary(data.summary);
        setHistory(data.history);
      } else {
        setError('Nenhum registro de frequência encontrado para você nesta turma.');
      }
    } catch (err: any) {
      console.error('Error fetching attendance:', err);
      setError(err.message || 'Erro ao carregar frequência.');
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <DashboardLayout>
        <div className="flex flex-col items-center justify-center py-20">
          <Loader2 className="animate-spin text-primary mb-4" size={48} />
          <p className="text-slate-500 font-bold">Carregando sua frequência...</p>
        </div>
      </DashboardLayout>
    );
  }

  if (error) {
    return (
      <DashboardLayout>
        <div className="bg-amber-50 p-8 rounded-3xl border border-amber-100 text-center">
          <AlertCircle className="mx-auto text-amber-500 mb-4" size={48} />
          <h3 className="text-lg font-bold text-amber-900 mb-2">Aviso</h3>
          <p className="text-amber-700">{error}</p>
        </div>
      </DashboardLayout>
    );
  }

  return (
    <DashboardLayout>
      <div className="mb-8">
        <h1 className="text-3xl font-black text-slate-900">Frequência Escolar</h1>
        <p className="text-slate-500">Acompanhe sua assiduidade nas aulas</p>
      </div>

      <div className="grid md:grid-cols-3 gap-6 mb-10">
        <div className="bg-white p-6 rounded-3xl border border-slate-100 shadow-sm">
          <div className="size-12 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center mb-4">
            <CheckCircle2 size={24} />
          </div>
          <p className="text-slate-500 text-sm font-medium">Presenças</p>
          <h3 className="text-2xl font-black text-slate-900">{summary?.present || 0}</h3>
        </div>
        <div className="bg-white p-6 rounded-3xl border border-slate-100 shadow-sm">
          <div className="size-12 rounded-2xl bg-red-50 text-red-600 flex items-center justify-center mb-4">
            <XCircle size={24} />
          </div>
          <p className="text-slate-500 text-sm font-medium">Faltas</p>
          <h3 className="text-2xl font-black text-slate-900">{summary?.absent || 0}</h3>
        </div>
        <div className="bg-white p-6 rounded-3xl border border-slate-100 shadow-sm">
          <div className="size-12 rounded-2xl bg-blue-50 text-blue-600 flex items-center justify-center mb-4">
            <Clock size={24} />
          </div>
          <p className="text-slate-500 text-sm font-medium">Taxa de Presença</p>
          <h3 className="text-2xl font-black text-slate-900">{summary?.rate || '0%'}</h3>
        </div>
      </div>

      <div className="bg-white rounded-3xl border border-slate-100 shadow-sm overflow-hidden">
        <div className="p-6 border-b border-slate-50">
          <h2 className="font-black text-slate-900">Histórico de Chamadas</h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left">
            <thead>
              <tr className="bg-slate-50 text-slate-400 text-[10px] font-black uppercase tracking-widest">
                <th className="px-6 py-5">Data</th>
                <th className="px-6 py-5 text-center">Status</th>
                <th className="px-6 py-5">Descrição</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-50">
              {history.map((item, idx) => (
                <tr key={idx} className="hover:bg-slate-50/50 transition-colors">
                  <td className="px-6 py-4 font-bold text-slate-900">{item.date}</td>
                  <td className="px-6 py-4 text-center">
                    {item.status === 'P' ? (
                      <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-50 text-emerald-600 text-[10px] font-black uppercase tracking-wider">
                        <CheckCircle2 size={10} />
                        Presente
                      </span>
                    ) : item.status === 'F' ? (
                      <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-red-50 text-red-600 text-[10px] font-black uppercase tracking-wider">
                        <XCircle size={10} />
                        Falta
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-50 text-amber-600 text-[10px] font-black uppercase tracking-wider">
                        <Clock size={10} />
                        Justificado
                      </span>
                    )}
                  </td>
                  <td className="px-6 py-4 text-slate-500 text-sm">
                    {item.status === 'P' ? 'Presença registrada em aula.' : 
                     item.status === 'F' ? 'Ausência não justificada.' : 
                     'Falta abonada por justificativa.'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </DashboardLayout>
  );
}
