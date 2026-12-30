import { argon2d, argon2i, argon2id } from "@noble/hashes/argon2.js";

import { Argon2Type } from "./Argon2Type.js";
import { Base64 } from "./Base64.js";
import { FormatError } from "./FormatError.js";
import type { PasswordHasher } from "./PasswordHasher.js";
import { _Bytes } from "./_Bytes.js";



/** Parameters for Argon2. */
export interface Argon2Options
{
	/** Argon2 variant. The default is {@link Argon2Type.ARGON2ID}. */
	readonly type?: Argon2Type;

	/** Memory size in KiB; at least 8 times the parallelism, at most {@link Argon2.MAX_MEMORY}. The default is 19456. */
	readonly memory?: number;

	/** Number of iterations (passes over the memory). The default is 2. */
	readonly iterations?: number;

	/** Degree of parallelism (number of lanes); from 1 to 255. The default is 1. The lanes are computed one after another. */
	readonly parallelism?: number;

	/** Salt size in bytes; at least 8. The default is 16. */
	readonly saltSize?: number;

	/** Hash size in bytes; at least 16. The default is 32. */
	readonly hashSize?: number;

	/**
	 * Secret key (pepper) that is not stored with the hash. Hashes created with a secret can only be verified with the same
	 * secret.
	 */
	readonly secret?: Uint8Array;
}



/** This interface represents the contents of a password hash. */
interface _Argon2Hash
{
	/** Argon2 variant. */
	readonly type: Argon2Type;

	/** Memory size in KiB. */
	readonly memory: number;

	/** Number of iterations. */
	readonly iterations: number;

	/** Degree of parallelism. */
	readonly parallelism: number;

	/** Salt. */
	readonly salt: Uint8Array;

	/** Derived key. */
	readonly key: Uint8Array;
}



/**
 * This class hashes passwords with Argon2 (RFC 9106, version 1.3).
 *
 * @remarks
 * Hashes are written in the PHC string format `$argon2id$v=19$m=19456,t=2,p=1$salt$hash` with Base64 salt and hash, as used by
 * the reference implementation and most other libraries. The default parameters follow the OWASP recommendations: Argon2id with
 * 19 MiB memory, 2 iterations, 1 lane, a 16 byte salt and a 32 byte hash.
 *
 * @example
 * ```ts
 * const hash: string = Argon2.DEFAULT.hash("secret");
 * Argon2.DEFAULT.verify("secret", hash);                   // true
 * ```
 */
export class Argon2 implements PasswordHasher
{
	//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////
	// private constants                                                                                                //
	//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////

	/** Algorithms by variant. */
	private static readonly _ALGORITHMS = { [Argon2Type.ARGON2D]: argon2d, [Argon2Type.ARGON2I]: argon2i, [Argon2Type.ARGON2ID]: argon2id };



	//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////
	// private fields                                                                                                   //
	//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////

	/** Secret key. */
	private readonly _secret: Uint8Array;



	//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////
	// constructors                                                                                                     //
	//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////

	/**
	 * Creates a new instance of this class.
	 *
	 * @param options - Parameters.
	 * @throws RangeError
	 * Thrown when a parameter is invalid.
	 */
	public constructor(options: Argon2Options = {})
	{
		this.type = (options.type ?? Argon2Type.ARGON2ID);
		this.memory = (options.memory ?? 19456);
		this.iterations = (options.iterations ?? 2);
		this.parallelism = (options.parallelism ?? 1);
		this.saltSize = (options.saltSize ?? 16);
		this.hashSize = (options.hashSize ?? 32);
		this._secret = (options.secret ?? new Uint8Array()).slice();

		if(!Object.values(Argon2Type).includes(this.type)) { throw new RangeError("Unknown Argon2 variant."); }
		if(!Argon2._isValid(this))
		{
			throw new RangeError(`The parallelism must be between 1 and 255, the memory between 8 times the parallelism and ${Argon2.MAX_MEMORY} KiB, ` +
				"and there must be at least 1 iteration.");
		}
		if(!Number.isSafeInteger(this.saltSize) || (this.saltSize < 8)) { throw new RangeError("The salt must have at least 8 bytes."); }
		if(!Number.isSafeInteger(this.hashSize) || (this.hashSize < 16)) { throw new RangeError("The hash must have at least 16 bytes."); }
	}



	//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////
	// private static methods                                                                                           //
	//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////

	/**
	 * Returns if parameters are valid.
	 *
	 * @param p - Parameters.
	 * @returns Returns `true` if the parameters are valid, otherwise returns `false`.
	 */
	private static _isValid(p: { memory: number, iterations: number, parallelism: number }): boolean
	{
		return ([p.memory, p.iterations, p.parallelism].every(m => (m === (m | 0))) &&
			(p.parallelism >= 1) && (p.parallelism <= 255) && (p.memory >= (8 * p.parallelism)) && (p.memory <= Argon2.MAX_MEMORY) && (p.iterations >= 1));
	}


