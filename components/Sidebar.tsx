
import React from 'react';
import {
  LayoutDashboard, Users, UserPlus, FileBarChart,
  ShieldCheck, LogOut, Settings
} from 'lucide-react';
import { Mentor } from '../types';

interface SidebarProps {
  activeTab: string;
  setActiveTab: (tab: string) => void;
  onLogout: () => void;
  mentor: Mentor | null;
  isDarkMode: boolean;
}

export const Sidebar: React.FC<SidebarProps> = ({ activeTab, setActiveTab, onLogout, mentor, isDarkMode }) => {
  const menuItems = [
    { icon: LayoutDashboard, label: 'Dashboard', id: 'dashboard' },
    { icon: Users, label: 'Students', id: 'registry' },
    { icon: UserPlus, label: 'Enroll', id: 'enroll' },
    { icon: FileBarChart, label: 'Reports', id: 'reports' },
    { icon: Settings, label: 'Config', id: 'settings' },
  ];

  return (
    <aside className={`w-64 border-r h-screen flex flex-col sticky top-0 z-50 shadow-xl transition-colors duration-300 ${isDarkMode ? 'bg-[#0f172a] border-white/5' : 'bg-white/90 backdrop-blur-xl border-slate-200'}`}>
      <div className={`p-8 flex items-center gap-4 font-black text-xl tracking-tighter uppercase italic ${isDarkMode ? 'text-white' : 'text-slate-900'}`}>
        <div className="bg-indigo-600 p-2 rounded-xl text-white transform rotate-3 shadow-lg shadow-indigo-600/20">
          <ShieldCheck size={24} strokeWidth={3} />
        </div>
        GuardiaEd
      </div>

      <nav className="flex-1 px-4 py-4 space-y-2 overflow-y-auto scrollbar-hide">
        <div className={`text-[8px] font-black uppercase tracking-[0.3em] mb-4 px-4 ${isDarkMode ? 'text-slate-600' : 'text-slate-500'}`}>Menu System</div>
        {menuItems.map((item) => (
          <button
            key={item.id}
            onClick={() => setActiveTab(item.id)}
            className={`w-full flex items-center gap-4 px-6 py-4 rounded-xl text-[9px] font-black uppercase tracking-widest transition-all ${activeTab === item.id
              ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-600/20'
              : `${isDarkMode ? 'text-slate-500 hover:bg-white/5 hover:text-white' : 'text-slate-500 hover:bg-indigo-50 hover:text-indigo-600'}`
              }`}
          >
            <item.icon size={16} />
            {item.label}
          </button>
        ))}
      </nav>

      <div className={`p-6 border-t ${isDarkMode ? 'border-white/5' : 'border-slate-100'}`}>
        <div className={`flex items-center gap-3 p-4 rounded-2xl border mb-4 ${isDarkMode ? 'bg-white/5 border-white/5' : 'bg-slate-50 border-slate-100 shadow-sm'}`}>
          <div className="w-8 h-8 bg-indigo-600 rounded-lg flex items-center justify-center text-white font-black text-xs shadow-md">
            {mentor?.avatar || '??'}
          </div>
          <div className="text-left overflow-hidden">
            <div className={`text-[10px] font-black truncate ${isDarkMode ? 'text-white' : 'text-slate-900'}`}>{mentor?.name || 'Faculty'}</div>
            <div className={`text-[7px] font-black uppercase truncate ${isDarkMode ? 'text-slate-600' : 'text-slate-500'}`}>{mentor?.role || 'Admin'}</div>
          </div>
        </div>
        <button
          onClick={onLogout}
          className={`w-full py-2 text-[9px] font-black uppercase tracking-widest transition-colors flex items-center justify-center gap-2 ${isDarkMode ? 'text-slate-500 hover:text-rose-500' : 'text-slate-400 hover:text-rose-600'}`}
        >
          <LogOut size={12} /> Terminate Session
        </button>
      </div>
    </aside>
  );
};
