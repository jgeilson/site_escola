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
    { name: 'Área do Estudante', path: '/estudante', color: 'bg-primary', status: 'Ativo' },
    { name: 'Área do Docente', path: '/docente', color: 'bg-emerald-600', status: 'Ativo' },
    { name: 'Gestão Administrativa', path: '/gestao', color: 'bg-slate-800', status: 'Ativo' },
    { name: 'Secretaria Escolar', path: '/secretaria', color: 'bg-indigo-600', status: 'Ativo' },
  ];

  return (
    <div className="min-h-screen flex flex-col">
      {/* Navigation Bar */}
      <header className="sticky top-0 z-50 bg-white/90 backdrop-blur-md border-b border-primary/10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between h-20">
            <Link to="/" className="flex items-center gap-2 group">
              <div className="size-10 flex items-center justify-center group-hover:scale-110 transition-transform">
                <img 
                  src="https://lh3.googleusercontent.com/d/1EEabkHDZslOSkC5herk521i5qBZntjfg" 
                  alt="Logo" 
                  className="w-full h-full object-contain"
                  referrerPolicy="no-referrer"
                />
              </div>
              <span className="text-xl font-black tracking-tight text-slate-900">ECI Milton Campos</span>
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
                          to={link.status === 'Ativo' ? link.path : '#'}
                          className={`flex items-center gap-3 p-3 rounded-xl transition-colors group ${link.status === 'Ativo' ? 'hover:bg-slate-50' : 'opacity-50 cursor-not-allowed'}`}
                        >
                          <div className={`size-8 rounded-lg ${link.color} flex items-center justify-center text-white`}>
                            <LogIn size={14} />
                          </div>
                          <div className="flex flex-col">
                            <span className={`text-sm font-bold text-slate-700 ${link.status === 'Ativo' ? 'group-hover:text-primary' : ''}`}>{link.name}</span>
                            <span className="text-[10px] font-medium text-slate-400">{link.status}</span>
                          </div>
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
                      to={link.status === 'Ativo' ? link.path : '#'}
                      onClick={() => link.status === 'Ativo' && setIsMenuOpen(false)}
                      className={`flex items-center gap-3 p-4 rounded-xl transition-colors ${link.status === 'Ativo' ? 'bg-slate-50 hover:bg-slate-100' : 'bg-slate-50/50 opacity-60 grayscale'}`}
                    >
                      <div className={`size-10 rounded-lg ${link.color} flex items-center justify-center text-white shadow-md`}>
                        <LogIn size={20} />
                      </div>
                      <div className="flex flex-col">
                        <span className="font-bold text-slate-700">{link.name}</span>
                        <span className="text-xs font-medium text-slate-400">{link.status}</span>
                      </div>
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
      <footer className="bg-slate-900 text-slate-300 pt-16 pb-8">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-12 mb-12">
            {/* School Info */}
            <div className="space-y-6">
              <Link to="/" className="flex items-center gap-2 group">
                <div className="size-10 flex items-center justify-center bg-white rounded-lg p-1">
                  <img 
                    src="https://lh3.googleusercontent.com/d/1EEabkHDZslOSkC5herk521i5qBZntjfg" 
                    alt="Logo" 
                    className="w-full h-full object-contain"
                    referrerPolicy="no-referrer"
                  />
                </div>
                <span className="text-xl font-black tracking-tight text-white">ECI Milton Campos</span>
              </Link>
              <p className="text-sm leading-relaxed text-slate-400">
                Formando cidadãos críticos, autônomos e preparados para os desafios do futuro através de uma educação integral de excelência.
              </p>
              <div className="flex items-center gap-4">
                <a 
                  href="https://www.instagram.com/govparaiba" 
                  target="_blank" 
                  rel="noopener noreferrer"
                  className="size-10 rounded-xl bg-white/5 flex items-center justify-center hover:bg-primary hover:text-white transition-all border border-white/10"
                >
                  <Instagram size={20} />
                </a>
                <a 
                  href="https://www.facebook.com/GovernoParaiba" 
                  className="size-10 rounded-xl bg-white/5 flex items-center justify-center hover:bg-primary hover:text-white transition-all border border-white/10"
                >
                  <Facebook size={20} />
                </a>
                <a 
                  href="https://www.youtube.com/@govparaibadigital" 
                  className="size-10 rounded-xl bg-white/5 flex items-center justify-center hover:bg-primary hover:text-white transition-all border border-white/10"
                >
                  <Youtube size={20} />
                </a>
              </div>
            </div>

            {/* Quick Links */}
            <div>
              <h4 className="text-white font-bold mb-6 uppercase tracking-widest text-xs">Links Rápidos</h4>
              <ul className="space-y-4 text-sm">
                {mainLinks.map((link) => (
                  <li key={link.path}>
                    <Link to={link.path} className="hover:text-primary transition-colors">{link.name}</Link>
                  </li>
                ))}
              </ul>
            </div>

            {/* Portals */}
            <div>
              <h4 className="text-white font-bold mb-6 uppercase tracking-widest text-xs">Portais</h4>
              <ul className="space-y-4 text-sm">
                {portalLinks.map((link) => (
                  <li key={link.path}>
                    <Link to={link.status === 'Ativo' ? link.path : '#'} className={`hover:text-primary transition-colors ${link.status !== 'Ativo' ? 'opacity-50 cursor-not-allowed' : ''}`}>
                      {link.name}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>

            {/* Contact Info */}
            <div>
              <h4 className="text-white font-bold mb-6 uppercase tracking-widest text-xs">Contato</h4>
              <ul className="space-y-4 text-sm">
                <li className="flex gap-3">
                  <MapPin size={18} className="text-primary shrink-0" />
                  <span>R. Severina Maria Vasconcelos de Carvalho, S/N - Ernesto Geisel, João Pessoa - PB</span>
                </li>
                <li className="flex gap-3">
                  <Phone size={18} className="text-primary shrink-0" />
                  <div className="flex flex-col">
                    <span>(83) 9 9999 - 9999</span>
                    <a 
                      href="https://wa.me/5583988888888" 
                      target="_blank" 
                      rel="noopener noreferrer"
                      className="text-primary hover:underline font-semibold"
                    >
                      (83) 9 8888 - 8888 (WhatsApp)
                    </a>
                  </div>
                </li>
                <li className="flex gap-3">
                  <Mail size={18} className="text-primary shrink-0" />
                  <div className="flex flex-col break-all">
                    <span>25114905@see.pb.gov.br</span>
                    <span>colegiomiltoncampos@gmail.com</span>
                  </div>
                </li>
              </ul>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}
