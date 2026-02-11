
export type RiskLevel = 'Low' | 'Medium' | 'High';

export interface HistoryEntry {
  period: string;
  cgpa: number;
  attendance: number;
}

export interface AnalysisHistoryEntry {
  id: string;
  date: string;
  riskLevel: RiskLevel;
  reportText: string;
}

export interface StudentData {
  id: string;
  name: string;
  degree: string;
  department: string;
  attendance: number;
  cgpa: number;
  backlogs: number;
  riskLevel: RiskLevel;
  riskScore: number;
  report?: string;
  history: HistoryEntry[];
  pastReports: AnalysisHistoryEntry[];
  academicYear?: string;
  labEngagement?: number;
  projectScore?: number;
  mood?: string;
  stressScore?: number;
}

export interface PredictionResult {
  riskLevel: RiskLevel;
  riskScore: number;
  reasoning: string;
  strengths: string;
  areasOfLack: string[];
  improvementPlan: string[];
  formalReport: string;
}

export interface ExecutiveBriefing {
  summary: string;
  highlights: string[];
  riskCohortAnalysis: {
    high: number;
    medium: number;
    low: number;
  };
}

export interface Mentor {
  id: string;
  name: string;
  role: string;
  avatar: string;
}
