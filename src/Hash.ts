import type { Encoder } from "./Encoder.js";



/**
 * Classes that provide hash algorithms implement this interface.
 *
 * @remarks
 * Classes usually derive from {@link HashBase}, which only leaves {@link Hash.hash} to be implemented.
 */
export interface Hash
{
	/** Gets the encoder that converts hashes to strings. */
	readonly encoder: Encoder;


	/**
	 * Hashes data.
	 *
	 * @param data - Data.
	 * @returns Returns the hash.
	 */
	hash(data: Uint8Array): Uint8Array;


	/**
	 * Hashes bytes.
	 *
	 * @param value - Bytes.
	 * @returns Returns the encoded hash.
	 */
	hashBytes(value: Uint8Array): string;


	/**
	 * Hashes a string.
	 *
	 * @param value - String; it is converted to UTF-8.
	 * @returns Returns the encoded hash.
	 */
	hashString(value: string): string;


	/**
	 * Hashes an integer.
	 *
	 * @param value - 32-bit integer.
	 * @returns Returns the encoded hash.
	 * @throws RangeError
	 * Thrown when the value is not a 32-bit integer.
	 */
	hashInt(value: number): string;


	/**
	 * Hashes a long integer.
	 *
	 * @param value - 64-bit integer.
	 * @returns Returns the encoded hash.
	 * @throws RangeError
	 * Thrown when the value is not a 64-bit integer.
	 */
	hashLong(value: bigint): string;


	/**
	 * Hashes a floating point number.
	 *
	 * @param value - Number.
	 * @returns Returns the encoded hash.
	 */
	hashDouble(value: number): string;


	/**
	 * Returns if a string has a hash.
	 *
	 * @remarks
	 * The comparison takes the same time for all strings of the same length, so it does not reveal how much of a hash matches.
	 *
	 * @param value - String.
	 * @param hash - Encoded hash.
	 * @returns Returns `true` if the hash of the string equals the hash, otherwise returns `false`.
	 */
	verify(value: string, hash: string): boolean;
}
