import { FormatError } from "./FormatError.js";
import { InvertedBase62 } from "./InvertedBase62.js";
import { _Text } from "./_Text.js";



/**
 * This class provides string operation methods.
 *
 * @remarks
 * The methods do not depend on the language settings of the system. Characters are UTF-16 code units, as for `string.length`.
 */
export class StringOp
{
	//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////
	// private constants                                                                                                //
	//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////

	/** Strings that are converted to `true`. */
	private static readonly _TRUE: readonly string[] = ["true", "t", "yes", "y", "on"];



	//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////
	// private static methods                                                                                           //
	//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////

	/**
	 * Validates a base.
	 *
	 * @param numberBase - Base.
	 * @param alphabet - Alphabet.
	 * @throws RangeError
	 * Thrown when the base is invalid.
	 */
	private static _checkBase(numberBase: number, alphabet: string): void
	{
		if(!Number.isInteger(numberBase) || (numberBase < 2) || (numberBase > alphabet.length))
		{
			throw new RangeError(`The base must be between 2 and the alphabet length (${alphabet.length}).`);
		}
	}


	/**
	 * Gets the value of a digit.
	 *
	 * @param c - Character.
	 * @param numberBase - Base.
	 * @param alphabet - Alphabet.
	 * @returns Returns the value, or -1 if the character is not a digit of the base.
	 */
	private static _getDigit(c: string, numberBase: number, alphabet: string): number
	{
		let rval: number = alphabet.indexOf(c);
		if(((rval < 0) || (rval >= numberBase)) && (numberBase <= 36))
		{
			const lower: string = c.toLowerCase();
			rval = alphabet.indexOf((c === lower) ? c.toUpperCase() : lower);
		}
		return ((rval < numberBase) ? rval : -1);
	}


	/**
	 * Converts a string to an integer.
	 *
	 * @param value - String.
	 * @param fromBase - Base.
	 * @param alphabet - Alphabet.
	 * @param bits - Number of bits the integer may have.
	 * @returns Returns the integer.
	 * @throws {@link FormatError}
	 * Thrown when the string is not a number.
	 * @throws RangeError
	 * Thrown when the base is invalid or the integer is out of range.
	 */
	private static _parse(value: string, fromBase: number, alphabet: string, bits: number): bigint
	{
		StringOp._checkBase(fromBase, alphabet);

		const s: string = _Text.trim(value);
		const start: number = (((s.startsWith("-")) || (s.startsWith("+"))) ? 1 : 0);
		if(s.length === start) { throw new FormatError("The string does not contain a number."); }

		let rval: bigint = 0n;
		for(let i: number = start; i < s.length; i++)
		{
			const digit: number = StringOp._getDigit(s.charAt(i), fromBase, alphabet);
			if(digit < 0) { throw new FormatError(`Invalid digit '${s.charAt(i)}' for base ${fromBase}.`); }

			rval = ((rval * BigInt(fromBase)) + BigInt(digit));
			if(rval > (1n << 64n)) { break; }
		}
		if(s.startsWith("-")) { rval = -rval; }

		if(rval !== BigInt.asIntN(bits, rval)) { throw new RangeError(`The value is not a ${bits}-bit integer.`); }
		return rval;
	}


	/**
	 * Prepares a string for a search.
	 *
	 * @param s - String.
	 * @param caseSensitive - Determines if upper and lower case are distinguished.
	 * @returns Returns a string of the same length in which equal characters are identical.
	 */
	private static _fold(s: string, caseSensitive: boolean): string
	{
		return (caseSensitive ? s : _Text.toUpper(s));
	}


	/**
	 * Checks a text to replace.
	 *
	 * @param find - Text.
	 * @throws RangeError
	 * Thrown when the text is empty.
	 */
	private static _checkFind(find: string): void
	{
		if(find === "") { throw new RangeError("The text to replace must not be empty."); }
	}


