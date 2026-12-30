import { Gunzip, gzipSync } from "fflate";

import { Base64 } from "./Base64.js";
import { Base62 } from "./Base62.js";
import type { Encoder } from "./Encoder.js";
import { EncoderBase } from "./EncoderBase.js";
import { FormatError } from "./FormatError.js";
import { Hex } from "./Hex.js";
import { InvertedBase62 } from "./InvertedBase62.js";
import { PlainText } from "./PlainText.js";
import { _Bytes } from "./_Bytes.js";



/**
 * This class implements an encoder that compresses data with GZip.
 *
 * @remarks
 * The compressed data is converted to text by another encoder. With {@link PlainText}, {@link GZip.encode} returns the
 * compressed data itself, and strings are written in Base64.
 *
 * @example
 * ```ts
 * const s: string = GZip.BASE64.encodeString("Hello, hello, hello!");
 * const data: Uint8Array = GZip.compress(new Uint8Array(1000));
 * ```
 */
export class GZip extends EncoderBase
{
	//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////
	// private constants                                                                                                //
	//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////

	/** Size of the smallest GZip file: header, empty data and trailer. */
	private static readonly _MIN_SIZE: number = 20;

	/** CRC-32 of all bytes. */
	private static readonly _CRC_TABLE: Uint32Array = Uint32Array.from({ length: 256 }, (m, n) =>
	{
		let rval: number = n;
		for(let i: number = 0; i < 8; i++) { rval = ((rval >>> 1) ^ (((rval & 1) === 0) ? 0 : 0xedb88320)); }
		return rval;
	});



	//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////
	// constructors                                                                                                     //
	//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////

	/**
	 * Creates a new instance of this class.
	 *
	 * @param encoder - Encoder that converts compressed data to text.
	 */
	public constructor(public readonly encoder: Encoder = PlainText.DEFAULT)
	{
		super();
	}



	//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////
	// private static methods                                                                                           //
	//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////

	/**
	 * Checks decompressed data against the trailer of the compressed data.
	 *
	 * @param data - Decompressed data.
	 * @param trailer - Trailer; CRC-32 and size.
	 * @throws {@link FormatError}
	 * Thrown when the data does not match the trailer.
	 */
	private static _check(data: Uint8Array, trailer: Uint8Array): void
	{
		let crc: number = 0xffffffff;
		for(const i of data) { crc = ((crc >>> 8) ^ (GZip._CRC_TABLE[(crc ^ i) & 0xff] ?? 0)); }

		const view: DataView = _Bytes.toView(trailer);
		if((view.getUint32(0, true) !== ((~crc) >>> 0)) || (view.getUint32(4, true) !== (data.length >>> 0)))
		{
			throw new FormatError("The compressed data is damaged.");
		}
	}



	//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////
	// private properties                                                                                               //
	//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////

	/** Gets the encoder that is used for strings. */
	private get _textEncoder(): Encoder
	{
		return ((this.encoder instanceof PlainText) ? Base64.DEFAULT : this.encoder);
	}



	//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////
	// public constants                                                                                                 //
	//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////

	/** Instance using Base64 encoding. */
	public static readonly BASE64: GZip = new GZip(Base64.DEFAULT);

	/** Instance using Base62 encoding. */
	public static readonly BASE62: GZip = new GZip(Base62.DEFAULT);

	/** Instance using inverted Base62 encoding. */
	public static readonly INVERTED_BASE62: GZip = new GZip(InvertedBase62.DEFAULT);

	/** Instance using hexadecimal encoding. */
	public static readonly HEX: GZip = new GZip(Hex.DEFAULT);

	/** Instance that does not encode the compressed data. */
	public static readonly PLAINTEXT: GZip = new GZip(PlainText.DEFAULT);



	//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////
	// public static methods                                                                                            //
	//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////

	/**
	 * Compresses data.
	 *
	 * @param data - Data.
	 * @returns Returns the compressed data. The same data always has the same result, as no time is stored.
	 */
	public static compress(data: Uint8Array): Uint8Array
	{
		return gzipSync(data, { mtime: 0 });
	}


	/**
	 * Decompresses data.
	 *
	 * @param data - Compressed data.
	 * @returns Returns the decompressed data.
	 * @throws {@link FormatError}
	 * Thrown when the data is invalid.
	 */
	public static decompress(data: Uint8Array): Uint8Array
	{
		if(data.length === 0) { return data; }
		if(data.length < GZip._MIN_SIZE) { throw new FormatError("The data is not GZip data."); }

		// A file can consist of several parts that have been compressed separately.
		const parts: Uint8Array[] = [];
		let chunks: Uint8Array[] = [];
		const finish = (end: number): void =>
		{
			const part: Uint8Array = _Bytes.concat(...chunks);
			GZip._check(part, data.subarray(end - 8, end));

			parts.push(part);
			chunks = [];
		};

		const reader: Gunzip = new Gunzip(m => { chunks.push(m); });
		reader.onmember = finish;
		try
		{
			reader.push(data, true);
		}
		catch(ex)
		{
			if(ex instanceof FormatError) { throw ex; }
			throw new FormatError("The data is not valid GZip data.", { cause: ex });
		}
		finish(data.length);

		return ((parts.length === 1) ? (parts[0] ?? data) : _Bytes.concat(...parts));
	}



	//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////
	// [override] EncoderBase                                                                                           //
	//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////

	public override encode(data: Uint8Array): Uint8Array
	{
		return this.encoder.encode(GZip.compress(data));
	}


	public override decode(data: Uint8Array): Uint8Array
	{
		return GZip.decompress(this.encoder.decode(data));
	}


	public override encodeBytes(value: Uint8Array): string
	{
		return this._textEncoder.encodeBytes(GZip.compress(value));
	}


	public override decodeToBytes(s: string, length?: number): Uint8Array
	{
		const rval: Uint8Array = GZip.decompress(this._textEncoder.decodeToBytes(s));
		return ((length === undefined) ? rval : _Bytes.fit(rval, length));
	}
}
