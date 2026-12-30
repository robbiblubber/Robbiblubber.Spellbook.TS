import { gcm } from "@noble/ciphers/aes.js";
import { bytesToHex } from "@noble/hashes/utils.js";

import { Base64 } from "./Base64.js";
import { CryptoError } from "./CryptoError.js";
import type { Encoder } from "./Encoder.js";
import { EncoderBase } from "./EncoderBase.js";
import type { Encrypter } from "./Encrypter.js";
import { PlainText } from "./PlainText.js";
import { _Bytes } from "./_Bytes.js";
import { _Kdf } from "./_Kdf.js";



/**
 * This class encrypts data with AES-GCM.
 *
 * @remarks
 * Every message gets a random nonce, so the same data never results in the same output, and an authentication tag, so modified
 * data or a wrong key is detected on decryption. The key is either given directly (16, 24 or 32 bytes) or derived from a password
 * with PBKDF2-SHA256 and a random salt.
 *
 * Binary format, all integers big-endian:
 *
 * - Key: `0x01 | nonce (12) | ciphertext | tag (16)`.
 *
 * - Password: `0x02 | iterations (4) | salt (16) | nonce (12) | ciphertext | tag (16)`; the key is
 *   PBKDF2-SHA256(UTF-8 password, salt, iterations, 32 bytes).
 *
 * The bytes before the nonce are passed to AES-GCM as associated data. The format can be read with any AES-GCM implementation.
 *
 * @example
 * ```ts
 * const c: AESGCM = new AESGCM("secret");
 * const s: string = c.encodeString("Hello");
 * c.decodeToString(s);                                     // Hello
 * ```
 */
export class AESGCM extends EncoderBase implements Encrypter
{
	//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////
	// private constants                                                                                                //
	//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////

	/** Format identifier for data encrypted with a key. */
	private static readonly _FORMAT_KEY: number = 1;

	/** Format identifier for data encrypted with a password. */
	private static readonly _FORMAT_PASSWORD: number = 2;

	/** Header size for data encrypted with a password. */
	private static readonly _PASSWORD_HEADER_SIZE: number = 21;

	/** Nonce size in bytes. */
	private static readonly _NONCE_SIZE: number = 12;

	/** Tag size in bytes. */
	private static readonly _TAG_SIZE: number = 16;

	/** Maximum number of derived keys that are kept. */
	private static readonly _MAX_CACHED_KEYS: number = 32;



	//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////
	// private fields                                                                                                   //
	//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////

	/** Key, or password as UTF-8. */
	private readonly _secret: Uint8Array;

	/** Header written before the nonce. */
	private readonly _header: Uint8Array;

	/** Keys derived from the password, by header. */
	private readonly _keys: Map<string, Uint8Array> = new Map();



	//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////
	// constructors                                                                                                     //
	//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////

	/**
	 * Creates a new instance of this class.
	 *
	 * @remarks
	 * With a password, the key is derived when it is needed for the first time, which takes a noticeable time. All data
	 * encrypted by this instance uses the same salt. Data with other salts is decrypted as well.
	 *
	 * @param key - Key of 16, 24 or 32 bytes, or password. Use {@link AESGCM.generateKey} to create a key.
	 * @param encoder - Encoder that converts encrypted data to text.
	 * @param iterations - Number of PBKDF2 iterations for a password; from 1 to {@link AESGCM.MAX_ITERATIONS}.
	 * @throws RangeError
	 * Thrown when the key size or the number of iterations is invalid.
	 * @throws TypeError
	 * Thrown when the encoder is {@link PlainText}, which cannot represent encrypted data.
	 */
	public constructor(key: Uint8Array | string, public readonly encoder: Encoder = Base64.DEFAULT, iterations: number = AESGCM.DEFAULT_ITERATIONS)
	{
		super();
		if(encoder instanceof PlainText) { throw new TypeError("Encrypted data cannot be written as plain text."); }

		if(typeof key === "string")
		{
			if(!AESGCM._isValidCount(iterations)) { throw new RangeError(`The number of iterations must be between 1 and ${AESGCM.MAX_ITERATIONS}.`); }

			this.iterations = iterations;
			this._secret = _Bytes.fromText(key);
			this._header = _Bytes.concat(Uint8Array.of(AESGCM._FORMAT_PASSWORD, 0, 0, 0, 0), _Bytes.random(AESGCM._PASSWORD_HEADER_SIZE - 5));
			_Bytes.toView(this._header).setInt32(1, iterations);
		}
		else
		{
			AESGCM._checkKeySize(key.length);

			this.iterations = 0;
			this._secret = key.slice();
			this._header = Uint8Array.of(AESGCM._FORMAT_KEY);
		}
	}



