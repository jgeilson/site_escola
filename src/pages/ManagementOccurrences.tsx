import { useEffect, useState } from 'react';
import DashboardLayout from '../components/DashboardLayout';
import OccurrencesList from '../components/OccurrencesList';
import { Loader2 } from 'lucide-react';

export default function ManagementOccurrences() {
  const [user, setUser] = useState({ name: 'Carregando...', meta: '' });
  const [occurrences, setOccurrences] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchOccurrences = async () => {
    setIsLoading(true);
    try {
      const response = await fetch('/api/management/occurrences');
      if (!response.ok) throw new Error('Falha ao carregar ocorrências');
      const data = await response.json();
      setOccurrences(data);
    } catch (err) {
      setError('Erro ao carregar dados das planilhas');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    const userData = JSON.parse(localStorage.getItem('user') || '{"name": "Gestor", "role": "gestao"}');
    setUser({ name: userData.name, meta: userData.role === 'gestao' ? 'Gestão' : userData.role });
    fetchOccurrences();
  }, []);

  return (
    <DashboardLayout role="gestao" userName={user.name} userMeta={user.meta}>
      {isLoading ? (
        <div className="flex items-center justify-center min-h-[400px]">
          <Loader2 className="animate-spin text-slate-400" size={40} />
        </div>
      ) : error ? (
        <div className="p-8 text-center bg-red-50 text-red-600 rounded-2xl border border-red-100">
          {error}
        </div>
      ) : (
        <OccurrencesList 
          occurrences={occurrences} 
          title="Gestão de Ocorrências" 
          showAddButton={true}
          onOccurrenceAdded={fetchOccurrences}
          currentUser={user.name}
        />
      )}
    </DashboardLayout>
  );
}
