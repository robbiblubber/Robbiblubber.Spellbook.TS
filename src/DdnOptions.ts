import type { Encoder } from "./Encoder.js";



/** Options for reading and writing ddn text. Only {@link DdnOptions.encoder} is used when reading. */
export interface DdnOptions
{
	/** Determines if the text is written in multiple lines. The default is `true`. */
	readonly multiLine?: boolean;

	/** Determines if an empty line is written before sections. The default is `true`. */
	readonly sectionSpacing?: boolean;

	/** Determines if NULL values are omitted. The default is `false`. */
	readonly ignoreNullElements?: boolean;

	/**
	 * Determines if elements are written in alphabetical order. The default is `true`.
	 *
	 * @remarks
	 * Values are always written before sections. Numbers in names are compared numerically, so `[2]` precedes `[10]`. If
	 * `false`, elements are written in the order they have been added.
	 */
	readonly ordered?: boolean;

	/** Indentation for one level. The default is four spaces. */
	readonly indent?: string;

	/** Line break. The default is CR LF. */
	readonly newLine?: string;

	/** Encoder or encrypter for the text, such as {@link AESGCM}. By default the text is not encoded. */
	readonly encoder?: Encoder;
}
