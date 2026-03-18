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

  const formData = await request.formData();

  const datasetName = formData.get("datasetName")?.toString() || "";
  const datasetType = formData.get("datasetType")?.toString() || "";
  const description = formData.get("description")?.toString() || "";

  const files = formData.getAll("files") as File[];

  if (!datasetName || !datasetType) {
    return NextResponse.json({ error: "请填写完整信息" }, { status: 400 });
  }

  if (!files || files.length === 0) {
    return NextResponse.json({ error: "请至少选择一个文件" }, { status: 400 });
  }

  const { data: existingTask } = await supabase
    .from("user_tasks")
    .select("id")
    .eq("user_id", user.id)
    .eq("is_closed", false)
    .maybeSingle();

  if (existingTask) {
    return NextResponse.json(
      { error: "你当前已有任务，请先关闭当前任务" },
      { status: 400 }
    );
  }

  const { data: task, error: taskError } = await supabase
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

  if (taskError || !task) {
    return NextResponse.json(
      { error: taskError?.message || "任务创建失败" },
      { status: 500 }
    );
  }

  const uploadedFileRows: {
    task_id: string;
    file_name: string;
    storage_path: string;
    mime_type: string | null;
    size_bytes: number;
  }[] = [];

  for (const file of files) {
    const safeName = `${Date.now()}-${file.name}`;
    const storagePath = `${user.id}/${task.id}/${safeName}`;

    const { error: uploadError } = await supabase.storage
      .from("datasets")
      .upload(storagePath, file, {
        upsert: false,
        contentType: file.type || undefined,
      });

    if (uploadError) {
      await supabase
        .from("user_tasks")
        .update({
          is_closed: true,
          task_status: "closed",
          error_message: uploadError.message,
          closed_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        })
        .eq("id", task.id);

      return NextResponse.json(
        { error: `文件上传失败: ${uploadError.message}` },
        { status: 500 }
      );
    }

    uploadedFileRows.push({
      task_id: task.id,
      file_name: file.name,
      storage_path: storagePath,
      mime_type: file.type || null,
      size_bytes: file.size,
    });
  }

  if (uploadedFileRows.length > 0) {
    const { error: fileInsertError } = await supabase
      .from("task_files")
      .insert(uploadedFileRows);

    if (fileInsertError) {
      return NextResponse.json(
        { error: fileInsertError.message },
        { status: 500 }
      );
    }
  }

  return NextResponse.json({
    success: true,
    task,
    fileCount: uploadedFileRows.length,
  });
}