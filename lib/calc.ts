import { addDays, diffDays, dow, weekDates } from "./date";
import type {
  DailyLog, Goal, PlanItem, Profile, Subtask, SubtaskType, TaskFields, Warning,
} from "./types";

// ---------- 반올림 규칙 ----------
export function roundAmount(v: number, unit: string | null): number {
  if (!isFinite(v) || v <= 0) return 0;
  const u = (unit || "").trim();
  if (u.includes("페이지")) return Math.ceil(v); // 페이지도 올림(밀리지 않게)
  return Math.ceil(v); // 강의/문제/회 등 기본 올림
}

export function roundMinutes(v: number): number {
  if (!isFinite(v) || v <= 0) return 0;
  return Math.ceil(v / 5) * 5; // 5분 단위 올림
}

// ---------- 진도/로그 ----------
export function sumActual(logs: DailyLog[]): number {
  return logs.reduce((s, l) => s + (Number(l.actual_value) || 0), 0);
}

/** 누적 완료량 = 목표 생성 시점 current_value + 로그의 actual_value 합 */
export function updateGoalProgressFromLogs(task: TaskFields, logs: DailyLog[]): number {
  return (Number(task.current_value) || 0) + sumActual(logs);
}

export function calculateRemaining(task: TaskFields, logs: DailyLog[]): number {
  const target = Number(task.target_value) || 0;
  return Math.max(0, target - updateGoalProgressFromLogs(task, logs));
}

/** today~deadline(포함) 중 repeat_days에 해당하는 날짜 수. repeat_days가 비어있으면 매일. */
export function calculateActiveDays(today: string, deadline: string | null, repeatDays: number[] | null): number {
  if (!deadline) return 0;
  const total = diffDays(today, deadline);
  if (total < 0) return 0;
  const days = repeatDays && repeatDays.length > 0 ? repeatDays : null;
  let count = 0;
  for (let i = 0; i <= total; i++) {
    const d = addDays(today, i);
    if (!days || days.includes(dow(d))) count++;
  }
  return count;
}

export function isActiveOn(dateStr: string, repeatDays: number[] | null): boolean {
  if (!repeatDays || repeatDays.length === 0) return true;
  return repeatDays.includes(dow(dateStr));
}

export function calculateDailyRequired(task: TaskFields, logs: DailyLog[], today: string): {
  required: number; remaining: number; activeDays: number;
} {
  const remaining = calculateRemaining(task, logs);
  const activeDays = calculateActiveDays(today, task.deadline, task.repeat_days);
  if (remaining <= 0) return { required: 0, remaining, activeDays };
  if (activeDays <= 0) return { required: remaining, remaining, activeDays: 0 };
  return { required: roundAmount(remaining / activeDays, task.unit), remaining, activeDays };
}

export function calculateEstimatedMinutes(task: TaskFields, dailyRequired: number): number | null {
  if (task.minutes_per_unit) return roundMinutes(dailyRequired * task.minutes_per_unit);
  return null;
}

export function detectOverload(task: TaskFields, dailyRequired: number, title: string, today: string): Warning | undefined {
  if (task.deadline && diffDays(today, task.deadline) < 0 && dailyRequired > 0) {
    return { type: "deadline_passed", message: `${title}: 목표일이 지났습니다. 목표일을 연장하거나 목표를 조정하세요.` };
  }
  const activeDays = calculateActiveDays(today, task.deadline, task.repeat_days);
  if (task.deadline && activeDays === 0 && dailyRequired > 0) {
    return { type: "no_days", message: `${title}: 목표일까지 남은 활성 날짜가 없습니다.` };
  }
  if (task.max_daily_amount && dailyRequired > Number(task.max_daily_amount)) {
    const raw = task.deadline
      ? (calculateRemainingSafe(task) / Math.max(1, activeDays)).toFixed(1)
      : String(dailyRequired);
    return {
      type: "over_max",
      message: `${title}: 목표일 기준 하루 ${raw}${task.unit || ""}이 필요해 설정한 하루 최대치 ${task.max_daily_amount}${task.unit || ""}을 초과합니다. 목표일 연장, 주말 집중, 우선순위 조정 중 하나를 고려하세요.`,
    };
  }
  return undefined;
}

function calculateRemainingSafe(task: TaskFields): number {
  return Math.max(0, (Number(task.target_value) || 0) - (Number(task.current_value) || 0));
}

// ---------- 하루 계획 생성 ----------
interface PlanInput {
  goals: Goal[];
  subtasks: Subtask[];
  logs: DailyLog[]; // 전체 로그 (해당 유저)
  profile: Profile;
  date: string;
}

function logsFor(logs: DailyLog[], goalId: string, subtaskId: string | null) {
  return logs.filter((l) => l.goal_id === goalId && (l.subtask_id ?? null) === subtaskId);
}

