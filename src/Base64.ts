import { EncoderBase } from "./EncoderBase.js";
import { FormatError } from "./FormatError.js";
import { _Bytes } from "./_Bytes.js";
import { _Text } from "./_Text.js";



/**
 * This class implements Base64 encoding.
 *
 * @remarks
 * By default the result is not padded. Both the standard and the URL-safe alphabet are read, with or without padding and white
 * space.
 *
 * @example
 * ```ts
 * Base64.DEFAULT.encodeString("ab");                       // YWI
 * Base64.DEFAULT.encodeString("ab", true);                 // YWI=
 * Base64.DEFAULT.decodeToString("YWI");                    // ab
 * ```
 */
export class Base64 extends EncoderBase
{
	//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////
	// constructors                                                                                                     //
	//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////

	/**
	 * Creates a new instance of this class.
	 *
	 * @param urlSafe - Determines if the URL-safe alphabet (`-` and `_` instead of `+` and `/`) is written.
	 */
	public constructor(public readonly urlSafe: boolean = false)
	{
		super();
	}



	//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////
	// public constants                                                                                                 //
	//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////

	/** Base64 alphabet. */
	public static readonly ALPHABET: string = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";

	/** URL-safe Base64 alphabet. */
	public static readonly URL_ALPHABET: string = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_";

	/** Default instance. */
	public static readonly DEFAULT: Base64 = new Base64();

	/** Instance that writes the URL-safe alphabet. */
	public static readonly URL: Base64 = new Base64(true);

	/** Digit values by character. */
	private static readonly _DIGITS: ReadonlyMap<string, number> = new Map([
		...Array.from(Base64.ALPHABET, (m, n) => [m, n] as const),
		...Array.from(Base64.URL_ALPHABET, (m, n) => [m, n] as const)
	]);



	//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////
	// [override] EncoderBase                                                                                           //
	//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////

	/**
	 * Encodes data.
	 *
	 * @param data - Data.
	 * @param pad - Determines if the result is padded with equals signs.
	 * @returns Returns the encoded data.
	 */
	public override encode(data: Uint8Array, pad: boolean = false): Uint8Array
	{
		return _Bytes.fromText(this.encodeBytes(data, pad));
	}


	public override decode(data: Uint8Array): Uint8Array
	{
		return this.decodeToBytes(_Bytes.toText(data));
	}


	/**
	 * Converts bytes to an encoded string.
	 *
	 * @param value - Bytes.
	 * @param pad - Determines if the result is padded with equals signs.
	 * @returns Returns the encoded string.
	 */
	public override encodeBytes(value: Uint8Array, pad: boolean = false): string
	{
		const digits: string = (this.urlSafe ? Base64.URL_ALPHABET : Base64.ALPHABET);

		let rval: string = "";
		for(let i: number = 0; i < value.length; i += 3)
		{
			const group: number = (((value[i] ?? 0) << 16) | ((value[i + 1] ?? 0) << 8) | (value[i + 2] ?? 0));
			const count: number = Math.min(value.length - i, 3) + 1;

			for(let k: number = 0; k < count; k++) { rval += digits.charAt((group >> (18 - (6 * k))) & 0x3f); }
		}

		return (pad ? rval.padEnd(Math.ceil(rval.length / 4) * 4, "=") : rval);
	}


	/**
	 * Converts a string to an encoded string.
	 *
	 * @param value - String.
	 * @param pad - Determines if the result is padded with equals signs.
	 * @returns Returns the encoded string.
	 */
	public override encodeString(value: string, pad: boolean = false): string
	{
		return this.encodeBytes(_Bytes.fromText(value), pad);
	}


	public override decodeToBytes(s: string, length?: number): Uint8Array
	{
		const rval: Uint8Array = new Uint8Array(Math.ceil(s.length * 3 / 4));
		let size: number = 0;
		let count: number = 0;
		let group: number = 0;

		for(let i: number = 0; i < s.length; i++)
		{
			const c: string = s.charAt(i);
			const digit: number | undefined = Base64._DIGITS.get(c);
			if(digit === undefined)
			{
				if((c === "=") || _Text.isWhiteSpace(c)) { continue; }
				throw new FormatError(`Invalid Base64 character '${c}' at position ${i}.`);
			}

			group = (((group << 6) | digit) & 0xffffff);
			if((count++ % 4) > 0) { rval[size++] = (group >> (6 - (2 * ((count - 1) % 4)))); }
		}
		if((count % 4) === 1) { throw new FormatError("Invalid Base64 string length."); }

		return ((length === undefined) ? rval.slice(0, size) : _Bytes.fit(rval.slice(0, size), length));
	}
}
