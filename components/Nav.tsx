"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { supabase } from "@/lib/supabase/client";

const tabs = [
  { href: "/today", label: "오늘" },
  { href: "/week", label: "주간" },
  { href: "/goals", label: "목표" },
  { href: "/stats", label: "통계" },
  { href: "/settings", label: "설정" },
];

export default function Nav() {
  const path = usePathname();
  return (
    <>
      <header className="sticky top-0 z-20 bg-paper/90 backdrop-blur border-b border-line">
        <div className="mx-auto max-w-2xl flex items-center justify-between px-4 h-12">
          <Link href="/today" className="text-sm font-extrabold tracking-tight">
            <span className="text-pine">RR</span> Planner
          </Link>
          <nav className="hidden sm:flex gap-1">
            {tabs.map((t) => (
              <Link key={t.href} href={t.href}
                className={`rounded-lg px-3 py-1.5 text-sm font-semibold ${path.startsWith(t.href) ? "bg-pine text-white" : "text-mute hover:bg-line/60"}`}>
                {t.label}
              </Link>
            ))}
          </nav>
          <button className="text-xs text-mute underline" onClick={async () => { await supabase().auth.signOut(); window.location.href = "/login"; }}>
            로그아웃
          </button>
        </div>
      </header>
      <nav className="sm:hidden fixed bottom-0 inset-x-0 z-20 bg-white border-t border-line">
        <div className="grid grid-cols-5">
          {tabs.map((t) => (
            <Link key={t.href} href={t.href}
              className={`py-3 text-center text-xs font-bold ${path.startsWith(t.href) ? "text-pine" : "text-mute"}`}>
              {t.label}
            </Link>
          ))}
        </div>
      </nav>
    </>
  );
}
