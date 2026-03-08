import DashboardLayout from '../components/DashboardLayout';
import { FileText, Download, TrendingUp, Filter } from 'lucide-react';

export default function ManagementOccurrenceReports() {
  const reportData = [
    { type: 'Atraso', count: 42, trend: '+5%' },
    { type: 'Comportamento', count: 18, trend: '-2%' },
    { type: 'Falta de Material', count: 25, trend: '+12%' },
    { type: 'Falta Grave', count: 3, trend: '0%' },
  ];

  return (
    <DashboardLayout role="gestao" userName="Dra. Ana Paula" userMeta="Diretora Geral">
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 mb-8">
        <div>
          <h1 className="text-3xl font-black text-slate-900">Relatórios de Ocorrências</h1>
          <p className="text-slate-500">Análise estatística e tendências disciplinares.</p>
        </div>
        <div className="flex gap-2">
          <button className="flex items-center gap-2 bg-white border border-slate-200 text-slate-600 px-6 py-3 rounded-xl font-bold hover:bg-slate-50 transition-all">
            <Filter size={20} />
            Filtros
          </button>
          <button className="flex items-center gap-2 bg-slate-900 text-white px-6 py-3 rounded-xl font-bold hover:bg-primary transition-all shadow-lg shadow-slate-900/10">
            <Download size={20} />
            Exportar Relatório
          </button>
        </div>
      </div>

      <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-6 mb-10">
        {reportData.map((item, idx) => (
          <div key={idx} className="bg-white p-6 rounded-3xl border border-slate-100 shadow-sm">
            <div className="flex justify-between items-start mb-4">
              <div className="size-10 rounded-xl bg-slate-50 flex items-center justify-center text-slate-400">
                <FileText size={20} />
              </div>
              <span className={`text-[10px] font-black px-2 py-1 rounded-full ${item.trend.startsWith('+') ? 'bg-red-50 text-red-600' : 'bg-emerald-50 text-emerald-600'}`}>
                {item.trend}
              </span>
            </div>
            <p className="text-slate-500 text-sm font-medium">{item.type}</p>
            <h3 className="text-2xl font-black text-slate-900">{item.count}</h3>
          </div>
        ))}
      </div>

      <div className="grid lg:grid-cols-3 gap-8">
        <div className="lg:col-span-2 bg-white p-8 rounded-3xl border border-slate-100 shadow-sm">
          <div className="flex justify-between items-center mb-6">
            <h2 className="font-black text-slate-900">Ocorrências por Turma</h2>
            <TrendingUp size={20} className="text-primary" />
          </div>
          <div className="h-64 bg-slate-50 rounded-2xl flex items-center justify-center text-slate-400">
            [Gráfico de Barras - Ocorrências por Turma]
          </div>
        </div>
        <div className="bg-white p-8 rounded-3xl border border-slate-100 shadow-sm">
          <h2 className="font-black text-slate-900 mb-6">Distribuição por Severidade</h2>
          <div className="h-64 bg-slate-50 rounded-2xl flex items-center justify-center text-slate-400">
            [Gráfico de Pizza - Severidade]
          </div>
        </div>
      </div>
    </DashboardLayout>
  );
}
