import { NextResponse } from "next/server";
import { createServerSupabaseClient } from "@/lib/supabase-server";

export async function POST() {
  const supabase = await createServerSupabaseClient();

  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();

  if (userError || !user) {
    return NextResponse.json({ error: "未登录" }, { status: 401 });
  }

  const { data: task, error: taskError } = await supabase
    .from("user_tasks")
    .select("id")
    .eq("user_id", user.id)
    .eq("is_closed", false)
    .maybeSingle();

  if (taskError) {
    return NextResponse.json({ error: taskError.message }, { status: 500 });
  }

  if (!task) {
    return NextResponse.json({ error: "当前没有可关闭的任务" }, { status: 404 });
  }

  const { error: updateError } = await supabase
    .from("user_tasks")
    .update({
      is_closed: true,
      task_status: "closed",
      closed_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    })
    .eq("id", task.id);

  if (updateError) {
    return NextResponse.json({ error: updateError.message }, { status: 500 });
  }

  return NextResponse.json({ success: true });
}