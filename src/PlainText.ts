import { EncoderBase } from "./EncoderBase.js";
import { FormatError } from "./FormatError.js";
import { _Text } from "./_Text.js";



/**
 * This class implements an encoder that does not change text.
 *
 * @remarks
 * Strings are returned as they are, numbers are written as decimal numbers. Bytes are read as UTF-8, so binary data that is not
 * valid text does not survive a round trip as a string.
 */
export class PlainText extends EncoderBase
{
	//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////
	// private static methods                                                                                           //
	//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////

	/**
	 * Parses an integer.
	 *
	 * @param s - String.
	 * @param bits - Number of bits the integer may have.
	 * @returns Returns the integer.
	 * @throws {@link FormatError}
	 * Thrown when the string is not an integer or the integer is out of range.
	 */
	private static _parseInteger(s: string, bits: number): bigint
	{
		const rval: bigint | undefined = _Text.tryParseInteger(s, bits);

		if(rval === undefined) { throw new FormatError(`'${s}' is not a ${bits}-bit integer.`); }
		return rval;
	}



	//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////
	// public constants                                                                                                 //
	//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////

	/** Default instance. */
	public static readonly DEFAULT: PlainText = new PlainText();



	//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////
	// [override] EncoderBase                                                                                           //
	//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////

	public override encode(data: Uint8Array): Uint8Array
	{
		return data;
	}


	public override decode(data: Uint8Array): Uint8Array
	{
		return data;
	}


	public override encodeString(value: string): string
	{
		return value;
	}


	public override encodeInt(value: number): string
	{
		if(value !== (value | 0)) { throw new RangeError("The value is not a 32-bit integer."); }
		return String(value);
	}


	public override encodeLong(value: bigint): string
	{
		if(value !== BigInt.asIntN(64, value)) { throw new RangeError("The value is not a 64-bit integer."); }
		return String(value);
	}


	public override encodeDouble(value: number): string
	{
		return _Text.formatNumber(value);
	}


	public override decodeToString(s: string): string
	{
		return s;
	}


	public override decodeToInt(s: string): number
	{
		return Number(PlainText._parseInteger(s, 32));
	}


	public override decodeToLong(s: string): bigint
	{
		return PlainText._parseInteger(s, 64);
	}


	public override decodeToDouble(s: string): number
	{
		const rval: number | undefined = _Text.tryParseNumber(_Text.trimNumber(s));

		if(rval === undefined) { throw new FormatError(`'${s}' is not a number.`); }
		return rval;
	}
}
