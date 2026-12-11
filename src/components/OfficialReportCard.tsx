import React from 'react';
import {
  ReportCardGrade,
  formatGradeDisplay,
  parseGradeNumber,
} from '../utils/reportCardUtils';

interface OfficialReportCardProps {
  studentName: string;
  grade: string;
  classGroup: string;
  grades: ReportCardGrade[];
}

const OfficialReportCard: React.FC<OfficialReportCardProps> = ({
  studentName,
  grade,
  classGroup,
  grades
}) => {
  const getStatusStyle = (status: string) => {
    const s = (status || '').toUpperCase();
    if (s === 'APROVADO') return 'text-emerald-700 bg-emerald-50/70';
    if (s === 'REPROVADO') return 'text-red-700 bg-red-50/70';
    if (s === 'AVAL. FINAL') return 'text-amber-700 bg-amber-50/70';
    return 'text-slate-700';
  };

  return (
    <div className="bg-white p-6 md:p-10 max-w-[1100px] mx-auto border border-slate-300 shadow-2xl font-serif text-slate-900 print:shadow-none print:border-none print:p-0 print:m-0 [print-color-adjust:exact]">
      {/* Header Section - Using a more reliable direct link format for Google Drive */}
      <div className="mb-8 border border-slate-200 bg-white shadow-sm rounded-sm overflow-hidden min-h-[100px] flex items-center justify-center">
        <img 
          src="https://lh3.googleusercontent.com/d/14RQ5mLHWXCFCmdqvVD-b1inwEswHPg-R" 
          alt="Cabeçalho Oficial Secretaria de Educação da Paraíba" 
          className="w-full h-auto object-contain block"
          referrerPolicy="no-referrer"
          onError={(e) => {
            // Fallback to a styled CSS version if the image fails to load
            e.currentTarget.style.display = 'none';
            const parent = e.currentTarget.parentElement;
            if (parent) {
              parent.className = "flex justify-between items-center mb-8 border border-slate-200 p-6 bg-white shadow-sm rounded-sm";
              parent.innerHTML = `
                <div class="flex flex-col items-start">
                  <p class="text-[10px] font-bold leading-none uppercase text-slate-500 tracking-[0.15em] mb-1">Secretaria de Estado</p>
                  <p class="text-[28px] font-black leading-none uppercase text-slate-900 tracking-tighter">da Educação</p>
                </div>
                <div class="flex items-center gap-6">
                  <img src="https://upload.wikimedia.org/wikipedia/commons/thumb/b/bb/Bras%C3%A3o_da_Para%C3%ADba.svg/200px-Bras%C3%A3o_da_Para%C3%ADba.svg.png" class="h-20 w-auto" />
                  <div class="flex flex-col border-l-2 border-slate-300 pl-6">
                    <h1 class="text-[32px] font-black tracking-tighter leading-[0.85] text-slate-900">GOVERNO</h1>
                    <h1 class="text-[32px] font-black tracking-tighter leading-[0.85] text-slate-900">DA PARAÍBA</h1>
                  </div>
                </div>
                <div class="relative w-24 h-24 flex-shrink-0 bg-slate-100 border border-slate-300 rounded-sm flex items-center justify-center">
                  <span class="text-[10px] font-bold text-center">LOGO<br/>ESCOLA</span>
                </div>
              `;
            }
          }}
        />
      </div>

      <div className="text-center mb-6">
        <h2 className="text-xl font-black border-y-2 border-slate-900 py-1 uppercase">ECI EEFM MILTON CAMPOS</h2>
        <p className="text-sm font-bold mt-2 uppercase tracking-widest">Boletim Escolar</p>
      </div>

      {/* Student Info Bar */}
      <div className="grid grid-cols-12 mb-6 border-2 border-slate-900">
        <div className="col-span-2 border-r-2 border-slate-900 bg-blue-600 text-white flex items-center justify-center py-1">
          <span className="text-[10px] font-black uppercase">Série</span>
        </div>
        <div className="col-span-1 border-r-2 border-slate-900 flex items-center justify-center py-1">
          <span className="text-xs font-bold">{grade}</span>
        </div>
        
        <div className="col-span-2 border-r-2 border-slate-900 bg-blue-600 text-white flex items-center justify-center py-1">
          <span className="text-[10px] font-black uppercase">Turma</span>
        </div>
        <div className="col-span-1 border-r-2 border-slate-900 flex items-center justify-center py-1">
          <span className="text-xs font-bold">{classGroup}</span>
        </div>

        <div className="col-span-1 border-r-2 border-slate-900 bg-blue-600 text-white flex items-center justify-center py-1">
          <span className="text-[10px] font-black uppercase">Aluno</span>
        </div>
        <div className="col-span-5 flex items-center px-3 py-1">
          <span className="text-xs font-black uppercase">{studentName}</span>
        </div>
      </div>

      {/* Main Grades Table */}
      <div className="overflow-x-auto border-2 border-slate-900">
        <table className="w-full border-collapse text-[11px]">
          <thead>
            <tr className="bg-blue-600 text-white">
              <th className="border-r border-white p-2 text-left w-[20%]">Disciplina</th>
              <th className="border-r border-white p-2 text-center">1º Bim</th>
              <th className="border-r border-white p-2 text-center">2º Bim</th>
              <th className="border-r border-white p-2 text-center">3º Bim</th>
              <th className="border-r border-white p-2 text-center">4º Bim</th>
              <th className="border-r border-white p-2 text-center">Média Anual</th>
              <th className="border-r border-white p-2 text-center">Nota da Final</th>
              <th className="border-r border-white p-2 text-center">Média Final</th>
              <th className="p-2 text-center">Situação</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-900">
            {grades.map((g, i) => {
              const b1Num = parseGradeNumber(g.b1);
              const b2Num = parseGradeNumber(g.b2);
              const b3Num = parseGradeNumber(g.b3);
              const b4Num = parseGradeNumber(g.b4);
              const avgNum = parseGradeNumber(g.average);
              const finalExamNum = parseGradeNumber(g.finalExam);
              const finalAvgNum = parseGradeNumber(g.finalAverage);
              const statusText = (g.status || 'CURSANDO').toUpperCase();

              return (
                <tr key={i} className={i % 2 === 0 ? 'bg-white' : 'bg-slate-50'}>
                  <td className="border-r border-slate-900 p-1.5 font-bold">{g.subject}</td>
                  <td className={`border-r border-slate-900 p-1.5 text-center ${!isNaN(b1Num) && b1Num < 6 ? 'text-red-600 font-semibold' : ''}`}>
                    {formatGradeDisplay(g.b1, '')}
                  </td>
                  <td className={`border-r border-slate-900 p-1.5 text-center ${!isNaN(b2Num) && b2Num < 6 ? 'text-red-600 font-semibold' : ''}`}>
                    {formatGradeDisplay(g.b2, '')}
                  </td>
                  <td className={`border-r border-slate-900 p-1.5 text-center ${!isNaN(b3Num) && b3Num < 6 ? 'text-red-600 font-semibold' : ''}`}>
                    {formatGradeDisplay(g.b3, '')}
                  </td>
                  <td className={`border-r border-slate-900 p-1.5 text-center ${!isNaN(b4Num) && b4Num < 6 ? 'text-red-600 font-semibold' : ''}`}>
                    {formatGradeDisplay(g.b4, '')}
                  </td>
                  <td className={`border-r border-slate-900 p-1.5 text-center font-black ${!isNaN(avgNum) && avgNum < 6 ? 'text-red-600' : ''}`}>
                    {formatGradeDisplay(g.average, '')}
                  </td>
                  <td className={`border-r border-slate-900 p-1.5 text-center ${!isNaN(finalExamNum) ? 'font-bold text-amber-700' : ''}`}>
                    {formatGradeDisplay(g.finalExam, '')}
                  </td>
                  <td className={`border-r border-slate-900 p-1.5 text-center font-black ${!isNaN(finalAvgNum) ? (finalAvgNum >= 5 ? 'text-emerald-700' : 'text-red-600') : ''}`}>
                    {formatGradeDisplay(g.finalAverage, '')}
                  </td>
                  <td className={`p-1.5 text-center uppercase text-[9px] font-bold ${getStatusStyle(statusText)}`}>
                    {statusText}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <p className="mt-2 text-[9px] text-slate-600 font-sans">
        * Aprovação direta: Média Anual ≥ 6,0 nos 4 bimestres. Em Avaliação Final: Média Final = (Média Anual × 0,6) + (Nota da Final × 0,4) ≥ 5,0.
      </p>

      {/* School Actions Table */}
      <div className="mt-8 border-2 border-slate-900">
        <table className="w-full border-collapse text-[11px]">
          <thead>
            <tr className="bg-blue-600 text-white">
              <th className="border-r border-white p-2 text-left w-[35%]">Providências da Escola</th>
              <th className="border-r border-white p-2 text-center">1º Bimestre</th>
              <th className="border-r border-white p-2 text-center">2º Bimestre</th>
              <th className="border-r border-white p-2 text-center">3º Bimestre</th>
              <th className="border-r border-white p-2 text-center">4º Bimestre</th>
              <th className="p-2 text-center">Observações</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-900">
            <tr>
              <td className="border-r border-slate-900 p-2 font-medium">Encaminhamento à gestão escolar</td>
              <td className="border-r border-slate-900 p-2"></td>
              <td className="border-r border-slate-900 p-2"></td>
              <td className="border-r border-slate-900 p-2"></td>
              <td className="border-r border-slate-900 p-2"></td>
              <td rowSpan={2} className="p-2"></td>
            </tr>
            <tr>
              <td className="border-r border-slate-900 p-2 font-medium">Diálogo com os responsáveis</td>
              <td className="border-r border-slate-900 p-2"></td>
              <td className="border-r border-slate-900 p-2"></td>
              <td className="border-r border-slate-900 p-2"></td>
              <td className="border-r border-slate-900 p-2"></td>
            </tr>
          </tbody>
        </table>
      </div>

      {/* Observations Sections */}
      <div className="mt-8 space-y-6">
        {[1, 2, 3, 4].map((bim) => (
          <div key={bim} className="border-2 border-slate-900 p-3">
            <p className="text-[10px] font-black uppercase mb-8">Outras observações {bim}º Bimestre:</p>
            <div className="flex justify-between items-end">
              <p className="text-[10px] font-bold">Data: ____ / ____ / ________</p>
              <div className="text-center">
                <div className="w-64 border-t-2 border-slate-900 mb-1"></div>
                <p className="text-[9px] font-black uppercase">Assinatura do Responsável</p>
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Footer */}
      <div className="mt-10 pt-6 border-t border-slate-300 text-center text-[9px] text-slate-600 font-bold">
        <p className="mb-1">Rua Severina Maria Vasconcelos de Carvalho, S/N, Ernesto Geisel, João Pessoa/PB - CEP: 58.075-675</p>
        <p>e-mail: 25114905@see.pb.gov.br - CNPJ: 03.992.456/0001-73 - INEP: 25114905 - UTB: 1103700</p>
      </div>
    </div>
  );
};

export default OfficialReportCard;
