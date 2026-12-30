import { bytesToHex, hexToBytes } from "@noble/hashes/utils.js";

import { EncoderBase } from "./EncoderBase.js";
import { FormatError } from "./FormatError.js";
import { _Bytes } from "./_Bytes.js";



/**
 * This class implements hexadecimal encoding. Upper and lower case letters are read.
 *
 * @example
 * ```ts
 * Hex.DEFAULT.encodeString("Hi!");                         // 486921
 * Hex.DEFAULT.encodeByte(10);                              // 0a
 * ```
 */
export class Hex extends EncoderBase
{
	//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////
	// constructors                                                                                                     //
	//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////

	/**
	 * Creates a new instance of this class.
	 *
	 * @param upperCase - Determines if upper case letters are written.
	 */
	public constructor(public readonly upperCase: boolean = false)
	{
		super();
	}



	//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////
	// private static methods                                                                                           //
	//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////

	/**
	 * Parses a hexadecimal number.
	 *
	 * @param s - Hexadecimal string.
	 * @param max - Highest value.
	 * @returns Returns the number.
	 * @throws {@link FormatError}
	 * Thrown when the string is invalid or the number is too high.
	 */
	private static _parse(s: string, max: number): number
	{
		const rval: number = (/^[0-9a-f]+$/i.test(s) ? Number.parseInt(s, 16) : Infinity);

		if(rval > max) { throw new FormatError(`Invalid hexadecimal number '${s}'.`); }
		return rval;
	}



	//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////
	// private methods                                                                                                  //
	//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////

	/**
	 * Formats a hexadecimal number.
	 *
	 * @param value - Number.
	 * @param digits - Minimum number of digits.
	 * @returns Returns the hexadecimal string.
	 */
	private _format(value: number, digits: number): string
	{
		const rval: string = value.toString(16).padStart(digits, "0");
		return (this.upperCase ? rval.toUpperCase() : rval);
	}



	//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////
	// public constants                                                                                                 //
	//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////

	/** Hexadecimal alphabet. */
	public static readonly ALPHABET: string = "0123456789abcdef";

	/** Default instance. */
	public static readonly DEFAULT: Hex = new Hex();

	/** Instance that writes upper case letters. */
	public static readonly UPPER: Hex = new Hex(true);



	//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////
	// public methods                                                                                                   //
	//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////

	/**
	 * Converts a byte to a hexadecimal string.
	 *
	 * @param value - Byte.
	 * @param pad - Determines if the result is padded to two digits.
	 * @returns Returns the hexadecimal string.
	 * @throws RangeError
	 * Thrown when the value is not a byte.
	 */
	public encodeByte(value: number, pad: boolean = true): string
	{
		if(value !== (value & 0xff)) { throw new RangeError("The value is not a byte."); }
		return this._format(value, (pad ? 2 : 1));
	}


	/**
	 * Converts a character to a hexadecimal string.
	 *
	 * @param value - Character; a single UTF-16 code unit.
	 * @param pad - Determines if the result is padded to two digits, or four digits for characters above U+00FF.
	 * @returns Returns the hexadecimal string.
	 * @throws RangeError
	 * Thrown when the string does not have exactly one character.
	 */
	public encodeChar(value: string, pad: boolean = true): string
	{
		if(value.length !== 1) { throw new RangeError("The string must have exactly one character."); }

		const code: number = value.charCodeAt(0);
		return this._format(code, (pad ? ((code > 0xff) ? 4 : 2) : 1));
	}


	/**
	 * Converts a hexadecimal string to a byte.
	 *
	 * @param s - Hexadecimal string of up to two digits.
	 * @returns Returns the byte.
	 * @throws {@link FormatError}
	 * Thrown when the string is invalid.
	 */
	public decodeToByte(s: string): number
	{
		return Hex._parse(s, 0xff);
	}


	/**
	 * Converts a hexadecimal string to a character.
	 *
	 * @param s - Hexadecimal string of up to four digits.
	 * @returns Returns the character.
	 * @throws {@link FormatError}
	 * Thrown when the string is invalid.
	 */
	public decodeToChar(s: string): string
	{
		return String.fromCharCode(Hex._parse(s, 0xffff));
	}



	//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////
	// [override] EncoderBase                                                                                           //
	//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////

	public override encode(data: Uint8Array): Uint8Array
	{
		return _Bytes.fromText(this.encodeBytes(data));
	}


	public override decode(data: Uint8Array): Uint8Array
	{
		return this.decodeToBytes(_Bytes.toText(data));
	}


	public override encodeBytes(value: Uint8Array): string
	{
		const rval: string = bytesToHex(value);
		return (this.upperCase ? rval.toUpperCase() : rval);
	}


	public override decodeToBytes(s: string, length?: number): Uint8Array
	{
		if((s.length % 2) !== 0) { throw new FormatError("A hexadecimal string must have an even number of digits."); }
		if(!/^[0-9a-f]*$/i.test(s)) { throw new FormatError("The hexadecimal string contains invalid characters."); }

		const rval: Uint8Array = hexToBytes(s);
		return ((length === undefined) ? rval : _Bytes.fit(rval, length));
	}
}
