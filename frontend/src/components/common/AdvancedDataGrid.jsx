import React, { useState, useMemo } from 'react';
import { ArrowUpDown, ArrowUp, ArrowDown } from 'lucide-react';
import { useTheme } from '../../context/ThemeContext';

const AdvancedDataGrid = ({ columns, data, onRowClick, emptyMessage = 'No data available' }) => {
  const { isDark } = useTheme();
  const [sortConfig, setSortConfig] = useState({ key: null, direction: 'asc' });

  const handleSort = (key) => {
    let direction = 'asc';
    if (sortConfig.key === key && sortConfig.direction === 'asc') {
      direction = 'desc';
    }
    setSortConfig({ key, direction });
  };

  const sortedData = useMemo(() => {
    if (!sortConfig.key) return data;

    return [...data].sort((a, b) => {
      // Allow columns to define custom sort values, or fallback to standard property access
      const column = columns.find(c => c.key === sortConfig.key);
      const getVal = column?.sortValue || ((row) => row[sortConfig.key]);
      
      const valA = getVal(a);
      const valB = getVal(b);

      if (valA < valB) return sortConfig.direction === 'asc' ? -1 : 1;
      if (valA > valB) return sortConfig.direction === 'asc' ? 1 : -1;
      return 0;
    });
  }, [data, sortConfig, columns]);

  return (
    <div className={`overflow-hidden rounded-xl border shadow-lg ${
      isDark ? 'border-primary/10 bg-[#0A110E]/80 backdrop-blur-xl' : 'border-primary/10 bg-white/90 backdrop-blur-xl'
    }`}>
      <div className="overflow-x-auto">
        <table className="w-full border-collapse text-left">
          <thead className={`border-b ${isDark ? 'border-primary/10 bg-white/5' : 'border-primary/10 bg-gray-50'}`}>
            <tr>
              {columns.map((col) => (
                <th 
                  key={col.key} 
                  className={`px-6 py-4 font-mono-ls text-[11px] uppercase tracking-wider text-[#5B7A70] ${col.sortable ? 'cursor-pointer hover:text-primary transition' : ''}`}
                  onClick={() => col.sortable && handleSort(col.key)}
                >
                  <div className="flex items-center gap-2">
                    {col.label}
                    {col.sortable && (
                      <span className="inline-flex flex-col opacity-50">
                        {sortConfig.key === col.key ? (
                          sortConfig.direction === 'asc' ? <ArrowUp className="h-3 w-3" /> : <ArrowDown className="h-3 w-3" />
                        ) : (
                          <ArrowUpDown className="h-3 w-3" />
                        )}
                      </span>
                    )}
                  </div>
                </th>
              ))}
            </tr>
          </thead>
          
          <tbody className="divide-y divide-primary/5">
            {sortedData.length === 0 ? (
              <tr>
                <td colSpan={columns.length} className="px-6 py-12 text-center text-sm font-medium text-[#5B7A70]">
                  {emptyMessage}
                </td>
              </tr>
            ) : (
              sortedData.map((row, i) => (
                <tr 
                  key={row._id || row.id || i} 
                  onClick={() => onRowClick && onRowClick(row)}
                  className={`transition-colors ${onRowClick ? 'cursor-pointer' : ''} ${
                    isDark ? 'hover:bg-white/5' : 'hover:bg-black/5'
                  }`}
                >
                  {columns.map((col) => (
                    <td key={col.key} className="px-6 py-4 text-sm text-primary">
                      {col.render ? col.render(row) : row[col.key]}
                    </td>
                  ))}
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
};

export default AdvancedDataGrid;
