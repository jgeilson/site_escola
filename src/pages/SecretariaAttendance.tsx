import { useState, useEffect } from 'react';
import DashboardLayout from '../components/DashboardLayout';
import { 
  Users, 
  Calendar as CalendarIcon, 
  CheckCircle2, 
  XCircle, 
  AlertCircle,
  Save,
  Loader2,
  ChevronRight,
  Search
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';

interface StudentAttendance {
  name: string;
  status: 'P' | 'F' | 'J';
}

export default function SecretariaAttendance() {
  const [classes, setClasses] = useState<string[]>([]);
  const [selectedClass, setSelectedClass] = useState<string>('');
  const [students, setStudents] = useState<string[]>([]);
  const [attendance, setAttendance] = useState<StudentAttendance[]>([]);
  const [date, setDate] = useState(new Date().toISOString().split('T')[0]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [message, setMessage] = useState<{ type: 'success' | 'error', text: string } | null>(null);
  const [saved, setSaved] = useState(false);
  const [isEditing, setIsEditing] = useState(false);

  useEffect(() => {
    fetchClasses();
  }, []);

  useEffect(() => {
    if (selectedClass) {
      fetchStudents(selectedClass);
    }
  }, [selectedClass]);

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
    setSaved(false);
    setIsEditing(false);
    setMessage(null);
    try {
      const res = await fetch(`/api/management/attendance/students/${className}`);
      const data = await res.json();
      if (Array.isArray(data)) {
        setStudents(data);
        setAttendance(data.map(name => ({ name, status: 'P' })));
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
    setSaved(false);
    setIsEditing(false);
    try {
      const loadRes = await fetch(`/api/management/attendance/load/${selectedClass}/${date}`);
      const loadData = await loadRes.json();

      if (loadData.found && Array.isArray(loadData.attendance)) {
        setAttendance(students.map((name, idx) => ({
          name,
          status: (loadData.attendance[idx] || 'P') as 'P' | 'F' | 'J'
        })));
        setIsEditing(true);
        setMessage({ type: 'success', text: 'Presença carregada para edição.' });
      } else {
        setMessage({ type: 'error', text: 'Nenhuma presença encontrada para esta data.' });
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
    setSaved(false);
    setMessage(null);
  };

  const handleStatusChange = (index: number, status: 'P' | 'F' | 'J') => {
    const newAttendance = [...attendance];
    newAttendance[index].status = status;
    setAttendance(newAttendance);
  };

  const handleSave = async () => {
    if (!selectedClass) return;
    setSaving(true);
    setMessage(null);
    try {
      const user = JSON.parse(sessionStorage.getItem('user') || '{}');
      const res = await fetch('/api/management/attendance/save', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          className: selectedClass,
          statusArray: attendance,
          date,
          responsible: `${user.name || 'Secretária'} (Secretaria)`,
          allowUpdate: isEditing
        })
      });
      const data = await res.json();
      if (data.success) {
        setMessage({ type: 'success', text: isEditing ? 'Chamada de secretaria atualizada com sucesso!' : 'Chamada salva com sucesso na planilha!' });
        setSaved(true);
      } else {
        throw new Error(data.error || 'Erro ao salvar');
      }
    } catch (err: any) {
      setMessage({ type: 'error', text: err.message });
    } finally {
      setSaving(false);
    }
  };

  const filteredAttendance = attendance.filter(a => 
    a.name.toLowerCase().includes(searchTerm.toLowerCase())
  );

  return (
    <DashboardLayout role="secretaria">
      <div className="mb-8 flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-black text-slate-900">Lançar Frequência</h1>
          <p className="text-slate-500">Realize ou edite a chamada diária de estudantes para sincronização direta na planilha.</p>
        </div>
        
        <div className="flex items-center gap-3">
          <div className="relative">
            <CalendarIcon className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={18} />
            <input 
              type="date" 
              value={date}
              onChange={(e) => {
                setDate(e.target.value);
                setSaved(false);
                setIsEditing(false);
                setMessage(null);
               }}
              className="pl-10 pr-4 py-2 bg-white border border-slate-200 rounded-xl text-sm font-medium focus:ring-2 focus:ring-indigo-600/20 focus:border-indigo-600 outline-none transition-all"
            />
          </div>
          {selectedClass && (
            <button
              onClick={loadAttendance}
              disabled={loading}
              className="flex items-center gap-2 px-4 py-2 bg-amber-100 text-amber-800 rounded-xl text-sm font-bold hover:bg-amber-200 transition-all disabled:opacity-50"
            >
              Editar Existente
            </button>
          )}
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
                  <Loader2 className="animate-spin text-indigo-600" size={24} />
                </div>
              ) : (
                classes.map((cls) => (
                  <button
                    key={cls}
                    onClick={() => handleClassSelect(cls)}
                    className={`w-full flex items-center justify-between p-3 rounded-2xl text-left transition-all ${
                      selectedClass === cls 
                        ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-600/20' 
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
                <p className="text-slate-500 max-w-xs">Escolha uma turma na lateral para iniciar o lançamento da presença.</p>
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
                      className="w-full pl-10 pr-4 py-2 bg-white border border-slate-200 rounded-xl text-sm focus:ring-2 focus:ring-indigo-600/20 outline-none"
                    />
                  </div>

                  <div className="flex items-center gap-4 text-sm font-bold">
                    <div className="hidden sm:flex gap-2 mr-2">
                      <button 
                        onClick={() => setAttendance(attendance.map(a => ({ ...a, status: 'F' })))}
                        className="text-[10px] uppercase tracking-wider bg-red-100 text-red-700 px-3 py-1.5 rounded-lg hover:bg-red-200 transition-colors"
                      >
                        Todos Faltas
                      </button>
                    </div>
                    <span className="text-emerald-600 bg-emerald-50 px-3 py-1 rounded-full whitespace-nowrap">
                      {attendance.filter(a => a.status === 'P').length} P
                    </span>
                    <span className="text-red-500 bg-red-50 px-3 py-1 rounded-full whitespace-nowrap">
                      {attendance.filter(a => a.status === 'F').length} F
                    </span>
                  </div>
                </div>

                {/* List */}
                <div className="bg-white rounded-3xl border border-slate-100 shadow-sm overflow-hidden">
                  <div className="overflow-x-auto">
                    <table className="w-full text-left">
                      <thead>
                        <tr className="bg-slate-50 text-slate-400 text-[10px] font-black uppercase tracking-widest">
                          <th className="px-6 py-4">Aluno</th>
                          <th className="px-6 py-4 text-center">Presença</th>
                          <th className="px-6 py-4 text-center">Falta</th>
                          <th className="px-6 py-4 text-center">Justificado</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-50">
                        {filteredAttendance.map((student, idx) => {
                          const originalIdx = attendance.findIndex(a => a.name === student.name);
                          return (
                            <tr key={`${student.name}-${idx}`} className="hover:bg-slate-50/50 transition-colors">
                              <td className="px-6 py-4 font-bold text-slate-900">{student.name}</td>
                              <td className="px-6 py-4 text-center">
                                <button 
                                  onClick={() => handleStatusChange(originalIdx, 'P')}
                                  className={`size-10 rounded-xl inline-flex items-center justify-center transition-all ${
                                    student.status === 'P' 
                                      ? 'bg-emerald-500 text-white shadow-lg shadow-emerald-200' 
                                      : 'bg-slate-50 text-slate-300 hover:bg-slate-100'
                                  }`}
                                >
                                  <CheckCircle2 size={20} />
                                </button>
                              </td>
                              <td className="px-6 py-4 text-center">
                                <button 
                                  onClick={() => handleStatusChange(originalIdx, 'F')}
                                  className={`size-10 rounded-xl inline-flex items-center justify-center transition-all ${
                                    student.status === 'F' 
                                      ? 'bg-red-500 text-white shadow-lg shadow-red-200' 
                                      : 'bg-slate-50 text-slate-300 hover:bg-slate-100'
                                  }`}
                                >
                                  <XCircle size={20} />
                                </button>
                              </td>
                              <td className="px-6 py-4 text-center">
                                <button 
                                  onClick={() => handleStatusChange(originalIdx, 'J')}
                                  className={`size-10 rounded-xl inline-flex items-center justify-center transition-all ${
                                    student.status === 'J' 
                                      ? 'bg-amber-500 text-white shadow-lg shadow-amber-200' 
                                      : 'bg-slate-50 text-slate-300 hover:bg-slate-100'
                                  }`}
                                >
                                  <AlertCircle size={20} />
                                </button>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>

                {/* Actions */}
                <div className="flex flex-col gap-4">
                  {message && (
                    <motion.div 
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      className={`p-4 rounded-2xl flex items-center gap-3 ${
                        message.type === 'success' ? 'bg-emerald-50 text-emerald-700' : 'bg-red-50 text-red-700'
                      }`}
                    >
                      {message.type === 'success' ? <CheckCircle2 size={20} /> : <AlertCircle size={20} />}
                      <span className="font-bold text-sm">{message.text}</span>
                    </motion.div>
                  )}

                  {!saved && (
                    <button
                      onClick={handleSave}
                      disabled={saving || attendance.length === 0}
                      className="w-full bg-indigo-600 text-white py-4 rounded-2xl font-black flex items-center justify-center gap-2 hover:bg-indigo-700 disabled:opacity-50 disabled:cursor-not-allowed transition-all shadow-xl shadow-indigo-600/20"
                    >
                      {saving ? (
                        <>
                          <Loader2 className="animate-spin" size={20} />
                          Salvando na planilha de presença...
                        </>
                      ) : (
                        <>
                          <Save size={20} />
                          {isEditing ? 'Atualizar Presenças' : 'Salvar no Diário Escolar'}
                        </>
                      )}
                    </button>
                  )}
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>
    </DashboardLayout>
  );
}
