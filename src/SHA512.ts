import { sha512 } from "@noble/hashes/sha2.js";

import { Base62 } from "./Base62.js";
import { Base64 } from "./Base64.js";
import { HashBase } from "./HashBase.js";
import { Hex } from "./Hex.js";
import { InvertedBase62 } from "./InvertedBase62.js";



/**
 * This class implements the SHA-512 hash algorithm.
 *
 * @remarks
 * Hashes are too fast for storing passwords; use {@link Argon2} or {@link Pbkdf2} for passwords.
 */
export class SHA512 extends HashBase
{
	//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////
	// public constants                                                                                                 //
	//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////

	/** Instance using Base64 encoding. */
	public static readonly BASE64: SHA512 = new SHA512(Base64.DEFAULT);

	/** Instance using Base62 encoding. */
	public static readonly BASE62: SHA512 = new SHA512(Base62.DEFAULT);

	/** Instance using inverted Base62 encoding. */
	public static readonly INVERTED_BASE62: SHA512 = new SHA512(InvertedBase62.DEFAULT);

	/** Instance using hexadecimal encoding. */
	public static readonly HEX: SHA512 = new SHA512(Hex.DEFAULT);



	//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////
	// [override] HashBase                                                                                              //
	//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////

	public override hash(data: Uint8Array): Uint8Array
	{
		return sha512(data);
	}
}
