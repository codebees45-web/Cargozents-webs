import React, { useState, useEffect } from 'react';
import { AreaChart, Area, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from 'recharts';
import { useTheme } from '../../context/ThemeContext';

const currency = (n) => `₹${Number(n || 0).toLocaleString('en-IN', { maximumFractionDigits: 0 })}`;

const CustomTooltip = ({ active, payload, label, isDark }) => {
  if (active && payload && payload.length) {
    return (
      <div className={`rounded-lg border p-3 shadow-xl ${
        isDark ? 'border-primary/20 bg-[#0A110E] text-primary' : 'border-gray-200 bg-white text-gray-800'
      }`}>
        <p className="mb-2 font-mono-ls text-[11px] font-bold tracking-wide text-[#5B7A70]">{label}</p>
        <p className="font-display text-sm font-bold text-accent">
          Revenue: {currency(payload[0].value)}
        </p>
        {payload[1] && (
          <p className="text-xs text-[#5B7A70] mt-1">
            Shipments: {payload[1].value}
          </p>
        )}
      </div>
    );
  }
  return null;
};

const RevenueTrendChart = ({ data }) => {
  const { isDark } = useTheme();
  const [isMobile, setIsMobile] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth < 640 : false
  );

  useEffect(() => {
    const onResize = () => setIsMobile(window.innerWidth < 640);
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);
  
  if (!data || data.length === 0) {
    return (
      <div className="flex h-full items-center justify-center">
        <p className="text-sm text-[#5B7A70]">No data available</p>
      </div>
    );
  }

  // Define colors based on theme
  const gridColor = isDark ? 'rgba(255, 255, 255, 0.05)' : 'rgba(0, 0, 0, 0.05)';
  const textColor = isDark ? '#5B7A70' : '#8A9BA8';

  return (
    <ResponsiveContainer width="100%" height="100%">
      <AreaChart data={data} margin={{ top: 10, right: isMobile ? 6 : 10, left: isMobile ? -12 : -20, bottom: 0 }}>
        <defs>
          <linearGradient id="colorRevenue" x1="0" y1="0" x2="0" y2="1">
            <stop offset="5%" stopColor="#25D366" stopOpacity={0.4}/>
            <stop offset="95%" stopColor="#25D366" stopOpacity={0}/>
          </linearGradient>
        </defs>
        <CartesianGrid strokeDasharray="3 3" vertical={false} stroke={gridColor} />
        <XAxis 
          dataKey="_id" 
          tickFormatter={(tick) => {
            const date = new Date(tick);
            return date.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
          }} 
          tick={{ fontSize: 11, fill: textColor }} 
          tickLine={false}
          axisLine={false}
          dy={10}
        />
        <YAxis 
          tickFormatter={(val) => `₹${val >= 1000 ? (val/1000).toFixed(1) + 'k' : val}`}
          tick={{ fontSize: 11, fill: textColor }}
          tickLine={false}
          axisLine={false}
          dx={-10}
        />
        <Tooltip content={<CustomTooltip isDark={isDark} />} cursor={{ stroke: 'rgba(37, 211, 102, 0.2)', strokeWidth: 2 }} />
        <Area 
          type="monotone" 
          dataKey="revenue" 
          stroke="#25D366" 
          strokeWidth={3}
          fillOpacity={1} 
          fill="url(#colorRevenue)" 
          activeDot={{ r: 6, fill: "#25D366", stroke: isDark ? "#0A110E" : "#fff", strokeWidth: 2 }}
        />
        {/* Hidden area just to pass count data to the tooltip */}
        <Area type="monotone" dataKey="count" stroke="none" fill="none" activeDot={false} />
      </AreaChart>
    </ResponsiveContainer>
  );
};

export default RevenueTrendChart;
