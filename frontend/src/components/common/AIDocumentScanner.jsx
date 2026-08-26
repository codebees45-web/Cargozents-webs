import React, { useEffect } from 'react';
import { motion } from 'framer-motion';
import { FileText, Cpu, CheckCircle } from 'lucide-react';
import { useTheme } from '../../context/ThemeContext';

const AIDocumentScanner = ({ onScanComplete, file }) => {
  const { isDark } = useTheme();

  useEffect(() => {
    const timer = setTimeout(() => {
      onScanComplete();
    }, 2500);
    return () => clearTimeout(timer);
  }, [onScanComplete]);

  return (
    <div className={`relative mt-4 flex flex-col items-center justify-center overflow-hidden rounded-xl border p-6 ${
      isDark ? 'border-accent/30 bg-[#0A110E]/60' : 'border-accent/30 bg-accent/5'
    }`}>
      {/* Background glowing orb */}
      <motion.div 
        animate={{ scale: [1, 1.2, 1], opacity: [0.3, 0.6, 0.3] }}
        transition={{ duration: 2, repeat: Infinity }}
        className="absolute h-32 w-32 rounded-full bg-accent blur-3xl"
      />

      {/* Document Representation */}
      <div className="relative mb-6 h-32 w-24 rounded-lg bg-white shadow-xl flex items-center justify-center border border-gray-200">
        <FileText className="h-8 w-8 text-gray-300" />
        
        {/* Scanning Laser Line */}
        <motion.div
          animate={{ y: [0, 128, 0] }}
          transition={{ duration: 1.5, repeat: Infinity, ease: "linear" }}
          className="absolute left-0 right-0 top-0 h-1 bg-accent shadow-[0_0_15px_rgba(var(--color-accent-rgb),1)]"
        />
        
        {/* Scanning Area Highlight */}
        <motion.div
          animate={{ y: [0, 128, 0], opacity: [0.2, 0.5, 0.2] }}
          transition={{ duration: 1.5, repeat: Infinity, ease: "linear" }}
          className="absolute left-0 right-0 top-0 h-8 bg-gradient-to-b from-accent/50 to-transparent"
        />
      </div>

      <div className="relative z-10 flex items-center gap-3">
        <motion.div
          animate={{ rotate: 360 }}
          transition={{ repeat: Infinity, duration: 2, ease: "linear" }}
        >
          <Cpu className="h-5 w-5 text-accent" />
        </motion.div>
        <div>
          <h4 className="font-display text-sm font-bold text-primary">Cargozents AI Vision</h4>
          <motion.p 
            animate={{ opacity: [0.5, 1, 0.5] }}
            transition={{ duration: 1.5, repeat: Infinity }}
            className="text-xs font-semibold text-accent uppercase tracking-widest"
          >
            Extracting data...
          </motion.p>
        </div>
      </div>
    </div>
  );
};

export default AIDocumentScanner;
