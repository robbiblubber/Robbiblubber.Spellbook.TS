import { sha256 } from "@noble/hashes/sha2.js";

import { Base62 } from "./Base62.js";
import { Base64 } from "./Base64.js";
import { HashBase } from "./HashBase.js";
import { Hex } from "./Hex.js";
import { InvertedBase62 } from "./InvertedBase62.js";



/**
 * This class implements the SHA-256 hash algorithm.
 *
 * @remarks
 * Hashes are too fast for storing passwords; use {@link Argon2} or {@link Pbkdf2} for passwords.
 *
 * @example
 * ```ts
 * SHA256.HEX.hashString("abc");                            // ba7816bf8f01cfea…
 * SHA256.BASE62.verify("abc", hash);
 * ```
 */
export class SHA256 extends HashBase
{
	//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////
	// public constants                                                                                                 //
	//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////

	/** Instance using Base64 encoding. */
	public static readonly BASE64: SHA256 = new SHA256(Base64.DEFAULT);

	/** Instance using Base62 encoding. */
	public static readonly BASE62: SHA256 = new SHA256(Base62.DEFAULT);

	/** Instance using inverted Base62 encoding. */
	public static readonly INVERTED_BASE62: SHA256 = new SHA256(InvertedBase62.DEFAULT);

	/** Instance using hexadecimal encoding. */
	public static readonly HEX: SHA256 = new SHA256(Hex.DEFAULT);



	//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////
	// [override] HashBase                                                                                              //
	//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////

	public override hash(data: Uint8Array): Uint8Array
	{
		return sha256(data);
	}
}
