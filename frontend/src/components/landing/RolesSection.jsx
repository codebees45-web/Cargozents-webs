import { motion } from 'framer-motion';
import { ShoppingBag, Package, Truck, ShieldCheck } from 'lucide-react';
import { useTranslation } from 'react-i18next';

const roleConfigs = [
  { code: 'BUYER', descKey: 'roles.buyer', icon: ShoppingBag, color: '#0ea5e9' },
  { code: 'SHIPPER', descKey: 'roles.shipper', icon: Package, color: '#FF6B6B' },
  { code: 'DRIVER', descKey: 'roles.driver', icon: Truck, color: '#00C853' },
  { code: 'ADMIN', descKey: 'roles.admin', icon: ShieldCheck, color: '#F59E0B' },
];

const RolesSection = () => {
  const { t } = useTranslation('home');

  return (
    <section className="border-b border-primary/10 px-6 py-28 md:px-16 overflow-hidden">
      <div className="mx-auto max-w-6xl">
        <motion.div
          initial={{ opacity: 0, y: 30 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: "-100px" }}
          transition={{ duration: 0.6 }}
          className="text-center mb-20"
        >
          <span className="font-mono-ls text-xs tracking-[0.2em] text-primary/80">
            {t('roles.eyebrow')}
          </span>
          <h2 className="mt-4 font-display text-3xl font-bold text-primary md:text-4xl">
            {t('roles.title')}
          </h2>
        </motion.div>

        <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-4">
          {roleConfigs.map((role, i) => (
            <motion.div
              key={role.code}
              initial={{ opacity: 0, x: i % 2 === 0 ? -40 : 40, y: 20 }}
              whileInView={{ opacity: 1, x: 0, y: 0 }}
              viewport={{ once: true, margin: "-50px" }}
              transition={{ duration: 0.6, delay: i * 0.15, type: 'spring', stiffness: 80 }}
              className="group relative flex flex-col items-center text-center rounded-2xl bg-secondary/50 p-8 border border-white/5 shadow-sm transition-all hover:-translate-y-2 hover:shadow-lg backdrop-blur-sm"
              style={{ borderTop: `4px solid ${role.color}` }}
            >
              <div 
                className="mb-6 flex h-14 w-14 items-center justify-center rounded-full bg-background shadow-md transition-transform duration-300 group-hover:scale-110"
                style={{ color: role.color }}
              >
                <role.icon className="h-7 w-7" />
              </div>
              <span className="font-mono-ls text-sm tracking-[0.1em] text-primary font-bold">
                {role.code}
              </span>
              <p className="mt-4 text-sm leading-relaxed text-[#5B7A70] dark:text-muted">
                {t(role.descKey)}
              </p>
            </motion.div>
          ))}
        </div>
      </div>
    </section>
  );
};

export default RolesSection;
