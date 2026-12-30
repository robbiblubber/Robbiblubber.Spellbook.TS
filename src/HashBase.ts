import { BaseN } from "./BaseN.js";
import type { Encoder } from "./Encoder.js";
import type { Hash } from "./Hash.js";
import { Hex } from "./Hex.js";
import { PlainText } from "./PlainText.js";
import { _Bytes } from "./_Bytes.js";



/** This class provides a base implementation for hash algorithms. */
export abstract class HashBase implements Hash
{
	//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////
	// constructors                                                                                                     //
	//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////

	/**
	 * Creates a new instance of this class.
	 *
	 * @param encoder - Encoder that converts hashes to strings.
	 * @throws TypeError
	 * Thrown when the encoder is {@link PlainText}, which cannot represent hashes.
	 */
	public constructor(public readonly encoder: Encoder = Hex.DEFAULT)
	{
		if(encoder instanceof PlainText) { throw new TypeError("Plain text cannot represent hashes."); }
	}



	//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////
	// public methods                                                                                                   //
	//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////

	/**
	 * Converts a hash to a string.
	 *
	 * @param hash - Hash.
	 * @returns Returns the encoded hash.
	 * @internal
	 */
	public _encode(hash: Uint8Array): string
	{
		// These encoders write hashes as numbers without leading zero digits, as in .NET.
		return ((this.encoder instanceof BaseN) ? this.encoder.encodeNumber(hash) : this.encoder.encodeBytes(hash));
	}



	//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////
	// [interface] Hash                                                                                                 //
	//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////

	public abstract hash(data: Uint8Array): Uint8Array;


	public hashBytes(value: Uint8Array): string
	{
		return this._encode(this.hash(value));
	}


	public hashString(value: string): string
	{
		return this.hashBytes(_Bytes.fromText(value));
	}


	public hashInt(value: number): string
	{
		return this.hashBytes(_Bytes.fromInt(value));
	}


	public hashLong(value: bigint): string
	{
		return this.hashBytes(_Bytes.fromLong(value));
	}


	public hashDouble(value: number): string
	{
		return this.hashBytes(_Bytes.fromDouble(value));
	}


	public verify(value: string, hash: string): boolean
	{
		return _Bytes.equals(_Bytes.fromText(this.hashString(value)), _Bytes.fromText(hash));
	}
}
