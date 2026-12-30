import { pbkdf2 } from "@noble/hashes/pbkdf2.js";
import { sha256, sha384, sha512 } from "@noble/hashes/sha2.js";

import type { Pbkdf2Algorithm } from "./Pbkdf2.js";



/** This interface contains what is used of the module `node:crypto`. */
interface _NodeCrypto
{
	/** Derives a key with PBKDF2. */
	pbkdf2Sync(password: Uint8Array, salt: Uint8Array, iterations: number, size: number, algorithm: string): Uint8Array;
}



/** This class derives keys from passwords. */
export class _Kdf
{
	//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////
	// private constants                                                                                                //
	//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////

	/** Hash functions by algorithm. */
	private static readonly _HASHES = { sha256, sha384, sha512 };

	/** Implementation of Node.js, which is several times faster; `undefined` in browsers. */
	private static readonly _NODE: _NodeCrypto | undefined = _Kdf._getNodeCrypto();



	//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////
	// private static methods                                                                                           //
	//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////

	/**
	 * Gets the crypto module of Node.js without importing it, as browsers cannot load it.
	 *
	 * @returns Returns the module, or `undefined` in browsers.
	 */
	private static _getNodeCrypto(): _NodeCrypto | undefined
	{
		const host = globalThis as unknown as { process?: { getBuiltinModule?: (name: string) => unknown } };
		return (host.process?.getBuiltinModule?.("node:crypto") as _NodeCrypto | undefined);
	}



	//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////
	// public static methods                                                                                            //
	//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////

	/**
	 * Derives a key with PBKDF2.
	 *
	 * @param algorithm - Hash algorithm.
	 * @param password - Password.
	 * @param salt - Salt.
	 * @param iterations - Number of iterations.
	 * @param size - Key size in bytes.
	 * @returns Returns the key.
	 */
	public static pbkdf2(algorithm: Pbkdf2Algorithm, password: Uint8Array, salt: Uint8Array, iterations: number, size: number): Uint8Array
	{
		if(_Kdf._NODE !== undefined) { return new Uint8Array(_Kdf._NODE.pbkdf2Sync(password, salt, iterations, size, algorithm)); }
		return pbkdf2(_Kdf._HASHES[algorithm], password, salt, { c: iterations, dkLen: size });
	}
}
