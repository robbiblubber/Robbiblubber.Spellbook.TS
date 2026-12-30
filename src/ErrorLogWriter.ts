/**
 * Classes that write errors to a log implement this interface.
 *
 * @remarks
 * The application sets its log in {@link ErrorLog.current}. In Node.js, `FileErrorLog` writes a text file per day.
 */
export interface ErrorLogWriter
{
	/**
	 * Writes an error to the log.
	 *
	 * @param error - Error; usually an `Error`, but any value can be thrown.
	 * @param context - Short description of where the error has occurred.
	 */
	write(error: unknown, context?: string): void;
}
