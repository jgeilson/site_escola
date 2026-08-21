import DashboardLayout from '../components/DashboardLayout';
import { SubstituicoesApp } from '../substituicoes/SubstituicoesApp';

export default function ManagementSubstitutions() {
  return (
    <DashboardLayout role="gestao">
      <div className="mb-6">
        <h1 className="text-3xl font-black text-slate-900">Controle de Substituições</h1>
        <p className="text-slate-500">Gestão de faltas, ausências e alocação de professores substitutos</p>
      </div>
      <SubstituicoesApp />
    </DashboardLayout>
  );
}
