/** This type represents an enumeration, for example `typeof Color`. */
export type DdnEnum = Readonly<Record<string, string | number>>;

/** This type represents a class, for example `typeof Contact`. */
export type DdnClass<T extends object = object> = abstract new (...args: never[]) => T;

/** This type represents a single value that can be stored in ddn. */
export type DdnScalar = string | number | bigint | boolean | Date | URL;

/** This type represents the type of a single value: a constructor like `Number` or an enumeration. */
export type DdnScalarType = StringConstructor | NumberConstructor | BigIntConstructor | BooleanConstructor | DateConstructor | typeof URL | DdnEnum;

/**
 * This type represents the type of a value.
 *
 * @remarks
 * | Notation | Value |
 * | --- | --- |
 * | `String`, `Number`, `BigInt`, `Boolean`, `Date`, `URL` | Single value. |
 * | `Color` | Value of an enumeration, or object of a class. |
 * | `[Number]` | Array. |
 * | `[Set, Number]` | Set. |
 * | `[Map, String, Number]` | Map with the types of keys and values. |
 * | `[Object, Number]` | Object that is used as a dictionary; the type is that of its values. |
 * | `() => Contact` | Class that is not defined yet at this point, or that refers to itself. |
 */
export type DdnType = DdnScalarType | DdnClass | (() => DdnClass) | readonly [DdnType] | readonly [SetConstructor, DdnType] |
	readonly [MapConstructor, DdnScalarType, DdnType] | readonly [ObjectConstructor, DdnType];

/** This type represents the value that belongs to a {@link DdnType}. */
export type DdnValueOf<T> =
	T extends readonly [SetConstructor, infer I] ? Set<DdnValueOf<I>> :
		T extends readonly [MapConstructor, infer K, infer V] ? Map<DdnValueOf<K>, DdnValueOf<V>> :
		T extends readonly [ObjectConstructor, infer V] ? { [key: string]: DdnValueOf<V> } :
		T extends readonly [infer I] ? DdnValueOf<I>[] :
		T extends StringConstructor ? string :
		T extends NumberConstructor ? number :
		T extends BigIntConstructor ? bigint :
		T extends BooleanConstructor ? boolean :
		T extends DateConstructor ? Date :
		T extends typeof URL ? URL :
		T extends DdnClass<infer C> ? C :
		T extends () => DdnClass<infer C> ? C :
		T extends DdnEnum ? T[keyof T] : never;

/** This type represents the values a member with a {@link DdnType} can have, including read-only collections. */
export type DdnMemberValue<T> =
	T extends readonly [SetConstructor, infer I] ? ReadonlySet<DdnMemberValue<I>> :
		T extends readonly [MapConstructor, infer K, infer V] ? ReadonlyMap<DdnValueOf<K>, DdnMemberValue<V>> :
		T extends readonly [ObjectConstructor, infer V] ? { readonly [key: string]: DdnMemberValue<V> } :
		T extends readonly [infer I] ? readonly DdnMemberValue<I>[] : DdnValueOf<T>;

/** This type represents the general type of a default value: `number` for `30`. */
export type DdnWiden<T> =
	T extends string ? string :
		T extends number ? number :
		T extends bigint ? bigint :
		T extends boolean ? boolean :
		T extends readonly (infer I)[] ? DdnWiden<I>[] : T;
