import { DdnElement } from "./DdnElement.js";
import type { DdnOptions } from "./DdnOptions.js";
import type { DdnSerializer } from "./DdnSerializer.js";
import type { DdnClass, DdnType, DdnValueOf } from "./DdnType.js";
import { SerializationContext } from "./SerializationContext.js";
import type { SerializationOptions } from "./SerializationOptions.js";
import { _DdnSerializer } from "./_DdnSerializer.js";
import { _Text } from "./_Text.js";



/**
 * This class provides ddn support.
 *
 * @remarks
 * Files are read and written with `DdnFile` in `@robbiblubber/spellbook/node`.
 *
 * @example
 * ```ts
 * const cfg: DdnElement = Ddn.create("server { host = example.org; port = 5432; }");
 * const port: number = cfg.get("server/port", 1433);       // 5432
 *
 * cfg.set("window/size", [800, 600]);
 * cfg.toString(Ddn.SINGLE_LINE);
 *
 * const secret: DdnOptions = { encoder: new AESGCM("password") };
 * Ddn.create(cfg.toString(secret), secret);
 * ```
 */
export class Ddn
{
	//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////
	// public constants                                                                                                 //
	//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////

	/** Options for single-line text. */
	public static readonly SINGLE_LINE: DdnOptions = Object.freeze({ multiLine: false, sectionSpacing: false });



	//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////
	// public static methods                                                                                            //
	//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////

	/**
	 * Creates a ddn root element.
	 *
	 * @param text - ddn text; without text the element is empty.
	 * @param options - Options.
	 * @returns Returns the element.
	 * @throws {@link FormatError}
	 * Thrown when the text cannot be decoded.
	 * @throws {@link CryptoError}
	 * Thrown when the text cannot be decrypted.
	 */
	public static create(text: string = "", options: DdnOptions = {}): DdnElement
	{
		return new DdnElement((options.encoder === undefined) ? text : options.encoder.decodeToString(_Text.trim(text)));
	}


	/**
	 * Serializes an object.
	 *
	 * @remarks
	 * Classes mark their members with {@link member}. Plain objects are written with all their properties. Missing values are
	 * written as NULL.
	 *
	 * A root element cannot store a single value or an array of single values; they are written to its child element `value`.
	 *
	 * @param value - Object.
	 * @param options - Options.
	 * @returns Returns the root element.
	 * @throws {@link SerializationError}
	 * Thrown when the object cannot be serialized.
	 */
	public static serialize(value: unknown, options: SerializationOptions = {}): DdnElement
	{
		const rval: DdnElement = new DdnElement();
		Ddn.serializeTo(value, rval, options);

		return rval;
	}


	/**
	 * Serializes an object into an element.
	 *
	 * @param value - Object.
	 * @param element - Element; existing contents are replaced if the object can be serialized.
	 * @param options - Options.
	 * @throws {@link SerializationError}
	 * Thrown when the object cannot be serialized.
	 */
	public static serializeTo(value: unknown, element: DdnElement, options: SerializationOptions = {}): void
	{
		_DdnSerializer.replace(value, element, m => new SerializationContext(options, m));
	}


	/**
	 * Deserializes an object.
	 *
	 * @remarks
	 * Objects are created without parameters. Members without element, and members with an invalid value, keep the value they
	 * have after that. NULL sets a member to `undefined`.
	 *
	 * @param type - Type, usually a class; see {@link DdnType}.
	 * @param element - Element.
	 * @param options - Options.
	 * @returns Returns the object, or `undefined` if the element is empty or does not exist.
	 * @throws {@link SerializationError}
	 * Thrown when the element cannot be deserialized.
	 */
	public static deserialize<const T extends DdnType>(type: T, element: DdnElement, options: SerializationOptions = {}): DdnValueOf<T> | undefined
	{
		return new SerializationContext(options).deserialize(type, element);
	}


	/**
	 * Deserializes an element into an existing object.
	 *
	 * @param value - Object; its members are changed as described for {@link Ddn.deserialize}.
	 * @param element - Element.
	 * @param options - Options.
	 * @throws {@link SerializationError}
	 * Thrown when the element cannot be deserialized. Members that have been read before keep their new values.
	 */
	public static deserializeInto(value: object, element: DdnElement, options: SerializationOptions = {}): void
	{
		new SerializationContext(options).deserializeMembers(value, element);
	}


	/**
	 * Registers a custom serializer.
	 *
	 * @param type - Class; the serializer is also used for derived classes that have no serializer of their own.
	 * @param serializer - Serializer; it replaces a serializer registered for the same class.
	 */
	public static registerSerializer<T extends object>(type: DdnClass<T>, serializer: DdnSerializer<T>): void
	{
		_DdnSerializer.register(type, serializer);
	}


	/**
	 * Removes the custom serializer of a class.
	 *
	 * @param type - Class.
	 * @returns Returns `true` if a serializer has been removed, otherwise returns `false`.
	 */
	public static unregisterSerializer(type: DdnClass): boolean
	{
		return _DdnSerializer.register(type, undefined);
	}
}