	/**
	 * Returns if an expression matches a wildcard pattern.
	 *
	 * @param expression - Expression.
	 * @param pattern - Pattern.
	 * @returns Returns `true` if the expression matches, otherwise returns `false`.
	 */
	private static _matches(expression: string, pattern: string): boolean
	{
		let e: number = 0;
		let p: number = 0;
		let star: number = -1;
		let mark: number = 0;

		while(e < expression.length)
		{
			const c: string = pattern.charAt(p);
			if(c === "*")
			{
				star = p++;
				mark = e;
			}
			else if((c === "?") || (c === expression.charAt(e)))
			{
				p++;
				e++;
			}
			else if(star >= 0)
			{
				p = (star + 1);
				e = ++mark;
			}
			else { return false; }
		}

		while(pattern.charAt(p) === "*") { p++; }
		return (p === pattern.length);
	}


	/**
	 * Gets the position of the next delimiter.
	 *
	 * @param s - String.
	 * @param delimiters - Delimiter characters.
	 * @param start - Position where the search starts.
	 * @returns Returns the position, or -1 if there is no delimiter.
	 */
	private static _indexOfAny(s: string, delimiters: string, start: number): number
	{
		for(let i: number = start; i < s.length; i++)
		{
			if(delimiters.includes(s.charAt(i))) { return i; }
		}
		return -1;
	}



	//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////
	// public constants                                                                                                 //
	//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////

	/** Digits, lower case and upper case letters; the default alphabet. */
	public static readonly ALPHANUMERIC: string = InvertedBase62.ALPHABET;

	/** Alphabet for passwords. */
	public static readonly PASSWORD_ALPHABET: string = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz!$%&#*+.:_";



	//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////
	// public static methods                                                                                            //
	//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////

	/**
	 * Returns a random string.
	 *
	 * @remarks
	 * The characters are chosen with a cryptographically secure random number generator; every character of the alphabet has the
	 * same probability. 24 alphanumeric characters carry more than 140 bits, so the default is suitable for unique names.
	 *
	 * @param length - Length.
	 * @param alphabet - Alphabet.
	 * @returns Returns the random string.
	 * @throws RangeError
	 * Thrown when the length is negative or the alphabet is empty.
	 */
	public static random(length: number = 24, alphabet: string = StringOp.ALPHANUMERIC): string
	{
		if(!Number.isInteger(length) || (length < 0)) { throw new RangeError("The length must be a positive integer."); }
		if(alphabet === "") { throw new RangeError("The alphabet must not be empty."); }

		// Values above the last multiple of the alphabet length would prefer the first characters.
		const limit: number = ((2 ** 32) - ((2 ** 32) % alphabet.length));
		const buffer: Uint32Array<ArrayBuffer> = new Uint32Array(Math.min((length + 8), 4096));

		const rval: string[] = [];
		while(rval.length < length)
		{
			for(const i of crypto.getRandomValues(buffer))
			{
				if(rval.length === length) { break; }
				if(i < limit) { rval.push(alphabet.charAt(i % alphabet.length)); }
			}
		}
		return rval.join("");
	}


	/**
	 * Converts an integer to a string of a given base.
	 *
	 * @param value - Integer.
	 * @param toBase - Base of the result; from 2 to the alphabet length.
	 * @param alphabet - Alphabet; the character at index i stands for the digit i.
	 * @returns Returns the string; negative values start with `-`.
	 * @throws RangeError
	 * Thrown when the base is invalid or the value is not an integer.
	 */
	public static toBase(value: number | bigint, toBase: number, alphabet: string = StringOp.ALPHANUMERIC): string
	{
		StringOp._checkBase(toBase, alphabet);
		if((typeof value === "number") && !Number.isSafeInteger(value)) { throw new RangeError("The value is not an integer, or it needs to be a bigint."); }

		const base: bigint = BigInt(toBase);
		let v: bigint = BigInt(value);
		if(v < 0n) { v = -v; }

		let rval: string = "";
		do
		{
			rval = (alphabet.charAt(Number(v % base)) + rval);
			v /= base;
		}
		while(v > 0n);

		return ((value < 0) ? `-${rval}` : rval);
	}


	/**
	 * Converts an integer to an alphanumeric string (base 62).
	 *
	 * @param value - Integer.
	 * @returns Returns the string.
	 * @throws RangeError
	 * Thrown when the value is not an integer.
	 */
	public static toAlpha(value: number | bigint): string
	{
		return StringOp.toBase(value, 62);
	}


