import DashboardLayout from '../components/DashboardLayout';
import { 
  Bell, 
  AlertTriangle, 
  ChevronRight,
  BookOpen,
  CheckCircle2,
  Calendar
} from 'lucide-react';
import { motion } from 'motion/react';

export default function StudentDashboard() {
  const stats = [
    { label: 'Média Geral', value: '8.4', icon: BookOpen, color: 'text-blue-600', bg: 'bg-blue-50' },
    { label: 'Frequência', value: '96%', icon: CheckCircle2, color: 'text-emerald-600', bg: 'bg-emerald-50' },
    { label: 'Advertências', value: '0', icon: AlertTriangle, color: 'text-amber-600', bg: 'bg-amber-50' },
    { label: 'Avisos', value: '3', icon: Bell, color: 'text-purple-600', bg: 'bg-purple-50' },
  ];

  const subjects = [
    { name: 'Matemática Avançada', teacher: 'Prof. Ricardo Silva', grade: '9.0', attendance: '98%' },
    { name: 'Física Quântica', teacher: 'Profa. Helena Costa', grade: '7.5', attendance: '92%' },
    { name: 'Literatura Brasileira', teacher: 'Prof. Marcos Oliveira', grade: '8.8', attendance: '100%' },
    { name: 'Biologia Molecular', teacher: 'Profa. Ana Beatriz', grade: '8.2', attendance: '95%' },
  ];

  const user = JSON.parse(sessionStorage.getItem('user') || '{}');

  return (
    <DashboardLayout role="estudante">
      <header className="mb-10">
        <h1 className="text-3xl font-black text-slate-900">Bem-vindo, {user.name || 'Aluno'}!</h1>
        <p className="text-slate-500">{user.meta || 'Área do Aluno'}</p>
      </header>

      {/* Stats Grid */}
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
        {/* Grades Table */}
        <div className="lg:col-span-2 space-y-6">
          <div className="bg-white rounded-3xl border border-slate-100 shadow-sm overflow-hidden">
            <div className="p-6 border-b border-slate-50 flex justify-between items-center">
              <h2 className="font-black text-slate-900">Desempenho por Disciplina</h2>
              <button className="text-primary text-sm font-bold hover:underline">Ver Boletim Completo</button>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left">
                <thead>
                  <tr className="bg-slate-50/50 text-slate-400 text-[10px] font-black uppercase tracking-widest">
                    <th className="px-6 py-4">Disciplina</th>
                    <th className="px-6 py-4">Professor</th>
                    <th className="px-6 py-4">Nota</th>
                    <th className="px-6 py-4">Frequência</th>
                    <th className="px-6 py-4"></th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-50">
                  {subjects.map((subject, idx) => (
                    <tr key={idx} className="hover:bg-slate-50/50 transition-colors group">
                      <td className="px-6 py-4">
                        <p className="font-bold text-slate-900 text-sm">{subject.name}</p>
                      </td>
                      <td className="px-6 py-4 text-slate-500 text-sm">{subject.teacher}</td>
                      <td className="px-6 py-4">
                        <span className={`font-black text-sm ${Number(subject.grade) >= 7 ? 'text-emerald-600' : 'text-red-500'}`}>
                          {subject.grade}
                        </span>
                      </td>
                      <td className="px-6 py-4 text-slate-500 text-sm font-medium">{subject.attendance}</td>
                      <td className="px-6 py-4 text-right">
                        <button className="text-slate-300 group-hover:text-primary transition-colors">
                          <ChevronRight size={20} />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>

        {/* Sidebar Info */}
        <div className="space-y-6">
          <div className="bg-white p-6 rounded-3xl border border-slate-100 shadow-sm">
            <h2 className="font-black text-slate-900 mb-6 flex items-center gap-2">
              <Calendar size={20} className="text-primary" />
              Próximas Avaliações
            </h2>
            <div className="space-y-4">
              {[
                { title: 'Prova de Química', date: 'Amanhã, 08:00', type: 'P1' },
                { title: 'Trabalho de História', date: 'Sexta, 23:59', type: 'T2' },
                { title: 'Simulado ENEM', date: '15 de Outubro', type: 'SIM' },
              ].map((item, idx) => (
                <div key={idx} className="flex items-center gap-4 p-3 rounded-2xl hover:bg-slate-50 transition-colors border border-transparent hover:border-slate-100">
                  <div className="size-10 rounded-xl bg-slate-100 flex items-center justify-center text-slate-500 font-black text-xs">
                    {item.type}
                  </div>
                  <div>
                    <p className="text-sm font-bold text-slate-900">{item.title}</p>
                    <p className="text-xs text-slate-500">{item.date}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="bg-gradient-to-br from-primary to-blue-700 p-6 rounded-3xl text-white shadow-xl shadow-primary/20">
            <h3 className="font-bold mb-2">Suporte Acadêmico</h3>
            <p className="text-white/80 text-sm mb-4">Precisa de ajuda com alguma disciplina ou acesso?</p>
            <button className="w-full py-3 bg-white text-primary font-bold rounded-xl text-sm hover:bg-slate-50 transition-colors">
              Falar com a Coordenação
            </button>
          </div>
        </div>
      </div>
    </DashboardLayout>
  );
}
