import { NextResponse } from "next/server";
import { createServerSupabaseClient } from "@/lib/supabase-server";

export async function POST(request: Request) {
  const supabase = await createServerSupabaseClient();

  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();

  if (userError || !user) {
    return NextResponse.json({ error: "未登录" }, { status: 401 });
  }

  const body = await request.json();
  const { datasetName, datasetType, description } = body;

  if (!datasetName || !datasetType) {
    return NextResponse.json({ error: "请填写完整信息" }, { status: 400 });
  }

  const { data: existingTask, error: existingTaskError } = await supabase
    .from("user_tasks")
    .select("id")
    .eq("user_id", user.id)
    .eq("is_closed", false)
    .maybeSingle();

  if (existingTaskError) {
    return NextResponse.json(
      { error: existingTaskError.message },
      { status: 500 }
    );
  }

  if (existingTask) {
    return NextResponse.json(
      { error: "你当前已有任务，请先关闭当前任务" },
      { status: 400 }
    );
  }

  const { data, error } = await supabase
    .from("user_tasks")
    .insert({
      user_id: user.id,
      dataset_name: datasetName,
      dataset_type: datasetType,
      description: description || null,
      dataset_status: "uploaded",
      task_status: "idle",
      progress: 0,
      model_status: "unavailable",
      is_closed: false,
      updated_at: new Date().toISOString(),
    })
    .select()
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ task: data });
}