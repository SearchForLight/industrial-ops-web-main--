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

  if (task.task_status !== "idle") {
    return NextResponse.json(
      { error: "当前任务状态不允许申请训练" },
      { status: 400 }
    );
  }

  const { count, error: fileCountError } = await supabase
    .from("task_files")
    .select("*", { count: "exact", head: true })
    .eq("task_id", task.id);

  if (fileCountError) {
    return NextResponse.json({ error: fileCountError.message }, { status: 500 });
  }

  if (!count || count <= 0) {
    return NextResponse.json(
      { error: "当前任务还没有完成文件上传，暂不能申请训练" },
      { status: 400 }
    );
  }

  const { data, error: updateError } = await supabase
    .from("user_tasks")
    .update({
      task_status: "queued",
      model_status: "training",
      error_message: null,
      retry_count: 0,
      next_retry_at: null,
      training_stage: "queued",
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