function planForTask(
  type: SubtaskType,
  task: TaskFields,
  ctx: { key: string; goalId: string; subtaskId: string | null; title: string; subtitle?: string; categoryId: string | null; priority: Goal["priority"] },
  allLogs: DailyLog[],
  date: string
): PlanItem | null {
  const myLogs = logsFor(allLogs, ctx.goalId, ctx.subtaskId);
  const logsBefore = myLogs.filter((l) => l.log_date < date);
  const todayLog = myLogs.find((l) => l.log_date === date);
  const base: Omit<PlanItem, "type" | "plannedValue" | "plannedMinutes" | "unit"> = {
    ...ctx, log: todayLog,
  };

  if (type === "progress") {
    const { required, remaining, activeDays } = calculateDailyRequired(task, logsBefore, date);
    const completedTotal = updateGoalProgressFromLogs(task, logsBefore);
    if (remaining <= 0) return null; // 이미 목표 달성
    if (!isActiveOn(date, task.repeat_days)) return null;
    const minutes = calculateEstimatedMinutes(task, required);
    return {
      ...base, type, unit: task.unit,
      plannedValue: required, plannedMinutes: minutes,
      remaining, completedTotal, targetValue: task.target_value,
      daysLeft: task.deadline ? diffDays(date, task.deadline) : null,
      warning: detectOverload(task, required, ctx.title, date),
    };
  }

  if (type === "time") {
    if (!isActiveOn(date, task.repeat_days)) return null;
    if (task.deadline && diffDays(date, task.deadline) < 0) return null;
    return {
      ...base, type, unit: "분",
      plannedValue: null, plannedMinutes: task.fixed_minutes_per_day || 0,
      daysLeft: task.deadline ? diffDays(date, task.deadline) : null,
    };
  }

  if (type === "frequency") {
    if (task.deadline && diffDays(date, task.deadline) < 0) return null;
    const target = task.weekly_target_count || 0;
    const week = weekDates(date);
    const doneThisWeek = logsFor(allLogs, ctx.goalId, ctx.subtaskId).filter(
      (l) => week.includes(l.log_date) && l.log_date < date && (l.status === "completed" || l.status === "partial")
    ).length;
    const remainingCount = Math.max(0, target - doneThisWeek);
    if (remainingCount <= 0) return null; // 이번 주 목표 달성
    const remainingDays = week.filter((d) => d >= date && isActiveOn(d, task.repeat_days)).length;
    // 남은 요일 수 <= 남은 횟수면 오늘 반드시 해야 함. 아니면 반복 요일에만 표시.
    const mustToday = remainingDays <= remainingCount;
    const isRepeatToday = isActiveOn(date, task.repeat_days);
    if (!mustToday && task.repeat_days && task.repeat_days.length > 0 && !isRepeatToday) return null;
    return {
      ...base, type, unit: "회",
      plannedValue: 1, plannedMinutes: task.fixed_minutes_per_day || null,
      weeklyDone: doneThisWeek, weeklyTarget: target,
      daysLeft: task.deadline ? diffDays(date, task.deadline) : null,
    };
  }

  // check
  if (!isActiveOn(date, task.repeat_days)) return null;
  if (task.deadline && diffDays(date, task.deadline) < 0) return null;
  return {
    ...base, type: "check", unit: null,
    plannedValue: null, plannedMinutes: task.fixed_minutes_per_day || null,
  };
}

export function generateDayPlan({ goals, subtasks, logs, profile, date }: PlanInput): {
  items: PlanItem[]; totalMinutes: number; warnings: Warning[];
} {
  const items: PlanItem[] = [];
  for (const g of goals) {
    if (g.status !== "active") continue;
    if (g.start_date && g.start_date > date) continue;
    if (g.goal_type === "hybrid") {
      const subs = subtasks.filter((s) => s.goal_id === g.id).sort((a, b) => a.sort_order - b.sort_order);
      for (const s of subs) {
        const item = planForTask(s.subtask_type, s, {
          key: `${g.id}:${s.id}`, goalId: g.id, subtaskId: s.id,
          title: g.title, subtitle: s.title, categoryId: g.category_id, priority: g.priority,
        }, logs, date);
        if (item) items.push(item);
      }
    } else {
      const item = planForTask(g.goal_type as SubtaskType, g, {
        key: g.id, goalId: g.id, subtaskId: null,
        title: g.title, categoryId: g.category_id, priority: g.priority,
      }, logs, date);
      if (item) items.push(item);
    }
  }

  const totalMinutes = items.reduce((s, i) => s + (i.plannedMinutes || 0), 0);
  const warnings: Warning[] = items.flatMap((i) => (i.warning ? [i.warning] : []));

  const isWeekend = [0, 6].includes(dow(date));
  const capacity = isWeekend
    ? profile.weekend_capacity_minutes || profile.daily_capacity_minutes
    : profile.weekday_capacity_minutes || profile.daily_capacity_minutes;
  if (capacity && totalMinutes > capacity) {
    warnings.unshift({
      type: "over_capacity",
      message: `오늘 전체 필요 시간이 약 ${Math.floor(totalMinutes / 60)}시간 ${totalMinutes % 60}분입니다. 설정한 하루 가능 시간 ${Math.floor(capacity / 60)}시간 ${capacity % 60 ? `${capacity % 60}분` : ""}을 초과했습니다. 우선순위가 낮은 목표를 잠시 멈추거나 목표일을 조정해 보세요.`,
    });
  }

  const prio = { high: 0, medium: 1, low: 2 } as const;
  items.sort((a, b) => prio[a.priority] - prio[b.priority]);
  return { items, totalMinutes, warnings };
}
