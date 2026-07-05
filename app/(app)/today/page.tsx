"use client";
import { useMemo, useState } from "react";
import Link from "next/link";
import CheckInSheet, { saveLog } from "@/components/CheckInSheet";
import { generateDayPlan } from "@/lib/calc";
import { fmtDate, fmtMinutes, todayInTz } from "@/lib/date";
import { useAppData } from "@/lib/useAppData";
import type { PlanItem } from "@/lib/types";

export default function TodayPage() {
  const { data, error, reload } = useAppData();
  const [sheet, setSheet] = useState<PlanItem | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const today = data ? todayInTz(data.profile.timezone) : "";
  const plan = useMemo(() => {
    if (!data) return null;
    return generateDayPlan({ ...data, date: today });
  }, [data, today]);

  if (error) return <p className="text-sm text-danger">데이터를 불러오지 못했습니다: {error}. Supabase에 schema.sql을 실행했는지 확인하세요.</p>;
  if (!data || !plan) return <p className="text-sm text-mute">계산 중…</p>;

  const doneCount = plan.items.filter((i) => i.log && i.log.status !== "missed").length;
  const grouped = new Map<string, PlanItem[]>();
  for (const item of plan.items) {
    const cat = data.categories.find((c) => c.id === item.categoryId);
    const key = cat ? cat.name : "기타";
    grouped.set(key, [...(grouped.get(key) || []), item]);
  }

  return (
    <div className="space-y-4">
      <section className="card p-5">
        <div className="text-xs font-bold text-mute">{fmtDate(today)}</div>
        <h1 className="mt-1 text-xl font-extrabold leading-snug">
          오늘 이것만 하면<br /><span className="text-pine">목표 날짜에 도착합니다.</span>
        </h1>
        <div className="mt-3 flex gap-4 text-sm">
          <div><span className="font-extrabold">{plan.items.length}</span><span className="text-mute">개 할 일</span></div>
          {plan.totalMinutes > 0 && <div><span className="font-extrabold">{fmtMinutes(plan.totalMinutes)}</span><span className="text-mute"> 예상</span></div>}
          <div><span className="font-extrabold">{doneCount}</span><span className="text-mute">개 체크됨</span></div>
        </div>
      </section>

      {notice && (
        <div className="card p-4 text-sm border-pine/40 bg-pine/5">{notice}</div>
      )}
      {plan.warnings.map((w, i) => (
        <div key={i} className="card p-4 text-sm border-amber/40 bg-amber/5 text-amber">{w.message}</div>
      ))}

      {plan.items.length === 0 && (
        <div className="card p-8 text-center text-sm text-mute">
          오늘 할 일이 없습니다.{" "}
          <Link href="/goals/new" className="text-pine font-semibold underline">첫 목표를 만들어 보세요.</Link>
        </div>
      )}

      {[...grouped.entries()].map(([cat, items]) => {
        const color = data.categories.find((c) => c.name === cat)?.color || "#6B7280";
        return (
          <section key={cat} className="space-y-2">
            <h2 className="flex items-center gap-2 text-sm font-extrabold">
              <span className="inline-block h-2.5 w-2.5 rounded-full" style={{ background: color }} />{cat}
            </h2>
            {items.map((item) => <TodayCard key={item.key} item={item} onOpen={() => setSheet(item)} onQuickDone={async () => {
              await saveLog(item, today, { status: "completed", actual_value: item.plannedValue, actual_minutes: item.plannedMinutes });
              setNotice(null); reload();
            }} />)}
          </section>
        );
      })}

      {sheet && (
        <CheckInSheet item={sheet} date={today} onClose={() => setSheet(null)} onSaved={(n) => { setSheet(null); setNotice(n); reload(); }} />
      )}
    </div>
  );
}

function TodayCard({ item, onOpen, onQuickDone }: { item: PlanItem; onOpen: () => void; onQuickDone: () => void }) {
  const status = item.log?.status;
  const statusChip =
    status === "completed" ? <span className="chip bg-pine/10 text-pine">완료</span> :
    status === "partial" ? <span className="chip bg-amber/10 text-amber">일부 완료</span> :
    status === "missed" ? <span className="chip bg-danger/10 text-danger">미완료</span> : null;

  return (
    <div className={`card p-4 ${status === "completed" ? "opacity-60" : ""}`}>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <Link href={`/goals/${item.goalId}`} className="font-bold hover:underline">
              {item.title}{item.subtitle ? <span className="text-mute font-semibold"> · {item.subtitle}</span> : null}
            </Link>
            {statusChip}
            {item.warning && <span className="chip bg-amber/10 text-amber">과부하</span>}
          </div>
          <div className="mt-1 text-sm text-mute">
            {item.plannedValue != null && <>오늘 <b className="text-ink">{item.plannedValue}{item.unit || ""}</b></>}
            {item.plannedValue == null && item.type === "time" && <>오늘 <b className="text-ink">{item.plannedMinutes}분</b></>}
            {item.plannedValue == null && item.type === "check" && <>오늘 <b className="text-ink">완료 체크</b></>}
            {item.plannedValue != null && item.plannedMinutes ? <> · 예상 {fmtMinutes(item.plannedMinutes)}</> : null}
            {item.type === "frequency" && item.weeklyTarget ? <> · 이번 주 {item.weeklyDone}/{item.weeklyTarget}회</> : null}
          </div>
          {(item.completedTotal != null && item.targetValue != null) && (
            <div className="mt-2">
              <div className="h-1.5 rounded-full bg-line overflow-hidden">
                <div className="h-full bg-pine" style={{ width: `${Math.min(100, (item.completedTotal / Number(item.targetValue)) * 100)}%` }} />
              </div>
              <div className="mt-1 text-[11px] text-mute">
                {item.completedTotal} / {item.targetValue}{item.unit || ""}
                {item.daysLeft != null && <> · D-{item.daysLeft}</>}
              </div>
            </div>
          )}
        </div>
        <div className="flex flex-col gap-1.5 shrink-0">
          <button className="btn-primary px-3 py-1.5" onClick={onQuickDone}>완료</button>
          <button className="btn-ghost px-3 py-1.5" onClick={onOpen}>기록</button>
        </div>
      </div>
    </div>
  );
}
