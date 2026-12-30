import type { DdnClass, DdnType } from "./DdnType.js";
import type { SerializationDirection } from "./SerializationDirection.js";



/** This interface describes a serialized member. */
export interface _DdnMember
{
	/** Property name. */
	readonly property: string;

	/** Element name. */
	readonly name: string;

	/** Type; `undefined` if it is taken from the value. */
	readonly type: DdnType | undefined;

	/** Serialization direction. */
	readonly direction: SerializationDirection;
}



/** This type represents the object that holds what decorators know about a class. */
type _Metadata = Record<PropertyKey, unknown>;



/**
 * This class manages the serialized members of classes.
 *
 * @remarks
 * The members are stored in the metadata of the class, which the language provides for decorators. The metadata of a derived
 * class inherits from that of its base class.
 */
export class _DdnMembers
{
	//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////
	// private constants                                                                                                //
	//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////

	/** Key of the metadata of a class. Most platforms do not define it yet, and compilers need it before a class is decorated. */
	private static readonly _METADATA: symbol = _DdnMembers._defineMetadata();

	/** Key of the members in the metadata. */
	private static readonly _KEY: symbol = Symbol("ddn");



	//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////
	// private static methods                                                                                           //
	//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////

	/**
	 * Defines `Symbol.metadata` if the platform does not have it.
	 *
	 * @returns Returns the symbol.
	 */
	private static _defineMetadata(): symbol
	{
		const type = Symbol as unknown as { metadata?: symbol };
		return (type.metadata ??= Symbol.for("Symbol.metadata"));
	}



	//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////
	// public static methods                                                                                            //
	//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////

	/**
	 * Adds a member to a class.
	 *
	 * @param metadata - Metadata of the class.
	 * @param member - Member; it replaces a member of a base class with the same property name.
	 * @throws TypeError
	 * Thrown when another member has the same element name.
	 */
	public static add(metadata: _Metadata, member: _DdnMember): void
	{
		if(!Object.hasOwn(metadata, _DdnMembers._KEY))
		{
			metadata[_DdnMembers._KEY] = new Map(metadata[_DdnMembers._KEY] as Map<string, _DdnMember> | undefined);
		}

		const members = metadata[_DdnMembers._KEY] as Map<string, _DdnMember>;
		for(const i of members.values())
		{
			if((i.name === member.name) && (i.property !== member.property)) { throw new TypeError(`Duplicate element name "${member.name}".`); }
		}
		members.set(member.property, member);
	}


	/**
	 * Gets the members of a class.
	 *
	 * @param type - Class.
	 * @returns Returns the members including those of base classes, or an empty array if there are none.
	 */
	public static get(type: DdnClass): _DdnMember[]
	{
		const metadata = (type as unknown as Record<symbol, _Metadata | undefined>)[_DdnMembers._METADATA];
		const members = metadata?.[_DdnMembers._KEY] as Map<string, _DdnMember> | undefined;

		return ((members === undefined) ? [] : [...members.values()]);
	}
}
