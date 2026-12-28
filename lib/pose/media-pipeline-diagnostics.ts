const KNOWN_XNNPACK_INFO = "INFO: Created TensorFlow Lite XNNPACK delegate for CPU.";
let activeFilterScopes = 0;
let originalError: typeof console.error | null = null;

const filteredError = (...args: unknown[]) => {
  if (activeFilterScopes > 0 && args.length === 1 && args[0] === KNOWN_XNNPACK_INFO) return;
  const forward = originalError ?? console.error;
  Reflect.apply(forward, console, args);
};

function enterFilter(enabled: boolean): () => void {
  if (!enabled) return () => undefined;
  if (activeFilterScopes === 0) {
    originalError = console.error;
    console.error = filteredError;
  }
  activeFilterScopes += 1;
  let left = false;
  return () => {
    if (left) return;
    left = true;
    activeFilterScopes -= 1;
    if (activeFilterScopes === 0) {
      if (console.error === filteredError && originalError) console.error = originalError;
      originalError = null;
    }
  };
}

/** Filter only the known XNNPACK information line during synchronous MediaPipe work in development. */
export function withKnownTFLiteInfoFiltered<T>(operation: () => T, enabled = process.env.NODE_ENV === "development"): T {
  if (!enabled) return operation();
  const leave = enterFilter(enabled);
  try {
    return operation();
  } finally {
    leave();
  }
}

/** Keep the same narrow filter active while MediaPipe captures its runtime print handler. */
export async function withKnownTFLiteInfoFilteredAsync<T>(operation: () => Promise<T>, enabled = process.env.NODE_ENV === "development"): Promise<T> {
  if (!enabled) return operation();
  const leave = enterFilter(enabled);
  try {
    return await operation();
  } finally {
    leave();
  }
}
