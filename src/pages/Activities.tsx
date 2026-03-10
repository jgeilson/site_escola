import { motion } from 'motion/react';
import { Sparkles, Grid, Trophy, Palette, Microscope, Languages, Users, Clock, ArrowRight, Calendar, MapPin, Mail, MessageSquare, Cpu } from 'lucide-react';

export default function Activities() {
  const activities = [
    {
      title: "Clube de Robótica",
      category: "Tecnologia",
      desc: "Desenvolva lógica de programação e engenharia mecânica criando seus próprios robôs para competições nacionais.",
      schedule: "Terça e Quinta",
      image: "https://lh3.googleusercontent.com/aida-public/AB6AXuA21V09GDM9caz37S0znnJdxXjX097WXArKnpq9J0tuqDK_4RugWdu7O1W0JOxnwwmTsx8_2l8fDvmyKpDy2dRYsVOWc--IEtOHENvM_nxeQHzwfu58B_JxAHZr2We4lD-akrT2-bMl-1txJuQ1zFc29aONNBDdbBMY-VJgFjgft-EOOXQXmRvBQB0Bwe7wFzA-OQcyu-hQaXOLDicovvhMrhET-eeDWqe2UQpDnHqYZeolmyfpIbllzz_Y1HhFt9JuM0GWUjZRiAc"
    },
    {
      title: "Equipe de Basquete",
      category: "Esportes",
      desc: "Trabalho em equipe, disciplina e saúde física. Junte-se aos Falcões de Milton Campos em treinos de alto nível.",
      schedule: "Segunda e Quarta",
      image: "https://lh3.googleusercontent.com/aida-public/AB6AXuCJikFCXcNxHtKXkheuvygnm-SL_ME1g4XkhBVQaKuWj_k6UgMxfPKLs6EmMmBZQwoZ-qiMt-orzE4TBldiPdx-lA9XEz4kPdicr1TpBcXmc8_xGGITqm-1Hibwq5qUrbFcH29tjUCaj6IWgjVQS2dVG8GGscjNquo8V_sO3gcss6MJ_g_gXBWilgih-e3_AqTaEmEZF89m20eEiJcJ-YNnKX-SGiCFC_TVSbhDgUJliWe0NKV7ypLSCdT9TvjHa07jJESs_A0KIE4"
    },
    {
      title: "Oficina de Teatro",
      category: "Cultura",
      desc: "Expresse suas emoções, melhore sua oratória e faça parte de grandes produções anuais no nosso auditório.",
      schedule: "Sexta-feira",
      image: "https://lh3.googleusercontent.com/aida-public/AB6AXuAXX2-ftaDwL8p61iMfmifNBsemsnNjwwnq2donnmLx83W_RpfGRnR_aCQQYjFDsj8gMGmhZW-MHVoMxao9uNdim5fMCLRgmtiGGI7PxF9UoAt_GgOpwk2xcXomPCbiCo61l41DGJODurajjOK9i5vAtX9mSNs2KL32mtRQkcy0sFtvjkEcSHZcFcVSysgzy6UGQRobdoy-f8q__K3S3O_Kea7WbjPDjqYF2bE48vnkhkmmWEAAIE3lFInqaZSWI4JtrlKUhyGEYKI"
    },
    {
      title: "Desenvolvimento Web",
      category: "Tecnologia",
      desc: "Aprenda a criar sites e aplicações interativas usando tecnologias modernas como HTML, CSS e JavaScript.",
      schedule: "Quarta-feira",
      image: "https://lh3.googleusercontent.com/aida-public/AB6AXuBfkAlujz4-bUUekvoKdYFdUA78v-_ac0tsD4poZDoUqGvJliuJKp6pJB6nbvNHdp4Y-bsjgy71XeYTPn84ixQp4P0QgjB0M26_NRNSX6i3ieuBq6HnX5tizcpIfk8OE9Hv8mxhvCPMO2VEnsuermRQNCHrb51_OrD1pvxn8cwtlCF2pSTrJDjATw9y6P7Jjj3sySTWsKCnSASCZ8m8L3A6q-63c-E2EYHXZEZYWkQOSlPtK1tXApXuDi6hWQWWid4LX-sj8-Gvmjc"
    },
    {
      title: "Artes Plásticas",
      category: "Artes",
      desc: "Explore diferentes técnicas de pintura, escultura e desenho em um ambiente criativo e livre.",
      schedule: "Sábado (Opcional)",
      image: "https://lh3.googleusercontent.com/aida-public/AB6AXuC2TribiHwTf29sFTJN9MAB5CSHMABZ_dFMMkje-LKn5hMoVPdVvSKmDrHiSJzKyZxwxo7zjfW2DPlsS03_jalXXbjOv41qXw4jlsXh01S7uBkslZ9iCUOpGrzXLKRMNxdAJvCkyHSV1_8R75PZp8OoqxCgAN9ftltK6GrILqw_4K2FTPjrwILAJF38WlN1SyGyxm-RwApslmbgRsy5TUd_yIzTHFLuUG5FkpxgapEuwOZe9n0fjXn851l2Gf5SJNZKpm7UXzm8KcY"
    },
    {
      title: "Clube de Xadrez",
      category: "Mente",
      desc: "Estratégia, paciência e raciocínio lógico. Participe de nossos torneios internos e inter-colegiais.",
      schedule: "Quinta-feira",
      image: "https://lh3.googleusercontent.com/aida-public/AB6AXuBd4qWxEK0TgfY46_lxG6hxhEwVBOldpGmw_xcuHw0KnjiVNWnkDrCdJh_C1TdGp75tP-VH3A-4fHBqc3YJXNa2sYK52bhxhwy8q1pgJlzqEPVksIINGWygGJ2qrCzFO6B1EIdoP9u2QpKxwbCZaCn-uG1CIoubh-9oG-jkL-xLSjzFVgSSjzsMgS-q7DOFTzkmTjwluRp_CXM-N4LonRUCcPSxzjQBRwni_zGckyfv9ensOh7wJrtGc_qg7zyRgMyr382aC4YtQfg"
    }
  ];

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="layout-container flex h-full grow flex-col px-6 lg:px-40 py-10"
    >
      {/* Hero Section */}
      <div className="flex flex-wrap justify-between items-end gap-6 mb-10">
        <div className="flex flex-col gap-3 max-w-2xl">
          <div className="flex items-center gap-2 text-primary font-semibold text-sm uppercase tracking-wider">
            <Sparkles size={16} />
            <span>Experiência Educativa Completa</span>
          </div>
          <h1 className="text-slate-900 text-4xl md:text-5xl font-black leading-tight tracking-tight">Atividades Extracurriculares</h1>
          <p className="text-slate-600 text-lg font-normal leading-relaxed">Na ECI Milton Campos, o aprendizado vai muito além da sala de aula. Descubra clubes, esportes e projetos que despertam paixões e desenvolvem novas competências.</p>
        </div>
        <div className="flex gap-3">
          <button className="flex h-12 items-center justify-center rounded-lg px-6 bg-primary text-white text-sm font-bold shadow-lg shadow-primary/20 hover:bg-primary/90 transition-all">
            <span>Inscrições Abertas</span>
          </button>
        </div>
      </div>

      {/* Filter Tabs */}
      <div className="border-b border-slate-200 mb-8 overflow-x-auto">
        <div className="flex gap-8 min-w-max">
          <button className="flex items-center gap-2 border-b-2 border-primary text-primary font-bold pb-4 transition-all">
            <Grid size={20} />
            Todos
          </button>
          <button className="flex items-center gap-2 border-b-2 border-transparent text-slate-500 hover:text-slate-800 font-medium pb-4 transition-all">
            <Trophy size={20} />
            Esportes
          </button>
          <button className="flex items-center gap-2 border-b-2 border-transparent text-slate-500 hover:text-slate-800 font-medium pb-4 transition-all">
            <Cpu size={20} />
            Tecnologia
          </button>
          <button className="flex items-center gap-2 border-b-2 border-transparent text-slate-500 hover:text-slate-800 font-medium pb-4 transition-all">
            <Palette size={20} />
            Cultura e Artes
          </button>
          <button className="flex items-center gap-2 border-b-2 border-transparent text-slate-500 hover:text-slate-800 font-medium pb-4 transition-all">
            <Microscope size={20} />
            Ciências
          </button>
          <button className="flex items-center gap-2 border-b-2 border-transparent text-slate-500 hover:text-slate-800 font-medium pb-4 transition-all">
            <Languages size={20} />
            Linguagens
          </button>
          <button className="flex items-center gap-2 border-b-2 border-transparent text-slate-500 hover:text-slate-800 font-medium pb-4 transition-all">
            <Users size={20} />
            Ciências Humanas
          </button>
        </div>
      </div>

      {/* Grid of Activities */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
        {activities.map((act, idx) => (
          <div key={idx} className="group bg-white rounded-xl overflow-hidden border border-slate-200 hover:shadow-xl transition-all duration-300">
            <div
              className="h-56 bg-cover bg-center relative"
              style={{ backgroundImage: `url('${act.image}')` }}
            >
              <div className="absolute top-4 left-4 bg-primary text-white text-[10px] font-bold uppercase tracking-widest px-3 py-1 rounded-full">{act.category}</div>
            </div>
            <div className="p-6">
              <h3 className="text-xl font-bold text-slate-900 mb-2">{act.title}</h3>
              <p className="text-slate-600 text-sm mb-4 leading-relaxed">{act.desc}</p>
              <div className="flex items-center justify-between mt-auto">
                <div className="flex items-center gap-2 text-slate-500 text-xs">
                  <Clock size={14} />
                  {act.schedule}
                </div>
                <button className="text-primary font-bold text-sm flex items-center gap-1 group-hover:gap-2 transition-all">
                  Saber mais <ArrowRight size={14} />
                </button>
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Event Banner */}
      <div className="mt-20 bg-primary/5 rounded-2xl p-8 md:p-12 flex flex-col md:flex-row items-center gap-10 border border-primary/10">
        <div className="flex-1">
          <h2 className="text-3xl font-bold text-slate-900 mb-4 tracking-tight">Próximo Grande Evento: <span className="text-primary">Feira de Inovação 2024</span></h2>
          <p className="text-slate-600 text-lg mb-6 leading-relaxed">Nossos alunos apresentarão projetos de robótica, artes e ciências para toda a comunidade. Não perca as apresentações culturais e as demonstrações tecnológicas.</p>
          <div className="flex flex-wrap gap-6 mb-8">
            <div className="flex items-center gap-3">
              <div className="size-10 rounded-lg bg-white flex items-center justify-center text-primary shadow-sm">
                <Calendar size={20} />
              </div>
              <div>
                <p className="text-xs text-slate-500 uppercase font-bold tracking-wider">Data</p>
                <p className="text-slate-900 font-semibold">15 de Novembro</p>
              </div>
            </div>
            <div className="flex items-center gap-3">
              <div className="size-10 rounded-lg bg-white flex items-center justify-center text-primary shadow-sm">
                <MapPin size={20} />
              </div>
              <div>
                <p className="text-xs text-slate-500 uppercase font-bold tracking-wider">Local</p>
                <p className="text-slate-900 font-semibold">Ginásio Central</p>
              </div>
            </div>
          </div>
          <button className="bg-primary hover:bg-primary/90 text-white font-bold py-3 px-8 rounded-lg shadow-lg shadow-primary/30 transition-all">
            Ver Programação Completa
          </button>
        </div>
        <div className="w-full md:w-1/3 aspect-square rounded-2xl overflow-hidden shadow-2xl">
          <img
            src="https://lh3.googleusercontent.com/aida-public/AB6AXuCZaocdZ55YEOhfHzZOgS7YvvArkRn6Qya9vdqW3MZ1hF0zA9oGT44EDqWETw2KXakg61UVcM4z5wEEYINFPQtN5ap64E1ums4ejyp0R0G_KoWtvxP79w1MLw3bvphYRqOG9cm27rYoVrDZc6CAZAxQ93BAQ7Wr7c9h3MXlk02JEo6wUREmqDBxUTKZITYk1YMbBZ8Kl6s89RbhZn6QHaAJalLUw9J7VTWT3HbstlJjOIxqU1obTpCJyzEUnz3AFWX6zUepZjxfm2c"
            alt="Estudantes colaborando em um projeto de ciência"
            className="w-full h-full object-cover"
            referrerPolicy="no-referrer"
          />
        </div>
      </div>

      {/* CTA Section */}
      <section className="mt-24 text-center max-w-3xl mx-auto mb-16">
        <h2 className="text-3xl font-bold mb-6">Ficou com alguma dúvida?</h2>
        <p className="text-slate-600 mb-10 text-lg leading-relaxed">Nossa equipe está pronta para ajudar você a escolher as melhores atividades para o desenvolvimento do seu filho. Agende uma conversa com nossa coordenação pedagógica.</p>
        <div className="flex flex-col sm:flex-row justify-center gap-4">
          <a href="mailto:contato@ecimiltoncampos.com" className="flex items-center justify-center gap-2 bg-white border border-slate-200 py-3 px-8 rounded-lg font-bold hover:bg-slate-50 transition-all">
            <Mail size={18} />
            Falar via E-mail
          </a>
          <a href="#" className="flex items-center justify-center gap-2 bg-green-600 hover:bg-green-700 text-white py-3 px-8 rounded-lg font-bold transition-all shadow-lg shadow-green-600/20">
            <MessageSquare size={18} />
            WhatsApp da Secretaria
          </a>
        </div>
      </section>
    </motion.div>
  );
}
