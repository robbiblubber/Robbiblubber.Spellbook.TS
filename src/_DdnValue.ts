import { CalendarOp } from "./CalendarOp.js";
import type { DdnEnum, DdnScalar, DdnScalarType, DdnType } from "./DdnType.js";
import { _DdnText } from "./_DdnText.js";
import { _Text } from "./_Text.js";



/** This class converts values to and from their ddn representation. */
export class _DdnValue
{
	//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////
	// private constants                                                                                                //
	//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////

	/** Types of single values except enumerations. */
	private static readonly _SCALAR_TYPES: readonly unknown[] = [String, Number, BigInt, Boolean, Date, URL];

	/** Integer expression. */
	private static readonly _INTEGER: RegExp = /^[+-]?\d+$/;



	//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////
	// private static methods                                                                                           //
	//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////

	/**
	 * Gets the names of an enumeration.
	 *
	 * @param type - Enumeration; numeric enumerations also contain the numbers as keys.
	 * @returns Returns the names.
	 */
	private static _getNames(type: DdnEnum): string[]
	{
		return Object.keys(type).filter(m => Number.isNaN(Number(m)));
	}


	/**
	 * Formats an enumeration value.
	 *
	 * @param value - Value.
	 * @param type - Enumeration.
	 * @returns Returns the name, a comma-separated list of names for combined flags, or the value if it has no name.
	 */
	private static _formatEnum(value: string | number, type: DdnEnum): string
	{
		const names: string[] = _DdnValue._getNames(type);
		const name: string | undefined = names.find(m => type[m] === value);

		if(name !== undefined) { return name; }
		if((typeof value === "string") || (value !== (value | 0)) || (value <= 0)) { return String(value); }

		const flags: { name: string, value: number }[] = [];
		for(const i of names)
		{
			const flag: string | number | undefined = type[i];
			if((typeof flag === "number") && (flag > 0)) { flags.push({ name: i, value: flag }); }
		}
		flags.sort((m, n) => n.value - m.value);

		const rval: string[] = [];
		let rest: number = value;
		for(const i of flags)
		{
			if((rest & i.value) !== i.value) { continue; }

			rval.unshift(i.name);
			rest -= i.value;
		}

		return ((rest === 0) ? rval.join(", ") : String(value));
	}


	/**
	 * Parses an enumeration value.
	 *
	 * @param s - Name regardless of case, comma-separated list of names, or value.
	 * @param type - Enumeration.
	 * @returns Returns the value, or `undefined` if the string is not a value of the enumeration.
	 */
	private static _parseEnum(s: string, type: DdnEnum): string | number | undefined
	{
		const names: string[] = _DdnValue._getNames(type);

		const find = (name: string): string | number | undefined =>
		{
			const rval: string | undefined = (names.find(m => m === name) ?? names.find(m => m.toLowerCase() === name.toLowerCase()));
			return ((rval === undefined) ? undefined : type[rval]);
		};

		const single: string | number | undefined = find(s);
		if(single !== undefined) { return single; }
		if(names.some(m => type[m] === s)) { return s; }
		if(!names.some(m => typeof type[m] === "number")) { return undefined; }
		if(_DdnValue._INTEGER.test(s)) { return Number(s); }

		let rval: number = 0;
		for(const i of s.split(","))
		{
			const flag: string | number | undefined = find(_Text.trim(i));
			if(typeof flag !== "number") { return undefined; }

			rval |= flag;
		}
		return rval;
	}


	/**
	 * Parses a Boolean value.
	 *
	 * @param s - String.
	 * @returns Returns the value, or `undefined` if the string is not a Boolean value.
	 */
	private static _parseBoolean(s: string): boolean | undefined
	{
		const v: string = s.toLowerCase();

		if(_DdnValue._INTEGER.test(v)) { return (Number(v) !== 0); }
		if(v.startsWith("t") || v.startsWith("y") || (v === "on")) { return true; }
		if(v.startsWith("f") || v.startsWith("n") || (v === "off")) { return false; }

		return undefined;
	}


	/**
	 * Formats a value.
	 *
	 * @param value - Value.
	 * @param type - Enumeration the value belongs to.
	 * @returns Returns the plain string representation.
	 * @throws TypeError
	 * Thrown when the value cannot be stored as a ddn value.
	 */
	private static _format(value: unknown, type?: DdnEnum): string
	{
		if((type !== undefined) && ((typeof value === "string") || (typeof value === "number"))) { return _DdnValue._formatEnum(value, type); }

		switch(typeof value)
		{
			case "string": return value;
			case "number": return _Text.formatNumber(value);
			case "bigint": case "boolean": return String(value);
		}

		if(value instanceof Date) { return CalendarOp.toTimestamp(value); }
		if(value instanceof URL) { return value.href; }

		throw new TypeError("Only strings, numbers, Booleans, dates, URLs and collections of them can be stored as a ddn value.");
	}


