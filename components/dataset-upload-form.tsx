"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import * as tus from "tus-js-client";
import { supabase } from "@/lib/supabase";

type UploadedFileMeta = {
  fileName: string;
  storagePath: string;
  mimeType: string | null;
  sizeBytes: number;
};

function getProjectRefFromSupabaseUrl() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  if (!url) {
    throw new Error("缺少 NEXT_PUBLIC_SUPABASE_URL");
  }

  const hostname = new URL(url).hostname;
  const projectRef = hostname.split(".")[0];

  if (!projectRef) {
    throw new Error("无法从 NEXT_PUBLIC_SUPABASE_URL 解析 project ref");
  }

  return projectRef;
}

function buildSafeFileName(originalName: string) {
  const dotIndex = originalName.lastIndexOf(".");
  const hasExt = dotIndex > 0;

  const base = hasExt ? originalName.slice(0, dotIndex) : originalName;
  const ext = hasExt ? originalName.slice(dotIndex) : "";

  const safeBase = base.replace(/[^\w\u4e00-\u9fa5.-]+/g, "_");
  const unique = `${Date.now()}-${crypto.randomUUID()}`;

  return `${unique}-${safeBase}${ext}`;
}

async function uploadFileWithTus(params: {
  file: File;
  storagePath: string;
  onProgress?: (bytesUploaded: number, bytesTotal: number) => void;
}) {
  const { file, storagePath, onProgress } = params;

  const {
    data: { session },
    error: sessionError,
  } = await supabase.auth.getSession();

  if (sessionError || !session?.access_token) {
    throw new Error("当前登录态失效，请重新登录后再上传");
  }

  const projectRef = getProjectRefFromSupabaseUrl();
  const endpoint = `https://${projectRef}.storage.supabase.co/storage/v1/upload/resumable`;

  await new Promise<void>((resolve, reject) => {
    const upload = new tus.Upload(file, {
      endpoint,
      retryDelays: [0, 3000, 5000, 10000, 20000],
      headers: {
        authorization: `Bearer ${session.access_token}`,
      },
      uploadDataDuringCreation: true,
      removeFingerprintOnSuccess: true,
      metadata: {
        bucketName: "datasets",
        objectName: storagePath,
        contentType: file.type || "application/octet-stream",
        cacheControl: "3600",
      },
      chunkSize: 6 * 1024 * 1024,
      onError(error) {
        reject(error);
      },
      onProgress(bytesUploaded, bytesTotal) {
        onProgress?.(bytesUploaded, bytesTotal);
      },
      onSuccess() {
        resolve();
      },
    });

    upload
      .findPreviousUploads()
      .then((previousUploads) => {
        if (previousUploads.length > 0) {
          upload.resumeFromPreviousUpload(previousUploads[0]);
        }
        upload.start();
      })
      .catch((error) => {
        reject(error);
      });
  });
}

