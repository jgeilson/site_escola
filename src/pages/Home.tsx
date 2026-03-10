import { Link } from 'react-router-dom';
import { motion } from 'motion/react';
import { ArrowRight, School, Rocket, Brain, Calendar, LogIn, User, Users, ShieldCheck } from 'lucide-react';

export default function Home() {
  const news = [
    {
      title: "Feira de Tecnologia Milton Campos 2024",
      category: "Inovação",
      description: "Nossos alunos apresentam projetos inovadores de robótica e sustentabilidade que podem mudar a comunidade.",
      date: "15 de Outubro, 2023",
      image: "https://lh3.googleusercontent.com/aida-public/AB6AXuCCxvKd8g62-fWw1Oo3MTcNtyGwnRJFAYZqzvlSS7TUzzmAt5vGKCLUCee_YxE4pGVRaqteYUeniKvJZm90y-9Fa4yLrMkOM06ia_OQXo9-AOXy5QTP-h6JHns-fXY9HlpqFuR3ckwPFIhSa7-8HIL54nZKgNy2v8ocC7P4qpQfSXW0cmYv7R9_jBUAmTlNtiDOtJ4gO41fquKtZ6Fpqm8ILuqExBHvc75gMVvqygMnHR1XUfcFyaW407kmFplfQicTzO3tHZALAu0"
    },
    {
      title: "Ciclo de Palestras: Saúde Mental na Escola",
      category: "Comunidade",
      description: "Um bate-papo fundamental entre pais, alunos e especialistas sobre bem-estar e equilíbrio emocional.",
      date: "22 de Outubro, 2023",
      image: "https://lh3.googleusercontent.com/aida-public/AB6AXuAa3Azr8CrEvdFBhirtVfO7IoV8PclGNdaylaN3FEBtYItObeagrbH2p7SmIh6wXNNK_Ylt3Me2wdMXOpnbYaip9EKv5cJ2HujYsISiFNTbmzZf3XgShqUYOqpu5Nnu-VMZFBLCt-LJFoYRdaSqrYX_vC9Io-dz_-3C1_ZLdBLoy8bUuP17F_bCbG3NcwpMfapryuSJmnWb8PIHA33DG5Z8GDScM9MmMK-G_FVri8_cG9ZS4DO_uVjVQN7pms2DLVEZMec2Jxw1GLY"
    },
    {
      title: "Resultados do Simulado Nacional ENEM",
      category: "Aprovação",
      description: "A ECI Milton Campos alcança as maiores notas da região no último simulado nacional. Parabéns aos nossos alunos!",
      date: "05 de Novembro, 2023",
      image: "https://lh3.googleusercontent.com/aida-public/AB6AXuDTPaKfU6OT-s4DcQEkFZMmt3eIoOxrcYz7LZfvT0jOzi_ZelnQ75YPoqobOBxlZBAILeG83Epcc8c7DKJSlNw7wKyXjGUuM23vZYaNwV6cxXeT1ASjI86GxTGmW4wOaLXy1mrWma_O9E_Kec_pDNhE_2Khc0ZNxKhxFlrGXdRvUUEQDCRRzRs-SXP1Vvj-e3FfkRckh4z9DwBJVrxHdhwCcduQDzNCSKYOQPzzoD5nld9ck-CT8mHXRBDoh3UCqqVmAXMv2rsqtao"
    }
  ];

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
              Prepare-se para o futuro com excelência.
            </motion.h1>
            <motion.p
              initial={{ y: 20, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              transition={{ delay: 0.3 }}
              className="text-lg md:text-xl text-white/90 mb-8 font-light"
            >
              Educação de alta qualidade, inovação e desenvolvimento humano para o Ensino Médio. Formamos líderes conscientes e preparados.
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
              <h2 className="text-3xl md:text-4xl font-bold mt-4 mb-6 leading-tight">Compromisso com o Conhecimento e a Transformação</h2>
              <p className="text-slate-600 text-lg mb-6 leading-relaxed">
                Fundado com a missão de transformar vidas através do conhecimento, a ECI Milton Campos combina tradição e inovação para oferecer uma formação integral aos seus alunos.
              </p>
              <p className="text-slate-600 text-lg mb-8 leading-relaxed">
                Acreditamos que a educação vai além da sala de aula. Nossa metodologia foca no desenvolvimento crítico, na empatia e na preparação técnica para os maiores desafios globais e vestibulares do país.
              </p>
              <div className="grid grid-cols-2 gap-8">
                <div>
                  <div className="text-3xl font-black text-primary mb-1">25+</div>
                  <div className="text-sm font-medium text-slate-500 uppercase tracking-wider">Anos de Tradição</div>
                </div>
                <div>
                  <div className="text-3xl font-black text-primary mb-1">98%</div>
                  <div className="text-sm font-medium text-slate-500 uppercase tracking-wider">Aprovação Vestibular</div>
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
            <p className="text-slate-600">Os pilares que sustentam nossa excelência pedagógica e preparam nossos alunos para um futuro brilhante.</p>
          </div>
          <div className="grid md:grid-cols-3 gap-8">
            <div className="bg-white p-8 rounded-2xl border border-primary/10 shadow-sm hover:shadow-xl transition-all duration-300">
              <div className="w-14 h-14 bg-primary/10 rounded-xl flex items-center justify-center mb-6">
                <School className="text-primary" size={32} />
              </div>
              <h3 className="text-xl font-bold mb-4">Excelência Acadêmica</h3>
              <p className="text-slate-600 leading-relaxed">
                Corpo docente altamente qualificado e material didático de ponta, focado nos principais vestibulares e no ENEM.
              </p>
            </div>
            <div className="bg-white p-8 rounded-2xl border border-primary/10 shadow-sm hover:shadow-xl transition-all duration-300">
              <div className="w-14 h-14 bg-primary/10 rounded-xl flex items-center justify-center mb-6">
                <Rocket className="text-primary" size={32} />
              </div>
              <h3 className="text-xl font-bold mb-4">Tecnologia e Inovação</h3>
              <p className="text-slate-600 leading-relaxed">
                Laboratórios modernos, aulas de robótica e uso de plataformas digitais para potencializar o aprendizado dinâmico.
              </p>
            </div>
            <div className="bg-white p-8 rounded-2xl border border-primary/10 shadow-sm hover:shadow-xl transition-all duration-300">
              <div className="w-14 h-14 bg-primary/10 rounded-xl flex items-center justify-center mb-6">
                <Brain className="text-primary" size={32} />
              </div>
              <h3 className="text-xl font-bold mb-4">Apoio Socioemocional</h3>
              <p className="text-slate-600 leading-relaxed">
                Acompanhamento psicológico e projetos que desenvolvem inteligência emocional, resiliência e habilidades de liderança.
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
                shadow: "shadow-blue-500/20"
              },
              {
                title: "Portal do Docente",
                desc: "Diário de classe, planos de aula e avaliações.",
                icon: Users,
                path: "/docente",
                color: "from-emerald-600 to-teal-500",
                shadow: "shadow-emerald-500/20"
              },
              {
                title: "Gestão Escolar",
                desc: "Relatórios, matrículas e controle administrativo.",
                icon: ShieldCheck,
                path: "/gestao",
                color: "from-slate-700 to-slate-800",
                shadow: "shadow-slate-500/20"
              }
            ].map((portal, idx) => (
              <motion.div
                key={idx}
                whileHover={{ y: -10 }}
                className={`bg-white/5 backdrop-blur-md border border-white/10 p-10 rounded-3xl flex flex-col items-center text-center group transition-all hover:bg-white/10 ${portal.shadow}`}
              >
                <div className={`size-20 rounded-2xl bg-gradient-to-br ${portal.color} flex items-center justify-center text-white mb-8 shadow-2xl group-hover:scale-110 transition-transform`}>
                  <portal.icon size={40} />
                </div>
                <h3 className="text-2xl font-bold text-white mb-4">{portal.title}</h3>
                <p className="text-slate-400 mb-8 leading-relaxed">{portal.desc}</p>
                <Link
                  to={portal.path}
                  className="mt-auto flex items-center gap-2 text-white font-bold hover:text-primary transition-colors"
                >
                  Acessar Agora
                  <ArrowRight size={20} />
                </Link>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* News Section */}
      <section className="py-24">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-end justify-between mb-12">
            <div className="max-w-xl">
              <h2 className="text-3xl font-bold mb-4">Fique por dentro</h2>
              <p className="text-slate-600">Notícias, eventos e as últimas conquistas da nossa comunidade escolar.</p>
            </div>
            <a href="#" className="text-primary font-bold flex items-center gap-2 hover:gap-3 transition-all">
              Ver todas as notícias
              <ArrowRight size={20} />
            </a>
          </div>
          <div className="grid md:grid-cols-3 gap-8">
            {news.map((item, index) => (
              <div key={index} className="group cursor-pointer">
                <div className="relative overflow-hidden rounded-xl mb-4 aspect-[4/3]">
                  <img
                    className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-110"
                    src={item.image}
                    alt={item.title}
                    referrerPolicy="no-referrer"
                  />
                  <div className="absolute top-4 left-4 bg-primary text-white text-[10px] font-bold px-3 py-1 rounded-full uppercase tracking-wider">
                    {item.category}
                  </div>
                </div>
                <h4 className="text-lg font-bold group-hover:text-primary transition-colors mb-2">{item.title}</h4>
                <p className="text-slate-500 text-sm line-clamp-2">{item.description}</p>
                <div className="mt-4 flex items-center text-xs text-slate-400 font-medium">
                  <Calendar size={14} className="mr-1" />
                  {item.date}
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>
    </motion.div>
  );
}
