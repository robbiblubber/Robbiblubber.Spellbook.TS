/**
 * Classes that provide encoding and decoding implement this interface.
 *
 * @remarks
 * Text is converted to and from UTF-8. Classes usually derive from {@link EncoderBase}, which only leaves
 * {@link Encoder.encode} and {@link Encoder.decode} to be implemented.
 */
export interface Encoder
{
	/**
	 * Encodes data.
	 *
	 * @param data - Data.
	 * @returns Returns the encoded data.
	 */
	encode(data: Uint8Array): Uint8Array;


	/**
	 * Decodes data.
	 *
	 * @param data - Encoded data.
	 * @returns Returns the decoded data.
	 * @throws {@link FormatError}
	 * Thrown when the data is invalid.
	 */
	decode(data: Uint8Array): Uint8Array;


	/**
	 * Converts bytes to an encoded string.
	 *
	 * @param value - Bytes.
	 * @returns Returns the encoded string.
	 */
	encodeBytes(value: Uint8Array): string;


	/**
	 * Converts a string to an encoded string.
	 *
	 * @param value - String.
	 * @returns Returns the encoded string.
	 */
	encodeString(value: string): string;


	/**
	 * Converts an integer to an encoded string.
	 *
	 * @param value - 32-bit integer.
	 * @returns Returns the encoded string.
	 * @throws RangeError
	 * Thrown when the value is not a 32-bit integer.
	 */
	encodeInt(value: number): string;


	/**
	 * Converts a long integer to an encoded string.
	 *
	 * @param value - 64-bit integer.
	 * @returns Returns the encoded string.
	 * @throws RangeError
	 * Thrown when the value is not a 64-bit integer.
	 */
	encodeLong(value: bigint): string;


	/**
	 * Converts a floating point number to an encoded string.
	 *
	 * @param value - Number.
	 * @returns Returns the encoded string.
	 */
	encodeDouble(value: number): string;


	/**
	 * Converts an encoded string to bytes.
	 *
	 * @param s - Encoded string.
	 * @param length - Length of the result; the decoded bytes are aligned to its end. If omitted, the result has the length of
	 * the decoded data.
	 * @returns Returns the decoded bytes.
	 * @throws {@link FormatError}
	 * Thrown when the string is invalid or the decoded data is longer than the given length.
	 */
	decodeToBytes(s: string, length?: number): Uint8Array;


	/**
	 * Converts an encoded string to a string.
	 *
	 * @param s - Encoded string.
	 * @returns Returns the decoded string.
	 * @throws {@link FormatError}
	 * Thrown when the string is invalid.
	 */
	decodeToString(s: string): string;


	/**
	 * Converts an encoded string to an integer.
	 *
	 * @param s - Encoded string.
	 * @returns Returns the decoded 32-bit integer.
	 * @throws {@link FormatError}
	 * Thrown when the string is invalid.
	 */
	decodeToInt(s: string): number;


	/**
	 * Converts an encoded string to a long integer.
	 *
	 * @param s - Encoded string.
	 * @returns Returns the decoded 64-bit integer.
	 * @throws {@link FormatError}
	 * Thrown when the string is invalid.
	 */
	decodeToLong(s: string): bigint;


	/**
	 * Converts an encoded string to a floating point number.
	 *
	 * @param s - Encoded string.
	 * @returns Returns the decoded number.
	 * @throws {@link FormatError}
	 * Thrown when the string is invalid.
	 */
	decodeToDouble(s: string): number;
}
