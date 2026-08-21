import DashboardLayout from '../components/DashboardLayout';
import { SubstituicoesApp } from '../substituicoes/SubstituicoesApp';

export default function TeacherSubstitutions() {
  return (
    <DashboardLayout role="docente">
      <div className="mb-6">
        <h1 className="text-3xl font-black text-slate-900">Quadro de Substituições</h1>
        <p className="text-slate-500">Consulte o quadro diário de substituições e banco de horas</p>
      </div>
      <SubstituicoesApp />
    </DashboardLayout>
  );
}
