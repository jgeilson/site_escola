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
      title: "Laboratórios de TI",
      desc: "Última geração com fibra ótica",
      image: "https://lh3.googleusercontent.com/aida-public/AB6AXuBGUkGnio9vRJfOMDuJ8AyJAHEU1X132TO_Bry2AuzOLHGNir6AdcfbPXbu_7I_PwaQzt7lK2nLqCJF4QDO_-X9E_4fKLOcyXZKrSIRUStbhGjVCzoZhiQ3mJbWxFENp1csa4jGVmcYKs7MU7mtvt0Akr68w_TtR0hHnEdMKblkP6w5uMJZnj5RuFmLSz6B1-4_HPgKSB884fpx3Kq52Qsvxf2ZWPU-59bJtWGxng_niR-Y3io19QjT0IpI88ANP0D51Z8N7MI7POs"
    },
    {
      title: "Biblioteca Digital",
      desc: "Mais de 20 mil títulos disponíveis",
      image: "https://lh3.googleusercontent.com/aida-public/AB6AXuAgN60mkngC7qT0j_GqEA1lfASLsnn2k6pblvIH8FtiHX4HQXP2dpiO8YNXRwU3He8hN9d6h4b16wCc6WJlEc87hNkmkaQ7qZ-OTEi4H9gzV0Y7tIaAdBWY02CfqlH4rA0JweWrErkW3EV4YJdXVHXJQ0P-BNuXMFFB2BZn_0KxRpnOeETONZDvwg3_va_NWfWkQfrBqcLCGy3SV_0vY2wL_Md9hJaZWUbNf3E_JeERQrl9gyVZkBXTvWvnJWNu3PsGF1aAw6CO0hI"
    },
    {
      title: "Complexo Esportivo",
      desc: "Ginásio coberto e piscina",
      image: "https://lh3.googleusercontent.com/aida-public/AB6AXuBXrf46FOqdjLTNLF3siOZrRNTER2AJ5uxFi3EPmsO-uxSrx84nXVdt8_XFihBDpZKP57WICYsamHmtTvOQ5nhIaNrEtO-AhUSE3mpGBRHzUma-I4vneCaM4QcKpcpv6jzGjn0CbNPGyLiCmSgfUaLha_G9IH48pk5vVeBicoCA26dYHD5_YRq6NcyLn05QmzJ1txqyfyujbyUDPS90cqYJP53_u3vFeoW3ZkwDJFRTotHlEAKvz8RvLeBssB0gxtaS4OkTQsP0b-s"
    },
    {
      title: "Pátio Verde",
      desc: "Espaço de convivência integrado",
      image: "https://lh3.googleusercontent.com/aida-public/AB6AXuA9ZR_WYVFWM4mTbwLdp-ApK5VU0Q6HbMOGx40lehrr2MvUaH1JHnBP8IFvUBPQCOaT2Ac_zf0igC-wyVk55IrAnyq_fhp2zKq8M1P-et__HiXo3RnSg44gy5AGc1oeg4-4F08a6PF9cttlM7MBxW_fgqx7e3KWixUE28NY-KdBjeuI4QWpxpmZeUy8jn8l9_c4w-CL9B64BB1KbgYokasDVpeZ3Z9WHdlsQaQtAkja1b5vI5MflRR4TQ-Ptu-VF-3ALrqQK3ZZ_VM"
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
      <section className="flex flex-col gap-8 lg:flex-row items-center mb-20">
        <div
          className="w-full lg:w-1/2 aspect-video bg-cover bg-center rounded-xl shadow-2xl border-4 border-white"
          style={{ backgroundImage: 'url("https://lh3.googleusercontent.com/aida-public/AB6AXuDJ4nPklgCeLSAp4XxudlBDcEYH5NDCy22c9_f8fpdLkuq84pdn732Pbsau_ytQt-936bwZBoq-ilGEBSsanp2gPRepnCmD_dWRxcUc85D5K1IfkKjxBQ-0224sd_MN6MI2mOmlZfAXQUMZPn3EbyUw4spBbGYSiNVl0C2DnQtrdDXl3z9qGBu9CTGyovp4CqidR-dgN-e0cw5NrFKva_l5_nv4scJBDotynppi0UU46GK3oRPmoWGHUNhLej4uWKXf8WcbHO853do")' }}
        ></div>
        <div className="w-full lg:w-1/2 flex flex-col gap-6 text-left">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-primary/10 text-primary text-xs font-bold uppercase tracking-wider w-fit">
            <BookOpen size={14} />
            Tradição e Excelência
          </div>
          <h1 className="text-slate-900 text-4xl lg:text-6xl font-black leading-tight tracking-tight">
            Nossa História
          </h1>
          <p className="text-slate-600 text-lg leading-relaxed">
            Fundado em 1995, o Colégio Horizonte nasceu com o propósito de democratizar o acesso ao ensino médio de alta qualidade. Ao longo de quase três décadas, evoluímos de uma pequena iniciativa comunitária para uma das instituições públicas de maior prestígio na região.
          </p>
          <p className="text-slate-600 text-lg leading-relaxed">
            Nossa trajetória é marcada pela inovação pedagógica e pelo compromisso inabalável com o desenvolvimento integral de nossos estudantes, preparando-os não apenas para o vestibular, mas para os desafios da vida cidadã.
          </p>
          <div className="flex gap-4 pt-4">
            <button className="flex items-center justify-center rounded-lg h-12 px-6 bg-primary text-white font-bold hover:opacity-90 transition-all">
              Conheça nossa trajetória
            </button>
            <button className="flex items-center justify-center rounded-lg h-12 px-6 border-2 border-primary text-primary font-bold hover:bg-primary/10 transition-all">
              Relatório Social
            </button>
          </div>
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
                Oferecer ensino público gratuito de excelência, fundamentado no pensamento crítico e na preparação técnica de alto nível para o mercado de trabalho e universidade.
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
                Ser a instituição pública de referência em inovação tecnológica e inclusão social no Estado, liderando rankings de aprovação e satisfação da comunidade.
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
              Investimos constantemente em tecnologia e bem-estar para proporcionar o melhor ambiente de aprendizagem para nossos 1.200 alunos.
            </p>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
            {infrastructure.map((item, idx) => (
              <div key={idx} className="group relative overflow-hidden rounded-xl bg-white shadow-lg">
                <div
                  className="h-48 w-full bg-cover bg-center transition-transform duration-500 group-hover:scale-110"
                  style={{ backgroundImage: `url("${item.image}")` }}
                ></div>
                <div className="p-4 border-t-4 border-primary">
                  <h4 className="font-bold text-lg mb-1">{item.title}</h4>
                  <p className="text-sm text-slate-500">{item.desc}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>
    </motion.div>
  );
}
