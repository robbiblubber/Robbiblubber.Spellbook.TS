import type { DdnElement } from "./DdnElement.js";
import type { SerializationContext } from "./SerializationContext.js";



/**
 * Custom serializers implement this interface.
 *
 * @typeParam T - Class the serializer handles.
 *
 * @example
 * ```ts
 * Ddn.registerSerializer(Point, {
 *     serialize: (value, element) => { element.assign([value.x, value.y]); },
 *     deserialize: element => new Point(...element.as([Number], [0, 0]))
 * });
 * ```
 */
export interface DdnSerializer<T>
{
	/**
	 * Serializes an object.
	 *
	 * @param value - Object.
	 * @param element - Element that receives the object; the element is empty.
	 * @param context - Serialization context.
	 */
	serialize(value: T, element: DdnElement, context: SerializationContext): void;


	/**
	 * Deserializes an object.
	 *
	 * @param element - Element; the element exists and is not NULL.
	 * @param existing - Existing object that may be filled, or `undefined`.
	 * @param context - Serialization context.
	 * @returns Returns the object.
	 */
	deserialize(element: DdnElement, existing: T | undefined, context: SerializationContext): T;
}
