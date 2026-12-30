import { FormatError } from "./FormatError.js";



/** This class provides helpers for binary data. */
export class _Bytes
{
	//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////
	// private constants                                                                                                //
	//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////

	/** Encoder for UTF-8. */
	private static readonly _ENCODER: TextEncoder = new TextEncoder();

	/** Decoder for UTF-8 that keeps a byte order mark. */
	private static readonly _DECODER: TextDecoder = new TextDecoder("utf-8", { ignoreBOM: true });



	//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////
	// public static methods                                                                                            //
	//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////

	/**
	 * Converts text to UTF-8.
	 *
	 * @param s - Text.
	 * @returns Returns the bytes.
	 */
	public static fromText(s: string): Uint8Array
	{
		return _Bytes._ENCODER.encode(s);
	}


	/**
	 * Converts UTF-8 to text.
	 *
	 * @param data - Bytes; invalid bytes result in the character U+FFFD.
	 * @returns Returns the text.
	 */
	public static toText(data: Uint8Array): string
	{
		return _Bytes._DECODER.decode(data);
	}


	/**
	 * Converts an integer to bytes.
	 *
	 * @param value - Value.
	 * @returns Returns 4 bytes in little-endian order.
	 * @throws RangeError
	 * Thrown when the value is not a 32-bit integer.
	 */
	public static fromInt(value: number): Uint8Array
	{
		if(value !== (value | 0)) { throw new RangeError("The value is not a 32-bit integer."); }

		const rval: Uint8Array = new Uint8Array(4);
		new DataView(rval.buffer).setInt32(0, value, true);
		return rval;
	}


	/**
	 * Converts a long integer to bytes.
	 *
	 * @param value - Value.
	 * @returns Returns 8 bytes in little-endian order.
	 * @throws RangeError
	 * Thrown when the value is not a 64-bit integer.
	 */
	public static fromLong(value: bigint): Uint8Array
	{
		if(value !== BigInt.asIntN(64, value)) { throw new RangeError("The value is not a 64-bit integer."); }

		const rval: Uint8Array = new Uint8Array(8);
		new DataView(rval.buffer).setBigInt64(0, value, true);
		return rval;
	}


	/**
	 * Converts a floating point number to bytes.
	 *
	 * @param value - Value.
	 * @returns Returns 8 bytes in little-endian order.
	 */
	public static fromDouble(value: number): Uint8Array
	{
		const rval: Uint8Array = new Uint8Array(8);
		new DataView(rval.buffer).setFloat64(0, value, true);
		return rval;
	}


	/**
	 * Gets a view for reading numbers.
	 *
	 * @param data - Bytes.
	 * @returns Returns the view.
	 */
	public static toView(data: Uint8Array): DataView
	{
		return new DataView(data.buffer, data.byteOffset, data.byteLength);
	}


	/**
	 * Fits data into an array of a fixed length.
	 *
	 * @param data - Data.
	 * @param length - Array length.
	 * @returns Returns the data aligned to the end of an array of the given length.
	 * @throws {@link FormatError}
	 * Thrown when the data is longer than the array and does not start with zeros.
	 */
	public static fit(data: Uint8Array, length: number): Uint8Array
	{
		const extra: number = data.length - length;
		if(extra === 0) { return data; }

		if(extra > 0)
		{
			if(data.subarray(0, extra).some(m => m !== 0)) { throw new FormatError(`The decoded value is longer than ${length} bytes.`); }
			return data.slice(extra);
		}

		const rval: Uint8Array = new Uint8Array(length);
		rval.set(data, -extra);
		return rval;
	}


	/**
	 * Joins data.
	 *
	 * @param parts - Parts.
	 * @returns Returns the joined data.
	 */
	public static concat(...parts: Uint8Array[]): Uint8Array
	{
		const rval: Uint8Array = new Uint8Array(parts.reduce((m, n) => m + n.length, 0));

		let pos: number = 0;
		for(const i of parts)
		{
			rval.set(i, pos);
			pos += i.length;
		}
		return rval;
	}


	/**
	 * Returns if data is equal.
	 *
	 * @remarks
	 * The comparison takes the same time for all data of the same length, so it does not reveal how much of it matches.
	 *
	 * @param a - Data.
	 * @param b - Data to compare with.
	 * @returns Returns `true` if the data is equal, otherwise returns `false`.
	 */
	public static equals(a: Uint8Array, b: Uint8Array): boolean
	{
		if(a.length !== b.length) { return false; }

		let diff: number = 0;
		for(let i: number = 0; i < a.length; i++) { diff |= ((a[i] ?? 0) ^ (b[i] ?? 0)); }

		return (diff === 0);
	}


	/**
	 * Gets random data.
	 *
	 * @param length - Number of bytes.
	 * @returns Returns cryptographically secure random bytes.
	 */
	public static random(length: number): Uint8Array
	{
		return crypto.getRandomValues(new Uint8Array(length));
	}
}
