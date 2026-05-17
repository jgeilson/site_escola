import { useState, useEffect } from 'react';
import DashboardLayout from '../components/DashboardLayout';
import { 
  Users, 
  Calendar as CalendarIcon, 
  CheckCircle2, 
  XCircle, 
  AlertCircle,
  Loader2,
  ChevronRight,
  Search
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';

interface StudentAttendance {
  name: string;
  status: 'P' | 'F' | 'J' | '-';
}

export default function TeacherAttendance() {
  const [classes, setClasses] = useState<string[]>([]);
  const [selectedClass, setSelectedClass] = useState<string>('');
  const [students, setStudents] = useState<string[]>([]);
  const [attendance, setAttendance] = useState<StudentAttendance[]>([]);
  const [date, setDate] = useState(new Date().toISOString().split('T')[0]);
  const [loading, setLoading] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [message, setMessage] = useState<{ type: 'success' | 'error' | 'info', text: string } | null>(null);

  useEffect(() => {
    fetchClasses();
  }, []);

  useEffect(() => {
    if (selectedClass) {
      fetchStudents(selectedClass);
    }
  }, [selectedClass]);

  useEffect(() => {
    if (selectedClass && date && students.length > 0) {
      loadAttendance();
    }
  }, [date, students]);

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

  const fetchStudents = async (className: string) => {
    setLoading(true);
    setMessage(null);
    try {
      const res = await fetch(`/api/management/attendance/students/${className}`);
      const data = await res.json();
      if (Array.isArray(data)) {
        setStudents(data);
        // Initially set everyone to - (or whatever) until loadAttendance fires
        setAttendance(data.map((name: string) => ({ name, status: '-' })));
      }
    } catch (err) {
      console.error('Error fetching students:', err);
    } finally {
      setLoading(false);
    }
  };

  const loadAttendance = async () => {
    if (!selectedClass || !date) return;
    setLoading(true);
    setMessage(null);
    try {
      const loadRes = await fetch(`/api/management/attendance/load/${selectedClass}/${date}`);
      const loadData = await loadRes.json();

      if (loadData.found && Array.isArray(loadData.attendance)) {
        setAttendance(students.map((name, idx) => ({
          name,
          status: (loadData.attendance[idx] || '-') as 'P' | 'F' | 'J' | '-'
        })));
      } else {
        setMessage({ type: 'info', text: 'Nenhuma presença registrada para esta data.' });
        // Reset to default visually
        setAttendance(students.map(name => ({ name, status: '-' })));
      }
    } catch (err) {
      console.error('Error loading attendance:', err);
      setMessage({ type: 'error', text: 'Erro ao carregar presença.' });
    } finally {
      setLoading(false);
    }
  };

  const handleClassSelect = (className: string) => {
    setSelectedClass(className);
    setMessage(null);
  };

  const filteredAttendance = attendance.filter(a => 
    a.name.toLowerCase().includes(searchTerm.toLowerCase())
  );

  return (
    <DashboardLayout role="docente">
      <div className="mb-8 flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-black text-slate-900">Diário de Frequência</h1>
          <p className="text-slate-500">Acompanhe a chamada diária registrada pela gestão</p>
        </div>
        
        <div className="flex items-center gap-3">
          <div className="relative">
            <CalendarIcon className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={18} />
            <input 
              type="date" 
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="pl-10 pr-4 py-2 bg-white border border-slate-200 rounded-xl text-sm font-medium focus:ring-2 focus:ring-emerald-200 focus:border-emerald-500 outline-none transition-all"
            />
          </div>
        </div>
      </div>

      <div className="grid lg:grid-cols-4 gap-8">
        {/* Sidebar: Classes */}
        <div className="lg:col-span-1 space-y-4">
          <div className="bg-white p-4 rounded-3xl border border-slate-100 shadow-sm">
            <h2 className="text-xs font-black text-slate-400 uppercase tracking-widest mb-4 px-2">Turmas</h2>
            <div className="space-y-1">
              {loading && classes.length === 0 ? (
                <div className="flex items-center justify-center py-8">
                  <Loader2 className="animate-spin text-emerald-600" size={24} />
                </div>
              ) : (
                classes.map((cls) => (
                  <button
                    key={cls}
                    onClick={() => handleClassSelect(cls)}
                    className={`w-full flex items-center justify-between p-3 rounded-2xl text-left transition-all ${
                      selectedClass === cls 
                        ? 'bg-emerald-600 text-white shadow-lg shadow-emerald-200' 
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

        {/* Main: Attendance List */}
        <div className="lg:col-span-3">
          <AnimatePresence mode="wait">
            {!selectedClass ? (
              <motion.div 
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -20 }}
                className="bg-slate-50 border-2 border-dashed border-slate-200 rounded-3xl p-12 flex flex-col items-center justify-center text-center"
              >
                <div className="size-16 rounded-full bg-white flex items-center justify-center text-slate-300 mb-4 shadow-sm">
                  <Users size={32} />
                </div>
                <h3 className="text-lg font-bold text-slate-900">Selecione uma turma</h3>
                <p className="text-slate-500 max-w-xs">Escolha uma turma na lateral para visualizar a chamada do dia.</p>
              </motion.div>
            ) : (
              <motion.div
                key={selectedClass}
                initial={{ opacity: 0, x: 20 }}
                animate={{ opacity: 1, x: 0 }}
                className="space-y-6"
              >
                {/* Search and Stats */}
                <div className="flex flex-col md:flex-row gap-4 items-center justify-between">
                  <div className="relative w-full md:w-72">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={18} />
                    <input 
                      type="text"
                      placeholder="Buscar aluno..."
                      value={searchTerm}
                      onChange={(e) => setSearchTerm(e.target.value)}
                      className="w-full pl-10 pr-4 py-2 bg-white border border-slate-200 rounded-xl text-sm focus:ring-2 focus:ring-emerald-200 outline-none"
                    />
                  </div>

                  {!message && (
                    <div className="flex items-center gap-4 text-sm font-bold">
                      <span className="text-emerald-600 bg-emerald-50 px-3 py-1 rounded-full whitespace-nowrap">
                        {attendance.filter(a => a.status === 'P').length} Presenças
                      </span>
                      <span className="text-red-500 bg-red-50 px-3 py-1 rounded-full whitespace-nowrap">
                        {attendance.filter(a => a.status === 'F').length} Faltas
                      </span>
                    </div>
                  )}
                </div>

                {message && message.type === 'info' && (
                  <div className="bg-amber-50 text-amber-700 p-4 rounded-xl border border-amber-100 flex items-center gap-2 text-sm font-bold">
                    <AlertCircle size={18} />
                    {message.text}
                  </div>
                )}
                
                {message && message.type === 'error' && (
                  <div className="bg-red-50 text-red-700 p-4 rounded-xl border border-red-100 flex items-center gap-2 text-sm font-bold">
                    <XCircle size={18} />
                    {message.text}
                  </div>
                )}

                {/* List */}
                <div className="bg-white rounded-3xl border border-slate-100 shadow-sm overflow-hidden">
                  <div className="overflow-x-auto">
                    <table className="w-full text-left">
                      <thead>
                        <tr className="bg-slate-50 text-slate-400 text-[10px] font-black uppercase tracking-widest">
                          <th className="px-6 py-4">Aluno</th>
                          <th className="px-6 py-4 text-center">Status</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-50">
                        {filteredAttendance.map((student, idx) => {
                          return (
                            <tr key={`${student.name}-${idx}`} className="hover:bg-slate-50/50 transition-colors">
                              <td className="px-6 py-4 font-bold text-slate-900">{student.name}</td>
                              <td className="px-6 py-4 text-center">
                                {student.status === 'P' && (
                                  <span className="inline-flex items-center justify-center gap-1.5 px-3 py-1 bg-emerald-50 text-emerald-700 rounded-full text-xs font-bold w-24">
                                    <CheckCircle2 size={14} /> Presença
                                  </span>
                                )}
                                {student.status === 'F' && (
                                  <span className="inline-flex items-center justify-center gap-1.5 px-3 py-1 bg-red-50 text-red-700 rounded-full text-xs font-bold w-24">
                                    <XCircle size={14} /> Falta
                                  </span>
                                )}
                                {student.status === 'J' && (
                                  <span className="inline-flex items-center justify-center gap-1.5 px-3 py-1 bg-amber-50 text-amber-700 rounded-full text-xs font-bold w-24">
                                    <AlertCircle size={14} /> F. Just.
                                  </span>
                                )}
                                {student.status === '-' && (
                                  <span className="inline-flex items-center justify-center text-slate-400 font-bold w-24">
                                    -
                                  </span>
                                )}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>

              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>
    </DashboardLayout>
  );
}
