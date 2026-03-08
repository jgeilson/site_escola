import React, { useState } from 'react';
import { AlertTriangle, Calendar, User, Search, Plus, X, Loader2 } from 'lucide-react';

interface Occurrence {
  id: string;
  student: string;
  class: string;
  type: string;
  date: string;
  description: string;
  severity: 'baixa' | 'media' | 'alta';
}

interface OccurrencesListProps {
  occurrences: Occurrence[];
  showAddButton?: boolean;
  title?: string;
  onOccurrenceAdded?: () => void;
}

export default function OccurrencesList({ 
  occurrences, 
  showAddButton = false,
  title = "Registro de Ocorrências",
  onOccurrenceAdded
}: OccurrencesListProps) {
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [newOccurrence, setNewOccurrence] = useState({
    student: '',
    class: '',
    type: '',
    date: new Date().toISOString().split('T')[0],
    description: '',
    severity: 'baixa' as const
  });

  const severityColors = {
    baixa: 'bg-blue-100 text-blue-700',
    media: 'bg-amber-100 text-amber-700',
    alta: 'bg-red-100 text-red-700',
  };

  const filteredOccurrences = occurrences.filter(occ => 
    occ.student.toLowerCase().includes(searchTerm.toLowerCase()) ||
    occ.class.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    try {
      const response = await fetch('/api/management/occurrences', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(newOccurrence),
      });

      if (response.ok) {
        setIsModalOpen(false);
        setNewOccurrence({
          student: '',
          class: '',
          type: '',
          date: new Date().toISOString().split('T')[0],
          description: '',
          severity: 'baixa'
        });
        if (onOccurrenceAdded) onOccurrenceAdded();
      }
    } catch (error) {
      console.error('Error adding occurrence:', error);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <h1 className="text-3xl font-black text-slate-900">{title}</h1>
          <p className="text-slate-500">Gestão e acompanhamento disciplinar.</p>
        </div>
        {showAddButton && (
          <button 
            onClick={() => setIsModalOpen(true)}
            className="flex items-center gap-2 bg-primary text-white px-6 py-3 rounded-xl font-bold hover:opacity-90 transition-all shadow-lg shadow-primary/20"
          >
            <Plus size={20} />
            Nova Ocorrência
          </button>
        )}
      </div>

      <div className="bg-white rounded-3xl border border-slate-100 shadow-sm overflow-hidden">
        <div className="p-6 border-b border-slate-50 flex flex-col md:flex-row gap-4">
          <div className="relative flex-1">
            <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" size={18} />
            <input 
              type="text" 
              placeholder="Buscar por aluno ou turma..." 
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-12 pr-4 py-3 bg-slate-50 border border-slate-100 rounded-xl focus:ring-2 focus:ring-primary outline-none text-sm"
            />
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left">
            <thead>
              <tr className="bg-slate-50 text-slate-400 text-[10px] font-black uppercase tracking-widest">
                <th className="px-6 py-5">Aluno</th>
                <th className="px-6 py-5">Turma</th>
                <th className="px-6 py-5">Tipo</th>
                <th className="px-6 py-5">Data</th>
                <th className="px-6 py-5">Severidade</th>
                <th className="px-6 py-5">Ações</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-50">
              {filteredOccurrences.length > 0 ? filteredOccurrences.map((item) => (
                <tr key={item.id} className="hover:bg-slate-50/50 transition-colors group">
                  <td className="px-6 py-4">
                    <div className="flex items-center gap-3">
                      <div className="size-8 rounded-lg bg-slate-100 flex items-center justify-center text-slate-400">
                        <User size={16} />
                      </div>
                      <p className="font-bold text-slate-900 text-sm">{item.student}</p>
                    </div>
                  </td>
                  <td className="px-6 py-4 text-slate-500 text-sm">{item.class}</td>
                  <td className="px-6 py-4 text-slate-500 text-sm font-medium">{item.type}</td>
                  <td className="px-6 py-4">
                    <div className="flex items-center gap-2 text-slate-400 text-xs">
                      <Calendar size={14} />
                      {item.date}
                    </div>
                  </td>
                  <td className="px-6 py-4">
                    <span className={`px-3 py-1 rounded-full text-[10px] font-black uppercase ${severityColors[item.severity]}`}>
                      {item.severity}
                    </span>
                  </td>
                  <td className="px-6 py-4">
                    <button className="text-primary text-xs font-bold hover:underline">Ver Detalhes</button>
                  </td>
                </tr>
              )) : (
                <tr>
                  <td colSpan={6} className="px-6 py-10 text-center text-slate-400 text-sm italic">
                    Nenhuma ocorrência encontrada.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Modal Nova Ocorrência */}
      {isModalOpen && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white w-full max-w-lg rounded-3xl shadow-2xl overflow-hidden">
            <div className="p-6 border-b border-slate-100 flex justify-between items-center">
              <h2 className="text-xl font-black text-slate-900">Nova Ocorrência</h2>
              <button onClick={() => setIsModalOpen(false)} className="text-slate-400 hover:text-slate-600">
                <X size={24} />
              </button>
            </div>
            <form onSubmit={handleSubmit} className="p-6 space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1">
                  <label className="text-xs font-bold text-slate-500 uppercase">Aluno</label>
                  <input 
                    required
                    type="text" 
                    value={newOccurrence.student}
                    onChange={e => setNewOccurrence({...newOccurrence, student: e.target.value})}
                    className="w-full px-4 py-3 bg-slate-50 border border-slate-100 rounded-xl focus:ring-2 focus:ring-primary outline-none text-sm"
                    placeholder="Nome do aluno"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-bold text-slate-500 uppercase">Turma</label>
                  <input 
                    required
                    type="text" 
                    value={newOccurrence.class}
                    onChange={e => setNewOccurrence({...newOccurrence, class: e.target.value})}
                    className="w-full px-4 py-3 bg-slate-50 border border-slate-100 rounded-xl focus:ring-2 focus:ring-primary outline-none text-sm"
                    placeholder="Ex: 3º Ano A"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1">
                  <label className="text-xs font-bold text-slate-500 uppercase">Tipo</label>
                  <input 
                    required
                    type="text" 
                    value={newOccurrence.type}
                    onChange={e => setNewOccurrence({...newOccurrence, type: e.target.value})}
                    className="w-full px-4 py-3 bg-slate-50 border border-slate-100 rounded-xl focus:ring-2 focus:ring-primary outline-none text-sm"
                    placeholder="Ex: Atraso"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-bold text-slate-500 uppercase">Data</label>
                  <input 
                    required
                    type="date" 
                    value={newOccurrence.date}
                    onChange={e => setNewOccurrence({...newOccurrence, date: e.target.value})}
                    className="w-full px-4 py-3 bg-slate-50 border border-slate-100 rounded-xl focus:ring-2 focus:ring-primary outline-none text-sm"
                  />
                </div>
              </div>

              <div className="space-y-1">
                <label className="text-xs font-bold text-slate-500 uppercase">Severidade</label>
                <div className="flex gap-2">
                  {(['baixa', 'media', 'alta'] as const).map(s => (
                    <button
                      key={s}
                      type="button"
                      onClick={() => setNewOccurrence({...newOccurrence, severity: s})}
                      className={`flex-1 py-2 rounded-lg text-[10px] font-black uppercase border transition-all ${
                        newOccurrence.severity === s 
                        ? severityColors[s] + ' border-transparent ring-2 ring-offset-1 ring-slate-200' 
                        : 'bg-white border-slate-200 text-slate-400'
                      }`}
                    >
                      {s}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-1">
                <label className="text-xs font-bold text-slate-500 uppercase">Descrição</label>
                <textarea 
                  required
                  value={newOccurrence.description}
                  onChange={e => setNewOccurrence({...newOccurrence, description: e.target.value})}
                  className="w-full px-4 py-3 bg-slate-50 border border-slate-100 rounded-xl focus:ring-2 focus:ring-primary outline-none text-sm h-24 resize-none"
                  placeholder="Detalhes da ocorrência..."
                />
              </div>

              <button 
                disabled={isSubmitting}
                className="w-full py-4 bg-primary text-white rounded-xl font-bold shadow-xl shadow-primary/20 hover:opacity-90 transition-all flex items-center justify-center gap-2 disabled:opacity-50"
              >
                {isSubmitting ? <Loader2 className="animate-spin" size={20} /> : 'Salvar Ocorrência'}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
