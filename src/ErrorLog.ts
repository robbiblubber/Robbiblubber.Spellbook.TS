import type { ErrorLogWriter } from "./ErrorLogWriter.js";
import { ErrorReportedEvent } from "./ErrorReportedEvent.js";



/**
 * This class provides the error log of the application and the reporting of errors that nobody handles.
 *
 * @remarks
 * The application sets its log once at startup. Without a log, {@link ErrorLog.write} does nothing.
 *
 * {@link ErrorLog.write} only writes an error that has been handled, for example one that has been shown to the user or that is
 * ignored on purpose. {@link ErrorLog.report} is for errors that nobody handles, for example in a promise that nobody waits for
 * (see {@link TaskOp.forget}): it writes them and informs the listeners, so that the application can show them. Neither method
 * throws.
 *
 * @example
 * ```ts
 * ErrorLog.current = new FileErrorLog(path.join(PathOp.userConfigurationPath, "log"), "myapp");
 * ```
 */
export class ErrorLog
{
	//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////
	// private static fields                                                                                            //
	//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////

	/** Listeners for reported errors. */
	private static readonly _reportedListeners: Set<(event: ErrorReportedEvent) => void> = new Set();



	//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////
	// public static fields                                                                                             //
	//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////

	/** Error log of the application, `undefined` if errors are not written. */
	public static current: ErrorLogWriter | undefined = undefined;



	//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////
	// public static methods                                                                                            //
	//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////

	/**
	 * Adds a listener for reported errors.
	 *
	 * @remarks
	 * The error has been written to the log before. Errors of a listener are written to the log and do not reach the other
	 * listeners or the caller.
	 *
	 * @param listener - Listener.
	 */
	public static addReportedListener(listener: (event: ErrorReportedEvent) => void): void
	{
		ErrorLog._reportedListeners.add(listener);
	}


	/**
	 * Removes a listener for reported errors.
	 *
	 * @param listener - Listener.
	 */
	public static removeReportedListener(listener: (event: ErrorReportedEvent) => void): void
	{
		ErrorLog._reportedListeners.delete(listener);
	}


	/**
	 * Writes an error to the log.
	 *
	 * @remarks
	 * Nothing happens if no log is set. Errors of the log are ignored.
	 *
	 * @param error - Error.
	 * @param context - Short description of where the error has occurred.
	 */
	public static write(error: unknown, context?: string): void
	{
		try
		{
			ErrorLog.current?.write(error, context);
		}
		catch{} // The log cannot write its own errors.
	}


	/**
	 * Reports an error that nobody handles: writes it to the log and informs the listeners.
	 *
	 * @param error - Error.
	 * @param context - Short description of where the error has occurred.
	 */
	public static report(error: unknown, context?: string): void
	{
		ErrorLog.write(error, context);

		const event: ErrorReportedEvent = new ErrorReportedEvent(error, context);
		for(const i of [...ErrorLog._reportedListeners])
		{
			try
			{
				i(event);
			}
			catch(ex) { ErrorLog.write(ex, "ErrorLog listener"); }
		}
	}
}
