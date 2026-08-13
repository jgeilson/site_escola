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
  creator?: string;
}

interface OccurrencesListProps {
  occurrences: Occurrence[];
  showAddButton?: boolean;
  title?: string;
  onOccurrenceAdded?: () => void;
  currentUser: string;
}

export const OCCURRENCE_TYPES = [
  'Atraso',
  'Indisciplina em sala',
  'Falta de material',
  'Conflito entre alunos',
  'Uso indevido de celular',
  'Desrespeito ao professor/equipe',
  'Não realizou tarefa',
  'Saída antecipada / Evasão',
  'Uniforme inadequado',
  'Agressão verbal/física',
  'Danificação de patrimônio',
  'Uso de cigarro / eletrônico (vape)',
  'Cola / Fraude em avaliação',
  'Uso de linguagem imprópria',
  'Elogio / Destaque Positivo',
  'Outros'
];

export default function OccurrencesList({ 
  occurrences, 
  showAddButton = false,
  title = "Registro de Ocorrências",
  onOccurrenceAdded,
  currentUser
}: OccurrencesListProps) {
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [students, setStudents] = useState<any[]>([]);
  const [classes, setClasses] = useState<string[]>([]);
  const [editingOccurrence, setEditingOccurrence] = useState<Occurrence | null>(null);
  const [addendum, setAddendum] = useState('');
  const [selectedTypes, setSelectedTypes] = useState<string[]>([]);
  const [customType, setCustomType] = useState('');
  const [newOccurrence, setNewOccurrence] = useState({
    student: '',
    class: '',
    type: '',
    date: new Date().toISOString().split('T')[0],
    description: '',
    severity: 'baixa' as const
  });

  React.useEffect(() => {
    const fetchClasses = async () => {
      try {
        const response = await fetch('/api/management/classes');
        if (response.ok) {
          const data = await response.json();
          setClasses(data);
        }
      } catch (error) {
        console.error('Error fetching classes:', error);
      }
    };
    fetchClasses();
  }, []);

  const fetchStudents = async (className: string) => {
    try {
      const response = await fetch(`/api/management/students?className=${className}`);
      if (response.ok) {
        const data = await response.json();
        setStudents(data);
      }
    } catch (error) {
      console.error('Error fetching students:', error);
    }
  };

  const handleClassChange = (className: string) => {
    setNewOccurrence({...newOccurrence, class: className, student: ''});
    fetchStudents(className);
  };

  const handleToggleType = (type: string) => {
    if (selectedTypes.includes(type)) {
      setSelectedTypes(selectedTypes.filter(t => t !== type));
    } else {
      setSelectedTypes([...selectedTypes, type]);
    }
  };

  const handleEdit = (occ: Occurrence) => {
    setEditingOccurrence(occ);
    setAddendum('');
    
    // Parse existing types
    if (occ.type) {
      const parsed = occ.type.split(',').map(s => s.trim());
      const knownTypes = parsed.filter(p => OCCURRENCE_TYPES.includes(p));
      const unknownTypes = parsed.filter(p => !OCCURRENCE_TYPES.includes(p));
      if (unknownTypes.length > 0) {
        knownTypes.push('Outros');
        setCustomType(unknownTypes.join(', '));
      } else {
        setCustomType('');
      }
      setSelectedTypes(knownTypes);
    } else {
      setSelectedTypes([]);
      setCustomType('');
    }

    setNewOccurrence({
      student: occ.student,
      class: occ.class,
      type: occ.type,
      date: occ.date,
      description: occ.description,
      severity: occ.severity
    });
    fetchStudents(occ.class);
    setIsModalOpen(true);
  };

  const handleDeactivate = async (id: string) => {
    if (!confirm('Tem certeza que deseja desativar esta ocorrência?')) return;
    try {
      const response = await fetch(`/api/management/occurrences/${id}`, { 
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'deactivate', user: currentUser })
      });
      if (response.ok) {
        alert('Ocorrência desativada com sucesso.');
        if (onOccurrenceAdded) onOccurrenceAdded();
      } else {
        alert('Erro ao desativar ocorrência');
      }
    } catch (error) {
      console.error('Error deactivating occurrence:', error);
    }
  };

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

    const isCreator = !editingOccurrence || !editingOccurrence.creator || editingOccurrence.creator === currentUser;

    if (!editingOccurrence || isCreator) {
      if (selectedTypes.length === 0) {
        alert('Por favor, selecione pelo menos um tipo de ocorrência.');
        return;
      }
    }

    setIsSubmitting(true);
    try {
      let finalType = selectedTypes.filter(t => t !== 'Outros').join(', ');
      if (selectedTypes.includes('Outros') && customType.trim()) {
        finalType = finalType ? `${finalType}, ${customType.trim()}` : customType.trim();
      }

      const occurrencePayload = {
        ...newOccurrence,
        type: finalType || newOccurrence.type || 'Outros'
      };

      const url = editingOccurrence ? `/api/management/occurrences/${editingOccurrence.id}` : '/api/management/occurrences';
      const method = editingOccurrence ? 'PUT' : 'POST';
      
      let body: any = {};
      if (!editingOccurrence) {
         body = { occurrence: occurrencePayload, creator: currentUser };
      } else if (isCreator) {
         body = { action: 'edit', occurrence: occurrencePayload, user: currentUser };
      } else {
         body = { action: 'addendum', addendum, user: currentUser };
      }

      const response = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });

      if (response.ok) {
        setIsModalOpen(false);
        setEditingOccurrence(null);
        setAddendum('');
        setSelectedTypes([]);
        setCustomType('');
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
      console.error('Error saving occurrence:', error);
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
            onClick={() => {
              setEditingOccurrence(null);
              setSelectedTypes([]);
              setCustomType('');
              setNewOccurrence({
                student: '',
                class: '',
                type: '',
                date: new Date().toISOString().split('T')[0],
                description: '',
                severity: 'baixa'
              });
              setIsModalOpen(true);
            }}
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
                <th className="px-6 py-5">Tipo(s)</th>
                <th className="px-6 py-5">Data</th>
                <th className="px-6 py-5">Severidade</th>
                <th className="px-6 py-5">Criador</th>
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
                  <td className="px-6 py-4">
                    <div className="flex flex-wrap gap-1 max-w-xs">
                      {item.type ? item.type.split(',').map((t, idx) => (
                        <span key={idx} className="px-2 py-0.5 bg-slate-100 text-slate-700 text-xs font-semibold rounded-md border border-slate-200/60">
                          {t.trim()}
                        </span>
                      )) : <span className="text-slate-400 text-xs italic">Não informado</span>}
                    </div>
                  </td>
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
                  <td className="px-6 py-4 text-slate-500 text-sm">{item.creator || 'N/A'}</td>
                  <td className="px-6 py-4 flex gap-2">
                    <button 
                      onClick={() => handleEdit(item)}
                      className="text-blue-600 text-xs font-bold hover:underline"
                    >
                      Editar
                    </button>
                    <button 
                      onClick={() => handleDeactivate(item.id)}
                      className="text-red-600 text-xs font-bold hover:underline"
                    >
                      Desativar
                    </button>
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
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-50 flex items-center justify-center p-3 sm:p-4 overflow-hidden">
          <div className="bg-white w-full max-w-lg rounded-3xl shadow-2xl overflow-hidden max-h-[92vh] flex flex-col my-auto">
            <div className="px-6 py-4 border-b border-slate-100 flex justify-between items-center shrink-0">
              <h2 className="text-lg sm:text-xl font-black text-slate-900">
                {!editingOccurrence 
                  ? 'Nova Ocorrência' 
                  : (!editingOccurrence.creator || editingOccurrence.creator === currentUser 
                     ? 'Editar Ocorrência' 
                     : 'Adicionar Adendo')}
              </h2>
              <button onClick={() => { setIsModalOpen(false); setEditingOccurrence(null); }} className="text-slate-400 hover:text-slate-600">
                <X size={22} />
              </button>
            </div>
            <form onSubmit={handleSubmit} className="p-5 sm:p-6 space-y-3.5 overflow-y-auto flex-1">
              {editingOccurrence && editingOccurrence.creator && editingOccurrence.creator !== currentUser ? (
                <div className="space-y-3">
                  <div className="p-3.5 bg-slate-50 border border-slate-100 rounded-xl space-y-1.5 text-xs">
                    <p><strong>Aluno:</strong> {editingOccurrence.student} (Turma {editingOccurrence.class})</p>
                    <p><strong>Data:</strong> {new Date(editingOccurrence.date).toLocaleDateString('pt-BR')}</p>
                    <p><strong>Tipo:</strong> {editingOccurrence.type} - {editingOccurrence.severity.toUpperCase()}</p>
                    <p><strong>Criador:</strong> {editingOccurrence.creator}</p>
                    <div className="mt-2 pt-2 border-t border-slate-200">
                      <strong>Descrição Original:</strong>
                      <p className="whitespace-pre-wrap text-slate-600 mt-1">{editingOccurrence.description}</p>
                    </div>
                  </div>
                  <div className="space-y-1">
                    <label className="text-xs font-bold text-slate-500 uppercase">Adicionar Novo Adendo / Comentário</label>
                    <textarea 
                      required
                      value={addendum}
                      onChange={e => setAddendum(e.target.value)}
                      className="w-full px-4 py-2.5 bg-white border border-slate-200 rounded-xl focus:ring-2 focus:ring-primary outline-none text-xs h-20 resize-none"
                      placeholder="Descreva a atualização ou acompanhamento..."
                    />
                  </div>
                </div>
              ) : (
                <>
                  <div className="grid grid-cols-2 gap-3">
                    <div className="space-y-1">
                      <label className="text-[11px] font-bold text-slate-500 uppercase">Turma</label>
                      <select 
                        required
                        value={newOccurrence.class}
                        onChange={e => handleClassChange(e.target.value)}
                        className="w-full px-3 py-2.5 bg-slate-50 border border-slate-100 rounded-xl focus:ring-2 focus:ring-primary outline-none text-xs"
                      >
                        <option value="">Selecione a turma</option>
                        {classes.map(c => <option key={c} value={c}>{c}</option>)}
                      </select>
                    </div>
                    <div className="space-y-1">
                      <label className="text-[11px] font-bold text-slate-500 uppercase">Aluno</label>
                      <select 
                        required
                        disabled={!newOccurrence.class}
                        value={newOccurrence.student}
                        onChange={e => setNewOccurrence({...newOccurrence, student: e.target.value})}
                        className="w-full px-3 py-2.5 bg-slate-50 border border-slate-100 rounded-xl focus:ring-2 focus:ring-primary outline-none text-xs disabled:opacity-50"
                      >
                        <option value="">{newOccurrence.class ? 'Selecione o aluno' : 'Selecione a turma primeiro'}</option>
                        {students.map((s, idx) => <option key={`${s.id}-${idx}`} value={s.name}>{s.name}</option>)}
                      </select>
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <div className="flex justify-between items-center">
                      <label className="text-[11px] font-bold text-slate-500 uppercase">
                        Tipos de Ocorrência (selecione uma ou mais)
                      </label>
                      <span className="text-[10px] font-bold text-primary">
                        {selectedTypes.length} selecionado(s)
                      </span>
                    </div>
                    <div className="flex flex-wrap gap-1 max-h-32 overflow-y-auto p-2 bg-slate-50 border border-slate-100 rounded-xl">
                      {OCCURRENCE_TYPES.map(t => {
                        const isSelected = selectedTypes.includes(t);
                        return (
                          <button
                            key={t}
                            type="button"
                            onClick={() => handleToggleType(t)}
                            className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition-all border ${
                              isSelected 
                                ? 'bg-primary text-white border-primary shadow-sm' 
                                : 'bg-white text-slate-600 border-slate-200 hover:border-slate-300 hover:bg-slate-100/50'
                            }`}
                          >
                            {isSelected ? '✓ ' : '+ '}{t}
                          </button>
                        );
                      })}
                    </div>
                    {selectedTypes.includes('Outros') && (
                      <input 
                        type="text"
                        placeholder="Especifique o outro tipo de ocorrência..."
                        value={customType}
                        onChange={e => setCustomType(e.target.value)}
                        className="w-full mt-1.5 px-3 py-2 bg-white border border-slate-200 rounded-xl text-xs font-medium focus:ring-2 focus:ring-primary outline-none"
                      />
                    )}
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div className="space-y-1">
                      <label className="text-[11px] font-bold text-slate-500 uppercase">Data da Ocorrência</label>
                      <input 
                        required
                        type="date" 
                        value={newOccurrence.date}
                        onChange={e => setNewOccurrence({...newOccurrence, date: e.target.value})}
                        className="w-full px-3 py-2.5 bg-slate-50 border border-slate-100 rounded-xl focus:ring-2 focus:ring-primary outline-none text-xs"
                      />
                    </div>

                    <div className="space-y-1">
                      <label className="text-[11px] font-bold text-slate-500 uppercase">Severidade</label>
                      <div className="flex gap-1.5 h-[38px] items-center">
                        {(['baixa', 'media', 'alta'] as const).map(s => (
                          <button
                            key={s}
                            type="button"
                            onClick={() => setNewOccurrence({...newOccurrence, severity: s})}
                            className={`flex-1 py-2 rounded-lg text-[10px] font-black uppercase border transition-all h-full ${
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
                  </div>

                  <div className="space-y-1">
                    <label className="text-[11px] font-bold text-slate-500 uppercase">Descrição</label>
                    <textarea 
                      required
                      value={newOccurrence.description}
                      onChange={e => setNewOccurrence({...newOccurrence, description: e.target.value})}
                      className="w-full px-3 py-2.5 bg-slate-50 border border-slate-100 rounded-xl focus:ring-2 focus:ring-primary outline-none text-xs h-20 resize-none"
                      placeholder="Detalhes da ocorrência..."
                    />
                  </div>
                </>
              )}

              <button 
                disabled={isSubmitting}
                className="w-full py-3 bg-primary text-white rounded-xl font-bold shadow-lg shadow-primary/20 hover:opacity-90 transition-all flex items-center justify-center gap-2 text-sm disabled:opacity-50 mt-2"
              >
                {isSubmitting ? <Loader2 className="animate-spin" size={18} /> : (editingOccurrence ? 'Salvar Alterações' : 'Salvar Ocorrência')}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
