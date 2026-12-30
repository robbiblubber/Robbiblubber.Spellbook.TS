/**
 * This enumeration defines when type names are written.
 *
 * @remarks
 * Type names are stored in the element `$type` of a section. They are read unless the handling is
 * {@link TypeNameHandling.NONE}.
 */
export enum TypeNameHandling
{
	/** Type names are neither written nor read. */
	NONE = 0,

	/** Type names are written when the class of an object differs from the declared class. */
	AUTO = 1,

	/** Type names are written for all objects. */
	ALL = 2
}
