function sleep(ms: number) {
  return new Promise<void>((resolve) => setTimeout(resolve, ms));
}

export async function runFakeTraining(params: {
  taskId: string;
  durationMs: number;
  onProgress: (progress: number, stage: string, message: string) => Promise<void>;
}) {
  const checkpoints = [10, 25, 45, 65, 80, 95];
  const stepDelay = Math.max(1000, Math.floor(params.durationMs / checkpoints.length));

  for (const progress of checkpoints) {
    await sleep(stepDelay);
    await params.onProgress(progress, "training", `假训练进行中: ${progress}%`);
  }

  await sleep(Math.max(500, params.durationMs - stepDelay * checkpoints.length));

  return {
    modelUri: `models/${params.taskId}/fake-model.bin`,
    metrics: {
      mode: "fake",
      accuracy: 0.91,
      loss: 0.12,
    },
  };
}
