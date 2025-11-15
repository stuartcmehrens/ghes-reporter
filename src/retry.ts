export interface RetryOptions {
  maxRetries: number;
  initialDelayMs: number;
  maxDelayMs: number;
  backoffMultiplier: number;
}

const DEFAULT_RETRY_OPTIONS: RetryOptions = {
  maxRetries: 5,
  initialDelayMs: 1000,
  maxDelayMs: 60000,
  backoffMultiplier: 2,
};

function sleep(ms: number): Promise<void> {
  return new Promise(resolve => setTimeout(resolve, ms));
}

function shouldRetry(error: any): boolean {
  // Retry on rate limit errors (429)
  if (error.status === 429) {
    return true;
  }

  // Retry on server errors (5xx)
  if (error.status >= 500 && error.status < 600) {
    return true;
  }

  // Retry on network errors
  if (error.code === 'ECONNRESET' || error.code === 'ETIMEDOUT' || error.code === 'ENOTFOUND') {
    return true;
  }

  return false;
}

function getRetryDelay(error: any, attempt: number, options: RetryOptions): number {
  // If we have a Retry-After header, respect it
  if (error.response?.headers?.['retry-after']) {
    const retryAfter = error.response.headers['retry-after'];
    const retryAfterSeconds = parseInt(retryAfter, 10);
    if (!isNaN(retryAfterSeconds)) {
      return Math.min(retryAfterSeconds * 1000, options.maxDelayMs);
    }
  }

  // Calculate exponential backoff delay
  const delay = Math.min(
    options.initialDelayMs * Math.pow(options.backoffMultiplier, attempt - 1),
    options.maxDelayMs
  );

  // Add jitter (random variance of ±25%)
  const jitter = delay * 0.25 * (Math.random() * 2 - 1);
  return Math.round(delay + jitter);
}

export async function withRetry<T>(
  fn: () => Promise<T>,
  options: Partial<RetryOptions> = {}
): Promise<T> {
  const opts = { ...DEFAULT_RETRY_OPTIONS, ...options };
  let lastError: any;

  for (let attempt = 1; attempt <= opts.maxRetries + 1; attempt++) {
    try {
      return await fn();
    } catch (error: any) {
      lastError = error;

      // If this was the last attempt, throw the error
      if (attempt > opts.maxRetries) {
        throw error;
      }

      // Check if we should retry this error
      if (!shouldRetry(error)) {
        throw error;
      }

      // Calculate delay and wait
      const delay = getRetryDelay(error, attempt, opts);
      const retryReason = error.status === 429 ? 'rate limit' : `error ${error.status || error.code}`;
      console.log(`Retry attempt ${attempt}/${opts.maxRetries} after ${retryReason}, waiting ${delay}ms...`);
      await sleep(delay);
    }
  }

  throw lastError;
}