	/**
	 * Converts a string of a given base to an integer.
	 *
	 * @param value - String; may start with `-` or `+`. Leading and trailing white space is ignored.
	 * @param fromBase - Base of the string; from 2 to the alphabet length.
	 * @param alphabet - Alphabet; the character at index i stands for the digit i. For bases up to 36, letters are accepted in
	 * either case.
	 * @returns Returns the 32-bit integer.
	 * @throws {@link FormatError}
	 * Thrown when the string is empty or contains invalid characters.
	 * @throws RangeError
	 * Thrown when the base is invalid or the value is not a 32-bit integer.
	 */
	public static toInt(value: string, fromBase: number = 10, alphabet: string = StringOp.ALPHANUMERIC): number
	{
		return Number(StringOp._parse(value, fromBase, alphabet, 32));
	}


	/**
	 * Converts a string of a given base to a long integer.
	 *
	 * @param value - String; may start with `-` or `+`. Leading and trailing white space is ignored.
	 * @param fromBase - Base of the string; from 2 to the alphabet length.
	 * @param alphabet - Alphabet; the character at index i stands for the digit i. For bases up to 36, letters are accepted in
	 * either case.
	 * @returns Returns the 64-bit integer.
	 * @throws {@link FormatError}
	 * Thrown when the string is empty or contains invalid characters.
	 * @throws RangeError
	 * Thrown when the base is invalid or the value is not a 64-bit integer.
	 */
	public static toLong(value: string, fromBase: number = 10, alphabet: string = StringOp.ALPHANUMERIC): bigint
	{
		return StringOp._parse(value, fromBase, alphabet, 64);
	}


	/**
	 * Converts a decimal string to an integer, or returns a default value.
	 *
	 * @param s - String.
	 * @param defaultValue - Value returned if the string is not a 32-bit integer.
	 * @returns Returns the integer, or the default value.
	 */
	public static toInteger(s: string | undefined, defaultValue: number = 0): number
	{
		const rval: bigint | undefined = _Text.tryParseInteger((s ?? ""), 32);
		return ((rval === undefined) ? defaultValue : Number(rval));
	}


	/**
	 * Converts a string to a Boolean value.
	 *
	 * @param s - String.
	 * @returns Returns `true` for "true", "t", "yes", "y" and "on" (in any case) and for numbers other than 0, otherwise returns
	 * `false`.
	 */
	public static toBoolean(s: string | undefined): boolean
	{
		const text: string = _Text.trim(s ?? "").toLowerCase();
		return (StringOp._TRUE.includes(text) || ((_Text.tryParseNumber(text) ?? 0) !== 0));
	}


	/**
	 * Returns if a string is a number (with optional sign, decimal point and exponent, without thousands separators).
	 *
	 * @param s - String.
	 * @returns Returns `true` if the string is a finite number, otherwise returns `false`.
	 */
	public static isNumeric(s: string | undefined): boolean
	{
		return Number.isFinite(_Text.tryParseNumber(_Text.trimNumber(s ?? "")));
	}


	/**
	 * Returns if a string is an integer.
	 *
	 * @param s - String.
	 * @returns Returns `true` if the string is a 64-bit integer, otherwise returns `false`.
	 */
	public static isNumericInteger(s: string | undefined): boolean
	{
		return (_Text.tryParseInteger((s ?? ""), 64) !== undefined);
	}


	/**
	 * Makes the first character of a string upper case.
	 *
	 * @param s - String.
	 * @returns Returns the string with the first character in upper case.
	 */
	public static initCap(s: string): string
	{
		return (_Text.toUpper(s.charAt(0)) + s.slice(1));
	}


	/**
	 * Gets the number of identical characters at the start of two strings.
	 *
	 * @param expression - Expression.
	 * @param pattern - String to compare with.
	 * @param caseSensitive - Determines if upper and lower case are distinguished.
	 * @returns Returns the number of matching characters.
	 */
	public static matchesFromStart(expression: string, pattern: string, caseSensitive: boolean = true): number
	{
		const a: string = StringOp._fold(expression, caseSensitive);
		const b: string = StringOp._fold(pattern, caseSensitive);

		let rval: number = 0;
		while((rval < a.length) && (rval < b.length) && (a.charAt(rval) === b.charAt(rval))) { rval++; }
		return rval;
	}


