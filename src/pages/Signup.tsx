import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'motion/react';
import { GraduationCap, Lock, User, ArrowRight, Loader2, Mail, CheckCircle2 } from 'lucide-react';

export default function Signup() {
  const navigate = useNavigate();
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);

  const [formData, setFormData] = useState({
    username: '',
    password: '',
    name: '',
    role: 'docente'
  });

  const handleSignup = async (e: React.FormEvent) => {
    e.preventDefault();
    console.log('handleSignup called with:', formData);
    setIsLoading(true);
    setError(null);

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 5000); // 5 second timeout

    try {
      console.log('Before fetch');
      let response;
      try {
        response = await fetch('/api/auth/signup', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(formData),
          signal: controller.signal
        });
      } catch (fetchError) {
        console.error('Fetch threw an error:', fetchError);
        // Also log the error message specifically
        if (fetchError instanceof Error) {
          console.error('Error message:', fetchError.message);
        }
        throw fetchError;
      } finally {
        clearTimeout(timeoutId);
      }
      console.log('After fetch');

      console.log('Response status:', response.status);
      const data = await response.json();
      console.log('Response data:', data);

      if (response.ok && data.success) {
        setSuccess(true);
      } else {
        setError(data.error || 'Falha ao realizar cadastro');
      }
    } catch (err: any) {
      console.error('Signup error:', err);
      setError('Erro de conexão. Tente novamente mais tarde.');
    } finally {
      setIsLoading(false);
    }
  };

  if (success) {
    return (
      <div className="min-h-[calc(100vh-80px)] flex items-center justify-center p-6 bg-slate-50">
        <motion.div 
          initial={{ opacity: 0, scale: 0.9 }}
          animate={{ opacity: 1, scale: 1 }}
          className="max-w-md w-full bg-white rounded-3xl shadow-2xl p-10 text-center"
        >
          <div className="size-20 bg-emerald-100 text-emerald-600 rounded-full flex items-center justify-center mx-auto mb-6">
            <CheckCircle2 size={40} />
          </div>
          <h1 className="text-2xl font-black text-slate-900 mb-4">Solicitação Enviada!</h1>
          <p className="text-slate-600 mb-8">
            Seu cadastro foi realizado com sucesso. Agora, aguarde a liberação da gestão para acessar o portal.
          </p>
          <button 
            onClick={() => navigate('/')}
            className="w-full py-4 bg-slate-900 text-white rounded-xl font-bold hover:bg-slate-800 transition-all"
          >
            Voltar para o Início
          </button>
        </motion.div>
      </div>
    );
  }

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
            <div className="inline-flex items-center justify-center size-12 rounded-xl bg-slate-900 text-white mb-6 shadow-lg">
              <GraduationCap size={28} />
            </div>
            <h1 className="text-3xl font-black text-slate-900 mb-2">Solicitar Acesso</h1>
            <p className="text-slate-500">Preencha os dados abaixo para solicitar seu acesso ao portal.</p>
          </div>

          <form className="space-y-4" onSubmit={handleSignup}>
            {error && (
              <div className="p-3 bg-red-50 border border-red-100 text-red-600 text-sm font-medium rounded-xl">
                {error}
              </div>
            )}
            
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-2">
                <label className="text-sm font-bold text-slate-700 ml-1">Nome Completo</label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none text-slate-400">
                    <User size={20} />
                  </div>
                  <input
                    type="text"
                    required
                    value={formData.name}
                    onChange={(e) => setFormData({...formData, name: e.target.value})}
                    className="w-full pl-12 pr-4 py-3 bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-slate-900 focus:border-transparent outline-none transition-all text-slate-900"
                    placeholder="Seu nome"
                  />
                </div>
              </div>

              <div className="space-y-2">
                <label className="text-sm font-bold text-slate-700 ml-1">Tipo de Acesso</label>
                <select 
                  value={formData.role}
                  onChange={(e) => setFormData({...formData, role: e.target.value})}
                  className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-slate-900 focus:border-transparent outline-none transition-all text-slate-900 font-medium"
                >
                  <option value="docente">Docente / Professor</option>
                  <option value="gestao">Gestão / Administrativo</option>
                  <option value="secretaria">Secretaria / Funcionário</option>
                </select>
              </div>
            </div>

            <div className="space-y-2">
              <label className="text-sm font-bold text-slate-700 ml-1">Usuário / E-mail</label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none text-slate-400">
                  <Mail size={20} />
                </div>
                <input
                  type="text"
                  required
                  value={formData.username}
                  onChange={(e) => setFormData({...formData, username: e.target.value})}
                  className="w-full pl-12 pr-4 py-3 bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-slate-900 focus:border-transparent outline-none transition-all text-slate-900"
                  placeholder="ex: joao.silva"
                />
              </div>
            </div>

            <div className="space-y-2">
              <label className="text-sm font-bold text-slate-700 ml-1">Senha</label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none text-slate-400">
                  <Lock size={20} />
                </div>
                <input
                  type="password"
                  required
                  value={formData.password}
                  onChange={(e) => setFormData({...formData, password: e.target.value})}
                  className="w-full pl-12 pr-4 py-3 bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-slate-900 focus:border-transparent outline-none transition-all text-slate-900"
                  placeholder="••••••••"
                />
              </div>
            </div>

            <button 
              disabled={isLoading}
              className="w-full py-4 bg-slate-900 rounded-xl text-white font-bold shadow-xl transition-all flex items-center justify-center gap-2 group hover:bg-slate-800 disabled:opacity-50 mt-6"
            >
              {isLoading ? (
                <Loader2 size={20} className="animate-spin" />
              ) : (
                <>
                  Solicitar Cadastro
                  <ArrowRight size={20} className="group-hover:translate-x-1 transition-transform" />
                </>
              )}
            </button>
          </form>

          <div className="mt-8 pt-6 border-t border-slate-100 text-center">
            <p className="text-sm text-slate-500">
              Já tem uma conta? <a href="/" className="font-bold text-slate-900 hover:underline">Fazer Login</a>
            </p>
          </div>
        </div>

        {/* Right Side: Image/Branding */}
        <div className="hidden md:block md:w-5/12 relative">
          <img
            src="https://lh3.googleusercontent.com/aida-public/AB6AXuAa3Azr8CrEvdFBhirtVfO7IoV8PclGNdaylaN3FEBtYItObeagrbH2p7SmIh6wXNNK_Ylt3Me2wdMXOpnbYaip9EKv5cJ2HujYsISiFNTbmzZf3XgShqUYOqpu5Nnu-VMZFBLCt-LJFoYRdaSqrYX_vC9Io-dz_-3C1_ZLdBLoy8bUuP17F_bCbG3NcwpMfapryuSJmnWb8PIHA33DG5Z8GDScM9MmMK-G_FVri8_cG9ZS4DO_uVjVQN7pms2DLVEZMec2Jxw1GLY"
            alt="Signup Background"
            className="absolute inset-0 w-full h-full object-cover"
            referrerPolicy="no-referrer"
          />
          <div className="absolute inset-0 bg-slate-900 opacity-60 mix-blend-multiply"></div>
          <div className="absolute inset-0 bg-gradient-to-t from-slate-900/80 via-transparent to-transparent"></div>
          <div className="absolute bottom-10 left-10 right-10 text-white">
            <h2 className="text-2xl font-black mb-2 uppercase tracking-tighter">Seja bem-vindo</h2>
            <p className="text-slate-200 text-sm leading-relaxed">
              Junte-se à nossa comunidade educacional. Após o cadastro, sua solicitação passará por uma revisão administrativa.
            </p>
          </div>
        </div>
      </div>
    </motion.div>
  );
}
