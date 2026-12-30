import { md5 } from "@noble/hashes/legacy.js";

import { Base62 } from "./Base62.js";
import { Base64 } from "./Base64.js";
import { HashBase } from "./HashBase.js";
import { Hex } from "./Hex.js";
import { InvertedBase62 } from "./InvertedBase62.js";



/**
 * This class implements the MD5 hash algorithm.
 *
 * @remarks
 * MD5 is not secure any more. Use it only for checksums and for compatibility.
 */
export class MD5 extends HashBase
{
	//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////
	// public constants                                                                                                 //
	//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////

	/** Instance using Base64 encoding. */
	public static readonly BASE64: MD5 = new MD5(Base64.DEFAULT);

	/** Instance using Base62 encoding. */
	public static readonly BASE62: MD5 = new MD5(Base62.DEFAULT);

	/** Instance using inverted Base62 encoding. */
	public static readonly INVERTED_BASE62: MD5 = new MD5(InvertedBase62.DEFAULT);

	/** Instance using hexadecimal encoding. */
	public static readonly HEX: MD5 = new MD5(Hex.DEFAULT);



	//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////
	// [override] HashBase                                                                                              //
	//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////

	public override hash(data: Uint8Array): Uint8Array
	{
		return md5(data);
	}
}
