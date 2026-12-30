import { BaseN } from "./BaseN.js";
import { Base62 } from "./Base62.js";
import { Base64 } from "./Base64.js";
import type { Encoder } from "./Encoder.js";
import { EncoderBase } from "./EncoderBase.js";
import type { Encrypter } from "./Encrypter.js";
import { Hex } from "./Hex.js";
import { InvertedBase62 } from "./InvertedBase62.js";
import { PlainText } from "./PlainText.js";
import { SHA256 } from "./SHA256.js";
import { _Bytes } from "./_Bytes.js";



/**
 * This class implements the FunnelCake obfuscation algorithm.
 *
 * @remarks
 * FunnelCake combines the data with a key stream derived from a secret by XOR. It is simple, fast and easy to port to other
 * platforms, but it is not an encryption that withstands a determined attacker: the key stream is the same for every message
 * with the same secret, the data is not protected against modification, and the secret is not strengthened against guessing. Use
 * it to keep casual readers out of configuration files and similar data. For data that has to be protected, use {@link AESGCM}.
 *
 * @example
 * ```ts
 * FunnelCake.BASE62.encodeString("Hello");                 // 45aOwIE
 * new FunnelCake(Base62.DEFAULT, "secret").encodeString("Hello");
 * ```
 */
export class FunnelCake extends EncoderBase implements Encrypter
{
	//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////
	// private constants                                                                                                //
	//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////

	/** Seed string. */
	private static readonly _SEED: string = "ZDQwZGI1YmFhNDVlNTM5ZTRmM2JiYjU4ZGQ1OGNjZDJkZDNiMjJiNThlYTBmYjE4MjdlOWNkNGFhM2U3Zjk5NQ";

	/** Hash that generates the key stream. */
	private static readonly _HASH: SHA256 = new SHA256(new BaseN(92));



	//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////
	// private fields                                                                                                   //
	//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////

	/** Secret. */
	private readonly _secret: string;



	//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////
	// constructors                                                                                                     //
	//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////

	/**
	 * Creates a new instance of this class.
	 *
	 * @param encoder - Encoder that converts the obfuscated data to text.
	 * @param secret - Secret; a common default secret is used if it is omitted.
	 */
	public constructor(public readonly encoder: Encoder = PlainText.DEFAULT, secret: string = "hUZ6wwgC20Qy")
	{
		super();
		this._secret = secret;
	}



	//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////
	// public constants                                                                                                 //
	//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////

	/** Instance using Base64 encoding and the default secret. */
	public static readonly BASE64: FunnelCake = new FunnelCake(Base64.DEFAULT);

	/** Instance using Base62 encoding and the default secret. */
	public static readonly BASE62: FunnelCake = new FunnelCake(Base62.DEFAULT);

	/** Instance using inverted Base62 encoding and the default secret. */
	public static readonly INVERTED_BASE62: FunnelCake = new FunnelCake(InvertedBase62.DEFAULT);

	/** Instance using hexadecimal encoding and the default secret. */
	public static readonly HEX: FunnelCake = new FunnelCake(Hex.DEFAULT);

	/** Instance using plain text and the default secret. Only text that results in valid characters can be written. */
	public static readonly PLAINTEXT: FunnelCake = new FunnelCake(PlainText.DEFAULT);



	//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////
	// [override] EncoderBase                                                                                           //
	//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////

	public override encode(data: Uint8Array): Uint8Array
	{
		return this.encoder.encode(this.encrypt(data));
	}


	public override decode(data: Uint8Array): Uint8Array
	{
		return this.decrypt(this.encoder.decode(data));
	}


	/**
	 * Converts bytes to an encoded string.
	 *
	 * @param value - Bytes.
	 * @returns Returns the encoded string.
	 * @throws TypeError
	 * Thrown when the encoder is {@link PlainText} and the result contains bytes that are not valid characters. This happens for
	 * most text with non-ASCII characters; use another encoder for such text.
	 */
	public override encodeBytes(value: Uint8Array): string
	{
		const data: Uint8Array = this.encode(value);
		const rval: string = _Bytes.toText(data);

		if((this.encoder instanceof PlainText) && !_Bytes.equals(_Bytes.fromText(rval), data))
		{
			throw new TypeError("The obfuscated data cannot be written as plain text. Use another encoder, such as Base64.");
		}
		return rval;
	}



	//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////
	// [interface] Encrypter                                                                                            //
	//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////

	public encrypt(data: Uint8Array): Uint8Array
	{
		const rval: Uint8Array = new Uint8Array(data.length);
		let seed: string = FunnelCake._SEED;

		let pos: number = 0;
		while(pos < data.length)
		{
			seed = FunnelCake._HASH.hashString(this._secret + seed);
			for(let i: number = 0; (i < seed.length) && (pos < data.length); i++, pos++) { rval[pos] = ((data[pos] ?? 0) ^ seed.charCodeAt(i)); }
		}
		return rval;
	}


	public decrypt(data: Uint8Array): Uint8Array
	{
		return this.encrypt(data);
	}
}
