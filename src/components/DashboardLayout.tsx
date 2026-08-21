import { ReactNode, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  GraduationCap,
  LayoutDashboard, 
  FileText, 
  Calendar, 
  Clock, 
  Bell, 
  AlertTriangle, 
  LogOut, 
  Menu,
  X,
  ChevronRight,
  School,
  UserCheck
} from 'lucide-react';
import { Link, useLocation, useNavigate } from 'react-router-dom';

interface DashboardLayoutProps {
  children: ReactNode;
  role?: 'estudante' | 'docente' | 'gestao' | 'secretaria';
  userName?: string;
  userMeta?: string;
}

export default function DashboardLayout({ 
  children, 
  role = 'estudante', 
  userName, 
  userMeta 
}: DashboardLayoutProps) {
  const location = useLocation();
  const navigate = useNavigate();
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);

  // Fallback to sessionStorage if props are not provided
  const storedUser = JSON.parse(sessionStorage.getItem('user') || '{}');
  const displayUserName = userName || storedUser.name || (
    role === 'gestao' ? 'Gestor' : 
    role === 'secretaria' ? 'Secretária' :
    role === 'docente' ? 'Docente' : 
    'Estudante'
  );
  const displayUserMeta = userMeta || storedUser.meta || (
    role === 'gestao' ? 'Gestão Administrativa' : 
    role === 'secretaria' ? 'Secretaria Escolar' :
    role === 'docente' ? 'Corpo Docente' : 
    'Área do Aluno'
  );

  const studentMenu = [
    { name: 'Painel Geral', path: '/dashboard/estudante', icon: LayoutDashboard },
    { name: 'Boletim Escolar', path: '/dashboard/estudante/boletim', icon: FileText },
    { name: 'Frequência', path: '/dashboard/estudante/frequencia', icon: Calendar },
    { name: 'Horários', path: '/dashboard/estudante/horarios', icon: Clock },
    { name: 'Ocorrências', path: '/dashboard/estudante/ocorrencias', icon: AlertTriangle },
  ];

  const teacherMenu = [
    { name: 'Painel Geral', path: '/dashboard/docente', icon: LayoutDashboard },
    { name: 'Conselho de Classe', path: '/dashboard/docente/conselho', icon: School },
    { name: 'Substituções', path: '/dashboard/docente/substituicoes', icon: UserCheck },
    { name: 'Boletins Escolares', path: '/dashboard/docente/boletins', icon: FileText },
    { name: 'Diário de Freq.', path: '/dashboard/docente/frequencia', icon: Calendar },
    { name: 'Est. de Frequência', path: '/dashboard/docente/estatisticas', icon: FileText },
    { name: 'Ocorrências', path: '/dashboard/docente/ocorrencias', icon: AlertTriangle },
  ];

  const managementMenu = [
    { name: 'Painel Geral', path: '/dashboard/gestao', icon: LayoutDashboard },
    { name: 'Conselho de Classe', path: '/dashboard/gestao/conselho', icon: School },
    { name: 'Substituções', path: '/dashboard/gestao/substituicoes', icon: UserCheck },
    { name: 'Frequência', path: '/dashboard/gestao/frequencia', icon: Calendar },
    { name: 'Boletins Escolares', path: '/dashboard/gestao/boletins', icon: FileText },
    { name: 'Estatísticas', path: '/dashboard/gestao/relatorios', icon: FileText },
    { name: 'Ocorrências', path: '/dashboard/gestao/ocorrencias', icon: AlertTriangle },
    { name: 'Relatório de Ocorrências', path: '/dashboard/gestao/relatorio-ocorrencias', icon: FileText },
  ];

  const secretariaMenu = [
    { name: 'Frequência', path: '/dashboard/secretaria/frequencia', icon: Calendar },
    { name: 'Boletins Escolares', path: '/dashboard/secretaria/boletins', icon: FileText },
  ];

  const menus = {
    estudante: studentMenu,
    docente: teacherMenu,
    gestao: managementMenu,
    secretaria: secretariaMenu,
  };

  const menuItems = menus[role];

  const colors = {
    estudante: 'bg-primary',
    docente: 'bg-emerald-600',
    gestao: 'bg-slate-800',
    secretaria: 'bg-indigo-600',
  };

  const portalNames = {
    estudante: 'Portal Aluno',
    docente: 'Portal Docente',
    gestao: 'Portal Gestão',
    secretaria: 'Portal Secretaria',
  };

  const SidebarContent = () => (
    <div className="flex flex-col h-full">
      <div className="p-6 border-b border-slate-100">
        <Link to="/" className="flex items-center gap-2 text-primary group">
          <div className={`size-8 ${colors[role]} rounded-lg flex items-center justify-center p-1 group-hover:rotate-12 transition-transform`}>
            <img 
              src="https://lh3.googleusercontent.com/d/1EEabkHDZslOSkC5herk521i5qBZntjfg" 
              alt="Logo" 
              className="w-full h-full object-contain brightness-0 invert"
              referrerPolicy="no-referrer"
            />
          </div>
          <span className="font-black text-slate-900">{portalNames[role]}</span>
        </Link>
      </div>
      
      <nav className="flex-1 p-4 space-y-1">
        {menuItems.map((item) => {
          const isActive = location.pathname === item.path;
          return (
            <Link
              key={item.path}
              to={item.path}
              onClick={() => setIsMobileMenuOpen(false)}
              className={`flex items-center gap-3 p-3 rounded-xl font-bold transition-all ${
                isActive 
                  ? `${colors[role]} text-white shadow-lg` 
                  : 'text-slate-500 hover:bg-slate-50 hover:text-primary'
              }`}
            >
              <item.icon size={20} />
              {item.name}
              {isActive && <ChevronRight size={16} className="ml-auto" />}
            </Link>
          );
        })}
      </nav>

      <div className="p-4 border-t border-slate-100">
        <button 
          onClick={() => {
            sessionStorage.removeItem('user');
            navigate(`/${role}`);
          }}
          className="w-full flex items-center gap-3 p-3 rounded-xl text-red-600 hover:bg-red-50 font-bold transition-colors"
        >
          <LogOut size={20} />
          Sair do Portal
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col lg:flex-row">
      {/* Mobile Header */}
      <header className="lg:hidden bg-white border-b border-slate-200 p-4 flex items-center justify-between sticky top-0 z-40">
        <Link to="/" className="flex items-center gap-2 text-primary">
          <GraduationCap size={24} />
          <span className="font-black text-slate-900">{portalNames[role]}</span>
        </Link>
        <button 
          onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
          className="p-2 text-slate-600"
        >
          {isMobileMenuOpen ? <X size={28} /> : <Menu size={28} />}
        </button>
      </header>

      {/* Desktop Sidebar */}
      <aside className="w-72 bg-white border-r border-slate-200 hidden lg:flex flex-col sticky top-0 h-screen">
        <SidebarContent />
      </aside>

      {/* Mobile Sidebar Overlay */}
      <AnimatePresence>
        {isMobileMenuOpen && (
          <>
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setIsMobileMenuOpen(false)}
              className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm z-40 lg:hidden"
            />
            <motion.aside
              initial={{ x: -300 }}
              animate={{ x: 0 }}
              exit={{ x: -300 }}
              className="fixed inset-y-0 left-0 w-72 bg-white z-50 lg:hidden shadow-2xl"
            >
              <SidebarContent />
            </motion.aside>
          </>
        )}
      </AnimatePresence>

      {/* Main Content Area */}
      <main className="flex-1 flex flex-col min-w-0">
        {/* Top Bar */}
        <div className="bg-white border-b border-slate-200 px-6 py-4 hidden lg:flex items-center justify-between sticky top-0 z-30">
          <div className="flex items-center gap-4">
            <h2 className="text-sm font-bold text-slate-400 uppercase tracking-widest">
              {menuItems.find(i => i.path === location.pathname)?.name || 'Dashboard'}
            </h2>
          </div>
          <div className="flex items-center gap-4">
            <div className="flex items-center gap-3">
              <div className="text-right">
                <p className="text-sm font-black text-slate-900">{displayUserName}</p>
                <p className="text-[10px] font-bold text-slate-400 uppercase">{displayUserMeta}</p>
              </div>
              <div className="size-10 rounded-xl bg-slate-200 overflow-hidden">
                <img src={`https://picsum.photos/seed/${role}/100/100`} alt="Avatar" />
              </div>
            </div>
          </div>
        </div>

        <div className="p-6 lg:p-10">
          {children}
        </div>
      </main>
    </div>
  );
}
