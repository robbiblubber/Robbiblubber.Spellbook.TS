import { _Text } from "./_Text.js";



/**
 * This class provides masking and splitting of ddn text.
 *
 * @remarks
 * Element values are kept in their masked form (as they appear in a ddn document). This class converts between masked and
 * plain text, splits masked lists and paths and trims masked text.
 */
export class _DdnText
{
	//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////
	// private static methods                                                                                           //
	//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////

	/**
	 * Returns if the character at a position is masked by a preceding backslash.
	 *
	 * @param text - Masked text.
	 * @param pos - Position.
	 * @returns Returns `true` if the character is masked, otherwise returns `false`.
	 */
	private static _isMasked(text: string, pos: number): boolean
	{
		let n: number = 0;
		for(let i = pos - 1; ((i >= 0) && (text[i] === "\\")); i--) { n++; }

		return ((n % 2) === 1);
	}


	/**
	 * Splits masked text at unmasked separators.
	 *
	 * @param text - Masked text.
	 * @param separator - Separator.
	 * @returns Returns the masked parts.
	 */
	private static _split(text: string, separator: string): string[]
	{
		const rval: string[] = [];
		let start: number = 0;

		for(let i = 0; i < text.length; i++)
		{
			if(text[i] === "\\") { i++; continue; }
			if(text[i] === separator)
			{
				rval.push(text.slice(start, i));
				start = i + 1;
			}
		}
		rval.push(text.slice(start));

		return rval;
	}



	//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////
	// public constants                                                                                                 //
	//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////

	/** Masked NULL value. */
	public static readonly NULL: string = "\\0";



	//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////
	// public static methods                                                                                            //
	//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////

	/**
	 * Masks a string for use as a ddn name or value.
	 *
	 * @param value - Plain text.
	 * @returns Returns the masked text.
	 */
	public static mask(value: string): string
	{
		return value.replace(/\r\n?/g, "\n")
			.replace(/[\\/=;,{}]/g, "\\$&")
			.replace(/\n/g, "\\n")
			.replace(/\t/g, "\\t")
			.replace(/^ +/, m => "\\_".repeat(m.length))
			.replace(/(?<! ) +$/, m => "\\_".repeat(m.length));
	}


	/**
	 * Converts masked text to plain text.
	 *
	 * @param text - Masked text.
	 * @returns Returns the plain text.
	 */
	public static unmask(text: string): string
	{
		return text.replace(/\\([^])/g, (_, c: string) =>
		{
			switch(c)
			{
				case "n": return "\n";
				case "t": return "\t";
				case "_": return " ";
				case "0": return "";
				default: return c;
			}
		});
	}


	/**
	 * Removes unmasked leading and trailing white space from masked text.
	 *
	 * @param text - Masked text.
	 * @returns Returns the trimmed text.
	 */
	public static trim(text: string): string
	{
		let first: number = 0;
		let last: number = text.length;

		while((first < last) && _Text.isWhiteSpace(text.charAt(first))) { first++; }
		while((last > first) && _Text.isWhiteSpace(text.charAt(last - 1)) && (!_DdnText._isMasked(text, last - 1))) { last--; }

		return text.slice(first, last);
	}


	/**
	 * Splits a masked list value into its masked items.
	 *
	 * @param text - Masked value text.
	 * @returns Returns the trimmed, masked items. An empty value returns an empty list.
	 */
	public static splitList(text: string): string[]
	{
		if(_Text.trim(text) === "") { return []; }

		return _DdnText._split(text, ",").map(m => _DdnText.trim(m));
	}


	/**
	 * Parses a ddn path.
	 *
	 * @param path - Path.
	 * @returns Returns the plain names of the path, and if the path is absolute; `.` and `..` are returned as they are.
	 */
	public static parsePath(path: string): { names: string[], absolute: boolean }
	{
		const p: string = _DdnText.trim(path);
		const names: string[] = _DdnText._split(p, "/").map(m => _DdnText.trim(m)).filter(m => m !== "").map(m => _DdnText.unmask(m));

		return { names, absolute: p.startsWith("/") };
	}


	/**
	 * Returns if a comment starts at a position.
	 *
	 * @remarks
	 * A comment starts with two slashes, or a slash and an asterisk, at the beginning of the text, after white space or
	 * after a structural character (`;`, `{`, `}`, `=`).
	 *
	 * @param text - Text.
	 * @param pos - Position of the slash.
	 * @returns Returns `true` if the slash starts a comment, otherwise returns `false`.
	 */
	public static isCommentStart(text: string, pos: number): boolean
	{
		if((text[pos + 1] !== "/") && (text[pos + 1] !== "*")) { return false; }
		if(pos === 0) { return true; }
		if(_DdnText._isMasked(text, pos - 1)) { return false; }

		const prev: string = text.charAt(pos - 1);
		return (_Text.isWhiteSpace(prev) || ";{}=".includes(prev));
	}
}
