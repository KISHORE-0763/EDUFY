
import React, { useState, useMemo, useEffect, useRef } from 'react';
import {
  Users, Search, X, ShieldCheck,
  AlertTriangle, RefreshCcw, GraduationCap,
  UserPlus, FileText, UploadCloud, FileBarChart,
  History, Settings, RotateCcw,
  Activity, FileCheck, Download, AlertCircle,
  ArrowRight, Loader2, Lock, User as UserIcon,
  Eye, EyeOff, LogIn, FileJson, Table, BrainCircuit, ListChecks,
  Bell, Sun, Moon, CheckCheck, Printer, Filter
} from 'lucide-react';
import { GoogleGenAI, Type } from "@google/genai";
import { marked } from "marked";
import { jsPDF } from "jspdf";
import * as XLSX from "xlsx";
import mammoth from "mammoth";
import { StudentData, RiskLevel, Mentor, AnalysisHistoryEntry } from './types';
import { RiskBadge } from './components/RiskBadge';
import { StudentTable } from './components/StudentTable';
import { Sidebar } from './components/Sidebar';
import { dataService } from './services/dataService';

interface ExtractionSummary {
  total: number;
  extracted: StudentData[];
}

const STORAGE_KEY = 'guardia-ed-students-v3';
const AUTH_KEY = 'guardia-ed-auth';

const CURRENT_MENTOR: Mentor = {
  id: 'FAC-01',
  name: 'Faculty Admin',
  role: 'Academic Head',
  avatar: 'FA'
};

const DEPT_MAPPING: Record<string, string[]> = {
  'B.Tech.': [
    'ARTIFICIAL INTELLIGENCE AND MACHINE LEARNING',
    'ARTIFICIAL INTELLIGENCE AND DATA SCIENCE',
    'AGRICULTURAL ENGINEERING',
    'BIOTECHNOLOGY',
    'INFORMATION TECHNOLOGY'
  ],
  'B.E.': [
    'COMPUTER SCIENCE AND ENGINEERING',
    'ELECTRICAL AND ELECTRONICS ENGINEERING',
    'ELECTRONICS AND COMMUNICATION ENGINEERING',
    'ELECTRONICS AND INSTRUMENTATION ENGINEERING',
    'MECHANICAL ENGINEERING',
    'MECHATRONICS ENGINEERING'
  ]
};

const DEGREES = Object.keys(DEPT_MAPPING);
const ALL_DEPTS = Object.values(DEPT_MAPPING).flat();

