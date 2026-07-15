/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  Building2, ShieldCheck, HelpCircle, ArrowRight, Sparkles, 
  UserCheck, AlertCircle, Heart, Star, Calendar, FileSpreadsheet
} from 'lucide-react';
import { Employee, AttendanceLog } from './types';
import { INITIAL_EMPLOYEES, DEFAULT_MOCK_LOGS } from './data/initialStaff';
import ClockInOutForm from './components/ClockInOutForm';
import AdminDashboard from './components/AdminDashboard';
import companyLogo from './images.png';
import { validateClockAction } from './utils/attendance';

export default function App() {
  // Navigation tab
  const [activeTab, setActiveTab] = useState<'portal' | 'admin'>('portal');

  // Employee State with localstorage syncing
  const [employees, setEmployees] = useState<Employee[]>([]);

  // Attendance Logs State with localstorage syncing
  const [logs, setLogs] = useState<AttendanceLog[]>([]);

  // Require QR code verification setting
  const [requireQr, setRequireQr] = useState<boolean>(true);

  // Online / offline status (local-first: works offline, syncs when online)
  const [isOnline, setIsOnline] = useState<boolean>(
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );
  useEffect(() => {
    const goOnline = () => setIsOnline(true);
    const goOffline = () => setIsOnline(false);
    window.addEventListener('online', goOnline);
    window.addEventListener('offline', goOffline);
    return () => {
      window.removeEventListener('online', goOnline);
      window.removeEventListener('offline', goOffline);
    };
  }, []);
  // Company branding (app name + uploaded logo), persisted locally
  const [appName, setAppName] = useState<string>(
    () => localStorage.getItem('cmrg_app_name') || 'CMRGHRHUB'
  );
  const [logoSrc, setLogoSrc] = useState<string>(
    () => localStorage.getItem('cmrg_logo_data') || companyLogo
  );

  // Super Admin names given full access
  const [superAdmins, setSuperAdmins] = useState<string[]>([]);

  // Initialize data on mount
  useEffect(() => {
    // Generate device fingerprint if not exists
    let fp = localStorage.getItem('cmrg_device_fingerprint');
    if (!fp) {
      const randomHex = Math.floor(1000 + Math.random() * 9000).toString();
      fp = `DEVICE-${randomHex}-${new Date().getTime().toString(36).toUpperCase()}`;
      localStorage.setItem('cmrg_device_fingerprint', fp);
    }

    // Load requireQr setting
    const savedRequireQr = localStorage.getItem('cmrg_require_qr');
    if (savedRequireQr !== null) {
      setRequireQr(savedRequireQr === 'true');
    }

    // Load/Initialize Super Admins
    const savedSuperAdmins = localStorage.getItem('cmrg_super_admins');
    const initialSuperAdmins = [
      "Wusu Seyide", 
      "Lanre Fasakin", 
      "Afolabi Oluwadamilare Simeon", 
      "Titobi Pelumi Akintobi",
      "Titotobi Akintobi Pelumi"
    ];
    let activeSuperAdmins = initialSuperAdmins;
    if (savedSuperAdmins) {
      try {
        const parsed = JSON.parse(savedSuperAdmins);
        if (Array.isArray(parsed) && parsed.length > 0) {
          activeSuperAdmins = parsed;
          // Ensure the primary executives are always in the superAdmins list
          initialSuperAdmins.forEach(exec => {
            if (!activeSuperAdmins.some(a => a.toLowerCase() === exec.toLowerCase())) {
              activeSuperAdmins.push(exec);
            }
          });
        } else {
          localStorage.setItem('cmrg_super_admins', JSON.stringify(initialSuperAdmins));
        }
      } catch (err) {
        localStorage.setItem('cmrg_super_admins', JSON.stringify(initialSuperAdmins));
      }
    } else {
      localStorage.setItem('cmrg_super_admins', JSON.stringify(initialSuperAdmins));
    }
    setSuperAdmins(activeSuperAdmins);

    // 1. Load employees with migration detection
    const savedEmployees = localStorage.getItem('cmrg_employees');
    let useInitial = true;
    if (savedEmployees) {
      try {
        let parsed: Employee[] = JSON.parse(savedEmployees);
        // If it's already the new list, use it and perform auto-upgrades
        if (Array.isArray(parsed) && parsed.some(e => e.name === "Wusu Seyide")) {
          // Perform auto-updates for our executives to clean up old names/roles
          parsed = parsed.map(emp => {
            if (emp.name === "Afolabi Oluwadamilare Simeon" && (emp.role === "Names and Department" || !emp.pin)) {
              return { ...emp, role: "Executive Director", pin: emp.pin || "7777" };
            }
            if (emp.name === "Titobi Pelumi Akintobi" && (emp.role === "General Staff" || !emp.pin)) {
              return { ...emp, role: "Head of HR", pin: emp.pin || "4321" };
            }
            if (emp.name === "Titotobi Akintobi Pelumi" && (emp.role === "General Staff" || !emp.pin)) {
              return { ...emp, role: "Head of HR", pin: emp.pin || "4321" };
            }
            if (emp.name === "Wusu Seyide" && !emp.pin) {
              return { ...emp, pin: "8888" };
            }
            return emp;
          });
          // Ensure Lanre Fasakin is in the list
          if (!parsed.some(e => e.name === "Lanre Fasakin")) {
            parsed.push({ name: "Lanre Fasakin", role: "Executive Director", registeredAt: "2026-01-01T08:00:00Z", pin: "9999" });
          }
          // Ensure Titotobi Akintobi Pelumi is in the list
          if (!parsed.some(e => e.name === "Titotobi Akintobi Pelumi")) {
            parsed.push({ name: "Titotobi Akintobi Pelumi", role: "Head of HR", registeredAt: "2026-01-01T08:00:00Z", pin: "4321" });
          }
          
          setEmployees(parsed);
          localStorage.setItem('cmrg_employees', JSON.stringify(parsed));
          useInitial = false;
        }
      } catch (err) {
        console.error('Error loading employees from localStorage', err);
      }
    }
    
    if (useInitial) {
      setEmployees(INITIAL_EMPLOYEES);
      localStorage.setItem('cmrg_employees', JSON.stringify(INITIAL_EMPLOYEES));
    }

    // 2. Load attendance logs
    const savedLogs = localStorage.getItem('attendance');
    if (savedLogs) {
      try {
        setLogs(JSON.parse(savedLogs));
      } catch (err) {
        console.error('Error loading attendance logs from localStorage', err);
        setLogs([]);
      }
    } else {
      setLogs([]);
      localStorage.setItem('attendance', JSON.stringify([]));
    }
  }, []);

  // --- Offline-first sync: server is the source of truth ---
  // Pull canonical state from the server and merge into local storage.
  const pullFromServer = async () => {
    if (typeof navigator !== 'undefined' && !navigator.onLine) return;
    try {
      const res = await fetch('/api/sync');
      if (!res.ok) return;
      const data = await res.json();
      if (!data || !Array.isArray(data.employees) || !Array.isArray(data.logs)) return;

      // Merge employees by name (server wins) and persist.
      setEmployees((prev) => {
        const byName = new Map(prev.map((e) => [e.name, e]));
        for (const e of data.employees) if (e && e.name) byName.set(e.name, e);
        const merged = Array.from(byName.values());
        localStorage.setItem('cmrg_employees', JSON.stringify(merged));
        return merged;
      });

      // Merge logs by id (server wins) and persist.
      setLogs((prev) => {
        const byId = new Map(prev.map((l) => [l.id, l]));
        for (const l of data.logs) if (l && l.id) byId.set(l.id, l);
        const merged = Array.from(byId.values());
        localStorage.setItem('attendance', JSON.stringify(merged));
        return merged;
      });
    } catch {
      /* offline — local data is used; will sync when back online */
    }
  };

  // Push local changes to the server (merge happens server-side).
  const pushToServer = async () => {
    if (typeof navigator !== 'undefined' && !navigator.onLine) return;
    try {
      await fetch('/api/sync', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ employees, logs }),
      });
    } catch {
      /* offline — will retry on next interval / when back online */
    }
  };

  // Pull once on mount so this device starts from the canonical server state.
  useEffect(() => {
    pullFromServer();
    // Pull branding (app name + logo) so an upload on any device shows everywhere.
    try {
      fetch('/api/settings')
        .then((r) => (r.ok ? r.json() : null))
        .then((s) => {
          if (!s) return;
          if (s.appName) {
            setAppName(s.appName);
            localStorage.setItem('cmrg_app_name', s.appName);
          }
          if (s.logo) {
            setLogoSrc(s.logo);
            localStorage.setItem('cmrg_logo_data', s.logo);
          }
        })
        .catch(() => {});
    } catch {
      /* offline */
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Push on every change, plus periodic + on-reconnect sync.
  useEffect(() => {
    pushToServer();
    const id = setInterval(pushToServer, 5 * 60 * 1000);
    window.addEventListener('online', pushToServer);
    return () => {
      clearInterval(id);
      window.removeEventListener('online', pushToServer);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [employees, logs]);

  // Save employees to localStorage when they change
  const saveEmployees = (updatedEmployees: Employee[]) => {
    setEmployees(updatedEmployees);
    localStorage.setItem('cmrg_employees', JSON.stringify(updatedEmployees));
  };

  // Save logs to localStorage when they change
  const saveLogs = (updatedLogs: AttendanceLog[]) => {
    setLogs(updatedLogs);
    localStorage.setItem('attendance', JSON.stringify(updatedLogs));
  };

  // Registering a new employee
  const handleRegisterEmployee = (name: string, role: string, pin?: string) => {
    const newEmployee: Employee = {
      name,
      role: role || 'Team Member',
      registeredAt: new Date().toISOString(),
      pin: pin || '1234',
    };
    const updated = [newEmployee, ...employees];
    saveEmployees(updated);
  };

  // Editing staff
  const handleEditEmployee = (originalName: string, newName: string, newRole: string, newPin?: string) => {
    const updatedEmployees = employees.map(emp => 
      emp.name === originalName 
        ? { ...emp, name: newName, role: newRole, pin: newPin || emp.pin || '1234' } 
        : emp
    );
    saveEmployees(updatedEmployees);

    // Update staff name in all logs if the name was changed
    if (originalName !== newName) {
      const updatedLogs = logs.map(log => 
        log.staff === originalName ? { ...log, staff: newName } : log
      );
      saveLogs(updatedLogs);
    }
  };

  // Removing staff
  const handleRemoveEmployee = (name: string) => {
    const updatedEmployees = employees.filter(emp => emp.name !== name);
    saveEmployees(updatedEmployees);
  };

  // Block a staff member and auto-generate an HR query they must answer.
  const handleBlockEmployee = (name: string, reason: string) => {
    const reasonText = reason.trim() || 'flagged by HR';
    const updated = employees.map(emp =>
      emp.name === name
        ? {
            ...emp,
            blocked: true,
            queryAnswered: false,
            blockReason: reasonText,
            queryMessage: `You have been flagged by HR (${reasonText}). Please provide your explanation below. Your access will be restored automatically once you respond.`,
          }
        : emp
    );
    saveEmployees(updated);
  };

  // HR override: unblock a staff member immediately.
  const handleUnblockEmployee = (name: string) => {
    const updated = employees.map(emp =>
      emp.name === name
        ? { ...emp, blocked: false, queryAnswered: true, queryReply: emp.queryReply || '(cleared by HR)' }
        : emp
    );
    saveEmployees(updated);
  };

  // Staff answers the HR query on the portal -> auto unblock.
  const handleReplyQuery = (name: string, reply: string) => {
    const updated = employees.map(emp =>
      emp.name === name
        ? { ...emp, blocked: false, queryAnswered: true, queryReply: reply.trim() }
        : emp
    );
    saveEmployees(updated);
  };

  // Update company branding
  const handleUpdateBranding = (name: string, dataUrl?: string) => {
    const cleanName = name.trim() || 'CMRGHRHUB';
    setAppName(cleanName);
    localStorage.setItem('cmrg_app_name', cleanName);
    if (dataUrl !== undefined) {
      const next = dataUrl || companyLogo;
      setLogoSrc(next);
      if (dataUrl) localStorage.setItem('cmrg_logo_data', dataUrl);
      else localStorage.removeItem('cmrg_logo_data');
    }
    // Propagate branding to the server so every device sees it.
    try {
      fetch('/api/settings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ appName: cleanName, logo: dataUrl || null }),
      });
    } catch {
      /* offline — local branding still applies; will sync when back online */
    }
  };

  // Clock in or clock out action
  const handleClockAction = (logPayload: Omit<AttendanceLog, 'id'>) => {
    // Anti-cheat: one clock-in and one clock-out per staff member per day.
    const guardError = validateClockAction(logs, logPayload.staff, logPayload.type);
    if (guardError) {
      return { success: false, error: guardError };
    }

    const newLog: AttendanceLog = {
      ...logPayload,
      id: Math.random().toString(36).substring(2, 9),
      latenessApproval: logPayload.status === 'Late' ? 'Pending' : undefined,
    };

    // Push new log to state
    const updated = [newLog, ...logs];
    saveLogs(updated);

    return { success: true, log: newLog };
  };

  // Update lateness approval status
  const handleUpdateLatenessApproval = (logId: string, approval: 'Approved' | 'Denied', notes?: string) => {
    const updatedLogs = logs.map(log => 
      log.id === logId 
        ? { ...log, latenessApproval: approval, latenessApprovalNotes: notes } 
        : log
    );
    saveLogs(updatedLogs);
  };

  // Clear all database logs
  const handleClearLogs = () => {
    saveLogs([]);
  };

  // Toggle QR Code Verification setting
  const handleToggleRequireQr = () => {
    const nextVal = !requireQr;
    setRequireQr(nextVal);
    localStorage.setItem('cmrg_require_qr', String(nextVal));
  };

  const handleUpdateSuperAdmins = (updatedSuperAdmins: string[]) => {
    setSuperAdmins(updatedSuperAdmins);
    localStorage.setItem('cmrg_super_admins', JSON.stringify(updatedSuperAdmins));
  };

  // Reset database logs to default seeded demo logs
  const handleResetLogs = () => {
    saveLogs(DEFAULT_MOCK_LOGS);
    saveEmployees(INITIAL_EMPLOYEES);
    const initialSuperAdmins = [
      "Wusu Seyide", 
      "Lanre Fasakin", 
      "Afolabi Oluwadamilare Simeon", 
      "Titobi Pelumi Akintobi",
      "Titotobi Akintobi Pelumi"
    ];
    handleUpdateSuperAdmins(initialSuperAdmins);
  };

  return (
    <div className="min-h-screen bg-slate-50/50 flex flex-col font-sans selection:bg-red-600/10 selection:text-red-600">
      
      {/* Dynamic Header */}
      <header className="sticky top-0 z-40 bg-white/80 backdrop-blur-md border-b border-slate-100/80">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between h-16 md:h-20">
            {/* Left Brand Area */}
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 md:w-12 md:h-12 rounded-2xl bg-white flex items-center justify-center text-white shadow-sm border border-slate-100 overflow-hidden">
                <img 
                  src={logoSrc} 
                  className="w-full h-full object-contain p-1" 
                  alt={appName + ' Logo'} 
                  onError={(e) => {
                    e.currentTarget.style.display = 'none';
                  }}
                />
              </div>
              <div>
                <span className="text-sm font-bold tracking-tight text-slate-900 block font-display md:text-base leading-none">
                  {appName}
                </span>
                <span className="text-[10px] text-slate-400 font-semibold uppercase tracking-wider block mt-0.5">
                  HR Portal
                </span>
              </div>
            </div>

            {/* Right Quick Nav Segment controls */}
            <nav className="flex items-center gap-1 bg-slate-100 p-1 rounded-xl border border-slate-100">
              <button
                type="button"
                onClick={() => setActiveTab('portal')}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer ${
                  activeTab === 'portal'
                    ? 'bg-white text-slate-950 shadow-sm'
                    : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                Sign Portal
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('admin')}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer ${
                  activeTab === 'admin'
                    ? 'bg-white text-slate-950 shadow-sm'
                    : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                Administrator
              </button>
            </nav>

            {/* Online / Offline status (local-first, syncs when online) */}
            <div
              className={`hidden sm:flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-bold border ${
                isOnline
                  ? 'bg-emerald-50 text-emerald-700 border-emerald-100'
                  : 'bg-amber-50 text-amber-700 border-amber-100'
              }`}
              title={isOnline ? 'Online — data is syncing to the server' : 'Offline — data is saved locally and will sync when you reconnect'}
            >
              <span className={`relative flex h-1.5 w-1.5 ${isOnline ? '' : 'animate-pulse'}`}>
                <span className={`relative inline-flex rounded-full h-1.5 w-1.5 ${isOnline ? 'bg-emerald-500' : 'bg-amber-500'}`}></span>
              </span>
              {isOnline ? 'Online' : 'Offline'}
            </div>
          </div>
        </div>
      </header>

      {/* Main Body Stage */}
      <main className="flex-1 py-10 px-4 sm:px-6 lg:px-8">
        <div className="max-w-7xl mx-auto">
          <AnimatePresence mode="wait">
            {activeTab === 'portal' ? (
              <motion.div
                key="portal-view"
                initial={{ opacity: 0, y: 15 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -15 }}
                transition={{ duration: 0.25, ease: 'easeOut' }}
              >
                <ClockInOutForm
                  employees={employees}
                  logs={logs}
                  appName={appName}
                  logoSrc={logoSrc}
                  onRegisterEmployee={handleRegisterEmployee}
                  onClockAction={handleClockAction}
                  onReplyQuery={handleReplyQuery}
                  onNavigateToDashboard={() => setActiveTab('admin')}
                  requireQr={requireQr}
                />
              </motion.div>
            ) : (
              <motion.div
                key="admin-view"
                initial={{ opacity: 0, y: 15 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -15 }}
                transition={{ duration: 0.25, ease: 'easeOut' }}
              >
                <AdminDashboard
                  logs={logs}
                  employees={employees}
                  appName={appName}
                  logoSrc={logoSrc}
                  onUpdateBranding={handleUpdateBranding}
                  onClearLogs={handleClearLogs}
                  onResetLogs={handleResetLogs}
                  onAddEmployee={handleRegisterEmployee}
                  onEditEmployee={handleEditEmployee}
                  onRemoveEmployee={handleRemoveEmployee}
                  onBlockEmployee={handleBlockEmployee}
                  onUnblockEmployee={handleUnblockEmployee}
                  onUpdateLatenessApproval={handleUpdateLatenessApproval}
                  onNavigateBack={() => setActiveTab('portal')}
                  requireQr={requireQr}
                  onToggleRequireQr={handleToggleRequireQr}
                  superAdmins={superAdmins}
                  onUpdateSuperAdmins={handleUpdateSuperAdmins}
                />
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </main>

      {/* Footer Design */}
      <footer className="bg-white border-t border-slate-100 py-8 px-4 text-center mt-12">
        <div className="max-w-md mx-auto space-y-3">
          <div className="flex items-center justify-center gap-1.5 text-slate-400 text-xs">
            <ShieldCheck className="w-4 h-4 text-slate-400" />
            <span>Secure Enterprise Architecture</span>
          </div>
          <p className="text-xs text-slate-500 font-medium leading-relaxed">
            Built by <span className="font-semibold text-slate-800">Afolabi Oluwadamilare Simeon</span>, Full Stack Developer
          </p>
          <div className="flex items-center justify-center gap-1.5 text-[10px] text-slate-300 font-mono">
            <span>v1.2.0</span>
            <span>•</span>
            <span>Local Database Synced</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
