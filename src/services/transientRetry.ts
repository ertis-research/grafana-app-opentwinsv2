/** Gateway statuses that signal a transient failure (e.g. a pooled keep-alive connection closed by the upstream). */
const TRANSIENT_GATEWAY_STATUSES: ReadonlySet<number> = new Set([502, 503, 504]);

/** Delay before each retry; its length is also the maximum number of retries. */
const RETRY_BACKOFF_MS: readonly number[] = [300, 800];

/** Inputs of {@link shouldRetryRequest}. */
export interface RetryDecisionInput {
    /** HTTP method of the request. */
    method: string;
    /** HTTP status of the failed attempt, if the error carried one. */
    status: number | undefined;
    /** Number of retries already made (0 after the first attempt). */
    retriesDone: number;
    /** `true` when the caller declared a non-GET request safe to repeat. */
    retryTransientErrors?: boolean;
    /** `true` when the caller cancelled the request. */
    aborted?: boolean;
}

/**
 * Decides whether a failed request must be repeated.
 * Only GETs and calls explicitly marked as repeatable are retried, because repeating a
 * state-changing POST (deploy, delete, predict...) could execute it twice.
 */
export function shouldRetryRequest({ method, status, retriesDone, retryTransientErrors, aborted }: RetryDecisionInput): boolean {
    if (aborted || status === undefined || !TRANSIENT_GATEWAY_STATUSES.has(status)) {
        return false;
    }
    if (retriesDone >= RETRY_BACKOFF_MS.length) {
        return false;
    }
    return method.toUpperCase() === 'GET' || retryTransientErrors === true;
}

/** Milliseconds to wait before retry number `retriesDone + 1`. */
export function retryDelayMs(retriesDone: number): number {
    return RETRY_BACKOFF_MS[Math.min(retriesDone, RETRY_BACKOFF_MS.length - 1)];
}

/** Maximum number of retries after the first attempt. */
export const MAX_TRANSIENT_RETRIES = RETRY_BACKOFF_MS.length;
