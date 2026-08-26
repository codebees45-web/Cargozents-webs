import React from 'react';
import { useTheme } from '../../context/ThemeContext';

const AnalyticsWidgetCard = ({ title, subtitle, icon: Icon, children, className = '' }) => {
  const { isDark } = useTheme();

  return (
    <div className={`relative overflow-hidden rounded-2xl border p-5 shadow-lg transition-all hover:shadow-xl ${
      isDark 
        ? 'border-primary/20 bg-gradient-to-br from-[#0A110E] to-[#0c1411] shadow-black/40' 
        : 'border-primary/10 bg-gradient-to-br from-white to-gray-50 shadow-primary/5'
    } ${className}`}>
      
      {/* Decorative Glow Effect */}
      <div className={`absolute -right-10 -top-10 h-32 w-32 rounded-full blur-3xl ${
        isDark ? 'bg-accent/10' : 'bg-accent/20'
      }`} />

      {/* Header */}
      <div className="relative mb-6 flex items-start justify-between z-10">
        <div>
          <h3 className="font-display text-lg font-bold text-primary">{title}</h3>
          {subtitle && (
            <p className="mt-1 font-mono-ls text-[11px] tracking-wide text-[#5B7A70]">{subtitle}</p>
          )}
        </div>
        
        {Icon && (
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-accent/10 text-accent">
            <Icon className="h-5 w-5" />
          </div>
        )}
      </div>

      {/* Content (Chart) */}
      <div className="relative z-10 h-[250px] w-full">
        {children}
      </div>
    </div>
  );
};

export default AnalyticsWidgetCard;
