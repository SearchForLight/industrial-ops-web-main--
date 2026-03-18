export function logInfo(message: string, payload?: unknown) {
  if (payload === undefined) {
    console.log(`[worker][info] ${message}`);
    return;
  }
  console.log(`[worker][info] ${message}`, payload);
}

export function logError(message: string, payload?: unknown) {
  if (payload === undefined) {
    console.error(`[worker][error] ${message}`);
    return;
  }
  console.error(`[worker][error] ${message}`, payload);
}
