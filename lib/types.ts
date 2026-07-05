export type GoalType = "progress" | "time" | "frequency" | "check" | "hybrid";
export type SubtaskType = Exclude<GoalType, "hybrid">;
export type LogStatus = "completed" | "partial" | "missed" | "skipped";
export type GoalStatus = "active" | "paused" | "completed" | "archived";
export type Priority = "high" | "medium" | "low";

export interface Profile {
  id: string;
  email: string | null;
  display_name: string | null;
  timezone: string;
  daily_capacity_minutes: number;
  weekday_capacity_minutes: number;
  weekend_capacity_minutes: number;
}

export interface Category {
  id: string;
  user_id: string;
  name: string;
  color: string;
  sort_order: number;
}

export interface TaskFields {
  current_value: number;
  target_value: number | null;
  unit: string | null;
  deadline: string | null;
  minutes_per_unit: number | null;
  fixed_minutes_per_day: number | null;
  weekly_target_count: number | null;
  max_daily_amount: number | null;
  repeat_days: number[] | null; // 0=일 ... 6=토, null이면 매일
}

export interface Goal extends TaskFields {
  id: string;
  user_id: string;
  category_id: string | null;
  title: string;
  goal_type: GoalType;
  priority: Priority;
  start_date: string;
  status: GoalStatus;
  notes: string | null;
}

export interface Subtask extends TaskFields {
  id: string;
  user_id: string;
  goal_id: string;
  title: string;
  subtask_type: SubtaskType;
  sort_order: number;
}

export interface DailyLog {
  id: string;
  user_id: string;
  goal_id: string;
  subtask_id: string | null;
  log_date: string;
  planned_value: number | null;
  actual_value: number | null;
  planned_minutes: number | null;
  actual_minutes: number | null;
  status: LogStatus;
  memo: string | null;
}

export interface Warning {
  type: "over_max" | "over_capacity" | "no_days" | "deadline_passed";
  message: string;
}

export interface PlanItem {
  key: string;
  goalId: string;
  subtaskId: string | null;
  categoryId: string | null;
  title: string;
  subtitle?: string;
  type: SubtaskType;
  priority: Priority;
  plannedValue: number | null;
  plannedMinutes: number | null;
  unit: string | null;
  remaining?: number;
  completedTotal?: number;
  targetValue?: number | null;
  daysLeft?: number | null;
  weeklyDone?: number;
  weeklyTarget?: number;
  warning?: Warning;
  log?: DailyLog;
}
