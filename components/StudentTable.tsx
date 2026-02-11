
import React from 'react';
import { StudentData } from '../types';
import { RiskBadge } from './RiskBadge';
import { ChevronRight, User, Trash2, Download } from 'lucide-react';

interface StudentTableProps {
  students: StudentData[];
  onSelectStudent: (student: StudentData) => void;
  onDeleteStudent: (id: string) => void;
  onDownloadReport: (student: StudentData) => void;
  isDarkMode: boolean;
}

export const StudentTable: React.FC<StudentTableProps> = ({ students, onSelectStudent, onDeleteStudent, onDownloadReport, isDarkMode }) => {
  return (
    <div className={`overflow-x-auto rounded-[2rem] border transition-all ${isDarkMode ? 'bg-slate-900/40 border-white/5 shadow-2xl backdrop-blur-md' : 'bg-white/70 border-slate-200 shadow-xl backdrop-blur-xl'} overflow-hidden scrollbar-hide`}>
      <table className="w-full text-left text-sm border-collapse">
        <thead className={`text-slate-500 font-black uppercase text-[9px] tracking-[0.3em] border-b transition-colors ${isDarkMode ? 'bg-white/[0.03] border-white/5' : 'bg-slate-50/50 border-slate-100'}`}>
          <tr>
            <th className="px-8 py-6">Student</th>
            <th className="px-6 py-6">CGPA</th>
            <th className="px-6 py-6">Dept</th>
            <th className="px-6 py-6">Attendance</th>
            <th className="px-6 py-6">Risk Status</th>
            <th className="px-6 py-6 text-right">Actions</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-white/5">
          {students.length === 0 ? (
            <tr>
              <td colSpan={6} className="px-8 py-20 text-center text-slate-600 font-black italic text-sm">
                No entries detected in this registry.
              </td>
            </tr>
          ) : (
            students.map((student) => (
              <tr
                key={student.id}
                className={`transition-all duration-300 cursor-pointer group ${isDarkMode ? 'hover:bg-white/[0.03] border-white/5' : 'hover:bg-indigo-50/50 border-slate-100'}`}
                onClick={() => onSelectStudent(student)}
              >
                <td className="px-8 py-6">
                  <div className="flex items-center gap-4">
                    <div className={`w-10 h-10 rounded-xl flex items-center justify-center transition-all ${isDarkMode ? 'bg-white/5 text-slate-500' : 'bg-slate-100 text-slate-500'} group-hover:bg-indigo-600 group-hover:text-white`}>
                      <User size={18} />
                    </div>
                    <div>
                      <div className={`font-bold text-base tracking-tight leading-none group-hover:text-indigo-400 transition-colors ${isDarkMode ? 'text-white' : 'text-slate-900'}`}>{student.name}</div>
                      <div className="text-[8px] text-slate-600 font-black uppercase tracking-widest mt-1.5">{student.id}</div>
                    </div>
                  </div>
                </td>
                <td className="px-6 py-6">
                  <div className={`text-lg font-black tracking-tight ${isDarkMode ? 'text-white' : 'text-slate-900'}`}>{student.cgpa.toFixed(2)}</div>
                </td>
                <td className="px-6 py-6">
                  <div className="text-[10px] font-black text-slate-400 uppercase tracking-widest">{student.department}</div>
                </td>
                <td className="px-6 py-6">
                  <div className="flex items-center gap-4">
                    <div className={`w-16 h-1.5 rounded-full overflow-hidden ${isDarkMode ? 'bg-white/5' : 'bg-slate-200'}`}>
                      <div className={`h-full transition-all duration-1000 ${student.attendance < 75 ? 'bg-rose-500' : 'bg-emerald-500'}`} style={{ width: `${student.attendance}%` }} />
                    </div>
                    <span className="text-slate-500 text-[10px] font-black">{student.attendance}%</span>
                  </div>
                </td>
                <td className="px-6 py-6">
                  <div className="flex items-center gap-3">
                    <RiskBadge level={student.riskLevel} compact />
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        onDownloadReport(student);
                      }}
                      className={`p-1.5 rounded-lg transition-all ${isDarkMode ? 'text-slate-500 hover:text-indigo-400 hover:bg-white/5' : 'text-slate-400 hover:text-indigo-600 hover:bg-indigo-50'}`}
                      title="Download Analysis Report"
                    >
                      <Download size={14} />
                    </button>
                  </div>
                </td>
                <td className="px-6 py-6 text-right">
                  <div className="flex items-center justify-end gap-2">
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        onDeleteStudent(student.id);
                      }}
                      className={`p-2 rounded-lg transition-all ${isDarkMode ? 'text-slate-600 hover:text-rose-500 hover:bg-rose-500/10' : 'text-slate-400 hover:text-rose-600 hover:bg-rose-50'}`}
                      title="Purge Record"
                    >
                      <Trash2 size={16} />
                    </button>
                    <div className={`p-2 rounded-lg transition-all group-hover:translate-x-1 ${isDarkMode ? 'bg-white/5 text-slate-600 group-hover:bg-indigo-600 group-hover:text-white' : 'bg-slate-100 text-slate-400 group-hover:bg-indigo-600 group-hover:text-white'}`}>
                      <ChevronRight size={16} strokeWidth={3} />
                    </div>
                  </div>
                </td>
              </tr>
            ))
          )}
        </tbody>
      </table>
    </div>
  );
};
