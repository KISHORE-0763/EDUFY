
import React from 'react';
import { RiskLevel } from '../types';

interface RiskBadgeProps {
  level: RiskLevel;
  compact?: boolean;
}

export const RiskBadge: React.FC<RiskBadgeProps> = ({ level, compact = false }) => {
  const config = {
    Low: { 
      label: 'Stable', 
      classes: 'bg-emerald-500 text-white shadow-lg shadow-emerald-500/40 border-emerald-400' 
    },
    Medium: { 
      label: 'Monitoring', 
      classes: 'bg-amber-500 text-white shadow-lg shadow-amber-500/40 border-amber-400' 
    },
    High: { 
      label: 'Critical', 
      classes: 'bg-rose-500 text-white shadow-lg shadow-rose-500/40 border-rose-400' 
    },
  };

  return (
    <span className={`${compact ? 'px-3 py-1 text-[8px]' : 'px-5 py-2 text-[10px]'} rounded-xl font-black uppercase tracking-[0.2em] border transition-all transform hover:scale-105 italic ${config[level].classes}`}>
      {config[level].label}
    </span>
  );
};
