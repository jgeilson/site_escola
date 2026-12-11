import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import DashboardLayout from '../components/DashboardLayout';
import { motion } from 'motion/react';
import { Users, AlertTriangle, Loader2, ArrowUpRight, ArrowDownRight, Calendar, Bell, CheckCircle2 } from 'lucide-react';
import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';

const chartData = [
  { name: 'Jan', desempenho: 6.5 },
  { name: 'Fev', desempenho: 6.8 },
  { name: 'Mar', desempenho: 7.2 },
  { name: 'Abr', desempenho: 7.0 },
  { name: 'Mai', desempenho: 7.5 },
  { name: 'Jun', desempenho: 7.8 },
];

export default function ManagementDashboard() {
  const [user, setUser] = useState({ name: '', meta: '' });
  const [stats, setStats] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [performanceData, setPerformanceData] = useState(chartData);
  const [selectedClass, setSelectedClass] = useState('');
  const [classes, setClasses] = useState<string[]>([]);

  const fetchPerformance = async (className: string) => {
    try {
      const url = className ? `/api/management/performance?class=${encodeURIComponent(className)}` : '/api/management/performance';
      const res = await fetch(url);
      const performance = await res.json();
      if (Array.isArray(performance) && performance.length > 0) {
        setPerformanceData(performance);
      }
    } catch (error) {
      console.error('Error fetching performance data:', error);
    }
  };

  useEffect(() => {
    const userData = JSON.parse(sessionStorage.getItem('user') || '{}');
    setUser({ name: userData.name, meta: userData.meta });

    const fetchData = async () => {
      try {
        const [studentsRes, occurrencesRes, classesRes] = await Promise.all([
          fetch('/api/management/students'),
          fetch('/api/management/occurrences'),
          fetch('/api/management/classes?source=grades')
        ]);
        const students = await studentsRes.json();
        const occurrences = await occurrencesRes.json();
        const classesData = await classesRes.json();

        setClasses(classesData);
        await fetchPerformance(selectedClass);

        setStats([
          { label: 'Total Alunos', value: students.length.toString(), icon: Users, color: 'text-blue-600', bg: 'bg-blue-50', trend: '+2.5%', isUp: true },
          { label: 'Assiduidade Geral', value: '88%', icon: CheckCircle2, color: 'text-emerald-600', bg: 'bg-emerald-50', trend: '+1.2%', isUp: true },
          { label: 'Ocorrências Mês', value: occurrences.length.toString(), icon: AlertTriangle, color: 'text-amber-600', bg: 'bg-amber-50', trend: '-12%', isUp: false },
          { label: 'Alunos em Alerta', value: '14', icon: Bell, color: 'text-red-600', bg: 'bg-red-50', trend: '+2', isUp: true },
        ]);
      } catch (error) {
        console.error('Error fetching dashboard data:', error);
      } finally {
        setIsLoading(false);
      }
    };

    fetchData();
  }, []);

  return (
    <DashboardLayout role="gestao">
      <header className="mb-10 flex justify-between items-end">
        <div>
          <h1 className="text-3xl font-black text-slate-900">Painel de Gestão</h1>
          <p className="text-slate-500">Bem-vindo(a) de volta, {user.name || 'Gestor'}.</p>
        </div>
        <div className="flex items-center gap-3 bg-white p-2 rounded-2xl border border-slate-100 shadow-sm">
          <div className="size-10 rounded-xl bg-slate-50 flex items-center justify-center text-slate-400">
            <Calendar size={20} />
          </div>
          <div className="pr-4">
            <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Data de Hoje</p>
            <p className="text-sm font-bold text-slate-700">{new Date().toLocaleDateString('pt-BR', { day: '2-digit', month: 'long', year: 'numeric' })}</p>
          </div>
        </div>
      </header>

      {isLoading ? (
        <div className="flex items-center justify-center min-h-[400px]">
          <Loader2 className="animate-spin text-slate-400" size={40} />
        </div>
      ) : (
        <>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-10">
            {stats.map((stat, idx) => (
              <motion.div
                key={idx}
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: idx * 0.1 }}
                className="bg-white p-6 rounded-3xl border border-slate-100 shadow-sm hover:shadow-md transition-shadow"
              >
                <div className="flex justify-between items-start mb-4">
                  <div className={`size-12 rounded-2xl ${stat.bg} ${stat.color} flex items-center justify-center`}>
                    <stat.icon size={24} />
                  </div>
                  <div className={`flex items-center gap-1 text-xs font-bold ${stat.isUp ? 'text-emerald-600' : 'text-red-600'}`}>
                    {stat.trend}
                    {stat.isUp ? <ArrowUpRight size={14} /> : <ArrowDownRight size={14} />}
                  </div>
                </div>
                <p className="text-slate-500 text-sm font-medium">{stat.label}</p>
                <h3 className="text-2xl font-black text-slate-900">{stat.value}</h3>
              </motion.div>
            ))}
          </div>

          <div className="grid lg:grid-cols-3 gap-8">
            <div className="lg:col-span-2 bg-white p-8 rounded-3xl border border-slate-100 shadow-sm">
              <div className="flex items-center justify-between mb-8">
                <h2 className="font-black text-slate-900 text-xl">Evolução do Desempenho Acadêmico</h2>
                <select 
                  value={selectedClass}
                  onChange={(e) => {
                    const className = e.target.value;
                    setSelectedClass(className);
                    fetchPerformance(className);
                  }}
                  className="text-xs font-bold bg-slate-50 border-none rounded-lg focus:ring-0 cursor-pointer"
                >
                  <option value="">Toda a Escola</option>
                  {classes.map(c => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </select>
              </div>
              <div className="h-72 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={performanceData}>
                    <defs>
                      <linearGradient id="colorDesempenho" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#4f46e5" stopOpacity={0.1}/>
                        <stop offset="95%" stopColor="#4f46e5" stopOpacity={0}/>
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                    <XAxis 
                      dataKey="name" 
                      axisLine={false} 
                      tickLine={false} 
                      tick={{ fill: '#94a3b8', fontSize: 12 }}
                      dy={10}
                    />
                    <YAxis 
                      axisLine={false} 
                      tickLine={false} 
                      tick={{ fill: '#94a3b8', fontSize: 12 }}
                      domain={[0, 10]}
                    />
                    <Tooltip 
                      contentStyle={{ borderRadius: '16px', border: 'none', boxShadow: '0 10px 15px -3px rgb(0 0 0 / 0.1)' }}
                    />
                    <Area 
                      type="monotone" 
                      dataKey="desempenho" 
                      stroke="#4f46e5" 
                      strokeWidth={3}
                      fillOpacity={1} 
                      fill="url(#colorDesempenho)" 
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="flex flex-col gap-8">
              <div className="bg-white p-8 rounded-3xl border border-slate-100 shadow-sm">
                <div className="flex items-center justify-between mb-6">
                  <h2 className="font-black text-slate-900">Alertas Críticos</h2>
                  <Bell size={18} className="text-slate-400" />
                </div>
                <div className="space-y-4">
                  <div className="p-4 rounded-2xl border border-red-100 bg-red-50/50 flex gap-3">
                    <div className="size-8 rounded-xl bg-red-100 text-red-600 flex items-center justify-center shrink-0">
                      <AlertTriangle size={16} />
                    </div>
                    <div>
                      <p className="text-sm font-bold text-red-800">Pico de Ocorrências</p>
                      <p className="text-xs text-red-600">Aumento de 15% no 2º Ano B esta semana.</p>
                    </div>
                  </div>
                  <div className="p-4 rounded-2xl border border-blue-100 bg-blue-50/50 flex gap-3">
                    <div className="size-8 rounded-xl bg-blue-100 text-blue-600 flex items-center justify-center shrink-0">
                      <Users size={16} />
                    </div>
                    <div>
                      <p className="text-sm font-bold text-blue-800">Frequência Baixa</p>
                      <p className="text-xs text-blue-600">3 turmas abaixo da média de 85%.</p>
                    </div>
                  </div>
                </div>
              </div>

              <div className="bg-slate-900 p-8 rounded-3xl shadow-xl shadow-slate-900/20 text-white relative overflow-hidden">
                <div className="relative z-10">
                  <h3 className="font-black text-xl mb-4">Ações Rápidas</h3>
                  <div className="space-y-3">
                    <Link 
                      to="/dashboard/gestao/ocorrencias"
                      className="flex items-center justify-center gap-2 w-full bg-white/10 text-white font-bold py-3 rounded-xl hover:bg-white/20 transition-all text-sm"
                    >
                      <AlertTriangle size={18} />
                      Registrar Ocorrência
                    </Link>
                    <Link 
                      to="/dashboard/gestao/relatorios"
                      className="flex items-center justify-center gap-2 w-full bg-primary text-white font-bold py-3 rounded-xl hover:bg-primary/90 transition-all text-sm"
                    >
                      <Users size={18} />
                      Lista de Busca Ativa
                    </Link>
                  </div>
                </div>
                <div className="absolute -right-10 -bottom-10 size-40 bg-primary/10 rounded-full blur-3xl"></div>
              </div>
            </div>
          </div>
        </>
      )}
    </DashboardLayout>
  );
}
