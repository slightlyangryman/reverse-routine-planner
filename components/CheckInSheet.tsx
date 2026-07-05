"use client";
import { useState } from "react";
import { supabase } from "@/lib/supabase/client";
import type { LogStatus, PlanItem } from "@/lib/types";

export async function saveLog(item: PlanItem, date: string, patch: {
  status: LogStatus; actual_value?: number | null; actual_minutes?: number | null; memo?: string | null;
}) {
  const sb = supabase();
  const { data: userData } = await sb.auth.getUser();
  const userId = userData.user!.id;
  let q = sb.from("daily_logs").select("id").eq("goal_id", item.goalId).eq("log_date", date);
  q = item.subtaskId ? q.eq("subtask_id", item.subtaskId) : q.is("subtask_id", null);
  const { data: existing } = await q.maybeSingle();
  const row = {
    user_id: userId,
    goal_id: item.goalId,
    subtask_id: item.subtaskId,
    log_date: date,
    planned_value: item.plannedValue,
    planned_minutes: item.plannedMinutes,
    ...patch,
  };
  if (existing) {
    const { error } = await sb.from("daily_logs").update(row).eq("id", existing.id);
    if (error) throw error;
  } else {
    const { error } = await sb.from("daily_logs").insert(row);
    if (error) throw error;
  }
}

export default function CheckInSheet({ item, date, onClose, onSaved }: {
  item: PlanItem; date: string; onClose: () => void; onSaved: (notice: string | null) => void;
}) {
  const [actualValue, setActualValue] = useState<string>(item.log?.actual_value != null ? String(item.log.actual_value) : "");
  const [actualMinutes, setActualMinutes] = useState<string>(item.log?.actual_minutes != null ? String(item.log.actual_minutes) : "");
  const [memo, setMemo] = useState(item.log?.memo || "");
  const [busy, setBusy] = useState(false);

  async function submit(status: LogStatus) {
    setBusy(true);
    try {
      const av = actualValue === "" ? (status === "completed" ? item.plannedValue : status === "missed" || status === "skipped" ? 0 : null) : Number(actualValue);
      const am = actualMinutes === "" ? (status === "completed" ? item.plannedMinutes : status === "missed" || status === "skipped" ? 0 : null) : Number(actualMinutes);
      await saveLog(item, date, { status, actual_value: av, actual_minutes: am, memo: memo || null });
      let notice: string | null = null;
      if (status === "partial" && item.plannedValue != null && av != null && av < item.plannedValue) {
        notice = `괜찮습니다. 오늘 못한 ${item.plannedValue - av}${item.unit || ""}은 남은 기간에 나누어 다시 계산했습니다.`;
      } else if (status === "missed") {
        notice = "괜찮습니다. 남은 기간 기준으로 다시 계산했습니다.";
      }
      onSaved(notice);
    } catch (e: any) {
      alert(e.message || "저장에 실패했습니다.");
    }
    setBusy(false);
  }

  return (
    <div className="fixed inset-0 z-30 flex items-end sm:items-center justify-center bg-ink/40 p-0 sm:p-4" onClick={onClose}>
      <div className="w-full sm:max-w-md bg-white rounded-t-2xl sm:rounded-2xl p-5 space-y-4" onClick={(e) => e.stopPropagation()}>
        <div>
          <h3 className="font-extrabold text-lg">{item.title}{item.subtitle ? ` · ${item.subtitle}` : ""}</h3>
          <p className="text-sm text-mute mt-0.5">
            오늘 목표{" "}
            {item.plannedValue != null && `${item.plannedValue}${item.unit || ""}`}
            {item.plannedValue != null && item.plannedMinutes ? " · " : ""}
            {item.plannedMinutes ? `약 ${item.plannedMinutes}분` : item.plannedValue == null ? "완료 체크" : ""}
          </p>
        </div>
        {(item.type === "progress" || item.type === "frequency") && (
          <div>
            <label className="label">실제 완료량 {item.unit ? `(${item.unit})` : ""}</label>
            <input className="input" type="number" inputMode="decimal" value={actualValue} onChange={(e) => setActualValue(e.target.value)} placeholder={item.plannedValue != null ? String(item.plannedValue) : "0"} />
          </div>
        )}
        <div>
          <label className="label">실제 수행 시간 (분)</label>
          <input className="input" type="number" inputMode="numeric" value={actualMinutes} onChange={(e) => setActualMinutes(e.target.value)} placeholder={item.plannedMinutes ? String(item.plannedMinutes) : "0"} />
        </div>
        <div>
          <label className="label">메모</label>
          <input className="input" value={memo} onChange={(e) => setMemo(e.target.value)} placeholder="선택" />
        </div>
        <div className="grid grid-cols-3 gap-2">
          <button className="btn-primary" disabled={busy} onClick={() => submit("completed")}>완료</button>
          <button className="btn-ghost" disabled={busy} onClick={() => submit("partial")}>일부 완료</button>
          <button className="btn-danger" disabled={busy} onClick={() => submit("missed")}>미완료</button>
        </div>
        <button className="w-full text-xs text-mute underline" onClick={onClose}>닫기</button>
      </div>
    </div>
  );
}
