import "dotenv/config";
import { loadConfig } from "./config.js";
import { WorkerApiClient } from "./api-client.js";
import { downloadTaskFiles } from "./downloader.js";
import { runFakeTraining } from "./trainer.js";
import { logError, logInfo } from "./logger.js";
import { sleep } from "./retry.js";

async function main() {
  const config = loadConfig();
  const api = new WorkerApiClient(config);

  logInfo("worker 启动", {
    workerId: config.workerId,
    backendBaseUrl: config.backendBaseUrl,
    pollIntervalMs: config.pollIntervalMs,
    retryDelayMs: config.retryDelayMs,
    fakeTrainMs: config.fakeTrainMs,
  });

  while (true) {
    let activeTaskId: string | null = null;

    try {
      const task = await api.claimTask();

      if (!task) {
        await sleep(config.pollIntervalMs);
        continue;
      }

      activeTaskId = task.id;

      logInfo("抢到任务", { taskId: task.id, datasetName: task.dataset_name });
      await api.reportProgress(task.id, 5, "preparing", "准备下载数据");

      const files = await api.getTaskFiles(task.id);
      await api.reportProgress(task.id, 8, "downloading", `待下载文件数: ${files.length}`);

      const localPaths = await downloadTaskFiles({
        taskId: task.id,
        files,
        downloadDir: config.downloadDir,
      });

      await api.reportProgress(task.id, 10, "training", `文件下载完成: ${localPaths.length}`);

      const fakeResult = await runFakeTraining({
        taskId: task.id,
        durationMs: config.fakeTrainMs,
        onProgress: (progress, stage, message) => api.reportProgress(task.id, progress, stage, message),
      });

      await api.reportComplete(task.id, fakeResult.modelUri, fakeResult.metrics);
      logInfo("任务完成", { taskId: task.id });
    } catch (error) {
      const message = error instanceof Error ? error.message : "未知异常";
      logError("worker 处理任务失败", message);

      if (activeTaskId) {
        try {
          await api.reportFail(activeTaskId, message, "running");
        } catch (nestedError) {
          logError("失败回写也失败", nestedError);
        }
      }

      await sleep(config.retryDelayMs);
    }
  }
}

main().catch((error) => {
  logError("worker 启动失败", error);
  process.exit(1);
});