	/**
	 * Parses a value.
	 *
	 * @param text - Masked text.
	 * @param type - Type.
	 * @returns Returns the value, or `undefined` if the text is NULL or cannot be converted.
	 */
	private static _parse(text: string, type: DdnScalarType): DdnScalar | undefined
	{
		if(text === _DdnText.NULL) { return undefined; }

		const plain: string = _DdnText.unmask(text);
		if(type === String) { return plain; }

		const s: string = _Text.trim(plain);
		switch(type)
		{
			case Number: return _Text.tryParseNumber(s);
			case BigInt: return (_DdnValue._INTEGER.test(s) ? BigInt(s.replace(/^\+/, "")) : undefined);
			case Boolean: return _DdnValue._parseBoolean(s);
			case Date: return CalendarOp.tryParseTimestamp(s);
			case URL: return (URL.parse(s) ?? undefined);
			default: return _DdnValue._parseEnum(s, type as DdnEnum);
		}
	}


	/**
	 * Gets the type of a default value.
	 *
	 * @param value - Value.
	 * @returns Returns the type.
	 */
	private static _getScalarType(value: unknown): DdnScalarType
	{
		switch(typeof value)
		{
			case "number": return Number;
			case "bigint": return BigInt;
			case "boolean": return Boolean;
		}

		if(value instanceof Date) { return Date; }
		return ((value instanceof URL) ? URL : String);
	}



	//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////
	// public static methods                                                                                            //
	//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////

	/**
	 * Returns if a type is the type of a single value.
	 *
	 * @param type - Type.
	 * @returns Returns `true` for scalar types, otherwise returns `false`.
	 */
	public static isScalarType(type: unknown): type is DdnScalarType
	{
		if(typeof type === "object") { return ((type !== null) && !Array.isArray(type)); }
		return _DdnValue._SCALAR_TYPES.includes(type);
	}


	/**
	 * Returns if the type of a value can be taken from the value.
	 *
	 * @param value - Value.
	 * @returns Returns `true` for single values, otherwise returns `false`.
	 */
	public static hasScalarType(value: unknown): value is DdnScalar
	{
		return (["string", "number", "bigint", "boolean"].includes(typeof value) || (value instanceof Date) || (value instanceof URL));
	}


	/**
	 * Returns if a parameter is a type and not a default value.
	 *
	 * @param value - Parameter.
	 * @returns Returns `true` for types, otherwise returns `false`.
	 */
	public static isType(value: unknown): value is DdnType
	{
		if(Array.isArray(value)) { return ((value.length > 0) && _DdnValue.isType(value[0])); }
		if(typeof value === "function") { return true; }

		return ((typeof value === "object") && (value !== null) && !(value instanceof Date) && !(value instanceof URL));
	}


	/**
	 * Gets the type of a default value.
	 *
	 * @param value - Value; an empty array is an array of strings.
	 * @returns Returns the type.
	 */
	public static getType(value: unknown): DdnType
	{
		return (Array.isArray(value) ? [_DdnValue._getScalarType(value[0])] : _DdnValue._getScalarType(value));
	}


	/**
	 * Converts a value to masked ddn text.
	 *
	 * @param value - Value; collections are converted to ddn arrays, `null` and `undefined` to NULL.
	 * @param type - Enumeration the value belongs to.
	 * @returns Returns the masked text.
	 * @throws TypeError
	 * Thrown when the value cannot be stored as a ddn value.
	 */
	public static toText(value: unknown, type?: DdnEnum): string
	{
		const convert = (m: unknown): string => (((m === null) || (m === undefined)) ? _DdnText.NULL : _DdnText.mask(_DdnValue._format(m, type)));

		if((typeof value === "object") && (value !== null) && (Symbol.iterator in value) && !(value instanceof Map))
		{
			return Array.from(value as Iterable<unknown>, convert).join(", ");
		}
		return convert(value);
	}


	/**
	 * Converts masked ddn text to a value.
	 *
	 * @param text - Masked text.
	 * @param type - Type of a single value or of an array of them.
	 * @returns Returns the value, or `undefined` if the text is NULL or cannot be converted. An array with an item that is NULL
	 * or cannot be converted is invalid as a whole.
	 */
	public static fromText(text: string, type: DdnType): unknown
	{
		if(!Array.isArray(type)) { return _DdnValue._parse(text, type as DdnScalarType); }
		if(text === _DdnText.NULL) { return undefined; }

		const rval: (DdnScalar | undefined)[] = _DdnText.splitList(text).map(m => _DdnValue._parse(m, type[0] as DdnScalarType));
		return (rval.includes(undefined) ? undefined : rval);
	}
}
