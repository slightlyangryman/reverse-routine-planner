"use client";
import { useState } from "react";
import { supabase } from "@/lib/supabase/client";
import { DOW_KO } from "@/lib/date";
import type { Category, Goal, GoalType, Subtask, SubtaskType } from "@/lib/types";

const TYPE_INFO: Record<GoalType, { name: string; desc: string }> = {
  progress: { name: "진도형", desc: "예: 인강 50/304강, 책 103/359페이지" },
  time: { name: "시간형", desc: "예: 영어 번역 매일 60분" },
  frequency: { name: "횟수형", desc: "예: 복싱 주 4회" },
  check: { name: "체크형", desc: "예: 스트레칭, 일기" },
  hybrid: { name: "복합형", desc: "예: 강의 3강 + 실습 30분" },
};

type SubDraft = Partial<Subtask> & { title: string; subtask_type: SubtaskType };

function num(v: string): number | null {
  return v === "" ? null : Number(v);
}

export default function GoalForm({ categories, goal, subtasks, onDone }: {
  categories: Category[];
  goal?: Goal;
  subtasks?: Subtask[];
  onDone: () => void;
}) {
  const [f, setF] = useState({
    title: goal?.title || "",
    category_id: goal?.category_id || categories[0]?.id || "",
    goal_type: (goal?.goal_type || "progress") as GoalType,
    current_value: goal ? String(goal.current_value) : "0",
    target_value: goal?.target_value != null ? String(goal.target_value) : "",
    unit: goal?.unit || "",
    deadline: goal?.deadline || "",
    minutes_per_unit: goal?.minutes_per_unit != null ? String(goal.minutes_per_unit) : "",
    fixed_minutes_per_day: goal?.fixed_minutes_per_day != null ? String(goal.fixed_minutes_per_day) : "",
    weekly_target_count: goal?.weekly_target_count != null ? String(goal.weekly_target_count) : "",
    max_daily_amount: goal?.max_daily_amount != null ? String(goal.max_daily_amount) : "",
    priority: goal?.priority || "medium",
    repeat_days: goal?.repeat_days || ([] as number[]),
    notes: goal?.notes || "",
  });
  const [subs, setSubs] = useState<SubDraft[]>(
    (subtasks || []).map((s) => ({ ...s })) as SubDraft[]
  );
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const t = f.goal_type;

  function toggleDay(d: number) {
    setF((p) => ({ ...p, repeat_days: p.repeat_days.includes(d) ? p.repeat_days.filter((x) => x !== d) : [...p.repeat_days, d].sort() }));
  }

  async function save() {
    if (!f.title.trim()) { setErr("목표명을 입력하세요."); return; }
    if (t === "progress" && (!f.target_value || !f.deadline)) { setErr("진도형은 목표 수치와 목표 날짜가 필요합니다."); return; }
    if (t === "time" && !f.fixed_minutes_per_day) { setErr("시간형은 하루 고정 시간이 필요합니다."); return; }
    if (t === "frequency" && !f.weekly_target_count) { setErr("횟수형은 주간 목표 횟수가 필요합니다."); return; }
    if (t === "hybrid" && subs.length === 0) { setErr("복합형은 하위 작업을 1개 이상 추가하세요."); return; }
    setBusy(true); setErr(null);
    try {
      const sb = supabase();
      const { data: userData } = await sb.auth.getUser();
      const userId = userData.user!.id;
      const row = {
        user_id: userId,
        category_id: f.category_id || null,
        title: f.title.trim(),
        goal_type: t,
        current_value: Number(f.current_value) || 0,
        target_value: num(f.target_value),
        unit: f.unit || null,
        deadline: f.deadline || null,
        minutes_per_unit: num(f.minutes_per_unit),
        fixed_minutes_per_day: num(f.fixed_minutes_per_day),
        weekly_target_count: num(f.weekly_target_count),
        max_daily_amount: num(f.max_daily_amount),
        priority: f.priority,
        repeat_days: f.repeat_days.length ? f.repeat_days : null,
        notes: f.notes || null,
      };
      let goalId = goal?.id;
      if (goalId) {
        const { error } = await sb.from("goals").update(row).eq("id", goalId);
        if (error) throw error;
      } else {
        const { data, error } = await sb.from("goals").insert(row).select("id").single();
        if (error) throw error;
        goalId = data.id;
      }
      if (t === "hybrid" && goalId) {
        await sb.from("goal_subtasks").delete().eq("goal_id", goalId);
        const subRows = subs.map((s, i) => ({
          user_id: userId, goal_id: goalId, title: s.title || `작업 ${i + 1}`,
          subtask_type: s.subtask_type,
          current_value: Number(s.current_value) || 0,
          target_value: s.target_value != null && s.target_value !== ("" as any) ? Number(s.target_value) : null,
          unit: s.unit || null,
          deadline: s.deadline || null,
          minutes_per_unit: s.minutes_per_unit ? Number(s.minutes_per_unit) : null,
          fixed_minutes_per_day: s.fixed_minutes_per_day ? Number(s.fixed_minutes_per_day) : null,
          weekly_target_count: s.weekly_target_count ? Number(s.weekly_target_count) : null,
          max_daily_amount: s.max_daily_amount ? Number(s.max_daily_amount) : null,
          repeat_days: s.repeat_days && s.repeat_days.length ? s.repeat_days : null,
          sort_order: i,
        }));
        const { error } = await sb.from("goal_subtasks").insert(subRows);
        if (error) throw error;
      }
      onDone();
    } catch (e: any) {
      setErr(e.message || "저장에 실패했습니다.");
    }
    setBusy(false);
  }

  const set = (k: string) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) =>
    setF((p) => ({ ...p, [k]: e.target.value }));

  return (
    <div className="space-y-4">
      <section className="card p-4 space-y-3">
        <div>
          <label className="label">목표명 *</label>
          <input className="input" value={f.title} onChange={set("title")} placeholder="예: 재무 인강 완강" />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="label">주제 *</label>
            <select className="input" value={f.category_id} onChange={set("category_id")}>
              {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
          </div>
          <div>
            <label className="label">우선순위 *</label>
            <select className="input" value={f.priority} onChange={set("priority")}>
              <option value="high">높음</option><option value="medium">보통</option><option value="low">낮음</option>
            </select>
          </div>
        </div>
        <div>
          <label className="label">관리 방식 *</label>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
            {(Object.keys(TYPE_INFO) as GoalType[]).map((k) => (
              <button key={k} type="button"
                className={`rounded-lg border px-3 py-2 text-left ${t === k ? "border-pine bg-pine/5" : "border-line"}`}
                onClick={() => setF((p) => ({ ...p, goal_type: k }))}>
                <div className="text-sm font-bold">{TYPE_INFO[k].name}</div>
                <div className="text-[11px] text-mute">{TYPE_INFO[k].desc}</div>
              </button>
            ))}
          </div>
        </div>
      </section>

      {t === "progress" && (
        <section className="card p-4 grid grid-cols-2 gap-3">
          <div><label className="label">현재 수치 *</label><input className="input" type="number" value={f.current_value} onChange={set("current_value")} /></div>
          <div><label className="label">목표 수치 *</label><input className="input" type="number" value={f.target_value} onChange={set("target_value")} placeholder="304" /></div>
          <div><label className="label">단위 *</label><input className="input" value={f.unit} onChange={set("unit")} placeholder="강 / 페이지 / 문제" /></div>
          <div><label className="label">목표 날짜 *</label><input className="input" type="date" value={f.deadline} onChange={set("deadline")} /></div>
          <div><label className="label">1단위 소요 시간(분)</label><input className="input" type="number" value={f.minutes_per_unit} onChange={set("minutes_per_unit")} placeholder="25" /></div>
          <div><label className="label">하루 최대 가능량</label><input className="input" type="number" value={f.max_daily_amount} onChange={set("max_daily_amount")} placeholder="6" /></div>
        </section>
      )}
      {t === "time" && (
        <section className="card p-4 grid grid-cols-2 gap-3">
          <div><label className="label">하루 고정 시간(분) *</label><input className="input" type="number" value={f.fixed_minutes_per_day} onChange={set("fixed_minutes_per_day")} placeholder="60" /></div>
          <div><label className="label">목표 날짜 (선택)</label><input className="input" type="date" value={f.deadline} onChange={set("deadline")} /></div>
        </section>
      )}
      {t === "frequency" && (
        <section className="card p-4 grid grid-cols-2 gap-3">
          <div><label className="label">주간 목표 횟수 *</label><input className="input" type="number" value={f.weekly_target_count} onChange={set("weekly_target_count")} placeholder="4" /></div>
          <div><label className="label">1회 소요 시간(분)</label><input className="input" type="number" value={f.fixed_minutes_per_day} onChange={set("fixed_minutes_per_day")} placeholder="60" /></div>
          <div className="col-span-2"><label className="label">목표 날짜 (선택)</label><input className="input" type="date" value={f.deadline} onChange={set("deadline")} /></div>
        </section>
      )}
      {t === "check" && (
        <section className="card p-4 grid grid-cols-2 gap-3">
          <div><label className="label">1회 소요 시간(분)</label><input className="input" type="number" value={f.fixed_minutes_per_day} onChange={set("fixed_minutes_per_day")} placeholder="10" /></div>
          <div><label className="label">목표 날짜 (선택)</label><input className="input" type="date" value={f.deadline} onChange={set("deadline")} /></div>
        </section>
      )}

      {t === "hybrid" && (
        <section className="card p-4 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-extrabold">하위 작업</h3>
            <button type="button" className="btn-ghost px-2 py-1 text-xs" onClick={() => setSubs((p) => [...p, { title: "", subtask_type: "time" }])}>+ 추가</button>
          </div>
          {subs.map((s, i) => (
            <div key={i} className="rounded-lg border border-line p-3 space-y-2">
              <div className="grid grid-cols-2 gap-2">
                <input className="input" value={s.title} placeholder="작업명 (예: 실습)" onChange={(e) => setSubs((p) => p.map((x, j) => j === i ? { ...x, title: e.target.value } : x))} />
                <select className="input" value={s.subtask_type} onChange={(e) => setSubs((p) => p.map((x, j) => j === i ? { ...x, subtask_type: e.target.value as SubtaskType } : x))}>
                  <option value="progress">진도형</option><option value="time">시간형</option>
                  <option value="frequency">횟수형</option><option value="check">체크형</option>
                </select>
              </div>
              {s.subtask_type === "progress" && (
                <div className="grid grid-cols-3 gap-2">
                  <input className="input" type="number" placeholder="현재" value={s.current_value ?? ""} onChange={(e) => setSubs((p) => p.map((x, j) => j === i ? { ...x, current_value: e.target.value as any } : x))} />
                  <input className="input" type="number" placeholder="목표" value={s.target_value ?? ""} onChange={(e) => setSubs((p) => p.map((x, j) => j === i ? { ...x, target_value: e.target.value as any } : x))} />
                  <input className="input" placeholder="단위" value={s.unit ?? ""} onChange={(e) => setSubs((p) => p.map((x, j) => j === i ? { ...x, unit: e.target.value } : x))} />
                  <input className="input col-span-2" type="date" value={s.deadline ?? ""} onChange={(e) => setSubs((p) => p.map((x, j) => j === i ? { ...x, deadline: e.target.value } : x))} />
                  <input className="input" type="number" placeholder="분/단위" value={s.minutes_per_unit ?? ""} onChange={(e) => setSubs((p) => p.map((x, j) => j === i ? { ...x, minutes_per_unit: e.target.value as any } : x))} />
                </div>
              )}
              {s.subtask_type === "time" && (
                <input className="input" type="number" placeholder="하루 고정 시간(분)" value={s.fixed_minutes_per_day ?? ""} onChange={(e) => setSubs((p) => p.map((x, j) => j === i ? { ...x, fixed_minutes_per_day: e.target.value as any } : x))} />
              )}
              {s.subtask_type === "frequency" && (
                <input className="input" type="number" placeholder="주간 목표 횟수" value={s.weekly_target_count ?? ""} onChange={(e) => setSubs((p) => p.map((x, j) => j === i ? { ...x, weekly_target_count: e.target.value as any } : x))} />
              )}
              <button type="button" className="text-xs text-danger underline" onClick={() => setSubs((p) => p.filter((_, j) => j !== i))}>삭제</button>
            </div>
          ))}
        </section>
      )}

      <section className="card p-4 space-y-3">
        <div>
          <label className="label">반복 요일 (비우면 매일)</label>
          <div className="flex gap-1.5">
            {DOW_KO.map((d, i) => (
              <button key={i} type="button"
                className={`h-9 w-9 rounded-full text-sm font-bold ${f.repeat_days.includes(i) ? "bg-pine text-white" : "bg-line/60 text-mute"}`}
                onClick={() => toggleDay(i)}>{d}</button>
            ))}
          </div>
        </div>
        <div>
          <label className="label">메모</label>
          <textarea className="input" rows={2} value={f.notes} onChange={set("notes")} />
        </div>
      </section>

      {err && <p className="text-sm text-danger">{err}</p>}
      <button className="btn-primary w-full py-3" disabled={busy} onClick={save}>
        {goal ? "변경 사항 저장" : "목표 만들기"}
      </button>
    </div>
  );
}
