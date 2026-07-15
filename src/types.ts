/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export interface AttendanceLog {
  id: string;
  staff: string;
  time: string;
  type: 'In' | 'Out';
  status: 'On Time' | 'Late' | 'Normal';
  reason?: string;
  ipAddress?: string;
  latenessApproval?: 'Pending' | 'Approved' | 'Denied';
  latenessApprovalNotes?: string;
  deviceId?: string;
}

export interface Employee {
  name: string;
  role: string;
  registeredAt: string;
  pin?: string;
  /** When true the staff member is blocked from clocking in until they answer the HR query. */
  blocked?: boolean;
  /** Reason HR provided when flagging the staff member. */
  blockReason?: string;
  /** Auto-generated query the blocked staff must answer. */
  queryMessage?: string;
  /** The staff member's reply to the query. */
  queryReply?: string;
  /** Whether the staff member has answered the query. */
  queryAnswered?: boolean;
}

export interface LatenessConfig {
  deadlineHour: number; // e.g. 8
  deadlineMinute: number; // e.g. 30
  gracePeriodMinutes: number; // e.g. 0
}
