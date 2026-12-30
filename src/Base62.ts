import { BaseN } from "./BaseN.js";



/**
 * This class implements Base62 encoding.
 *
 * @remarks
 * Base62 uses digits and letters only, so encoded strings can be used in file names, URLs and identifiers.
 *
 * @example
 * ```ts
 * Base62.DEFAULT.encodeInt(123456789);                     // Okm0t
 * ```
 */
export class Base62 extends BaseN
{
	//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////
	// constructors                                                                                                     //
	//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////

	/**
	 * Creates a new instance of this class.
	 *
	 * @param alphabet - Alphabet of 62 characters.
	 * @throws RangeError
	 * Thrown when the alphabet is too short or contains duplicate characters.
	 */
	public constructor(alphabet: string = Base62.ALPHABET)
	{
		super(62, alphabet);
	}



	//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////
	// public constants                                                                                                 //
	//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////

	/** Base62 alphabet. */
	public static readonly ALPHABET: string = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz";

	/** Default instance. */
	public static readonly DEFAULT: Base62 = new Base62();
}
