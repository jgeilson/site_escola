import React, { ReactNode, useState } from 'react';
import { motion } from 'motion/react';
import { GraduationCap, Lock, User, ArrowRight, Loader2 } from 'lucide-react';

interface LoginTemplateProps {
  title: string;
  subtitle: string;
  role: 'estudante' | 'docente' | 'gestao' | 'secretaria';
  image: string;
  onLogin?: (username: string, password: string) => void;
  isLoading?: boolean;
  error?: string | null;
  hideSignup?: boolean;
}

export default function LoginTemplate({ title, subtitle, role, image, onLogin, isLoading, error, hideSignup }: LoginTemplateProps) {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');

  const colors = {
    estudante: 'bg-primary',
    docente: 'bg-emerald-600',
    gestao: 'bg-slate-800',
    secretaria: 'bg-indigo-600',
  };

  const textColors = {
    estudante: 'text-primary',
    docente: 'text-emerald-600',
    gestao: 'text-slate-800',
    secretaria: 'text-indigo-600',
  };

  const handleDefaultLogin = (e: React.FormEvent) => {
    e.preventDefault();
    if (onLogin) onLogin(username, password);
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -20 }}
      className="min-h-[calc(100vh-80px)] flex items-center justify-center p-6 bg-slate-50"
    >
      <div className="max-w-5xl w-full bg-white rounded-3xl shadow-2xl overflow-hidden flex flex-col md:flex-row">
        {/* Left Side: Form */}
        <div className="flex-1 p-10 lg:p-16 flex flex-col justify-center">
          <div className="mb-10">
            <div className={`inline-flex items-center justify-center size-12 rounded-xl ${colors[role]} text-white mb-6 shadow-lg`}>
              <GraduationCap size={28} />
            </div>
            <h1 className="text-3xl font-black text-slate-900 mb-2">{title}</h1>
            <p className="text-slate-500">{subtitle}</p>
          </div>

          <form className="space-y-6" onSubmit={handleDefaultLogin}>
            {error && (
              <div className="p-3 bg-red-50 border border-red-100 text-red-600 text-sm font-medium rounded-xl">
                {error}
              </div>
            )}
            <div className="space-y-2">
              <label className="text-sm font-bold text-slate-700 ml-1">Usuário / Matrícula</label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none text-slate-400">
                  <User size={20} />
                </div>
                <input
                  type="text"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  className="w-full pl-12 pr-4 py-4 bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-primary focus:border-transparent outline-none transition-all text-slate-900"
                  placeholder="Seu usuário"
                  required
                />
              </div>
            </div>

            <div className="space-y-2">
              <div className="flex justify-between items-center ml-1">
                <label className="text-sm font-bold text-slate-700">Senha</label>
                <a href="#" className={`text-xs font-bold ${textColors[role]} hover:underline`}>Esqueceu a senha?</a>
              </div>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none text-slate-400">
                  <Lock size={20} />
                </div>
                <input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full pl-12 pr-4 py-4 bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-primary focus:border-transparent outline-none transition-all text-slate-900"
                  placeholder="••••••••"
                  required
                />
              </div>
            </div>

            <div className="flex items-center justify-between ml-1">
              <div className="flex items-center gap-2">
                <input type="checkbox" id="remember" className="rounded border-slate-300 text-primary focus:ring-primary" />
                <label htmlFor="remember" className="text-sm text-slate-600">Lembrar acesso</label>
              </div>
            </div>

            <button 
              disabled={isLoading}
              className={`w-full py-4 rounded-xl text-white font-bold shadow-xl transition-all flex items-center justify-center gap-2 group ${colors[role]} hover:opacity-90 disabled:opacity-50`}
            >
              {isLoading ? (
                <Loader2 size={20} className="animate-spin" />
              ) : (
                <>
                  Entrar no Portal
                  <ArrowRight size={20} className="group-hover:translate-x-1 transition-transform" />
                </>
              )}
            </button>
          </form>

          {!hideSignup && (
            <div className="mt-12 pt-8 border-t border-slate-100 text-center">
              <p className="text-sm text-slate-500">
                Não tem uma conta? <a href="/signup" className={`font-bold ${textColors[role]} hover:underline`}>Cadastre-se</a>
              </p>
            </div>
          )}
        </div>

        {/* Right Side: Image/Branding */}
        <div className="hidden md:block md:w-5/12 relative">
          <img
            src={image}
            alt="Login Background"
            className="absolute inset-0 w-full h-full object-cover"
            referrerPolicy="no-referrer"
          />
          <div className={`absolute inset-0 ${colors[role]} opacity-60 mix-blend-multiply`}></div>
          <div className="absolute inset-0 bg-gradient-to-t from-slate-900/80 via-transparent to-transparent"></div>
          <div className="absolute bottom-10 left-10 right-10 text-white">
            <blockquote className="text-xl font-medium italic mb-4">
              "A educação é o passaporte para o futuro, pois o amanhã pertence àqueles que se preparam hoje."
            </blockquote>
            <cite className="text-sm font-bold uppercase tracking-wider opacity-80">— Malcolm X</cite>
          </div>
        </div>
      </div>
    </motion.div>
  );
}
