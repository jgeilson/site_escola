import { motion } from 'motion/react';
import { Target, Eye, Heart, CheckCircle, Cpu, BookOpen, Trophy, TreePine, MapPin, Phone, Mail } from 'lucide-react';

export default function About() {
  const values = [
    "Ética e Transparência",
    "Diversidade e Inclusão",
    "Gestão Democrática",
    "Sustentabilidade"
  ];

  const infrastructure = [
    {
      title: "Laboratório de TI",
      image: "https://lh3.googleusercontent.com/aida-public/AB6AXuBGUkGnio9vRJfOMDuJ8AyJAHEU1X132TO_Bry2AuzOLHGNir6AdcfbPXbu_7I_PwaQzt7lK2nLqCJF4QDO_-X9E_4fKLOcyXZKrSIRUStbhGjVCzoZhiQ3mJbWxFENp1csa4jGVmcYKs7MU7mtvt0Akr68w_TtR0hHnEdMKblkP6w5uMJZnj5RuFmLSz6B1-4_HPgKSB884fpx3Kq52Qsvxf2ZWPU-59bJtWGxng_niR-Y3io19QjT0IpI88ANP0D51Z8N7MI7POs"
    },
    {
      title: "Biblioteca",
      image: "https://lh3.googleusercontent.com/aida-public/AB6AXuAgN60mkngC7qT0j_GqEA1lfASLsnn2k6pblvIH8FtiHX4HQXP2dpiO8YNXRwU3He8hN9d6h4b16wCc6WJlEc87hNkmkaQ7qZ-OTEi4H9gzV0Y7tIaAdBWY02CfqlH4rA0JweWrErkW3EV4YJdXVHXJQ0P-BNuXMFFB2BZn_0KxRpnOeETONZDvwg3_va_NWfWkQfrBqcLCGy3SV_0vY2wL_Md9hJaZWUbNf3E_JeERQrl9gyVZkBXTvWvnJWNu3PsGF1aAw6CO0hI"
    }
  ];

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="w-full max-w-[1200px] mx-auto px-6 py-10 lg:py-16"
    >
      {/* Hero Section: Nossa História */}
      <section className="flex flex-col gap-12 items-center mb-20">
        <div className="w-full max-w-3xl aspect-video flex items-center justify-center bg-white rounded-xl shadow-2xl border-4 border-white p-8 overflow-hidden">
          <img 
            src="https://lh3.googleusercontent.com/d/1EEabkHDZslOSkC5herk521i5qBZntjfg" 
            alt="Logo ECI Milton Campos" 
            className="max-w-full max-h-full object-contain"
            referrerPolicy="no-referrer"
          />
        </div>
        <div className="w-full flex flex-col gap-6 text-left">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-primary/10 text-primary text-xs font-bold uppercase tracking-wider w-fit">
            <BookOpen size={14} />
            Educação Integral e Excelência
          </div>
          <h1 className="text-slate-900 text-4xl lg:text-6xl font-black leading-tight tracking-tight">
            Nossa História
          </h1>
          <div className="flex flex-col gap-4 text-slate-600 text-lg leading-relaxed">
            <p>
              A Escola Cidadã Integral Milton Campos está localizada no bairro do Cuiá, em João Pessoa/PB, e integra a rede da Secretaria de Estado da Educação da Paraíba. Desde sua criação, a escola tem desempenhado um papel fundamental na formação de jovens da comunidade local e de regiões vizinhas, como Ernesto Geisel, Novo Geisel, Geisel II, Gramame, Valentina, Planalto da Boa Esperança e Colinas do Sul.
            </p>
            <p>
              Atendendo estudantes do Ensino Médio, a instituição se consolidou como um espaço de aprendizagem, acolhimento e desenvolvimento humano. Com uma proposta voltada para a educação integral, a escola busca ir além dos conteúdos acadêmicos, promovendo também o desenvolvimento de competências socioemocionais, o protagonismo juvenil e a construção de projetos de vida.
            </p>
            <p>
              Ao longo de sua trajetória, a Milton Campos vem se adaptando aos desafios da educação contemporânea, enfrentando questões como a evasão escolar e as dificuldades de aprendizagem, muitas vezes relacionadas ao contexto socioeconômico dos estudantes. Mesmo diante dessas adversidades, a escola tem se mantido firme em seu compromisso com a inclusão, contando com o suporte do Atendimento Educacional Especializado (AEE) e de uma equipe dedicada e sensível às necessidades de cada estudante.
            </p>
            <p>
              Com um corpo docente qualificado e uma equipe gestora comprometida, a escola tem investido em práticas pedagógicas inovadoras e no uso consciente das tecnologias, compreendendo-as como ferramentas que ampliam as possibilidades de ensino, aprendizagem e transformação social.
            </p>
            <p>
              Mais do que um espaço físico, a Escola Cidadã Integral Milton Campos é um ambiente de construção coletiva, onde educar significa transformar vidas, fortalecer vínculos e preparar cidadãos para atuar de forma crítica, responsável e protagonista na sociedade.
            </p>
          </div>
          {/* Buttons removed temporarily */}
        </div>
      </section>

      {/* Mission, Vision, Values Section */}
      <section className="mb-24">
        <div className="text-center mb-12">
          <h2 className="text-3xl font-bold text-slate-900">Cultura Organizacional</h2>
          <div className="h-1.5 w-20 bg-primary mx-auto mt-4 rounded-full"></div>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
          {/* Missão */}
          <div className="flex flex-col gap-6 rounded-2xl border border-slate-200 bg-white p-8 shadow-sm hover:shadow-xl hover:-translate-y-1 transition-all">
            <div className="flex items-center justify-center size-14 rounded-xl bg-primary/10 text-primary">
              <Target size={32} />
            </div>
            <div className="flex flex-col gap-3">
              <h3 className="text-slate-900 text-2xl font-bold">Missão</h3>
              <p className="text-slate-600 leading-relaxed">
                Promover uma educação integral de qualidade, que articule conhecimentos acadêmicos, competências socioemocionais e o uso consciente das tecnologias, formando estudantes autônomos, críticos e protagonistas de seus projetos de vida.
              </p>
            </div>
          </div>
          {/* Visão */}
          <div className="flex flex-col gap-6 rounded-2xl border border-slate-200 bg-white p-8 shadow-sm hover:shadow-xl hover:-translate-y-1 transition-all">
            <div className="flex items-center justify-center size-14 rounded-xl bg-primary/10 text-primary">
              <Eye size={32} />
            </div>
            <div className="flex flex-col gap-3">
              <h3 className="text-slate-900 text-2xl font-bold">Visão</h3>
              <p className="text-slate-600 leading-relaxed">
                Ser referência em educação integral na comunidade, destacando-se pela inovação pedagógica, pelo uso significativo das tecnologias e pela formação de jovens preparados para os desafios do mundo contemporâneo.
              </p>
            </div>
          </div>
          {/* Valores */}
          <div className="flex flex-col gap-6 rounded-2xl border border-slate-200 bg-white p-8 shadow-sm hover:shadow-xl hover:-translate-y-1 transition-all">
            <div className="flex items-center justify-center size-14 rounded-xl bg-primary/10 text-primary">
              <Heart size={32} />
            </div>
            <div className="flex flex-col gap-3">
              <h3 className="text-slate-900 text-2xl font-bold">Valores</h3>
              <ul className="text-slate-600 space-y-2">
                {values.map((val) => (
                  <li key={val} className="flex items-center gap-2 font-medium">
                    <CheckCircle size={16} className="text-primary" /> {val}
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      </section>

      {/* Infrastructure Section */}
      <section className="bg-primary/5 rounded-3xl p-8 lg:p-16 mb-20">
        <div className="flex flex-col gap-12">
          <div className="max-w-2xl">
            <h2 className="text-slate-900 text-4xl font-black mb-4">Nossa Infraestrutura</h2>
            <p className="text-slate-600 text-lg">
              Nossa escola conta com uma infraestrutura adequada que apoia o desenvolvimento das atividades pedagógicas e o bem-estar de todos os nossos estudantes.
            </p>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-8 max-w-4xl">
            {infrastructure.map((item, idx) => (
              <div key={idx} className="group relative overflow-hidden rounded-xl bg-white shadow-lg">
                <div
                  className="h-64 w-full bg-cover bg-center transition-transform duration-500 group-hover:scale-110"
                  style={{ backgroundImage: `url("${item.image}")` }}
                ></div>
                <div className="p-6 border-t-4 border-primary text-center">
                  <h4 className="font-bold text-xl">{item.title}</h4>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>
    </motion.div>
  );
}
