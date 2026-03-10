import { useState, useEffect } from 'react';
import DashboardLayout from '../components/DashboardLayout';
import { FileText, Download, TrendingUp, Filter, Loader2, BrainCircuit } from 'lucide-react';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, PieChart, Pie, Cell } from 'recharts';
import { GoogleGenAI } from "@google/genai";

export default function ManagementOccurrenceReports() {
  const [occurrences, setOccurrences] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedStudent, setSelectedStudent] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [aiReport, setAiReport] = useState('');
  const [loadingReport, setLoadingReport] = useState(false);

  useEffect(() => {
    fetch('/api/management/occurrences')
      .then(res => res.json())
      .then(data => {
        setOccurrences(data);
        setLoading(false);
      })
      .catch(err => {
        console.error('Error fetching occurrences:', err);
        setLoading(false);
      });
  }, []);

  const generateAiReport = async () => {
    if (!selectedStudent || filteredOccurrences.length === 0) return;
    
    setLoadingReport(true);
    setAiReport('');
    
    try {
      const apiKey = process.env.GEMINI_API_KEY?.trim();
      console.log('Generating report with key length:', apiKey?.length);
      
      if (!apiKey) {
        throw new Error('API Key do Gemini não encontrada no ambiente.');
      }

      const ai = new GoogleGenAI({ apiKey });
      
      const prompt = `Você é um Coordenador Pedagógico com anos de experiência em mediação escolar. Sua tarefa é escrever um parecer pedagógico sobre o estudante ${selectedStudent} para ser entregue aos pais/responsáveis.
      
      Baseie-se nestas informações brutas de ocorrências:
      ${filteredOccurrences.map(o => `- Data: ${o.date}, Tipo: ${o.type}, Severidade: ${o.severity}, Descrição: ${o.description}`).join('\n')}
      
      Instruções cruciais para a escrita (para parecer humano):
      - Escreva um texto fluido, em parágrafos, evitando listas numeradas ou tópicos.
      - NÃO use introduções genéricas de IA (ex: "Aqui está o relatório", "Com base nos dados..."). Comece diretamente o assunto.
      - NÃO use conclusões robóticas (ex: "Espero que isso ajude").
      - Identifique se os comportamentos são padrões (como atrasos ou indisciplina recorrente) ou se são fatos isolados, observando se há uma trajetória de melhora.
      - O tom deve ser de "parceria" com a família: sério, mas acolhedor e focado no desenvolvimento do jovem.
      - Integre as recomendações para os pais de forma natural no último parágrafo, como um convite à colaboração.
      - Use um vocabulário pedagógico natural (ex: "percebemos uma resistência em...", "notamos um avanço na autonomia...", "é importante fortalecermos o vínculo...").`;

      const response = await ai.models.generateContent({
        model: "gemini-3-flash-preview",
        contents: prompt,
      });
      
      setAiReport(response.text || 'Não foi possível gerar o relatório.');
    } catch (err: any) {
      console.error('Error generating AI report:', err);
      setAiReport(`Erro ao gerar relatório: ${err.message || 'Erro desconhecido'}`);
    } finally {
      setLoadingReport(false);
    }
  };

  const filteredOccurrences = occurrences.filter(occ => {
    const matchStudent = selectedStudent ? occ.student === selectedStudent : true;
    const matchStart = startDate ? new Date(occ.date) >= new Date(startDate) : true;
    const matchEnd = endDate ? new Date(occ.date) <= new Date(endDate) : true;
    return matchStudent && matchStart && matchEnd;
  });

  const students = Array.from(new Set(occurrences.map(o => o.student))).sort();

  const occurrencesByType = filteredOccurrences.reduce((acc: any, curr: any) => {
    acc[curr.type] = (acc[curr.type] || 0) + 1;
    return acc;
  }, {});

  const dataByType = Object.entries(occurrencesByType).map(([name, value]) => ({ name, value }));

  const occurrencesBySeverity = filteredOccurrences.reduce((acc: any, curr: any) => {
    acc[curr.severity] = (acc[curr.severity] || 0) + 1;
    return acc;
  }, {});

  const dataBySeverity = Object.entries(occurrencesBySeverity).map(([name, value]) => ({ name, value }));
  const COLORS = ['#1152d4', '#10b981', '#f59e0b', '#ef4444'];

  if (loading) {
    return (
      <DashboardLayout role="gestao" userName="Dra. Ana Paula" userMeta="Diretora Geral">
        <div className="flex items-center justify-center h-64">
          <Loader2 className="animate-spin text-primary" size={48} />
        </div>
      </DashboardLayout>
    );
  }

  return (
    <DashboardLayout role="gestao" userName="Dra. Ana Paula" userMeta="Diretora Geral">
      <div className="hidden print:block mb-8">
        <h1 className="text-4xl font-black text-slate-900">Relatório de Ocorrências</h1>
        <p className="text-slate-500">Gerado em: {new Date().toLocaleDateString('pt-BR')}</p>
        {selectedStudent && <p className="text-slate-700 font-bold">Estudante: {selectedStudent}</p>}
        {(startDate || endDate) && <p className="text-slate-700">Período: {startDate || 'Início'} a {endDate || 'Hoje'}</p>}
      </div>

      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 mb-8 no-print">
        <div>
          <h1 className="text-3xl font-black text-slate-900">Relatórios de Ocorrências</h1>
          <p className="text-slate-500">Análise estatística e tendências disciplinares.</p>
        </div>
        <div className="flex gap-2">
          <button 
            onClick={() => window.print()}
            className="flex items-center gap-2 bg-slate-900 text-white px-6 py-3 rounded-xl font-bold hover:bg-primary transition-all shadow-lg shadow-slate-900/10"
          >
            <Download size={20} />
            Exportar Relatório
          </button>
        </div>
      </div>

      <div className="bg-white p-6 rounded-3xl border border-slate-100 shadow-sm mb-8 no-print">
        <h3 className="font-bold text-slate-900 mb-4">Filtros de Relatório Individual</h3>
        <div className="grid md:grid-cols-3 gap-4">
          <select 
            value={selectedStudent} 
            onChange={e => {
              setSelectedStudent(e.target.value);
              setAiReport('');
            }}
            className="border border-slate-200 rounded-xl p-3"
          >
            <option value="">Todos os Estudantes</option>
            {students.map(s => <option key={s} value={s}>{s}</option>)}
          </select>
          <input type="date" value={startDate} onChange={e => setStartDate(e.target.value)} className="border border-slate-200 rounded-xl p-3" />
          <input type="date" value={endDate} onChange={e => setEndDate(e.target.value)} className="border border-slate-200 rounded-xl p-3" />
        </div>
      </div>

      <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-6 mb-10">
        <div className="bg-white p-6 rounded-3xl border border-slate-100 shadow-sm">
          <p className="text-slate-500 text-sm font-medium">Total de Ocorrências</p>
          <h3 className="text-2xl font-black text-slate-900">{filteredOccurrences.length}</h3>
        </div>
      </div>

      <div className="grid lg:grid-cols-3 gap-8">
        <div className="lg:col-span-2 bg-white p-8 rounded-3xl border border-slate-100 shadow-sm">
          <div className="flex justify-between items-center mb-6">
            <h2 className="font-black text-slate-900">Ocorrências por Tipo</h2>
            <TrendingUp size={20} className="text-primary" />
          </div>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={dataByType}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="name" />
                <YAxis />
                <Tooltip />
                <Bar dataKey="value" fill="#1152d4" />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
        <div className="bg-white p-8 rounded-3xl border border-slate-100 shadow-sm">
          <h2 className="font-black text-slate-900 mb-6">Distribuição por Severidade</h2>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie data={dataBySeverity} dataKey="value" nameKey="name" cx="50%" cy="50%" outerRadius={80} fill="#8884d8" label>
                  {dataBySeverity.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      { (selectedStudent || startDate || endDate) && (
        <div className="mt-10 bg-white p-8 rounded-3xl border border-slate-100 shadow-sm">
          <div className="flex justify-between items-center mb-6">
            <h2 className="font-black text-slate-900">Lista de Ocorrências</h2>
            {selectedStudent && (
              <button 
                onClick={generateAiReport}
                disabled={loadingReport}
                className="flex items-center gap-2 bg-primary text-white px-4 py-2 rounded-xl font-bold hover:bg-primary/90 transition-all"
              >
                {loadingReport ? <Loader2 className="animate-spin" size={20} /> : <BrainCircuit size={20} />}
                {loadingReport ? 'Gerando...' : 'Gerar Relatório IA'}
              </button>
            )}
          </div>
          
          {aiReport && (
            <div className="mb-8 p-6 bg-slate-50 rounded-2xl border border-slate-200">
              <h3 className="font-bold text-slate-900 mb-2 flex items-center gap-2">
                <BrainCircuit className="text-primary" size={20} />
                Relatório Gerado por IA
              </h3>
              <p className="text-slate-700 whitespace-pre-wrap">{aiReport}</p>
            </div>
          )}

          <div className="overflow-x-auto">
            <table className="w-full text-left">
              <thead>
                <tr className="text-slate-500 text-sm border-b border-slate-100">
                  <th className="pb-4">Data</th>
                  <th className="pb-4">Estudante</th>
                  <th className="pb-4">Tipo</th>
                  <th className="pb-4">Severidade</th>
                  <th className="pb-4">Descrição</th>
                </tr>
              </thead>
              <tbody className="text-slate-900">
                {filteredOccurrences.map((occ, idx) => (
                  <tr key={idx} className="border-b border-slate-50 last:border-0 hover:bg-slate-50">
                    <td className="py-4">{occ.date}</td>
                    <td className="py-4 font-medium">{occ.student}</td>
                    <td className="py-4">{occ.type}</td>
                    <td className="py-4">
                      <span className={`px-2 py-1 rounded-full text-xs font-bold ${occ.severity === 'Alta' ? 'bg-red-50 text-red-600' : occ.severity === 'Média' ? 'bg-amber-50 text-amber-600' : 'bg-emerald-50 text-emerald-600'}`}>
                        {occ.severity}
                      </span>
                    </td>
                    <td className="py-4 text-sm text-slate-600">{occ.description}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </DashboardLayout>
  );
}