	/**
	 * Parses a password hash.
	 *
	 * @param hash - Password hash.
	 * @returns Returns the contents, or `undefined` if the hash is not a valid Argon2 hash.
	 */
	private static _tryParse(hash: string): _Argon2Hash | undefined
	{
		const parts: RegExpExecArray | null = /^\$(argon2id|argon2i|argon2d)\$v=19\$m=(\d+),t=(\d+),p=(\d+)\$([^$]+)\$([^$]+)$/.exec(hash);
		if(parts === null) { return undefined; }

		const [, type = "", memory, iterations, parallelism, salt = "", key = ""] = parts;
		try
		{
			const rval: _Argon2Hash = {
				type: type as Argon2Type,
				memory: Number(memory),
				iterations: Number(iterations),
				parallelism: Number(parallelism),
				salt: Base64.DEFAULT.decodeToBytes(salt),
				key: Base64.DEFAULT.decodeToBytes(key)
			};
			return ((Argon2._isValid(rval) && (rval.salt.length >= 8) && (rval.key.length >= 4)) ? rval : undefined);
		}
		catch(ex)
		{
			if(ex instanceof FormatError) { return undefined; }
			throw ex;
		}
	}



	//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////
	// private methods                                                                                                  //
	//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////

	/**
	 * Computes a key with the secret of this instance.
	 *
	 * @param p - Parameters.
	 * @param password - Password.
	 * @param salt - Salt.
	 * @param size - Key size in bytes.
	 * @param associatedData - Associated data.
	 * @returns Returns the key.
	 */
	private _compute(p: { type: Argon2Type, memory: number, iterations: number, parallelism: number }, password: Uint8Array, salt: Uint8Array, size: number,
		associatedData: Uint8Array = new Uint8Array()): Uint8Array
	{
		return Argon2._ALGORITHMS[p.type](password, salt, {
			m: p.memory,
			t: p.iterations,
			p: p.parallelism,
			dkLen: size,
			key: this._secret,
			personalization: associatedData,
			maxmem: (2 ** 32) - 1
		});
	}



	//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////
	// public constants                                                                                                 //
	//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////

	/** Maximum memory size in KiB (just below 4 GiB). */
	public static readonly MAX_MEMORY: number = (4 * 1024 * 1024) - 1;

	/** Instance with default parameters. */
	public static readonly DEFAULT: Argon2 = new Argon2();



	//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////
	// public fields                                                                                                    //
	//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////

	/** Argon2 variant. */
	public readonly type: Argon2Type;

	/** Memory size in KiB. */
	public readonly memory: number;

	/** Number of iterations. */
	public readonly iterations: number;

	/** Degree of parallelism. */
	public readonly parallelism: number;

	/** Salt size in bytes. */
	public readonly saltSize: number;

	/** Hash size in bytes. */
	public readonly hashSize: number;



	//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////
	// public methods                                                                                                   //
	//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////

	/**
	 * Derives a key from a password with the parameters and secret of this instance.
	 *
	 * @param password - Password.
	 * @param salt - Salt; at least 8 bytes.
	 * @param associatedData - Associated data.
	 * @returns Returns a key of {@link Argon2.hashSize} bytes.
	 * @throws RangeError
	 * Thrown when the salt is too short.
	 */
	public deriveKey(password: Uint8Array, salt: Uint8Array, associatedData: Uint8Array = new Uint8Array()): Uint8Array
	{
		if(salt.length < 8) { throw new RangeError("The salt must have at least 8 bytes."); }
		return this._compute(this, password, salt, this.hashSize, associatedData);
	}



	//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////
	// [interface] PasswordHasher                                                                                       //
	//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////

	public hash(password: string): string
	{
		const salt: Uint8Array = _Bytes.random(this.saltSize);
		const key: Uint8Array = this._compute(this, _Bytes.fromText(password), salt, this.hashSize);

		return `$${this.type}$v=19$m=${this.memory},t=${this.iterations},p=${this.parallelism}` +
			`$${Base64.DEFAULT.encodeBytes(salt)}$${Base64.DEFAULT.encodeBytes(key)}`;
	}


	public verify(password: string, hash: string): boolean
	{
		const h: _Argon2Hash | undefined = Argon2._tryParse(hash);
		if(h === undefined) { return false; }

		return _Bytes.equals(this._compute(h, _Bytes.fromText(password), h.salt, h.key.length), h.key);
	}


	public needsRehash(hash: string): boolean
	{
		const h: _Argon2Hash | undefined = Argon2._tryParse(hash);
		if(h === undefined) { return true; }

		return ((h.type !== this.type) || (h.memory < this.memory) || (h.iterations < this.iterations) || (h.parallelism !== this.parallelism) ||
			(h.salt.length < this.saltSize) || (h.key.length < this.hashSize));
	}
}
