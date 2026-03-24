import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'motion/react';
import { ArrowRight, School, Rocket, Brain, Calendar, LogIn, User, Users, ShieldCheck, Instagram as InstagramIcon, Loader2, BookOpen, Trophy } from 'lucide-react';
import { fetchEmbedsFromSheet, InstagramEmbed } from '../services/newsService';

export default function Home() {
  const [embeds, setEmbeds] = useState<InstagramEmbed[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setLoading(true);
    setError(null);
    fetchEmbedsFromSheet()
      .then(data => {
        if (data && data.length > 0) {
          setEmbeds(data);
        }
      })
      .catch(err => {
        console.error('Failed to fetch embeds:', err);
        if (err.message === 'VITE_GOOGLE_SHEET_ID não configurado no servidor') {
          setError('O ID da planilha não foi configurado no servidor. Por favor, adicione VITE_GOOGLE_SHEET_ID nos Segredos.');
        } else {
          setError('Erro ao carregar postagens do Instagram. Verifique se a planilha está compartilhada com o e-mail da conta de serviço.');
        }
      })
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    // Load Instagram embed script
    const script = document.createElement('script');
    script.src = "//www.instagram.com/embed.js";
    script.async = true;
    document.body.appendChild(script);

    // If script is already loaded, re-process embeds
    if ((window as any).instgrm) {
      (window as any).instgrm.Embeds.process();
    }

    return () => {
      // Clean up script if needed (optional, usually fine to leave)
      if (document.body.contains(script)) {
        document.body.removeChild(script);
      }
    };
  }, [embeds]); // Re-run when embeds change

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
    >
      {/* Hero Section */}
      <section className="relative h-[600px] flex items-center overflow-hidden">
        <div className="absolute inset-0 bg-gradient-to-r from-slate-900/80 to-transparent z-10"></div>
        <div
          className="absolute inset-0 bg-cover bg-center"
          style={{ backgroundImage: "url('https://lh3.googleusercontent.com/aida-public/AB6AXuBWMsmpb2OkpwUDtwBOUl844aEmZsbP-zVuFvgEUmBFOU20NhBBOtBxza-f5LB80yfeyS6LZkd3Wb-1C0YeYLNA1OPZZM5Phlz3dX_eSn-C-bmeVlLbNS9mTYDWbMffU519BC0iSXcDA3B4oq4jM_qEalEjiModjVOad3miFy7UcTcjKyigz19Tcrdu_eVQr6y839-wUuU0HpPNJYsmiCgbiKXcmdzNAOWFbNh71Y3aCaAlb3lqU50GLBgdut1Xk_YhE98BMqgaXkM')" }}
        ></div>
        <div className="relative z-20 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 w-full">
          <div className="max-w-2xl">
            <motion.h1
              initial={{ y: 20, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              transition={{ delay: 0.2 }}
              className="text-4xl md:text-6xl font-black text-white leading-tight mb-6"
            >
              Bem-vindo ao Portal da ECI Milton Campos
            </motion.h1>
            <motion.p
              initial={{ y: 20, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              transition={{ delay: 0.3 }}
              className="text-lg md:text-xl text-white/90 mb-8 font-light"
            >
              Educação de Qualidade e Gestão Eficiente a serviço da nossa comunidade escolar.
            </motion.p>
            <motion.div
              initial={{ y: 20, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              transition={{ delay: 0.4 }}
              className="flex flex-wrap gap-4"
            >
              <Link to="/sobre" className="bg-primary hover:bg-primary/90 text-white px-8 py-4 rounded-xl text-base font-bold transition-all shadow-xl shadow-primary/20">
                Conheça nossa proposta
              </Link>
              <Link to="/contato" className="bg-white/10 hover:bg-white/20 backdrop-blur-sm text-white border border-white/30 px-8 py-4 rounded-xl text-base font-bold transition-all">
                Agendar Visita
              </Link>
            </motion.div>
          </div>
        </div>
      </section>

      {/* About Section */}
      <section className="py-24 bg-background-light">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid md:grid-cols-2 gap-16 items-center">
            <div className="relative group">
              <div className="absolute -inset-4 bg-primary/10 rounded-2xl transition-all group-hover:-inset-2"></div>
              <div className="relative rounded-xl overflow-hidden aspect-video shadow-2xl">
                <img
                  className="w-full h-full object-cover"
                  src="https://lh3.googleusercontent.com/aida-public/AB6AXuAKXYaQaq6l37-VaEc6gUpqmrYlYpMsZS6eGDgXXMdcopG8ZCywmBFRMuJwYpaGkfmLQgmGXSpS7DKEdagszvSYUgTpdCIf0_4QpLTfMGXPLgtkUtVIQkZORc9ew_MOVvVNZdBtyuvvphuHM2UEwTphyminLcKqwpy0KEZ3-DSE_7T9-iMQxHIX5Xkyt6uGG_skjSO6F5nco0APRXpk_zUVVOrcR5MSGPiw4ZyCRqL12uMwJE1XqBcpQBEFhYfiBV90yw7BWUKkXhE"
                  alt="Fachada moderna da ECI Milton Campos"
                  referrerPolicy="no-referrer"
                />
              </div>
            </div>
            <div>
              <span className="text-primary font-bold tracking-widest uppercase text-sm">Nossa História</span>
              <h2 className="text-3xl md:text-4xl font-bold mt-4 mb-6 leading-tight">Compromisso com a Transformação</h2>
              <p className="text-slate-600 text-lg mb-8 leading-relaxed">
                Localizada no bairro do Cuiá, a ECI Milton Campos é referência em Educação Integral, promovendo o protagonismo juvenil e a construção de projetos de vida através de práticas pedagógicas inovadoras.
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                <div className="flex items-center gap-4 p-4 bg-white rounded-xl border border-primary/10 shadow-sm">
                  <div className="size-10 rounded-lg bg-primary/10 flex items-center justify-center text-primary">
                    <BookOpen size={20} />
                  </div>
                  <span className="font-bold text-slate-700">Educação Integral</span>
                </div>
                <div className="flex items-center gap-4 p-4 bg-white rounded-xl border border-primary/10 shadow-sm">
                  <div className="size-10 rounded-lg bg-primary/10 flex items-center justify-center text-primary">
                    <Trophy size={20} />
                  </div>
                  <span className="font-bold text-slate-700">Protagonismo Juvenil</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Highlights Section */}
      <section className="py-24 bg-primary/5">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-3xl mx-auto mb-16">
            <h2 className="text-3xl md:text-4xl font-bold mb-4">Destaques do Ensino Médio</h2>
            <p className="text-slate-600">Os pilares que orientam nossa prática pedagógica e o desenvolvimento integral de nossos estudantes.</p>
          </div>
          <div className="grid md:grid-cols-3 gap-8">
            <div className="bg-white p-8 rounded-2xl border border-primary/10 shadow-sm hover:shadow-xl transition-all duration-300">
              <div className="w-14 h-14 bg-primary/10 rounded-xl flex items-center justify-center mb-6">
                <School className="text-primary" size={32} />
              </div>
              <h3 className="text-xl font-bold mb-4">Formação Integral</h3>
              <p className="text-slate-600 leading-relaxed">
                Desenvolvimento acadêmico e humano, preparando o estudante para o ENEM e para os desafios da vida cidadã.
              </p>
            </div>
            <div className="bg-white p-8 rounded-2xl border border-primary/10 shadow-sm hover:shadow-xl transition-all duration-300">
              <div className="w-14 h-14 bg-primary/10 rounded-xl flex items-center justify-center mb-6">
                <Rocket className="text-primary" size={32} />
              </div>
              <h3 className="text-xl font-bold mb-4">Inovação Pedagógica</h3>
              <p className="text-slate-600 leading-relaxed">
                Uso de ferramentas digitais e metodologias que estimulam a curiosidade e o aprendizado prático no dia a dia.
              </p>
            </div>
            <div className="bg-white p-8 rounded-2xl border border-primary/10 shadow-sm hover:shadow-xl transition-all duration-300">
              <div className="w-14 h-14 bg-primary/10 rounded-xl flex items-center justify-center mb-6">
                <Brain className="text-primary" size={32} />
              </div>
              <h3 className="text-xl font-bold mb-4">Projeto de Vida</h3>
              <p className="text-slate-600 leading-relaxed">
                Acompanhamento focado no protagonismo juvenil, ajudando o aluno a planejar seu futuro e desenvolver competências socioemocionais.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Portals Section */}
      <section className="py-24 bg-slate-900 overflow-hidden relative">
        <div className="absolute top-0 left-0 w-full h-full opacity-10 pointer-events-none">
          <div className="absolute top-10 left-10 w-64 h-64 bg-primary rounded-full blur-3xl"></div>
          <div className="absolute bottom-10 right-10 w-96 h-96 bg-emerald-600 rounded-full blur-3xl"></div>
        </div>
        
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
          <div className="text-center max-w-3xl mx-auto mb-16">
            <h2 className="text-3xl md:text-5xl font-black text-white mb-6">Portais da Comunidade</h2>
            <p className="text-slate-400 text-lg">Acesse sua área restrita para gerenciar suas atividades acadêmicas e administrativas.</p>
          </div>

          <div className="grid md:grid-cols-3 gap-8">
            {[
              {
                title: "Portal do Aluno",
                desc: "Notas, faltas, materiais e cronograma de estudos.",
                icon: User,
                path: "/estudante",
                color: "from-blue-600 to-primary",
                shadow: "shadow-blue-500/20",
                status: "Em Breve"
              },
              {
                title: "Portal do Docente",
                desc: "Diário de classe, planos de aula e avaliações.",
                icon: Users,
                path: "/docente",
                color: "from-emerald-600 to-teal-500",
                shadow: "shadow-emerald-500/20",
                status: "Em Breve"
              },
              {
                title: "Gestão Escolar",
                desc: "Relatórios, matrículas e controle administrativo.",
                icon: ShieldCheck,
                path: "/gestao",
                color: "from-slate-700 to-slate-800",
                shadow: "shadow-slate-500/20",
                active: true
              }
            ].map((portal, idx) => (
              <motion.div
                key={idx}
                whileHover={portal.active ? { y: -10 } : {}}
                className={`bg-white/5 backdrop-blur-md border border-white/10 p-10 rounded-3xl flex flex-col items-center text-center group transition-all ${portal.active ? `hover:bg-white/10 ${portal.shadow}` : 'opacity-60 grayscale'}`}
              >
                <div className="relative mb-8">
                  <div className={`size-20 rounded-2xl bg-gradient-to-br ${portal.color} flex items-center justify-center text-white shadow-2xl ${portal.active ? 'group-hover:scale-110' : ''} transition-transform`}>
                    <portal.icon size={40} />
                  </div>
                  {portal.status && (
                    <div className={`absolute -top-3 -right-3 px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-wider ${portal.active ? 'bg-primary text-white' : 'bg-slate-700 text-slate-300'}`}>
                      {portal.status}
                    </div>
                  )}
                </div>
                <h3 className="text-2xl font-bold text-white mb-4">{portal.title}</h3>
                <p className="text-slate-400 mb-8 leading-relaxed">{portal.desc}</p>
                {portal.active ? (
                  <Link
                    to={portal.path}
                    className="mt-auto flex items-center gap-2 text-white font-bold hover:text-primary transition-colors"
                  >
                    Acessar Agora
                    <ArrowRight size={20} />
                  </Link>
                ) : (
                  <span className="mt-auto flex items-center gap-2 text-slate-500 font-bold cursor-not-allowed">
                    Acesso Restrito
                  </span>
                )}
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* News Section (Instagram Feed) */}
      <section className="py-24 bg-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col md:flex-row items-center justify-between mb-12 gap-6">
            <div className="max-w-xl text-center md:text-left">
              <h2 className="text-3xl md:text-4xl font-bold mb-4">Notícias e Eventos</h2>
              <p className="text-slate-600">Acompanhe as últimas atividades e conquistas da nossa comunidade escolar diretamente do Instagram.</p>
            </div>
            <div className="flex flex-wrap gap-4">
              <a 
                href="https://www.instagram.com/eci.miltoncampos/" 
                target="_blank" 
                rel="noopener noreferrer"
                className="bg-gradient-to-tr from-[#f09433] via-[#dc2743] to-[#bc1888] text-white px-6 py-3 rounded-xl font-bold flex items-center gap-2 hover:scale-105 transition-transform shadow-lg"
              >
                <InstagramIcon size={20} />
                Seguir no Instagram
              </a>
            </div>
          </div>

          {/* Instagram Embeds from Google Sheet */}
          {loading ? (
            <div className="flex flex-col items-center justify-center py-20 text-slate-400">
              <Loader2 className="animate-spin mb-4" size={40} />
              <p className="font-medium">Carregando novidades...</p>
            </div>
          ) : error ? (
            <div className="text-center py-20 px-4 bg-red-50 rounded-3xl border border-red-100">
              <p className="text-red-600 font-medium mb-2">⚠️ {error}</p>
              <p className="text-red-400 text-sm">Certifique-se de que a planilha está "Publicada na Web" como CSV.</p>
            </div>
          ) : embeds.length > 0 ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8 justify-items-center">
              {embeds.map((embed) => (
                <div 
                  key={embed.id}
                  className="w-full max-w-[320px] overflow-hidden rounded-xl shadow-sm border border-slate-100 bg-white"
                  dangerouslySetInnerHTML={{ __html: embed.html }}
                />
              ))}
            </div>
          ) : (
            <div className="text-center py-20 text-slate-400">
              <p className="font-medium">Nenhuma postagem encontrada. Configure o ID da planilha para exibir as novidades.</p>
            </div>
          )}
        </div>
      </section>
    </motion.div>
  );
}
