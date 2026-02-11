
import { GoogleGenAI, Type } from "@google/genai";
import { StudentData, PredictionResult } from "../types";

export const analyzeStudentRisk = async (student: StudentData): Promise<PredictionResult> => {
  const ai = new GoogleGenAI({ apiKey: import.meta.env.VITE_API_KEY });
  const prompt = `Act as an Elite Faculty Academic Strategist for an Engineering College. 
  Analyze this student's data for dropout risk and academic potential:
  Name: ${student.name}
  Degree: ${student.degree}
  Academic Year: ${student.academicYear || 'Not Specified'}
  CGPA: ${student.cgpa}
  Attendance: ${student.attendance}%
  Backlogs: ${student.backlogs}
  Engagement: Lab(${student.labEngagement || 0}/10), Project(${student.projectScore || 0}/10)
  Mood/Psych: ${student.mood || 'N/A'} (Stress: ${student.stressScore || 0})
  
  Provide a CONCISE professional risk assessment and detailed intervention report. 
  The report must be brief enough to fit comfortably on ONE PAGE of a PDF.
  
  Return ONLY JSON with this structure:
  {
    "riskLevel": "Low" | "Medium" | "High",
    "riskScore": number,
    "reasoning": "Brief summary of risk calculation",
    "strengths": "Summary of Strengths section text",
    "areasOfLack": ["Specific weakness 1", "Specific weakness 2"],
    "improvementPlan": ["Step 1", "Step 2"],
    "formalReport": "A concise Markdown report with these EXACT headings:
      ## Student Performance Diagnosis
      [Detailed analysis with **bold** emphasis]
      
      ## Areas of Concern
      [Bulleted list of critical risks]
      
      ## Recommended Intervention Strategies
      [Actionable bulleted list]
      
      ## Student Strengths Summary
      [Summary of potential success factors]"
  }`;

  try {
    const response = await ai.models.generateContent({
      model: "gemini-2.5-flash",
      contents: prompt,
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            riskLevel: { type: Type.STRING },
            riskScore: { type: Type.NUMBER },
            reasoning: { type: Type.STRING },
            strengths: { type: Type.STRING },
            areasOfLack: { type: Type.ARRAY, items: { type: Type.STRING } },
            improvementPlan: { type: Type.ARRAY, items: { type: Type.STRING } },
            formalReport: { type: Type.STRING }
          },
          required: ["riskLevel", "riskScore", "reasoning", "strengths", "areasOfLack", "improvementPlan", "formalReport"]
        }
      }
    });

    const text = response.text || "";
    const jsonStart = text.indexOf('{');
    const jsonEnd = text.lastIndexOf('}');
    const cleanText = (jsonStart !== -1 && jsonEnd !== -1) ? text.substring(jsonStart, jsonEnd + 1) : text;
    return JSON.parse(cleanText);
  } catch (error) {
    console.error("AI Analysis Error:", error);
    throw error;
  }
};

export const generateGlobalReport = async (students: StudentData[]): Promise<string> => {
  const ai = new GoogleGenAI({ apiKey: import.meta.env.VITE_API_KEY });
  const stats = {
    total: students.length,
    highRisk: students.filter(s => s.riskLevel === 'High').length,
    medRisk: students.filter(s => s.riskLevel === 'Medium').length,
    avgCgpa: (students.reduce((a, b) => a + b.cgpa, 0) / (students.length || 1)).toFixed(2),
    avgAttendance: (students.reduce((a, b) => a + b.attendance, 0) / (students.length || 1)).toFixed(2)
  };

  const prompt = `Generate a concise Markdown report summary for the institutional board based on:
  - Total Registry: ${stats.total}
  - Critical (High Risk): ${stats.highRisk}
  - Average GPA: ${stats.avgCgpa}
  - Average Attendance: ${stats.avgAttendance}%
  
  Aim for a length of 150-200 words total.`;

  try {
    const response = await ai.models.generateContent({
      model: "gemini-2.5-flash",
      contents: prompt,
    });

    return response.text || "Report unavailable.";
  } catch (error) {
    console.error("Global Report Error:", error);
    return "Error generating institutional summary.";
  }
};
