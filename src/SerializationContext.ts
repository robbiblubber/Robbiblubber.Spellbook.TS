import type { DdnElement } from "./DdnElement.js";
import type { DdnType, DdnValueOf } from "./DdnType.js";
import type { SerializationOptions } from "./SerializationOptions.js";
import { _DdnSerializer } from "./_DdnSerializer.js";



/**
 * This class provides the state of a serialization or deserialization.
 *
 * @remarks
 * Custom serializers use the context to serialize nested values and to apply the default member serialization.
 */
export class SerializationContext
{
	//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////
	// constructors                                                                                                     //
	//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////

	/**
	 * Creates a new instance of this class.
	 *
	 * @param options - Options.
	 * @param _base - Path of the element that receives the object on serialization, for messages.
	 * @internal
	 */
	public constructor(public readonly options: SerializationOptions, public readonly _base?: string)
	{}



	//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////
	// public fields                                                                                                    //
	//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////

	/**
	 * Objects that are being serialized.
	 *
	 * @internal
	 */
	public readonly _stack: Set<object> = new Set();



	//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////
	// public methods                                                                                                   //
	//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////

	/**
	 * Serializes a value.
	 *
	 * @param value - Value.
	 * @param element - Element.
	 * @param type - Declared type; it is needed for the names of an enumeration, and type names are written when an object has a
	 * different class.
	 * @throws {@link SerializationError}
	 * Thrown when the value cannot be serialized.
	 */
	public serialize(value: unknown, element: DdnElement, type?: DdnType): void
	{
		_DdnSerializer.serialize(this, value, type, element);
	}


	/**
	 * Serializes the members of an object as the default serializer does.
	 *
	 * @param value - Object.
	 * @param element - Element.
	 * @throws {@link SerializationError}
	 * Thrown when a member cannot be serialized.
	 */
	public serializeMembers(value: object, element: DdnElement): void
	{
		_DdnSerializer.serializeMembers(this, value, element);
	}


	/**
	 * Deserializes a value.
	 *
	 * @param type - Type.
	 * @param element - Element.
	 * @param existing - Existing value; it is returned if the element does not exist or is invalid. An object is filled.
	 * @returns Returns the value, or `undefined` if there is none.
	 * @throws {@link SerializationError}
	 * Thrown when the element cannot be deserialized.
	 */
	public deserialize<const T extends DdnType>(type: T, element: DdnElement, existing?: NoInfer<DdnValueOf<T>>): DdnValueOf<T> | undefined
	{
		return (_DdnSerializer.deserialize(this, type, element, existing) as DdnValueOf<T> | undefined);
	}


	/**
	 * Deserializes the members of an object as the default serializer does.
	 *
	 * @param value - Object; members without element keep their values.
	 * @param element - Element.
	 * @throws {@link SerializationError}
	 * Thrown when a member cannot be deserialized.
	 */
	public deserializeMembers(value: object, element: DdnElement): void
	{
		_DdnSerializer.deserializeMembers(this, value, element);
	}
}
