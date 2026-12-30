import { Base64 } from "./Base64.js";
import { FormatError } from "./FormatError.js";
import type { PasswordHasher } from "./PasswordHasher.js";
import { _Bytes } from "./_Bytes.js";
import { _Kdf } from "./_Kdf.js";



/** Hash algorithms for PBKDF2. */
export type Pbkdf2Algorithm = "sha256" | "sha384" | "sha512";



/** Parameters for PBKDF2. */
export interface Pbkdf2Options
{
	/** Hash algorithm. The default is `sha256`. */
	readonly algorithm?: Pbkdf2Algorithm;

	/** Number of iterations. The default is 600,000 for SHA-256, and 210,000 for SHA-384 and SHA-512. */
	readonly iterations?: number;

	/** Salt size in bytes; at least 8. The default is 16. */
	readonly saltSize?: number;

	/** Hash size in bytes; at least 16. The default is 32. */
	readonly hashSize?: number;
}



/** This interface represents the contents of a password hash. */
interface _Pbkdf2Hash
{
	/** Hash algorithm. */
	readonly algorithm: Pbkdf2Algorithm;

	/** Number of iterations. */
	readonly iterations: number;

	/** Salt. */
	readonly salt: Uint8Array;

	/** Derived key. */
	readonly key: Uint8Array;
}



/**
 * This class hashes passwords with PBKDF2.
 *
 * @remarks
 * Hashes are written in the PHC string format `$pbkdf2-sha256$i=600000$salt$hash` with Base64 salt and hash. The default
 * parameters follow the OWASP recommendations. Hashing takes a noticeable time, in browsers about half a second or more.
 *
 * @example
 * ```ts
 * const hash: string = Pbkdf2.DEFAULT.hash("secret");
 * Pbkdf2.DEFAULT.verify("secret", hash);                   // true
 * ```
 */
export class Pbkdf2 implements PasswordHasher
{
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
	public constructor(options: Pbkdf2Options = {})
	{
		this.algorithm = (options.algorithm ?? "sha256");
		this.iterations = (options.iterations ?? ((this.algorithm === "sha256") ? 600_000 : 210_000));
		this.saltSize = (options.saltSize ?? 16);
		this.hashSize = (options.hashSize ?? 32);

		if(!["sha256", "sha384", "sha512"].includes(this.algorithm)) { throw new RangeError(`Unsupported hash algorithm ${this.algorithm}.`); }
		if((this.iterations < 1) || (this.iterations !== (this.iterations | 0))) { throw new RangeError("The number of iterations must be at least 1."); }
		if(!Number.isSafeInteger(this.saltSize) || (this.saltSize < 8)) { throw new RangeError("The salt must have at least 8 bytes."); }
		if(!Number.isSafeInteger(this.hashSize) || (this.hashSize < 16)) { throw new RangeError("The hash must have at least 16 bytes."); }
	}



	//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////
	// private static methods                                                                                           //
	//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////

	/**
	 * Parses a password hash.
	 *
	 * @param hash - Password hash.
	 * @returns Returns the contents, or `undefined` if the hash is not a valid PBKDF2 hash.
	 */
	private static _tryParse(hash: string): _Pbkdf2Hash | undefined
	{
		const parts: RegExpExecArray | null = /^\$pbkdf2-(sha256|sha384|sha512)\$i=(\d+)\$([^$]+)\$([^$]+)$/.exec(hash);
		if(parts === null) { return undefined; }

		const [, algorithm = "", count = "", salt = "", key = ""] = parts;
		const iterations: number = Number(count);
		if((iterations < 1) || (iterations !== (iterations | 0))) { return undefined; }

		try
		{
			const rval: _Pbkdf2Hash = {
				algorithm: algorithm as Pbkdf2Algorithm,
				iterations,
				salt: Base64.DEFAULT.decodeToBytes(salt),
				key: Base64.DEFAULT.decodeToBytes(key)
			};
			return (((rval.salt.length > 0) && (rval.key.length > 0)) ? rval : undefined);
		}
		catch(ex)
		{
			if(ex instanceof FormatError) { return undefined; }
			throw ex;
		}
	}



	//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////
	// public constants                                                                                                 //
	//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////

	/** Instance with default parameters. */
	public static readonly DEFAULT: Pbkdf2 = new Pbkdf2();



	//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////
	// public fields                                                                                                    //
	//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////

	/** Hash algorithm. */
	public readonly algorithm: Pbkdf2Algorithm;

	/** Number of iterations. */
	public readonly iterations: number;

	/** Salt size in bytes. */
	public readonly saltSize: number;

	/** Hash size in bytes. */
	public readonly hashSize: number;



	//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////
	// [interface] PasswordHasher                                                                                       //
	//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////

	public hash(password: string): string
	{
		const salt: Uint8Array = _Bytes.random(this.saltSize);
		const key: Uint8Array = _Kdf.pbkdf2(this.algorithm, _Bytes.fromText(password), salt, this.iterations, this.hashSize);

		return `$pbkdf2-${this.algorithm}$i=${this.iterations}$${Base64.DEFAULT.encodeBytes(salt)}$${Base64.DEFAULT.encodeBytes(key)}`;
	}


	public verify(password: string, hash: string): boolean
	{
		const h: _Pbkdf2Hash | undefined = Pbkdf2._tryParse(hash);
		if(h === undefined) { return false; }

		return _Bytes.equals(_Kdf.pbkdf2(h.algorithm, _Bytes.fromText(password), h.salt, h.iterations, h.key.length), h.key);
	}


	public needsRehash(hash: string): boolean
	{
		const h: _Pbkdf2Hash | undefined = Pbkdf2._tryParse(hash);
		if(h === undefined) { return true; }

		return ((h.algorithm !== this.algorithm) || (h.iterations < this.iterations) || (h.salt.length < this.saltSize) || (h.key.length < this.hashSize));
	}
}
