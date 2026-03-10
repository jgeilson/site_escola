import DashboardLayout from '../components/DashboardLayout';
import { motion } from 'motion/react';
import { Users, FileText, Calendar, Bell } from 'lucide-react';

export default function TeacherDashboard() {
  const stats = [
    { label: 'Turmas Ativas', value: '6', icon: Users, color: 'text-blue-600', bg: 'bg-blue-50' },
    { label: 'Aulas Hoje', value: '4', icon: Calendar, color: 'text-emerald-600', bg: 'bg-emerald-50' },
    { label: 'Pendências', value: '2', icon: FileText, color: 'text-amber-600', bg: 'bg-amber-50' },
    { label: 'Mensagens', value: '12', icon: Bell, color: 'text-purple-600', bg: 'bg-purple-50' },
  ];

  const user = JSON.parse(localStorage.getItem('user') || '{"name": "Docente", "meta": "Matemática"}');

  return (
    <DashboardLayout role="docente">
      <header className="mb-10">
        <h1 className="text-3xl font-black text-slate-900">Painel do Docente</h1>
        <p className="text-slate-500">Bem-vindo de volta, {user.name}.</p>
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

      <div className="grid lg:grid-cols-2 gap-8">
        <div className="bg-white p-8 rounded-3xl border border-slate-100 shadow-sm">
          <h2 className="font-black text-slate-900 mb-6">Minhas Turmas de Hoje</h2>
          <div className="space-y-4">
            {[
              { time: '08:00 - 09:40', class: '3º Ano A', subject: 'Matemática Avançada' },
              { time: '10:00 - 11:40', class: '2º Ano B', subject: 'Geometria' },
              { time: '13:30 - 15:10', class: '1º Ano C', subject: 'Álgebra I' },
            ].map((item, idx) => (
              <div key={idx} className="flex items-center justify-between p-4 rounded-2xl bg-slate-50">
                <div>
                  <p className="text-sm font-black text-slate-900">{item.class}</p>
                  <p className="text-xs text-slate-500">{item.subject}</p>
                </div>
                <div className="text-right">
                  <p className="text-xs font-bold text-primary">{item.time}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
        <div className="bg-white p-8 rounded-3xl border border-slate-100 shadow-sm">
          <h2 className="font-black text-slate-900 mb-6">Lembretes</h2>
          <div className="space-y-4">
            <div className="p-4 rounded-2xl border border-amber-100 bg-amber-50/50">
              <p className="text-sm font-bold text-amber-800">Lançar notas do 3º Bimestre</p>
              <p className="text-xs text-amber-600">Prazo: Amanhã</p>
            </div>
            <div className="p-4 rounded-2xl border border-blue-100 bg-blue-50/50">
              <p className="text-sm font-bold text-blue-800">Reunião de Conselho</p>
              <p className="text-xs text-blue-600">Quinta-feira, 16:00</p>
            </div>
          </div>
        </div>
      </div>
    </DashboardLayout>
  );
}
