import { NextResponse } from "next/server";
import { createServerSupabaseClient } from "@/lib/supabase-server";

type FinalizeFileItem = {
  fileName: string;
  storagePath: string;
  mimeType?: string | null;
  sizeBytes: number;
};

export async function POST(request: Request) {
  const supabase = await createServerSupabaseClient();

  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();

  if (userError || !user) {
    return NextResponse.json({ error: "未登录" }, { status: 401 });
  }

  let body: {
    taskId?: string;
    files?: FinalizeFileItem[];
  };

  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "请求体不是合法 JSON" }, { status: 400 });
  }

  const taskId = body.taskId;
  const files = body.files;

  if (!taskId) {
    return NextResponse.json({ error: "缺少 taskId" }, { status: 400 });
  }

  if (!Array.isArray(files) || files.length === 0) {
    return NextResponse.json({ error: "请至少提供一个文件元数据" }, { status: 400 });
  }

  for (const file of files) {
    if (
      !file ||
      typeof file.fileName !== "string" ||
      typeof file.storagePath !== "string" ||
      typeof file.sizeBytes !== "number"
    ) {
      return NextResponse.json(
        { error: "files 中存在非法项，必须包含 fileName / storagePath / sizeBytes" },
        { status: 400 }
      );
    }

    if (file.sizeBytes < 0) {
      return NextResponse.json(
        { error: "sizeBytes 不能小于 0" },
        { status: 400 }
      );
    }

    const expectedPrefix = `${user.id}/${taskId}/`;
    if (!file.storagePath.startsWith(expectedPrefix)) {
      return NextResponse.json(
        { error: `非法 storagePath：必须以 ${expectedPrefix} 开头` },
        { status: 400 }
      );
    }
  }

  const { data: task, error: taskError } = await supabase
    .from("user_tasks")
    .select("id, user_id, is_closed, task_status")
    .eq("id", taskId)
    .eq("user_id", user.id)
    .eq("is_closed", false)
    .maybeSingle();

  if (taskError) {
    return NextResponse.json({ error: taskError.message }, { status: 500 });
  }

  if (!task) {
    return NextResponse.json(
      { error: "任务不存在，或不属于当前用户，或已关闭" },
      { status: 404 }
    );
  }

  if (task.task_status !== "idle") {
    return NextResponse.json(
      { error: "当前任务状态不允许写入文件元数据" },
      { status: 400 }
    );
  }

  const storagePaths = files.map((file) => file.storagePath);

  const { data: existingRows, error: existingError } = await supabase
    .from("task_files")
    .select("storage_path")
    .eq("task_id", taskId)
    .in("storage_path", storagePaths);

  if (existingError) {
    return NextResponse.json({ error: existingError.message }, { status: 500 });
  }

  const existingPathSet = new Set(
    (existingRows ?? []).map((row) => row.storage_path)
  );

  const rowsToInsert = files
    .filter((file) => !existingPathSet.has(file.storagePath))
    .map((file) => ({
      task_id: taskId,
      file_name: file.fileName,
      storage_path: file.storagePath,
      mime_type: file.mimeType ?? null,
      size_bytes: file.sizeBytes,
    }));

  if (rowsToInsert.length > 0) {
    const { error: insertError } = await supabase
      .from("task_files")
      .insert(rowsToInsert);

    if (insertError) {
      return NextResponse.json({ error: insertError.message }, { status: 500 });
    }
  }

  const { error: updateTaskError } = await supabase
    .from("user_tasks")
    .update({
      dataset_status: "uploaded",
      error_message: null,
      updated_at: new Date().toISOString(),
    })
    .eq("id", taskId);

  if (updateTaskError) {
    return NextResponse.json({ error: updateTaskError.message }, { status: 500 });
  }

  return NextResponse.json({
    success: true,
    taskId,
    insertedCount: rowsToInsert.length,
    skippedCount: files.length - rowsToInsert.length,
  });
}