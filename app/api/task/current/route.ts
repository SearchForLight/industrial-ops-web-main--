import { NextResponse } from "next/server";
import { createServerSupabaseClient } from "@/lib/supabase-server";

export async function GET() {
  const supabase = await createServerSupabaseClient();

  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();

  if (userError || !user) {
    return NextResponse.json({ error: "未登录" }, { status: 401 });
  }

  // 如果 profiles 里还没有当前用户，就顺手补一条
  const { data: profile } = await supabase
    .from("profiles")
    .select("*")
    .eq("id", user.id)
    .maybeSingle();

  if (!profile) {
    await supabase.from("profiles").insert({
      id: user.id,
      email: user.email,
      role: "user",
    });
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
    return NextResponse.json({ task: null });
  }

  const { count: fileCount, error: countError } = await supabase
    .from("task_files")
    .select("*", { count: "exact", head: true })
    .eq("task_id", task.id);

  if (countError) {
    return NextResponse.json({ error: countError.message }, { status: 500 });
  }

  return NextResponse.json({
    task: {
      ...task,
      file_count: fileCount ?? 0,
    },
  });
}