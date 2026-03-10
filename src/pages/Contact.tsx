import { motion } from 'motion/react';
import { MapPin, Phone, Mail, Send, Clock, Navigation } from 'lucide-react';

export default function Contact() {
  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="flex-1 px-6 md:px-20 lg:px-40 py-12"
    >
      <div className="max-w-[1200px] mx-auto">
        <div className="mb-12">
          <h1 className="text-slate-900 text-4xl md:text-5xl font-black leading-tight tracking-tight mb-4">Fale Conosco</h1>
          <p className="text-slate-600 text-lg max-w-2xl">Estamos prontos para atender você e sua família. Seja para tirar dúvidas, agendar uma visita ou conhecer nossa proposta pedagógica.</p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 mb-16">
          <div className="flex flex-col gap-4 rounded-xl border border-primary/10 bg-white p-6 shadow-sm hover:shadow-md transition-shadow">
            <div className="text-primary bg-primary/10 size-12 flex items-center justify-center rounded-lg">
              <MapPin size={24} />
            </div>
            <div>
              <h3 className="text-slate-900 text-lg font-bold">Endereço</h3>
              <p className="text-slate-600 text-sm">Rua das Flores, 123 - Bairro Milton Campos, São Paulo - SP</p>
            </div>
          </div>
          <div className="flex flex-col gap-4 rounded-xl border border-primary/10 bg-white p-6 shadow-sm hover:shadow-md transition-shadow">
            <div className="text-primary bg-primary/10 size-12 flex items-center justify-center rounded-lg">
              <Phone size={24} />
            </div>
            <div>
              <h3 className="text-slate-900 text-lg font-bold">Telefone</h3>
              <p className="text-slate-600 text-sm">(11) 4567-8900<br />(11) 98765-4321</p>
            </div>
          </div>
          <div className="flex flex-col gap-4 rounded-xl border border-primary/10 bg-white p-6 shadow-sm hover:shadow-md transition-shadow">
            <div className="text-primary bg-primary/10 size-12 flex items-center justify-center rounded-lg">
              <Mail size={24} />
            </div>
            <div>
              <h3 className="text-slate-900 text-lg font-bold">E-mail</h3>
              <p className="text-slate-600 text-sm">contato@ecimiltoncampos.com.br<br />secretaria@ecimiltoncampos.com.br</p>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-12 items-start">
          <div className="bg-white p-8 rounded-2xl border border-primary/10 shadow-xl">
            <h2 className="text-slate-900 text-2xl font-bold mb-6">Envie uma Mensagem</h2>
            <form className="space-y-4" onSubmit={(e) => e.preventDefault()}>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <label className="flex flex-col gap-2">
                  <span className="text-slate-700 text-sm font-semibold">Nome Completo</span>
                  <input
                    type="text"
                    className="rounded-lg border-slate-200 bg-slate-50 p-3 focus:ring-2 focus:ring-primary focus:border-transparent outline-none text-slate-900"
                    placeholder="Seu nome"
                  />
                </label>
                <label className="flex flex-col gap-2">
                  <span className="text-slate-700 text-sm font-semibold">E-mail</span>
                  <input
                    type="email"
                    className="rounded-lg border-slate-200 bg-slate-50 p-3 focus:ring-2 focus:ring-primary focus:border-transparent outline-none text-slate-900"
                    placeholder="seu@email.com"
                  />
                </label>
              </div>
              <label className="flex flex-col gap-2">
                <span className="text-slate-700 text-sm font-semibold">Assunto</span>
                <select className="rounded-lg border-slate-200 bg-slate-50 p-3 focus:ring-2 focus:ring-primary focus:border-transparent outline-none text-slate-900">
                  <option>Informações sobre Matrícula</option>
                  <option>Dúvidas Pedagógicas</option>
                  <option>Financeiro</option>
                  <option>Outros</option>
                </select>
              </label>
              <label className="flex flex-col gap-2">
                <span className="text-slate-700 text-sm font-semibold">Mensagem</span>
                <textarea
                  className="rounded-lg border-slate-200 bg-slate-50 p-3 focus:ring-2 focus:ring-primary focus:border-transparent outline-none text-slate-900 resize-none"
                  placeholder="Como podemos ajudar?"
                  rows={4}
                ></textarea>
              </label>
              <button className="w-full bg-primary hover:bg-primary/90 text-white font-bold py-4 rounded-lg transition-all shadow-lg shadow-primary/20 flex items-center justify-center gap-2 mt-4" type="submit">
                <Send size={18} />
                Enviar Mensagem
              </button>
            </form>
          </div>

          <div className="flex flex-col gap-6">
            <div className="rounded-2xl overflow-hidden border border-primary/10 shadow-lg h-[400px] relative group">
              <img
                src="https://lh3.googleusercontent.com/aida-public/AB6AXuAEJ7jRZuzRjhALfuXf4lzN50v_4CHtgiNTrqoXAV3RTvcPlgr1Ha4rAH9x5r5DtSvktKSuNjM-RHOK-Cf_KxbvDGLdPk004Co9J6gs6O5kpw420JdLTdusZlX2ckLbSGC9byEIgc6hwcb5mhzJKiwCLMZOwhmqRZb5Ct_SyFvr1eww1xuyP7TLjQw498gXA7t9e21PefhKmKVLbgR3YLeRR8RWBbjlmsO_pA-fa4ghX3BPEpE66tNaB0CwX0-AjznhZxqe4z7Yzcc"
                alt="Localização"
                className="w-full h-full object-cover"
                referrerPolicy="no-referrer"
              />
              <div className="absolute inset-0 bg-primary/5 group-hover:bg-transparent transition-colors pointer-events-none"></div>
              <div className="absolute bottom-4 left-4 right-4 bg-white/90 backdrop-blur-sm p-4 rounded-xl border border-primary/10">
                <div className="flex items-center gap-3">
                  <Navigation className="text-primary" size={20} />
                  <p className="text-slate-900 font-semibold text-sm">Clique para ver no Google Maps</p>
                </div>
              </div>
            </div>
            <div className="bg-primary/5 p-6 rounded-2xl border border-primary/20">
              <h3 className="text-primary font-bold mb-2 flex items-center gap-2">
                <Clock size={18} />
                Horário de Atendimento
              </h3>
              <ul className="text-slate-700 text-sm space-y-1">
                <li className="flex justify-between"><span>Segunda a Sexta:</span> <span className="font-semibold">07:00 - 19:00</span></li>
                <li className="flex justify-between"><span>Sábado:</span> <span className="font-semibold">08:00 - 12:00</span></li>
                <li className="flex justify-between"><span>Domingo:</span> <span className="font-semibold italic">Fechado</span></li>
              </ul>
            </div>
          </div>
        </div>
      </div>
    </motion.div>
  );
}
