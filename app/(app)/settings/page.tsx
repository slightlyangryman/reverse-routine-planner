"use client";
import { useEffect, useRef, useState } from "react";
import { supabase } from "@/lib/supabase/client";
import { useAppData } from "@/lib/useAppData";

export default function SettingsPage() {
  const { data, reload } = useAppData();
  const [f, setF] = useState({ daily: "240", weekday: "240", weekend: "360", tz: "Asia/Seoul", name: "" });
  const [msg, setMsg] = useState<string | null>(null);
  const [newCat, setNewCat] = useState("");
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (data) setF({
      daily: String(data.profile.daily_capacity_minutes),
      weekday: String(data.profile.weekday_capacity_minutes),
      weekend: String(data.profile.weekend_capacity_minutes),
      tz: data.profile.timezone,
      name: data.profile.display_name || "",
    });
  }, [data]);

  if (!data) return <p className="text-sm text-mute">불러오는 중…</p>;

  async function saveProfile() {
    const { error } = await supabase().from("profiles").update({
      daily_capacity_minutes: Number(f.daily) || 240,
      weekday_capacity_minutes: Number(f.weekday) || 240,
      weekend_capacity_minutes: Number(f.weekend) || 360,
      timezone: f.tz || "Asia/Seoul",
      display_name: f.name || null,
    }).eq("id", data!.profile.id);
    setMsg(error ? error.message : "저장했습니다.");
    reload();
  }

  async function addCategory() {
    if (!newCat.trim()) return;
    await supabase().from("categories").insert({
      user_id: data!.profile.id, name: newCat.trim(),
      color: "#" + Math.floor(Math.random() * 0x7fffff + 0x400000).toString(16),
      sort_order: data!.categories.length + 1,
    });
    setNewCat(""); reload();
  }

  async function removeCategory(id: string) {
    if (!confirm("이 주제를 삭제할까요? 연결된 목표는 '기타'로 이동합니다.")) return;
    await supabase().from("categories").delete().eq("id", id);
    reload();
  }

  function exportJson() {
    const payload = {
      exported_at: new Date().toISOString(),
      profile: data!.profile,
      categories: data!.categories,
      goals: data!.goals,
      goal_subtasks: data!.subtasks,
      daily_logs: data!.logs,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `rrp-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
  }

  async function importJson(file: File) {
    try {
      const raw = JSON.parse(await file.text());
      const sb = supabase();
      const uid = data!.profile.id;
      const idMap = new Map<string, string>();
      for (const c of raw.categories || []) {
        const existing = data!.categories.find((x) => x.name === c.name);
        if (existing) { idMap.set(c.id, existing.id); continue; }
        const { data: ins } = await sb.from("categories").insert({ user_id: uid, name: c.name, color: c.color, sort_order: c.sort_order }).select("id").single();
        if (ins) idMap.set(c.id, ins.id);
      }
      const goalMap = new Map<string, string>();
      for (const g of raw.goals || []) {
        const { id, user_id, category_id, created_at, updated_at, ...rest } = g;
        const { data: ins, error } = await sb.from("goals").insert({ ...rest, user_id: uid, category_id: category_id ? idMap.get(category_id) || null : null }).select("id").single();
        if (error) throw error;
        goalMap.set(id, ins!.id);
      }
      const subMap = new Map<string, string>();
      for (const s of raw.goal_subtasks || []) {
        const { id, user_id, goal_id, created_at, updated_at, ...rest } = s;
        const gid = goalMap.get(goal_id); if (!gid) continue;
        const { data: ins } = await sb.from("goal_subtasks").insert({ ...rest, user_id: uid, goal_id: gid }).select("id").single();
        if (ins) subMap.set(id, ins.id);
      }
      const logRows = (raw.daily_logs || []).flatMap((l: any) => {
        const { id, user_id, goal_id, subtask_id, created_at, updated_at, ...rest } = l;
        const gid = goalMap.get(goal_id); if (!gid) return [];
        return [{ ...rest, user_id: uid, goal_id: gid, subtask_id: subtask_id ? subMap.get(subtask_id) || null : null }];
      });
      for (let i = 0; i < logRows.length; i += 200) {
        const { error } = await sb.from("daily_logs").insert(logRows.slice(i, i + 200));
        if (error) throw error;
      }
      setMsg(`가져오기 완료: 목표 ${goalMap.size}개, 기록 ${logRows.length}개`);
      reload();
    } catch (e: any) {
      setMsg(`가져오기 실패: ${e.message}`);
    }
  }

  return (
    <div className="space-y-4">
      <h1 className="text-xl font-extrabold">설정</h1>

      <section className="card p-4 space-y-3">
        <h2 className="text-sm font-extrabold">하루 가능 시간</h2>
        <div className="grid grid-cols-3 gap-2">
          <div><label className="label">기본(분)</label><input className="input" type="number" value={f.daily} onChange={(e) => setF({ ...f, daily: e.target.value })} /></div>
          <div><label className="label">평일(분)</label><input className="input" type="number" value={f.weekday} onChange={(e) => setF({ ...f, weekday: e.target.value })} /></div>
          <div><label className="label">주말(분)</label><input className="input" type="number" value={f.weekend} onChange={(e) => setF({ ...f, weekend: e.target.value })} /></div>
        </div>
        <div className="grid grid-cols-2 gap-2">
          <div><label className="label">이름</label><input className="input" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></div>
          <div><label className="label">Timezone</label><input className="input" value={f.tz} onChange={(e) => setF({ ...f, tz: e.target.value })} /></div>
        </div>
        <button className="btn-primary" onClick={saveProfile}>저장</button>
      </section>

      <section className="card p-4 space-y-3">
        <h2 className="text-sm font-extrabold">주제 관리</h2>
        <div className="space-y-1.5">
          {data.categories.map((c) => (
            <div key={c.id} className="flex items-center justify-between text-sm">
              <span className="flex items-center gap-2"><span className="h-2.5 w-2.5 rounded-full" style={{ background: c.color }} />{c.name}</span>
              <button className="text-xs text-danger underline" onClick={() => removeCategory(c.id)}>삭제</button>
            </div>
          ))}
        </div>
        <div className="flex gap-2">
          <input className="input" placeholder="새 주제 이름" value={newCat} onChange={(e) => setNewCat(e.target.value)} />
          <button className="btn-ghost shrink-0" onClick={addCategory}>추가</button>
        </div>
      </section>

      <section className="card p-4 space-y-3">
        <h2 className="text-sm font-extrabold">데이터 백업</h2>
        <p className="text-xs text-mute">모든 목표, 하위 작업, 기록, 설정을 JSON 파일로 내려받거나 다시 가져올 수 있습니다. 앱을 갈아엎어도 기록은 계속 가져갈 수 있습니다.</p>
        <div className="flex gap-2">
          <button className="btn-primary" onClick={exportJson}>JSON 내보내기</button>
          <button className="btn-ghost" onClick={() => fileRef.current?.click()}>JSON 가져오기</button>
          <input ref={fileRef} type="file" accept="application/json" className="hidden"
            onChange={(e) => e.target.files?.[0] && importJson(e.target.files[0])} />
        </div>
      </section>

      {msg && <p className="text-sm text-pine">{msg}</p>}
    </div>
  );
}