	//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////
	// private static methods                                                                                           //
	//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////

	/**
	 * Checks a key size.
	 *
	 * @param size - Key size in bytes.
	 * @throws RangeError
	 * Thrown when the key size is invalid.
	 */
	private static _checkKeySize(size: number): void
	{
		if(![16, 24, 32].includes(size)) { throw new RangeError("The key must have 16, 24 or 32 bytes."); }
	}


	/**
	 * Returns if a number of iterations is valid.
	 *
	 * @param iterations - Number of iterations.
	 * @returns Returns `true` if the number is valid, otherwise returns `false`.
	 */
	private static _isValidCount(iterations: number): boolean
	{
		return (Number.isInteger(iterations) && (iterations >= 1) && (iterations <= AESGCM.MAX_ITERATIONS));
	}



	//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////
	// private methods                                                                                                  //
	//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////

	/**
	 * Gets the key for a header.
	 *
	 * @param header - Header.
	 * @returns Returns the key.
	 * @throws {@link CryptoError}
	 * Thrown when the header is invalid.
	 */
	private _getKey(header: Uint8Array): Uint8Array
	{
		if(header[0] === AESGCM._FORMAT_KEY) { return this._secret; }

		const id: string = bytesToHex(header);
		let rval: Uint8Array | undefined = this._keys.get(id);
		if(rval === undefined)
		{
			const iterations: number = _Bytes.toView(header).getInt32(1);
			if(!AESGCM._isValidCount(iterations)) { throw new CryptoError("The data is invalid."); }

			rval = _Kdf.pbkdf2("sha256", this._secret, header.slice(5), iterations, 32);

			if(this._keys.size >= AESGCM._MAX_CACHED_KEYS) { this._keys.clear(); }
			this._keys.set(id, rval);
		}
		return rval;
	}



	//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////
	// public constants                                                                                                 //
	//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////

	/** Default number of PBKDF2 iterations for passwords (OWASP recommendation). */
	public static readonly DEFAULT_ITERATIONS: number = 600_000;

	/** Maximum number of PBKDF2 iterations accepted when decrypting. */
	public static readonly MAX_ITERATIONS: number = 10_000_000;



	//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////
	// public fields                                                                                                    //
	//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////

	/** Number of PBKDF2 iterations; 0 if the instance uses a key. */
	public readonly iterations: number;



	//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////
	// public static methods                                                                                            //
	//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////

	/**
	 * Generates a random key.
	 *
	 * @param size - Key size in bytes; 16, 24 or 32.
	 * @returns Returns the key.
	 * @throws RangeError
	 * Thrown when the key size is invalid.
	 */
	public static generateKey(size: number = 32): Uint8Array
	{
		AESGCM._checkKeySize(size);
		return _Bytes.random(size);
	}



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



	//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////
	// [interface] Encrypter                                                                                            //
	//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////

	public encrypt(data: Uint8Array): Uint8Array
	{
		const nonce: Uint8Array = _Bytes.random(AESGCM._NONCE_SIZE);
		return _Bytes.concat(this._header, nonce, gcm(this._getKey(this._header), nonce, this._header).encrypt(data));
	}


	public decrypt(data: Uint8Array): Uint8Array
	{
		const size: number = this._header.length;
		if((data[0] !== this._header[0]) || (data.length < (size + AESGCM._NONCE_SIZE + AESGCM._TAG_SIZE)))
		{
			throw new CryptoError(`The data is invalid or has not been encrypted with a ${(this.iterations === 0) ? "key" : "password"}.`);
		}

		const header: Uint8Array = data.slice(0, size);
		const key: Uint8Array = this._getKey(header);
		try
		{
			return gcm(key, data.slice(size, size + AESGCM._NONCE_SIZE), header).decrypt(data.subarray(size + AESGCM._NONCE_SIZE));
		}
		catch(ex) { throw new CryptoError("The data has been modified, or the key or password is wrong.", { cause: ex }); }
	}
}
