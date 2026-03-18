import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import type { TaskFile } from "./api-client.js";

export async function downloadTaskFiles(params: {
  taskId: string;
  files: TaskFile[];
  downloadDir: string;
}): Promise<string[]> {
  const targetDir = path.resolve(params.downloadDir, params.taskId);
  await mkdir(targetDir, { recursive: true });

  const localPaths: string[] = [];

  for (const file of params.files) {
    if (!file.signedUrl) {
      throw new Error(`文件缺少签名下载链接: ${file.fileName}`);
    }

    const response = await fetch(file.signedUrl);

    if (!response.ok) {
      throw new Error(`下载失败(${response.status}): ${file.fileName}`);
    }

    const arrayBuffer = await response.arrayBuffer();
    const localPath = path.join(targetDir, path.basename(file.storagePath));

    await writeFile(localPath, Buffer.from(arrayBuffer));
    localPaths.push(localPath);
  }

  return localPaths;
}
