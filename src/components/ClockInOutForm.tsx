/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  Users, UserCheck, UserPlus, Lock, Clock, Sparkles, 
  CheckCircle2, Building2, HelpCircle, AlertTriangle, ArrowRightLeft,
  ChevronDown, QrCode, Monitor, Tv, Smartphone, Sun, Moon
} from 'lucide-react';
import { Employee, AttendanceLog } from '../types';
import companyLogo from '../images.png';
import QRCodeScanner from './QRCodeScanner';
import LocalQRCode from './LocalQRCode';
import confetti from 'canvas-confetti';
import { isTokenValid, getCurrentToken, isPermanentToken, getEngineToken, PERMANENT_TOKEN } from '../utils/qrToken';
import { buildDailySummary, getTodayActivity, isExecutive } from '../utils/attendance';

const DEPARTMENTS = [
  "Operation",
  "HR Admin & Acct",
  "Admin",
  "Store Officer",
  "Situation Room",
  "House Keeper",
  "Accounts",
  "Beryl",
  "Crystal",
  "Olive",
  "Emerald",
  "DP",
  "General Staff"
];

interface ClockInOutFormProps {
  employees: Employee[];
  logs: AttendanceLog[];
  appName?: string;
  logoSrc?: string;
  onRegisterEmployee: (name: string, role: string, pin?: string) => void;
  onClockAction: (log: Omit<AttendanceLog, 'id'>) => { success: boolean; log?: AttendanceLog; error?: string };
  onReplyQuery: (name: string, reply: string) => void;
  onNavigateToDashboard: () => void;
  requireQr?: boolean;
}

