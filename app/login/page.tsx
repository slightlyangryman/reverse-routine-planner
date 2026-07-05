"use client";
import { useState } from "react";
import { supabase } from "@/lib/supabase/client";

export default function LoginPage() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [mode, setMode] = useState<"signin" | "signup">("signin");
  const [msg, setMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function withBusy(fn: () => Promise<void>) {
    setBusy(true); setMsg(null);
    try { await fn(); } catch (e: any) { setMsg(e.message || "오류가 발생했습니다."); }
    setBusy(false);
  }

  const signIn = () => withBusy(async () => {
    const { error } = await supabase().auth.signInWithPassword({ email, password });
    if (error) throw error;
    window.location.href = "/today";
  });

  const signUp = () => withBusy(async () => {
    const { error } = await supabase().auth.signUp({
      email, password,
      options: { emailRedirectTo: `${location.origin}/auth/callback` },
    });
    if (error) throw error;
    setMsg("가입 확인 메일을 보냈습니다. 메일의 링크를 눌러 완료하세요. (Supabase에서 이메일 확인을 껐다면 바로 로그인하면 됩니다)");
  });

  const magicLink = () => withBusy(async () => {
    const { error } = await supabase().auth.signInWithOtp({
      email,
      options: { emailRedirectTo: `${location.origin}/auth/callback` },
    });
    if (error) throw error;
    setMsg("로그인 링크를 이메일로 보냈습니다. 메일함을 확인하세요.");
  });

  return (
    <main className="min-h-dvh flex items-center justify-center px-4">
      <div className="w-full max-w-sm">
        <div className="mb-8 text-center">
          <div className="text-xs font-bold tracking-[0.2em] text-pine uppercase">Reverse Routine Planner</div>
          <h1 className="mt-3 text-2xl font-extrabold leading-snug">
            오늘 이것만 하면<br />목표 날짜에 도착합니다.
          </h1>
        </div>
        <div className="card p-5 space-y-3">
          <div>
            <label className="label">이메일</label>
            <input className="input" type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" />
          </div>
          <div>
            <label className="label">비밀번호</label>
            <input className="input" type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="6자 이상" />
          </div>
          {mode === "signin" ? (
            <button className="btn-primary w-full" disabled={busy || !email || !password} onClick={signIn}>로그인</button>
          ) : (
            <button className="btn-primary w-full" disabled={busy || !email || !password} onClick={signUp}>가입하기</button>
          )}
          <button className="btn-ghost w-full" disabled={busy || !email} onClick={magicLink}>이메일 링크로 로그인 (비밀번호 없이)</button>
          <button className="w-full text-center text-xs text-mute underline" onClick={() => setMode(mode === "signin" ? "signup" : "signin")}>
            {mode === "signin" ? "계정이 없나요? 가입하기" : "이미 계정이 있나요? 로그인"}
          </button>
          {msg && <p className="text-xs text-mute leading-relaxed">{msg}</p>}
        </div>
      </div>
    </main>
  );
}
