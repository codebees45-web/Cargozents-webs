import React, { useMemo, useState, useEffect } from 'react';
import { Doughnut } from 'react-chartjs-2';
import { Chart as ChartJS, ArcElement, Tooltip, Legend } from 'chart.js';
import { useTranslation } from 'react-i18next';

ChartJS.register(ArcElement, Tooltip, Legend);

const STATUS_HEX_COLORS = {
  requested: '#94A3B8',
  assigned: '#60A5FA',
  accepted: '#38BDF8',
  rejected: '#EF4444',
  picked_up: '#FBBF24',
  in_transit: '#F97316',
  delivered: '#10B981',
  cancelled: '#64748B',
};

const getStatusKey = (status) => {
  if (!status) return status;
  return status.toLowerCase().replace(/[^a-zA-Z0-9]+(.)/g, (m, chr) => chr.toUpperCase());
};

const StatusDoughnutChart = ({ data }) => {
  const { t } = useTranslation(['common']);
  const [isMobile, setIsMobile] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth < 640 : false
  );

  useEffect(() => {
    const onResize = () => setIsMobile(window.innerWidth < 640);
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  const chartData = useMemo(() => {
    if (!data || data.length === 0) return null;
    
    return {
      labels: data.map((item) => t(`common:status.${getStatusKey(item.status)}`, item.status || 'Unknown').replace(/_/g, ' ')),
      datasets: [
        {
          data: data.map((item) => item.count),
          backgroundColor: data.map((item) => STATUS_HEX_COLORS[item.status] || '#94A3B8'),
          borderWidth: 0,
          hoverOffset: 8,
          borderRadius: 8,
          spacing: 4,
        },
      ],
    };
  }, [data, t]);

  const options = {
    responsive: true,
    maintainAspectRatio: false,
    cutout: '75%',
    plugins: {
      legend: {
        position: isMobile ? 'bottom' : 'right',
        labels: {
          usePointStyle: true,
          padding: isMobile ? 10 : 20,
          boxWidth: isMobile ? 8 : 12,
          font: {
            family: "'Inter', sans-serif",
            size: 11,
          },
          generateLabels: (chart) => {
            const datasets = chart.data.datasets;
            return chart.data.labels.map((label, i) => {
              const value = datasets[0].data[i];
              return {
                text: `${label} (${value})`,
                fillStyle: datasets[0].backgroundColor[i],
                hidden: false,
                index: i,
              };
            });
          }
        },
      },
      tooltip: {
        backgroundColor: 'rgba(10, 17, 14, 0.9)',
        titleFont: { family: "'Inter', sans-serif", size: 12 },
        bodyFont: { family: "'Inter', sans-serif", size: 13, weight: 'bold' },
        padding: 12,
        cornerRadius: 8,
        displayColors: true,
        boxPadding: 4,
        callbacks: {
          label: function(context) {
            let label = context.label || '';
            if (label) {
              label += ': ';
            }
            if (context.parsed !== null) {
              label += context.parsed + ' shipments';
            }
            return label;
          }
        }
      },
    },
  };

  if (!chartData) {
    return (
      <div className="flex h-full items-center justify-center">
        <p className="text-sm text-[#5B7A70]">No status data available</p>
      </div>
    );
  }

  return (
    <div className="h-full w-full">
      <Doughnut data={chartData} options={options} />
    </div>
  );
};

export default StatusDoughnutChart;
