import DashboardLayout from '../components/DashboardLayout';
import { motion } from 'motion/react';
import { School, FileText, AlertTriangle, Calendar, Bell } from 'lucide-react';
import { Link } from 'react-router-dom';

export default function TeacherDashboard() {
  const user = JSON.parse(sessionStorage.getItem('user') || '{}');

  const links = [
    { label: 'Conselho de Classe', path: '/dashboard/docente/conselho', icon: School, color: 'text-blue-600', bg: 'bg-blue-50' },
    { label: 'Boletins Escolares', path: '/dashboard/docente/boletins', icon: FileText, color: 'text-emerald-600', bg: 'bg-emerald-50' },
    { label: 'Diário de Frequência', path: '/dashboard/docente/frequencia', icon: Calendar, color: 'text-purple-600', bg: 'bg-purple-50' },
    { label: 'Est. de Frequência', path: '/dashboard/docente/estatisticas', icon: Calendar, color: 'text-indigo-600', bg: 'bg-indigo-50' },
    { label: 'Ocorrências', path: '/dashboard/docente/ocorrencias', icon: AlertTriangle, color: 'text-amber-600', bg: 'bg-amber-50' },
  ];

  return (
    <DashboardLayout role="docente">
      <header className="mb-10">
        <h1 className="text-3xl font-black text-slate-900">Painel do Docente</h1>
        <p className="text-slate-500">Bem-vindo(a), {user.name || 'Docente'}.</p>
      </header>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-10">
        {links.map((link, idx) => (
          <Link to={link.path} key={idx}>
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: idx * 0.1 }}
              className="bg-white p-6 rounded-3xl border border-slate-100 shadow-sm hover:shadow-md transition-shadow flex items-center gap-6"
            >
              <div className={`size-16 rounded-2xl ${link.bg} ${link.color} flex items-center justify-center`}>
                <link.icon size={32} />
              </div>
              <div>
                <h3 className="text-xl font-bold text-slate-900">{link.label}</h3>
                <p className="text-sm text-slate-500 font-medium mt-1">Acessar módulo</p>
              </div>
            </motion.div>
          </Link>
        ))}
      </div>

      <div className="bg-white p-8 rounded-3xl border border-slate-100 shadow-sm max-w-2xl">
        <div className="flex items-center justify-between mb-6">
          <h2 className="font-black text-slate-900 flex items-center gap-2">
            <Bell size={20} className="text-amber-500" />
            Lembretes
          </h2>
        </div>
        <div className="space-y-4">
          <div className="p-4 rounded-2xl border border-amber-100 bg-amber-50/50">
            <p className="text-sm font-bold text-amber-800">Fechamento do Bimestre</p>
            <p className="text-xs text-amber-600 mt-1">Acompanhe as reuniões do Conselho de Classe marcadas pela gestão.</p>
          </div>
          <div className="p-4 rounded-2xl border border-blue-100 bg-blue-50/50">
            <p className="text-sm font-bold text-blue-800">Registro de Ocorrências</p>
            <p className="text-xs text-blue-600 mt-1">Utilize o painel para relatar ocorrências em sala de aula de forma mais ágil.</p>
          </div>
        </div>
      </div>
    </DashboardLayout>
  );
}
