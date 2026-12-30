/** This class provides data for the event that occurs when an error has been reported with {@link ErrorLog.report}. */
export class ErrorReportedEvent
{
	//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////
	// constructors                                                                                                     //
	//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////

	/**
	 * Creates a new instance of this class.
	 *
	 * @param error - Error.
	 * @param context - Short description of where the error has occurred, `undefined` if unknown.
	 */
	public constructor(public readonly error: unknown, public readonly context: string | undefined)
	{}
}
