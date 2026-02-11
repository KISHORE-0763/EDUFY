import { supabase } from './supabase';
import { StudentData } from '../types';

const TABLE_NAME = 'students';

export const dataService = {
    async saveStudents(students: StudentData[]): Promise<void> {
        if (!supabase) return;

        // Simple strategy: upsert all students. 
        // In a real app, you'd probably only sync changes.
        const { error } = await supabase
            .from(TABLE_NAME)
            .upsert(
                students.map(s => ({
                    id: s.id,
                    name: s.name,
                    degree: s.degree,
                    department: s.department,
                    cgpa: s.cgpa,
                    attendance: s.attendance,
                    backlogs: s.backlogs,
                    risk_level: s.riskLevel,
                    risk_score: s.riskScore,
                    history: JSON.stringify(s.history),
                    past_reports: JSON.stringify(s.pastReports),
                    report: s.report,
                    // metadata for multi-device sync
                    updated_at: new Date().toISOString()
                })),
                { onConflict: 'id' }
            );

        if (error) {
            console.error('Error saving students to cloud:', error);
            throw error;
        }
    },

    async fetchStudents(): Promise<StudentData[] | null> {
        if (!supabase) return null;

        const { data, error } = await supabase
            .from(TABLE_NAME)
            .select('*')
            .order('updated_at', { ascending: false });

        if (error) {
            console.error('Error fetching students from cloud:', error);
            throw error;
        }

        if (!data) return [];

        return data.map((item: any) => ({
            id: item.id,
            name: item.name,
            degree: item.degree,
            department: item.department,
            cgpa: item.cgpa,
            attendance: item.attendance,
            backlogs: item.backlogs,
            riskLevel: item.risk_level,
            riskScore: item.risk_score,
            history: typeof item.history === 'string' ? JSON.parse(item.history) : item.history,
            pastReports: typeof item.past_reports === 'string' ? JSON.parse(item.past_reports) : item.past_reports,
            report: item.report
        }));
    }
};
