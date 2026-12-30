import { sha384 } from "@noble/hashes/sha2.js";

import { Base62 } from "./Base62.js";
import { Base64 } from "./Base64.js";
import { HashBase } from "./HashBase.js";
import { Hex } from "./Hex.js";
import { InvertedBase62 } from "./InvertedBase62.js";



/**
 * This class implements the SHA-384 hash algorithm.
 *
 * @remarks
 * Hashes are too fast for storing passwords; use {@link Argon2} or {@link Pbkdf2} for passwords.
 */
export class SHA384 extends HashBase
{
	//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////
	// public constants                                                                                                 //
	//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////

	/** Instance using Base64 encoding. */
	public static readonly BASE64: SHA384 = new SHA384(Base64.DEFAULT);

	/** Instance using Base62 encoding. */
	public static readonly BASE62: SHA384 = new SHA384(Base62.DEFAULT);

	/** Instance using inverted Base62 encoding. */
	public static readonly INVERTED_BASE62: SHA384 = new SHA384(InvertedBase62.DEFAULT);

	/** Instance using hexadecimal encoding. */
	public static readonly HEX: SHA384 = new SHA384(Hex.DEFAULT);



	//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////
	// [override] HashBase                                                                                              //
	//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////

	public override hash(data: Uint8Array): Uint8Array
	{
		return sha384(data);
	}
}
