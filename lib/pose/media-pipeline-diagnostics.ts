const KNOWN_XNNPACK_INFO = "INFO: Created TensorFlow Lite XNNPACK delegate for CPU.";

/** Filter only MediaPipe's known informational line during synchronous inference in dev tools. */
export function withKnownTFLiteInfoFiltered<T>(operation: () => T, enabled = process.env.NODE_ENV === "development"): T {
  if (!enabled) return operation();
  const originalError = console.error;
  const filteredError = (...args: unknown[]) => {
    if (args.length === 1 && args[0] === KNOWN_XNNPACK_INFO) return;
    Reflect.apply(originalError, console, args);
  };
  console.error = filteredError;
  try {
    return operation();
  } finally {
    if (console.error === filteredError) console.error = originalError;
  }
}
