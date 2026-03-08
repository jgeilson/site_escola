import DashboardLayout from '../components/DashboardLayout';
import { Calendar, CheckCircle2, XCircle, Clock } from 'lucide-react';

export default function StudentAttendance() {
  const attendanceData = [
    { month: 'Agosto', total: 22, present: 21, absent: 1, rate: '95%' },
    { month: 'Setembro', total: 20, present: 20, absent: 0, rate: '100%' },
    { month: 'Outubro', total: 18, present: 17, absent: 1, rate: '94%' },
  ];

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
          <h3 className="text-2xl font-black text-slate-900">142</h3>
        </div>
        <div className="bg-white p-6 rounded-3xl border border-slate-100 shadow-sm">
          <div className="size-12 rounded-2xl bg-red-50 text-red-600 flex items-center justify-center mb-4">
            <XCircle size={24} />
          </div>
          <p className="text-slate-500 text-sm font-medium">Faltas</p>
          <h3 className="text-2xl font-black text-slate-900">4</h3>
        </div>
        <div className="bg-white p-6 rounded-3xl border border-slate-100 shadow-sm">
          <div className="size-12 rounded-2xl bg-blue-50 text-blue-600 flex items-center justify-center mb-4">
            <Clock size={24} />
          </div>
          <p className="text-slate-500 text-sm font-medium">Taxa de Presença</p>
          <h3 className="text-2xl font-black text-slate-900">97.2%</h3>
        </div>
      </div>

      <div className="bg-white rounded-3xl border border-slate-100 shadow-sm overflow-hidden">
        <div className="p-6 border-b border-slate-50">
          <h2 className="font-black text-slate-900">Resumo Mensal</h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left">
            <thead>
              <tr className="bg-slate-50 text-slate-400 text-[10px] font-black uppercase tracking-widest">
                <th className="px-6 py-5">Mês</th>
                <th className="px-6 py-5">Dias Letivos</th>
                <th className="px-6 py-5">Presenças</th>
                <th className="px-6 py-5">Faltas</th>
                <th className="px-6 py-5">Porcentagem</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-50">
              {attendanceData.map((item, idx) => (
                <tr key={idx} className="hover:bg-slate-50/50 transition-colors">
                  <td className="px-6 py-4 font-bold text-slate-900">{item.month}</td>
                  <td className="px-6 py-4 text-slate-600">{item.total}</td>
                  <td className="px-6 py-4 text-emerald-600 font-bold">{item.present}</td>
                  <td className="px-6 py-4 text-red-500 font-bold">{item.absent}</td>
                  <td className="px-6 py-4">
                    <div className="flex items-center gap-3">
                      <div className="w-24 h-2 bg-slate-100 rounded-full overflow-hidden">
                        <div className="h-full bg-primary" style={{ width: item.rate }}></div>
                      </div>
                      <span className="text-sm font-black text-slate-900">{item.rate}</span>
                    </div>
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
