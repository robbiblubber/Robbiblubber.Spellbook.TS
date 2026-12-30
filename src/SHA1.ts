import { sha1 } from "@noble/hashes/legacy.js";

import { Base62 } from "./Base62.js";
import { Base64 } from "./Base64.js";
import { HashBase } from "./HashBase.js";
import { Hex } from "./Hex.js";
import { InvertedBase62 } from "./InvertedBase62.js";



/**
 * This class implements the SHA-1 hash algorithm.
 *
 * @remarks
 * SHA-1 is not secure any more. Use it only for checksums and for compatibility.
 */
export class SHA1 extends HashBase
{
	//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////
	// public constants                                                                                                 //
	//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////

	/** Instance using Base64 encoding. */
	public static readonly BASE64: SHA1 = new SHA1(Base64.DEFAULT);

	/** Instance using Base62 encoding. */
	public static readonly BASE62: SHA1 = new SHA1(Base62.DEFAULT);

	/** Instance using inverted Base62 encoding. */
	public static readonly INVERTED_BASE62: SHA1 = new SHA1(InvertedBase62.DEFAULT);

	/** Instance using hexadecimal encoding. */
	public static readonly HEX: SHA1 = new SHA1(Hex.DEFAULT);



	//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////
	// [override] HashBase                                                                                              //
	//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////

	public override hash(data: Uint8Array): Uint8Array
	{
		return sha1(data);
	}
}
