import DashboardLayout from '../components/DashboardLayout';
import { FileText, Download, TrendingUp } from 'lucide-react';

export default function StudentReportCard() {
  const grades = [
    { subject: 'Matemática', b1: '8.5', b2: '9.0', b3: '8.8', b4: '-', final: '-' },
    { subject: 'Física', b1: '7.0', b2: '7.5', b3: '7.2', b4: '-', final: '-' },
    { subject: 'Química', b1: '8.0', b2: '8.2', b3: '8.5', b4: '-', final: '-' },
    { subject: 'Biologia', b1: '9.2', b2: '9.5', b3: '9.0', b4: '-', final: '-' },
    { subject: 'Português', b1: '8.8', b2: '8.5', b3: '8.7', b4: '-', final: '-' },
    { subject: 'História', b1: '9.5', b2: '9.8', b3: '9.6', b4: '-', final: '-' },
  ];

  return (
    <DashboardLayout>
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 mb-8">
        <div>
          <h1 className="text-3xl font-black text-slate-900">Boletim Escolar</h1>
          <p className="text-slate-500">Acompanhamento de notas do ano letivo 2024</p>
        </div>
        <button className="flex items-center gap-2 bg-slate-900 text-white px-6 py-3 rounded-xl font-bold hover:bg-primary transition-all shadow-lg shadow-slate-900/10">
          <Download size={20} />
          Baixar PDF
        </button>
      </div>

      <div className="bg-white rounded-3xl border border-slate-100 shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left">
            <thead>
              <tr className="bg-slate-50 text-slate-400 text-[10px] font-black uppercase tracking-widest">
                <th className="px-6 py-5">Disciplina</th>
                <th className="px-6 py-5">1º Bim</th>
                <th className="px-6 py-5">2º Bim</th>
                <th className="px-6 py-5">3º Bim</th>
                <th className="px-6 py-5">4º Bim</th>
                <th className="px-6 py-5">Média Final</th>
                <th className="px-6 py-5">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-50">
              {grades.map((item, idx) => (
                <tr key={idx} className="hover:bg-slate-50/50 transition-colors">
                  <td className="px-6 py-4 font-bold text-slate-900">{item.subject}</td>
                  <td className="px-6 py-4 text-slate-600 font-medium">{item.b1}</td>
                  <td className="px-6 py-4 text-slate-600 font-medium">{item.b2}</td>
                  <td className="px-6 py-4 text-slate-600 font-medium">{item.b3}</td>
                  <td className="px-6 py-4 text-slate-400 font-medium">{item.b4}</td>
                  <td className="px-6 py-4 text-primary font-black">{item.final}</td>
                  <td className="px-6 py-4">
                    <span className="px-3 py-1 bg-emerald-100 text-emerald-700 text-[10px] font-black rounded-full uppercase">
                      Cursando
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div className="mt-8 grid md:grid-cols-2 gap-6">
        <div className="bg-blue-600 p-8 rounded-3xl text-white">
          <TrendingUp size={32} className="mb-4 opacity-50" />
          <h3 className="text-xl font-bold mb-2">Evolução Acadêmica</h3>
          <p className="text-blue-100 text-sm mb-6">Sua média geral subiu 0.4 pontos em relação ao bimestre anterior. Continue assim!</p>
          <div className="h-2 bg-white/20 rounded-full overflow-hidden">
            <div className="h-full bg-white w-[84%]"></div>
          </div>
        </div>
        <div className="bg-white p-8 rounded-3xl border border-slate-100 shadow-sm flex flex-col justify-center">
          <h3 className="font-bold text-slate-900 mb-2">Dica de Estudo</h3>
          <p className="text-slate-500 text-sm">Faltam apenas 15 dias para o início das provas do 4º bimestre. Organize seu cronograma!</p>
        </div>
      </div>
    </DashboardLayout>
  );
}