	/**
	 * Returns if an expression matches a wildcard pattern.
	 *
	 * @param expression - Expression.
	 * @param pattern - Pattern, or several patterns of which one has to match; `*` matches any number of characters, `?` matches
	 * one character.
	 * @param caseSensitive - Determines if upper and lower case are distinguished.
	 * @returns Returns `true` if the expression matches, otherwise returns `false`.
	 */
	public static matches(expression: string, pattern: string | Iterable<string>, caseSensitive: boolean = true): boolean
	{
		const patterns: string[] = ((typeof pattern === "string") ? [pattern] : [...pattern]);
		const e: string = StringOp._fold(expression, caseSensitive);

		return patterns.some(m => StringOp._matches(e, StringOp._fold(m, caseSensitive)));
	}


	/**
	 * Gets the length of the longest string.
	 *
	 * @param strings - Strings.
	 * @returns Returns the maximum length; 0 if there are no strings.
	 */
	public static maxLength(strings: Iterable<string | undefined>): number
	{
		let rval: number = 0;

		for(const i of strings) { rval = Math.max(rval, (i?.length ?? 0)); }
		return rval;
	}


	/**
	 * Returns if a string consists of allowed characters only.
	 *
	 * @param s - String.
	 * @param allowed - Allowed characters.
	 * @returns Returns `true` if all characters are allowed, otherwise returns `false`.
	 */
	public static complies(s: string, allowed: string = StringOp.ALPHANUMERIC): boolean
	{
		for(let i: number = 0; i < s.length; i++)
		{
			if(!allowed.includes(s.charAt(i))) { return false; }
		}
		return true;
	}


	/**
	 * Gets the part of a string before the first occurrence of a separator.
	 *
	 * @param s - String.
	 * @param separator - Separator.
	 * @returns Returns the part, or the whole string if the separator does not occur.
	 */
	public static beforeFirst(s: string, separator: string): string
	{
		const i: number = s.indexOf(separator);
		return ((i < 0) ? s : s.slice(0, i));
	}


	/**
	 * Gets the part of a string before the last occurrence of a separator.
	 *
	 * @param s - String.
	 * @param separator - Separator.
	 * @returns Returns the part, or the whole string if the separator does not occur.
	 */
	public static beforeLast(s: string, separator: string): string
	{
		const i: number = s.lastIndexOf(separator);
		return ((i < 0) ? s : s.slice(0, i));
	}


	/**
	 * Gets the part of a string after the first occurrence of a separator.
	 *
	 * @param s - String.
	 * @param separator - Separator.
	 * @returns Returns the part, or the whole string if the separator does not occur.
	 */
	public static afterFirst(s: string, separator: string): string
	{
		const i: number = s.indexOf(separator);
		return ((i < 0) ? s : s.slice(i + separator.length));
	}


	/**
	 * Gets the part of a string after the last occurrence of a separator.
	 *
	 * @param s - String.
	 * @param separator - Separator.
	 * @returns Returns the part, or the whole string if the separator does not occur.
	 */
	public static afterLast(s: string, separator: string): string
	{
		const i: number = s.lastIndexOf(separator);
		return ((i < 0) ? s : s.slice(i + separator.length));
	}


	/**
	 * Returns the part of a string between two occurrences of a delimiter.
	 *
	 * @example
	 * ```ts
	 * StringOp.snip("a b c d", 1, 3); // "b c"
	 * ```
	 *
	 * @param s - String.
	 * @param from - Occurrence of the delimiter where the part starts; 0 for the start of the string.
	 * @param to - Occurrence of the delimiter where the part ends; 0 (or less than `from`) for the end of the string.
	 * @param delimiters - Delimiter characters.
	 * @returns Returns the part; an empty string if the start delimiter does not occur or both occurrences are equal. If the end
	 * delimiter does not occur, the part extends to the end of the string.
	 */
	public static snip(s: string, from: number = 1, to: number = 0, delimiters: string = " "): string
	{
		let start: number = -1;
		for(let i: number = 0; i < from; i++)
		{
			start = StringOp._indexOfAny(s, delimiters, (start + 1));
			if(start < 0) { return ""; }
		}

		if((to <= 0) || (to < from)) { return s.slice(start + 1); }
		if(to === from) { return ""; }

		let end: number = -1;
		for(let i: number = 0; i < to; i++)
		{
			end = StringOp._indexOfAny(s, delimiters, (end + 1));
			if(end < 0) { return s.slice(start + 1); }
		}
		return s.slice((start + 1), end);
	}


