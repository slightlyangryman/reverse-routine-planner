"use client";
import { useMemo } from "react";
import { generateDayPlan, updateGoalProgressFromLogs } from "@/lib/calc";
import { addDays, fmtMinutes, todayInTz, weekDates } from "@/lib/date";
import { useAppData } from "@/lib/useAppData";

export default function StatsPage() {
  const { data } = useAppData();
  const today = data ? todayInTz(data.profile.timezone) : "";

  const stats = useMemo(() => {
    if (!data) return null;
    const { logs, goals, categories } = data;

    const rate = (dates: string[]) => {
      let planned = 0, done = 0;
      for (const d of dates) {
        const plan = generateDayPlan({ ...data, date: d });
        const dayLogs = logs.filter((l) => l.log_date === d);
        planned += Math.max(plan.items.length, dayLogs.length);
        done += dayLogs.filter((l) => l.status === "completed").length + dayLogs.filter((l) => l.status === "partial").length * 0.5;
      }
      return planned > 0 ? Math.round((done / planned) * 100) : null;
    };
    const todayRate = rate([today]);
    const weekRate = rate(weekDates(today).filter((d) => d <= today));

    const catMinutes = categories.map((c) => {
      const ids = new Set(goals.filter((g) => g.category_id === c.id).map((g) => g.id));
      const min = logs.filter((l) => ids.has(l.goal_id)).reduce((s, l) => s + (l.actual_minutes || 0), 0);
      return { name: c.name, color: c.color, min };
    }).filter((c) => c.min > 0).sort((a, b) => b.min - a.min);

    const goalProgress = goals.filter((g) => g.goal_type === "progress" && g.target_value && g.status !== "archived").map((g) => {
      const done = updateGoalProgressFromLogs(g, logs.filter((l) => l.goal_id === g.id && !l.subtask_id));
      return { title: g.title, pct: Math.min(100, Math.round((done / Number(g.target_value)) * 100)) };
    });

    let streak = 0;
    for (let d = today; ; d = addDays(d, -1)) {
      const ok = logs.some((l) => l.log_date === d && (l.status === "completed" || l.status === "partial"));
      if (ok) streak++;
      else if (d === today) { /* 오늘은 아직 안 했어도 어제부터 계산 */ }
      else break;
      if (streak > 365) break;
    }

    const byGoal = goals.map((g) => {
      const gl = logs.filter((l) => l.goal_id === g.id);
      const missed = gl.filter((l) => l.status === "missed").length;
      const completed = gl.filter((l) => l.status === "completed").length;
      return { title: g.title, missed, completed, total: gl.length };
    }).filter((g) => g.total > 0);
    const mostMissed = [...byGoal].sort((a, b) => b.missed - a.missed)[0];
    const mostStable = [...byGoal].sort((a, b) => (b.completed / b.total) - (a.completed / a.total))[0];

    return { todayRate, weekRate, catMinutes, goalProgress, streak, mostMissed, mostStable };
  }, [data, today]);

  if (!data || !stats) return <p className="text-sm text-mute">계산 중…</p>;

  return (
    <div className="space-y-4">
      <h1 className="text-xl font-extrabold">통계</h1>
      <div className="grid grid-cols-3 gap-2">
        <Stat label="오늘 완료율" value={stats.todayRate != null ? `${stats.todayRate}%` : "—"} />
        <Stat label="이번 주 완료율" value={stats.weekRate != null ? `${stats.weekRate}%` : "—"} />
        <Stat label="연속 수행일" value={`${stats.streak}일`} />
      </div>
      <div className="card p-4">
        <h2 className="text-sm font-extrabold mb-3">주제별 누적 시간</h2>
        {stats.catMinutes.length === 0 && <p className="text-sm text-mute">기록이 쌓이면 여기에 표시됩니다.</p>}
        <div className="space-y-2">
          {stats.catMinutes.map((c) => {
            const max = stats.catMinutes[0].min;
            return (
              <div key={c.name}>
                <div className="flex justify-between text-xs mb-0.5"><span className="font-semibold">{c.name}</span><span className="text-mute">{fmtMinutes(c.min)}</span></div>
                <div className="h-2 rounded-full bg-line overflow-hidden"><div className="h-full rounded-full" style={{ width: `${(c.min / max) * 100}%`, background: c.color }} /></div>
              </div>
            );
          })}
        </div>
      </div>
      <div className="card p-4">
        <h2 className="text-sm font-extrabold mb-3">목표별 진행률</h2>
        {stats.goalProgress.length === 0 && <p className="text-sm text-mute">진도형 목표가 없습니다.</p>}
        <div className="space-y-2">
          {stats.goalProgress.map((g) => (
            <div key={g.title}>
              <div className="flex justify-between text-xs mb-0.5"><span className="font-semibold truncate">{g.title}</span><span className="text-mute">{g.pct}%</span></div>
              <div className="h-2 rounded-full bg-line overflow-hidden"><div className="h-full bg-pine" style={{ width: `${g.pct}%` }} /></div>
            </div>
          ))}
        </div>
      </div>
      {(stats.mostMissed || stats.mostStable) && (
        <div className="card p-4 text-sm space-y-1">
          {stats.mostStable && <p>가장 안정적으로 수행: <b>{stats.mostStable.title}</b> ({stats.mostStable.completed}/{stats.mostStable.total} 완료)</p>}
          {stats.mostMissed && stats.mostMissed.missed > 0 && <p>가장 많이 밀림: <b>{stats.mostMissed.title}</b> ({stats.mostMissed.missed}회 미완료)</p>}
        </div>
      )}
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="card p-3 text-center">
      <div className="text-xl font-extrabold">{value}</div>
      <div className="text-[11px] text-mute mt-0.5">{label}</div>
    </div>
  );
}