export default function DatasetUploadForm() {
  const router = useRouter();

  const [datasetName, setDatasetName] = useState("");
  const [datasetType, setDatasetType] = useState("text");
  const [description, setDescription] = useState("");
  const [files, setFiles] = useState<FileList | null>(null);

  const [loading, setLoading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [statusText, setStatusText] = useState("");

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();

    if (!datasetName.trim()) {
      alert("请填写数据集名称");
      return;
    }

    if (!files || files.length === 0) {
      alert("请至少选择一个文件");
      return;
    }

    const fileList = Array.from(files);
    const totalBytes = fileList.reduce((sum, file) => sum + file.size, 0);

    setLoading(true);
    setProgress(0);
    setStatusText("正在创建任务...");

    let createdTaskId: string | null = null;

    try {
      const {
        data: { user },
        error: userError,
      } = await supabase.auth.getUser();

      if (userError || !user) {
        throw new Error("当前未登录，请重新登录");
      }

      const createRes = await fetch("/api/task/create", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          datasetName: datasetName.trim(),
          datasetType,
          description: description.trim(),
        }),
      });

      const createData = await createRes.json();

      if (!createRes.ok) {
        throw new Error(createData.error || "创建任务失败");
      }

      const taskId = createData.task?.id as string | undefined;

      if (!taskId) {
        throw new Error("创建任务成功，但未拿到 taskId");
      }

      createdTaskId = taskId;

      const uploadedFiles: UploadedFileMeta[] = [];
      let completedBytes = 0;

      for (let i = 0; i < fileList.length; i += 1) {
        const file = fileList[i];
        const safeFileName = buildSafeFileName(file.name);
        const storagePath = `${user.id}/${taskId}/${safeFileName}`;

        setStatusText(`正在上传第 ${i + 1}/${fileList.length} 个文件：${file.name}`);

        await uploadFileWithTus({
          file,
          storagePath,
          onProgress(bytesUploaded) {
            const uploaded = completedBytes + bytesUploaded;
            const percentage =
              totalBytes > 0 ? Math.min(100, Math.round((uploaded / totalBytes) * 100)) : 0;
            setProgress(percentage);
          },
        });

        completedBytes += file.size;

        uploadedFiles.push({
          fileName: file.name,
          storagePath,
          mimeType: file.type || null,
          sizeBytes: file.size,
        });
      }

      setStatusText("正在登记文件元数据...");

      const finalizeRes = await fetch("/api/task/finalize-upload", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          taskId,
          files: uploadedFiles,
        }),
      });

      const finalizeData = await finalizeRes.json();

      if (!finalizeRes.ok) {
        throw new Error(finalizeData.error || "文件元数据登记失败");
      }

      setProgress(100);
      setStatusText("上传完成");

      alert(`上传成功，共 ${uploadedFiles.length} 个文件`);
      router.refresh();
      window.location.href = "/dataset";
    } catch (error) {
      console.error("数据集上传失败:", error);

      const message =
        error instanceof Error ? error.message : "请求失败，请稍后重试";

      if (createdTaskId) {
        alert(
          `任务已创建，但上传流程中断：${message}\n\n你现在可以回到 /dataset 查看当前任务；如果文件数量为 0，先关闭任务再重新上传。`
        );
      } else {
        alert(message);
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4 rounded-lg border p-6">
      <h2 className="text-xl font-semibold">新建数据集任务</h2>

      <div>
        <label className="mb-1 block text-sm font-medium">数据集名称</label>
        <input
          value={datasetName}
          onChange={(e) => setDatasetName(e.target.value)}
          className="w-full rounded border px-3 py-2"
          placeholder="例如：设备日志测试集"
          disabled={loading}
        />
      </div>

      <div>
        <label className="mb-1 block text-sm font-medium">数据类型</label>
        <select
          value={datasetType}
          onChange={(e) => setDatasetType(e.target.value)}
          className="w-full rounded border px-3 py-2"
          disabled={loading}
        >
          <option value="text">文本日志</option>
          <option value="image">图片</option>
          <option value="mixed">混合</option>
        </select>
      </div>

      <div>
        <label className="mb-1 block text-sm font-medium">描述</label>
        <textarea
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          className="w-full rounded border px-3 py-2"
          rows={4}
          placeholder="简单描述数据集用途或来源"
          disabled={loading}
        />
      </div>

      <div>
        <label className="mb-1 block text-sm font-medium">选择文件</label>
        <input
          type="file"
          multiple
          onChange={(e) => setFiles(e.target.files)}
          className="block w-full text-sm"
          disabled={loading}
        />
        {files && files.length > 0 && (
          <p className="mt-2 text-sm text-gray-600">
            已选择 {files.length} 个文件
          </p>
        )}
      </div>

      {loading && (
        <div className="space-y-2 rounded-md border bg-gray-50 p-3">
          <div className="flex items-center justify-between text-sm">
            <span>{statusText || "处理中..."}</span>
            <span>{progress}%</span>
          </div>
          <div className="h-2 w-full overflow-hidden rounded bg-gray-200">
            <div
              className="h-full bg-blue-600 transition-all"
              style={{ width: `${progress}%` }}
            />
          </div>
        </div>
      )}

      <button
        type="submit"
        disabled={loading}
        className="rounded bg-blue-600 px-4 py-2 text-white hover:bg-blue-700 disabled:opacity-50"
      >
        {loading ? "处理中..." : "上传并创建任务"}
      </button>
    </form>
  );
}