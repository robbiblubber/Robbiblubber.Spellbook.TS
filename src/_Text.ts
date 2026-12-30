/** This class provides text helpers that work like their counterparts in .NET. */
export class _Text
{
	//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////
	// private constants                                                                                                //
	//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////

	/** Characters that .NET regards as white space; `\s` differs in U+0085 and U+FEFF. */
	private static readonly _WHITE_SPACE: RegExp = /^[\t-\r \u0085\u00a0\u1680\u2000-\u200a\u2028\u2029\u202f\u205f\u3000]$/;

	/** Floating point number expression. */
	private static readonly _NUMBER: RegExp = /^[+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?$/i;



	//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////
	// public static methods                                                                                            //
	//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////

	/**
	 * Returns if a character is white space.
	 *
	 * @param c - Character.
	 * @returns Returns `true` if the character is white space, otherwise returns `false`.
	 */
	public static isWhiteSpace(c: string): boolean
	{
		return _Text._WHITE_SPACE.test(c);
	}


	/**
	 * Removes leading and trailing white space.
	 *
	 * @param s - String.
	 * @returns Returns the trimmed string.
	 */
	public static trim(s: string): string
	{
		let first: number = 0;
		let last: number = s.length;

		while((first < last) && _Text.isWhiteSpace(s.charAt(first))) { first++; }
		while((last > first) && _Text.isWhiteSpace(s.charAt(last - 1))) { last--; }

		return s.slice(first, last);
	}


	/**
	 * Removes the white space that .NET allows around numbers.
	 *
	 * @param s - String.
	 * @returns Returns the trimmed string.
	 */
	public static trimNumber(s: string): string
	{
		return s.replace(/^[\t-\r ]+/, "").replace(/[\t-\r ]+$/, "");
	}


	/**
	 * Converts text to upper case without changing its length.
	 *
	 * @param s - String.
	 * @returns Returns the text; characters whose upper case form is longer are not changed.
	 */
	public static toUpper(s: string): string
	{
		return Array.from(s, m =>
		{
			const upper: string = m.toUpperCase();
			// As in .NET, the dotless i is not an upper case I.
			return (((upper.length === m.length) && (m !== "ı")) ? upper : m);
		}).join("");
	}


	/**
	 * Formats a number.
	 *
	 * @param value - Number.
	 * @returns Returns the shortest string that results in the same number.
	 */
	public static formatNumber(value: number): string
	{
		return (Object.is(value, -0) ? "-0" : String(value));
	}


	/**
	 * Parses an integer.
	 *
	 * @param s - String.
	 * @param bits - Number of bits the integer may have.
	 * @returns Returns the integer, or `undefined` if the string is not an integer or the integer is out of range.
	 */
	public static tryParseInteger(s: string, bits: number): bigint | undefined
	{
		const text: string = _Text.trimNumber(s);
		if(!/^[+-]?\d+$/.test(text)) { return undefined; }

		const rval: bigint = BigInt(text.replace(/^\+/, ""));
		return ((rval === BigInt.asIntN(bits, rval)) ? rval : undefined);
	}


	/**
	 * Parses a number.
	 *
	 * @param s - String.
	 * @returns Returns the value, or `undefined` if the string is not a number.
	 */
	public static tryParseNumber(s: string): number | undefined
	{
		if(_Text._NUMBER.test(s)) { return Number(s); }

		switch(s.toLowerCase())
		{
			case "nan": return NaN;
			case "infinity": case "+infinity": return Infinity;
			case "-infinity": return -Infinity;
			default: return undefined;
		}
	}
}
