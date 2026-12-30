import { ErrorLog } from "./ErrorLog.js";



/** This class provides helpers for promises. */
export class TaskOp
{
	//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////
	// public static methods                                                                                            //
	//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////

	/**
	 * Lets a promise run without waiting for it; an error is reported with {@link ErrorLog.report}.
	 *
	 * @remarks
	 * Use this method instead of discarding the promise (`void doAsync();`), where an error ends a Node.js process. Cancellation
	 * with an `AbortSignal` is not an error.
	 *
	 * @param promise - Promise.
	 * @param context - Short description of the operation for the log.
	 */
	public static forget(promise: PromiseLike<unknown>, context?: string): void
	{
		promise.then(undefined, (ex: unknown) =>
		{
			if((ex instanceof Error) && (ex.name === "AbortError")) { return; }
			ErrorLog.report(ex, context);
		});
	}
}
