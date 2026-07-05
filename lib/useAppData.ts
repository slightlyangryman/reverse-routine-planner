"use client";
import { useCallback, useEffect, useState } from "react";
import { supabase } from "./supabase/client";
import type { Category, DailyLog, Goal, Profile, Subtask } from "./types";

export interface AppData {
  profile: Profile;
  categories: Category[];
  goals: Goal[];
  subtasks: Subtask[];
  logs: DailyLog[];
}

export function useAppData() {
  const [data, setData] = useState<AppData | null>(null);
  const [error, setError] = useState<string | null>(null);

  const reload = useCallback(async () => {
    const sb = supabase();
    const { data: userData } = await sb.auth.getUser();
    const user = userData.user;
    if (!user) {
      window.location.href = "/login";
      return;
    }
    const [p, c, g, s, l] = await Promise.all([
      sb.from("profiles").select("*").eq("id", user.id).single(),
      sb.from("categories").select("*").order("sort_order"),
      sb.from("goals").select("*").order("created_at"),
      sb.from("goal_subtasks").select("*").order("sort_order"),
      sb.from("daily_logs").select("*").order("log_date"),
    ]);
    const firstError = p.error || c.error || g.error || s.error || l.error;
    if (firstError) {
      setError(firstError.message);
      return;
    }
    let profile = p.data as Profile;
    if (!profile) {
      // 트리거보다 먼저 로그인한 경우 대비
      await sb.from("profiles").insert({ id: user.id, email: user.email });
      profile = { id: user.id, email: user.email ?? null, display_name: null, timezone: "Asia/Seoul", daily_capacity_minutes: 240, weekday_capacity_minutes: 240, weekend_capacity_minutes: 360 };
    }
    setData({
      profile,
      categories: (c.data as Category[]) || [],
      goals: (g.data as Goal[]) || [],
      subtasks: (s.data as Subtask[]) || [],
      logs: (l.data as DailyLog[]) || [],
    });
  }, []);

  useEffect(() => { reload(); }, [reload]);
  return { data, error, reload };
}
