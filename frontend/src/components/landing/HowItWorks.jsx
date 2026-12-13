import { motion } from 'framer-motion';
import { PackageOpen, Map, IndianRupee } from 'lucide-react';
import { useTranslation } from 'react-i18next';

const HowItWorks = () => {
  const { t } = useTranslation('home');

  const steps = [
    { num: '01', titleKey: 'howItWorks.step1title', bodyKey: 'howItWorks.step1body', icon: PackageOpen, color: '#FF6B6B', bgColor: 'bg-[#FF6B6B]/10' },
    { num: '02', titleKey: 'howItWorks.step2title', bodyKey: 'howItWorks.step2body', icon: Map, color: '#00C853', bgColor: 'bg-success/10' },
    { num: '03', titleKey: 'howItWorks.step3title', bodyKey: 'howItWorks.step3body', icon: IndianRupee, color: '#F59E0B', bgColor: 'bg-warning/10' },
  ];

  return (
    <section className="border-b border-primary/10 px-6 py-16 sm:py-24 md:py-28 md:px-16 overflow-hidden relative">
      <div className="mx-auto max-w-6xl relative z-10">
        <motion.div
          initial={{ opacity: 0, y: 30 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: "-100px" }}
          transition={{ duration: 0.6 }}
          className="text-center md:text-left"
        >
          <span className="font-mono-ls text-xs tracking-[0.2em] text-primary/80">
            {t('howItWorks.eyebrow')}
          </span>
          <h2 className="mt-4 font-display text-3xl font-bold text-primary md:text-4xl">
            {t('howItWorks.title')}
          </h2>
        </motion.div>

        <div className="mt-24 relative grid gap-16 md:grid-cols-3 md:gap-8">
          
          {/* Animated Connecting SVG Line (Desktop Only) */}
          <div className="absolute top-[40px] left-[16%] right-[16%] hidden h-[4px] md:block z-0">
            <svg width="100%" height="10" preserveAspectRatio="none" className="absolute top-0 left-0">
               {/* Base faint dashed line */}
               <line
                 x1="0"
                 y1="2"
                 x2="100%"
                 y2="2"
                 stroke="#DCE7E1"
                 strokeWidth="2"
                 strokeDasharray="8 8"
               />
               {/* Animated green dashed line that draws on top */}
               <motion.line
                 x1="0"
                 y1="2"
                 x2="100%"
                 y2="2"
                 stroke="#00C853"
                 strokeWidth="3"
                 strokeDasharray="8 8"
                 initial={{ strokeDashoffset: 1000 }}
                 whileInView={{ strokeDashoffset: 0 }}
                 viewport={{ once: true, margin: "-100px" }}
                 transition={{ duration: 2, ease: "easeOut", delay: 0.3 }}
                 className="drop-shadow-[0_0_8px_rgba(0,200,83,0.5)]"
               />
            </svg>
          </div>

          {steps.map((step, i) => (
            <motion.div 
              key={step.num} 
              initial={{ opacity: 0, y: 40 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, margin: "-50px" }}
              transition={{ duration: 0.6, delay: 0.2 + (i * 0.2), ease: "easeOut" }}
              className="relative z-10 flex flex-col items-center text-center md:items-start md:text-left"
            >
              <div className="relative mb-8">
                {/* Large Background Number */}
                <div className="absolute -left-2 sm:-left-6 -top-8 sm:-top-10 font-display text-[64px] sm:text-[90px] font-black leading-none text-primary/5 select-none z-0">
                  {step.num}
                </div>
                {/* Circular Badge */}
                <div className={`relative z-10 flex h-20 w-20 items-center justify-center rounded-full ${step.bgColor} shadow-sm border border-white/50 backdrop-blur-sm transition-transform hover:scale-110 duration-300`}>
                  <step.icon className="h-8 w-8" style={{ color: step.color }} />
                </div>
              </div>
              <h3 className="mt-2 font-display text-xl font-semibold text-primary">
                {t(step.titleKey)}
              </h3>
              <p className="mt-4 text-sm leading-relaxed text-[#5B7A70] max-w-xs">{t(step.bodyKey)}</p>
            </motion.div>
          ))}
        </div>
      </div>
    </section>
  );
};

export default HowItWorks;
