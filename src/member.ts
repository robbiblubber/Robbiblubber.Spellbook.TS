import type { DdnElement } from "./DdnElement.js";
import type { DdnMemberValue, DdnType } from "./DdnType.js";
import { SerializationDirection } from "./SerializationDirection.js";
import { _DdnMembers } from "./_DdnMembers.js";



/** Options for serialized members. */
export interface DdnMemberOptions
{
	/** Element name. The default is the name of the member. */
	readonly name?: string;

	/** Serialization direction. The default is {@link SerializationDirection.BIDIRECTIONAL}. */
	readonly direction?: SerializationDirection;
}



/** This type represents what the compiler knows about a decorated member. */
export type DdnMemberContext<V> = ClassFieldDecoratorContext<unknown, V> | ClassGetterDecoratorContext<unknown, V> |
	ClassAccessorDecoratorContext<unknown, V>;

/**
 * This type determines if the type of a member can be taken from its value: `true` for `number`, `false` for `Color` or
 * `number | undefined`.
 *
 * @remarks
 * `number` is compared exactly, because the compiler accepts every number for a numeric enumeration.
 */
export type DdnInferable<V> =
	[V] extends [string] ? (string extends V ? true : false) :
		[V] extends [number] ? ((<T>() => T extends V ? 1 : 2) extends (<T>() => T extends number ? 1 : 2) ? true : false) :
		[V] extends [bigint] ? (bigint extends V ? true : false) :
		[V] extends [boolean] ? (boolean extends V ? true : false) :
		[V] extends [Date | URL | DdnElement] ? true : false;



/**
 * Marks a field, accessor or getter that is serialized and takes its type from the initial value.
 *
 * @remarks
 * This is possible for members that always have a string, number, Boolean value, date, URL or {@link DdnElement}. All other
 * members need a type.
 *
 * @returns Returns the decorator.
 */
export function member(): <V>(target: unknown, context: DdnMemberContext<V> & (DdnInferable<V> extends true ? unknown : "This member needs a type.")) => void;

/**
 * Marks a field, accessor or getter that is serialized.
 *
 * @remarks
 * A setter with the same name as a decorated getter receives the value on deserialization. Without a setter, values are only
 * written, but objects and collections are filled.
 *
 * @example
 * ```ts
 * class Contact
 * {
 *     @member() public name: string = "";
 *     @member(Date) public birthday?: Date;
 *     @member([String]) public tags: string[] = [];
 *     @member(() => Contact, { name: "spouse" }) public partner?: Contact;
 * }
 *
 * const contact: Contact | undefined = Ddn.deserialize(Contact, Ddn.create("name = Debbie;"));
 * ```
 *
 * @param type - Type of the member, see {@link DdnType}.
 * @param options - Options.
 * @returns Returns the decorator.
 */
export function member<const T extends DdnType>(type: T, options?: DdnMemberOptions):
	<V extends DdnMemberValue<T> | null | undefined>(target: unknown, context: DdnMemberContext<V>) => void;

export function member(type?: DdnType, options: DdnMemberOptions = {}): (target: unknown, context: DdnMemberContext<unknown>) => void
{
	return (target, context): void =>
	{
		if((typeof context.name !== "string") || context.private || context.static)
		{
			throw new TypeError("Only instance members with a name can be serialized. Private members must be declared with \"private\", not with \"#\".");
		}

		const name: string = (options.name ?? context.name);
		if((name === "") || (name === "$type")) { throw new TypeError(`"${name}" cannot be used as an element name.`); }

		_DdnMembers.add(context.metadata, { property: context.name, name, type, direction: (options.direction ?? SerializationDirection.BIDIRECTIONAL) });
	};
}
