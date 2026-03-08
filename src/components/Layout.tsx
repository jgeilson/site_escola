import { ReactNode, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { GraduationCap, Facebook, Instagram, Youtube, Mail, Phone, MapPin, Globe, PlayCircle, Camera, LogIn, Menu, X, ChevronDown } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';

interface LayoutProps {
  children: ReactNode;
}

export default function Layout({ children }: LayoutProps) {
  const location = useLocation();
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [isPortalOpen, setIsPortalOpen] = useState(false);

  const mainLinks = [
    { name: 'Início', path: '/' },
    { name: 'Sobre Nós', path: '/sobre' },
    { name: 'Atividades', path: '/atividades' },
    { name: 'Contato', path: '/contato' },
  ];

  const portalLinks = [
    { name: 'Área do Estudante', path: '/estudante', color: 'bg-primary' },
    { name: 'Área do Docente', path: '/docente', color: 'bg-emerald-600' },
    { name: 'Gestão Administrativa', path: '/gestao', color: 'bg-slate-800' },
  ];

  return (
    <div className="min-h-screen flex flex-col">
      {/* Navigation Bar */}
      <header className="sticky top-0 z-50 bg-white/90 backdrop-blur-md border-b border-primary/10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between h-20">
            <Link to="/" className="flex items-center gap-2 group">
              <div className="text-primary group-hover:scale-110 transition-transform">
                <GraduationCap size={32} />
              </div>
              <span className="text-xl font-black tracking-tight text-slate-900">Colégio Horizonte</span>
            </Link>

            {/* Desktop Navigation */}
            <nav className="hidden lg:flex items-center gap-8">
              {mainLinks.map((link) => (
                <Link
                  key={link.path}
                  to={link.path}
                  className={`text-sm font-bold transition-all hover:text-primary relative py-2 ${
                    location.pathname === link.path ? 'text-primary' : 'text-slate-600'
                  }`}
                >
                  {link.name}
                  {location.pathname === link.path && (
                    <motion.div layoutId="nav-underline" className="absolute bottom-0 left-0 right-0 h-0.5 bg-primary" />
                  )}
                </Link>
              ))}

              <div className="relative">
                <button
                  onMouseEnter={() => setIsPortalOpen(true)}
                  onMouseLeave={() => setIsPortalOpen(false)}
                  className="flex items-center gap-2 bg-slate-900 text-white px-5 py-2.5 rounded-xl text-sm font-bold hover:bg-primary transition-all shadow-lg shadow-slate-900/10"
                >
                  <LogIn size={18} />
                  Portais de Acesso
                  <ChevronDown size={16} className={`transition-transform ${isPortalOpen ? 'rotate-180' : ''}`} />
                </button>

                <AnimatePresence>
                  {isPortalOpen && (
                    <motion.div
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: 10 }}
                      onMouseEnter={() => setIsPortalOpen(true)}
                      onMouseLeave={() => setIsPortalOpen(false)}
                      className="absolute right-0 mt-2 w-64 bg-white rounded-2xl shadow-2xl border border-slate-100 p-2 overflow-hidden"
                    >
                      {portalLinks.map((link) => (
                        <Link
                          key={link.path}
                          to={link.path}
                          className="flex items-center gap-3 p-3 rounded-xl hover:bg-slate-50 transition-colors group"
                        >
                          <div className={`size-8 rounded-lg ${link.color} flex items-center justify-center text-white`}>
                            <LogIn size={14} />
                          </div>
                          <span className="text-sm font-bold text-slate-700 group-hover:text-primary">{link.name}</span>
                        </Link>
                      ))}
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            </nav>

            {/* Mobile Menu Toggle */}
            <button
              onClick={() => setIsMenuOpen(!isMenuOpen)}
              className="lg:hidden p-2 text-slate-600 hover:text-primary transition-colors"
            >
              {isMenuOpen ? <X size={28} /> : <Menu size={28} />}
            </button>
          </div>
        </div>

        {/* Mobile Navigation Menu */}
        <AnimatePresence>
          {isMenuOpen && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              exit={{ opacity: 0, height: 0 }}
              className="lg:hidden bg-white border-b border-slate-100 overflow-hidden"
            >
              <div className="px-4 py-6 space-y-4">
                {mainLinks.map((link) => (
                  <Link
                    key={link.path}
                    to={link.path}
                    onClick={() => setIsMenuOpen(false)}
                    className={`block text-lg font-bold ${
                      location.pathname === link.path ? 'text-primary' : 'text-slate-600'
                    }`}
                  >
                    {link.name}
                  </Link>
                ))}
                <div className="pt-4 border-t border-slate-100 space-y-3">
                  <p className="text-xs font-black text-slate-400 uppercase tracking-widest">Portais de Acesso</p>
                  {portalLinks.map((link) => (
                    <Link
                      key={link.path}
                      to={link.path}
                      onClick={() => setIsMenuOpen(false)}
                      className="flex items-center gap-3 p-4 rounded-xl bg-slate-50 hover:bg-slate-100 transition-colors"
                    >
                      <div className={`size-10 rounded-lg ${link.color} flex items-center justify-center text-white shadow-md`}>
                        <LogIn size={20} />
                      </div>
                      <span className="font-bold text-slate-700">{link.name}</span>
                    </Link>
                  ))}
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </header>

      <main className="flex-grow">
        {children}
      </main>

      {/* Footer */}
      <footer className="bg-slate-900 text-slate-300 py-20 border-t border-white/5">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid md:grid-cols-4 gap-12 mb-16">
            <div className="col-span-1 md:col-span-1">
              <div className="flex items-center gap-2 mb-6">
                <div className="text-primary">
                  <GraduationCap size={32} />
                </div>
                <span className="text-xl font-bold tracking-tight text-white">Colégio Horizonte</span>
              </div>
              <p className="text-sm leading-relaxed mb-8">
                Formando mentes brilhantes e cidadãos conscientes desde 1998. Excelência educacional para o Ensino Médio.
              </p>
              <div className="flex gap-4">
                <a href="#" className="w-10 h-10 rounded-full bg-white/5 flex items-center justify-center hover:bg-primary hover:text-white transition-all">
                  <Globe size={18} />
                </a>
                <a href="#" className="w-10 h-10 rounded-full bg-white/5 flex items-center justify-center hover:bg-primary hover:text-white transition-all">
                  <PlayCircle size={18} />
                </a>
                <a href="#" className="w-10 h-10 rounded-full bg-white/5 flex items-center justify-center hover:bg-primary hover:text-white transition-all">
                  <Camera size={18} />
                </a>
              </div>
            </div>
            <div>
              <h5 className="text-white font-bold mb-6">Contato</h5>
              <ul className="space-y-4 text-sm">
                <li className="flex items-start gap-3">
                  <MapPin className="text-primary mt-1" size={18} />
                  <span>Av. Paulista, 1200 - Bela Vista<br />São Paulo - SP</span>
                </li>
                <li className="flex items-center gap-3">
                  <Phone className="text-primary" size={18} />
                  <span>(11) 3456-7890</span>
                </li>
                <li className="flex items-center gap-3">
                  <Mail className="text-primary" size={18} />
                  <span>contato@colegiohorizonte.edu.br</span>
                </li>
              </ul>
            </div>
            <div>
              <h5 className="text-white font-bold mb-6">Mapa do Site</h5>
              <ul className="space-y-4 text-sm">
                {mainLinks.map((link) => (
                  <li key={link.path}>
                    <Link to={link.path} className="hover:text-primary transition-colors">
                      {link.name}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
            <div>
              <h5 className="text-white font-bold mb-6">Newsletter</h5>
              <p className="text-sm mb-4">Receba atualizações sobre eventos e comunicados da nossa comunidade escolar.</p>
              <form className="flex flex-col gap-2" onSubmit={(e) => e.preventDefault()}>
                <input
                  type="email"
                  placeholder="Seu e-mail"
                  className="bg-white/5 border-none rounded-lg text-sm px-4 py-3 focus:ring-2 focus:ring-primary text-white outline-none"
                />
                <button className="bg-primary text-white text-sm font-bold py-3 rounded-lg hover:bg-primary/90 transition-all">
                  Inscrever
                </button>
              </form>
            </div>
          </div>
          <div className="pt-8 border-t border-white/5 flex flex-col md:flex-row justify-between items-center gap-4 text-xs text-slate-500">
            <p>© 2024 Colégio Horizonte. Todos os direitos reservados.</p>
            <div className="flex gap-6">
              <a href="#" className="hover:text-white transition-colors">Política de Privacidade</a>
              <a href="#" className="hover:text-white transition-colors">Termos de Uso</a>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}
