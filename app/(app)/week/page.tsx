"use client";
import { useMemo } from "react";
import { generateDayPlan } from "@/lib/calc";
import { DOW_KO, dow, fmtMinutes, todayInTz, weekDates } from "@/lib/date";
import { useAppData } from "@/lib/useAppData";

export default function WeekPage() {
  const { data } = useAppData();
  const today = data ? todayInTz(data.profile.timezone) : "";

  const week = useMemo(() => {
    if (!data) return null;
    const dates = weekDates(today);
    return dates.map((date) => {
      const plan = generateDayPlan({ ...data, date });
      const dayLogs = data.logs.filter((l) => l.log_date === date);
      const doneCount = dayLogs.filter((l) => l.status === "completed" || l.status === "partial").length;
      const total = date <= today ? Math.max(plan.items.length, dayLogs.length) : plan.items.length;
      return { date, plan, doneCount, total };
    });
  }, [data, today]);

  if (!data || !week) return <p className="text-sm text-mute">계산 중…</p>;

  const workoutCat = data.categories.find((c) => c.name.toLowerCase() === "workout");
  const weekLogs = data.logs.filter((l) => weekDates(today).includes(l.log_date));
  const workoutGoalIds = new Set(data.goals.filter((g) => g.category_id === workoutCat?.id).map((g) => g.id));
  const workoutCount = weekLogs.filter((l) => workoutGoalIds.has(l.goal_id) && (l.status === "completed" || l.status === "partial")).length;
  const studyMinutes = weekLogs.reduce((s, l) => s + (l.actual_minutes || 0), 0);

  return (
    <div className="space-y-4">
      <h1 className="text-xl font-extrabold">이번 주</h1>
      <div className="card p-4 flex gap-6 text-sm">
        <div><div className="text-2xl font-extrabold">{workoutCount}회</div><div className="text-mute text-xs">이번 주 운동</div></div>
        <div><div className="text-2xl font-extrabold">{fmtMinutes(studyMinutes) || "0분"}</div><div className="text-mute text-xs">이번 주 누적 시간</div></div>
      </div>
      <div className="space-y-2">
        {week.map(({ date, plan, doneCount, total }) => {
          const isToday = date === today;
          const isPast = date < today;
          const rate = total > 0 ? Math.round((doneCount / total) * 100) : null;
          return (
            <div key={date} className={`card p-4 ${isToday ? "border-pine" : ""}`}>
              <div className="flex items-center justify-between">
                <div className="font-bold">
                  {DOW_KO[dow(date)]}요일 <span className="text-mute font-semibold text-sm">{date.slice(5).replace("-", "/")}</span>
                  {isToday && <span className="chip bg-pine/10 text-pine ml-2">오늘</span>}
                </div>
                <div className="text-sm text-mute">
                  {plan.totalMinutes > 0 && <>{fmtMinutes(plan.totalMinutes)} · </>}
                  {isPast || isToday ? `완료율 ${rate ?? 0}%` : `${plan.items.length}개 예정`}
                </div>
              </div>
              {plan.items.length > 0 && (
                <ul className="mt-2 space-y-1 text-sm text-mute">
                  {plan.items.slice(0, 6).map((i) => (
                    <li key={i.key} className="truncate">
                      · {i.title}{i.subtitle ? ` (${i.subtitle})` : ""} — {i.plannedValue != null ? `${i.plannedValue}${i.unit || ""}` : i.plannedMinutes ? `${i.plannedMinutes}분` : "체크"}
                    </li>
                  ))}
                  {plan.items.length > 6 && <li>외 {plan.items.length - 6}개</li>}
                </ul>
              )}
            </div>
          );
        })}
      </div>
      <p className="text-xs text-mute">미래 날짜의 계획은 지금까지의 기록 기준 예상치이며, 매일 기록에 따라 자동으로 다시 계산됩니다.</p>
    </div>
  );
}
