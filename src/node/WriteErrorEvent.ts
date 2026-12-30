import type { BufferedFileWriter } from "./BufferedFileWriter.js";



/** This class provides data for the event that occurs when a {@link BufferedFileWriter} could not write its text. */
export class WriteErrorEvent
{
	//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////
	// constructors                                                                                                     //
	//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////

	/**
	 * Creates a new instance of this class.
	 *
	 * @param source - Writer.
	 * @param error - Error.
	 */
	public constructor(public readonly source: BufferedFileWriter, public readonly error: unknown)
	{}
}
