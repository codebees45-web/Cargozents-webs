import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Cpu, Zap, Leaf, Navigation } from 'lucide-react';
import ShipmentRouteMap from './ShipmentRouteMap';
import { useTheme } from '../../context/ThemeContext';

const AIRouteVisualizer = ({ pickup, delivery, distance }) => {
  const { isDark } = useTheme();
  const [analyzing, setAnalyzing] = useState(true);

  // Simulate AI Analysis time
  useEffect(() => {
    setAnalyzing(true);
    const timer = setTimeout(() => {
      setAnalyzing(false);
    }, 2500); // 2.5 seconds analysis animation
    return () => clearTimeout(timer);
  }, [pickup, delivery, distance]);

  // Derive some "AI" stats from the distance
  const numericDistance = typeof distance === 'string' 
    ? parseFloat(distance.replace(/,/g, '')) 
    : (distance || 0);
  
  const estimatedFuelSavings = (numericDistance * 0.08).toFixed(1);
  const estimatedTimeSavings = (numericDistance * 0.15).toFixed(0);

  return (
    <div className="relative overflow-hidden rounded-xl border border-primary/20 shadow-lg" style={{ height: '350px' }}>
      <ShipmentRouteMap pickup={pickup} delivery={delivery} />

      <AnimatePresence mode="wait">
        {analyzing ? (
          <motion.div
            key="analyzing"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className={`absolute inset-0 z-[1000] flex flex-col items-center justify-center backdrop-blur-sm ${
              isDark ? 'bg-[#0A110E]/70' : 'bg-white/70'
            }`}
          >
            <motion.div
              animate={{ rotate: 360 }}
              transition={{ repeat: Infinity, duration: 2, ease: "linear" }}
              className="relative mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-accent/20"
            >
              <Cpu className="h-8 w-8 text-accent" />
              <motion.div
                animate={{ scale: [1, 1.5, 1], opacity: [0.5, 0, 0.5] }}
                transition={{ repeat: Infinity, duration: 2 }}
                className="absolute inset-0 rounded-full border-2 border-accent"
              />
            </motion.div>
            <h3 className="font-display text-lg font-bold text-primary">Cargozents AI</h3>
            <p className="mt-1 font-mono-ls text-xs uppercase tracking-widest text-accent">Analyzing Optimal Route...</p>
          </motion.div>
        ) : (
          <motion.div
            key="results"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.2 }}
            className={`absolute bottom-4 left-4 right-4 z-[1000] overflow-hidden rounded-xl border p-4 shadow-2xl backdrop-blur-xl md:left-auto md:right-4 md:w-80 ${
              isDark ? 'border-accent/30 bg-[#0A110E]/90' : 'border-accent/30 bg-white/95'
            }`}
          >
            <div className="flex items-center gap-2 border-b border-primary/10 pb-3">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-accent/10">
                <Navigation className="h-4 w-4 text-accent" />
              </div>
              <div>
                <h4 className="font-display text-sm font-bold text-primary">Optimal Route Selected</h4>
                <p className="text-[10px] text-[#5B7A70]">Powered by Cargozents AI</p>
              </div>
            </div>

            <div className="mt-3 grid grid-cols-2 gap-3">
              <div className={`rounded-lg border p-2 ${isDark ? 'border-primary/10 bg-white/5' : 'border-primary/10 bg-black/5'}`}>
                <div className="flex items-center gap-1.5 text-[#5B7A70]">
                  <Leaf className="h-3 w-3 text-success" />
                  <span className="font-mono-ls text-[9px] uppercase tracking-wider">Fuel Saved</span>
                </div>
                <p className="mt-1 font-display text-sm font-bold text-primary">{estimatedFuelSavings} gal</p>
              </div>
              <div className={`rounded-lg border p-2 ${isDark ? 'border-primary/10 bg-white/5' : 'border-primary/10 bg-black/5'}`}>
                <div className="flex items-center gap-1.5 text-[#5B7A70]">
                  <Zap className="h-3 w-3 text-warning" />
                  <span className="font-mono-ls text-[9px] uppercase tracking-wider">Time Saved</span>
                </div>
                <p className="mt-1 font-display text-sm font-bold text-primary">{estimatedTimeSavings} mins</p>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

export default AIRouteVisualizer;
