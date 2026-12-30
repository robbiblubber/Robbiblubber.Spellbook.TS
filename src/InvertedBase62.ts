import { BaseN } from "./BaseN.js";



/** This class implements Base62 encoding with lower case letters before upper case letters. */
export class InvertedBase62 extends BaseN
{
	//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////
	// constructors                                                                                                     //
	//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////

	/** Creates a new instance of this class. */
	public constructor()
	{
		super(62, InvertedBase62.ALPHABET);
	}



	//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////
	// public constants                                                                                                 //
	//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////

	/** Inverted Base62 alphabet. */
	public static readonly ALPHABET: string = "0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ";

	/** Default instance. */
	public static readonly DEFAULT: InvertedBase62 = new InvertedBase62();
}
