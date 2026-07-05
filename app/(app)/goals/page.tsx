"use client";
import Link from "next/link";
import { useMemo } from "react";
import { calculateDailyRequired, updateGoalProgressFromLogs } from "@/lib/calc";
import { diffDays, todayInTz } from "@/lib/date";
import { useAppData } from "@/lib/useAppData";
import type { Goal } from "@/lib/types";

export default function GoalsPage() {
  const { data } = useAppData();
  const today = data ? todayInTz(data.profile.timezone) : "";

  const rows = useMemo(() => {
    if (!data) return [];
    return data.goals.filter((g) => g.status !== "archived").map((g) => {
      const logs = data.logs.filter((l) => l.goal_id === g.id && !l.subtask_id);
      let progressPct: number | null = null;
      let todayNeed = "";
      let state: "정상" | "주의" | "과부하" | "완료" = "정상";
      if (g.status === "completed") state = "완료";
      if (g.goal_type === "progress" && g.target_value) {
        const done = updateGoalProgressFromLogs(g, logs);
        progressPct = Math.min(100, Math.round((done / Number(g.target_value)) * 100));
        const { required, remaining, activeDays } = calculateDailyRequired(g, logs, today);
        if (remaining <= 0) state = "완료";
        else {
          todayNeed = `오늘 ${required}${g.unit || ""}`;
          if (g.max_daily_amount && required > Number(g.max_daily_amount)) state = "과부하";
          else if (activeDays > 0 && activeDays <= 7 && remaining > 0) state = "주의";
          if (g.deadline && diffDays(today, g.deadline) < 0) state = "과부하";
        }
      } else if (g.goal_type === "time") {
        todayNeed = `매일 ${g.fixed_minutes_per_day || 0}분`;
      } else if (g.goal_type === "frequency") {
        todayNeed = `주 ${g.weekly_target_count || 0}회`;
      }
      if (g.status === "paused") todayNeed = "일시 중지";
      return { g, progressPct, todayNeed, state };
    });
  }, [data, today]);

  if (!data) return <p className="text-sm text-mute">불러오는 중…</p>;

  const stateChip = (s: string) =>
    s === "완료" ? "bg-pine/10 text-pine" : s === "과부하" ? "bg-danger/10 text-danger" : s === "주의" ? "bg-amber/10 text-amber" : "bg-line text-mute";

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-extrabold">목표</h1>
        <Link href="/goals/new" className="btn-primary">+ 새 목표</Link>
      </div>
      {rows.length === 0 && (
        <div className="card p-8 text-center text-sm text-mute">아직 목표가 없습니다. 첫 목표를 만들어 보세요.</div>
      )}
      <div className="space-y-2">
        {rows.map(({ g, progressPct, todayNeed, state }) => {
          const cat = data.categories.find((c) => c.id === g.category_id);
          return (
            <Link key={g.id} href={`/goals/${g.id}`} className={`card p-4 block hover:border-pine/50 ${g.status === "paused" ? "opacity-60" : ""}`}>
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  {cat && <span className="h-2.5 w-2.5 rounded-full shrink-0" style={{ background: cat.color }} />}
                  <span className="font-bold truncate">{g.title}</span>
                </div>
                <span className={`chip shrink-0 ${stateChip(state)}`}>{state}</span>
              </div>
              <div className="mt-1 text-xs text-mute">
                {cat?.name || "기타"} · {typeName(g)} {todayNeed && `· ${todayNeed}`}
                {g.deadline && <> · ~{g.deadline}</>}
              </div>
              {progressPct != null && (
                <div className="mt-2 h-1.5 rounded-full bg-line overflow-hidden">
                  <div className="h-full bg-pine" style={{ width: `${progressPct}%` }} />
                </div>
              )}
            </Link>
          );
        })}
      </div>
    </div>
  );
}

function typeName(g: Goal) {
  return { progress: "진도형", time: "시간형", frequency: "횟수형", check: "체크형", hybrid: "복합형" }[g.goal_type];
}
