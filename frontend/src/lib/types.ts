export type Stage = "IDEA" | "DESIGN" | "DEVELOPMENT" | "TESTING" | "COMPLETED";
export type SessionType = "FIRST" | "SECOND";
export type AttendanceStatus = "PRESENT" | "ABSENT";
export type SessionState = "OPEN" | "INACTIVE" | "NOT_STARTED" | "ENDED";
export type Role = "ADMIN" | "VOLUNTEER";

export const STAGES: Stage[] = ["IDEA", "DESIGN", "DEVELOPMENT", "TESTING", "COMPLETED"];

export const STAGE_LABELS: Record<Stage, string> = {
  IDEA: "Idea",
  DESIGN: "Design",
  DEVELOPMENT: "Development",
  TESTING: "Testing",
  COMPLETED: "Completed",
};

export interface PublicSession {
  id: string;
  name: string;
  type: SessionType;
  date: string;
  startsAt: string | null;
  endsAt: string | null;
  state: SessionState;
}

export interface LookupResult {
  session: PublicSession;
  team: { name: string; projectTitle: string; leaderMasked: string | null; memberCount: number };
}

export interface CheckinMember {
  id: string;
  name: string;
  regNo: string | null;
  isLeader: boolean;
  status: AttendanceStatus | null;
}

export interface CheckinTeam {
  id: string;
  name: string;
  projectTitle: string;
  track: string | null;
  abstract: string | null;
  productDetails: string | null;
  currentStage: Stage;
  isFullyBuilt: boolean;
  completionPercent: number;
  progressNote: string | null;
  demoUrl: string | null;
  repoUrl: string | null;
  members: CheckinMember[];
}

export interface CheckinTeamResponse {
  session: PublicSession;
  team: CheckinTeam;
  alreadySubmitted: { submittedAt: string; updatedAt: string } | null;
}

export interface SubmitResult {
  updated: boolean;
  submittedAt: string;
  updatedAt: string;
  summary: {
    teamName: string;
    sessionName: string;
    sessionType: SessionType;
    present: number;
    total: number;
    currentStage: Stage;
    isFullyBuilt: boolean;
    completionPercent: number;
  };
}

export interface AdminUser {
  id: string;
  name: string;
  email: string;
  role: Role;
}

export interface AdminSession {
  id: string;
  name: string;
  type: SessionType;
  date: string;
  startsAt: string | null;
  endsAt: string | null;
  token: string;
  isActive: boolean;
  state: SessionState;
  checkinCount?: number;
  checkinUrl: string;
}

export interface Dashboard {
  session: { id: string; name: string; type: SessionType; date: string; state: SessionState } | null;
  totals: {
    totalTeams: number;
    totalMembers: number;
    checkedIn: number;
    notCheckedIn: number;
    present: number;
    absent: number;
    attendancePercent: number;
    fullyBuilt: number;
  };
  stageDistribution: { stage: Stage; count: number }[];
  checkinsOverTime: { time: string; count: number; cumulative: number }[];
}

export interface TeamListItem {
  id: string;
  name: string;
  projectTitle: string;
  track: string | null;
  currentStage: Stage;
  isFullyBuilt: boolean;
  completionPercent: number;
  updatedAt: string;
  memberCount: number;
  leaderName: string | null;
  sizeWarning: string | null;
  checkin: { submittedAt: string; updatedAt: string } | null;
}

export interface TeamMember {
  id: string;
  teamId: string;
  name: string;
  phone: string;
  regNo: string | null;
  isLeader: boolean;
}

export interface TeamDetail {
  id: string;
  name: string;
  projectTitle: string;
  track: string | null;
  abstract: string | null;
  productDetails: string | null;
  currentStage: Stage;
  isFullyBuilt: boolean;
  completionPercent: number;
  progressNote: string | null;
  demoUrl: string | null;
  repoUrl: string | null;
  updatedAt: string;
  members: TeamMember[];
  sizeWarning: string | null;
  history: {
    sessionId: string;
    sessionName: string;
    type: SessionType;
    date: string;
    checkin: { submittedAt: string; updatedAt: string; source: "QR" | "ADMIN" } | null;
    present: number;
    absent: number;
    statuses: Record<string, AttendanceStatus>;
  }[];
  logs: { id: string; actorType: "TEAM" | "ADMIN"; actorId: string; action: string; createdAt: string }[];
}

export interface AttendanceRow {
  teamId: string;
  teamName: string;
  projectTitle: string;
  checkin: { submittedAt: string; updatedAt: string; source: "QR" | "ADMIN" } | null;
  present: number;
  absent: number;
  members: { id: string; name: string; regNo: string | null; isLeader: boolean; status: AttendanceStatus | null }[];
  missedFirstSession: boolean;
}
