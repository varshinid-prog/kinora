export const ASSIGNMENT_SAVE_TIMEOUT_MS = 8_000;

export class AssignmentSaveTimeoutError extends Error {
  constructor() {
    super("The exercise assignment request timed out.");
    this.name = "AssignmentSaveTimeoutError";
  }
}

export async function withAssignmentSaveTimeout<T>(
  operation: (signal: AbortSignal) => Promise<T>,
  timeoutMs = ASSIGNMENT_SAVE_TIMEOUT_MS,
): Promise<T> {
  const controller = new AbortController();
  let timeout: ReturnType<typeof setTimeout> | undefined;
  const deadline = new Promise<never>((_resolve, reject) => {
    timeout = setTimeout(() => {
      controller.abort();
      reject(new AssignmentSaveTimeoutError());
    }, timeoutMs);
  });

  try {
    return await Promise.race([Promise.resolve().then(() => operation(controller.signal)), deadline]);
  } finally {
    if (timeout !== undefined) clearTimeout(timeout);
  }
}
