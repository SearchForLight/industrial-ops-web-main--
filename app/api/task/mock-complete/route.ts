import { NextResponse } from "next/server";
import { createServerSupabaseClient } from "@/lib/supabase-server";

export async function POST() {
  if (process.env.NODE_ENV !== "development") {
    return NextResponse.json({ error: "该接口仅用于开发环境" }, { status: 403 });
  }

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
    .select("*")
    .eq("user_id", user.id)
    .eq("is_closed", false)
    .maybeSingle();

  if (taskError) {
    return NextResponse.json({ error: taskError.message }, { status: 500 });
  }

  if (!task) {
    return NextResponse.json({ error: "当前没有任务" }, { status: 404 });
  }

  const { data, error: updateError } = await supabase
    .from("user_tasks")
    .update({
      task_status: "completed",
      progress: 100,
      model_status: "ready",
      updated_at: new Date().toISOString(),
    })
    .eq("id", task.id)
    .select()
    .single();

  if (updateError) {
    return NextResponse.json({ error: updateError.message }, { status: 500 });
  }

  return NextResponse.json({ task: data });
}