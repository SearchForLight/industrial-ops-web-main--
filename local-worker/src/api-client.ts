import type { WorkerConfig } from "./config.js";

export type ClaimedTask = {
  id: string;
  user_id: string;
  dataset_name: string;
  dataset_type: string;
  task_status: string;
  progress: number;
};

export type TaskFile = {
  fileName: string;
  storagePath: string;
  mimeType: string | null;
  sizeBytes: number;
  signedUrl: string | null;
};

type RequestOptions = {
  path: string;
  body: Record<string, unknown>;
};

export class WorkerApiClient {
  constructor(private readonly config: WorkerConfig) {}

  private async postJson<T>(options: RequestOptions): Promise<T> {
    const response = await fetch(`${this.config.backendBaseUrl}${options.path}`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-worker-token": this.config.workerToken,
      },
      body: JSON.stringify(options.body),
    });

    const data = (await response.json()) as T & { error?: string };

    if (!response.ok) {
      throw new Error(data.error || `请求失败: ${options.path}`);
    }

    return data;
  }

  async claimTask(): Promise<ClaimedTask | null> {
    const data = await this.postJson<{ task: ClaimedTask | null }>({
      path: "/api/internal/worker/claim",
      body: { workerId: this.config.workerId },
    });

    return data.task;
  }

  async getTaskFiles(taskId: string): Promise<TaskFile[]> {
    const data = await this.postJson<{ files: TaskFile[] }>({
      path: "/api/internal/worker/files",
      body: { taskId },
    });

    return data.files;
  }

  async reportProgress(taskId: string, progress: number, stage: string, message?: string) {
    await this.postJson<{ success: true }>({
      path: "/api/internal/worker/progress",
      body: { taskId, progress, stage, message },
    });
  }

  async reportComplete(taskId: string, modelUri: string, metrics: Record<string, unknown>) {
    await this.postJson<{ success: true }>({
      path: "/api/internal/worker/complete",
      body: { taskId, modelUri, metrics },
    });
  }

  async reportFail(taskId: string, errorMessage: string, stage: string) {
    await this.postJson<{ success: true }>({
      path: "/api/internal/worker/fail",
      body: { taskId, errorMessage, stage },
    });
  }
}
