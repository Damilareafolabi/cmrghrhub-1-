/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { AttendanceLog, Employee } from '../types';

/** Roles that are exempt from the mandatory clock-out rule. */
export function isExecutive(role?: string): boolean {
  if (!role) return false;
  const r = role.toLowerCase();
  return (
    r.includes('executive') ||
    r.includes('director') ||
    r.includes('coo') ||
    r.includes('ceo') ||
    r.includes('head of')
  );
}

/** True when two dates fall on the same local calendar day. */
export function isSameDay(a: Date, b: Date): boolean {
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  );
}

/** All logs for a given employee that occurred on the supplied day. */
export function getEmployeeDayLogs(
  logs: AttendanceLog[],
  name: string,
  day: Date
): AttendanceLog[] {
  return logs.filter(
    (l) => l.staff === name && isSameDay(new Date(l.time), day)
  );
}

export type DayStatus = 'Present' | 'Late' | 'Absent';

export interface EmployeeDayRecord {
  employee: Employee;
  status: DayStatus;
  clockIn?: AttendanceLog;
  clockOut?: AttendanceLog;
  /** True when the employee clocked in but failed to clock out (non-executives only). */
  missingClockOut: boolean;
}

/**
 * Resolve a single employee's attendance status for a given day.
 *
 * Rules:
 *  - No clock-in  -> Absent
 *  - Clock-in after 08:30 -> Late
 *  - Clock-in on time    -> Present
 *  - Clocked in but no clock-out (non-executive) -> Absent (no clock-out rule)
 *  - Executives are exempt from the mandatory clock-out rule.
 */
export function resolveEmployeeDay(
  employee: Employee,
  logs: AttendanceLog[],
  day: Date
): EmployeeDayRecord {
  const dayLogs = getEmployeeDayLogs(logs, employee.name, day);
  const clockIn = dayLogs.find((l) => l.type === 'In');
  const clockOut = dayLogs.find((l) => l.type === 'Out');
  const exempt = isExecutive(employee.role);

  let status: DayStatus;
  if (!clockIn) {
    status = 'Absent';
  } else if (clockIn.status === 'Late') {
    status = 'Late';
  } else {
    status = 'Present';
  }

  const missingClockOut = !!clockIn && !clockOut && !exempt;

  if (missingClockOut) {
    status = 'Absent';
  }

  return { employee, status, clockIn, clockOut, missingClockOut };
}

export interface DailySummary {
  date: Date;
  present: number;
  late: number;
  absent: number;
  totalStaff: number;
  attended: number;
  clockedOut: number;
  records: EmployeeDayRecord[];
}

/** Build a full daily roll-up across the staff registry. */
export function buildDailySummary(
  employees: Employee[],
  logs: AttendanceLog[],
  day: Date = new Date()
): DailySummary {
  const records = employees.map((emp) => resolveEmployeeDay(emp, logs, day));
  return {
    date: day,
    totalStaff: records.length,
    present: records.filter((r) => r.status === 'Present').length,
    late: records.filter((r) => r.status === 'Late').length,
    absent: records.filter((r) => r.status === 'Absent').length,
    attended: records.filter((r) => r.status !== 'Absent').length,
    clockedOut: records.filter((r) => !!r.clockOut).length,
    records,
  };
}

/** Logs that occurred today, used for the live "who is in/out" tracker. */
export function getTodayActivity(
  logs: AttendanceLog[],
  day: Date = new Date()
): { clockedIn: AttendanceLog[]; clockedOut: AttendanceLog[] } {
  const clockedIn: AttendanceLog[] = [];
  const clockedOut: AttendanceLog[] = [];
  const seenIn = new Set<string>();
  const seenOut = new Set<string>();

  logs
    .filter((l) => isSameDay(new Date(l.time), day))
    .sort((a, b) => new Date(a.time).getTime() - new Date(b.time).getTime())
    .forEach((l) => {
      if (l.type === 'In' && !seenIn.has(l.staff)) {
        seenIn.add(l.staff);
        clockedIn.push(l);
      } else if (l.type === 'Out' && !seenOut.has(l.staff)) {
        seenOut.add(l.staff);
        clockedOut.push(l);
      }
    });

  return { clockedIn, clockedOut };
}

/**
 * Anti-cheat guard: prevents more than one clock-in and one clock-out per
 * staff member per day. Returns an error message, or null when allowed.
 */
export function validateClockAction(
  logs: AttendanceLog[],
  staff: string,
  type: 'In' | 'Out',
  day: Date = new Date()
): string | null {
  const dayLogs = getEmployeeDayLogs(logs, staff, day);
  const alreadyIn = dayLogs.some((l) => l.type === 'In');
  const alreadyOut = dayLogs.some((l) => l.type === 'Out');

  if (type === 'In' && alreadyIn) {
    return `❌ "${staff}" has already clocked in today. Only one clock-in is allowed per day.`;
  }
  if (type === 'Out') {
    if (alreadyOut) {
      return `❌ "${staff}" has already clocked out today. Only one clock-out is allowed per day.`;
    }
    if (!alreadyIn) {
      return `❌ "${staff}" must clock in before clocking out.`;
    }
  }
  return null;
}
