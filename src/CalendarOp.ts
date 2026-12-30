import { _Text } from "./_Text.js";



/**
 * This class provides date and time methods.
 *
 * @remarks
 * Timestamps are written as `yyyy-MM-dd HH:mm:ss.fff+hh:mm`. When reading, the date may stand alone, the time may be separated
 * by a space or `T`, seconds may have any number of decimal places, and the time zone may be `Z`, `±hh:mm`, `±hhmm` or `±hh`.
 * Timestamps without time zone are local times. A `Date` keeps milliseconds, further decimal places are cut off.
 */
export class CalendarOp
{
	//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////
	// private constants                                                                                                //
	//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////

	/** Timestamp expression. */
	private static readonly _TIMESTAMP: RegExp = new RegExp(/^(\d{1,4})-(\d{1,2})-(\d{1,2})/.source +
		/(?:[ T]+(\d{1,2})(?::(\d{1,2})(?::(\d{1,2})(?:\.(\d+))?)?)?)?/.source +
		/\s*(?:(Z)|([+-])(\d{1,2})(?::?(\d{2}))?)?$/.source);

	/** Highest time zone offset in minutes. */
	private static readonly _MAX_OFFSET: number = 14 * 60;



	//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////
	// private static methods                                                                                           //
	//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////

	/**
	 * Formats a number with leading zeros.
	 *
	 * @param n - Number.
	 * @param length - Number of digits.
	 * @returns Returns the digits.
	 */
	private static _pad(n: number, length: number = 2): string
	{
		return n.toString().padStart(length, "0");
	}



	//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////
	// public static methods                                                                                            //
	//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////

	/**
	 * Converts a date and time to a timestamp string in the local time zone.
	 *
	 * @param value - Date and time.
	 * @returns Returns the timestamp string, e.g. `2024-05-01 12:00:00.500+02:00`.
	 * @throws RangeError
	 * Thrown when the date is invalid or its year is not between 1 and 9999.
	 */
	public static toTimestamp(value: Date): string
	{
		// Historic time zones have offsets with seconds. These are cut off, as they are not part of the format.
		const offset: number = Math.trunc(-value.getTimezoneOffset());
		const zone: number = Math.abs(offset);

		const local: Date = new Date(value.getTime() + (offset * 60_000));
		const year: number = local.getUTCFullYear();
		if(!((year >= 1) && (year <= 9999))) { throw new RangeError("The date is invalid or outside the years 1 to 9999."); }

		return `${CalendarOp._pad(year, 4)}-${local.toISOString().slice(-19, -1).replace("T", " ")}` +
			`${(offset < 0) ? "-" : "+"}${CalendarOp._pad(Math.trunc(zone / 60))}:${CalendarOp._pad(zone % 60)}`;
	}


	/**
	 * Parses a timestamp string.
	 *
	 * @param s - String.
	 * @returns Returns the date and time, or `undefined` if the string is not a valid timestamp.
	 */
	public static tryParseTimestamp(s: string): Date | undefined
	{
		const m: RegExpExecArray | null = CalendarOp._TIMESTAMP.exec(_Text.trim(s));
		if(m === null) { return undefined; }

		const [year = 0, month = 0, day = 0, hour = 0, minute = 0, second = 0] = m.slice(1, 7).map(n => Number(n ?? 0));
		const ms: number = Number((m[7] ?? "").padEnd(3, "0").slice(0, 3));

		// The setters are used because the constructor and Date.UTC() turn the years 0 to 99 into 1900 to 1999.
		const utc: Date = new Date(0);
		utc.setUTCFullYear(year, month - 1, day);
		if((year < 1) || (utc.getUTCMonth() !== (month - 1)) || (utc.getUTCDate() !== day)) { return undefined; }
		if((hour > 23) || (minute > 59) || (second > 59)) { return undefined; }

		if((m[8] === undefined) && (m[9] === undefined))
		{
			const rval: Date = new Date(2000, 0, 1);
			rval.setFullYear(year, month - 1, day);
			rval.setHours(hour, minute, second, ms);

			return rval;
		}

		const offset: number = ((Number(m[10] ?? 0) * 60) + Number(m[11] ?? 0));
		if(offset > CalendarOp._MAX_OFFSET) { return undefined; }

		utc.setUTCHours(hour, minute - ((m[9] === "-") ? -offset : offset), second, ms);
		return utc;
	}
}
