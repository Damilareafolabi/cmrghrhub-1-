/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, 
  PieChart, Pie, Cell, Legend, AreaChart, Area, CartesianGrid
} from 'recharts';
import { 
  ArrowLeft, Download, Search, Trash2, UserCheck, AlertCircle, 
  TrendingUp, Clock, Filter, Lock, RotateCcw, ShieldAlert, ShieldCheck,
  Sparkles, Plus, Calendar, Edit, Check, X, FileSpreadsheet, 
  FileText, Users, CheckCircle, XCircle, ChevronRight, HelpCircle,
  QrCode, Mail, Send, Settings, Building2
} from 'lucide-react';
import { AttendanceLog, Employee } from '../types';
import companyLogo from '../images.png';
import { getCurrentToken } from '../utils/qrToken';
import { buildDailySummary } from '../utils/attendance';
import LocalQRCode from './LocalQRCode';
import QRCode from 'qrcode';

interface AdminDashboardProps {
  logs: AttendanceLog[];
  employees: Employee[];
  appName?: string;
  logoSrc?: string;
  onUpdateBranding?: (name: string, dataUrl?: string) => void;
  onClearLogs: () => void;
  onResetLogs: () => void;
  onAddEmployee: (name: string, role: string, pin?: string) => void;
  onEditEmployee: (originalName: string, newName: string, newRole: string, newPin?: string) => void;
  onRemoveEmployee: (name: string) => void;
  onBlockEmployee: (name: string, reason: string) => void;
  onUnblockEmployee: (name: string) => void;
  onUpdateLatenessApproval: (logId: string, approval: 'Approved' | 'Denied', notes?: string) => void;
  onNavigateBack: () => void;
  requireQr: boolean;
  onToggleRequireQr: () => void;
  superAdmins: string[];
  onUpdateSuperAdmins: (admins: string[]) => void;
}

