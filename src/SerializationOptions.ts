import type { DdnClass } from "./DdnType.js";
import type { TypeNameHandling } from "./TypeNameHandling.js";



/**
 * Options for serialization.
 *
 * @example
 * ```ts
 * const options: SerializationOptions = { typeNames: TypeNameHandling.AUTO, types: { dog: Dog, cat: Cat } };
 * ```
 */
export interface SerializationOptions
{
	/** Determines when type names are written and if they are read. The default is {@link TypeNameHandling.NONE}. */
	readonly typeNames?: TypeNameHandling;

	/**
	 * Classes by type name.
	 *
	 * @remarks
	 * Only these classes can be created by their type names. For files that are exchanged with .NET, use the names written
	 * there, for example `"Zoo.Dog, Zoo"`.
	 */
	readonly types?: Readonly<Record<string, DdnClass>>;
}