const App: React.FC = () => {
  const [isAuthenticated, setIsAuthenticated] = useState<boolean>(() => {
    return localStorage.getItem(AUTH_KEY) === 'true';
  });
  const [isDarkMode, setIsDarkMode] = useState(true);
  const [activeTab, setActiveTab] = useState('dashboard');
  const [search, setSearch] = useState('');
  const [riskFilter, setRiskFilter] = useState<string>('All');
  const [notificationFilter, setNotificationFilter] = useState<'All' | 'High' | 'Medium'>('All');
  const [students, setStudents] = useState<StudentData[]>(() => {
    const saved = localStorage.getItem(STORAGE_KEY);
    const parsed = saved ? JSON.parse(saved) : [];
    return parsed.map((s: any) => ({
      ...s,
      degree: s.degree || s.major || 'B.E.',
      department: s.department || 'Engineering'
    }));
  });
  const [readNotificationIds, setReadNotificationIds] = useState<string[]>([]);
  const [selectedStudent, setSelectedStudent] = useState<StudentData | null>(null);
  const [studentToDelete, setStudentToDelete] = useState<StudentData | null>(null);
  const [showResetModal, setShowResetModal] = useState(false);
  const [showNotifications, setShowNotifications] = useState(false);
  const [modalTab, setModalTab] = useState<'performance' | 'analysis' | 'history'>('performance');
  const [statusMessage, setStatusMessage] = useState('');
  const [loading, setLoading] = useState(false);
  const [isSyncing, setIsSyncing] = useState(false);
  const [lastSynced, setLastSynced] = useState<Date | null>(null);

  // ... (other state)
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loginError, setLoginError] = useState('');
  const [isLoginLoading, setIsLoginLoading] = useState(false);

  const [isProcessingFile, setIsProcessingFile] = useState(false);
  const [extractionSummary, setExtractionSummary] = useState<ExtractionSummary | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [newStudent, setNewStudent] = useState({
    name: '', id: '', degree: 'B.E.', department: 'COMPUTER SCIENCE AND ENGINEERING', cgpa: '', attendance: '', backlogs: '0'
  });
  const [enrollError, setEnrollError] = useState('');
  const [performanceFilter, setPerformanceFilter] = useState<'all' | 'lowCgpa' | 'lowAttendance'>('all');

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(students));
  }, [students]);

  useEffect(() => {
    document.documentElement.classList.remove('dark', 'light');
    document.documentElement.classList.add(isDarkMode ? 'dark' : 'light');
    document.body.classList.remove('dark', 'light');
    document.body.classList.add(isDarkMode ? 'dark' : 'light');
  }, [isDarkMode]);

  // Cloud Sync: Fetch on Login
  useEffect(() => {
    const initCloudData = async () => {
      if (isAuthenticated) {
        setIsSyncing(true);
        try {
          const cloudStudents = await dataService.fetchStudents();
          if (cloudStudents && cloudStudents.length > 0) {
            setStudents(cloudStudents);
          }
        } catch (err) {
          console.error('Failed to initial sync:', err);
        } finally {
          setIsSyncing(false);
        }
      }
    };
    initCloudData();
  }, [isAuthenticated]);

  // Cloud Sync: Save on Change
  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(students));

    const syncToCloud = async () => {
      if (isAuthenticated && students.length > 0) {
        setIsSyncing(true);
        try {
          await dataService.saveStudents(students);
          setLastSynced(new Date());
        } catch (err) {
          console.error('Failed to sync to cloud:', err);
        } finally {
          setIsSyncing(false);
        }
      }
    };

    const debounceTimer = setTimeout(syncToCloud, 2000);
    return () => clearTimeout(debounceTimer);
  }, [students, isAuthenticated]);

  const stats = useMemo(() => {
    const total = students.length;
    const high = students.filter(s => s.riskLevel === 'High').length;
    const medium = students.filter(s => s.riskLevel === 'Medium').length;
    const low = students.filter(s => s.riskLevel === 'Low').length;
    const avgCgpa = (students.reduce((a, b) => a + (Number(b.cgpa) || 0), 0) / (total || 1)).toFixed(1);
    const avgAtt = Math.round(students.reduce((a, b) => a + (Number(b.attendance) || 0), 0) / (total || 1));

    // Low performance tracking
    const lowCgpaStudents = students.filter(s => Number(s.cgpa) < 6.0);
    const lowAttendanceStudents = students.filter(s => Number(s.attendance) < 75);
    const lowCgpaCount = lowCgpaStudents.length;
    const lowAttendanceCount = lowAttendanceStudents.length;

    return { total, high, medium, low, avgCgpa, avgAtt, lowCgpaCount, lowAttendanceCount, lowCgpaStudents, lowAttendanceStudents };
  }, [students]);

  const filteredStudents = useMemo(() => {
    return students.filter(s => {
      const searchLower = search.toLowerCase();
      const matchesSearch =
        s.name.toLowerCase().includes(searchLower) ||
        s.id.toLowerCase().includes(searchLower) ||
        s.department.toLowerCase().includes(searchLower) ||
        s.degree.toLowerCase().includes(searchLower);

      const matchesRisk = riskFilter === 'All' || s.riskLevel === riskFilter;
      const matchesPerformance =
        performanceFilter === 'all' ? true :
          performanceFilter === 'lowCgpa' ? Number(s.cgpa) < 6.0 :
            performanceFilter === 'lowAttendance' ? Number(s.attendance) < 75 : true;

      return matchesSearch && matchesRisk && matchesPerformance;
    });
  }, [students, search, riskFilter, performanceFilter]);

  const rawNotifications = useMemo(() => {
    return students
      .filter(s => (s.riskLevel === 'High' || s.riskLevel === 'Medium') && !readNotificationIds.includes(s.id))
      .map(s => ({
        id: s.id,
        level: s.riskLevel,
        title: s.riskLevel === 'High' ? 'Critical Risk Alert' : 'Moderate Risk Alert',
        message: `${s.name} (${s.id}) is at ${s.riskLevel.toLowerCase()} dropout risk.`,
        time: 'Active'
      }));
  }, [students, readNotificationIds]);

  const filteredNotifications = useMemo(() => {
    if (notificationFilter === 'All') return rawNotifications;
    return rawNotifications.filter(n => n.level === notificationFilter);
  }, [rawNotifications, notificationFilter]);

  const handleMarkAllAsRead = () => {
    const allCurrentIds = rawNotifications.map(n => n.id);
    setReadNotificationIds(prev => [...new Set([...prev, ...allCurrentIds])]);
  };

  const handleLogin = (e: React.FormEvent) => {
    e.preventDefault();
    setLoginError('');
    setIsLoginLoading(true);
    setTimeout(() => {
      if (username === 'admin' && password === 'admin') {
        setIsAuthenticated(true);
        localStorage.setItem(AUTH_KEY, 'true');
      } else {
        setLoginError('Invalid credentials. Access denied.');
      }
      setIsLoginLoading(false);
    }, 800);
  };

  const handleLogout = () => {
    setIsAuthenticated(false);
    localStorage.removeItem(AUTH_KEY);
    setActiveTab('dashboard');
  };

  const calculateRisk = (cgpa: number, attendance: number, backlogs: number): RiskLevel => {
    if (cgpa < 6.0 || attendance < 60 || backlogs > 2) return 'High';
    if (cgpa < 7.5 || attendance < 80 || backlogs > 0) return 'Medium';
    return 'Low';
  };

  const fileToBase64 = (file: File): Promise<string> => {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve((reader.result as string).split(',')[1]);
      reader.onerror = error => reject(error);
      reader.readAsDataURL(file);
    });
  };

  const generateContentWithRetry = async (ai: GoogleGenAI, modelName: string, request: any, maxRetries = 3): Promise<any> => {
    for (let i = 0; i < maxRetries; i++) {
      try {
        return await ai.models.generateContent({
          model: modelName,
          ...request
        });
      } catch (e: any) {
        if (e.message?.includes('429') || e.status === 429) {
          if (i === maxRetries - 1) throw e;

          let waitTime = 5000 * (i + 1); // Default backoff
          const match = e.message?.match(/retry in (\d+(\.\d+)?)s/);
          if (match && match[1]) {
            waitTime = Math.ceil(parseFloat(match[1])) * 1000 + 1000; // Parse + 1s buffer
          }

          console.warn(`Rate limit hit. Retrying in ${waitTime / 1000}s...`);

          // Countdown visualization
          const startTime = Date.now();
          while (Date.now() - startTime < waitTime) {
            const remaining = Math.ceil((waitTime - (Date.now() - startTime)) / 1000);
            setStatusMessage(`Quota limit. Resuming in ${remaining}s...`);
            await new Promise(resolve => setTimeout(resolve, 1000));
          }
        } else {
          throw e;
        }
      }
    }
  };

  const handleFileUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    setIsProcessingFile(true);
    const apiKey = import.meta.env.VITE_API_KEY;
    if (!apiKey || apiKey === 'PLACEHOLDER_API_KEY') {
      alert("Please set a valid VITE_API_KEY in .env.local");
      setIsProcessingFile(false);
      return;
    }
    const ai = new GoogleGenAI({ apiKey });
    console.log(`[DEBUG] API Key Loaded: ${apiKey ? `Present (${apiKey.length} chars), Starts: ${apiKey.substring(0, 4)}, Ends: ${apiKey.substring(apiKey.length - 4)}` : 'MISSING'}`);

    try {
      let contentPart: any;
      const fileType = file.type;
      const fileName = file.name.toLowerCase();

      if (fileType.startsWith('image/') || fileType === 'application/pdf') {
        const base64 = await fileToBase64(file);
        contentPart = { inlineData: { data: base64, mimeType: fileType } };
      }
      else if (fileType.includes('spreadsheet') || fileType.includes('excel') || fileName.endsWith('.csv') || fileName.endsWith('.xlsx')) {
        const data = await file.arrayBuffer();
        const workbook = XLSX.read(data, { type: 'array' });
        const sheet = workbook.Sheets[workbook.SheetNames[0]];
        const csvText = XLSX.utils.sheet_to_csv(sheet);
        contentPart = { text: `Extract student registry from this data:\n${csvText}` };
      }
      else if (fileName.endsWith('.docx')) {
        const buffer = await file.arrayBuffer();
        const result = await mammoth.extractRawText({ arrayBuffer: buffer });
        contentPart = { text: `Extract student registry from this text:\n${result.value}` };
      }
      else {
        const text = await file.text();
        contentPart = { text: `Extract student registry from this text:\n${text}` };
      }

      const response = await generateContentWithRetry(ai, "gemini-2.5-flash", {
        contents: [
          contentPart,
          { text: "CRITICAL: Return a JSON array of student objects with these keys: id, name, degree (B.E. or B.Tech.), department, cgpa (number), attendance (number 0-100), backlogs (number). Match common academic column headers. Return ONLY JSON." }
        ],
        generationConfig: {
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                id: { type: Type.STRING },
                name: { type: Type.STRING },
                degree: { type: Type.STRING },
                department: { type: Type.STRING },
                cgpa: { type: Type.NUMBER },
                attendance: { type: Type.NUMBER },
                backlogs: { type: Type.NUMBER }
              },
              required: ["id", "name", "degree", "department", "cgpa", "attendance", "backlogs"]
            }
          }
        }
      });

      const text = response.text || "[]";
      const jsonStart = text.indexOf('[');
      const jsonEnd = text.lastIndexOf(']');
      const cleanText = (jsonStart !== -1 && jsonEnd !== -1) ? text.substring(jsonStart, jsonEnd + 1) : text;
      const rawData = JSON.parse(cleanText);
      const extracted: StudentData[] = rawData.map((item: any) => {
        const risk = calculateRisk(item.cgpa, item.attendance, item.backlogs);
        return {
          ...item,
          riskLevel: risk,
          riskScore: risk === 'High' ? 85 : risk === 'Medium' ? 45 : 10,
          history: [{ period: 'Initial Scan', cgpa: item.cgpa, attendance: item.attendance }],
          pastReports: []
        };
      });

      setExtractionSummary({ total: extracted.length, extracted });
    } catch (e: any) {
      console.error("Extraction Failed:", e);
      // @ts-ignore
      alert(`Failed to parse document. Error: ${e.message || e}`);
    } finally {
      setIsProcessingFile(false);
      setStatusMessage('');
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  const confirmImport = () => {
    if (extractionSummary) {
      setStudents(prev => [...prev, ...extractionSummary.extracted]);
      setExtractionSummary(null);
      setActiveTab('registry');
    }
  };

  const exportStudentPDF = (student: StudentData, customContent?: string) => {
    const doc = new jsPDF('p', 'mm', 'a4');
    const margin = 12;
    const pageWidth = doc.internal.pageSize.width;
    const pageHeight = doc.internal.pageSize.height;
    const contentWidth = pageWidth - (margin * 2);
    const rawContent = customContent || student.report || "Analysis pending generation.";

    const statusColor = student.riskLevel === 'High' ? [244, 63, 94] : student.riskLevel === 'Medium' ? [245, 158, 11] : [16, 185, 129];
    doc.setFillColor(statusColor[0], statusColor[1], statusColor[2]);
    doc.roundedRect(pageWidth - margin - 50, 10, 50, 18, 2, 2, 'F');
    doc.setTextColor(255, 255, 255);
    doc.setFontSize(7);
    doc.text("RETENTION STATUS", pageWidth - margin - 45, 16);
    doc.setFontSize(12);
    doc.text(student.riskLevel.toUpperCase(), pageWidth - margin - 45, 23);

    doc.setFillColor(67, 56, 202);
    doc.rect(0, 0, pageWidth, 45, 'F');

    doc.setFont("helvetica", "bold");
    doc.setFontSize(22);
    doc.setTextColor(255, 255, 255);
    doc.text("GuardiaEd Diagnostic Report", margin, 18);

    doc.setFontSize(9);
    doc.text(`Official Academic Profile: ${student.name.toUpperCase()}`, margin, 26);

    // Multi-line student details to avoid overlap
    const details = `Student ID: ${student.id} | Degree: ${student.degree}\nDept: ${student.department}`;
    const splitDetails = doc.splitTextToSize(details, pageWidth - margin * 2 - 60);
    doc.text(splitDetails, margin, 32);

    // Re-render status box on top to ensure visibility but moved it a bit
    doc.setFillColor(statusColor[0], statusColor[1], statusColor[2]);
    doc.roundedRect(pageWidth - margin - 50, 10, 50, 18, 2, 2, 'F');
    doc.setTextColor(255, 255, 255);
    doc.setFontSize(7);
    doc.text("RETENTION STATUS", pageWidth - margin - 45, 16);
    doc.setFontSize(12);
    doc.text(student.riskLevel.toUpperCase(), pageWidth - margin - 45, 23);

    let currentY = 50;
    doc.setTextColor(100, 116, 139);
    doc.setFontSize(8);
    doc.setFont("helvetica", "bold");
    doc.text("CGPA", margin, currentY);
    doc.text("ATTENDANCE", margin + 45, currentY);
    doc.text("BACKLOGS", margin + 90, currentY);
    doc.text("RISK SCORE", margin + 135, currentY);

    currentY += 6;
    doc.setTextColor(30, 41, 59);
    doc.setFontSize(12);
    doc.text(student.cgpa.toFixed(2), margin, currentY);
    doc.text(`${student.attendance}%`, margin + 45, currentY);
    doc.text(student.backlogs.toString(), margin + 90, currentY);
    doc.text(`${student.riskScore}/100`, margin + 135, currentY);

    doc.setDrawColor(226, 232, 240);
    doc.setLineWidth(0.2);
    doc.line(margin, currentY + 4, pageWidth - margin, currentY + 4);

    const lines = rawContent.split('\n');
    currentY += 12;
    const lineHeight = 5.2;
    const paragraphSpacing = 2.5;
    const headerSpacing = 5;

    lines.forEach((line) => {
      const trimmed = line.trim();
      if (!trimmed) {
        currentY += paragraphSpacing;
        return;
      }

      if (currentY > pageHeight - 15) return;

      if (trimmed.startsWith('##')) {
        const headingText = trimmed.replace(/##\s?/, '').replace(/\*/g, '');
        doc.setFont("helvetica", "bold");
        doc.setFontSize(11);
        doc.setTextColor(67, 56, 202);
        currentY += headerSpacing;
        doc.text(headingText.toUpperCase(), margin, currentY);
        currentY += lineHeight;
        doc.setFont("helvetica", "normal");
        doc.setFontSize(9.5);
        doc.setTextColor(51, 65, 85);
      }
      else if (trimmed.startsWith('*') || trimmed.startsWith('-')) {
        const bulletText = trimmed.substring(1).trim().replace(/\*\*/g, '');
        const splitBullet = doc.splitTextToSize(bulletText, contentWidth - 8);

        splitBullet.forEach((bLine: string, idx: number) => {
          if (currentY > pageHeight - 15) return;
          if (idx === 0) {
            doc.setFont("helvetica", "bold");
            doc.text("•", margin + 1, currentY);
            doc.setFont("helvetica", "normal");
          }
          doc.text(bLine, margin + 6, currentY);
          currentY += lineHeight;
        });
      }
      else {
        const cleanBody = trimmed.replace(/\*\*/g, '');
        const splitBody = doc.splitTextToSize(cleanBody, contentWidth);

        splitBody.forEach((pLine: string) => {
          if (currentY > pageHeight - 15) return;
          doc.text(pLine, margin, currentY);
          currentY += lineHeight;
        });
        currentY += 1;
      }
    });

    doc.setFontSize(7);
    doc.setTextColor(148, 163, 184);
    doc.text(`Official Academic Document - Institutional Data Integrity | Issued: ${new Date().toLocaleDateString()}`, margin, pageHeight - 8);
    doc.text("GuardiaEd | Retention & Success Framework", pageWidth - margin - 45, pageHeight - 8);

    doc.save(`GuardiaEd_Diagnostic_${student.id}.pdf`);
  };

  const exportCategorizedPDF = (level: RiskLevel | 'All') => {
    try {
      const doc = new jsPDF('p', 'mm', 'a4');
      const list = level === 'All' ? students : students.filter(s => s.riskLevel === level);
      const margin = 20;
      const pageWidth = doc.internal.pageSize.width;
      const pageHeight = doc.internal.pageSize.height;

      // Header Background
      doc.setFillColor(248, 250, 252); // slate-50
      doc.rect(0, 0, pageWidth, 40, 'F');

      // Title
      doc.setFont("helvetica", "bold");
      doc.setFontSize(22);
      doc.setTextColor(30, 41, 59); // slate-800
      doc.text("GuardiaEd Institutional Report", margin, 20);

      // Subtitle
      doc.setFont("helvetica", "normal");
      doc.setFontSize(12);
      doc.setTextColor(100, 116, 139); // slate-500
      doc.text(`Category: ${level === 'All' ? 'Full Registry Census' : level + ' Risk Level'}`, margin, 28);

      // Metadata - Moved to new line to prevent overlap
      doc.setFontSize(10);
      doc.text(`Generated: ${new Date().toLocaleDateString()} ${new Date().toLocaleTimeString()}`, margin, 36);
      doc.text(`Total Records: ${list.length}`, pageWidth - margin, 36, { align: 'right' });

      // Table Header BG
      doc.setFillColor(241, 245, 249); // slate-100
      doc.rect(margin, 42, pageWidth - (margin * 2), 10, 'F');

      let y = 49;
      const lineHeight = 12;

      // Table Headers
      doc.setFont("helvetica", "bold");
      doc.setFontSize(9);
      doc.setTextColor(71, 85, 105); // slate-600

      const colX = { id: margin + 2, name: margin + 30, dept: margin + 80, cgpa: margin + 130, att: margin + 145, status: margin + 165 };

      doc.text("STUDENT ID", colX.id, y);
      doc.text("NAME", colX.name, y);
      doc.text("DEPARTMENT", colX.dept, y);
      doc.text("CGPA", colX.cgpa, y);
      doc.text("ATT%", colX.att, y);
      doc.text("STATUS", colX.status, y);

      y += 10;

      // Rows
      doc.setFont("helvetica", "normal");
      doc.setTextColor(51, 65, 85); // slate-700

      list.forEach((s, index) => {
        if (y > pageHeight - 20) {
          doc.addPage();
          y = 30;
          // Re-print header on new page? (Simplified: Just continue)
        }

        // Zebra striping
        if (index % 2 === 0) {
          doc.setFillColor(248, 250, 252);
          doc.rect(margin, y - 8, pageWidth - (margin * 2), 12, 'F');
        }

        const displayName = s.name.length > 25 ? s.name.substring(0, 22) + "..." : s.name;
        const deptName = s.department.length > 25 ? s.department.substring(0, 22) + "..." : s.department;

        doc.text(String(s.id), colX.id, y);
        doc.text(String(displayName), colX.name, y);
        doc.text(String(deptName), colX.dept, y);
        doc.text(String(s.cgpa.toFixed(2)), colX.cgpa, y);
        doc.text(String(s.attendance) + "%", colX.att, y);

        // Status Color
        if (s.riskLevel === 'High') doc.setTextColor(225, 29, 72); // rose-600
        else if (s.riskLevel === 'Medium') doc.setTextColor(217, 119, 6); // amber-600
        else doc.setTextColor(5, 150, 105); // emerald-600

        doc.text(String(s.riskLevel).toUpperCase(), colX.status, y);
        doc.setTextColor(51, 65, 85); // Reset

        y += lineHeight;
      });

      // Footer
      // Footer
      const totalPages = (doc.internal as any).getNumberOfPages ? (doc.internal as any).getNumberOfPages() : doc.internal.pages.length - 1;
      for (let i = 1; i <= totalPages; i++) {
        doc.setPage(i);
        doc.setFontSize(8);
        doc.setTextColor(148, 163, 184);
        doc.text(`Page ${i} of ${totalPages}`, pageWidth / 2, pageHeight - 10, { align: 'center' });
      }

      doc.save(`GuardiaEd_Registry_${level}_${new Date().toISOString().split('T')[0]}.pdf`);
    } catch (error) {
      console.error("PDF Export Error:", error);
      alert("Failed to generate PDF report. Check console for details.");
    }
  };

  const handlePermanentDelete = () => {
    if (studentToDelete) {
      setStudents(prev => prev.filter(s => s.id !== studentToDelete.id));
      if (selectedStudent?.id === studentToDelete.id) setSelectedStudent(null);
      setStudentToDelete(null);
    }
  };

  const runAIAnalysis = async (student: StudentData) => {
    if (loading) return;
    const apiKey = import.meta.env.VITE_API_KEY;
    if (!apiKey || apiKey === 'PLACEHOLDER_API_KEY') {
      alert("Please set a valid VITE_API_KEY in .env.local");
      return;
    }
    setLoading(true);
    const ai = new GoogleGenAI({ apiKey });
    try {
      const response = await generateContentWithRetry(ai, "gemini-2.5-flash", {
        contents: [{
          text: `Act as a senior high-level academic diagnostic counselor. Generate a CONCISE but professional dropout risk report for: ${student.name}.
        Data: Degree: ${student.degree}, Dept: ${student.department}, CGPA: ${student.cgpa}, Attendance: ${student.attendance}%, Backlogs: ${student.backlogs}.
        
        CRITICAL FORMATTING INSTRUCTIONS:
        1. Use EXACTLY these headings in this order:
           ## Student Performance Diagnosis
           ## Areas of Concern
           ## Recommended Intervention Strategies
           ## Student Strengths Summary
        2. Keep the report brief enough to fit on ONE PAGE (around 200-250 words total).
        3. Use bullet points for 'Areas of Concern' and 'Recommended Intervention Strategies'.
        4. Use **bold text** only for emphasis on critical findings.
        5. Tone must be professional, diagnostic, and institutional.`
        }]
      });
      const report = response.text || "Diagnosis unavailable.";
      const newEntry: AnalysisHistoryEntry = {
        id: `rep-${Date.now()}`,
        date: new Date().toLocaleDateString(),
        riskLevel: student.riskLevel,
        reportText: report
      };
      setStudents(prev => prev.map(s => s.id === student.id ? { ...s, report, pastReports: [newEntry, ...s.pastReports] } : s));
      setSelectedStudent(prev => prev ? { ...prev, report, pastReports: [newEntry, ...prev.pastReports] } : null);
    } catch (e: any) {
      console.error("Analysis Failed:", e);
      // @ts-ignore
      alert(`Institutional AI Service Error: ${e.message || e}`);
    } finally {
      setLoading(false);
      setStatusMessage('');
    }
  };

  const handleAddSingle = (e: React.FormEvent) => {
    e.preventDefault();
    setEnrollError('');

    // Validation
    const validDeptsForDegree = DEPT_MAPPING[newStudent.degree] || [];
    if (!validDeptsForDegree.includes(newStudent.department)) {
      setEnrollError(`Validation Error: ${newStudent.department} is not a valid department for ${newStudent.degree} degree.`);
      return;
    }

    const cgpaNum = parseFloat(newStudent.cgpa) || 0;
    const attNum = parseInt(newStudent.attendance) || 0;
    const blNum = parseInt(newStudent.backlogs) || 0;
    const risk = calculateRisk(cgpaNum, attNum, blNum);
    const student: StudentData = {
      id: newStudent.id.trim(),
      name: newStudent.name.trim(),
      degree: newStudent.degree,
      department: newStudent.department,
      attendance: attNum,
      cgpa: cgpaNum,
      backlogs: blNum,
      riskLevel: risk,
      riskScore: risk === 'High' ? 85 : risk === 'Medium' ? 45 : 10,
      history: [{ period: 'Enrollment', cgpa: cgpaNum, attendance: attNum }],
      pastReports: []
    };
    setStudents(prev => [...prev, student]);
    setActiveTab('registry');
    setNewStudent({ name: '', id: '', degree: 'B.E.', department: 'COMPUTER SCIENCE AND ENGINEERING', cgpa: '', attendance: '', backlogs: '0' });
  };

  if (!isAuthenticated) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#020617] overflow-hidden relative text-white">
        <div className="absolute top-0 left-0 w-full h-full pointer-events-none">
          <div className="absolute top-[10%] left-[20%] w-[40rem] h-[40rem] bg-indigo-600/10 rounded-full blur-[120px]" />
          <div className="absolute bottom-[10%] right-[20%] w-[35rem] h-[35rem] bg-purple-600/10 rounded-full blur-[120px]" />
        </div>
        <div className="w-full max-w-md p-8 relative z-10">
          <div className="text-center mb-10">
            <div className="inline-flex items-center justify-center p-4 bg-indigo-600 rounded-2xl shadow-2xl mb-6 transform -rotate-3">
              <ShieldCheck size={48} className="text-white" />
            </div>
            <h1 className="text-4xl font-black text-white italic uppercase mb-2">GuardiaEd</h1>
            <p className="text-slate-500 text-[10px] font-black uppercase tracking-[0.3em]">Institutional Access Terminal</p>
          </div>
          <div className="bg-white/5 backdrop-blur-xl border border-white/10 p-8 rounded-[2.5rem] shadow-2xl">
            <form onSubmit={handleLogin} className="space-y-6">
              <div>
                <label className="block text-[9px] font-black uppercase tracking-widest text-slate-500 mb-2 ml-2">Administrator ID</label>
                <input type="text" value={username} onChange={(e) => setUsername(e.target.value)} required className="w-full bg-slate-900/50 border border-white/5 rounded-2xl py-4 px-4 text-white text-sm font-bold focus:outline-none focus:border-indigo-500 transition-all placeholder:text-slate-700" placeholder="admin" />
              </div>
              <div>
                <label className="block text-[9px] font-black uppercase tracking-widest text-slate-500 mb-2 ml-2">Passcode</label>
                <div className="relative">
                  <input type={showPassword ? "text" : "password"} value={password} onChange={(e) => setPassword(e.target.value)} required className="w-full bg-slate-900/50 border border-white/5 rounded-2xl py-4 px-4 text-white text-sm font-bold focus:outline-none focus:border-indigo-500 transition-all placeholder:text-slate-700" placeholder="••••••••" />
                  <button type="button" onClick={() => setShowPassword(!showPassword)} className="absolute right-4 top-1/2 -translate-y-1/2 text-slate-500 hover:text-white transition-colors">
                    {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                  </button>
                </div>
              </div>
              {loginError && <div className="text-rose-500 text-[10px] font-black uppercase tracking-wider text-center">{loginError}</div>}
              <button type="submit" disabled={isLoginLoading} className="w-full bg-indigo-600 text-white py-5 rounded-2xl font-black uppercase tracking-widest text-[10px] shadow-xl hover:bg-indigo-700 transition-all flex items-center justify-center gap-3">
                {isLoginLoading ? <RefreshCcw className="animate-spin" size={18} /> : <LogIn size={18} />}
                Authorize Session
              </button>
            </form>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className={`flex min-h-screen transition-colors duration-300 ${isDarkMode ? 'bg-[#020617] text-slate-100' : 'bg-[#f8fafc] text-slate-900'}`}>
      <Sidebar
        activeTab={activeTab}
        setActiveTab={(tab) => {
          setActiveTab(tab);
          if (tab === 'registry') {
            setRiskFilter('All');
            setPerformanceFilter('all');
            setSearch('');
          }
        }}
        onLogout={handleLogout}
        mentor={CURRENT_MENTOR}
        isDarkMode={isDarkMode}
      />
      <main className="flex-1 p-8 overflow-y-auto scrollbar-hide relative">
        <header className="flex items-center justify-between mb-8">
          <div>
            <h1 className={`text-4xl font-black tracking-tight uppercase italic bg-clip-text text-transparent bg-gradient-to-r ${isDarkMode ? 'from-slate-400 to-indigo-400' : 'from-indigo-600 to-cyan-500'}`}>GuardiaEd Portal</h1>
            <div className="flex items-center gap-2 mt-1">
              <p className="text-slate-500 font-bold uppercase tracking-widest text-[9px]">Institutional Retention Monitoring</p>
              {isSyncing && (
                <div className="flex items-center gap-1.5 px-2 py-0.5 bg-indigo-500/10 rounded-full animate-pulse">
                  <RefreshCcw size={8} className="text-indigo-400 animate-spin" />
                  <span className="text-[7px] font-black text-indigo-400 uppercase tracking-tighter">Syncing to Cloud</span>
                </div>
              )}
              {!isSyncing && lastSynced && (
                <div className="text-[7px] font-bold text-slate-500 uppercase tracking-tighter opacity-50">
                  Synced {lastSynced.toLocaleTimeString()}
                </div>
              )}
            </div>
          </div>
          <div className="flex items-center gap-4">
            <button
              onClick={() => setShowNotifications(!showNotifications)}
              className={`p-4 rounded-2xl border transition-all relative ${isDarkMode ? 'bg-white/5 border-white/5 text-slate-400 hover:text-white' : 'bg-white border-slate-200 text-slate-500 hover:text-indigo-600 shadow-sm'}`}
            >
              <Bell size={18} />
              {rawNotifications.length > 0 && (
                <span className="absolute top-3 right-3 w-2.5 h-2.5 bg-rose-500 rounded-full border-2 border-white dark:border-slate-900" />
              )}
            </button>
            <button onClick={() => setIsDarkMode(!isDarkMode)} className={`p-4 rounded-2xl border transition-all ${isDarkMode ? 'bg-white/5 border-white/5 text-amber-400' : 'bg-white border-slate-200 text-indigo-600 shadow-sm'}`}>
              {isDarkMode ? <Sun size={18} /> : <Moon size={18} />}
            </button>
          </div>
        </header>

        {showNotifications && (
          <div className={`absolute top-24 right-8 w-96 z-[60] rounded-3xl border animate-in fade-in slide-in-from-top-2 duration-300 overflow-hidden ${isDarkMode ? 'bg-[#0f172a] border-white/10 shadow-2xl' : 'bg-white/95 backdrop-blur-xl border-slate-200 shadow-2xl'}`}>
            <div className="p-5 border-b border-white/5 flex flex-col gap-4">
              <div className="flex items-center justify-between">
                <h3 className="text-[10px] font-black uppercase tracking-widest">Risk Alerts</h3>
                <div className="flex items-center gap-3">
                  <button
                    onClick={handleMarkAllAsRead}
                    className="flex items-center gap-1.5 px-3 py-1.5 bg-indigo-600/10 text-indigo-400 hover:bg-indigo-600 hover:text-white rounded-lg transition-all text-[8px] font-black uppercase tracking-widest group"
                  >
                    <CheckCheck size={12} className="group-hover:scale-110 transition-transform" />
                    Mark all as read
                  </button>
                  <button onClick={() => setShowNotifications(false)} className="text-slate-500 hover:text-white"><X size={14} /></button>
                </div>
              </div>
              <div className="flex gap-2">
                {['All', 'High', 'Medium'].map((lvl) => (
                  <button
                    key={lvl}
                    onClick={() => setNotificationFilter(lvl as any)}
                    className={`px-3 py-1.5 rounded-lg text-[8px] font-black uppercase transition-all flex-1 ${notificationFilter === lvl ? 'bg-indigo-600 text-white' : 'bg-white/5 text-slate-500 hover:bg-white/10'}`}
                  >
                    {lvl}
                  </button>
                ))}
              </div>
            </div>
            <div className="max-h-96 overflow-y-auto scrollbar-hide">
              {filteredNotifications.length > 0 ? (
                filteredNotifications.map((n, i) => (
                  <div key={i} className="p-5 border-b border-white/5 hover:bg-white/5 transition-all group">
                    <div className="flex items-center justify-between mb-1">
                      <div className="flex items-center gap-3">
                        <AlertTriangle size={14} className={n.level === 'High' ? 'text-rose-500' : 'text-amber-500'} />
                        <span className={`text-[10px] font-bold uppercase ${n.level === 'High' ? 'text-rose-400' : 'text-amber-400'}`}>{n.title}</span>
                      </div>
                      <button
                        onClick={() => setReadNotificationIds(prev => [...prev, n.id])}
                        className="opacity-0 group-hover:opacity-100 p-1 text-slate-600 hover:text-indigo-400 transition-all"
                      >
                        <CheckCheck size={12} />
                      </button>
                    </div>
                    <p className="text-[11px] text-slate-400 leading-relaxed">{n.message}</p>
                    <span className="text-[8px] text-slate-600 mt-2 block font-black uppercase tracking-widest">{n.time}</span>
                  </div>
                ))
              ) : (
                <div className="p-10 text-center text-[10px] text-slate-600 font-black uppercase italic">
                  {rawNotifications.length === 0 ? 'No alerts pending.' : `No ${notificationFilter.toLowerCase()} alerts.`}
                </div>
              )}
            </div>
          </div>
        )}
        {activeTab === 'dashboard' && (
          <div className="space-y-8 animate-in fade-in duration-700">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div
                onClick={() => { setActiveTab('registry'); setRiskFilter('All'); setPerformanceFilter('all'); }}
                className={`p-8 rounded-3xl border transition-all cursor-pointer hover:scale-[1.01] hover:shadow-2xl ${isDarkMode ? 'bg-slate-900/40 border-white/5 hover:border-indigo-500/50' : 'bg-white border-slate-200 shadow-xl hover:border-indigo-500/50'}`}
              >
                <div className="flex items-center justify-between">
                  <div>
                    <div className="w-12 h-12 rounded-xl bg-indigo-500/10 text-indigo-400 flex items-center justify-center mb-4"><Users size={24} /></div>
                    <div className="text-4xl font-black tracking-tight">{stats.total}</div>
                    <div className="text-[9px] font-black uppercase tracking-widest text-slate-500 mt-2">TOTAL STUDENTS</div>
                  </div>
                  <div className="text-6xl font-black text-indigo-500/10 opacity-20">👥</div>
                </div>
              </div>

              <div
                onClick={() => { setActiveTab('registry'); setRiskFilter('High'); setPerformanceFilter('all'); }}
                className={`p-8 rounded-3xl border transition-all cursor-pointer hover:scale-[1.01] hover:shadow-2xl ${isDarkMode ? 'bg-slate-900/40 border-white/5 hover:border-rose-500/50' : 'bg-white border-slate-200 shadow-xl hover:border-rose-500/50'}`}
              >
                <div className="flex items-center justify-between">
                  <div>
                    <div className="w-12 h-12 rounded-xl bg-rose-500/10 text-rose-400 flex items-center justify-center mb-4"><AlertTriangle size={24} /></div>
                    <div className="text-4xl font-black tracking-tight text-rose-500">{stats.high}</div>
                    <div className="text-[9px] font-black uppercase tracking-widest text-slate-500 mt-2">CRITICAL ALERTS</div>
                  </div>
                  <div className="text-6xl font-black text-rose-500/10 opacity-20">⚠️</div>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div
                onClick={() => { setActiveTab('registry'); setRiskFilter('All'); setPerformanceFilter('lowCgpa'); }}
                className={`p-8 rounded-3xl border transition-all cursor-pointer hover:scale-[1.01] hover:shadow-2xl ${isDarkMode ? 'bg-slate-900/40 border-white/5 hover:border-indigo-500/50' : 'bg-white border-slate-200 shadow-xl hover:border-indigo-500/50'}`}
              >
                <div className="flex items-center justify-between">
                  <div className="flex-1">
                    <div className="flex items-center gap-3 mb-4">
                      <div className="w-10 h-10 rounded-xl bg-emerald-500/10 text-emerald-400 flex items-center justify-center"><GraduationCap size={20} /></div>
                      <div>
                        <div className="text-[9px] font-black uppercase tracking-widest text-slate-500">AVERAGE CGPA</div>
                        <div className="text-3xl font-black tracking-tight text-emerald-500">{stats.avgCgpa}</div>
                      </div>
                    </div>
                    <div className={`mt-4 pt-4 border-t ${isDarkMode ? 'border-white/5' : 'border-slate-100'}`}>
                      <div className="flex items-center justify-between text-xs">
                        <span className="text-slate-500 font-bold">Low CGPA (&lt; 6.0)</span>
                        <span className="font-black text-amber-500">{stats.lowCgpaCount} students</span>
                      </div>
                      <div className={`mt-2 h-2 rounded-full overflow-hidden ${isDarkMode ? 'bg-white/5' : 'bg-slate-100'}`}>
                        <div
                          className="h-full bg-gradient-to-r from-amber-500 to-rose-500 rounded-full transition-all duration-500"
                          style={{ width: `${stats.total > 0 ? (stats.lowCgpaCount / stats.total) * 100 : 0}%` }}
                        />
                      </div>
                    </div>
                  </div>
                  <div className="relative w-24 h-24">
                    <svg className="transform -rotate-90" width="96" height="96">
                      <circle cx="48" cy="48" r="40" stroke="currentColor" strokeWidth="8" fill="none" className={`${isDarkMode ? 'text-white/5' : 'text-slate-100'}`} />
                      <circle
                        cx="48"
                        cy="48"
                        r="40"
                        stroke="currentColor"
                        strokeWidth="8"
                        fill="none"
                        strokeDasharray={`${2 * Math.PI * 40}`}
                        strokeDashoffset={`${2 * Math.PI * 40 * (1 - (stats.total > 0 ? (stats.total - stats.lowCgpaCount) / stats.total : 0))}`}
                        className="text-emerald-500 transition-all duration-500"
                        strokeLinecap="round"
                      />
                    </svg>
                    <div className="absolute inset-0 flex items-center justify-center">
                      <span className="text-lg font-black text-emerald-500">{stats.total > 0 ? Math.round(((stats.total - stats.lowCgpaCount) / stats.total) * 100) : 0}%</span>
                    </div>
                  </div>
                </div>
              </div>

              <div
                onClick={() => { setActiveTab('registry'); setRiskFilter('All'); setPerformanceFilter('lowAttendance'); }}
                className={`p-8 rounded-3xl border transition-all cursor-pointer hover:scale-[1.01] hover:shadow-2xl ${isDarkMode ? 'bg-slate-900/40 border-white/5 hover:border-indigo-500/50' : 'bg-white/70 backdrop-blur-xl border-slate-200 shadow-xl hover:border-indigo-500/50'}`}
              >
                <div className="flex items-center justify-between">
                  <div className="flex-1">
                    <div className="flex items-center gap-3 mb-4">
                      <div className="w-10 h-10 rounded-xl bg-amber-500/10 text-amber-400 flex items-center justify-center"><Activity size={20} /></div>
                      <div>
                        <div className="text-[9px] font-black uppercase tracking-widest text-slate-500">AVG ATTENDANCE</div>
                        <div className="text-3xl font-black tracking-tight text-amber-500">{stats.avgAtt}%</div>
                      </div>
                    </div>
                    <div className="mt-4 pt-4 border-t border-white/5">
                      <div className="flex items-center justify-between text-xs">
                        <span className="text-slate-500 font-bold">Low Attendance (&lt; 75%)</span>
                        <span className="font-black text-rose-500">{stats.lowAttendanceCount} students</span>
                      </div>
                      <div className="mt-2 h-2 bg-white/5 rounded-full overflow-hidden">
                        <div
                          className="h-full bg-gradient-to-r from-rose-500 to-red-600 rounded-full transition-all duration-500"
                          style={{ width: `${stats.total > 0 ? (stats.lowAttendanceCount / stats.total) * 100 : 0}%` }}
                        />
                      </div>
                    </div>
                  </div>
                  <div className="relative w-24 h-24">
                    <svg className="transform -rotate-90" width="96" height="96">
                      <circle cx="48" cy="48" r="40" stroke="currentColor" strokeWidth="8" fill="none" className="text-white/5" />
                      <circle
                        cx="48"
                        cy="48"
                        r="40"
                        stroke="currentColor"
                        strokeWidth="8"
                        fill="none"
                        strokeDasharray={`${2 * Math.PI * 40}`}
                        strokeDashoffset={`${2 * Math.PI * 40 * (1 - (stats.avgAtt / 100))}`}
                        className="text-amber-500 transition-all duration-500"
                        strokeLinecap="round"
                      />
                    </svg>
                    <div className="absolute inset-0 flex items-center justify-center">
                      <span className="text-lg font-black text-amber-500">{stats.avgAtt}%</span>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-6">
              <div className={`col-span-2 p-8 rounded-[2.5rem] border ${isDarkMode ? 'bg-slate-900/50 border-white/5' : 'bg-white/70 backdrop-blur-xl border-slate-200 shadow-xl'}`}>
                <h3 className="text-sm font-black uppercase tracking-widest mb-6 flex items-center gap-2"><ListChecks size={16} className="text-indigo-500" /> High-Risk Identities</h3>
                {students.filter(s => s.riskLevel === 'High').slice(0, 5).map(s => (
                  <div key={s.id} className={`p-4 rounded-2xl border flex items-center justify-between group transition-all ${isDarkMode ? 'bg-white/5 border-white/5 hover:bg-rose-500/5' : 'bg-slate-50 border-slate-100 hover:bg-rose-50 hover:border-rose-200 shadow-sm'}`}>
                    <div className="flex items-center gap-4">
                      <div className="w-10 h-10 rounded-full bg-rose-500/10 text-rose-500 flex items-center justify-center font-bold">{s.name.charAt(0)}</div>
                      <div>
                        <div className="font-bold text-sm">{s.name}</div>
                        <div className="text-[9px] text-slate-500 uppercase font-black">{s.id} | {s.degree} | {s.department}</div>
                      </div>
                    </div>
                    <button onClick={() => setSelectedStudent(s)} className={`p-2 rounded-lg transition-all ${isDarkMode ? 'bg-white/5 text-slate-500 hover:bg-indigo-600 hover:text-white' : 'bg-white text-slate-400 hover:bg-indigo-600 hover:text-white shadow-sm'}`}><ArrowRight size={16} /></button>
                  </div>
                ))}
                {students.filter(s => s.riskLevel === 'High').length === 0 && <p className="text-xs text-slate-500 italic py-4 text-center">No critical dropout alerts active.</p>}
              </div>

              <div className="space-y-6">
                {[
                  { label: 'CRITICAL', count: stats.high, color: 'rose', filter: 'High' },
                  { label: 'MONITORING', count: stats.medium, color: 'amber', filter: 'Medium' },
                  { label: 'STABLE', count: stats.low, color: 'emerald', filter: 'Low' },
                ].map(c => (
                  <div
                    key={c.label}
                    onClick={() => { setActiveTab('registry'); setRiskFilter(c.filter); }}
                    className={`p-6 rounded-[2rem] border cursor-pointer transition-all hover:scale-[1.02] ${isDarkMode ? 'bg-slate-900/50 border-white/5 hover:bg-white/5' : 'bg-white/70 backdrop-blur-xl border-slate-200 shadow-xl hover:bg-white hover:border-indigo-200'}`}
                  >
                    <div className="flex items-center justify-between mb-2">
                      <span className={`text-[9px] font-black uppercase tracking-widest text-${c.color}-500`}>{c.label}</span>
                      <span className="text-2xl font-black">{c.count}</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>


          </div>
        )}

        {activeTab === 'registry' && (
          <div className="space-y-8 animate-in fade-in duration-500">
            <div className="flex flex-col md:flex-row gap-4 items-center">
              <div className="relative group flex-1 w-full">
                <Search className="absolute left-6 top-1/2 -translate-y-1/2 text-slate-500" size={18} />
                <input type="text" placeholder="Search Institutional Registry..." value={search} onChange={(e) => setSearch(e.target.value)} className={`w-full border rounded-2xl py-5 pl-14 pr-12 text-sm font-bold focus:outline-none transition-all shadow-sm ${isDarkMode ? 'bg-white/5 border-white/5 focus:border-indigo-500' : 'bg-white border-slate-200 focus:border-indigo-500'}`} />
                {search && (
                  <button onClick={() => setSearch('')} className="absolute right-4 top-1/2 -translate-y-1/2 p-1 rounded-full bg-slate-500/10 text-slate-500 hover:bg-slate-500/20 transition-all">
                    <X size={14} />
                  </button>
                )}
              </div>
              <div className={`p-2 rounded-2xl flex items-center gap-1 border ${isDarkMode ? 'bg-white/5 border-white/5' : 'bg-white border-slate-200 shadow-sm'}`}>
                <div className="px-4 py-2 text-[9px] font-black uppercase text-slate-500 flex items-center gap-2"><Filter size={12} /> Filter</div>
                {['All', 'High', 'Medium', 'Low'].map((lvl) => (
                  <button
                    key={lvl}
                    onClick={() => { setRiskFilter(lvl); setPerformanceFilter('all'); }}
                    className={`px-5 py-2.5 rounded-xl text-[9px] font-black uppercase tracking-widest transition-all ${riskFilter === lvl
                      ? (lvl === 'All' ? 'bg-indigo-600 text-white' : lvl === 'High' ? 'bg-rose-600 text-white' : lvl === 'Medium' ? 'bg-amber-600 text-white' : 'bg-emerald-600 text-white')
                      : 'text-slate-500 hover:bg-white/10'
                      }`}
                  >
                    {lvl === 'All' ? 'ALL' : lvl === 'High' ? 'CRITICAL' : lvl === 'Medium' ? 'MONITOR' : 'STABLE'}
                  </button>
                ))}
              </div>
            </div>
            {performanceFilter !== 'all' && (
              <div className="flex items-center gap-2 animate-in fade-in slide-in-from-top-2">
                <span className="text-[10px] font-black uppercase tracking-widest text-slate-500">Active Filter:</span>
                <button
                  onClick={() => setPerformanceFilter('all')}
                  className={`px-3 py-1.5 rounded-lg text-[9px] font-black uppercase tracking-widest flex items-center gap-2 transition-all ${performanceFilter === 'lowCgpa' ? 'bg-amber-500/10 text-amber-500 hover:bg-amber-500/20' : 'bg-rose-500/10 text-rose-500 hover:bg-rose-500/20'}`}
                >
                  {performanceFilter === 'lowCgpa' ? 'Low CGPA (< 6.0)' : 'Low Attendance (< 75%)'}
                  <X size={12} />
                </button>
              </div>
            )}
            <StudentTable students={filteredStudents} onSelectStudent={setSelectedStudent} onDeleteStudent={id => setStudentToDelete(students.find(s => s.id === id) || null)} onDownloadReport={exportStudentPDF} isDarkMode={isDarkMode} />
          </div>
        )}

        {activeTab === 'enroll' && (
          <div className="grid grid-cols-2 gap-8 animate-in slide-in-from-bottom-5 duration-500">
            <div className={`p-10 rounded-[2.5rem] border ${isDarkMode ? 'bg-slate-900/50 border-white/5' : 'bg-white border-slate-200 shadow-sm'}`}>
              <h2 className="text-xl font-black tracking-tight uppercase italic mb-8 flex items-center gap-3"><UserPlus className="text-indigo-500" /> Individual Enrollment</h2>
              <form onSubmit={handleAddSingle} className="space-y-6">
                <div className="grid grid-cols-2 gap-6">
                  <div className="space-y-1"><label className="text-[9px] font-black uppercase tracking-widest text-slate-500 ml-2">Name</label><input type="text" required value={newStudent.name} onChange={(e) => setNewStudent({ ...newStudent, name: e.target.value })} className="w-full bg-white/5 border border-white/5 rounded-xl p-4 text-xs font-bold focus:outline-none focus:border-indigo-500" /></div>
                  <div className="space-y-1"><label className="text-[9px] font-black uppercase tracking-widest text-slate-500 ml-2">ID</label><input type="text" required value={newStudent.id} onChange={(e) => setNewStudent({ ...newStudent, id: e.target.value })} className="w-full bg-white/5 border border-white/5 rounded-xl p-4 text-xs font-bold focus:outline-none focus:border-indigo-500" /></div>

                  <div className="space-y-1">
                    <label className="text-[9px] font-black uppercase tracking-widest text-slate-500 ml-2">Degree</label>
                    <select
                      value={newStudent.degree}
                      onChange={(e) => {
                        const newDeg = e.target.value;
                        const firstDept = DEPT_MAPPING[newDeg][0];
                        setNewStudent({ ...newStudent, degree: newDeg, department: firstDept });
                        setEnrollError('');
                      }}
                      className={`w-full border rounded-xl p-4 text-xs font-bold focus:outline-none focus:border-indigo-500 transition-all ${isDarkMode ? 'bg-[#0f172a] border-white/5 text-white' : 'bg-white border-slate-200 text-slate-900 shadow-sm'}`}
                    >
                      {DEGREES.map(d => <option key={d} value={d}>{d}</option>)}
                    </select>
                  </div>

                  <div className="space-y-1">
                    <label className="text-[9px] font-black uppercase tracking-widest text-slate-500 ml-2">Department</label>
                    <select
                      value={newStudent.department}
                      onChange={(e) => setNewStudent({ ...newStudent, department: e.target.value })}
                      className={`w-full border rounded-xl p-4 text-xs font-bold focus:outline-none focus:border-indigo-500 transition-all ${isDarkMode ? 'bg-[#0f172a] border-white/5 text-white' : 'bg-white border-slate-200 text-slate-900 shadow-sm'}`}
                    >
                      {(DEPT_MAPPING[newStudent.degree] || []).map(d => <option key={d} value={d}>{d}</option>)}
                    </select>
                  </div>

                  <div className="space-y-1"><label className="text-[9px] font-black uppercase tracking-widest text-slate-500 ml-2">CGPA</label><input type="number" step="0.01" required value={newStudent.cgpa} onChange={(e) => setNewStudent({ ...newStudent, cgpa: e.target.value })} className="w-full bg-white/5 border border-white/5 rounded-xl p-4 text-xs font-bold focus:outline-none focus:border-indigo-500" /></div>
                  <div className="space-y-1"><label className="text-[9px] font-black uppercase tracking-widest text-slate-500 ml-2">Attendance %</label><input type="number" required value={newStudent.attendance} onChange={(e) => setNewStudent({ ...newStudent, attendance: e.target.value })} className="w-full bg-white/5 border border-white/5 rounded-xl p-4 text-xs font-bold focus:outline-none focus:border-indigo-500" /></div>
                  <div className="space-y-1 col-span-2"><label className="text-[9px] font-black uppercase tracking-widest text-slate-500 ml-2">Backlogs</label><input type="number" required value={newStudent.backlogs} onChange={(e) => setNewStudent({ ...newStudent, backlogs: e.target.value })} className="w-full bg-white/5 border border-white/5 rounded-xl p-4 text-xs font-bold focus:outline-none focus:border-indigo-500" /></div>
                </div>
                {enrollError && <div className="mt-4 p-4 rounded-xl bg-rose-500/10 border border-rose-500/20 text-rose-500 text-[10px] font-black uppercase tracking-widest">{enrollError}</div>}
                <button type="submit" className="w-full mt-6 bg-indigo-600 text-white py-5 rounded-xl font-black uppercase tracking-widest text-[10px] shadow-lg">Add to Registry</button>
              </form>
            </div>
            <div className="space-y-6">
              <div className={`p-10 rounded-[2.5rem] border flex flex-col items-center justify-center text-center transition-all ${isDarkMode ? 'bg-slate-900/50 border-white/5' : 'bg-white/70 backdrop-blur-xl border-slate-200 shadow-xl'}`}>
                <input type="file" ref={fileInputRef} className="hidden" accept=".pdf,.xlsx,.xls,.csv,.docx,.txt,image/*" onChange={handleFileUpload} />
                <div className="w-16 h-16 rounded-2xl bg-indigo-600/10 flex items-center justify-center text-indigo-500 mb-6">
                  {isProcessingFile ? <Loader2 size={32} className="animate-spin" /> : <UploadCloud size={32} />}
                </div>
                <h3 className="text-lg font-black uppercase italic mb-2">High-Speed AI Extraction</h3>
                <p className="text-[10px] text-slate-500 mb-6 max-w-[280px]">Supported: <span className="font-bold text-indigo-400">PDF, Excel, Word, CSV, Images</span>. Multimodal extraction enabled.</p>
                <button onClick={() => fileInputRef.current?.click()} disabled={isProcessingFile} className="px-8 py-4 bg-indigo-600 text-white rounded-xl font-black uppercase tracking-widest text-[9px] hover:bg-indigo-700 transition-all disabled:opacity-50 min-w-[200px]">
                  {statusMessage || (isProcessingFile ? 'Parsing Identities...' : 'Bulk Import Registry')}
                </button>
              </div>
            </div>
          </div>
        )}

        {activeTab === 'reports' && (
          <div className="space-y-8 animate-in fade-in duration-500">
            <h2 className="text-2xl font-black tracking-tight uppercase italic flex items-center gap-3"><FileBarChart className="text-indigo-500" /> Institutional Exports</h2>
            <div className="grid grid-cols-3 gap-6">
              {[
                { label: 'CRITICAL COUNT', color: 'rose', type: 'High' as RiskLevel },
                { label: 'MONITORING COUNT', color: 'amber', type: 'Medium' as RiskLevel },
                { label: 'FULL REGISTRY', color: 'indigo', type: 'All' as 'All' },
              ].map(rep => (
                <div key={rep.label} className={`p-8 rounded-[2rem] border transition-all ${isDarkMode ? 'bg-slate-900/50 border-white/5 hover:bg-white/5' : 'bg-white border-slate-200 shadow-xl hover:bg-white hover:border-indigo-100'}`}>
                  <div className={`w-12 h-12 rounded-xl bg-${rep.color}-500/10 text-${rep.color}-500 flex items-center justify-center mb-6`}><FileText size={24} /></div>
                  <h3 className="font-black text-sm mb-2">{rep.label}</h3>
                  <button
                    onClick={() => exportCategorizedPDF(rep.type as any)}
                    className={`w-full py-4 rounded-xl font-black uppercase tracking-widest text-[9px] border border-${rep.color}-500/20 text-${rep.color}-600 bg-${rep.color}-50 hover:bg-${rep.color}-500 hover:text-white transition-all active:scale-95 shadow-sm`}
                  >
                    Download PDF Report
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        {activeTab === 'settings' && (
          <div className="max-w-xl space-y-6">
            <div className={`p-8 rounded-[2rem] border transition-all ${isDarkMode ? 'bg-slate-900/50 border-white/5' : 'bg-white/70 backdrop-blur-xl border-slate-200 shadow-xl'}`}>
              <h3 className="text-sm font-black tracking-widest uppercase mb-6 flex items-center gap-2 text-indigo-500"><Settings size={16} /> Hub Configuration</h3>
              <div className="flex items-center justify-between p-4 rounded-xl bg-rose-500/5 border border-rose-500/10">
                <div><h4 className="font-black text-rose-500 uppercase text-[9px] tracking-widest">Factory Reset</h4><p className="text-slate-500 text-[8px] mt-0.5">Wipe all active student entries.</p></div>
                <button onClick={() => setShowResetModal(true)} className="p-3 bg-rose-500 text-white rounded-lg hover:bg-rose-600 transition-all"><RotateCcw size={16} /></button>
              </div>
            </div>
          </div>
        )}
      </main>

      {extractionSummary && (
        <div className={`fixed inset-0 z-[110] flex items-center justify-center p-6 backdrop-blur-sm animate-in zoom-in duration-200 ${isDarkMode ? 'bg-slate-950/90' : 'bg-slate-500/20'}`}>
          <div className={`w-full max-w-2xl rounded-[2.5rem] border overflow-hidden flex flex-col shadow-2xl ${isDarkMode ? 'bg-[#0f172a] border-white/10' : 'bg-white/90 backdrop-blur-2xl border-slate-200'}`}>
            <div className="p-10 text-center">
              <div className="w-20 h-20 rounded-full bg-emerald-500/10 text-emerald-500 flex items-center justify-center mx-auto mb-6"><FileCheck size={40} /></div>
              <h2 className="text-2xl font-black italic uppercase tracking-tight">Verified {extractionSummary.total} Records</h2>
              <div className="mt-8 max-h-[300px] overflow-y-auto rounded-3xl border border-white/5 bg-white/5 p-4 space-y-2 scrollbar-hide">
                {extractionSummary.extracted.map((s, idx) => (
                  <div key={idx} className="flex items-center justify-between p-3 rounded-xl bg-white/5 border border-white/5 text-left">
                    <div><div className="font-black text-[10px]">{s.name}</div><div className="text-[8px] text-slate-500 uppercase">{s.id}</div></div>
                    <RiskBadge level={s.riskLevel} compact />
                  </div>
                ))}
              </div>
              <div className="grid grid-cols-2 gap-4 mt-10">
                <button onClick={() => setExtractionSummary(null)} className="py-4 rounded-xl font-black uppercase text-[10px] bg-white/5 text-slate-500">Discard</button>
                <button onClick={confirmImport} className="py-4 rounded-xl font-black uppercase text-[10px] bg-indigo-600 text-white shadow-lg">Finalize Enrollment</button>
              </div>
            </div>
          </div>
        </div>
      )}

      {selectedStudent && (
        <div className={`fixed inset-0 z-[100] flex items-center justify-center p-6 backdrop-blur-md animate-in fade-in duration-300 ${isDarkMode ? 'bg-slate-950/90' : 'bg-slate-500/10'}`}>
          <div className={`w-full max-w-5xl h-[90vh] rounded-[2.5rem] border overflow-hidden flex flex-col shadow-2xl ${isDarkMode ? 'bg-[#0f172a] border-white/10' : 'bg-white/95 backdrop-blur-3xl border-slate-200'}`}>
            <div className="p-8 border-b border-white/5 flex items-center justify-between bg-white/[0.02]">
              <div className="flex items-center gap-6">
                <div className="w-16 h-16 bg-indigo-600 rounded-2xl flex items-center justify-center text-3xl font-black text-white shadow-xl shadow-indigo-600/20">{selectedStudent.name.charAt(0)}</div>
                <div><h2 className="text-2xl font-black tracking-tight">{selectedStudent.name}</h2><div className="flex items-center gap-4 mt-1"><RiskBadge level={selectedStudent.riskLevel} compact /><span className="text-slate-500 text-[9px] font-black uppercase tracking-widest">{selectedStudent.id}</span></div></div>
              </div>
              <button onClick={() => setSelectedStudent(null)} className="p-3 text-slate-500 hover:bg-white/5 rounded-xl transition-all"><X size={20} /></button>
            </div>
            <div className="flex border-b border-white/5 bg-white/[0.01]">
              {[{ id: 'performance', label: 'ANALYTICS', icon: Activity }, { id: 'analysis', label: 'AI DIAGNOSIS', icon: BrainCircuit }, { id: 'history', label: 'REPORT VAULT', icon: History }].map(t => (
                <button key={t.id} onClick={() => setModalTab(t.id as any)} className={`flex-1 py-5 text-[9px] font-black tracking-[0.2em] transition-all flex items-center justify-center gap-2 border-b-2 ${modalTab === t.id ? 'bg-indigo-600/10 text-indigo-400 border-indigo-600' : 'text-slate-500 border-transparent hover:bg-indigo-600/5'}`}><t.icon size={14} /> {t.label}</button>
              ))}
            </div>
            <div className="flex-1 overflow-y-auto p-10 scrollbar-hide">
              {modalTab === 'performance' && (
                <div className="space-y-10 animate-in fade-in duration-500">
                  <div className="grid grid-cols-4 gap-6">
                    {[{ label: 'CGPA', value: selectedStudent.cgpa.toFixed(2), color: 'indigo', icon: GraduationCap }, { label: 'ATTENDANCE', value: `${selectedStudent.attendance}%`, color: 'emerald', icon: Activity }, { label: 'BACKLOGS', value: selectedStudent.backlogs, color: 'rose', icon: AlertTriangle }, { label: 'RISK SCORE', value: `${selectedStudent.riskScore}/100`, color: 'amber', icon: ShieldCheck }].map(m => (
                      <div key={m.label} className={`p-8 rounded-3xl border flex flex-col items-center text-center group transition-all ${isDarkMode ? 'bg-white/5 border-white/5 hover:bg-white/[0.08]' : 'bg-slate-50 border-slate-100 hover:bg-white hover:border-indigo-200 shadow-sm'}`}>
                        <div className={`w-10 h-10 rounded-xl bg-${m.color}-500/10 text-${m.color}-500 flex items-center justify-center mb-4`}><m.icon size={20} /></div>
                        <div className={`text-3xl font-black text-${m.color}-500 mb-1`}>{m.value}</div>
                        <div className="text-[8px] font-black uppercase tracking-widest text-slate-500">{m.label}</div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
              {modalTab === 'analysis' && (
                <div className="space-y-8 animate-in slide-in-from-bottom-5 duration-500">
                  <div className={`p-10 rounded-[2.5rem] border flex flex-col items-center text-center transition-all ${isDarkMode ? 'bg-indigo-600/10 border-indigo-500/20' : 'bg-white/70 backdrop-blur-xl border-indigo-100 shadow-xl shadow-indigo-500/5'}`}>
                    <div className="w-20 h-20 rounded-[2rem] bg-indigo-600 text-white flex items-center justify-center mb-6 shadow-2xl shadow-indigo-600/40"><BrainCircuit size={40} /></div>
                    <h3 className="text-2xl font-black italic uppercase tracking-tight mb-2">Institutional Intelligence Hub</h3>
                    <p className="text-slate-500 text-[10px] font-black uppercase tracking-widest mb-8">Powered by Gemini 3 Flash Reasoning Engine</p>
                    <div className="flex gap-4">
                      <button
                        onClick={() => runAIAnalysis(selectedStudent)}
                        disabled={loading}
                        className="px-10 py-5 bg-indigo-600 text-white rounded-2xl font-black uppercase text-[10px] tracking-widest disabled:opacity-50 transition-all active:scale-95 shadow-xl shadow-indigo-600/20 flex items-center gap-3"
                      >
                        {loading ? <RefreshCcw className="animate-spin" size={16} /> : <Activity size={16} />}
                        {selectedStudent.report ? 'Re-Run Diagnostic' : 'Execute Initial Diagnosis'}
                      </button>
                      {selectedStudent.report && (
                        <button onClick={() => exportStudentPDF(selectedStudent)} className="px-8 py-5 bg-white/10 border border-white/10 rounded-2xl font-black uppercase text-[10px] tracking-widest hover:bg-white/20 transition-all flex items-center gap-3">
                          <Download size={16} /> Save Briefing
                        </button>
                      )}
                    </div>
                  </div>
                  {selectedStudent.report ? (
                    <div className={`p-10 rounded-[2.5rem] border transition-all ${isDarkMode ? 'bg-slate-900/40 border-white/5' : 'bg-white border-slate-200 shadow-sm'}`}>
                      <div className="flex items-center justify-between mb-8">
                        <div className="flex items-center gap-3"><FileText className="text-indigo-500" /> <h4 className="font-black text-sm uppercase tracking-widest">Diagnostic Output</h4></div>
                        <button onClick={() => exportStudentPDF(selectedStudent)} className="text-slate-500 hover:text-indigo-400 transition-colors"><Printer size={18} /></button>
                      </div>
                      <div className={`prose max-w-none transition-colors ${isDarkMode ? 'prose-invert prose-indigo text-slate-300' : 'prose-slate text-slate-700'}`} dangerouslySetInnerHTML={{ __html: marked.parse(selectedStudent.report) as string }} />
                    </div>
                  ) : (
                    <div className="flex flex-col items-center py-20 opacity-50">
                      <AlertCircle size={48} className="text-slate-700 mb-4" />
                      <p className="text-[10px] font-black uppercase tracking-widest text-slate-600 italic">No diagnostic data generated yet.</p>
                    </div>
                  )}
                </div>
              )}
              {modalTab === 'history' && (
                <div className="space-y-6 animate-in fade-in duration-500">
                  <div className="flex items-center justify-between px-2">
                    <h4 className="text-[10px] font-black uppercase tracking-widest text-slate-500">Archived Diagnostics</h4>
                  </div>

                  <div className="space-y-4">
                    {selectedStudent.pastReports.length > 0 ? selectedStudent.pastReports.map((r) => (
                      <div key={r.id} className={`p-6 rounded-3xl border flex items-center justify-between group transition-all ${isDarkMode ? 'bg-white/5 border-white/5 hover:bg-white/[0.08]' : 'bg-slate-50 border-slate-100 hover:bg-white shadow-sm'}`}>
                        <div className="flex items-center gap-6">
                          <div className="w-12 h-12 rounded-2xl bg-white/5 flex items-center justify-center text-slate-500"><History size={20} /></div>
                          <div>
                            <div className="font-bold text-sm">Diagnostic Briefing</div>
                            <div className="flex items-center gap-3 mt-1">
                              <span className="text-[9px] text-slate-500 font-black uppercase">{r.date}</span>
                              <span className={`text-[8px] font-black px-2 py-0.5 rounded-md border ${r.riskLevel === 'High' ? 'bg-rose-500/10 text-rose-500 border-rose-500/20' :
                                r.riskLevel === 'Medium' ? 'bg-amber-500/10 text-amber-500 border-amber-500/20' :
                                  'bg-emerald-500/10 text-emerald-500 border-emerald-500/20'
                                }`}>{r.riskLevel.toUpperCase()}</span>
                            </div>
                          </div>
                        </div>
                        <button onClick={() => exportStudentPDF(selectedStudent, r.reportText)} className="px-6 py-3 bg-white/5 border border-white/10 rounded-xl font-black uppercase text-[8px] tracking-widest hover:bg-indigo-600 hover:text-white transition-all">Restore & Download</button>
                      </div>
                    )) : (
                      <div className="p-20 text-center opacity-30 italic font-black text-[10px] uppercase">
                        No vault records found.
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {studentToDelete && (
        <div className="fixed inset-0 z-[200] flex items-center justify-center p-6 bg-slate-950/80 backdrop-blur-md animate-in fade-in zoom-in duration-200">
          <div className="w-full max-w-md p-10 rounded-[2.5rem] border bg-slate-900 border-rose-500/20 shadow-2xl">
            <h2 className="text-xl font-black text-center uppercase italic mb-2">Confirm Delete</h2>
            <p className="text-slate-500 text-sm text-center leading-relaxed mb-8">Permanently remove <span className="text-white font-bold">{studentToDelete.name}</span>?</p>
            <div className="grid grid-cols-2 gap-4">
              <button onClick={() => setStudentToDelete(null)} className="py-4 rounded-xl font-black uppercase text-[10px] bg-white/5 text-slate-500">Cancel</button>
              <button onClick={handlePermanentDelete} className="py-4 rounded-xl font-black uppercase text-[10px] bg-rose-600 text-white">Purge</button>
            </div>
          </div>
        </div>
      )}

      {showResetModal && (
        <div className="fixed inset-0 z-[200] flex items-center justify-center p-6 bg-slate-950/80 backdrop-blur-md animate-in fade-in zoom-in duration-200">
          <div className="w-full max-w-md p-10 rounded-[2.5rem] border bg-slate-900 border-rose-500/20 shadow-2xl">
            <h2 className="text-xl font-black text-center uppercase italic mb-2">Institutional Wipe</h2>
            <p className="text-slate-500 text-sm text-center leading-relaxed mb-8">Wipe ALL student records? This cannot be reversed.</p>
            <div className="grid grid-cols-2 gap-4">
              <button onClick={() => setShowResetModal(false)} className="py-4 rounded-xl font-black uppercase text-[10px] bg-white/5 text-slate-500">Cancel</button>
              <button onClick={() => { localStorage.setItem(STORAGE_KEY, '[]'); setStudents([]); setShowResetModal(false); }} className="py-4 rounded-xl font-black uppercase text-[10px] bg-rose-600 text-white">Confirm Reset</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default App;
