import React, { useState, useEffect } from 'react';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid, Cell } from 'recharts';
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
        {payload[0].payload.shipmentCount && (
          <p className="text-xs text-[#5B7A70] mt-1">
            Shipments: {payload[0].payload.shipmentCount}
          </p>
        )}
      </div>
    );
  }
  return null;
};

const TopShippersBarChart = ({ data }) => {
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

  // Ensure names aren't too long
  const formattedData = data.map(d => ({
    ...d,
    shortName: d.shipperName.length > 12 ? d.shipperName.substring(0, 10) + '...' : d.shipperName
  }));

  // Define colors based on theme
  const gridColor = isDark ? 'rgba(255, 255, 255, 0.05)' : 'rgba(0, 0, 0, 0.05)';
  const textColor = isDark ? '#5B7A70' : '#8A9BA8';

  return (
    <ResponsiveContainer width="100%" height="100%">
      <BarChart data={formattedData} margin={{ top: 10, right: isMobile ? 6 : 10, left: isMobile ? -12 : -20, bottom: 0 }}>
        <defs>
          <linearGradient id="colorBar" x1="0" y1="0" x2="0" y2="1">
            <stop offset="5%" stopColor="#38BDF8" stopOpacity={0.8}/>
            <stop offset="95%" stopColor="#38BDF8" stopOpacity={0.3}/>
          </linearGradient>
          <linearGradient id="colorBarHover" x1="0" y1="0" x2="0" y2="1">
            <stop offset="5%" stopColor="#60A5FA" stopOpacity={1}/>
            <stop offset="95%" stopColor="#60A5FA" stopOpacity={0.6}/>
          </linearGradient>
        </defs>
        <CartesianGrid strokeDasharray="3 3" vertical={false} stroke={gridColor} />
        <XAxis 
          dataKey="shortName" 
          tick={{ fontSize: 10, fill: textColor }} 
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
        <Tooltip content={<CustomTooltip isDark={isDark} />} cursor={{ fill: isDark ? 'rgba(255, 255, 255, 0.05)' : 'rgba(0,0,0,0.05)' }} />
        <Bar 
          dataKey="totalRevenue" 
          fill="url(#colorBar)" 
          radius={[6, 6, 0, 0]}
          barSize={isMobile ? 24 : 40}
          activeBar={<Rectangle fill="url(#colorBarHover)" />}
        />
      </BarChart>
    </ResponsiveContainer>
  );
};

// Simple rectangle to use for activeBar
const Rectangle = (props) => {
  const { x, y, width, height, fill } = props;
  const radius = 6;
  return (
    <path
      d={`M${x},${y + height} L${x},${y + radius} Q${x},${y} ${x + radius},${y} L${x + width - radius},${y} Q${x + width},${y} ${x + width},${y + radius} L${x + width},${y + height} Z`}
      fill={fill}
    />
  );
};

export default TopShippersBarChart;
