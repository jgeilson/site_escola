import { useState, useEffect } from 'react';
import DashboardLayout from '../components/DashboardLayout';
import { OCCURRENCE_TYPES } from '../components/OccurrencesList';
import { FileText, Download, TrendingUp, Filter, Loader2, BrainCircuit } from 'lucide-react';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, PieChart, Pie, Cell, LineChart, Line } from 'recharts';
import { GoogleGenAI } from "@google/genai";

export default function ManagementOccurrenceReports() {
  const [occurrences, setOccurrences] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedStudent, setSelectedStudent] = useState('');
  const [selectedType, setSelectedType] = useState('');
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
    const matchType = selectedType ? (occ.type && occ.type.toLowerCase().includes(selectedType.toLowerCase())) : true;
    const matchStart = startDate ? new Date(occ.date) >= new Date(startDate) : true;
    const matchEnd = endDate ? new Date(occ.date) <= new Date(endDate) : true;
    return matchStudent && matchType && matchStart && matchEnd;
  });

  const students = Array.from(new Set(occurrences.map(o => o.student))).sort();
  const types = OCCURRENCE_TYPES;

  const occurrencesByType = filteredOccurrences.reduce((acc: any, curr: any) => {
    if (!curr.type) return acc;
    const splitTypes = curr.type.split(',').map((t: string) => t.trim());
    splitTypes.forEach((t: string) => {
      if (t) {
        acc[t] = (acc[t] || 0) + 1;
      }
    });
    return acc;
  }, {});

  const dataByType = Object.entries(occurrencesByType).map(([name, value]) => ({ name, value }));

  const occurrencesBySeverity = filteredOccurrences.reduce((acc: any, curr: any) => {
    acc[curr.severity] = (acc[curr.severity] || 0) + 1;
    return acc;
  }, {});

  const dataBySeverity = Object.entries(occurrencesBySeverity).map(([name, value]) => ({ name, value }));
  
  const timelineData = filteredOccurrences.reduce((acc: any, curr: any) => {
    const date = curr.date;
    acc[date] = (acc[date] || 0) + 1;
    return acc;
  }, {});

  const dataTimeline = Object.entries(timelineData)
    .map(([date, count]) => ({ date, count }))
    .sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());

  const COLORS = ['#1152d4', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6', '#ec4899'];

  const mostFrequentType = dataByType.length > 0 
    ? dataByType.reduce((a, b) => a.value > b.value ? a : b).name 
    : 'N/A';

  const highSeverityCount = filteredOccurrences.filter(o => o.severity === 'Alta').length;

  if (loading) {
    return (
      <DashboardLayout role="gestao">
        <div className="flex items-center justify-center h-64">
          <Loader2 className="animate-spin text-primary" size={48} />
        </div>
      </DashboardLayout>
    );
  }

  return (
    <DashboardLayout role="gestao">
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
        <h3 className="font-bold text-slate-900 mb-4">Filtros de Relatório</h3>
        <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-4">
          <select 
            value={selectedStudent} 
            onChange={e => {
              setSelectedStudent(e.target.value);
              setAiReport('');
            }}
            className="border border-slate-200 rounded-xl p-3 text-sm outline-none focus:ring-2 focus:ring-primary"
          >
            <option value="">Todos os Estudantes</option>
            {students.map(s => <option key={s} value={s}>{s}</option>)}
          </select>

          <select 
            value={selectedType} 
            onChange={e => setSelectedType(e.target.value)}
            className="border border-slate-200 rounded-xl p-3 text-sm outline-none focus:ring-2 focus:ring-primary"
          >
            <option value="">Todos os Tipos</option>
            {types.map(t => <option key={t} value={t}>{t}</option>)}
          </select>

          <input type="date" value={startDate} onChange={e => setStartDate(e.target.value)} className="border border-slate-200 rounded-xl p-3 text-sm outline-none focus:ring-2 focus:ring-primary" />
          <input type="date" value={endDate} onChange={e => setEndDate(e.target.value)} className="border border-slate-200 rounded-xl p-3 text-sm outline-none focus:ring-2 focus:ring-primary" />
        </div>
      </div>

      <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-6 mb-10 no-print">
        <div className="bg-white p-6 rounded-3xl border border-slate-100 shadow-sm hover:shadow-md transition-shadow">
          <p className="text-slate-500 text-xs font-bold uppercase tracking-wider mb-1">Total de Ocorrências</p>
          <h3 className="text-3xl font-black text-slate-900">{filteredOccurrences.length}</h3>
          <div className="mt-2 h-1 w-full bg-slate-100 rounded-full overflow-hidden">
            <div className="h-full bg-primary" style={{ width: '100%' }}></div>
          </div>
        </div>
        <div className="bg-white p-6 rounded-3xl border border-slate-100 shadow-sm hover:shadow-md transition-shadow">
          <p className="text-slate-500 text-xs font-bold uppercase tracking-wider mb-1">Severidade Alta</p>
          <h3 className="text-3xl font-black text-red-600">{highSeverityCount}</h3>
          <div className="mt-2 h-1 w-full bg-slate-100 rounded-full overflow-hidden">
            <div 
              className="h-full bg-red-500" 
              style={{ width: `${filteredOccurrences.length > 0 ? (highSeverityCount / filteredOccurrences.length) * 100 : 0}%` }}
            ></div>
          </div>
        </div>
        <div className="bg-white p-6 rounded-3xl border border-slate-100 shadow-sm hover:shadow-md transition-shadow">
          <p className="text-slate-500 text-xs font-bold uppercase tracking-wider mb-1">Tipo Mais Frequente</p>
          <h3 className="text-xl font-black text-slate-900 truncate" title={mostFrequentType}>{mostFrequentType}</h3>
          <p className="text-[10px] text-slate-400 mt-1 uppercase font-bold">Padrão Identificado</p>
        </div>
        <div className="bg-white p-6 rounded-3xl border border-slate-100 shadow-sm hover:shadow-md transition-shadow">
          <p className="text-slate-500 text-xs font-bold uppercase tracking-wider mb-1">Estudantes Únicos</p>
          <h3 className="text-3xl font-black text-emerald-600">
            {new Set(filteredOccurrences.map(o => o.student)).size}
          </h3>
          <p className="text-[10px] text-slate-400 mt-1 uppercase font-bold">Envolvidos no período</p>
        </div>
      </div>

      <div className="grid lg:grid-cols-3 gap-8 mb-10">
        <div className="lg:col-span-2 bg-white p-8 rounded-3xl border border-slate-100 shadow-sm">
          <div className="flex justify-between items-center mb-6">
            <h2 className="font-black text-slate-900">Volume de Ocorrências no Tempo</h2>
            <TrendingUp size={20} className="text-primary" />
          </div>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={dataTimeline}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                <XAxis 
                  dataKey="date" 
                  axisLine={false} 
                  tickLine={false} 
                  tick={{ fontSize: 10, fontWeight: 700, fill: '#64748b' }}
                />
                <YAxis 
                  axisLine={false} 
                  tickLine={false} 
                  tick={{ fontSize: 10, fontWeight: 700, fill: '#64748b' }}
                />
                <Tooltip 
                  contentStyle={{ borderRadius: '16px', border: 'none', boxShadow: '0 10px 15px -3px rgb(0 0 0 / 0.1)' }}
                />
                <Line 
                  type="monotone" 
                  dataKey="count" 
                  stroke="#1152d4" 
                  strokeWidth={4} 
                  dot={{ r: 4, fill: '#1152d4', strokeWidth: 2, stroke: '#fff' }}
                  activeDot={{ r: 6, strokeWidth: 0 }}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>
        <div className="bg-white p-8 rounded-3xl border border-slate-100 shadow-sm">
          <h2 className="font-black text-slate-900 mb-6">Distribuição por Severidade</h2>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie 
                  data={dataBySeverity} 
                  dataKey="value" 
                  nameKey="name" 
                  cx="50%" 
                  cy="50%" 
                  innerRadius={60}
                  outerRadius={80} 
                  paddingAngle={5}
                  fill="#8884d8"
                >
                  {dataBySeverity.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip 
                  contentStyle={{ borderRadius: '16px', border: 'none', boxShadow: '0 10px 15px -3px rgb(0 0 0 / 0.1)' }}
                />
              </PieChart>
            </ResponsiveContainer>
          </div>
          <div className="mt-4 space-y-2">
            {dataBySeverity.map((entry, index) => (
              <div key={index} className="flex items-center justify-between text-xs font-bold">
                <div className="flex items-center gap-2">
                  <div className="size-2 rounded-full" style={{ backgroundColor: COLORS[index % COLORS.length] }}></div>
                  <span className="text-slate-500 uppercase">{entry.name}</span>
                </div>
                <span className="text-slate-900">{entry.value}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="bg-white p-8 rounded-3xl border border-slate-100 shadow-sm mb-10">
        <div className="flex justify-between items-center mb-6">
          <h2 className="font-black text-slate-900">Ocorrências por Tipo</h2>
        </div>
        <div className="h-64">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={dataByType}>
              <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
              <XAxis 
                dataKey="name" 
                axisLine={false} 
                tickLine={false} 
                tick={{ fontSize: 10, fontWeight: 700, fill: '#64748b' }}
              />
              <YAxis 
                axisLine={false} 
                tickLine={false} 
                tick={{ fontSize: 10, fontWeight: 700, fill: '#64748b' }}
              />
              <Tooltip 
                cursor={{ fill: '#f8fafc' }}
                contentStyle={{ borderRadius: '16px', border: 'none', boxShadow: '0 10px 15px -3px rgb(0 0 0 / 0.1)' }}
              />
              <Bar dataKey="value" fill="#1152d4" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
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
            <div className="mb-10 p-10 bg-white rounded-3xl border-2 border-slate-100 shadow-xl relative overflow-hidden">
              <div className="absolute top-0 left-0 w-full h-2 bg-gradient-to-r from-primary to-emerald-500"></div>
              <div className="flex justify-between items-start mb-8">
                <div>
                  <h3 className="font-black text-2xl text-slate-900 flex items-center gap-3">
                    <BrainCircuit className="text-primary" size={28} />
                    Parecer Pedagógico IA
                  </h3>
                  <p className="text-slate-400 text-sm font-medium uppercase tracking-widest mt-1">Documento Gerado Automaticamente</p>
                </div>
                <div className="text-right">
                  <p className="text-xs font-bold text-slate-400 uppercase">Data de Emissão</p>
                  <p className="text-sm font-black text-slate-900">{new Date().toLocaleDateString('pt-BR')}</p>
                </div>
              </div>
              
              <div className="prose prose-slate max-w-none">
                <div className="text-slate-700 leading-relaxed text-lg space-y-4 font-serif italic">
                  {aiReport.split('\n\n').map((para, i) => (
                    <p key={i}>{para}</p>
                  ))}
                </div>
              </div>

              <div className="mt-10 pt-8 border-t border-slate-100 flex justify-between items-end">
                <div className="space-y-1">
                  <div className="w-48 h-px bg-slate-300 mb-2"></div>
                  <p className="text-[10px] font-black text-slate-400 uppercase tracking-tighter">Assinatura da Coordenação</p>
                </div>
                <button 
                  onClick={() => {
                    const printWindow = window.open('', '_blank');
                    if (printWindow) {
                      printWindow.document.write(`
                        <html>
                          <head>
                            <title>Parecer Pedagógico - ${selectedStudent}</title>
                            <link href="https://cdn.jsdelivr.net/npm/tailwindcss@2.2.19/dist/tailwind.min.css" rel="stylesheet">
                            <style>
                              @import url('https://fonts.googleapis.com/css2?family=Inter:wght@400;700;900&display=swap');
                              body { font-family: 'Inter', sans-serif; padding: 40px; }
                              .serif { font-family: 'Georgia', serif; font-style: italic; }
                            </style>
                          </head>
                          <body>
                            <div class="max-w-3xl mx-auto border-t-8 border-blue-600 pt-8">
                              <div class="flex justify-between mb-12">
                                <div>
                                  <h1 class="text-3xl font-black">Parecer Pedagógico</h1>
                                  <p class="text-gray-500 uppercase text-xs tracking-widest">Estudante: ${selectedStudent}</p>
                                </div>
                                <div class="text-right text-sm">
                                  <p class="font-bold">Data: ${new Date().toLocaleDateString('pt-BR')}</p>
                                </div>
                              </div>
                              <div class="serif text-xl leading-relaxed text-gray-800 space-y-6">
                                ${aiReport.split('\n\n').map(p => `<p>${p}</p>`).join('')}
                              </div>
                              <div class="mt-20 pt-10 border-t border-gray-200">
                                <div class="w-64 border-b border-gray-400 mb-2"></div>
                                <p class="text-xs uppercase font-bold text-gray-400">Coordenação Pedagógica</p>
                              </div>
                            </div>
                            <script>window.print();</script>
                          </body>
                        </html>
                      `);
                      printWindow.document.close();
                    }
                  }}
                  className="text-primary text-xs font-black uppercase tracking-widest hover:underline"
                >
                  Imprimir Apenas Parecer
                </button>
              </div>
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
                    <td className="py-4">
                      <div className="flex flex-wrap gap-1 max-w-xs">
                        {occ.type ? occ.type.split(',').map((t: string, idx: number) => (
                          <span key={idx} className="px-2 py-0.5 bg-slate-100 text-slate-700 text-xs font-semibold rounded-md border border-slate-200/60">
                            {t.trim()}
                          </span>
                        )) : <span className="text-slate-400 text-xs italic">Não informado</span>}
                      </div>
                    </td>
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
