"use client";
import { useEffect, useState } from "react";
import Nav from "@/components/Nav";
import { supabase } from "@/lib/supabase/client";

export default function AppLayout({ children }: { children: React.ReactNode }) {
  const [ready, setReady] = useState(false);
  useEffect(() => {
    supabase().auth.getUser().then(({ data }) => {
      if (!data.user) window.location.href = "/login";
      else setReady(true);
    });
  }, []);
  if (!ready) return <main className="min-h-dvh flex items-center justify-center text-sm text-mute">불러오는 중…</main>;
  return (
    <>
      <Nav />
      <main className="mx-auto max-w-2xl px-4 py-5 pb-24 sm:pb-10">{children}</main>
    </>
  );
}
