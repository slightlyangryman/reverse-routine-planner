"use client";
import { useMemo, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import GoalForm from "@/components/GoalForm";
import { supabase } from "@/lib/supabase/client";
import { calculateDailyRequired, updateGoalProgressFromLogs } from "@/lib/calc";
import { fmtMinutes, todayInTz } from "@/lib/date";
import { useAppData } from "@/lib/useAppData";

export default function GoalDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { data, reload } = useAppData();
  const router = useRouter();
  const [editing, setEditing] = useState(false);

  const goal = data?.goals.find((g) => g.id === id);
  const subs = useMemo(() => data?.subtasks.filter((s) => s.goal_id === id) || [], [data, id]);
  const logs = useMemo(() =>
    (data?.logs.filter((l) => l.goal_id === id) || []).sort((a, b) => b.log_date.localeCompare(a.log_date)),
  [data, id]);

  if (!data) return <p className="text-sm text-mute">불러오는 중…</p>;
  if (!goal) return <p className="text-sm text-mute">목표를 찾을 수 없습니다.</p>;

  const today = todayInTz(data.profile.timezone);
  const goalLogs = logs.filter((l) => !l.subtask_id);
  const done = updateGoalProgressFromLogs(goal, goalLogs);
  const { required, remaining, activeDays } = calculateDailyRequired(goal, goalLogs, today);

  async function setStatus(status: string) {
    await supabase().from("goals").update({ status }).eq("id", goal!.id);
    reload();
  }
  async function remove() {
    if (!confirm("이 목표와 모든 기록을 삭제할까요?")) return;
    await supabase().from("goals").delete().eq("id", goal!.id);
    router.push("/goals");
  }

  if (editing) {
    return (
      <div className="space-y-4">
        <h1 className="text-xl font-extrabold">목표 수정</h1>
        <GoalForm categories={data.categories} goal={goal} subtasks={subs} onDone={() => { setEditing(false); reload(); }} />
        <button className="w-full text-xs text-mute underline" onClick={() => setEditing(false)}>취소</button>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="card p-5">
        <div className="flex items-start justify-between gap-2">
          <h1 className="text-xl font-extrabold">{goal.title}</h1>
          <span className="chip bg-line text-mute">{goal.status === "active" ? "진행 중" : goal.status === "paused" ? "일시 중지" : goal.status === "completed" ? "완료" : "보관"}</span>
        </div>
        {goal.goal_type === "progress" && goal.target_value && (
          <>
            <div className="mt-3 h-2 rounded-full bg-line overflow-hidden">
              <div className="h-full bg-pine" style={{ width: `${Math.min(100, (done / Number(goal.target_value)) * 100)}%` }} />
            </div>
            <div className="mt-2 text-sm text-mute">
              <b className="text-ink">{done}</b> / {goal.target_value}{goal.unit || ""} · 남은 양 {remaining}{goal.unit || ""}
              {goal.deadline && <> · ~{goal.deadline} (활성 {activeDays}일)</>}
            </div>
            {remaining > 0 && (
              <p className="mt-2 text-sm">
                지금 페이스면 <b className="text-pine">하루 {required}{goal.unit || ""}</b>
                {goal.minutes_per_unit ? ` · 약 ${fmtMinutes(required * goal.minutes_per_unit)}` : ""} 하면 목표 날짜에 도착합니다.
              </p>
            )}
          </>
        )}
        {goal.notes && <p className="mt-3 text-sm text-mute">{goal.notes}</p>}
        <div className="mt-4 flex flex-wrap gap-2">
          <button className="btn-ghost" onClick={() => setEditing(true)}>수정</button>
          {goal.status === "active"
            ? <button className="btn-ghost" onClick={() => setStatus("paused")}>일시 중지</button>
            : <button className="btn-ghost" onClick={() => setStatus("active")}>다시 시작</button>}
          {goal.status !== "completed" && <button className="btn-ghost" onClick={() => setStatus("completed")}>완료 처리</button>}
          <button className="btn-ghost" onClick={() => setStatus("archived")}>보관</button>
          <button className="btn-danger" onClick={remove}>삭제</button>
        </div>
      </div>

      {subs.length > 0 && (
        <div className="card p-4">
          <h2 className="text-sm font-extrabold mb-2">하위 작업</h2>
          <ul className="space-y-1 text-sm">
            {subs.map((s) => <li key={s.id} className="flex justify-between"><span>{s.title}</span><span className="text-mute">{{ progress: "진도형", time: "시간형", frequency: "횟수형", check: "체크형" }[s.subtask_type]}</span></li>)}
          </ul>
        </div>
      )}

      <div className="card p-4">
        <h2 className="text-sm font-extrabold mb-2">최근 기록</h2>
        {logs.length === 0 && <p className="text-sm text-mute">아직 기록이 없습니다.</p>}
        <ul className="space-y-1.5">
          {logs.slice(0, 30).map((l) => (
            <li key={l.id} className="flex items-center justify-between text-sm">
              <span className="text-mute">{l.log_date}{l.subtask_id ? ` · ${subs.find((s) => s.id === l.subtask_id)?.title || ""}` : ""}</span>
              <span>
                {l.actual_value != null && <b>{l.actual_value}{goal.unit || ""} </b>}
                {l.actual_minutes ? <span className="text-mute">{l.actual_minutes}분 </span> : null}
                <span className={`chip ${l.status === "completed" ? "bg-pine/10 text-pine" : l.status === "partial" ? "bg-amber/10 text-amber" : "bg-danger/10 text-danger"}`}>
                  {{ completed: "완료", partial: "일부", missed: "미완료", skipped: "건너뜀" }[l.status]}
                </span>
              </span>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
