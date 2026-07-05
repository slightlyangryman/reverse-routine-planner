"use client";
import { useRouter } from "next/navigation";
import GoalForm from "@/components/GoalForm";
import { useAppData } from "@/lib/useAppData";

export default function NewGoalPage() {
  const { data } = useAppData();
  const router = useRouter();
  if (!data) return <p className="text-sm text-mute">불러오는 중…</p>;
  return (
    <div className="space-y-4">
      <h1 className="text-xl font-extrabold">새 목표</h1>
      <GoalForm categories={data.categories} onDone={() => router.push("/goals")} />
    </div>
  );
}
