import { useState, useEffect } from 'react';
import DashboardLayout from '../components/DashboardLayout';
import { 
  BarChart3, 
  Users, 
  TrendingDown, 
  AlertTriangle, 
  CheckCircle2, 
  Loader2,
  ChevronRight,
  Search,
  Calendar
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  BarChart, 
  Bar, 
  XAxis, 
  YAxis, 
  CartesianGrid, 
  Tooltip, 
  ResponsiveContainer,
  Cell
} from 'recharts';

interface IndividualStat {
  name: string;
  p: string;
  f: string;
  criticalDay: string;
  consecutive: number;
  alert: boolean;
}

interface ClassStats {
  totalClasses: number;
  classFrequency: string;
  individuals: IndividualStat[];
}

export default function ManagementReports() {
  const [classes, setClasses] = useState<string[]>([]);
  const [selectedClass, setSelectedClass] = useState<string>('');
  const [stats, setStats] = useState<ClassStats | null>(null);
  const [loading, setLoading] = useState(false);
  const [statsLoading, setStatsLoading] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');

  useEffect(() => {
    fetchClasses();
  }, []);

  const fetchClasses = async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/management/attendance/classes');
      const data = await res.json();
      if (Array.isArray(data)) {
        setClasses(data);
      }
    } catch (err) {
      console.error('Error fetching classes:', err);
    } finally {
      setLoading(false);
    }
  };

  const fetchStats = async (className: string) => {
    setStatsLoading(true);
    try {
      const res = await fetch(`/api/management/attendance/stats/${className}`);
      const data = await res.json();
      setStats(data);
    } catch (err) {
      console.error('Error fetching stats:', err);
    } finally {
      setStatsLoading(false);
    }
  };

  const handleClassSelect = (className: string) => {
    setSelectedClass(className);
    fetchStats(className);
  };

  const filteredIndividuals = stats?.individuals.filter(i => 
    i.name.toLowerCase().includes(searchTerm.toLowerCase())
  ) || [];

  const chartData = stats?.individuals.slice(0, 10).map(i => ({
    name: i.name.split(' ')[0],
    frequencia: parseInt(i.p)
  })) || [];

  return (
    <DashboardLayout role="gestao">
      <div className="mb-8">
        <h1 className="text-3xl font-black text-slate-900">Estatísticas e Relatórios</h1>
        <p className="text-slate-500">Análise de assiduidade e alertas de evasão escolar</p>
      </div>

      <div className="grid lg:grid-cols-4 gap-8">
        {/* Sidebar: Classes */}
        <div className="lg:col-span-1 space-y-4">
          <div className="bg-white p-4 rounded-3xl border border-slate-100 shadow-sm">
            <h2 className="text-xs font-black text-slate-400 uppercase tracking-widest mb-4 px-2">Turmas</h2>
            <div className="space-y-1">
              {loading && classes.length === 0 ? (
                <div className="flex items-center justify-center py-8">
                  <Loader2 className="animate-spin text-primary" size={24} />
                </div>
              ) : (
                classes.map((cls) => (
                  <button
                    key={cls}
                    onClick={() => handleClassSelect(cls)}
                    className={`w-full flex items-center justify-between p-3 rounded-2xl text-left transition-all ${
                      selectedClass === cls 
                        ? 'bg-primary text-white shadow-lg shadow-primary/20' 
                        : 'hover:bg-slate-50 text-slate-600'
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <Users size={18} />
                      <span className="font-bold">{cls}</span>
                    </div>
                    <ChevronRight size={16} className={selectedClass === cls ? 'opacity-100' : 'opacity-0'} />
                  </button>
                ))
              )}
            </div>
          </div>
        </div>

        {/* Main: Stats Display */}
        <div className="lg:col-span-3">
          <AnimatePresence mode="wait">
            {!selectedClass ? (
              <motion.div 
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                className="bg-slate-50 border-2 border-dashed border-slate-200 rounded-3xl p-12 flex flex-col items-center justify-center text-center"
              >
                <div className="size-16 rounded-full bg-white flex items-center justify-center text-slate-300 mb-4 shadow-sm">
                  <BarChart3 size={32} />
                </div>
                <h3 className="text-lg font-bold text-slate-900">Selecione uma turma</h3>
                <p className="text-slate-500 max-w-xs">Escolha uma turma para visualizar o relatório de frequência e alertas.</p>
              </motion.div>
            ) : statsLoading ? (
              <div className="flex flex-col items-center justify-center py-20">
                <Loader2 className="animate-spin text-primary mb-4" size={48} />
                <p className="text-slate-500 font-bold">Processando dados da planilha...</p>
              </div>
            ) : stats ? (
              <motion.div
                key={selectedClass}
                initial={{ opacity: 0, x: 20 }}
                animate={{ opacity: 1, x: 0 }}
                className="space-y-8"
              >
                {/* Summary Cards */}
                <div className="grid md:grid-cols-3 gap-6">
                  <div className="bg-white p-6 rounded-3xl border border-slate-100 shadow-sm">
                    <div className="size-12 rounded-2xl bg-blue-50 text-blue-600 flex items-center justify-center mb-4">
                      <Calendar size={24} />
                    </div>
                    <p className="text-slate-500 text-sm font-medium">Total de Aulas</p>
                    <h3 className="text-2xl font-black text-slate-900">{stats.totalClasses}</h3>
                  </div>
                  <div className="bg-white p-6 rounded-3xl border border-slate-100 shadow-sm">
                    <div className="size-12 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center mb-4">
                      <CheckCircle2 size={24} />
                    </div>
                    <p className="text-slate-500 text-sm font-medium">Frequência da Turma</p>
                    <h3 className="text-2xl font-black text-slate-900">{stats.classFrequency}</h3>
                  </div>
                  <div className="bg-white p-6 rounded-3xl border border-slate-100 shadow-sm">
                    <div className="size-12 rounded-2xl bg-red-50 text-red-600 flex items-center justify-center mb-4">
                      <AlertTriangle size={24} />
                    </div>
                    <p className="text-slate-500 text-sm font-medium">Alunos em Alerta</p>
                    <h3 className="text-2xl font-black text-slate-900">
                      {stats.individuals.filter(i => i.alert).length}
                    </h3>
                  </div>
                </div>

                {/* Chart */}
                <div className="bg-white p-6 rounded-3xl border border-slate-100 shadow-sm">
                  <h3 className="font-black text-slate-900 mb-6 px-2">Top 10 Frequência (%)</h3>
                  <div className="h-64 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={chartData}>
                        <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                        <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fontSize: 10, fontWeight: 700, fill: '#64748b' }} />
                        <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 10, fontWeight: 700, fill: '#64748b' }} domain={[0, 100]} />
                        <Tooltip 
                          cursor={{ fill: '#f8fafc' }}
                          contentStyle={{ borderRadius: '16px', border: 'none', boxShadow: '0 10px 15px -3px rgb(0 0 0 / 0.1)' }}
                        />
                        <Bar dataKey="frequencia" radius={[6, 6, 0, 0]}>
                          {chartData.map((entry, index) => (
                            <Cell key={`cell-${index}`} fill={entry.frequencia < 75 ? '#ef4444' : '#1152d4'} />
                          ))}
                        </Bar>
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </div>

                {/* Detailed Table */}
                <div className="space-y-4">
                  <div className="flex items-center justify-between px-2">
                    <h3 className="font-black text-slate-900">Relatório Individual</h3>
                    <div className="relative w-64">
                      <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={16} />
                      <input 
                        type="text"
                        placeholder="Filtrar aluno..."
                        value={searchTerm}
                        onChange={(e) => setSearchTerm(e.target.value)}
                        className="w-full pl-10 pr-4 py-2 bg-white border border-slate-200 rounded-xl text-xs focus:ring-2 focus:ring-primary/20 outline-none"
                      />
                    </div>
                  </div>

                  <div className="bg-white rounded-3xl border border-slate-100 shadow-sm overflow-hidden">
                    <div className="overflow-x-auto">
                      <table className="w-full text-left">
                        <thead>
                          <tr className="bg-slate-50 text-slate-400 text-[10px] font-black uppercase tracking-widest">
                            <th className="px-6 py-4">Aluno</th>
                            <th className="px-6 py-4 text-center">Freq (%)</th>
                            <th className="px-6 py-4 text-center">Faltas (%)</th>
                            <th className="px-6 py-4 text-center">Dia Crítico</th>
                            <th className="px-6 py-4 text-center">Faltas Seguidas</th>
                            <th className="px-6 py-4 text-center">Status</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-50">
                          {filteredIndividuals.map((item, idx) => (
                            <tr key={idx} className="hover:bg-slate-50/50 transition-colors">
                              <td className="px-6 py-4 font-bold text-slate-900">{item.name}</td>
                              <td className="px-6 py-4 text-center font-black text-primary">{item.p}</td>
                              <td className="px-6 py-4 text-center font-bold text-slate-600">{item.f}</td>
                              <td className="px-6 py-4 text-center text-slate-500 text-sm font-medium">{item.criticalDay}</td>
                              <td className="px-6 py-4 text-center">
                                <span className={`font-black ${item.consecutive >= 3 ? 'text-red-500' : 'text-slate-400'}`}>
                                  {item.consecutive}
                                </span>
                              </td>
                              <td className="px-6 py-4 text-center">
                                {item.alert ? (
                                  <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-red-50 text-red-600 text-[10px] font-black uppercase tracking-wider">
                                    <AlertTriangle size={10} />
                                    Alerta
                                  </span>
                                ) : (
                                  <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-50 text-emerald-600 text-[10px] font-black uppercase tracking-wider">
                                    <CheckCircle2 size={10} />
                                    OK
                                  </span>
                                )}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </div>
              </motion.div>
            ) : (
              <div className="bg-red-50 p-8 rounded-3xl border border-red-100 text-center">
                <p className="text-red-600 font-bold">Não foi possível carregar os dados desta turma.</p>
              </div>
            )}
          </AnimatePresence>
        </div>
      </div>
    </DashboardLayout>
  );
}