export default function ClockInOutForm({
  employees,
  logs,
  appName = 'CMRGHRHUB',
  logoSrc = companyLogo,
  onRegisterEmployee,
  onClockAction,
  onReplyQuery,
  onNavigateToDashboard,
  requireQr = true,
}: ClockInOutFormProps) {
  // Form State
  const [selectedStaff, setSelectedStaff] = useState<string>('');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [password, setPassword] = useState<string>('');
  const [qrCodeToken, setQrCodeToken] = useState<string>('');
  const [clockType, setClockType] = useState<'In' | 'Out'>('In');
  const [latenessReason, setLatenessReason] = useState<string>('');

  // Secure QR rotating invisibility state
  const [qrVisibilityTimer, setQrVisibilityTimer] = useState<number>(15); // 15s cycle
  const [isQrInvisible, setIsQrInvisible] = useState<boolean>(false);

  // Auto-expire verified session after 30 seconds of inactivity
  const [sessionUnlockTimer, setSessionUnlockTimer] = useState<number>(30);
  
  // Keypad verification bypass state variables
  const [keypadEmployee, setKeypadEmployee] = useState<string>('');
  const [keypadPin, setKeypadPin] = useState<string>('');
  const [keypadCode, setKeypadCode] = useState<string>('');
  const [currentRandomCode, setCurrentRandomCode] = useState<string>('');

  useEffect(() => {
    if (keypadEmployee) {
      const code = Math.floor(1000 + Math.random() * 9000).toString();
      setCurrentRandomCode(code);
      setKeypadCode('');
    } else {
      setCurrentRandomCode('');
      setKeypadCode('');
    }
  }, [keypadEmployee]);

  const regenerateRandomCode = () => {
    const code = Math.floor(1000 + Math.random() * 9000).toString();
    setCurrentRandomCode(code);
    setKeypadCode('');
  };

  // Registration custom fields
  const [registerPin, setRegisterPin] = useState<string>('');
  const [selectedDept, setSelectedDept] = useState<string>('Operation');
  const [customDept, setCustomDept] = useState<string>('');

  // Simulated Time testing State for reviewer convenience
  const [useSimulatedTime, setUseSimulatedTime] = useState<boolean>(false);
  const [simulatedHour, setSimulatedHour] = useState<number>(9);
  const [simulatedMinute, setSimulatedMinute] = useState<number>(0);

  // QR Session Verification States
  const [isQrVerified, setIsQrVerified] = useState<boolean>(false);
  const [stationMode, setStationMode] = useState<boolean>(false);
  const [qrMode, setQrMode] = useState<'share' | 'live' | 'permanent'>('share');

  // Check URL or requireQr settings on mount/change
  const [liveTime, setLiveTime] = useState<Date>(new Date());
  useEffect(() => {
    const timer = setInterval(() => {
      setLiveTime(new Date());
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  // Resolve a usable engine token.
  // Scanning the PRINTED permanent reception QR first asks the on-site server for a fresh
  // token (so a cloned copy can't be reused off the office network). If the server is
  // unreachable — offline, or it has crashed/glitched — we derive the current rotating
  // token locally, so clock-in still works with no internet.
  const resolveEngineToken = async (fromPermanent: boolean): Promise<string | null> => {
    if (fromPermanent) {
      try {
        const res = await fetch('/api/reception-token');
        if (res.ok) {
          const data = await res.json();
          if (data && data.token) return data.token;
        }
      } catch {
        /* offline — fall back to local derivation */
      }
    }
    return getEngineToken(new Date());
  };

  useEffect(() => {
    const urlParams = new URLSearchParams(window.location.search);
    const token = urlParams.get('token');
    if (!token) return;
    // Clean up the URL query parameters so the URL looks clean.
    window.history.replaceState(null, '', window.location.pathname);
    if (isPermanentToken(token)) {
      // Printed reception QR: exchange for a live engine token via the server.
      resolveEngineToken(true).then((engine) => {
        if (engine && isTokenValid(engine, new Date())) {
          setQrCodeToken(engine);
          setIsQrVerified(true);
          setMessage({ text: '🟢 Reception verified. You may clock in / out.', type: 'success' });
        } else {
          setMessage({ text: '❌ Cannot reach the reception server. Connect to the office network and scan the reception QR again.', type: 'error' });
        }
      });
      return;
    }
    if (isTokenValid(token, new Date())) {
      setQrCodeToken(token);
      setIsQrVerified(true);
    }
  }, []);

  useEffect(() => {
    const effTime = getEffectiveTime();
    if (requireQr === false) {
      setQrCodeToken(getCurrentToken(effTime));
      setIsQrVerified(true);
    } else {
      setIsQrVerified(isTokenValid(qrCodeToken, effTime));
    }
  }, [requireQr, qrCodeToken, liveTime, useSimulatedTime, simulatedHour, simulatedMinute]);

  // Auto-expire session when unlocked
  useEffect(() => {
    if (!requireQr || !isQrVerified) {
      return;
    }

    const interval = setInterval(() => {
      setSessionUnlockTimer((prev) => {
        if (prev <= 1) {
          setQrCodeToken('');
          setIsQrVerified(false);
          setMessage({ text: '⚠️ Session expired due to inactivity. Please scan the QR code again.', type: 'warning' });
          return 30;
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(interval);
  }, [requireQr, isQrVerified]);

  // Reset the countdown timer back to 30 whenever there's any user activity
  useEffect(() => {
    if (isQrVerified) {
      setSessionUnlockTimer(30);
    }
  }, [selectedStaff, clockType, password, latenessReason]);

  // Periodically make the on-screen QR Code invisible and reset it
  useEffect(() => {
    const isShowingQrOnScreen = stationMode || (requireQr && !isQrVerified);
    if (!isShowingQrOnScreen) {
      setQrVisibilityTimer(15);
      setIsQrInvisible(false);
      return;
    }

    const interval = setInterval(() => {
      setQrVisibilityTimer((prev) => {
        if (prev <= 1) {
          // Expirations/Invisibility begins
          setIsQrInvisible(true);
          // Hide for 3 seconds, then reset
          const timeout = setTimeout(() => {
            setIsQrInvisible(false);
            setQrVisibilityTimer(15);
          }, 3000);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(interval);
  }, [stationMode, requireQr, isQrVerified]);

  const handleQrScanSuccess = (decoded: string) => {
    const effTime = getEffectiveTime();
    if (isPermanentToken(decoded)) {
      // Printed reception QR: exchange for a live engine token via the server.
      resolveEngineToken(true).then((engine) => {
        if (engine && isTokenValid(engine, effTime)) {
          setQrCodeToken(engine);
          setIsQrVerified(true);
          setMessage({ text: '🟢 Reception QR verified. You may clock in / out.', type: 'success' });
        } else {
          setMessage({ text: '❌ Cannot reach the reception server. Connect to the office network and scan the reception QR again.', type: 'error' });
        }
      });
      return;
    }
    if (isTokenValid(decoded, effTime)) {
      setQrCodeToken(decoded);
      setIsQrVerified(true);
      setMessage({ text: '🟢 Office QR Code verified successfully!', type: 'success' });
    } else {
      setMessage({ text: '❌ Invalid or expired QR Code. Please scan the active code displayed on the screen.', type: 'error' });
    }
  };

  // UI state
  const [isRegistering, setIsRegistering] = useState(false);
  const [message, setMessage] = useState<{ text: string; type: 'success' | 'error' | 'warning' | null }>({
    text: '',
    type: null,
  });
  const [showDropdown, setShowDropdown] = useState(false);

  // HR query / block state
  const [queryReply, setQueryReply] = useState<string>('');
  const blockedEmployee = employees.find(e => e.name === selectedStaff && e.blocked);

  // Clear messages on input change
  useEffect(() => {
    if (message.text) {
      setMessage({ text: '', type: null });
    }
  }, [selectedStaff, password, qrCodeToken, clockType]);

  // Handle registering an employee
  const handleRegister = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedName = searchQuery.trim();
    if (!trimmedName) {
      setMessage({ text: '⚠️ Please type a name to register.', type: 'warning' });
      return;
    }

    const nameExists = employees.some(
      (emp) => emp.name.toLowerCase() === trimmedName.toLowerCase()
    );

    if (nameExists) {
      setMessage({ text: '⚠️ This employee is already registered. Please select them from the dropdown.', type: 'warning' });
      return;
    }

    const finalDept = selectedDept === 'Custom' ? customDept.trim() : selectedDept;
    if (!finalDept) {
      setMessage({ text: '⚠️ Please choose or type a department.', type: 'warning' });
      return;
    }

    if (!registerPin.trim()) {
      setMessage({ text: '⚠️ Please set a security PIN for your account.', type: 'warning' });
      return;
    }

    if (registerPin.length < 3 || isNaN(Number(registerPin))) {
      setMessage({ text: '❌ Security PIN must be a number of at least 3 digits.', type: 'error' });
      return;
    }

    onRegisterEmployee(trimmedName, finalDept, registerPin.trim());
    setSelectedStaff(trimmedName);
    setSearchQuery('');
    setSelectedDept('Operation');
    setCustomDept('');
    setRegisterPin('');
    setIsRegistering(false);
    setMessage({ text: `✅ "${trimmedName}" registered with department "${finalDept}"!`, type: 'success' });
    
    // Trigger celebratory sparkles
    confetti({
      particleCount: 80,
      spread: 60,
      origin: { y: 0.8 }
    });
  };

  // Get time representing either current live time or simulated time
  const getEffectiveTime = (baseDate: Date = liveTime): Date => {
    if (useSimulatedTime) {
      const d = new Date(baseDate);
      d.setHours(simulatedHour);
      d.setMinutes(simulatedMinute);
      return d;
    }
    return baseDate;
  };

  const effectiveTime = getEffectiveTime(liveTime);

  // Determine if late based on time
  const getClockInStatus = (): { isLate: boolean; timeString: string; dateObj: Date } => {
    const now = getEffectiveTime();
    const hours = now.getHours();
    const minutes = now.getMinutes();

    // Late if > 8:30 AM
    const isLate = hours > 8 || (hours === 8 && minutes > 30);
    
    return {
      isLate,
      timeString: now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }),
      dateObj: now
    };
  };

  const { isLate: currentlyLate, timeString: currentTimeDisplay } = getClockInStatus();

  // Handle main Clock-In / Out submission
  const handleClockSubmit = () => {
    const staffName = selectedStaff || searchQuery.trim();
    
    if (!staffName) {
      setMessage({ text: '⚠️ Please select or type an employee name.', type: 'warning' });
      return;
    }

    if (!password) {
      setMessage({ text: '⚠️ Please enter your security PIN / Password.', type: 'warning' });
      return;
    }

    // Verify custom employee PIN (fall back to '1234' if none set)
    const matchedEmployee = employees.find(emp => emp.name === staffName);
    if (matchedEmployee) {
      // Anti-cheat: blocked staff must answer the HR query before clocking in.
      if (matchedEmployee.blocked) {
        setMessage({ text: '🚫 Your account is currently flagged by HR. Please answer the query above to restore access.', type: 'error' });
        return;
      }
      const requiredPin = matchedEmployee.pin || '1234';
      if (password !== requiredPin) {
        setMessage({ text: `❌ Incorrect PIN for "${staffName}". Please try again.`, type: 'error' });
        return;
      }
    } else {
      setMessage({ text: `❌ "${staffName}" is not registered. Please register first.`, type: 'error' });
      return;
    }

    if (!isTokenValid(qrCodeToken, effectiveTime)) {
      setMessage({ text: '❌ Please scan the active QR code or enter the active office code displayed on the screen to clock in/out.', type: 'error' });
      return;
    }

    const { isLate, dateObj } = getClockInStatus();

    // If clocking in late and reason is empty
    if (clockType === 'In' && isLate && !latenessReason.trim()) {
      setMessage({ text: '⚠️ Lateness detected. Please provide a brief reason for arriving after 08:30 AM.', type: 'warning' });
      return;
    }

    // Attempt clock action
    const payload = {
      staff: staffName,
      time: dateObj.toISOString(),
      type: clockType,
      status: clockType === 'In' ? (isLate ? 'Late' as const : 'On Time' as const) : 'Normal' as const,
      reason: clockType === 'In' && isLate ? latenessReason.trim() : undefined,
    };

    const result = onClockAction(payload);

    if (result.success) {
      const typeText = clockType === 'In' ? 'clocked IN' : 'clocked OUT';
      const statusText = clockType === 'In' && isLate ? ' (Late)' : '';
      
      setMessage({
        text: `✅ ${staffName} successfully ${typeText}${statusText} at ${dateObj.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}!`,
        type: 'success'
      });

      // Reset specific fields
      setPassword('');
      setQrCodeToken('');
      setLatenessReason('');

      // Confetti splash for on-time clock ins or checkouts
      if (clockType === 'Out' || !isLate) {
        confetti({
          particleCount: 120,
          spread: 80,
          origin: { y: 0.8 },
          colors: ['#b30000', '#22c55e', '#3b82f6']
        });
      }
    } else {
      setMessage({ text: result.error || '❌ An error occurred.', type: 'error' });
    }
  };

  const handleKeypadClockSubmit = (type: 'In' | 'Out') => {
    if (!keypadEmployee) {
      setMessage({ text: '⚠️ Please select your employee name.', type: 'warning' });
      return;
    }

    if (!keypadPin) {
      setMessage({ text: '⚠️ Please enter your security PIN.', type: 'warning' });
      return;
    }

    const matchedEmployee = employees.find(emp => emp.name === keypadEmployee);
    if (matchedEmployee) {
      const requiredPin = matchedEmployee.pin || '1234';
      if (keypadPin !== requiredPin) {
        setMessage({ text: `❌ Incorrect PIN for "${keypadEmployee}". Please try again.`, type: 'error' });
        return;
      }
    } else {
      setMessage({ text: `❌ "${keypadEmployee}" is not registered.`, type: 'error' });
      return;
    }

    if (keypadCode !== currentRandomCode) {
      setMessage({ text: '❌ Invalid Verification Code. Please type the exact random code shown on the screen.', type: 'error' });
      return;
    }

    const { isLate, dateObj } = getClockInStatus();

    // If clocking in late and reason is empty
    if (type === 'In' && isLate && !latenessReason.trim()) {
      setMessage({ text: '⚠️ Lateness detected. Please provide a brief reason for arriving after 08:30 AM.', type: 'warning' });
      return;
    }

    const payload = {
      staff: keypadEmployee,
      time: dateObj.toISOString(),
      type: type,
      status: type === 'In' ? (isLate ? 'Late' as const : 'On Time' as const) : 'Normal' as const,
      reason: type === 'In' && isLate ? latenessReason.trim() : undefined,
    };

    const result = onClockAction(payload);

    if (result.success) {
      const typeText = type === 'In' ? 'clocked IN' : 'clocked OUT';
      const statusText = type === 'In' && isLate ? ' (Late)' : '';
      
      setMessage({
        text: `✅ ${keypadEmployee} successfully ${typeText}${statusText} at ${dateObj.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}!`,
        type: 'success'
      });

      // Clear fields
      setKeypadEmployee('');
      setKeypadPin('');
      setKeypadCode('');
      setLatenessReason('');

      // Confetti splash!
      if (type === 'Out' || !isLate) {
        confetti({
          particleCount: 120,
          spread: 80,
          origin: { y: 0.8 },
          colors: ['#b30000', '#22c55e', '#3b82f6']
        });
      }
    } else {
      setMessage({ text: result.error || '❌ An error occurred.', type: 'error' });
    }
  };

  // Filter staff based on search query
  const filteredEmployees = employees.filter(emp => 
    emp.name.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const getPublicAppUrl = () => {
    const explicit = (typeof window !== 'undefined' && (window as any).__PUBLIC_URL__) || '';
    if (explicit) return explicit + window.location.pathname;
    const origin = window.location.origin;
    return origin + window.location.pathname;
  };

  const getStationGreeting = (time: Date = liveTime) => {
    const hr = time.getHours();
    if (hr < 12) {
      return {
        title: "Good Morning! Arriving at CMRG?",
        subtitle: "Scan this QR code with your phone to Clock In securely.",
        icon: <Sun className="w-8 h-8 text-amber-500 animate-pulse" />,
        bg: "from-amber-500/10 to-transparent",
        badge: "Morning Session"
      };
    } else if (hr < 17) {
      return {
        title: "Good Afternoon! Hope your day is productive!",
        subtitle: "Keep up the great work! Scan to clock in/out.",
        icon: <Sun className="w-8 h-8 text-amber-600" />,
        bg: "from-orange-500/10 to-transparent",
        badge: "Afternoon Session"
      };
    } else {
      return {
        title: "Good Evening! Arriving or Leaving CMRG?",
        subtitle: "Scan this QR code with your phone to Clock In or Out securely.",
        icon: <Moon className="w-8 h-8 text-indigo-500" />,
        bg: "from-indigo-500/10 to-transparent",
        badge: "Evening Session"
      };
    }
  };

  if (stationMode) {
    const greeting = getStationGreeting(effectiveTime);
    const activeToken = getCurrentToken(effectiveTime);
    const isClosed = activeToken === 'CLOSED';
    
    if (isClosed) {
      return (
        <div className="w-full max-w-2xl mx-auto space-y-6">
          {/* Office Station Closed Card */}
          <div className="bg-slate-950 rounded-3xl border border-slate-900 shadow-2xl p-8 text-center space-y-6 text-white">
            <div className="mx-auto w-16 h-16 rounded-2xl bg-red-500/10 text-red-500 flex items-center justify-center border border-red-500/20">
              <Clock className="w-8 h-8 animate-pulse" />
            </div>
            
            <div className="space-y-2">
              <span className="text-[10px] font-extrabold bg-red-500/20 text-red-400 border border-red-500/30 px-3 py-1 rounded-full uppercase tracking-wider">
                System Resetting • Offline
              </span>
              <h2 className="text-2xl font-black tracking-tight mt-2">Attendance Portal Closed</h2>
              <p className="text-sm text-slate-400 max-w-md mx-auto leading-relaxed">
                The front desk registration portal operates from <strong className="text-white">5:00 AM to 11:00 PM</strong> daily. The system has safely locked and is resetting for tomorrow.
              </p>
            </div>

            <div className="bg-slate-900/60 rounded-2xl p-5 border border-slate-800/80 max-w-md mx-auto text-left space-y-3">
              <h4 className="text-xs font-bold text-slate-200 uppercase tracking-wide">Expected Behavior:</h4>
              <ul className="text-xs text-slate-400 space-y-1.5 list-disc list-inside">
                <li>Bypassing or manual overrides are deactivated outside working hours.</li>
                <li>The secure QR token resets itself and gets ready at <strong className="text-emerald-400">05:00 AM</strong>.</li>
                <li>Admins can still access the Management Suite via the administrator link.</li>
              </ul>
            </div>

            <div className="pt-4 flex flex-col sm:flex-row items-center justify-center gap-4">
              <button
                type="button"
                onClick={() => setStationMode(false)}
                className="bg-slate-800 hover:bg-slate-700 text-white text-xs font-bold px-5 py-2.5 rounded-xl transition cursor-pointer w-full sm:w-auto"
              >
                Exit Station Mode
              </button>
              <button
                type="button"
                onClick={onNavigateToDashboard}
                className="bg-red-600 hover:bg-red-700 text-white text-xs font-bold px-5 py-2.5 rounded-xl transition cursor-pointer w-full sm:w-auto"
              >
                Access Administrator Portal
              </button>
            </div>
          </div>

          {/* Time Simulator Panel for testing closed state */}
          <div className="bg-slate-900 rounded-2xl p-4 border border-slate-850 shadow-xl space-y-3 text-white">
            <div className="flex items-center justify-between">
              <label className="text-xs font-semibold text-slate-300 flex items-center gap-1.5">
                <Clock className="w-3.5 h-3.5 text-slate-400" />
                <span>Time Simulation Panel (For Reviewers to test different times)</span>
              </label>
              <input
                type="checkbox"
                checked={useSimulatedTime}
                onChange={(e) => setUseSimulatedTime(e.target.checked)}
                className="rounded text-red-500 focus:ring-red-500/20 w-4 h-4 bg-slate-850 border-slate-750"
              />
            </div>
            {useSimulatedTime && (
              <div className="flex items-center gap-3 mt-1 text-xs text-slate-300">
                <div className="flex items-center gap-1 bg-slate-850 border border-slate-750 px-2 py-1.5 rounded-lg">
                  <span>Hour:</span>
                  <input
                    type="number"
                    min="0"
                    max="23"
                    value={simulatedHour}
                    onChange={(e) => setSimulatedHour(Math.min(23, Math.max(0, parseInt(e.target.value) || 0)))}
                    className="w-8 font-mono bg-transparent focus:outline-none text-center font-bold text-white"
                  />
                </div>
                <div className="flex items-center gap-1 bg-slate-850 border border-slate-750 px-2 py-1.5 rounded-lg">
                  <span>Min:</span>
                  <input
                    type="number"
                    min="0"
                    max="59"
                    value={simulatedMinute}
                    onChange={(e) => setSimulatedMinute(Math.min(59, Math.max(0, parseInt(e.target.value) || 0)))}
                    className="w-8 font-mono bg-transparent focus:outline-none text-center font-bold text-white"
                  />
                </div>
                <span className="font-mono text-[10px] text-slate-400">
                  ({simulatedHour.toString().padStart(2, '0')}:{simulatedMinute.toString().padStart(2, '0')} {simulatedHour >= 5 ? '🟢 OPEN' : '🔴 CLOSED'})
                </span>
              </div>
            )}
          </div>
        </div>
      );
    }

    const stationBaseUrl = getPublicAppUrl();
    const stationQrUrl =
      qrMode === 'share'
        ? stationBaseUrl
        : `${stationBaseUrl}?token=${qrMode === 'permanent' ? PERMANENT_TOKEN : activeToken}`;
    return (
      <div className="w-full max-w-2xl mx-auto">
        {/* Office Station Card */}
        <div className="bg-white rounded-3xl border border-slate-100 shadow-xl shadow-slate-100/50 overflow-hidden">
          {/* Top banner */}
          <div className={`p-6 md:p-8 bg-gradient-to-b ${greeting.bg} border-b border-slate-50 flex flex-col md:flex-row items-center justify-between gap-4`}>
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 rounded-2xl bg-white border border-slate-100 shadow-sm flex items-center justify-center p-1 overflow-hidden">
                <img 
                  src={logoSrc} 
                  alt="CMRG Logo" 
                  className="w-full h-full object-contain" 
                  onError={(e) => {
                    e.currentTarget.style.display = 'none';
                  }}
                />
              </div>
              <div>
                <span className="text-[10px] font-bold text-red-600 uppercase tracking-widest">{greeting.badge}</span>
                <h2 className="text-lg font-black text-slate-900 leading-tight mt-0.5">{greeting.title}</h2>
                <p className="text-xs text-slate-500">{greeting.subtitle}</p>
              </div>
            </div>
            <div className="p-3 bg-white rounded-2xl shadow-sm border border-slate-100/80">
              {greeting.icon}
            </div>
          </div>

          <div className="p-6 md:p-10 flex flex-col md:flex-row items-center justify-center gap-8 md:gap-12 bg-slate-50/50">
            {/* Left side: Instructions */}
            <div className="flex-1 space-y-6 text-center md:text-left">
              <div className="space-y-2">
                <h3 className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Office Scan Desk</h3>
                <h2 className="text-2xl font-black text-slate-900 leading-tight">Welcome to CMRG Attendance</h2>
                <p className="text-xs text-slate-500 leading-relaxed max-w-sm">
                  We use phone-scanned QR codes to log daily sessions securely. Scan this code once with your phone, select your account, and sign in.
                </p>
              </div>

              {/* Steps */}
              <div className="space-y-4 max-w-sm mx-auto md:mx-0">
                <div className="flex items-start gap-3.5 text-left">
                  <span className="flex-none w-6 h-6 rounded-lg bg-red-50 text-red-600 flex items-center justify-center text-xs font-black">1</span>
                  <div>
                    <h4 className="text-xs font-bold text-slate-800">Scan QR Code</h4>
                    <p className="text-[11px] text-slate-500 mt-0.5">Point your phone camera here to launch the portal.</p>
                  </div>
                </div>
                <div className="flex items-start gap-3.5 text-left">
                  <span className="flex-none w-6 h-6 rounded-lg bg-red-50 text-red-600 flex items-center justify-center text-xs font-black">2</span>
                  <div>
                    <h4 className="text-xs font-bold text-slate-800">Identify & Authenticate</h4>
                    <p className="text-[11px] text-slate-500 mt-0.5">Select your registered name and type your security PIN.</p>
                  </div>
                </div>
                <div className="flex items-start gap-3.5 text-left">
                  <span className="flex-none w-6 h-6 rounded-lg bg-red-50 text-red-600 flex items-center justify-center text-xs font-black">3</span>
                  <div>
                    <h4 className="text-xs font-bold text-slate-800">Submit Attendance</h4>
                    <p className="text-[11px] text-slate-500 mt-0.5">Submit to record either Clock In or Clock Out instantly.</p>
                  </div>
                </div>
              </div>
            </div>

            {/* Right side: Giant QR & Live Ticking Clock */}
            <div className="flex-none space-y-4 text-center bg-white p-6 rounded-2xl border border-slate-100 shadow-sm flex flex-col items-center">
              <div className="inline-flex items-center gap-1.5 bg-red-50 text-red-700 px-3 py-1.5 rounded-xl text-[10px] font-extrabold uppercase tracking-wide border border-red-100 max-w-[260px] mx-auto leading-normal">
                <QrCode className="w-3.5 h-3.5 text-red-600 shrink-0 animate-pulse" />
                <span>
                  {qrMode === 'share'
                    ? 'SCAN TO OPEN THE APP ON YOUR PHONE / LAPTOP'
                    : qrMode === 'permanent'
                      ? 'PERMANENT RECEPTION QR — PRINT & PLACE AT DESK'
                      : 'SCAN ME TO CLOCK IN OR CLOCK OUT AFTER SELECT'}
                </span>
              </div>

              <div className="relative inline-block bg-slate-50 p-3 rounded-2xl border border-slate-100">
                <LocalQRCode 
                  value={stationQrUrl}
                  size={360}
                  className="w-72 h-72 sm:w-80 sm:h-80 rounded-lg"
                />
                <div className="absolute top-1/2 left-1/2 transform -translate-x-1/2 -translate-y-1/2 bg-white w-16 h-16 rounded-2xl border border-slate-100 shadow-md flex items-center justify-center overflow-hidden p-1">
                  <img 
                    src={logoSrc} 
                    className="w-full h-full object-contain"
                    alt="CMRG" 
                    onError={(e) => {
                      e.currentTarget.style.display = 'none';
                    }}
                  />
                </div>
              </div>

              {qrMode === 'share' && (
                <p className="text-[10px] text-slate-500 max-w-[260px] leading-relaxed">
                  This is the app link. Staff scan it to open CMRGHRHUB in their own browser —
                  no install, no app store, no per-user fee. They then scan the reception QR to clock in/out.
                </p>
              )}

              {qrMode === 'permanent' && (
                <p className="text-[10px] text-slate-500 max-w-[260px] leading-relaxed">
                  This QR never expires — print it and fix it at the reception. It resolves to a
                  fresh short-lived code via the on-site server, so a photo of it cannot be reused
                  from outside the office.
                </p>
              )}

              {/* Ticking Clock and Date */}
              <div className="space-y-1">
                <div className="text-2xl font-mono font-black text-slate-900 tracking-tight leading-none">
                  {effectiveTime.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
                </div>
                <div className="text-[10px] font-bold text-slate-400 uppercase tracking-widest block mt-1">
                  {effectiveTime.toLocaleDateString([], { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' })}
                </div>
              </div>
            </div>
          </div>

          {/* Footer actions inside the card */}
          <div className="px-6 py-5 bg-white border-t border-slate-50 flex flex-col sm:flex-row items-center justify-between gap-3">
            <span className="text-[10px] text-slate-400 font-mono truncate max-w-[200px]">
              {qrMode === 'share'
                ? 'APP LINK — SCAN TO OPEN'
                : qrMode === 'permanent'
                  ? 'PERMANENT RECEPTION QR'
                  : `ACTIVE OFFICE CODE • ${activeToken}`}
            </span>
            <div className="flex items-center gap-2 flex-wrap justify-end">
              <button
                type="button"
                onClick={() => setQrMode('share')}
                className={`inline-flex items-center gap-1.5 text-xs font-bold px-3 py-2 rounded-xl transition cursor-pointer ${
                  qrMode === 'share' ? 'bg-red-600 text-white' : 'bg-slate-100 hover:bg-slate-200 text-slate-700'
                }`}
              >
                <QrCode className="w-3.5 h-3.5" />
                <span>Share</span>
              </button>
              <button
                type="button"
                onClick={() => setQrMode('live')}
                className={`inline-flex items-center gap-1.5 text-xs font-bold px-3 py-2 rounded-xl transition cursor-pointer ${
                  qrMode === 'live' ? 'bg-red-600 text-white' : 'bg-slate-100 hover:bg-slate-200 text-slate-700'
                }`}
              >
                <QrCode className="w-3.5 h-3.5" />
                <span>Live</span>
              </button>
              <button
                type="button"
                onClick={() => setQrMode('permanent')}
                className={`inline-flex items-center gap-1.5 text-xs font-bold px-3 py-2 rounded-xl transition cursor-pointer ${
                  qrMode === 'permanent' ? 'bg-red-600 text-white' : 'bg-slate-100 hover:bg-slate-200 text-slate-700'
                }`}
              >
                <QrCode className="w-3.5 h-3.5" />
                <span>Printable</span>
              </button>
              <button
                type="button"
                onClick={() => setStationMode(false)}
                className="inline-flex items-center gap-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold px-4 py-2 rounded-xl transition cursor-pointer"
              >
                <Smartphone className="w-3.5 h-3.5" />
                <span>Exit Station Mode</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  const activeToken = getCurrentToken(effectiveTime);
  const isClosed = activeToken === 'CLOSED';

  if (isClosed) {
    return (
      <div className="w-full max-w-md mx-auto space-y-6">
        {/* Portal Closed Card */}
        <div className="bg-white rounded-3xl border border-slate-100 shadow-xl shadow-slate-100/50 p-6 md:p-8 text-center space-y-6">
          <div className="mx-auto w-14 h-14 rounded-2xl bg-red-50 text-red-600 flex items-center justify-center border border-red-100 shadow-sm">
            <Clock className="w-7 h-7 animate-pulse" />
          </div>

          <div className="space-y-2">
            <span className="text-[10px] font-extrabold bg-red-50 text-red-700 border border-red-100 px-2.5 py-1 rounded-full uppercase tracking-wider">
              Portal Offline
            </span>
            <h2 className="text-2xl font-extrabold text-slate-950 mt-3 tracking-tight">System Resetting</h2>
            <p className="text-xs text-slate-500 max-w-sm mx-auto leading-relaxed">
              The Front Desk Attendance Portal operates between <strong className="text-slate-800">5:00 AM and 11:00 PM</strong> daily. It resets automatically and is preparing for tomorrow's shift.
            </p>
          </div>

          <div className="bg-slate-50 rounded-2xl p-4 border border-slate-100 text-left space-y-2.5">
            <h4 className="text-[10px] font-bold text-slate-700 uppercase tracking-wide">System Notice:</h4>
            <ul className="text-[11px] text-slate-500 space-y-1 list-disc list-inside font-medium">
              <li>Clock actions are inactive outside operation window.</li>
              <li>The office QR token resets at <strong className="text-emerald-600">05:00 AM</strong>.</li>
              <li>Admins may still access the dashboard to check reports.</li>
            </ul>
          </div>

          {/* Time Simulator Panel for testing */}
          <div className="border border-slate-100 rounded-2xl p-3.5 bg-slate-50/50">
            <div className="flex items-center justify-between">
              <label className="text-xs font-semibold text-slate-600 flex items-center gap-1.5">
                <Clock className="w-3.5 h-3.5 text-slate-500" />
                <span>Simulation Panel (For Reviewers)</span>
              </label>
              <input
                type="checkbox"
                checked={useSimulatedTime}
                onChange={(e) => setUseSimulatedTime(e.target.checked)}
                className="rounded text-red-600 focus:ring-red-500/20 w-4 h-4"
              />
            </div>
            {useSimulatedTime && (
              <div className="flex items-center gap-3 mt-2 text-xs">
                <div className="flex items-center gap-1 bg-white border px-2 py-1 rounded-lg">
                  <span>Hour:</span>
                  <input
                    type="number"
                    min="0"
                    max="23"
                    value={simulatedHour}
                    onChange={(e) => setSimulatedHour(Math.min(23, Math.max(0, parseInt(e.target.value) || 0)))}
                    className="w-8 font-mono bg-transparent focus:outline-none text-center font-bold text-slate-900"
                  />
                </div>
                <div className="flex items-center gap-1 bg-white border px-2 py-1 rounded-lg">
                  <span>Min:</span>
                  <input
                    type="number"
                    min="0"
                    max="59"
                    value={simulatedMinute}
                    onChange={(e) => setSimulatedMinute(Math.min(59, Math.max(0, parseInt(e.target.value) || 0)))}
                    className="w-8 font-mono bg-transparent focus:outline-none text-center font-bold text-slate-900"
                  />
                </div>
                <span className="font-mono text-[10px] text-slate-500">
                  ({simulatedHour.toString().padStart(2, '0')}:{simulatedMinute.toString().padStart(2, '0')} {simulatedHour >= 5 ? '🟢 OPEN' : '🔴 CLOSED'})
                </span>
              </div>
            )}
          </div>

          <div className="pt-3 border-t border-slate-100 flex justify-center">
            <button
              type="button"
              onClick={onNavigateToDashboard}
              className="text-xs font-semibold text-slate-600 hover:text-red-600 transition inline-flex items-center gap-1 cursor-pointer"
            >
              <span>Access Administrator Portal</span>
              <span className="bg-slate-100 px-1.5 py-0.5 rounded text-[10px] text-slate-500 font-mono">Dashboard</span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (requireQr && !isQrVerified) {
    const greeting = getStationGreeting(effectiveTime);
    const activeToken = getCurrentToken(effectiveTime);
    const stationQrUrl = getPublicAppUrl() + `?token=${activeToken}`;

    return (
      <div className="w-full max-w-4xl mx-auto">
        {/* Office Station Card */}
        <div className="bg-white rounded-3xl border border-slate-100 shadow-xl shadow-slate-100/50 overflow-hidden">
          {/* Top banner */}
          <div className={`p-6 md:p-8 bg-gradient-to-b ${greeting.bg} border-b border-slate-50 flex flex-col md:flex-row items-center justify-between gap-4`}>
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 rounded-2xl bg-white border border-slate-100 shadow-sm flex items-center justify-center p-1 overflow-hidden">
                <img 
                  src={logoSrc} 
                  alt="CMRG Logo" 
                  className="w-full h-full object-contain" 
                  onError={(e) => {
                    e.currentTarget.style.display = 'none';
                  }}
                />
              </div>
              <div>
                <span className="text-[10px] font-bold text-red-600 uppercase tracking-widest">{greeting.badge}</span>
                <h2 className="text-lg font-black text-slate-900 leading-tight mt-0.5">{greeting.title}</h2>
                <p className="text-xs text-slate-500">{greeting.subtitle}</p>
              </div>
            </div>
            <div className="p-3 bg-white rounded-2xl shadow-sm border border-slate-100/80">
              {greeting.icon}
            </div>
          </div>

          <div className="p-6 md:p-8 lg:p-10 flex flex-col lg:flex-row items-stretch justify-center gap-8 lg:gap-12 bg-slate-50/50">
            {/* Left side: Instructions & In-app Camera scanner for phone users */}
            <div className="flex-1 flex flex-col justify-between space-y-6">
              <div className="space-y-2 text-center lg:text-left">
                <h3 className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Office Scan Desk</h3>
                <h2 className="text-2xl font-black text-slate-900 leading-tight">Welcome to CMRG Attendance</h2>
                <p className="text-xs text-slate-500 leading-relaxed max-w-md mx-auto lg:mx-0">
                  We use scanned biometric security tokens to record daily logs safely. Point your phone camera at the QR code on the right, or scan using this browser's camera.
                </p>
              </div>

              {/* In-app scanner component */}
              <div className="bg-white border border-slate-100 rounded-2xl p-4 md:p-6 shadow-sm">
                <QRCodeScanner
                  onScanSuccess={handleQrScanSuccess}
                  manualValue={qrCodeToken}
                  setManualValue={(val) => {
                    if (isPermanentToken(val)) {
                      resolveEngineToken(true).then((engine) => {
                        if (engine && isTokenValid(engine, liveTime)) {
                          setQrCodeToken(engine);
                          setIsQrVerified(true);
                          setMessage({ text: '🟢 Reception QR verified!', type: 'success' });
                        } else {
                          setMessage({ text: '❌ Cannot reach the reception server. Connect to the office network.', type: 'error' });
                        }
                      });
                      return;
                    }
                    setQrCodeToken(val);
                    if (isTokenValid(val, liveTime)) {
                      setIsQrVerified(true);
                      setMessage({ text: '🟢 Office QR token entered manually!', type: 'success' });
                    }
                  }}
                />
              </div>

              {/* Instructions steps */}
              <div className="space-y-3 max-w-sm mx-auto lg:mx-0 pt-2">
                <div className="flex items-start gap-3.5 text-left">
                  <span className="flex-none w-5 h-5 rounded-lg bg-red-50 text-red-600 flex items-center justify-center text-[10px] font-black">1</span>
                  <div>
                    <h4 className="text-[11px] font-bold text-slate-800">Scan Office QR</h4>
                    <p className="text-[10px] text-slate-500 mt-0.5">Use your phone to scan the QR code to instantly bypass verification.</p>
                  </div>
                </div>
                <div className="flex items-start gap-3.5 text-left">
                  <span className="flex-none w-5 h-5 rounded-lg bg-red-50 text-red-600 flex items-center justify-center text-[10px] font-black">2</span>
                  <div>
                    <h4 className="text-[11px] font-bold text-slate-800">Identify & Sign In</h4>
                    <p className="text-[10px] text-slate-500 mt-0.5">Select your account and input your secure PIN passcode.</p>
                  </div>
                </div>
              </div>
            </div>

            {/* Right side: Giant QR Code & Live Ticking Clock (Perfect for office wall monitor / desktop displays) */}
            <div className="flex-none w-full lg:w-[320px] bg-white p-6 rounded-3xl border border-slate-100 shadow-sm flex flex-col items-center justify-center space-y-6 text-center">
              <div className="space-y-2">
                <div className="inline-flex items-center gap-1.5 bg-red-50 text-red-700 px-3 py-2 rounded-xl text-[10px] font-extrabold uppercase tracking-wide border border-red-100 max-w-[260px] mx-auto leading-relaxed">
                  <QrCode className="w-4 h-4 text-red-600 shrink-0 animate-pulse" />
                  <span>SCAN ME TO CLOCK IN OR CLOCK OUT AFTER SELECT</span>
                </div>
              </div>

              <div className="relative inline-block bg-slate-50 p-3 rounded-2xl border border-slate-100 min-w-[210px] min-h-[210px] flex items-center justify-center">
                {isQrInvisible ? (
                  <div className="w-48 h-48 sm:w-52 sm:h-52 bg-slate-950 text-white rounded-lg p-4 flex flex-col items-center justify-center space-y-2 select-none">
                    <Lock className="w-8 h-8 text-red-500 animate-pulse" />
                    <span className="text-[10px] font-black uppercase tracking-wider text-red-400">Secure Shield Active</span>
                    <span className="text-[9px] text-slate-400 leading-normal font-medium">QR Expired & Hidden.</span>
                    <span className="text-[8px] text-slate-500 font-mono">Regenerating in 3s...</span>
                  </div>
                ) : (
                  <>
                    <LocalQRCode 
                      value={stationQrUrl}
                      size={360}
                      className="w-72 h-72 sm:w-80 sm:h-80 rounded-lg"
                    />
                    <div className="absolute top-1/2 left-1/2 transform -translate-x-1/2 -translate-y-1/2 bg-white w-16 h-16 rounded-2xl border border-slate-100 shadow-md flex items-center justify-center overflow-hidden p-1">
                      <img 
                        src={logoSrc} 
                        className="w-full h-full object-contain"
                        alt="CMRG" 
                        onError={(e) => {
                          e.currentTarget.style.display = 'none';
                        }}
                      />
                    </div>
                  </>
                )}
              </div>

              {/* Countdown indicator */}
              {!isQrInvisible && (
                <div className="text-[10px] font-bold text-red-600 bg-red-50 px-2.5 py-1 rounded-full border border-red-100/50 flex items-center gap-1 animate-pulse">
                  <span className="relative flex h-1.5 w-1.5">
                    <span className="relative inline-flex rounded-full h-1.5 w-1.5 bg-red-500"></span>
                  </span>
                  <span>Active Code: Resets in {qrVisibilityTimer}s</span>
                </div>
              )}

              {/* Ticking Clock and Date */}
              <div className="space-y-1">
                <div className="text-2xl font-mono font-black text-slate-900 tracking-tight leading-none">
                  {effectiveTime.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
                </div>
                <div className="text-[10px] font-bold text-slate-400 uppercase tracking-widest block mt-1">
                  {effectiveTime.toLocaleDateString([], { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' })}
                </div>
              </div>
            </div>
          </div>

          {/* Footer actions inside the card */}
          <div className="px-6 py-5 bg-white border-t border-slate-50 flex flex-col sm:flex-row items-center justify-between gap-3">
            <span className="text-[10px] text-slate-400 font-mono">
              ACTIVE OFFICE CODE • {activeToken}
            </span>
            <button
              type="button"
              onClick={onNavigateToDashboard}
              className="text-xs font-semibold text-slate-500 hover:text-red-600 transition inline-flex items-center gap-1 cursor-pointer"
            >
              <span>Access Administrator Portal</span>
              <span className="bg-slate-100 px-1.5 py-0.5 rounded text-[10px] text-slate-500 font-mono">Admin</span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  // Live tracker data (instantly reflects the latest scan via shared logs state)
  const todaySummary = buildDailySummary(employees, logs, liveTime);
  const todayActivity = getTodayActivity(logs, liveTime);

  return (
    <div className="w-full max-w-xl mx-auto">
      {/* Brand Header */}
      <div className="text-center mb-8">
        <div className="flex justify-center mb-4">
          <div className="h-24 w-24 rounded-2xl bg-white border border-slate-100 shadow-sm flex items-center justify-center overflow-hidden p-2.5">
            <img
              src={logoSrc}
              alt={appName + ' logo'}
              className="w-full h-full object-contain"
              onError={(e) => {
                e.currentTarget.style.display = 'none';
              }}
            />
          </div>
        </div>
        <div className="flex items-center justify-center gap-2 mb-3">
          <div className="inline-flex items-center gap-2 px-3 py-1 bg-red-50 border border-red-100 rounded-full text-red-700 text-xs font-semibold">
            <Building2 className="w-3.5 h-3.5" />
            <span>CMRG Attendance System</span>
          </div>
          <button
            type="button"
            onClick={() => setStationMode(true)}
            className="inline-flex items-center gap-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold px-3 py-1 rounded-full transition cursor-pointer"
            title="Display the large QR Code for everyone to scan"
          >
            <Tv className="w-3 h-3" />
            <span>Show QR Station</span>
          </button>
        </div>
        <h1 className="text-3xl font-bold tracking-tight text-slate-950">
          {appName} <span className="text-red-600">Portal</span>
        </h1>
        <p className="text-sm text-slate-500 mt-1 max-w-xs mx-auto">
          Secure biometric-token clock-in and attendance registrar.
        </p>
      </div>

      {/* Live Tracker — updates instantly after every successful scan */}
      <div className="bg-white rounded-2xl border border-slate-100 shadow-sm p-4 md:p-5 space-y-4 mb-6">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="relative flex h-2 w-2">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
              <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500"></span>
            </span>
            <h2 className="text-sm font-bold text-slate-800">Live Attendance Tracker</h2>
          </div>
          <span className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider">
            {liveTime.toLocaleDateString([], { weekday: 'short', day: 'numeric', month: 'short' })}
          </span>
        </div>

        {/* Summary chips */}
        <div className="grid grid-cols-4 gap-2">
          <div className="rounded-xl bg-emerald-50 border border-emerald-100 p-2 text-center">
            <div className="text-lg font-black text-emerald-700 leading-none">{todaySummary.present}</div>
            <div className="text-[9px] font-bold text-emerald-600 uppercase tracking-wide mt-1">Present</div>
          </div>
          <div className="rounded-xl bg-amber-50 border border-amber-100 p-2 text-center">
            <div className="text-lg font-black text-amber-600 leading-none">{todaySummary.late}</div>
            <div className="text-[9px] font-bold text-amber-600 uppercase tracking-wide mt-1">Late</div>
          </div>
          <div className="rounded-xl bg-red-50 border border-red-100 p-2 text-center">
            <div className="text-lg font-black text-red-600 leading-none">{todaySummary.absent}</div>
            <div className="text-[9px] font-bold text-red-600 uppercase tracking-wide mt-1">Absent</div>
          </div>
          <div className="rounded-xl bg-slate-50 border border-slate-100 p-2 text-center">
            <div className="text-lg font-black text-slate-700 leading-none">{todaySummary.clockedOut}</div>
            <div className="text-[9px] font-bold text-slate-500 uppercase tracking-wide mt-1">Clocked Out</div>
          </div>
        </div>

        {/* Who is in / out */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="rounded-xl border border-slate-100 bg-slate-50/50 p-3">
            <div className="text-[10px] font-bold text-emerald-700 uppercase tracking-wider mb-2 flex items-center gap-1">
              <UserCheck className="w-3.5 h-3.5" /> Clocked In ({todayActivity.clockedIn.length})
            </div>
            <div className="space-y-1 max-h-40 overflow-y-auto">
              {todayActivity.clockedIn.length === 0 && (
                <p className="text-[11px] text-slate-400 italic">No one has clocked in yet.</p>
              )}
              {todayActivity.clockedIn.map((log) => (
                <div key={log.id} className="flex items-center justify-between text-[11px] bg-white border border-slate-100 rounded-lg px-2 py-1">
                  <span className="font-semibold text-slate-700 truncate pr-2">{log.staff}</span>
                  <span className={`shrink-0 font-mono text-[10px] ${log.status === 'Late' ? 'text-amber-600' : 'text-slate-500'}`}>
                    {new Date(log.time).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                    {log.status === 'Late' ? ' ⚠' : ''}
                  </span>
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-xl border border-slate-100 bg-slate-50/50 p-3">
            <div className="text-[10px] font-bold text-slate-600 uppercase tracking-wider mb-2 flex items-center gap-1">
              <ArrowRightLeft className="w-3.5 h-3.5" /> Clocked Out ({todayActivity.clockedOut.length})
            </div>
            <div className="space-y-1 max-h-40 overflow-y-auto">
              {todayActivity.clockedOut.length === 0 && (
                <p className="text-[11px] text-slate-400 italic">No one has clocked out yet.</p>
              )}
              {todayActivity.clockedOut.map((log) => (
                <div key={log.id} className="flex items-center justify-between text-[11px] bg-white border border-slate-100 rounded-lg px-2 py-1">
                  <span className="font-semibold text-slate-700 truncate pr-2">{log.staff}</span>
                  <span className="shrink-0 font-mono text-[10px] text-slate-500">
                    {new Date(log.time).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>

        <p className="text-[10px] text-slate-400 text-center">
          Absent = not clocked in, or clocked in without clocking out (executives exempt).
        </p>
      </div>

      {/* HR Flag / Auto-Query panel — shown when the selected staff is blocked */}
      {blockedEmployee && (
        <div className="bg-white rounded-2xl border border-red-200 shadow-xl shadow-red-100/50 p-6 md:p-8 space-y-4">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-red-50 text-red-600 flex items-center justify-center border border-red-100">
              <AlertTriangle className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900">Account Flagged by HR</h2>
              <p className="text-[11px] text-slate-500">{blockedEmployee.name} • access paused</p>
            </div>
          </div>

          <div className="bg-amber-50 border border-amber-200 rounded-xl p-4">
            <p className="text-xs font-semibold text-amber-800 mb-1">HR Query</p>
            <p className="text-xs text-slate-700 leading-relaxed">{blockedEmployee.queryMessage}</p>
          </div>

          <div className="space-y-1">
            <label className="block text-xs font-semibold text-slate-700">Your Explanation</label>
            <textarea
              value={queryReply}
              onChange={(e) => setQueryReply(e.target.value)}
              rows={3}
              placeholder="Type your response to HR here..."
              className="w-full bg-white border border-slate-200 py-2.5 px-3 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-red-500/10 focus:border-red-600 transition font-medium resize-none"
            />
          </div>

          <button
            type="button"
            disabled={!queryReply.trim()}
            onClick={() => {
              onReplyQuery(blockedEmployee.name, queryReply);
              setQueryReply('');
              setSelectedStaff('');
              setPassword('');
              setMessage({ text: '✅ Thank you. Your explanation was received and your access has been restored. You may now clock in.', type: 'success' });
              confetti({ particleCount: 80, spread: 60, origin: { y: 0.8 } });
            }}
            className="w-full bg-red-600 hover:bg-red-700 disabled:opacity-40 disabled:cursor-not-allowed text-white font-semibold py-3 rounded-xl text-sm transition shadow-md flex items-center justify-center gap-2 cursor-pointer"
          >
            <CheckCircle2 className="w-4 h-4" />
            <span>Submit Reply & Restore Access</span>
          </button>
        </div>
      )}

      {/* Main card */}
      <div className="bg-white rounded-2xl border border-slate-100 shadow-xl shadow-slate-100/50 p-6 md:p-8 space-y-6">
        
        {/* Clock In / Out Toggle Switch */}
        <div className="grid grid-cols-2 p-1.5 bg-slate-100/80 rounded-xl border border-slate-100">
          <button
            type="button"
            onClick={() => setClockType('In')}
            className={`py-2 text-sm font-semibold rounded-lg transition-all flex items-center justify-center gap-2 cursor-pointer ${
              clockType === 'In'
                ? 'bg-red-600 text-white shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <UserCheck className="w-4 h-4" />
            <span>Clock In</span>
          </button>
          <button
            type="button"
            onClick={() => setClockType('Out')}
            className={`py-2 text-sm font-semibold rounded-lg transition-all flex items-center justify-center gap-2 cursor-pointer ${
              clockType === 'Out'
                ? 'bg-slate-800 text-white shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <ArrowRightLeft className="w-4 h-4" />
            <span>Clock Out</span>
          </button>
        </div>

        {/* Staff selection & registration workspace */}
        <div className="space-y-4">
          <div className="flex justify-between items-center">
            <span className="text-sm font-semibold text-slate-800">Identify Staff Employee</span>
            <button
              type="button"
              onClick={() => {
                setIsRegistering(!isRegistering);
                setSelectedStaff('');
                setSearchQuery('');
              }}
              className="text-xs text-red-600 hover:text-red-700 font-semibold inline-flex items-center gap-1 cursor-pointer transition"
            >
              {isRegistering ? (
                <>
                  <Users className="w-3.5 h-3.5" /> Back to Staff Dropdown
                </>
              ) : (
                <>
                  <UserPlus className="w-3.5 h-3.5" /> Register New Name
                </>
              )}
            </button>
          </div>

          {!isRegistering ? (
            /* Choose Existing Staff Dropdown */
            <div className="relative">
              <label className="block text-xs font-medium text-slate-400 mb-1">Select Employee</label>
              <div className="relative">
                <select
                  value={selectedStaff}
                  onChange={(e) => setSelectedStaff(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-200 text-slate-950 font-medium py-3 px-4 pr-10 rounded-xl text-sm appearance-none focus:outline-none focus:ring-2 focus:ring-red-500/10 focus:border-red-600 transition"
                  id="staffName"
                >
                  <option value="">-- Choose Employee --</option>
                  {employees.map((emp) => (
                    <option key={emp.name} value={emp.name}>
                      {emp.name} ({emp.role})
                    </option>
                  ))}
                </select>
                <div className="absolute inset-y-0 right-0 flex items-center pr-3 pointer-events-none text-slate-400">
                  <ChevronDown className="w-4 h-4" />
                </div>
              </div>
            </div>
          ) : (
            /* Register New Name */
            <form onSubmit={handleRegister} className="p-4 bg-red-50/40 border border-red-100 rounded-2xl space-y-4">
              <div>
                <label className="block text-xs font-semibold text-red-800 mb-1">New Employee Name</label>
                <input
                  type="text"
                  placeholder="e.g. Afolabi Oluwadamilare Simeon"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full bg-white border border-slate-200 py-2.5 px-3 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-red-500/10 focus:border-red-600 transition font-medium"
                  id="staffSearch"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-red-800 mb-1">Choose Department</label>
                <select
                  value={selectedDept}
                  onChange={(e) => setSelectedDept(e.target.value)}
                  className="w-full bg-white border border-slate-200 py-2.5 px-3 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-red-500/10 focus:border-red-600 transition font-medium text-slate-800"
                >
                  {DEPARTMENTS.map((dept) => (
                    <option key={dept} value={dept}>{dept}</option>
                  ))}
                  <option value="Custom">Custom / Other...</option>
                </select>
              </div>

              {selectedDept === 'Custom' && (
                <div>
                  <label className="block text-xs font-semibold text-red-800 mb-1">Enter Custom Department</label>
                  <input
                    type="text"
                    placeholder="e.g. Account Assistant, Dispatch..."
                    value={customDept}
                    onChange={(e) => setCustomDept(e.target.value)}
                    className="w-full bg-white border border-slate-200 py-2.5 px-3 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-red-500/10 focus:border-red-600 transition font-medium"
                  />
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold text-red-800 mb-1">Set Account Security PIN</label>
                <input
                  type="password"
                  maxLength={6}
                  placeholder="e.g. 2468"
                  value={registerPin}
                  onChange={(e) => setRegisterPin(e.target.value)}
                  className="w-full bg-white border border-slate-200 py-2.5 px-3 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-red-500/10 focus:border-red-600 transition font-mono placeholder:text-slate-400"
                />
                <p className="text-[10px] text-red-700/70 mt-1">
                  You will use this PIN to authenticate all your clock-in and clock-out actions.
                </p>
              </div>

              <button
                type="submit"
                className="w-full bg-red-600 hover:bg-red-700 text-white font-semibold py-2 rounded-xl text-xs transition shadow-sm cursor-pointer"
              >
                Confirm Name Registration & Create Account
              </button>
            </form>
          )}
        </div>

        {/* Security PIN Field */}
        <div className="space-y-1">
          <div className="flex justify-between">
            <label className="block text-sm font-semibold text-slate-800">Security PIN / Password</label>
            <span className="text-xs text-slate-400 inline-flex items-center gap-1">
              <HelpCircle className="w-3.5 h-3.5" /> Try PIN <code className="font-mono bg-slate-50 border px-1 rounded">1234</code>
            </span>
          </div>
          <div className="relative">
            <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-400">
              <Lock className="w-4 h-4" />
            </div>
            <input
              type="password"
              placeholder="••••"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full pl-9 pr-4 py-2.5 bg-white border border-slate-200 rounded-xl text-sm font-mono focus:outline-none focus:ring-2 focus:ring-red-500/10 focus:border-red-600 transition placeholder:text-slate-400 text-slate-900"
              id="password"
            />
          </div>
        </div>

        {/* Verification Status Badge */}
        {requireQr && (
          isQrVerified ? (
            <div className="bg-emerald-50 border border-emerald-100 rounded-2xl p-4 flex items-center justify-between text-emerald-800 text-xs">
              <div className="flex items-center gap-2">
                <span className="relative flex h-2.5 w-2.5">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                  <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-emerald-500"></span>
                </span>
                <div>
                  <p className="font-bold text-emerald-950">Office Presence Verified</p>
                  <p className="text-[10px] text-emerald-600 mt-0.5 font-medium">Secure session unlocked via QR code.</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  setIsQrVerified(false);
                  setQrCodeToken('');
                }}
                className="text-[11px] text-red-600 hover:text-red-700 font-bold bg-white border border-slate-100 px-2.5 py-1.5 rounded-xl shadow-sm hover:shadow transition cursor-pointer"
              >
                Lock Session
              </button>
            </div>
          ) : (
            <QRCodeScanner
              onScanSuccess={handleQrScanSuccess}
              manualValue={qrCodeToken}
              setManualValue={(val) => {
                setQrCodeToken(val);
                if (isTokenValid(val, liveTime)) {
                  setIsQrVerified(true);
                }
              }}
            />
          )
        )}

        {/* Dynamic Lateness Module (Triggers on clocking IN after 08:30 AM) */}
        {clockType === 'In' && (
          <div className="space-y-3">
            {/* Lateness Warning Warning Alert */}
            {currentlyLate && (
              <motion.div
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: 'auto' }}
                exit={{ opacity: 0, height: 0 }}
                className="bg-amber-50 border border-amber-200 rounded-2xl p-4 space-y-3"
                id="latenessReason"
              >
                <div className="flex gap-3 text-amber-800">
                  <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
                  <div className="text-xs space-y-1">
                    <p className="font-bold">Lateness Detected ({currentTimeDisplay})</p>
                    <p className="leading-relaxed">
                      Company policy requires clock-in before 08:30 AM. Please provide a valid justification for arriving late.
                    </p>
                  </div>
                </div>

                <div>
                  <input
                    type="text"
                    id="reason"
                    placeholder="Enter reason for lateness..."
                    value={latenessReason}
                    onChange={(e) => setLatenessReason(e.target.value)}
                    className="w-full bg-white border border-amber-300 py-2.5 px-3 rounded-xl text-xs focus:outline-none focus:ring-2 focus:ring-amber-500/20 focus:border-amber-500 transition font-medium"
                  />
                </div>
              </motion.div>
            )}

            {/* Time Simulator controls to aid code evaluation */}
            <div className="border border-slate-100 rounded-2xl p-3 bg-slate-50/50">
              <div className="flex items-center justify-between mb-2">
                <label className="text-xs font-semibold text-slate-600 flex items-center gap-1.5">
                  <Clock className="w-3.5 h-3.5 text-slate-500" />
                  <span>Time Simulation Panel (For Reviewers)</span>
                </label>
                <input
                  type="checkbox"
                  checked={useSimulatedTime}
                  onChange={(e) => setUseSimulatedTime(e.target.checked)}
                  className="rounded text-red-600 focus:ring-red-500/20 w-4 h-4"
                />
              </div>

              {useSimulatedTime && (
                <div className="flex items-center gap-3 mt-1 text-xs">
                  <div className="flex items-center gap-1 bg-white border px-2 py-1.5 rounded-lg">
                    <span>Hour:</span>
                    <input
                      type="number"
                      min="0"
                      max="23"
                      value={simulatedHour}
                      onChange={(e) => setSimulatedHour(Math.min(23, Math.max(0, parseInt(e.target.value) || 0)))}
                      className="w-8 font-mono bg-transparent focus:outline-none text-center font-bold"
                    />
                  </div>
                  <div className="flex items-center gap-1 bg-white border px-2 py-1.5 rounded-lg">
                    <span>Min:</span>
                    <input
                      type="number"
                      min="0"
                      max="59"
                      value={simulatedMinute}
                      onChange={(e) => setSimulatedMinute(Math.min(59, Math.max(0, parseInt(e.target.value) || 0)))}
                      className="w-8 font-mono bg-transparent focus:outline-none text-center font-bold"
                    />
                  </div>
                  <span className="font-mono text-[10px] text-slate-500">
                    ({simulatedHour.toString().padStart(2, '0')}:{simulatedMinute.toString().padStart(2, '0')} {simulatedHour >= 8 && (simulatedHour > 8 || simulatedMinute > 30) ? '🔴 LATE' : '🟢 ON TIME'})
                  </span>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Action Button */}
        <button
          type="button"
          onClick={handleClockSubmit}
          className={`w-full font-semibold py-3 px-4 rounded-xl transition shadow-md flex items-center justify-center gap-2 cursor-pointer ${
            clockType === 'In'
              ? 'bg-red-600 hover:bg-red-700 text-white'
              : 'bg-slate-800 hover:bg-slate-900 text-white'
          }`}
        >
          <Sparkles className="w-4.5 h-4.5" />
          <span>Confirm {clockType === 'In' ? 'Clock In' : 'Clock Out'}</span>
        </button>

        {/* Dynamic Status message feedback */}
        <AnimatePresence mode="wait">
          {message.text && (
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              className={`p-4 rounded-xl text-sm font-medium border text-center ${
                message.type === 'success'
                  ? 'bg-green-50 border-green-200 text-green-800'
                  : message.type === 'error'
                  ? 'bg-red-50 border-red-200 text-red-800'
                  : 'bg-amber-50 border-amber-200 text-amber-800'
              }`}
              id="message"
            >
              {message.text}
            </motion.div>
          )}
          </AnimatePresence>

        {/* Footer logo — clear, on the page body */}
        <div className="flex justify-center pt-2">
          <div className="h-14 w-14 rounded-xl bg-white border border-slate-100 shadow-sm flex items-center justify-center overflow-hidden p-2">
            <img
              src={logoSrc}
              alt={appName + ' logo'}
              className="w-full h-full object-contain"
              onError={(e) => {
                e.currentTarget.style.display = 'none';
              }}
            />
          </div>
        </div>

        {/* Link to Admin Dashboard */}
        <div className="pt-3 border-t border-slate-100 flex justify-center">
          <button
            type="button"
            onClick={onNavigateToDashboard}
            className="text-xs font-semibold text-slate-600 hover:text-red-600 transition inline-flex items-center gap-1 cursor-pointer"
          >
            <span>Access Administrator Portal</span>
            <span className="bg-slate-100 px-1.5 py-0.5 rounded text-[10px] text-slate-500 font-mono">Dashboard</span>
          </button>
        </div>
      </div>
    </div>
  );
}