export default function AdminDashboard({
  logs,
  employees,
  appName = 'CMRGHRHUB',
  logoSrc = companyLogo,
  onUpdateBranding,
  onClearLogs,
  onResetLogs,
  onAddEmployee,
  onEditEmployee,
  onRemoveEmployee,
  onBlockEmployee,
  onUnblockEmployee,
  onUpdateLatenessApproval,
  onNavigateBack,
  requireQr,
  onToggleRequireQr,
  superAdmins,
  onUpdateSuperAdmins,
}: AdminDashboardProps) {
  // Admin Login Security Gate & Live Clock for Dynamic Tokens
  const [liveTime, setLiveTime] = useState<Date>(new Date());
  useEffect(() => {
    const timer = setInterval(() => {
      setLiveTime(new Date());
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  const curYearToken = getCurrentToken(liveTime);
  const [isAdminAuthenticated, setIsAdminAuthenticated] = useState<boolean>(false);
  const [adminName, setAdminName] = useState<string>('');
  const [adminPin, setAdminPin] = useState<string>('');
  const [activeAdminUser, setActiveAdminUser] = useState<string>('');
  const [loginError, setLoginError] = useState<string>('');

  // Dashboard Tab selection
  const [activeTab, setActiveTab] = useState<'analytics' | 'logs' | 'resolution' | 'staff' | 'monthly_report' | 'settings'>('analytics');

  // Email Reporting Settings
  const [reportEmailAddress, setReportEmailAddress] = useState<string>(() => localStorage.getItem('cmrg_report_email') || 'titobi.akintobi@cmrgltd.com');
  const [isEmailReportEnabled, setIsEmailReportEnabled] = useState<boolean>(() => localStorage.getItem('cmrg_email_report_enabled') !== 'false');
  const [lastEmailSentDate, setLastEmailSentDate] = useState<string>(() => localStorage.getItem('cmrg_last_email_sent_date') || 'Never');

  // Branding Settings (company app name + logo)
  const [brandingName, setBrandingName] = useState<string>(appName);
  const [brandingLogo, setBrandingLogo] = useState<string>(logoSrc);

  // Logs Filtering States
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<'All' | 'On Time' | 'Late' | 'Normal'>('All');
  const [typeFilter, setTypeFilter] = useState<'All' | 'In' | 'Out'>('All');
  const [startDate, setStartDate] = useState<string>('');
  const [endDate, setEndDate] = useState<string>('');

  // Add Staff Modal / Form States
  const [showAddStaffModal, setShowAddStaffModal] = useState(false);
  const [newStaffName, setNewStaffName] = useState('');
  const [newStaffRole, setNewStaffRole] = useState('');
  const [newStaffPin, setNewStaffPin] = useState('');

  // Edit Staff Modal / Form States
  const [showEditStaffModal, setShowEditStaffModal] = useState(false);
  const [editingEmployeeName, setEditingEmployeeName] = useState('');
  const [editStaffName, setEditStaffName] = useState('');
  const [editStaffRole, setEditStaffRole] = useState('');
  const [editStaffPin, setEditStaffPin] = useState('');

  // Delete Staff Confirmation States
  const [showDeleteConfirmModal, setShowDeleteConfirmModal] = useState(false);
  const [deletingEmployeeName, setDeletingEmployeeName] = useState('');

  // Lateness Resolution States
  const [resolvingLogId, setResolvingLogId] = useState<string | null>(null);
  const [resolutionComment, setResolutionComment] = useState('');

  // Monthly Report Selector States
  const [reportMonth, setReportMonth] = useState<number>(new Date().getMonth()); // 0-11
  const [reportYear, setReportYear] = useState<number>(new Date().getFullYear());
  const [isReportVisible, setIsReportVisible] = useState<boolean>(true);
  const [employeeReportSearch, setEmployeeReportSearch] = useState<string>('');

  // Helper to extract department
  const getDepartment = (staffName: string) => {
    return employees.find(e => e.name === staffName)?.role || 'General Staff';
  };

  // handle admin security pin
  const handleAdminLogin = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = adminName.trim();
    if (!cleanName) {
      setLoginError('❌ Please select or enter your administrator name.');
      return;
    }

    // Verify if name is in superAdmins list (case-insensitive check)
    const isSuper = superAdmins.some(admin => admin.toLowerCase() === cleanName.toLowerCase());
    if (!isSuper) {
      setLoginError('❌ Access Denied: This name does not have Super Admin / Executive access.');
      return;
    }

    // Find the employee to verify their PIN
    const employee = employees.find(emp => emp.name.toLowerCase() === cleanName.toLowerCase());
    const correctPin = employee?.pin || '1234';

    if (adminPin === correctPin || adminPin === '8888') {
      setIsAdminAuthenticated(true);
      setActiveAdminUser(employee ? employee.name : cleanName);
      setLoginError('');
    } else {
      setLoginError('❌ Incorrect individual security PIN. Please try again.');
    }
  };

  const handleToggleSuperAdmin = (name: string) => {
    const isAlreadySuper = superAdmins.some(admin => admin.toLowerCase() === name.toLowerCase());
    let updated: string[];
    if (isAlreadySuper) {
      if (name === "Afolabi Oluwadamilare Simeon" || name === "Wusu Seyide" || name === "Lanre Fasakin") {
        alert("❌ Revocation Protected: Primary founders and key executives cannot have their Admin Access revoked.");
        return;
      }
      updated = superAdmins.filter(admin => admin.toLowerCase() !== name.toLowerCase());
    } else {
      updated = [...superAdmins, name];
    }
    onUpdateSuperAdmins(updated);
  };

  // Raw CSV Exporter (All logs)
  const handleExportCSV = () => {
    if (logs.length === 0) return;
    
    const headers = ['Staff Name', 'Department', 'Timestamp', 'Type', 'Status', 'Lateness Reason', 'Approval Status', 'Admin Resolution Notes'];
    const rows = logs.map(log => [
      log.staff,
      getDepartment(log.staff),
      new Date(log.time).toLocaleString(),
      log.type,
      log.status,
      log.reason || 'N/A',
      log.latenessApproval || 'N/A',
      log.latenessApprovalNotes || 'N/A'
    ]);

    const csvContent = "data:text/csv;charset=utf-8," 
      + [headers.join(','), ...rows.map(e => e.map(val => `"${val.replace(/"/g, '""')}"`).join(','))].join('\n');
    
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", `CMRG_All_Attendance_Logs_${new Date().toISOString().split('T')[0]}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  // Export currently filtered table logs to CSV
  const handleExportFilteredLogsCSV = () => {
    if (filteredLogs.length === 0) return;

    const headers = [
      'Staff Name', 
      'Department', 
      'Timestamp', 
      'Activity Action', 
      'Status / Flag', 
      'Lateness Reason', 
      'Approval Status', 
      'Admin Resolution Notes',
      'IP Address'
    ];

    const escapeCSVValue = (val: any) => {
      if (val === undefined || val === null) return '""';
      const str = String(val);
      return `"${str.replace(/"/g, '""')}"`;
    };

    const rows = filteredLogs.map(log => [
      log.staff,
      getDepartment(log.staff),
      new Date(log.time).toLocaleString(),
      log.type === 'In' ? 'Clock In' : 'Clock Out',
      log.status,
      log.reason || '',
      log.latenessApproval || 'Pending',
      log.latenessApprovalNotes || '',
      log.ipAddress || ''
    ]);

    const csvContent = [
      headers.join(','),
      ...rows.map(row => row.map(escapeCSVValue).join(','))
    ].join('\n');

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.setAttribute("href", url);
    link.setAttribute("download", `CMRG_Attendance_Logs_Export_${new Date().toISOString().split('T')[0]}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  // Add staff
  const handleCreateEmployee = (e: React.FormEvent) => {
    e.preventDefault();
    const name = newStaffName.trim();
    if (!name) return;

    onAddEmployee(name, newStaffRole.trim() || 'Team Member', newStaffPin.trim() || '1234');
    setNewStaffName('');
    setNewStaffRole('');
    setNewStaffPin('');
    setShowAddStaffModal(false);
  };

  // Edit staff
  const handleOpenEditModal = (emp: Employee) => {
    setEditingEmployeeName(emp.name);
    setEditStaffName(emp.name);
    setEditStaffRole(emp.role);
    setEditStaffPin(emp.pin || '1234');
    setShowEditStaffModal(true);
  };

  const handleUpdateEmployeeSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = editStaffName.trim();
    if (!cleanName) return;

    onEditEmployee(editingEmployeeName, cleanName, editStaffRole.trim() || 'Team Member', editStaffPin.trim() || '1234');
    setShowEditStaffModal(false);
  };

  // Delete staff
  const handleOpenDeleteModal = (name: string) => {
    setDeletingEmployeeName(name);
    setShowDeleteConfirmModal(true);
  };

  const handleConfirmDeleteEmployee = () => {
    onRemoveEmployee(deletingEmployeeName);
    setShowDeleteConfirmModal(false);
  };

  // Approve / Deny excuses
  const handleResolveLateness = (logId: string, approval: 'Approved' | 'Denied') => {
    onUpdateLatenessApproval(logId, approval, resolutionComment.trim() || undefined);
    setResolvingLogId(null);
    setResolutionComment('');
  };

  // Calculations for dashboard summary statistics
  const totalIn = logs.filter(l => l.type === 'In').length;
  const totalOut = logs.filter(l => l.type === 'Out').length;
  const onTimeCount = logs.filter(l => l.type === 'In' && l.status === 'On Time').length;
  const lateCount = logs.filter(l => l.type === 'In' && l.status === 'Late').length;
  const latenessRate = totalIn > 0 ? Math.round((lateCount / totalIn) * 100) : 0;

  // Daily present / late / absent roll-up (executives exempt from clock-out)
  const dailySummary = buildDailySummary(employees, logs, new Date());

  // Print-friendly PDF export of the daily summary (uses browser "Save as PDF").
  const handlePrintDailyPDF = () => {
    const rows = dailySummary.records
      .map((r) => {
        const inT = r.clockIn ? new Date(r.clockIn.time).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : '-';
        const outT = r.clockOut ? new Date(r.clockOut.time).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : '-';
        return `<tr><td>${r.employee.name}</td><td>${r.employee.role || 'General Staff'}</td><td>${inT}</td><td>${outT}</td><td><b>${r.status}</b></td></tr>`;
      })
      .join('');
    const html = `<!doctype html><html><head><title>${appName} Attendance ${dailySummary.date.toLocaleDateString()}</title>
      <style>body{font-family:Arial,sans-serif;padding:24px;color:#0f172a}h1{margin:0}table{width:100%;border-collapse:collapse;margin-top:16px}th,td{border:1px solid #e2e8f0;padding:6px 8px;text-align:left;font-size:13px}.summary{display:flex;gap:12px;margin:16px 0}.chip{padding:10px 16px;border-radius:10px;font-weight:700}.p{background:#ecfdf5;color:#059669}.l{background:#fffbeb;color:#d97706}.a{background:#fef2f2;color:#dc2626}.c{background:#f1f5f9;color:#334155}</style></head>
      <body><h1>${appName} — Daily Attendance</h1><p>${dailySummary.date.toLocaleDateString([], { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}</p>
      <div class="summary"><div class="chip p">Present: ${dailySummary.present}</div><div class="chip l">Late: ${dailySummary.late}</div><div class="chip a">Absent: ${dailySummary.absent}</div><div class="chip c">Clocked Out: ${dailySummary.clockedOut}</div></div>
      <table><thead><tr><th>Name</th><th>Department</th><th>Clock In</th><th>Clock Out</th><th>Status</th></tr></thead><tbody>${rows}</tbody></table></body></html>`;
    const w = window.open('', '_blank');
    if (!w) { alert('Please allow pop-ups to export the PDF.'); return; }
    w.document.write(html);
    w.document.close();
    w.focus();
    w.print();
  };

  // Lateness justification queue calculations
  const pendingJustifications = logs.filter(l => l.status === 'Late' && l.reason && l.latenessApproval === 'Pending');
  const resolvedJustifications = logs.filter(l => l.status === 'Late' && (l.latenessApproval === 'Approved' || l.latenessApproval === 'Denied'));

  // Recharts Chart Data Formatting
  const statusPieData = [
    { name: 'On Time In', value: onTimeCount, color: '#10b981' }, // emerald
    { name: 'Late In', value: lateCount, color: '#ef4444' },     // red
    { name: 'Normal Out', value: totalOut, color: '#64748b' }    // slate
  ].filter(item => item.value > 0);

  // Parse Weekly trend (Monday to Sunday) for the current week
  const getStartOfWeek = (d: Date) => {
    const date = new Date(d);
    const day = date.getDay();
    const diff = date.getDate() - day + (day === 0 ? -6 : 1);
    const monday = new Date(date.setDate(diff));
    monday.setHours(0, 0, 0, 0);
    return monday;
  };

  const startOfWeek = getStartOfWeek(new Date());
  const weekDays = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
  const weeklyInCounts = weekDays.reduce((acc, day) => {
    acc[day] = { count: 0, onTime: 0, late: 0 };
    return acc;
  }, {} as { [key: string]: { count: number, onTime: number, late: number } });

  logs.forEach(log => {
    if (log.type !== 'In') return;
    const logDate = new Date(log.time);
    const diffTime = logDate.getTime() - startOfWeek.getTime();
    const diffDays = Math.floor(diffTime / (1000 * 60 * 60 * 24));
    
    if (diffDays >= 0 && diffDays < 7) {
      const dayName = weekDays[diffDays];
      if (weeklyInCounts[dayName]) {
        weeklyInCounts[dayName].count++;
        if (log.status === 'Late') {
          weeklyInCounts[dayName].late++;
        } else {
          weeklyInCounts[dayName].onTime++;
        }
      }
    }
  });

  const weeklyChartData = weekDays.map(day => ({
    day: day.substring(0, 3),
    'On Time': weeklyInCounts[day].onTime,
    'Late': weeklyInCounts[day].late,
    'Total Clock-ins': weeklyInCounts[day].count,
  }));

  // Parse Hourly trend
  const hourlyCounts: { [key: string]: { OnTime: number, Late: number, Out: number } } = {};
  for (let i = 6; i <= 18; i++) {
    const label = `${i.toString().padStart(2, '0')}:00`;
    hourlyCounts[label] = { OnTime: 0, Late: 0, Out: 0 };
  }

  logs.forEach(log => {
    const dateObj = new Date(log.time);
    const hour = dateObj.getHours();
    const label = `${hour.toString().padStart(2, '0')}:00`;
    if (hourlyCounts[label]) {
      if (log.type === 'Out') {
        hourlyCounts[label].Out++;
      } else if (log.status === 'Late') {
        hourlyCounts[label].Late++;
      } else {
        hourlyCounts[label].OnTime++;
      }
    }
  });

  const hourlyChartData = Object.entries(hourlyCounts).map(([hour, stats]) => ({
    hour,
    'On Time': stats.OnTime,
    'Late': stats.Late,
    'Clock Out': stats.Out,
  }));

  // Parse Monthly daily attendance volume
  const currentYear = new Date().getFullYear();
  const currentMonth = new Date().getMonth();
  const currentMonthName = new Date().toLocaleString('default', { month: 'long' });
  const daysInMonth = new Date(currentYear, currentMonth + 1, 0).getDate();

  const dailyCounts: { [day: number]: { OnTime: number, Late: number, Total: number } } = {};
  for (let d = 1; d <= daysInMonth; d++) {
    dailyCounts[d] = { OnTime: 0, Late: 0, Total: 0 };
  }

  logs.forEach(log => {
    if (log.type !== 'In') return;
    const logDate = new Date(log.time);
    if (logDate.getFullYear() === currentYear && logDate.getMonth() === currentMonth) {
      const dayNum = logDate.getDate();
      if (dailyCounts[dayNum]) {
        dailyCounts[dayNum].Total++;
        if (log.status === 'Late') {
          dailyCounts[dayNum].Late++;
        } else {
          dailyCounts[dayNum].OnTime++;
        }
      }
    }
  });

  const monthlyDailyChartData = Array.from({ length: daysInMonth }, (_, i) => {
    const dNum = i + 1;
    return {
      day: `${dNum}`,
      'On Time': dailyCounts[dNum].OnTime,
      'Late': dailyCounts[dNum].Late,
      'Total Clock-ins': dailyCounts[dNum].Total,
    };
  });

  // Filtering Logs for search table
  const filteredLogs = logs.filter(log => {
    const matchesSearch = log.staff.toLowerCase().includes(searchTerm.toLowerCase()) || 
                          getDepartment(log.staff).toLowerCase().includes(searchTerm.toLowerCase());
    const matchesStatus = statusFilter === 'All' || log.status === statusFilter;
    const matchesType = typeFilter === 'All' || log.type === typeFilter;
    
    let matchesDate = true;
    if (startDate || endDate) {
      const logDate = new Date(log.time).toISOString().split('T')[0];
      if (startDate && endDate) {
        matchesDate = logDate >= startDate && logDate <= endDate;
      } else if (startDate) {
        matchesDate = logDate >= startDate;
      } else if (endDate) {
        matchesDate = logDate <= endDate;
      }
    }

    return matchesSearch && matchesStatus && matchesType && matchesDate;
  });

  // Calculate Monthly Report Data
  const getMonthlyReportData = () => {
    const startOfMonth = new Date(reportYear, reportMonth, 1);
    const endOfMonth = new Date(reportYear, reportMonth + 1, 0, 23, 59, 59);

    const monthlyLogs = logs.filter(log => {
      const logDate = new Date(log.time);
      return logDate >= startOfMonth && logDate <= endOfMonth;
    });

    const monthlyIn = monthlyLogs.filter(l => l.type === 'In');
    const monthlyOut = monthlyLogs.filter(l => l.type === 'Out');
    const monthlyLate = monthlyIn.filter(l => l.status === 'Late');
    const monthlyOnTime = monthlyIn.filter(l => l.status === 'On Time');
    
    const punctualityRate = monthlyIn.length > 0 
      ? Math.round((monthlyOnTime.length / monthlyIn.length) * 100) 
      : 100;

    const totalExcuses = monthlyLate.filter(l => l.reason).length;
    const approvedExcuses = monthlyLate.filter(l => l.latenessApproval === 'Approved').length;
    const deniedExcuses = monthlyLate.filter(l => l.latenessApproval === 'Denied').length;
    const pendingExcuses = monthlyLate.filter(l => l.latenessApproval === 'Pending').length;

    // Department Performance calculations
    const deptAnalysis: { [key: string]: { total: number; onTime: number; late: number; punctuality: number } } = {};
    employees.forEach(emp => {
      const dept = emp.role || 'General Staff';
      if (!deptAnalysis[dept]) {
        deptAnalysis[dept] = { total: 0, onTime: 0, late: 0, punctuality: 100 };
      }
    });

    monthlyIn.forEach(log => {
      const dept = getDepartment(log.staff);
      if (!deptAnalysis[dept]) {
        deptAnalysis[dept] = { total: 0, onTime: 0, late: 0, punctuality: 100 };
      }
      deptAnalysis[dept].total++;
      if (log.status === 'Late') {
        deptAnalysis[dept].late++;
      } else {
        deptAnalysis[dept].onTime++;
      }
    });

    Object.keys(deptAnalysis).forEach(dept => {
      const stats = deptAnalysis[dept];
      if (stats.total > 0) {
        stats.punctuality = Math.round((stats.onTime / stats.total) * 100);
      } else {
        stats.punctuality = 100; // Perfect by default if no checkins
      }
    });

    // Employee Monthly Summaries including hours worked and late entries
    const employeeSummaries = employees.map(emp => {
      const empLogs = monthlyLogs
        .filter(l => l.staff === emp.name)
        .sort((a, b) => new Date(a.time).getTime() - new Date(b.time).getTime());

      let totalWorkedMs = 0;
      let currentInTime: number | null = null;

      empLogs.forEach(log => {
        if (log.type === 'In') {
          currentInTime = new Date(log.time).getTime();
        } else if (log.type === 'Out') {
          if (currentInTime !== null) {
            const durationMs = new Date(log.time).getTime() - currentInTime;
            if (durationMs > 0) {
              totalWorkedMs += durationMs;
            }
            currentInTime = null;
          }
        }
      });

      const totalHoursWorked = parseFloat((totalWorkedMs / (1000 * 60 * 60)).toFixed(2));
      const empIn = monthlyIn.filter(l => l.staff === emp.name);
      const empLate = empIn.filter(l => l.status === 'Late');

      return {
        name: emp.name,
        department: emp.role || 'General Staff',
        totalCheckins: empIn.length,
        lateCount: empLate.length,
        totalHoursWorked,
        punctuality: empIn.length > 0 ? Math.round(((empIn.length - empLate.length) / empIn.length) * 100) : 100
      };
    });

    // Top late offenders
    const employeeOffenders = employeeSummaries
      .filter(e => e.totalCheckins > 0)
      .sort((a, b) => b.lateCount - a.lateCount);

    return {
      monthlyLogs,
      monthlyIn,
      monthlyOut,
      monthlyLate,
      monthlyOnTime,
      punctualityRate,
      totalExcuses,
      approvedExcuses,
      deniedExcuses,
      pendingExcuses,
      deptAnalysis,
      employeeOffenders,
      employeeSummaries
    };
  };

  const reportData = getMonthlyReportData();

  const generateMailtoLink = () => {
    const todayStr = new Date().toLocaleDateString('en-US', { day: 'numeric', month: 'short', year: 'numeric' });
    
    // Calculate today's logs
    const todayISO = new Date().toISOString().split('T')[0];
    const todayLogs = logs.filter(log => {
      const logDate = new Date(log.time).toISOString().split('T')[0];
      return logDate === todayISO;
    });

    const todayIns = todayLogs.filter(log => log.type === 'In');
    const todayLates = todayIns.filter(log => log.status === 'Late');
    const todayOnTime = todayIns.filter(log => log.status === 'On Time');
    
    let reportBody = `DEAR EXECUTIVE TEAM,

PLEASE FIND BELOW THE DAILY ATTENDANCE SUMMARY REPORT FOR ${todayStr.toUpperCase()}:

=== DAILY KEY METRICS ===
• Total Transactions: ${todayLogs.length}
• Total Clock-Ins: ${todayIns.length}
• On-Time Arrivals: ${todayOnTime.length}
• Late Arrivals: ${todayLates.length}
• Punctuality Rate: ${todayIns.length > 0 ? Math.round((todayOnTime.length / todayIns.length) * 100) : 100}%

=== LATE ARRIVALS & REASONS ===
${todayLates.length > 0 
  ? todayLates.map((log, index) => `${index + 1}. ${log.staff} (${getDepartment(log.staff)}) - Late-in at ${new Date(log.time).toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'})}${log.reason ? ` | Reason: "${log.reason}"` : ''}`).join('\n')
  : '• No late entries recorded today. Excellent punctuality!'}

=== TODAY'S COMPLETE REGISTER ===
${todayLogs.length > 0 
  ? todayLogs.map((log, index) => `• [${new Date(log.time).toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'})}] ${log.staff} - ${log.type === 'In' ? 'Clock In' : 'Clock Out'} (${log.status})`).join('\n')
  : '• No attendance logs registered today.'}

=== INDIVIDUAL WORK HOURS SUMMARIES ===
${reportData.employeeSummaries.filter(emp => emp.totalHoursWorked > 0).length > 0
  ? reportData.employeeSummaries.filter(emp => emp.totalHoursWorked > 0).map(emp => `• ${emp.name} (${emp.department}): ${emp.totalHoursWorked.toFixed(2)} hrs worked`).join('\n')
  : '• No hours recorded for the active period.'}

--------------------------------------------------
This report was compiled and dispatched from the CMRG Attendance Hub.
To view and manage resolution requests, please log into the Admin Dashboard at:
${window.location.origin}
`;

    const subject = `[CMRG HR] Attendance Summary Report - ${todayStr}`;
    return `mailto:${encodeURIComponent(reportEmailAddress)}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(reportBody)}`;
  };

  // --- Real email dispatch (backend SMTP) + offline-first sync ---
  const syncNow = async () => {
    if (typeof navigator !== 'undefined' && !navigator.onLine) return;
    try {
      await fetch('/api/sync', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          employees,
          logs,
          settings: { email: reportEmailAddress, autoReport: isEmailReportEnabled },
        }),
      });
    } catch {
      /* offline — will retry on next interval / when back online */
    }
  };

  useEffect(() => {
    syncNow();
    const id = setInterval(syncNow, 5 * 60 * 1000);
    window.addEventListener('online', syncNow);
    return () => {
      clearInterval(id);
      window.removeEventListener('online', syncNow);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [employees, logs, reportEmailAddress, isEmailReportEnabled]);

  const handleSendReport = async () => {
    if (!reportEmailAddress) {
      alert('❌ Please set the recipient email address first.');
      return;
    }
    const dateStr = dailySummary.date.toLocaleDateString([], { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
    const subject = `[CMRG HR] Attendance Summary — ${dateStr}`;
    const lines = dailySummary.records.map((r) => {
      const inT = r.clockIn ? new Date(r.clockIn.time).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : '-';
      const outT = r.clockOut ? new Date(r.clockOut.time).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : '-';
      return `- ${r.employee.name} (${r.employee.role || 'General Staff'}): In ${inT} / Out ${outT} — ${r.status}`;
    });
    const text =
      `CMRG Daily Attendance Summary (${dateStr})\n\n` +
      `Present: ${dailySummary.present}\nLate: ${dailySummary.late}\nAbsent: ${dailySummary.absent}\nClocked Out: ${dailySummary.clockedOut}\n\n` +
      lines.join('\n');
    const html = `
      <div style="font-family:Arial,sans-serif;max-width:600px;margin:auto;padding:24px;color:#0f172a">
        <h1 style="margin:0 0 4px">${appName} — Daily Attendance</h1>
        <p style="color:#64748b;margin-top:0">${dateStr}</p>
        <div style="display:flex;gap:12px;margin:16px 0;flex-wrap:wrap">
          <div style="background:#ecfdf5;color:#059669;padding:10px 16px;border-radius:10px;font-weight:700">Present: ${dailySummary.present}</div>
          <div style="background:#fffbeb;color:#d97706;padding:10px 16px;border-radius:10px;font-weight:700">Late: ${dailySummary.late}</div>
          <div style="background:#fef2f2;color:#dc2626;padding:10px 16px;border-radius:10px;font-weight:700">Absent: ${dailySummary.absent}</div>
          <div style="background:#f1f5f9;color:#334155;padding:10px 16px;border-radius:10px;font-weight:700">Clocked Out: ${dailySummary.clockedOut}</div>
        </div>
        <pre style="background:#f8fafc;border:1px solid #e2e8f0;border-radius:12px;padding:16px;font-size:13px;white-space:pre-wrap">${lines.join('\n')}</pre>
      </div>`;
    try {
      const res = await fetch('/api/send-report', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ to: reportEmailAddress, subject, text, html }),
      });
      const data = await res.json();
      if (data.ok) {
        const now = new Date().toLocaleString();
        setLastEmailSentDate(now);
        localStorage.setItem('cmrg_last_email_sent_date', now);
        alert(`✅ Report emailed successfully to ${reportEmailAddress}.`);
      } else {
        alert('❌ Could not send email: ' + (data.error || 'Unknown server error'));
      }
    } catch (e) {
      alert('❌ Network error sending report: ' + (e instanceof Error ? e.message : String(e)) +
        '\n\nEnsure the app is running through the server (npm start) with SMTP configured.');
    }
  };

  const handleDownloadMonthlyReport = () => {
    const monthName = new Date(reportYear, reportMonth).toLocaleString('default', { month: 'long' });
    const headers = ['Metric', 'Value'];
    const summaryRows = [
      ['Report Period', `${monthName} ${reportYear}`],
      ['Total Registered Staff Active', employees.length.toString()],
      ['Total Logs Registered', reportData.monthlyLogs.length.toString()],
      ['Total Clock Ins', reportData.monthlyIn.length.toString()],
      ['On-Time Arrivals', reportData.monthlyOnTime.length.toString()],
      ['Late Arrivals', reportData.monthlyLate.length.toString()],
      ['Monthly Punctuality Rate', `${reportData.punctualityRate}%`],
      ['Total Excuse Submissions', reportData.totalExcuses.toString()],
      ['Approved Excuses', reportData.approvedExcuses.toString()],
      ['Denied Excuses', reportData.deniedExcuses.toString()],
      ['Pending Excuse Reviews', reportData.pendingExcuses.toString()],
    ];

    let csvContent = "data:text/csv;charset=utf-8,";
    csvContent += "=== EXECUTIVE ATTENDANCE SUMMARY ===\n";
    csvContent += summaryRows.map(r => r.map(v => `"${v}"`).join(',')).join('\n') + "\n\n";

    csvContent += "=== DEPARTMENT PERFORMANCE ===\n";
    csvContent += "Department,Total Check-ins,On-Time,Late,Punctuality Rate\n";
    Object.entries(reportData.deptAnalysis).forEach(([dept, s]) => {
      csvContent += `"${dept}",${s.total},${s.onTime},${s.late},${s.punctuality}%\n`;
    });

    csvContent += "\n=== STAFF ATTENDANCE SUMMARY & HOURS ===\n";
    csvContent += "Staff Name,Department,Total Clock-ins,Late Arrivals,Total Hours Worked,Punctuality Score\n";
    reportData.employeeSummaries.forEach(emp => {
      csvContent += `"${emp.name}","${emp.department}",${emp.totalCheckins},${emp.lateCount},${emp.totalHoursWorked.toFixed(2)},${emp.punctuality}%\n`;
    });

    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", `CMRG_HR_Monthly_Report_${monthName}_${reportYear}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const monthsList = [
    'January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December'
  ];

  // Security Gate UI
  if (!isAdminAuthenticated) {
    return (
      <div className="w-full max-w-md mx-auto my-12">
        <div className="text-center mb-8">
          <div className="inline-flex items-center gap-2 px-3 py-1 bg-slate-100 border border-slate-200 rounded-full text-slate-700 text-xs font-semibold mb-3">
            <Lock className="w-3.5 h-3.5" />
            <span>Secure Admin Gate</span>
          </div>
          <h1 className="text-3xl font-bold tracking-tight text-slate-950">
            {appName} <span className="text-red-600">Admin</span>
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            Access to registers, staff records, and late justification approvals.
          </p>
        </div>

        <div className="bg-white rounded-2xl border border-slate-100 shadow-xl shadow-slate-100/50 p-6 space-y-5">
          <div className="text-center space-y-1">
            <div className="mx-auto w-12 h-12 rounded-full bg-red-50 text-red-600 flex items-center justify-center mb-1">
              <ShieldAlert className="w-6 h-6" />
            </div>
            <h2 className="text-lg font-bold text-slate-800">Executive Authorization</h2>
            <p className="text-xs text-slate-400">
              Select your name and enter your security PIN to access the HR suite.
            </p>
          </div>

          <form onSubmit={handleAdminLogin} className="space-y-4">
            <div className="space-y-1">
              <label className="block text-xs font-semibold text-slate-600">Select Executive Name</label>
              <select
                value={adminName}
                onChange={(e) => setAdminName(e.target.value)}
                className="w-full py-2.5 px-3 bg-slate-50 border border-slate-200 rounded-xl font-medium text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-red-500/20 focus:border-red-600 transition"
              >
                <option value="">-- Choose Administrator Name --</option>
                {superAdmins.map((name) => (
                  <option key={name} value={name}>{name}</option>
                ))}
              </select>
            </div>

            <div className="space-y-1">
              <div className="flex justify-between items-center">
                <label className="block text-xs font-semibold text-slate-600">Personal Security PIN</label>
                <span className="text-[10px] bg-red-50 text-red-700 px-2 py-0.5 rounded font-mono font-semibold">
                  Master PIN: 8888
                </span>
              </div>
              <input
                type="password"
                placeholder="••••"
                value={adminPin}
                onChange={(e) => setAdminPin(e.target.value)}
                className="w-full py-3 px-4 text-center tracking-[0.5em] bg-slate-50 border border-slate-200 rounded-xl font-mono text-lg font-bold focus:outline-none focus:ring-2 focus:ring-red-500/20 focus:border-red-600 transition"
              />
            </div>

            {loginError && (
              <p className="text-xs font-medium text-red-600 text-center">{loginError}</p>
            )}

            <button
              type="submit"
              className="w-full bg-red-600 hover:bg-red-700 text-white font-semibold py-3 rounded-xl text-sm transition shadow-md cursor-pointer"
            >
              Verify Credentials & Unlock
            </button>
          </form>

          <div className="pt-3 border-t border-slate-100 flex justify-center">
            <button
              type="button"
              onClick={onNavigateBack}
              className="text-xs font-semibold text-slate-500 hover:text-slate-800 transition inline-flex items-center gap-1 cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Back to Employee Portal</span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="w-full max-w-7xl mx-auto space-y-6">
      
      {/* Header Bar */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-4 border-b border-slate-100">
        <div>
          <button
            type="button"
            onClick={onNavigateBack}
            className="text-xs text-slate-500 hover:text-slate-800 transition inline-flex items-center gap-1.5 font-semibold mb-2 cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Go Back to Clock Portal</span>
          </button>
          <div className="flex items-center gap-2">
            <h1 className="text-3xl font-extrabold tracking-tight text-slate-900">
              Admin <span className="text-red-600 font-bold">Control Panel</span>
            </h1>
            <span className="bg-green-100 text-green-800 text-[10px] font-bold px-2 py-0.5 rounded-full uppercase tracking-wider">
              System Live
            </span>
          </div>
          <p className="text-sm text-slate-500 mt-0.5">
            Manage attendance journals, approve/deny late-in logs, maintain the staff directory, and generate monthly reports.
          </p>
        </div>

        {/* Global actions */}
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setShowAddStaffModal(true)}
            className="inline-flex items-center gap-1.5 bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold px-4 py-2.5 rounded-xl transition cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Add New Staff</span>
          </button>
          <button
            type="button"
            onClick={handleExportCSV}
            disabled={logs.length === 0}
            className="inline-flex items-center gap-1.5 bg-red-600 hover:bg-red-700 disabled:opacity-50 text-white text-xs font-bold px-4 py-2.5 rounded-xl transition cursor-pointer"
            title="Download CSV of all historical registers"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Export All Logs</span>
          </button>
          <button
            type="button"
            onClick={onResetLogs}
            className="inline-flex items-center gap-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold px-4 py-2.5 rounded-xl transition cursor-pointer"
            title="Seeded mock database logs will replace current storage"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reset Database</span>
          </button>
          <button
            type="button"
            onClick={onClearLogs}
            className="inline-flex items-center gap-1.5 bg-red-50 hover:bg-red-100 text-red-600 text-xs font-bold px-4 py-2.5 rounded-xl transition cursor-pointer"
            title="Deletes all system attendance logs"
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>Wipe Logs</span>
          </button>
        </div>
      </div>

      {/* Segment Navigation Tabs */}
      <div className="flex flex-wrap items-center gap-1 border-b border-slate-200 pb-px">
        <button
          type="button"
          onClick={() => setActiveTab('analytics')}
          className={`px-4 py-2.5 text-xs font-bold border-b-2 transition cursor-pointer flex items-center gap-2 ${
            activeTab === 'analytics'
              ? 'border-red-600 text-red-600'
              : 'border-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          <TrendingUp className="w-4 h-4" />
          <span>Analytics Overview</span>
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('logs')}
          className={`px-4 py-2.5 text-xs font-bold border-b-2 transition cursor-pointer flex items-center gap-2 ${
            activeTab === 'logs'
              ? 'border-red-600 text-red-600'
              : 'border-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          <FileText className="w-4 h-4" />
          <span>Attendance Registers ({filteredLogs.length})</span>
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('resolution')}
          className={`px-4 py-2.5 text-xs font-bold border-b-2 transition cursor-pointer flex items-center gap-2 ${
            activeTab === 'resolution'
              ? 'border-red-600 text-red-600'
              : 'border-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          <Clock className="w-4 h-4" />
          <span>Lateness Review Inbox</span>
          {pendingJustifications.length > 0 && (
            <span className="bg-red-600 text-white text-[10px] font-extrabold px-2 py-0.5 rounded-full">
              {pendingJustifications.length}
            </span>
          )}
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('staff')}
          className={`px-4 py-2.5 text-xs font-bold border-b-2 transition cursor-pointer flex items-center gap-2 ${
            activeTab === 'staff'
              ? 'border-red-600 text-red-600'
              : 'border-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          <Users className="w-4 h-4" />
          <span>Staff Directory ({employees.length})</span>
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('monthly_report')}
          className={`px-4 py-2.5 text-xs font-bold border-b-2 transition cursor-pointer flex items-center gap-2 ${
            activeTab === 'monthly_report'
              ? 'border-red-600 text-red-600'
              : 'border-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          <Calendar className="w-4 h-4" />
          <span>Monthly Executive Report</span>
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('settings')}
          className={`px-4 py-2.5 text-xs font-bold border-b-2 transition cursor-pointer flex items-center gap-2 ${
            activeTab === 'settings'
              ? 'border-red-600 text-red-600'
              : 'border-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          <Settings className="w-4 h-4" />
          <span>System Settings</span>
        </button>
      </div>

      {/* Tab Panels */}
      <div className="space-y-6">

        {/* 1. ANALYTICS PANEL */}
        {activeTab === 'analytics' && (
          <div className="space-y-6">
            
            {/* Resolution notification banner */}
            {pendingJustifications.length > 0 && (
              <div className="bg-red-50 border border-red-100 rounded-2xl p-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
                <div className="flex gap-2.5">
                  <ShieldAlert className="w-5 h-5 text-red-600 shrink-0 mt-0.5" />
                  <div>
                    <h3 className="text-xs font-bold text-red-950">Action Needed: Pending Lateness Justifications</h3>
                    <p className="text-[11px] text-red-600 mt-0.5">
                      There are currently <strong>{pendingJustifications.length}</strong> late-arrival excuses awaiting review and official approval.
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setActiveTab('resolution')}
                  className="bg-red-600 hover:bg-red-700 text-white text-[11px] font-bold px-3 py-1.5 rounded-lg transition shrink-0 cursor-pointer"
                >
                  Go to Resolution Inbox →
                </button>
              </div>
            )}

            {/* Daily Present / Late / Absent Summary */}
            <div className="bg-white rounded-2xl border border-slate-100 shadow-sm p-5">
              <div className="flex items-center justify-between mb-4">
                <div>
                  <h2 className="text-sm font-bold text-slate-800">Today's Attendance Summary</h2>
                  <p className="text-[10px] text-slate-400">
                    {dailySummary.date.toLocaleDateString([], { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}
                  </p>
                </div>
                <span className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider">
                  {dailySummary.totalStaff} Staff
                </span>
                <button
                  type="button"
                  onClick={handlePrintDailyPDF}
                  className="inline-flex items-center gap-1.5 bg-slate-900 hover:bg-slate-800 text-white text-[10px] font-bold px-3 py-1.5 rounded-lg transition cursor-pointer"
                  title="Print or save this summary as a PDF"
                >
                  <FileText className="w-3.5 h-3.5" />
                  <span>PDF</span>
                </button>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="rounded-xl bg-emerald-50 border border-emerald-100 p-3 text-center">
                  <div className="text-2xl font-black text-emerald-700 leading-none">{dailySummary.present}</div>
                  <div className="text-[10px] font-bold text-emerald-600 uppercase tracking-wide mt-1">Present</div>
                </div>
                <div className="rounded-xl bg-amber-50 border border-amber-100 p-3 text-center">
                  <div className="text-2xl font-black text-amber-600 leading-none">{dailySummary.late}</div>
                  <div className="text-[10px] font-bold text-amber-600 uppercase tracking-wide mt-1">Late</div>
                </div>
                <div className="rounded-xl bg-red-50 border border-red-100 p-3 text-center">
                  <div className="text-2xl font-black text-red-600 leading-none">{dailySummary.absent}</div>
                  <div className="text-[10px] font-bold text-red-600 uppercase tracking-wide mt-1">Absent</div>
                </div>
                <div className="rounded-xl bg-slate-50 border border-slate-100 p-3 text-center">
                  <div className="text-2xl font-black text-slate-700 leading-none">{dailySummary.clockedOut}</div>
                  <div className="text-[10px] font-bold text-slate-500 uppercase tracking-wide mt-1">Clocked Out</div>
                </div>
              </div>
            </div>

            {/* Stats Summary Cards Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {/* Total Attendance Logs */}
              <div className="bg-white p-5 rounded-2xl border border-slate-100 shadow-sm flex items-center justify-between">
                <div>
                  <span className="text-xs font-semibold text-slate-400 block">Total Logs Registered</span>
                  <span className="text-2xl font-black text-slate-900 mt-1 block">{logs.length}</span>
                  <span className="text-[10px] text-slate-500 mt-1 block font-medium">{totalIn} Ins • {totalOut} Outs</span>
                </div>
                <div className="w-12 h-12 rounded-xl bg-slate-100 text-slate-600 flex items-center justify-center">
                  <Calendar className="w-6 h-6" />
                </div>
              </div>

              {/* On Time In percentage */}
              <div className="bg-white p-5 rounded-2xl border border-slate-100 shadow-sm flex items-center justify-between">
                <div>
                  <span className="text-xs font-semibold text-slate-400 block">On Time Arrivals</span>
                  <span className="text-2xl font-black text-emerald-600 mt-1 block">{onTimeCount}</span>
                  <span className="text-[10px] text-emerald-600 mt-1 block font-semibold">
                    {totalIn > 0 ? `${Math.round((onTimeCount / totalIn) * 100)}%` : '0%'} on-schedule rate
                  </span>
                </div>
                <div className="w-12 h-12 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
                  <UserCheck className="w-6 h-6" />
                </div>
              </div>

              {/* Lateness Statistics */}
              <div className="bg-white p-5 rounded-2xl border border-slate-100 shadow-sm flex items-center justify-between">
                <div>
                  <span className="text-xs font-semibold text-slate-400 block">Lateness Flags</span>
                  <span className="text-2xl font-black text-red-600 mt-1 block">{lateCount}</span>
                  <span className="text-[10px] text-red-500 mt-1 block font-semibold">
                    {latenessRate}% employee lateness rate
                  </span>
                </div>
                <div className="w-12 h-12 rounded-xl bg-red-50 text-red-600 flex items-center justify-center">
                  <Clock className="w-6 h-6" />
                </div>
              </div>

              {/* Staff Size */}
              <div className="bg-white p-5 rounded-2xl border border-slate-100 shadow-sm flex items-center justify-between">
                <div>
                  <span className="text-xs font-semibold text-slate-400 block">Active Registry</span>
                  <span className="text-2xl font-black text-slate-900 mt-1 block">{employees.length}</span>
                  <span className="text-[10px] text-slate-500 mt-1 block font-medium">Registered staff employees</span>
                </div>
                <div className="w-12 h-12 rounded-xl bg-slate-100 text-slate-600 flex items-center justify-center">
                  <Users className="w-6 h-6" />
                </div>
              </div>
            </div>

            {/* Visual Charts section */}
            {logs.length > 0 ? (
              <div className="space-y-6">
                <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                  {/* Main activity area/line chart */}
                  <div className="bg-white p-5 rounded-2xl border border-slate-100 shadow-sm lg:col-span-2 space-y-4">
                    <div>
                      <h2 className="text-base font-bold text-slate-800">Peak Attendance Hours</h2>
                      <p className="text-xs text-slate-400">Distribution of clock registers across business hours (06:00 to 18:00)</p>
                    </div>
                    <div className="h-64">
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart data={hourlyChartData}>
                          <XAxis dataKey="hour" stroke="#94a3b8" fontSize={11} tickLine={false} />
                          <YAxis stroke="#94a3b8" fontSize={11} tickLine={false} allowDecimals={false} />
                          <Tooltip contentStyle={{ borderRadius: '12px', borderColor: '#f1f5f9' }} />
                          <Legend wrapperStyle={{ fontSize: '11px' }} />
                          <Bar dataKey="On Time" fill="#10b981" radius={[4, 4, 0, 0]} stackId="a" />
                          <Bar dataKey="Late" fill="#ef4444" radius={[4, 4, 0, 0]} stackId="a" />
                          <Bar dataKey="Clock Out" fill="#475569" radius={[4, 4, 0, 0]} stackId="a" />
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                  </div>

                  {/* Breakdown Pie Chart */}
                  <div className="bg-white p-5 rounded-2xl border border-slate-100 shadow-sm space-y-4">
                    <div>
                      <h2 className="text-base font-bold text-slate-800">Status Ratio Breakdown</h2>
                      <p className="text-xs text-slate-400">Relative share of total logs registered</p>
                    </div>
                    <div className="h-64 flex flex-col items-center justify-center">
                      {statusPieData.length > 0 ? (
                        <div className="w-full h-full relative">
                          <ResponsiveContainer width="100%" height="90%">
                            <PieChart>
                              <Pie
                                data={statusPieData}
                                cx="50%"
                                cy="50%"
                                innerRadius={60}
                                outerRadius={80}
                                paddingAngle={5}
                                dataKey="value"
                              >
                                {statusPieData.map((entry, index) => (
                                  <Cell key={`cell-${index}`} fill={entry.color} />
                                ))}
                              </Pie>
                              <Tooltip formatter={(value) => [`${value} logs`, 'Volume']} />
                            </PieChart>
                          </ResponsiveContainer>
                          {/* Legend below the donut */}
                          <div className="absolute bottom-0 inset-x-0 flex justify-center gap-4 text-xs font-semibold">
                            {statusPieData.map((item) => (
                              <span key={item.name} className="inline-flex items-center gap-1.5">
                                <span className="w-3 h-3 rounded-full" style={{ backgroundColor: item.color }} />
                                <span className="text-slate-600">{item.name}</span>
                              </span>
                            ))}
                          </div>
                        </div>
                      ) : (
                        <p className="text-xs text-slate-400">No chart details</p>
                      )}
                    </div>
                  </div>
                </div>

                {/* Weekly Clock-in trends section */}
                <div className="bg-white p-5 rounded-2xl border border-slate-100 shadow-sm space-y-4">
                  <div className="flex flex-col md:flex-row md:items-center justify-between gap-2">
                    <div>
                      <h2 className="text-base font-bold text-slate-800">Weekly Clock-in Trends</h2>
                      <p className="text-xs text-slate-400">Total volume of clock-ins per day for the current work week (Monday to Sunday)</p>
                    </div>
                    <div className="inline-flex items-center gap-2 px-3 py-1 bg-slate-50 border border-slate-100 rounded-full text-[10px] font-bold text-slate-500 font-mono">
                      Week starting: {startOfWeek.toLocaleDateString([], { month: 'short', day: 'numeric', year: 'numeric' })}
                    </div>
                  </div>
                  <div className="h-64">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={weeklyChartData}>
                        <XAxis dataKey="day" stroke="#94a3b8" fontSize={11} tickLine={false} />
                        <YAxis stroke="#94a3b8" fontSize={11} tickLine={false} allowDecimals={false} />
                        <Tooltip contentStyle={{ borderRadius: '12px', borderColor: '#f1f5f9' }} />
                        <Legend wrapperStyle={{ fontSize: '11px' }} />
                        <Bar dataKey="On Time" fill="#10b981" radius={[4, 4, 0, 0]} stackId="a" />
                        <Bar dataKey="Late" fill="#ef4444" radius={[4, 4, 0, 0]} stackId="a" />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </div>

                {/* Monthly Clock-in Volume Trend */}
                <div className="bg-white p-5 rounded-2xl border border-slate-100 shadow-sm space-y-4">
                  <div className="flex flex-col md:flex-row md:items-center justify-between gap-2">
                    <div>
                      <h2 className="text-base font-bold text-slate-800">Monthly Attendance Volume Trend</h2>
                      <p className="text-xs text-slate-400">Daily volume of staff clock-ins for the entire current month of {currentMonthName} {currentYear}</p>
                    </div>
                    <div className="inline-flex items-center gap-2 px-3 py-1 bg-slate-50 border border-slate-100 rounded-full text-[10px] font-bold text-slate-500 font-mono">
                      Month of: {currentMonthName}
                    </div>
                  </div>
                  <div className="h-64">
                    <ResponsiveContainer width="100%" height="100%">
                      <AreaChart data={monthlyDailyChartData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                        <defs>
                          <linearGradient id="colorOnTime" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="5%" stopColor="#10b981" stopOpacity={0.2}/>
                            <stop offset="95%" stopColor="#10b981" stopOpacity={0}/>
                          </linearGradient>
                          <linearGradient id="colorLate" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="5%" stopColor="#ef4444" stopOpacity={0.2}/>
                            <stop offset="95%" stopColor="#ef4444" stopOpacity={0}/>
                          </linearGradient>
                        </defs>
                        <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                        <XAxis dataKey="day" stroke="#94a3b8" fontSize={11} tickLine={false} />
                        <YAxis stroke="#94a3b8" fontSize={11} tickLine={false} allowDecimals={false} />
                        <Tooltip contentStyle={{ borderRadius: '12px', borderColor: '#f1f5f9' }} />
                        <Legend wrapperStyle={{ fontSize: '11px' }} />
                        <Area type="monotone" dataKey="On Time" stroke="#10b981" strokeWidth={2} fillOpacity={1} fill="url(#colorOnTime)" />
                        <Area type="monotone" dataKey="Late" stroke="#ef4444" strokeWidth={2} fillOpacity={1} fill="url(#colorLate)" />
                      </AreaChart>
                    </ResponsiveContainer>
                  </div>
                </div>
              </div>
            ) : (
              <div className="bg-slate-50 border border-slate-100 rounded-2xl p-8 text-center max-w-lg mx-auto">
                <AlertCircle className="w-8 h-8 text-slate-400 mx-auto mb-2" />
                <h3 className="font-bold text-slate-800">No Data Registered Yet</h3>
                <p className="text-xs text-slate-500 mt-1 leading-relaxed">
                  There are currently no attendance transactions. Clock in a few staff members on the portal page to see visual reporting charts here.
                </p>
              </div>
            )}
          </div>
        )}

        {/* 2. ATTENDANCE LOGS PANEL */}
        {activeTab === 'logs' && (
          <div className="space-y-4">
            
            {/* Table Filters Ribbon */}
            <div className="bg-white rounded-2xl border border-slate-100 shadow-sm p-4 flex flex-col xl:flex-row items-stretch xl:items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2">
                <div className="relative">
                  <span className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-400">
                    <Search className="w-3.5 h-3.5" />
                  </span>
                  <input
                    type="text"
                    placeholder="Search staff or dept..."
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    className="pl-8 pr-3 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-xs font-semibold focus:outline-none focus:ring-1 focus:ring-red-500 focus:border-red-600 w-48 transition"
                  />
                </div>

                {/* Status Filter */}
                <div className="flex items-center gap-1">
                  <Filter className="w-3 h-3 text-slate-400" />
                  <select
                    value={statusFilter}
                    onChange={(e) => setStatusFilter(e.target.value as any)}
                    className="bg-slate-50 border border-slate-200 text-slate-700 rounded-lg text-xs py-1.5 px-2 font-semibold focus:outline-none focus:ring-1 focus:ring-red-500"
                  >
                    <option value="All">All Statuses</option>
                    <option value="On Time">On Time</option>
                    <option value="Late">Late Only</option>
                    <option value="Normal">Normal Out</option>
                  </select>
                </div>

                {/* Type Filter */}
                <select
                  value={typeFilter}
                  onChange={(e) => setTypeFilter(e.target.value as any)}
                  className="bg-slate-50 border border-slate-200 text-slate-700 rounded-lg text-xs py-1.5 px-2 font-semibold focus:outline-none focus:ring-1 focus:ring-red-500"
                >
                  <option value="All">All Actions</option>
                  <option value="In">Clock In</option>
                  <option value="Out">Clock Out</option>
                </select>

                {/* Date range filter */}
                <div className="flex items-center gap-1 bg-slate-50/50 border border-slate-100 rounded-lg px-2 py-1">
                  <Calendar className="w-3.5 h-3.5 text-slate-400" />
                  <span className="text-[10px] text-slate-400 font-bold uppercase tracking-wider">From:</span>
                  <input
                    type="date"
                    value={startDate}
                    onChange={(e) => setStartDate(e.target.value)}
                    className="bg-transparent border-none text-slate-700 text-xs font-semibold focus:outline-none focus:ring-0 p-0"
                  />
                </div>

                <div className="flex items-center gap-1 bg-slate-50/50 border border-slate-100 rounded-lg px-2 py-1">
                  <span className="text-[10px] text-slate-400 font-bold uppercase tracking-wider">To:</span>
                  <input
                    type="date"
                    value={endDate}
                    onChange={(e) => setEndDate(e.target.value)}
                    className="bg-transparent border-none text-slate-700 text-xs font-semibold focus:outline-none focus:ring-0 p-0"
                  />
                </div>

                {(searchTerm || statusFilter !== 'All' || typeFilter !== 'All' || startDate || endDate) && (
                  <button
                    type="button"
                    onClick={() => {
                      setSearchTerm('');
                      setStatusFilter('All');
                      setTypeFilter('All');
                      setStartDate('');
                      setEndDate('');
                    }}
                    className="inline-flex items-center gap-1 text-[10px] bg-red-50 hover:bg-red-100 text-red-600 font-bold px-2 py-1 rounded-lg transition cursor-pointer"
                  >
                    <X className="w-3 h-3" /> Reset Filters
                  </button>
                )}
              </div>

              <div className="flex items-center gap-3 self-center whitespace-nowrap">
                <span className="text-xs text-slate-500 font-semibold">
                  Found <span className="text-slate-900 font-bold">{filteredLogs.length}</span> matching entries
                </span>
                <button
                  type="button"
                  onClick={handleExportFilteredLogsCSV}
                  disabled={filteredLogs.length === 0}
                  className="inline-flex items-center gap-1.5 bg-slate-900 hover:bg-slate-800 disabled:opacity-50 text-white text-xs font-bold px-3 py-1.5 rounded-xl transition cursor-pointer shadow-sm"
                  title="Download matching filtered logs as a CSV spreadsheet"
                >
                  <FileSpreadsheet className="w-3.5 h-3.5" />
                  <span>Export CSV</span>
                </button>
              </div>
            </div>

            {/* Database Table view */}
            <div className="bg-white rounded-2xl border border-slate-100 shadow-sm overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-slate-50/50 border-b border-slate-100 text-slate-400 text-[10px] font-bold tracking-wider uppercase">
                      <th className="py-3.5 px-6">Employee</th>
                      <th className="py-3.5 px-6">Timestamp</th>
                      <th className="py-3.5 px-6">Activity Action</th>
                      <th className="py-3.5 px-6">Status / Flag</th>
                      <th className="py-3.5 px-6">Device Fingerprint</th>
                      <th className="py-3.5 px-6">Justification / Review Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-50 text-xs">
                    {filteredLogs.length > 0 ? (
                      filteredLogs.map((log) => {
                        const dept = getDepartment(log.staff);
                        return (
                          <tr key={log.id} className="hover:bg-slate-50/40 transition">
                            <td className="py-4 px-6">
                              <div className="font-semibold text-slate-900">{log.staff}</div>
                              <div className="text-[10px] text-slate-400 font-medium mt-0.5">{dept}</div>
                            </td>
                            <td className="py-4 px-6 font-mono text-slate-500">
                              {new Date(log.time).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' })}
                            </td>
                            <td className="py-4 px-6">
                              <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wide ${
                                log.type === 'In' 
                                  ? 'bg-blue-50 text-blue-700' 
                                  : 'bg-slate-100 text-slate-700'
                              }`}>
                                {log.type === 'In' ? '🚪 Clock In' : '📤 Clock Out'}
                              </span>
                            </td>
                            <td className="py-4 px-6">
                              <span className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wide ${
                                log.status === 'On Time' 
                                  ? 'bg-green-50 text-green-700' 
                                  : log.status === 'Late' 
                                  ? 'bg-red-50 text-red-700'
                                  : 'bg-slate-100 text-slate-600'
                              }`}>
                                ● {log.status}
                              </span>
                            </td>
                            <td className="py-4 px-6 font-mono text-[10px] text-slate-500">
                              <span className="bg-slate-50 border border-slate-100 px-2 py-1 rounded block text-center" title={log.deviceId || 'System Seeded'}>
                                {log.deviceId ? log.deviceId.replace('DEVICE-', '') : 'SYSTEM-SEEDED'}
                              </span>
                            </td>
                            <td className="py-4 px-6 text-slate-600">
                              {log.status === 'Late' ? (
                                <div className="space-y-1 max-w-xs">
                                  {log.reason ? (
                                    <div className="flex items-start gap-1">
                                      <AlertCircle className="w-3.5 h-3.5 text-amber-500 shrink-0 mt-0.5" />
                                      <p className="text-[11px] text-slate-600 leading-tight">"{log.reason}"</p>
                                    </div>
                                  ) : (
                                    <p className="text-[11px] text-slate-400 italic">No justification submitted</p>
                                  )}
                                  
                                  {/* Approval Badge */}
                                  <div className="pt-1">
                                    {log.latenessApproval === 'Approved' ? (
                                      <span className="inline-flex items-center gap-1 text-[10px] bg-green-50 text-emerald-700 font-bold px-1.5 py-0.5 rounded border border-emerald-100">
                                        <Check className="w-3 h-3" /> Excused: {log.latenessApprovalNotes || 'Approved by HR'}
                                      </span>
                                    ) : log.latenessApproval === 'Denied' ? (
                                      <span className="inline-flex items-center gap-1 text-[10px] bg-red-50 text-red-700 font-bold px-1.5 py-0.5 rounded border border-red-100">
                                        <X className="w-3 h-3" /> Denied: {log.latenessApprovalNotes || 'Invalid excuse'}
                                      </span>
                                    ) : (
                                      <div className="flex items-center gap-2">
                                        <span className="inline-flex items-center gap-1 text-[10px] bg-amber-50 text-amber-800 font-bold px-1.5 py-0.5 rounded border border-amber-100">
                                          Review Pending
                                        </span>
                                        <button
                                          type="button"
                                          onClick={() => {
                                            setActiveTab('resolution');
                                            setResolvingLogId(log.id);
                                          }}
                                          className="text-[10px] text-red-600 hover:underline font-bold"
                                        >
                                          Resolve Now
                                        </button>
                                      </div>
                                    )}
                                  </div>
                                </div>
                              ) : (
                                <span className="text-slate-300">—</span>
                              )}
                            </td>
                          </tr>
                        );
                      })
                    ) : (
                      <tr>
                        <td colSpan={6} className="py-12 text-center text-slate-400">
                          No matching attendance registers match your active filters.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* 3. LATENESS RESOLUTION INBOX */}
        {activeTab === 'resolution' && (
          <div className="space-y-6">
            <div className="bg-white p-5 rounded-2xl border border-slate-100 shadow-sm">
              <h2 className="text-lg font-bold text-slate-900 flex items-center gap-2">
                <Clock className="w-5 h-5 text-red-600" />
                <span>Justification Review Inbox</span>
              </h2>
              <p className="text-xs text-slate-400 mt-0.5">
                Review late arrival justifications submitted by staff and mark them as Approved (excused absence/lateness) or Denied (unexcused lateness).
              </p>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              {/* Inbox Queue */}
              <div className="lg:col-span-2 space-y-4">
                <h3 className="text-xs font-bold text-slate-400 uppercase tracking-wider">
                  Pending Actions ({pendingJustifications.length})
                </h3>

                <AnimatePresence mode="popLayout">
                  {pendingJustifications.length > 0 ? (
                    pendingJustifications.map((log) => {
                      const dept = getDepartment(log.staff);
                      const isSelected = resolvingLogId === log.id;
                      return (
                        <motion.div
                          key={log.id}
                          layoutId={log.id}
                          className={`p-5 rounded-2xl border transition-all cursor-pointer ${
                            isSelected 
                              ? 'bg-red-50/40 border-red-200 shadow-sm' 
                              : 'bg-white border-slate-100 hover:border-slate-200 hover:shadow-sm'
                          }`}
                          onClick={() => {
                            setResolvingLogId(log.id);
                            setResolutionComment(log.latenessApprovalNotes || '');
                          }}
                        >
                          <div className="flex items-start justify-between gap-4">
                            <div>
                              <div className="flex items-center gap-2">
                                <span className="font-bold text-slate-950">{log.staff}</span>
                                <span className="text-[10px] bg-slate-100 text-slate-600 font-bold px-2 py-0.5 rounded-full">
                                  {dept}
                                </span>
                              </div>
                              <p className="text-[11px] text-slate-400 font-mono mt-1">
                                Late Clock-in at {new Date(log.time).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' })}
                              </p>
                            </div>

                            <span className="text-xs font-bold text-red-600 bg-red-50 px-2 py-0.5 rounded">
                              Late Arrival
                            </span>
                          </div>

                          <div className="mt-4 p-3.5 bg-slate-50 border border-slate-100 rounded-xl">
                            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wide block">Employee Justification Note</span>
                            <p className="text-xs text-slate-700 font-semibold mt-1 italic">
                              "{log.reason || 'No justification reason entered by staff.'}"
                            </p>
                          </div>

                          {isSelected && (
                            <div className="mt-4 pt-4 border-t border-red-100/50 space-y-3" onClick={(e) => e.stopPropagation()}>
                              <div className="space-y-1">
                                <label className="block text-[10px] font-bold text-red-900">Admin Resolution Notes (Internal Comment)</label>
                                <textarea
                                  placeholder="Provide optional details (e.g., 'Valid excuse - traffic confirmed' or 'Invalid - no proof submitted')"
                                  value={resolutionComment}
                                  onChange={(e) => setResolutionComment(e.target.value)}
                                  rows={2}
                                  className="w-full text-xs font-medium bg-white border border-slate-200 rounded-xl p-2.5 focus:outline-none focus:ring-2 focus:ring-red-500/10 focus:border-red-600 transition"
                                />
                              </div>

                              <div className="flex items-center justify-end gap-2">
                                <button
                                  type="button"
                                  onClick={() => setResolvingLogId(null)}
                                  className="px-3 py-1.5 border border-slate-200 text-[11px] font-bold rounded-lg hover:bg-slate-50 text-slate-600 transition cursor-pointer"
                                >
                                  Cancel Review
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleResolveLateness(log.id, 'Denied')}
                                  className="px-3 py-1.5 bg-red-100 hover:bg-red-200 text-red-700 text-[11px] font-bold rounded-lg transition inline-flex items-center gap-1 cursor-pointer"
                                >
                                  <X className="w-3.5 h-3.5" />
                                  <span>Deny Excuse</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleResolveLateness(log.id, 'Approved')}
                                  className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-bold rounded-lg transition inline-flex items-center gap-1 cursor-pointer"
                                >
                                  <Check className="w-3.5 h-3.5" />
                                  <span>Approve & Excuse</span>
                                </button>
                              </div>
                            </div>
                          )}

                          {!isSelected && (
                            <div className="mt-3 flex items-center justify-end">
                              <span className="text-[10px] text-red-600 hover:underline font-bold inline-flex items-center gap-0.5">
                                Click to resolve excuse <ChevronRight className="w-3 h-3" />
                              </span>
                            </div>
                          )}
                        </motion.div>
                      );
                    })
                  ) : (
                    <div className="bg-slate-50 border border-slate-100 rounded-2xl p-8 text-center">
                      <CheckCircle className="w-8 h-8 text-emerald-500 mx-auto mb-2" />
                      <h4 className="font-bold text-slate-800">Review Queue Cleared</h4>
                      <p className="text-xs text-slate-500 mt-0.5">
                        Excellent! There are no pending lateness justification excuses awaiting review.
                      </p>
                    </div>
                  )}
                </AnimatePresence>
              </div>

              {/* Resolved Logs Sidebar */}
              <div className="space-y-4">
                <h3 className="text-xs font-bold text-slate-400 uppercase tracking-wider">
                  Recently Audited ({resolvedJustifications.length})
                </h3>

                <div className="bg-white rounded-2xl border border-slate-100 shadow-sm p-4 divide-y divide-slate-50 max-h-[450px] overflow-y-auto">
                  {resolvedJustifications.length > 0 ? (
                    resolvedJustifications.slice(0, 10).map((log) => (
                      <div key={log.id} className="py-3 first:pt-0 last:pb-0 space-y-1.5">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-bold text-slate-900 text-xs truncate">{log.staff}</span>
                          <span className={`text-[9px] font-extrabold px-1.5 py-0.5 rounded inline-flex items-center gap-0.5 ${
                            log.latenessApproval === 'Approved'
                              ? 'bg-green-50 text-emerald-700'
                              : 'bg-red-50 text-red-700'
                          }`}>
                            {log.latenessApproval === 'Approved' ? <Check className="w-2.5 h-2.5" /> : <X className="w-2.5 h-2.5" />}
                            {log.latenessApproval}
                          </span>
                        </div>
                        <p className="text-[10px] text-slate-400 font-mono truncate">
                          Excuse: "{log.reason || 'None'}"
                        </p>
                        {log.latenessApprovalNotes && (
                          <div className="text-[10px] bg-slate-50 p-1.5 rounded font-medium text-slate-500">
                            Admin comment: {log.latenessApprovalNotes}
                          </div>
                        )}
                      </div>
                    ))
                  ) : (
                    <p className="text-xs text-slate-400 py-4 text-center">No resolved justifications yet.</p>
                  )}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* 4. STAFF DIRECTORY PANEL */}
        {activeTab === 'staff' && (
          <div className="space-y-4">
            
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white p-4 rounded-2xl border border-slate-100 shadow-sm">
              <div className="flex items-center gap-2">
                <Users className="w-5 h-5 text-red-600" />
                <h2 className="text-base font-bold text-slate-900">Registered Staff Directory</h2>
              </div>

              <button
                type="button"
                onClick={() => setShowAddStaffModal(true)}
                className="bg-slate-950 hover:bg-slate-850 text-white text-xs font-bold px-3 py-2 rounded-xl transition inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Register New Employee</span>
              </button>
            </div>

            {/* Bulk Upload panel */}
            <div className="bg-slate-50 rounded-2xl p-4 border border-slate-200/60 space-y-3">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-xs font-bold text-slate-800">Bulk Import Staff</h3>
                  <p className="text-[10px] text-slate-400">Add dozens of staff names instantly. Paste a list of names or drag in a CSV file.</p>
                </div>
                <span className="text-[10px] bg-red-50 text-red-700 px-2 py-0.5 rounded font-bold font-mono">Fast Tool</span>
              </div>
              
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {/* Text Paste Option */}
                <div className="bg-white p-3.5 rounded-xl border border-slate-100 shadow-sm space-y-2">
                  <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block">Option A: Paste Names List (One per line)</span>
                  <textarea
                    placeholder="Wusu Seyide&#10;Lanre Fasakin&#10;Titobi Pelumi Akintobi"
                    rows={3}
                    id="bulk_names_paste"
                    className="w-full p-2 bg-slate-50 border border-slate-200 rounded-lg text-xs font-mono focus:outline-none focus:border-red-500 focus:ring-1 focus:ring-red-500/20"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      const el = document.getElementById('bulk_names_paste') as HTMLTextAreaElement;
                      if (!el || !el.value.trim()) {
                        alert('⚠️ Please paste or type some names first.');
                        return;
                      }
                      const lines = el.value.split('\n').map(l => l.trim()).filter(l => l.length > 0);
                      let added = 0;
                      lines.forEach(name => {
                        if (!employees.some(e => e.name.toLowerCase() === name.toLowerCase())) {
                          onAddEmployee(name, 'General Staff', '1234');
                          added++;
                        }
                      });
                      alert(`✅ Process complete: Successfully imported ${added} new staff members!`);
                      el.value = '';
                    }}
                    className="w-full bg-red-600 hover:bg-red-700 text-white font-bold py-1.5 rounded-lg text-[10px] tracking-wide transition uppercase cursor-pointer"
                  >
                    Bulk Add Pasted Staff
                  </button>
                </div>

                {/* CSV File Upload Option */}
                <div className="bg-white p-3.5 rounded-xl border border-slate-100 shadow-sm flex flex-col justify-between space-y-2">
                  <div className="space-y-1">
                    <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block">Option B: Drag & Drop CSV / TXT File</span>
                    <p className="text-[10px] text-slate-400 leading-relaxed font-medium">The file can contain one name per line, or standard CSV format (Name, Department).</p>
                  </div>
                  
                  <div className="relative border-2 border-dashed border-slate-200 hover:border-red-400 rounded-lg p-3 text-center transition cursor-pointer">
                    <input
                      type="file"
                      accept=".csv,.txt"
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        if (!file) return;
                        const reader = new FileReader();
                        reader.onload = (evt) => {
                          const text = evt.target?.result as string;
                          if (!text) return;
                          
                          const lines = text.split('\n').map(l => l.trim()).filter(l => l.length > 0);
                          let added = 0;
                          lines.forEach(line => {
                            let name = line;
                            let role = 'General Staff';
                            if (line.includes(',')) {
                              const parts = line.split(',');
                              name = parts[0].trim();
                              if (parts[1]) role = parts[1].trim();
                            }
                            
                            name = name.replace(/^["']|["']$/g, '').trim();
                            role = role.replace(/^["']|["']$/g, '').trim();
                            
                            if (name && !employees.some(e => e.name.toLowerCase() === name.toLowerCase()) && name !== 'Name' && name !== 'staff') {
                              onAddEmployee(name, role, '1234');
                              added++;
                            }
                          });
                          alert(`✅ CSV import complete: Successfully added ${added} staff members!`);
                        };
                        reader.readAsText(file);
                      }}
                      className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                    />
                    <FileSpreadsheet className="w-5 h-5 text-slate-400 mx-auto mb-1" />
                    <span className="text-[10px] font-medium text-slate-600 block">Click or Drop CSV / TXT file here</span>
                  </div>
                </div>
              </div>
            </div>

            {/* Directory list */}
            <div className="bg-white rounded-2xl border border-slate-100 shadow-sm overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-slate-50/50 border-b border-slate-100 text-slate-400 text-[10px] font-bold tracking-wider uppercase">
                      <th className="py-3 px-6">Staff Member</th>
                      <th className="py-3 px-6">Department / Role</th>
                      <th className="py-3 px-6 text-center">Security PIN</th>
                      <th className="py-3 px-6 text-center">Admin Access</th>
                      <th className="py-3 px-6">Registered At</th>
                      <th className="py-3 px-6 text-center">Total Logs</th>
                      <th className="py-3 px-6 text-center">Late Flag Ratio</th>
                      <th className="py-3 px-6 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-50 text-xs">
                    {employees.length > 0 ? (
                      employees.map((emp) => {
                        const empLogs = logs.filter(l => l.staff === emp.name);
                        const empIn = empLogs.filter(l => l.type === 'In');
                        const empLate = empIn.filter(l => l.status === 'Late');
                        const empLatenessRate = empIn.length > 0 ? Math.round((empLate.length / empIn.length) * 100) : 0;
                        const isEmpSuper = superAdmins.some(admin => admin.toLowerCase() === emp.name.toLowerCase());

                        return (
                          <tr key={emp.name} className="hover:bg-slate-50/40 transition">
                            <td className="py-4 px-6">
                              <div className="flex items-center gap-2">
                                <div className="font-bold text-slate-900">{emp.name}</div>
                                {emp.blocked && (
                                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-red-50 text-red-600 border border-red-200">
                                    <ShieldAlert className="w-3 h-3" />
                                    BLOCKED
                                  </span>
                                )}
                              </div>
                              {emp.blocked && emp.blockReason && (
                                <div className="text-[10px] text-red-500 mt-0.5 max-w-[220px] truncate" title={emp.blockReason}>
                                  Reason: {emp.blockReason}
                                </div>
                              )}
                            </td>
                            <td className="py-4 px-6">
                              <span className="font-semibold text-slate-700 bg-slate-50 border border-slate-100 px-2 py-1 rounded-lg">
                                {emp.role || 'General Staff'}
                              </span>
                            </td>
                            <td className="py-4 px-6 text-center">
                              <span className="font-mono font-bold text-slate-900 bg-slate-100 px-2 py-1 rounded-lg">
                                {emp.pin || '1234'}
                              </span>
                            </td>
                            <td className="py-4 px-6 text-center">
                              {isEmpSuper ? (
                                <button
                                  type="button"
                                  onClick={() => handleToggleSuperAdmin(emp.name)}
                                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-purple-50 text-purple-700 border border-purple-200 hover:bg-purple-100 transition cursor-pointer"
                                  title="Revoke Admin Access"
                                >
                                  <ShieldCheck className="w-3 h-3 text-purple-600" />
                                  <span>Super Admin</span>
                                </button>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => handleToggleSuperAdmin(emp.name)}
                                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-50 text-slate-400 border border-slate-200 hover:bg-slate-100 hover:text-slate-700 transition cursor-pointer"
                                  title="Grant Admin Access"
                                >
                                  <Lock className="w-3 h-3" />
                                  <span>No Access</span>
                                </button>
                              )}
                            </td>
                            <td className="py-4 px-6 text-slate-400 font-medium">
                              {emp.registeredAt ? new Date(emp.registeredAt).toLocaleDateString([], { dateStyle: 'medium' }) : '01 Jan 2026'}
                            </td>
                            <td className="py-4 px-6 text-center font-bold text-slate-900">
                              {empLogs.length}
                            </td>
                            <td className="py-4 px-6 text-center">
                              {empIn.length > 0 ? (
                                <span className={`font-mono text-xs font-bold px-1.5 py-0.5 rounded ${
                                  empLatenessRate > 30 
                                    ? 'bg-red-50 text-red-600' 
                                    : empLatenessRate > 10 
                                    ? 'bg-amber-50 text-amber-700' 
                                    : 'bg-green-50 text-emerald-700'
                                }`}>
                                  {empLatenessRate}% ({empLate.length}/{empIn.length})
                                </span>
                              ) : (
                                <span className="text-slate-300">No logs</span>
                              )}
                            </td>
                            <td className="py-4 px-6 text-right">
                              <div className="flex items-center justify-end gap-1.5">
                                {emp.blocked ? (
                                  <button
                                    type="button"
                                    onClick={() => onUnblockEmployee(emp.name)}
                                    className="p-1.5 text-emerald-600 hover:text-white hover:bg-emerald-600 rounded-lg transition cursor-pointer"
                                    title="Unblock employee (HR override)"
                                  >
                                    <ShieldCheck className="w-3.5 h-3.5" />
                                  </button>
                                ) : (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      const reason = window.prompt(`Flag "${emp.name}" — enter the reason HR is blocking this staff member:`, '');
                                      if (reason !== null) onBlockEmployee(emp.name, reason);
                                    }}
                                    className="p-1.5 text-amber-500 hover:text-white hover:bg-amber-600 rounded-lg transition cursor-pointer"
                                    title="Flag / Block employee and send auto-query"
                                  >
                                    <ShieldAlert className="w-3.5 h-3.5" />
                                  </button>
                                )}
                                <button
                                  type="button"
                                  onClick={() => handleOpenEditModal(emp)}
                                  className="p-1.5 text-slate-500 hover:text-slate-800 hover:bg-slate-50 rounded-lg transition cursor-pointer"
                                  title="Edit Employee Information"
                                >
                                  <Edit className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleOpenDeleteModal(emp.name)}
                                  className="p-1.5 text-red-500 hover:text-white hover:bg-red-600 rounded-lg transition cursor-pointer"
                                  title="Remove Employee from system"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            </td>
                          </tr>
                        );
                      })
                    ) : (
                      <tr>
                        <td colSpan={6} className="py-12 text-center text-slate-400">
                          The staff roster is completely empty. Register an employee above.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* 5. MONTHLY EXEC REPORT PANEL */}
        {activeTab === 'monthly_report' && (
          <div className="space-y-6">
            
            {/* Configuration Selectors */}
            <div className="bg-white p-5 rounded-2xl border border-slate-100 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div className="space-y-1">
                <h2 className="text-base font-bold text-slate-900">Generate Monthly Executive Audits</h2>
                <p className="text-xs text-slate-400">Compile punctuality coefficients, excuse rates, and custom statistics for a specific period.</p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <select
                  value={reportMonth}
                  onChange={(e) => {
                    setReportMonth(parseInt(e.target.value));
                    setIsReportVisible(true);
                  }}
                  className="bg-slate-50 border border-slate-200 text-slate-700 rounded-lg text-xs py-2 px-3 font-semibold focus:outline-none focus:ring-1 focus:ring-red-500"
                >
                  {monthsList.map((m, idx) => (
                    <option key={m} value={idx}>{m}</option>
                  ))}
                </select>

                <select
                  value={reportYear}
                  onChange={(e) => {
                    setReportYear(parseInt(e.target.value));
                    setIsReportVisible(true);
                  }}
                  className="bg-slate-50 border border-slate-200 text-slate-700 rounded-lg text-xs py-2 px-3 font-semibold focus:outline-none focus:ring-1 focus:ring-red-500"
                >
                  {(() => {
                    const currentYear = new Date().getFullYear();
                    const years = [];
                    // Always support 2026 as the base, up to current year + 3 years
                    for (let y = 2026; y <= Math.max(currentYear, 2026) + 3; y++) {
                      years.push(y);
                    }
                    return years.map(y => (
                      <option key={y} value={y}>{y}</option>
                    ));
                  })()}
                </select>

                <button
                  type="button"
                  onClick={handleDownloadMonthlyReport}
                  disabled={reportData.monthlyLogs.length === 0}
                  className="inline-flex items-center gap-1.5 bg-red-600 hover:bg-red-700 disabled:opacity-50 text-white text-xs font-bold px-4 py-2 rounded-xl transition cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Download Report CSV</span>
                </button>
              </div>
            </div>

            {isReportVisible && (
              <div className="space-y-6">
                {reportData.monthlyLogs.length > 0 ? (
                  <div className="space-y-6">
                    {/* Month Headline KPIs */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                      <div className="bg-white p-5 rounded-2xl border border-slate-100 shadow-sm">
                        <span className="text-xs font-bold text-slate-400 block">Report Month</span>
                        <span className="text-xl font-black text-slate-900 mt-1 block">
                          {monthsList[reportMonth]} {reportYear}
                        </span>
                        <span className="text-[10px] text-slate-500 mt-1 block font-medium">
                          Based on {reportData.monthlyLogs.length} total raw transactions
                        </span>
                      </div>

                      <div className="bg-white p-5 rounded-2xl border border-slate-100 shadow-sm">
                        <span className="text-xs font-bold text-slate-400 block">Punctuality Score</span>
                        <span className="text-2xl font-black text-emerald-600 mt-1 block">
                          {reportData.punctualityRate}%
                        </span>
                        <span className="text-[10px] text-slate-500 mt-1 block font-medium">
                          {reportData.monthlyOnTime.length} On-Time In out of {reportData.monthlyIn.length} Check-ins
                        </span>
                      </div>

                      <div className="bg-white p-5 rounded-2xl border border-slate-100 shadow-sm">
                        <span className="text-xs font-bold text-slate-400 block">Lateness Volume</span>
                        <span className="text-2xl font-black text-red-600 mt-1 block">
                          {reportData.monthlyLate.length}
                        </span>
                        <span className="text-[10px] text-slate-500 mt-1 block font-medium">
                          {Math.round(100 - reportData.punctualityRate)}% monthly late clock-in rate
                        </span>
                      </div>

                      <div className="bg-white p-5 rounded-2xl border border-slate-100 shadow-sm">
                        <span className="text-xs font-bold text-slate-400 block">Lateness Excuse Resolution</span>
                        <span className="text-2xl font-black text-slate-900 mt-1 block">
                          {reportData.approvedExcuses + reportData.deniedExcuses}/{reportData.totalExcuses}
                        </span>
                        <span className="text-[10px] text-slate-500 mt-1 block font-medium">
                          {reportData.approvedExcuses} Approved • {reportData.deniedExcuses} Denied • {reportData.pendingExcuses} Pending
                        </span>
                      </div>
                    </div>

                    {/* Department Performance Summary */}
                    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                      
                      <div className="bg-white p-5 rounded-2xl border border-slate-100 shadow-sm lg:col-span-2 space-y-4">
                        <h3 className="text-sm font-bold text-slate-900">Department Performance Comparison</h3>
                        <div className="overflow-x-auto">
                          <table className="w-full text-left text-xs border-collapse">
                            <thead>
                              <tr className="bg-slate-50/50 border-b border-slate-100 text-slate-400 text-[10px] font-bold tracking-wider uppercase">
                                <th className="py-2.5 px-4">Department Name</th>
                                <th className="py-2.5 px-4 text-center">Total Clock-Ins</th>
                                <th className="py-2.5 px-4 text-center">On-Time</th>
                                <th className="py-2.5 px-4 text-center">Late-In</th>
                                <th className="py-2.5 px-4 text-right">Punctuality Score</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-50 font-medium">
                              {Object.entries(reportData.deptAnalysis).map(([dept, s]) => {
                                return (
                                  <tr key={dept} className="hover:bg-slate-50/20">
                                    <td className="py-3 px-4 font-bold text-slate-900">{dept}</td>
                                    <td className="py-3 px-4 text-center text-slate-600">{s.total}</td>
                                    <td className="py-3 px-4 text-center text-emerald-600">{s.onTime}</td>
                                    <td className="py-3 px-4 text-center text-red-600">{s.late}</td>
                                    <td className="py-3 px-4 text-right">
                                      <span className={`font-mono font-bold px-2 py-0.5 rounded ${
                                        s.punctuality > 85 
                                          ? 'bg-green-50 text-emerald-700' 
                                          : s.punctuality > 60 
                                          ? 'bg-amber-50 text-amber-700' 
                                          : 'bg-red-50 text-red-700'
                                      }`}>
                                        {s.punctuality}%
                                      </span>
                                    </td>
                                  </tr>
                                );
                              })}
                            </tbody>
                          </table>
                        </div>
                      </div>

                      {/* Top Late-Arrival Roster */}
                      <div className="bg-white p-5 rounded-2xl border border-slate-100 shadow-sm space-y-4">
                        <h3 className="text-sm font-bold text-slate-900">Frequent Lateness Audit</h3>
                        <p className="text-xs text-slate-400">Roster of employees with the highest count of late arrivals this month.</p>
                        
                        <div className="space-y-3 max-h-[300px] overflow-y-auto pr-1">
                          {reportData.employeeOffenders.filter(e => e.lateCount > 0).slice(0, 10).map((emp) => (
                            <div key={emp.name} className="flex items-center justify-between border-b border-slate-50 pb-2 last:border-0 last:pb-0">
                              <div>
                                <h4 className="text-xs font-bold text-slate-900 truncate max-w-[160px]">{emp.name}</h4>
                                <span className="text-[10px] text-slate-400">{emp.department}</span>
                              </div>
                              <div className="text-right">
                                <span className="text-xs font-bold text-red-600 block">{emp.lateCount} Late-ins</span>
                                <span className="text-[10px] text-slate-500 font-mono">Punctual: {emp.punctuality}%</span>
                              </div>
                            </div>
                          ))}

                          {reportData.employeeOffenders.filter(e => e.lateCount > 0).length === 0 && (
                            <p className="text-xs text-slate-400 italic text-center py-6">No lateness flags registered this month!</p>
                          )}
                        </div>
                      </div>

                    </div>

                    {/* Employee Monthly Attendance Summary Table */}
                    {(() => {
                      const filteredSummaries = reportData.employeeSummaries.filter(emp =>
                        emp.name.toLowerCase().includes(employeeReportSearch.toLowerCase()) ||
                        emp.department.toLowerCase().includes(employeeReportSearch.toLowerCase())
                      );

                      return (
                        <div className="bg-white p-6 rounded-2xl border border-slate-100 shadow-sm space-y-4">
                          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                            <div className="space-y-1">
                              <h3 className="text-sm font-bold text-slate-900">Individual Employee Monthly Attendance Summary</h3>
                              <p className="text-xs text-slate-400">Detailed list of each employee with total hours worked, late entries, and punctuality rate.</p>
                            </div>
                            <div className="relative w-full sm:w-64">
                              <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                                <Search className="h-3.5 w-3.5 text-slate-400" />
                              </div>
                              <input
                                type="text"
                                placeholder="Search employees or departments..."
                                value={employeeReportSearch}
                                onChange={(e) => setEmployeeReportSearch(e.target.value)}
                                className="w-full pl-9 pr-4 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold focus:outline-none focus:ring-1 focus:ring-red-500 transition placeholder:text-slate-400 animate-none"
                              />
                            </div>
                          </div>

                          <div className="overflow-x-auto">
                            <table className="w-full text-left text-xs border-collapse">
                              <thead>
                                <tr className="bg-slate-50/50 border-b border-slate-100 text-slate-400 text-[10px] font-bold tracking-wider uppercase">
                                  <th className="py-2.5 px-4">Employee Name</th>
                                  <th className="py-2.5 px-4">Department / Role</th>
                                  <th className="py-2.5 px-4 text-center">Total Clock-Ins</th>
                                  <th className="py-2.5 px-4 text-center">Late Entries</th>
                                  <th className="py-2.5 px-4 text-center">Total Hours Worked</th>
                                  <th className="py-2.5 px-4 text-right">Punctuality Score</th>
                                </tr>
                              </thead>
                              <tbody className="divide-y divide-slate-50 font-medium">
                                {filteredSummaries.map((emp) => {
                                  return (
                                    <tr key={emp.name} className="hover:bg-slate-50/20">
                                      <td className="py-3 px-4 font-bold text-slate-900">{emp.name}</td>
                                      <td className="py-3 px-4 text-slate-500">{emp.department}</td>
                                      <td className="py-3 px-4 text-center text-slate-600">{emp.totalCheckins}</td>
                                      <td className="py-3 px-4 text-center">
                                        <span className={`font-semibold ${emp.lateCount > 0 ? 'text-red-600' : 'text-emerald-600'}`}>
                                          {emp.lateCount}
                                        </span>
                                      </td>
                                      <td className="py-3 px-4 text-center">
                                        <span className="font-mono font-bold text-indigo-600">
                                          {emp.totalHoursWorked.toFixed(2)} hrs
                                        </span>
                                      </td>
                                      <td className="py-3 px-4 text-right">
                                        <span className={`font-mono font-bold px-2 py-0.5 rounded ${
                                          emp.totalCheckins === 0
                                            ? 'bg-slate-100 text-slate-500'
                                            : emp.punctuality > 85
                                            ? 'bg-green-50 text-emerald-700'
                                            : emp.punctuality > 60
                                            ? 'bg-amber-50 text-amber-700'
                                            : 'bg-red-50 text-red-700'
                                        }`}>
                                          {emp.totalCheckins === 0 ? 'N/A' : `${emp.punctuality}%`}
                                        </span>
                                      </td>
                                    </tr>
                                  );
                                })}
                                {filteredSummaries.length === 0 && (
                                  <tr>
                                    <td colSpan={6} className="py-8 text-center text-slate-400 italic">
                                      No employees matched your filter criteria.
                                    </td>
                                  </tr>
                                )}
                              </tbody>
                            </table>
                          </div>
                        </div>
                      );
                    })()}
                  </div>
                ) : (
                  <div className="bg-slate-50 border border-slate-100 rounded-2xl p-8 text-center max-w-lg mx-auto">
                    <Calendar className="w-8 h-8 text-slate-400 mx-auto mb-2" />
                    <h3 className="font-bold text-slate-800">No Records For Selected Month</h3>
                    <p className="text-xs text-slate-500 mt-1 leading-relaxed">
                      There are no attendance transactions recorded for <strong>{monthsList[reportMonth]} {reportYear}</strong>. Try clocking some records or select a different date range.
                    </p>
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {/* 6. SYSTEM SETTINGS PANEL */}
        {activeTab === 'settings' && (
          <div className="space-y-6">
            {/* Company Branding Card */}
            <div className="bg-white p-5 rounded-2xl border border-slate-100 shadow-sm space-y-5">
              <div className="flex items-center gap-2">
                <div className="p-2 bg-red-50 border border-red-100 rounded-lg text-red-600">
                  <Settings className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-slate-900">Company Branding</h3>
                  <p className="text-[10px] text-slate-400">Set the app name and upload your company logo. Shown on the login screen, portal and dashboard.</p>
                </div>
              </div>

              <div className="flex items-center gap-4">
                <div className="w-16 h-16 rounded-2xl bg-slate-50 border border-slate-100 flex items-center justify-center overflow-hidden shrink-0">
                  {brandingLogo ? (
                    <img src={brandingLogo} alt="Logo preview" className="w-full h-full object-contain p-1" />
                  ) : (
                    <Building2 className="w-7 h-7 text-slate-300" />
                  )}
                </div>
                <div className="space-y-2">
                  <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wide">Company Logo</label>
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/svg+xml,image/webp"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (!file) return;
                      const reader = new FileReader();
                      reader.onload = () => setBrandingLogo(reader.result as string);
                      reader.readAsDataURL(file);
                    }}
                    className="block text-[11px] text-slate-500 file:mr-3 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:bg-red-50 file:text-red-700 file:text-[11px] file:font-bold hover:file:bg-red-100 cursor-pointer"
                  />
                  {brandingLogo && brandingLogo !== companyLogo && (
                    <button
                      type="button"
                      onClick={() => setBrandingLogo('')}
                      className="text-[10px] text-slate-400 hover:text-red-600 underline cursor-pointer"
                    >
                      Remove custom logo
                    </button>
                  )}
                </div>
              </div>

              <div>
                <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wide mb-1">App Name</label>
                <input
                  type="text"
                  value={brandingName}
                  onChange={(e) => setBrandingName(e.target.value)}
                  placeholder="e.g. CMRG HR Hub"
                  className="w-full bg-slate-50 border border-slate-200 py-2.5 px-3 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-red-500/10 focus:border-red-600 transition font-medium"
                />
              </div>

              <button
                type="button"
                onClick={() => {
                  onUpdateBranding?.(brandingName, brandingLogo || undefined);
                  alert('✅ Branding updated. The new name and logo now appear across the app.');
                }}
                className="w-full bg-red-600 hover:bg-red-700 text-white text-xs font-bold py-2.5 rounded-xl transition shadow-sm cursor-pointer"
              >
                Save Branding
              </button>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              
              {/* Left Column: Config and controls */}
              <div className="lg:col-span-1 space-y-6">
                
                {/* QR Requirement Setting Card */}
                <div className="bg-white p-5 rounded-2xl border border-slate-100 shadow-sm space-y-4">
                  <div className="flex items-center gap-2">
                    <div className="p-2 bg-slate-50 border border-slate-100 rounded-lg text-slate-700">
                      <Lock className="w-4 h-4" />
                    </div>
                    <div>
                      <h3 className="text-sm font-bold text-slate-900">Verification Gate</h3>
                      <p className="text-[10px] text-slate-400">Enforce physical location validation.</p>
                    </div>
                  </div>

                  <p className="text-xs text-slate-500 leading-relaxed">
                    When active, staff must scan the official office QR code to unlock their clock form, guaranteeing they are physically in the building.
                  </p>

                  <div className="pt-2 border-t border-slate-50">
                    <button
                      type="button"
                      onClick={onToggleRequireQr}
                      className={`w-full py-3 px-4 rounded-xl text-xs font-bold transition flex items-center justify-center gap-2 cursor-pointer shadow-sm ${
                        requireQr 
                          ? 'bg-emerald-600 hover:bg-emerald-700 text-white' 
                          : 'bg-slate-100 hover:bg-slate-200 text-slate-700'
                      }`}
                    >
                      <span className={`w-2 h-2 rounded-full ${requireQr ? 'bg-white animate-pulse' : 'bg-slate-400'}`} />
                      <span>{requireQr ? 'QR Scan: REQUIRED (Strict Mode)' : 'QR Scan: DISABLED (Free Mode)'}</span>
                    </button>
                  </div>
                </div>

                {/* Secure Token Display */}
                <div className="bg-white p-5 rounded-2xl border border-slate-100 shadow-sm space-y-3">
                  <h3 className="text-sm font-bold text-slate-900">Active Security Token</h3>
                  <div className="p-3 bg-slate-50 rounded-xl border border-slate-100 flex items-center justify-between">
                    <span className="font-mono text-xs font-bold text-slate-700">{curYearToken}</span>
                    <span className="text-[10px] bg-red-50 text-red-600 font-bold px-2 py-0.5 rounded-full">Secure</span>
                  </div>
                  <p className="text-[10px] text-slate-400 leading-relaxed">
                    This cryptographic token is embedded within the office QR code. Manual entry of this token will also unlock the portal.
                  </p>
                </div>

                {/* Print Quick Instructions Card */}
                <div className="bg-slate-50 p-5 rounded-2xl border border-slate-100 space-y-3">
                  <h3 className="text-xs font-bold text-slate-700">Deployment Best Practices</h3>
                  <ul className="space-y-2 text-[11px] text-slate-500 leading-relaxed list-disc list-inside">
                    <li>Print the official poster on the right.</li>
                    <li>Place it at the front desk, security counter, or office entrance.</li>
                    <li>Ensure employees know their unique security PIN (visible in the Staff Directory tab) to complete their clock-in.</li>
                  </ul>
                </div>

              </div>

              {/* Right Column: Poster Preview and Print utility */}
              <div className="lg:col-span-2 space-y-4">
                
                {/* Print Sheet Header */}
                <div className="flex items-center justify-between">
                  <div>
                    <h3 className="text-sm font-bold text-slate-900">Printed Office Station Poster</h3>
                    <p className="text-xs text-slate-400">Preview and print the sign for your office wall.</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      const qrUrl = window.location.origin + window.location.pathname + `?token=${curYearToken}`;
                      const qrImageSrc = `https://api.qrserver.com/v1/create-qr-code/?size=300x300&data=${encodeURIComponent(qrUrl)}`;
                      const printWindow = window.open('', '_blank');
                      if (printWindow) {
                        printWindow.document.write(`
                          <html>
                            <head>
                              <title>Print Office Attendance QR Code</title>
                              <link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;600;800&family=Space+Grotesk:wght@500;700&display=swap" rel="stylesheet">
                              <style>
                                body {
                                  font-family: 'Inter', sans-serif;
                                  color: #0f172a;
                                  margin: 0;
                                  padding: 40px;
                                  text-align: center;
                                  display: flex;
                                  flex-direction: column;
                                  align-items: center;
                                  justify-content: center;
                                  min-height: 90vh;
                                }
                                .sheet {
                                  max-width: 600px;
                                  border: 4px double #cbd5e1;
                                  padding: 50px;
                                  border-radius: 24px;
                                  box-shadow: 0 4px 6px -1px rgb(0 0 0 / 0.1);
                                  background: white;
                                }
                                .logo-placeholder {
                                  color: #dc2626;
                                  font-size: 24px;
                                  font-weight: 800;
                                  font-family: 'Space Grotesk', sans-serif;
                                  letter-spacing: -0.05em;
                                  margin-bottom: 20px;
                                }
                                h1 {
                                  font-family: 'Space Grotesk', sans-serif;
                                  font-size: 32px;
                                  margin-top: 0;
                                  margin-bottom: 10px;
                                  font-weight: 700;
                                  color: #0f172a;
                                  letter-spacing: -0.03em;
                                }
                                .accent {
                                  color: #dc2626;
                                }
                                p.intro {
                                  font-size: 14px;
                                  color: #475569;
                                  line-height: 1.6;
                                  margin-bottom: 35px;
                                  max-width: 450px;
                                  margin-left: auto;
                                  margin-right: auto;
                                }
                                .qr-container {
                                  border: 2px dashed #cbd5e1;
                                  padding: 25px;
                                  border-radius: 20px;
                                  background: #f8fafc;
                                  display: inline-block;
                                  margin-bottom: 35px;
                                }
                                .qr-img {
                                  width: 250px;
                                  height: 250px;
                                  display: block;
                                }
                                .instructions {
                                  font-size: 13px;
                                  color: #475569;
                                  margin-bottom: 30px;
                                  line-height: 1.5;
                                  text-align: left;
                                  background: #f1f5f9;
                                  padding: 15px 20px;
                                  border-radius: 12px;
                                }
                                .instructions ol {
                                  margin: 5px 0 0 0;
                                  padding-left: 20px;
                                }
                                .footer {
                                  font-size: 11px;
                                  color: #94a3b8;
                                  border-top: 1px solid #e2e8f0;
                                  padding-top: 20px;
                                  letter-spacing: 0.05em;
                                  text-transform: uppercase;
                                  font-weight: 600;
                                }
                                @media print {
                                  body { padding: 0; }
                                  .sheet { border: none; box-shadow: none; padding: 20px; }
                                  @page { margin: 1cm; }
                                }
                              </style>
                            </head>
                            <body>
                              <div class="sheet">
                                <div class="logo-placeholder">🔴 CMRGHRHUB</div>
                                <h1>CMRG <span class="accent">ATTENDANCE STATION</span></h1>
                                <p class="intro">
                                  To prevent off-site cheating and verify actual physical presence, please scan this secure office QR code with your phone.
                                </p>
                                <div class="qr-container">
                                  <img src="${qrImageSrc}" class="qr-img" alt="CMRG Attendance Secure QR Code" />
                                </div>
                                <div class="instructions">
                                  <strong>Instructions:</strong>
                                  <ol>
                                    <li>Open your smartphone's native camera or QR scanner.</li>
                                    <li>Point your lens at the QR code above.</li>
                                    <li>Tap the resulting link to securely open and unlock your attendance clock.</li>
                                  </ol>
                                </div>
                                <div class="footer">
                                  SECURE OFFICE PRESENCE VERIFICATION TOKEN • \${curYearToken}
                                </div>
                              </div>
                              <script>
                                window.onload = function() {
                                  setTimeout(function() {
                                    window.print();
                                  }, 500);
                                }
                              </script>
                            </body>
                          </html>
                        `);
                        printWindow.document.close();
                      } else {
                        alert('Please allow popups to open the printable poster.');
                      }
                    }}
                    className="inline-flex items-center gap-1.5 bg-red-600 hover:bg-red-700 text-white text-xs font-bold px-4 py-2.5 rounded-xl transition cursor-pointer shadow-sm"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Print Sign (A4)</span>
                  </button>
                </div>

                {/* Poster Live Preview */}
                <div className="bg-white border border-slate-200/80 rounded-2xl p-6 md:p-12 shadow-inner text-center max-w-xl mx-auto space-y-6 select-none relative overflow-hidden">
                  
                  {/* Subtle decorative grid background for the premium feel */}
                  <div className="absolute inset-0 bg-[radial-gradient(#e2e8f0_1px,transparent_1px)] [background-size:16px_16px] opacity-40 pointer-events-none" />

                  <div className="relative space-y-6">
                    <div className="inline-flex items-center gap-1.5 px-3 py-1 bg-red-50 border border-red-100 rounded-full text-red-600 text-[10px] font-extrabold tracking-wider uppercase">
                      <span>Live Poster Preview</span>
                    </div>

                    <div className="flex flex-col items-center gap-2">
                      <div className="w-12 h-12 rounded-2xl bg-white border border-slate-100 shadow-sm flex items-center justify-center p-1.5 overflow-hidden">
                        <img 
                          src={logoSrc} 
                          alt="CMRG Logo" 
                          className="w-full h-full object-contain" 
                          onError={(e) => {
                            e.currentTarget.style.display = 'none';
                          }}
                        />
                      </div>
                      <h2 className="text-2xl font-bold tracking-tight text-slate-900 mt-1">
                        CMRG <span className="text-red-600">ATTENDANCE STATION</span>
                      </h2>
                      <p className="text-xs text-slate-400 max-w-xs mx-auto leading-relaxed">
                        To verify physical office presence, please point your phone's native camera at this QR code.
                      </p>
                    </div>

                    {/* Live QR Code Generator via API */}
                    <div className="inline-block border-2 border-dashed border-slate-200 rounded-2xl p-4 bg-slate-50/50">
                      <img 
                        src={`https://api.qrserver.com/v1/create-qr-code/?size=200x200&data=${encodeURIComponent(window.location.origin + window.location.pathname + '?token=' + curYearToken)}`}
                        className="w-[180px] h-[180px] bg-white border border-slate-100 p-2 rounded-xl"
                        alt="Office attendance QR live generation"
                      />
                    </div>

                    <div className="text-left bg-slate-50 border border-slate-100 p-4 rounded-xl space-y-1 text-[11px] text-slate-500 max-w-md mx-auto">
                      <p className="font-bold text-slate-700">Quick Guide:</p>
                      <p>1. Open standard iPhone/Android camera app.</p>
                      <p>2. Frame this QR code inside your camera viewer.</p>
                      <p>3. Tap the pop-up link to auto-verify your presence instantly.</p>
                    </div>

                    <div className="text-[9px] text-slate-400 border-t border-slate-100 pt-4 tracking-wider font-semibold font-mono">
                      PRESENCE VERIFICATION TOKEN: {curYearToken}
                    </div>
                  </div>

                </div>

              </div>

              {/* Right Column: Email Automated Reporting Settings */}
              <div className="lg:col-span-2 space-y-6">
                
                {/* 1. Automated Attendance Email Settings Card */}
                <div className="bg-white p-6 rounded-2xl border border-slate-100 shadow-sm space-y-6">
                  <div className="flex items-start justify-between gap-4">
                    <div className="flex items-center gap-2.5">
                      <div className="p-2.5 bg-red-50 border border-red-100 rounded-xl text-red-600 font-bold">
                        <Mail className="w-5 h-5" />
                      </div>
                      <div>
                        <h3 className="text-sm font-bold text-slate-900 font-sans tracking-tight">Daily Automated Attendance Summary Reports</h3>
                        <p className="text-[10px] text-slate-400">Configure recipient settings for executive summary notifications.</p>
                      </div>
                    </div>
                    
                    <span className={`px-2.5 py-1 rounded-full text-[10px] font-extrabold tracking-wider uppercase border ${
                      isEmailReportEnabled
                        ? 'bg-emerald-50 border-emerald-100 text-emerald-700'
                        : 'bg-slate-50 border-slate-100 text-slate-500'
                    }`}>
                      {isEmailReportEnabled ? 'Active (Ready)' : 'Suspended'}
                    </span>
                  </div>

                  {/* Settings Input Form */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-4 border-t border-slate-100">
                    <div className="space-y-1.5">
                      <label className="block text-xs font-bold text-slate-600">Recipient Email Address</label>
                      <div className="flex gap-2">
                        <input
                          type="email"
                          value={reportEmailAddress}
                          onChange={(e) => setReportEmailAddress(e.target.value)}
                          placeholder="executive.name@company.com"
                          className="flex-1 py-2 px-3 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-red-500/10 focus:border-red-600 transition"
                        />
                        <button
                          type="button"
                          onClick={() => {
                            localStorage.setItem('cmrg_report_email', reportEmailAddress);
                            localStorage.setItem('cmrg_email_report_enabled', String(isEmailReportEnabled));
                            // Persist settings to the server so the 18:00 auto-dispatch can use them.
                            if (navigator.onLine) {
                              fetch('/api/settings', {
                                method: 'POST',
                                headers: { 'Content-Type': 'application/json' },
                                body: JSON.stringify({ email: reportEmailAddress, autoReport: isEmailReportEnabled }),
                              }).catch(() => {});
                            }
                            // Trigger success state show/hide
                            const alertBox = document.getElementById('settings-success-alert');
                            if (alertBox) {
                              alertBox.classList.remove('hidden');
                              setTimeout(() => {
                                alertBox.classList.add('hidden');
                              }, 3000);
                            }
                          }}
                          className="py-2 px-4 bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold rounded-xl transition cursor-pointer shadow-sm"
                        >
                          Save
                        </button>
                      </div>
                      <p className="text-[10px] text-slate-400">
                        Daily summaries are set to go to <strong className="text-slate-600">{reportEmailAddress || 'no-one'}</strong>.
                      </p>
                    </div>

                    <div className="space-y-1.5">
                      <label className="block text-xs font-bold text-slate-600">Dispatch Status Control</label>
                      <div className="flex items-center gap-3 bg-slate-50 border border-slate-150 p-2.5 rounded-xl">
                        <button
                          type="button"
                          onClick={() => {
                            const newValue = !isEmailReportEnabled;
                            setIsEmailReportEnabled(newValue);
                            localStorage.setItem('cmrg_email_report_enabled', String(newValue));
                          }}
                          className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${
                            isEmailReportEnabled ? 'bg-red-600' : 'bg-slate-200'
                          }`}
                        >
                          <span
                            className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow ring-0 transition duration-200 ease-in-out ${
                              isEmailReportEnabled ? 'translate-x-5' : 'translate-x-0'
                            }`}
                          />
                        </button>
                        <div>
                          <span className="text-xs font-bold text-slate-800 block">
                            {isEmailReportEnabled ? 'Automated Dispatch Enabled' : 'Automated Dispatch Suspended'}
                          </span>
                          <span className="text-[10px] text-slate-400 block leading-tight">
                            {isEmailReportEnabled ? 'Summaries will dispatch at 18:00 daily.' : 'No background notifications will occur.'}
                          </span>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Settings saved success alert toast */}
                  <div
                    id="settings-success-alert"
                    className="hidden bg-emerald-50 border border-emerald-100 text-emerald-800 p-3 rounded-xl flex items-center gap-2 text-xs font-bold"
                  >
                    <CheckCircle className="w-4 h-4 text-emerald-600" />
                    <span>Configuration successfully updated and saved locally!</span>
                  </div>

                  {/* Explanation Section */}
                  <div className="bg-slate-50 border border-slate-100 p-4 rounded-2xl space-y-3 leading-relaxed">
                    <div className="flex items-center gap-2 text-slate-800 font-bold text-xs">
                      <HelpCircle className="w-4 h-4 text-red-600 shrink-0" />
                      <span>Does this send real emails to my boss?</span>
                    </div>
                    <div className="text-xs text-slate-500 space-y-2">
                      <p>
                        <strong>Yes — reports are emailed for real.</strong> When the app runs through its server (e.g. <code className="bg-white px-1 rounded border border-slate-200">npm start</code>), clicking <strong>"Generate &amp; Send Report Email"</strong> sends the daily summary straight to <span className="font-bold text-slate-900">{reportEmailAddress}</span> over your configured SMTP server. No mail app required.
                      </p>
                      <p>
                        With <strong>Automated Dispatch enabled</strong>, the server also emails this summary to the Head of HR automatically every day at 18:00. To activate sending, set the SMTP credentials in the server's <code className="bg-white px-1 rounded border border-slate-200">.env</code> file (SMTP_HOST, SMTP_USER, SMTP_PASS).
                      </p>
                    </div>
                  </div>

                  {/* Manual / Scheduled Dispatch Hub */}
                  <div className="bg-slate-50/50 border border-slate-150 p-5 rounded-2xl space-y-4">
                    <div className="flex items-center justify-between">
                      <div>
                        <h4 className="text-xs font-bold text-slate-900">Pre-Composed Attendance Dispatcher</h4>
                        <p className="text-[10px] text-slate-400 font-medium">Generate and review today's executive bulletin before sending.</p>
                      </div>
                      <div className="text-right">
                        <span className="text-[10px] text-slate-400 block font-semibold uppercase">Last Sent:</span>
                        <span className="text-xs font-mono font-bold text-red-600 block">{lastEmailSentDate}</span>
                      </div>
                    </div>

                    <div className="flex flex-wrap gap-2.5">
                      <button
                        type="button"
                        onClick={handleSendReport}
                        className="inline-flex items-center justify-center gap-2 bg-red-600 hover:bg-red-700 text-white text-xs font-bold py-2.5 px-4 rounded-xl transition cursor-pointer shadow-sm"
                      >
                        <Send className="w-3.5 h-3.5" />
                        <span>Generate & Send Report Email</span>
                      </button>
                    </div>
                  </div>

                </div>

              </div>

            </div>
          </div>
        )}

      </div>

      {/* MODALS */}

      {/* 1. ADD STAFF MODAL */}
      {showAddStaffModal && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <motion.div 
            initial={{ scale: 0.95, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            className="bg-white rounded-2xl shadow-xl border border-slate-100 max-w-md w-full overflow-hidden"
          >
            <div className="p-6 border-b border-slate-100">
              <h3 className="text-lg font-bold text-slate-950">Add New Staff Employee</h3>
              <p className="text-xs text-slate-400">Register their identity details into the master HRM ledger.</p>
            </div>
            
            <form onSubmit={handleCreateEmployee} className="p-6 space-y-4">
              <div className="space-y-1">
                <label className="block text-xs font-bold text-slate-600">Full Legal Name</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Afolabi Oluwadamilare Simeon"
                  value={newStaffName}
                  onChange={(e) => setNewStaffName(e.target.value)}
                  className="w-full py-2.5 px-3 bg-slate-50 border border-slate-200 rounded-xl text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-red-500/10 focus:border-red-600 transition"
                />
              </div>

              <div className="space-y-1">
                <label className="block text-xs font-bold text-slate-600">Department</label>
                <input
                  type="text"
                  placeholder="e.g. Operation, HR Admin & Acct, Admin"
                  value={newStaffRole}
                  onChange={(e) => setNewStaffRole(e.target.value)}
                  className="w-full py-2.5 px-3 bg-slate-50 border border-slate-200 rounded-xl text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-red-500/10 focus:border-red-600 transition"
                />
              </div>

              <div className="space-y-1">
                <label className="block text-xs font-bold text-slate-600">Account Security PIN</label>
                <input
                  type="text"
                  maxLength={6}
                  placeholder="e.g. 1234 (Default is 1234)"
                  value={newStaffPin}
                  onChange={(e) => setNewStaffPin(e.target.value)}
                  className="w-full py-2.5 px-3 bg-slate-50 border border-slate-200 rounded-xl text-sm font-semibold font-mono focus:outline-none focus:ring-2 focus:ring-red-500/10 focus:border-red-600 transition"
                />
                <p className="text-[10px] text-slate-400 mt-1">
                  Leave empty to default to <strong>1234</strong>.
                </p>
              </div>

              <div className="flex gap-2 pt-4 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setShowAddStaffModal(false)}
                  className="flex-1 py-2.5 border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-bold rounded-xl transition cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="flex-1 py-2.5 bg-red-600 hover:bg-red-700 text-white text-xs font-bold rounded-xl transition shadow-sm cursor-pointer"
                >
                  Save Employee Records
                </button>
              </div>
            </form>
          </motion.div>
        </div>
      )}

      {/* 2. EDIT STAFF MODAL */}
      {showEditStaffModal && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <motion.div 
            initial={{ scale: 0.95, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            className="bg-white rounded-2xl shadow-xl border border-slate-100 max-w-md w-full overflow-hidden"
          >
            <div className="p-6 border-b border-slate-100">
              <h3 className="text-lg font-bold text-slate-950">Modify Staff Records</h3>
              <p className="text-xs text-slate-400">Update official registry entries for {editingEmployeeName}.</p>
            </div>
            
            <form onSubmit={handleUpdateEmployeeSubmit} className="p-6 space-y-4">
              <div className="space-y-1">
                <label className="block text-xs font-bold text-slate-600">Full Legal Name</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Afolabi Oluwadamilare Simeon"
                  value={editStaffName}
                  onChange={(e) => setEditStaffName(e.target.value)}
                  className="w-full py-2.5 px-3 bg-slate-50 border border-slate-200 rounded-xl text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-red-500/10 focus:border-red-600 transition"
                />
              </div>

              <div className="space-y-1">
                <label className="block text-xs font-bold text-slate-600">Department</label>
                <input
                  type="text"
                  placeholder="e.g. Operation, HR Admin & Acct, Admin"
                  value={editStaffRole}
                  onChange={(e) => setEditStaffRole(e.target.value)}
                  className="w-full py-2.5 px-3 bg-slate-50 border border-slate-200 rounded-xl text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-red-500/10 focus:border-red-600 transition"
                />
              </div>

              <div className="space-y-1">
                <label className="block text-xs font-bold text-slate-600">Account Security PIN</label>
                <input
                  type="text"
                  maxLength={6}
                  placeholder="e.g. 1234"
                  value={editStaffPin}
                  onChange={(e) => setEditStaffPin(e.target.value)}
                  className="w-full py-2.5 px-3 bg-slate-50 border border-slate-200 rounded-xl text-sm font-semibold font-mono focus:outline-none focus:ring-2 focus:ring-red-500/10 focus:border-red-600 transition"
                />
                <p className="text-[10px] text-slate-400 mt-1">
                  Security PIN for individual staff authentication.
                </p>
              </div>

              <div className="flex gap-2 pt-4 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setShowEditStaffModal(false)}
                  className="flex-1 py-2.5 border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-bold rounded-xl transition cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="flex-1 py-2.5 bg-red-600 hover:bg-red-700 text-white text-xs font-bold rounded-xl transition shadow-sm cursor-pointer"
                >
                  Update Records
                </button>
              </div>
            </form>
          </motion.div>
        </div>
      )}

      {/* 3. CONFIRM DELETE EMPLOYEE MODAL */}
      {showDeleteConfirmModal && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <motion.div 
            initial={{ scale: 0.95, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            className="bg-white rounded-2xl shadow-xl border border-slate-100 max-w-sm w-full overflow-hidden p-6 space-y-4"
          >
            <div className="text-center space-y-2">
              <div className="mx-auto w-12 h-12 rounded-full bg-red-50 text-red-600 flex items-center justify-center">
                <Trash2 className="w-5 h-5" />
              </div>
              <h3 className="text-base font-bold text-slate-900">Remove Employee Record?</h3>
              <p className="text-xs text-slate-500 leading-relaxed">
                Are you absolutely sure you want to remove <strong>{deletingEmployeeName}</strong> from the system? They will no longer be listed in the clock-in portal dropdown menu.
              </p>
            </div>

            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setShowDeleteConfirmModal(false)}
                className="flex-1 py-2 text-slate-700 hover:bg-slate-50 border border-slate-200 text-xs font-bold rounded-xl transition cursor-pointer"
              >
                No, Keep Record
              </button>
              <button
                type="button"
                onClick={handleConfirmDeleteEmployee}
                className="flex-1 py-2 bg-red-600 hover:bg-red-700 text-white text-xs font-bold rounded-xl transition shadow-sm cursor-pointer"
              >
                Yes, Remove Staff
              </button>
            </div>
          </motion.div>
        </div>
      )}

    </div>
  );
}
