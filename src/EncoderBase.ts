import type { Encoder } from "./Encoder.js";
import { _Bytes } from "./_Bytes.js";



/**
 * This class provides a base implementation for encoders.
 *
 * @example
 * ```ts
 * class Inverter extends EncoderBase
 * {
 *     public override encode(data: Uint8Array): Uint8Array
 *     {
 *         return Base64.DEFAULT.encode(data.map(m => m ^ 0xff));
 *     }
 *
 *     public override decode(data: Uint8Array): Uint8Array
 *     {
 *         return Base64.DEFAULT.decode(data).map(m => m ^ 0xff);
 *     }
 * }
 * ```
 */
export abstract class EncoderBase implements Encoder
{
	//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////
	// [interface] Encoder                                                                                              //
	//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////

	public abstract encode(data: Uint8Array): Uint8Array;


	public abstract decode(data: Uint8Array): Uint8Array;


	public encodeBytes(value: Uint8Array): string
	{
		return _Bytes.toText(this.encode(value));
	}


	public encodeString(value: string): string
	{
		return this.encodeBytes(_Bytes.fromText(value));
	}


	public encodeInt(value: number): string
	{
		return this.encodeBytes(_Bytes.fromInt(value));
	}


	public encodeLong(value: bigint): string
	{
		return this.encodeBytes(_Bytes.fromLong(value));
	}


	public encodeDouble(value: number): string
	{
		return this.encodeBytes(_Bytes.fromDouble(value));
	}


	public decodeToBytes(s: string, length?: number): Uint8Array
	{
		const rval: Uint8Array = this.decode(_Bytes.fromText(s));
		return ((length === undefined) ? rval : _Bytes.fit(rval, length));
	}


	public decodeToString(s: string): string
	{
		return _Bytes.toText(this.decodeToBytes(s));
	}


	public decodeToInt(s: string): number
	{
		return _Bytes.toView(this.decodeToBytes(s, 4)).getInt32(0, true);
	}


	public decodeToLong(s: string): bigint
	{
		return _Bytes.toView(this.decodeToBytes(s, 8)).getBigInt64(0, true);
	}


	public decodeToDouble(s: string): number
	{
		return _Bytes.toView(this.decodeToBytes(s, 8)).getFloat64(0, true);
	}
}
