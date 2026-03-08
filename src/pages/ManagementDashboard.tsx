import DashboardLayout from '../components/DashboardLayout';
import { motion } from 'motion/react';
import { Users, TrendingUp, AlertTriangle, DollarSign } from 'lucide-react';

export default function ManagementDashboard() {
  const stats = [
    { label: 'Total Alunos', value: '842', icon: Users, color: 'text-blue-600', bg: 'bg-blue-50' },
    { label: 'Desempenho Médio', value: '7.8', icon: TrendingUp, color: 'text-emerald-600', bg: 'bg-emerald-50' },
    { label: 'Ocorrências Mês', value: '14', icon: AlertTriangle, color: 'text-red-600', bg: 'bg-red-50' },
    { label: 'Inadimplência', value: '4.2%', icon: DollarSign, color: 'text-amber-600', bg: 'bg-amber-50' },
  ];

  return (
    <DashboardLayout role="gestao" userName="Dra. Ana Paula" userMeta="Diretora Geral">
      <header className="mb-10">
        <h1 className="text-3xl font-black text-slate-900">Painel de Gestão</h1>
        <p className="text-slate-500">Visão geral da instituição.</p>
      </header>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-10">
        {stats.map((stat, idx) => (
          <motion.div
            key={idx}
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: idx * 0.1 }}
            className="bg-white p-6 rounded-3xl border border-slate-100 shadow-sm"
          >
            <div className={`size-12 rounded-2xl ${stat.bg} ${stat.color} flex items-center justify-center mb-4`}>
              <stat.icon size={24} />
            </div>
            <p className="text-slate-500 text-sm font-medium">{stat.label}</p>
            <h3 className="text-2xl font-black text-slate-900">{stat.value}</h3>
          </motion.div>
        ))}
      </div>

      <div className="grid lg:grid-cols-3 gap-8">
        <div className="lg:col-span-2 bg-white p-8 rounded-3xl border border-slate-100 shadow-sm">
          <h2 className="font-black text-slate-900 mb-6">Indicadores de Desempenho</h2>
          <div className="h-64 bg-slate-50 rounded-2xl flex items-center justify-center text-slate-400">
            [Gráfico de Evolução Acadêmica]
          </div>
        </div>
        <div className="bg-white p-8 rounded-3xl border border-slate-100 shadow-sm">
          <h2 className="font-black text-slate-900 mb-6">Alertas Críticos</h2>
          <div className="space-y-4">
            <div className="p-4 rounded-2xl border border-red-100 bg-red-50/50">
              <p className="text-sm font-bold text-red-800">Pico de Ocorrências</p>
              <p className="text-xs text-red-600">Aumento de 15% no 2º Ano B</p>
            </div>
            <div className="p-4 rounded-2xl border border-blue-100 bg-blue-50/50">
              <p className="text-sm font-bold text-blue-800">Matrículas 2025</p>
              <p className="text-xs text-blue-600">60% da meta atingida</p>
            </div>
          </div>
        </div>
      </div>
    </DashboardLayout>
  );
}
