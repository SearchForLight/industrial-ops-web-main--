export type WorkerConfig = {
  backendBaseUrl: string;
  workerToken: string;
  workerId: string;
  pollIntervalMs: number;
  retryDelayMs: number;
  fakeTrainMs: number;
  downloadDir: string;
};

function requireEnv(name: string): string {
  const value = process.env[name];
  if (!value) {
    throw new Error(`缺少环境变量 ${name}`);
  }
  return value;
}

function parseIntWithDefault(value: string | undefined, fallback: number): number {
  const parsed = Number.parseInt(value || "", 10);
  return Number.isFinite(parsed) ? parsed : fallback;
}

export function loadConfig(): WorkerConfig {
  const backendBaseUrl = requireEnv("BACKEND_BASE_URL").replace(/\/$/, "");

  return {
    backendBaseUrl,
    workerToken: requireEnv("WORKER_SHARED_TOKEN"),
    workerId: process.env.WORKER_ID || "local-worker",
    pollIntervalMs: parseIntWithDefault(process.env.POLL_INTERVAL_MS, 5000),
    retryDelayMs: parseIntWithDefault(process.env.RETRY_DELAY_MS, 10000),
    fakeTrainMs: parseIntWithDefault(process.env.FAKE_TRAIN_MS, 60000),
    downloadDir: process.env.DOWNLOAD_DIR || ".cache/downloads",
  };
}