	/**
	 * Replaces all occurrences of a text.
	 *
	 * @param s - String.
	 * @param find - Text to replace.
	 * @param replace - Replacement; it is inserted as it is, `$` has no special meaning.
	 * @param caseSensitive - Determines if upper and lower case are distinguished.
	 * @returns Returns the string with all replacements.
	 * @throws RangeError
	 * Thrown when the text to replace is empty.
	 */
	public static replaceAll(s: string, find: string, replace: string, caseSensitive: boolean = true): string
	{
		StringOp._checkFind(find);
		const text: string = StringOp._fold(s, caseSensitive);
		const f: string = StringOp._fold(find, caseSensitive);

		let rval: string = "";
		let pos: number = 0;
		for(let i: number = text.indexOf(f); i >= 0; i = text.indexOf(f, pos))
		{
			rval += (s.slice(pos, i) + replace);
			pos = (i + f.length);
		}
		return (rval + s.slice(pos));
	}


	/**
	 * Replaces the first occurrence of a text.
	 *
	 * @param s - String.
	 * @param find - Text to replace.
	 * @param replace - Replacement; it is inserted as it is, `$` has no special meaning.
	 * @param caseSensitive - Determines if upper and lower case are distinguished.
	 * @returns Returns the string with the replacement.
	 * @throws RangeError
	 * Thrown when the text to replace is empty.
	 */
	public static replaceFirst(s: string, find: string, replace: string, caseSensitive: boolean = true): string
	{
		StringOp._checkFind(find);

		const i: number = StringOp._fold(s, caseSensitive).indexOf(StringOp._fold(find, caseSensitive));
		return ((i < 0) ? s : (s.slice(0, i) + replace + s.slice(i + find.length)));
	}


	/**
	 * Replaces all consecutive occurrences of a text at the start of a string.
	 *
	 * @example
	 * ```ts
	 * StringOp.replaceStart("aaab", "a", "x"); // "xxxb"
	 * ```
	 *
	 * @param s - String.
	 * @param find - Text to replace.
	 * @param replace - Replacement.
	 * @param caseSensitive - Determines if upper and lower case are distinguished.
	 * @returns Returns the string with the replacements.
	 * @throws RangeError
	 * Thrown when the text to replace is empty.
	 */
	public static replaceStart(s: string, find: string, replace: string, caseSensitive: boolean = true): string
	{
		StringOp._checkFind(find);
		const text: string = StringOp._fold(s, caseSensitive);
		const f: string = StringOp._fold(find, caseSensitive);

		let n: number = 0;
		while(text.startsWith(f, (n * f.length))) { n++; }
		return (replace.repeat(n) + s.slice(n * f.length));
	}


	/**
	 * Replaces all consecutive occurrences of a text at the end of a string.
	 *
	 * @param s - String.
	 * @param find - Text to replace.
	 * @param replace - Replacement.
	 * @param caseSensitive - Determines if upper and lower case are distinguished.
	 * @returns Returns the string with the replacements.
	 * @throws RangeError
	 * Thrown when the text to replace is empty.
	 */
	public static replaceEnd(s: string, find: string, replace: string, caseSensitive: boolean = true): string
	{
		StringOp._checkFind(find);
		const text: string = StringOp._fold(s, caseSensitive);
		const f: string = StringOp._fold(find, caseSensitive);

		let n: number = 0;
		while(text.endsWith(f, (s.length - (n * f.length)))) { n++; }
		return (s.slice(0, (s.length - (n * f.length))) + replace.repeat(n));
	}
}
