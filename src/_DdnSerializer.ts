import { DdnElement } from "./DdnElement.js";
import type { DdnInput } from "./DdnElement.js";
import type { DdnSerializer } from "./DdnSerializer.js";
import type { DdnClass, DdnEnum, DdnScalarType, DdnType } from "./DdnType.js";
import type { SerializationContext } from "./SerializationContext.js";
import { SerializationDirection } from "./SerializationDirection.js";
import { SerializationError } from "./SerializationError.js";
import { TypeNameHandling } from "./TypeNameHandling.js";
import { _DdnMembers } from "./_DdnMembers.js";
import type { _DdnMember } from "./_DdnMembers.js";
import { _DdnText } from "./_DdnText.js";
import { _DdnValue } from "./_DdnValue.js";



/** This class implements ddn serialization. */
export class _DdnSerializer
{
	//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////
	// private constants                                                                                                //
	//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////

	/** Element name for type names. */
	private static readonly _TYPE: string = "$type";

	/** Element name for values serialized into a root element. */
	private static readonly _VALUE: string = "value";

	/** Custom serializers. */
	private static readonly _SERIALIZERS: Map<DdnClass, DdnSerializer<object>> = new Map();



	//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////
	// private static methods                                                                                           //
	//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////

	/**
	 * Creates an error.
	 *
	 * @param context - Serialization context.
	 * @param element - Element.
	 * @param message - Message.
	 * @param cause - Error that caused this error.
	 * @returns Returns the error.
	 */
	private static _error(context: SerializationContext, element: DdnElement, message: string, cause?: unknown): SerializationError
	{
		let path: string = element.path;
		if((context._base !== undefined) && (path.split("/", 2)[1] === _DdnSerializer._VALUE))
		{
			path = ((((context._base === "/") ? "" : context._base) + path.slice(_DdnSerializer._VALUE.length + 1)) || "/");
		}
		return new SerializationError(`${message} (${path})`, ((cause === undefined) ? undefined : { cause }));
	}


	/**
	 * Gets the class of an object.
	 *
	 * @param value - Object.
	 * @returns Returns the class, or `undefined` for plain objects.
	 */
	private static _getClass(value: object): DdnClass | undefined
	{
		const prototype = Object.getPrototypeOf(value) as { constructor?: unknown } | null;
		const rval: unknown = prototype?.constructor;

		return (((typeof rval !== "function") || (Object.getPrototypeOf(prototype) === null)) ? undefined : (rval as unknown as DdnClass));
	}


	/**
	 * Gets the custom serializer for a class.
	 *
	 * @param type - Class.
	 * @returns Returns the serializer of the class or its nearest base class, or `undefined` if there is none.
	 */
	private static _getSerializer(type: DdnClass | undefined): DdnSerializer<object> | undefined
	{
		if(_DdnSerializer._SERIALIZERS.size === 0) { return undefined; }

		for(let i: unknown = type; typeof i === "function"; i = Object.getPrototypeOf(i))
		{
			const rval: DdnSerializer<object> | undefined = _DdnSerializer._SERIALIZERS.get(i as unknown as DdnClass);
			if(rval !== undefined) { return rval; }
		}
		return undefined;
	}


	/**
	 * Resolves a type that is given by a function.
	 *
	 * @param type - Type.
	 * @returns Returns the type itself.
	 */
	private static _resolve(type: DdnType): Exclude<DdnType, () => DdnClass>
	{
		let rval: DdnType = type;

		// Unlike classes, arrow functions have no prototype.
		while((typeof rval === "function") && !Object.hasOwn(rval, "prototype")) { rval = (rval as () => DdnClass)(); }

		return (rval as Exclude<DdnType, () => DdnClass>);
	}


	/**
	 * Gets the type of the items of a collection type.
	 *
	 * @param type - Type.
	 * @returns Returns the type of the items or values, or `undefined` if the type is unknown or not a collection.
	 */
	private static _getItemType(type: DdnType | undefined): DdnType | undefined
	{
		return (Array.isArray(type) ? (type.at(-1) as DdnType) : undefined);
	}


	/**
	 * Returns if a type is written as a single value.
	 *
	 * @param type - Type.
	 * @returns Returns `true` for scalar types without a custom serializer, otherwise returns `false`.
	 */
	private static _isScalarType(type: DdnType): type is DdnScalarType
	{
		const t: DdnType = _DdnSerializer._resolve(type);
		return (_DdnValue.isScalarType(t) && ((typeof t !== "function") || (_DdnSerializer._getSerializer(t as unknown as DdnClass) === undefined)));
	}


	/**
	 * Returns if a value is written as a single value.
	 *
	 * @param value - Value.
	 * @returns Returns `true` for scalar values without a custom serializer and for missing values, otherwise returns `false`.
	 */
	private static _isScalar(value: unknown): boolean
	{
		if((value === null) || (typeof value !== "object")) { return true; }
		return (((value instanceof Date) || (value instanceof URL)) && (_DdnSerializer._getSerializer(_DdnSerializer._getClass(value)) === undefined));
	}


	/**
	 * Gets the items of a collection.
	 *
	 * @param value - Object.
	 * @returns Returns the items of an array, a set, or another iterable object without members, or `undefined` for other objects.
	 */
	private static _getItems(value: object): unknown[] | undefined
	{
		if(Array.isArray(value)) { return value; }
		if((value instanceof Map) || !(Symbol.iterator in value)) { return undefined; }

		const type: DdnClass | undefined = _DdnSerializer._getClass(value);
		return (((type !== undefined) && (_DdnMembers.get(type).length > 0)) ? undefined : [...(value as Iterable<unknown>)]);
	}


	/**
	 * Writes the entries of a dictionary.
	 *
	 * @param context - Serialization context.
	 * @param entries - Keys and values.
	 * @param type - Declared type of the dictionary.
	 * @param element - Element.
	 */
	private static _writeEntries(context: SerializationContext, entries: Iterable<[unknown, unknown]>, type: DdnType | undefined, element: DdnElement): void
	{
		const keyType: unknown = ((Array.isArray(type) && (type.length === 3)) ? _DdnSerializer._resolve(type[1] as DdnType) : undefined);

		for(const [key, value] of entries)
		{
			if((key === null) || (key === undefined) || !_DdnSerializer._isScalar(key)) { throw _DdnSerializer._error(context, element, "Dictionary keys must be scalar values."); }

			const name: string = _DdnText.unmask(_DdnValue.toText(key, ((typeof keyType === "object") ? (keyType as DdnEnum) : undefined)));
			if((name === "") || (name === _DdnSerializer._TYPE) || element.element(name).exists)
			{
				throw _DdnSerializer._error(context, element, `Invalid or duplicate dictionary key "${name}".`);
			}
			_DdnSerializer.serialize(context, value, _DdnSerializer._getItemType(type), element.element(name));
		}
	}


	/**
	 * Writes the type name of an object if necessary.
	 *
	 * @param context - Serialization context.
	 * @param type - Class of the object.
	 * @param declared - Declared type.
	 * @param element - Element.
	 */
	private static _writeTypeName(context: SerializationContext, type: DdnClass, declared: DdnType | undefined, element: DdnElement): void
	{
		const { typeNames = TypeNameHandling.NONE, types = {} } = context.options;
		if((typeNames === TypeNameHandling.NONE) || ((typeNames === TypeNameHandling.AUTO) && (type === declared))) { return; }

		const name: string | undefined = Object.keys(types).find(m => types[m] === type);
		if(name !== undefined) { element.element(_DdnSerializer._TYPE).assign(name); }
		else if(declared !== undefined) { throw _DdnSerializer._error(context, element, `The options contain no type name for the class ${type.name}.`); }
	}


	/**
	 * Gets the class of an object that is deserialized.
	 *
	 * @param context - Serialization context.
	 * @param declared - Declared class.
	 * @param element - Element.
	 * @returns Returns the class given by the type name, or the declared class if there is no type name.
	 */
	private static _readTypeName(context: SerializationContext, declared: DdnClass, element: DdnElement): DdnClass
	{
		const { typeNames = TypeNameHandling.NONE, types = {} } = context.options;
		const name: string | undefined = element.element(_DdnSerializer._TYPE).value;
		if((typeNames === TypeNameHandling.NONE) || (name === undefined) || (name === "")) { return declared; }

		const rval: DdnClass | undefined = (Object.hasOwn(types, name) ? types[name] : undefined);
		if(rval === undefined) { throw _DdnSerializer._error(context, element, `The options contain no class for the type name "${name}".`); }
		if((rval !== declared) && !(rval.prototype instanceof declared))
		{
			throw _DdnSerializer._error(context, element, `The class ${rval.name} is not derived from ${declared.name}.`);
		}
		return rval;
	}


	/**
	 * Reads an item of a collection.
	 *
	 * @param context - Serialization context.
	 * @param type - Type.
	 * @param element - Element.
	 * @returns Returns the value.
	 */
	private static _readItem(context: SerializationContext, type: DdnType, element: DdnElement): unknown
	{
		const rval: unknown = _DdnSerializer.deserialize(context, type, element, undefined);

		if(rval === undefined) { throw _DdnSerializer._error(context, element, "The item is NULL or invalid."); }
		return rval;
	}


	/**
	 * Reads the items of an array or a set.
	 *
	 * @param context - Serialization context.
	 * @param type - Type of the items.
	 * @param element - Element.
	 * @returns Returns the items, or `undefined` if the element is invalid.
	 */
	private static _readItems(context: SerializationContext, type: DdnType, element: DdnElement): unknown[] | undefined
	{
		if(!element.isSection)
		{
			if(_DdnSerializer._isScalarType(type)) { return element.as([_DdnSerializer._resolve(type) as DdnScalarType]); }
			return ((element.value === "") ? [] : undefined);
		}

		const getIndex = (m: DdnElement): number => (/^\d+$/.test(m.name) ? Number(m.name) : Infinity);
		return element.elements.filter(m => m.name !== _DdnSerializer._TYPE)
			.sort((m, n) => ((getIndex(m) === getIndex(n)) ? 0 : (getIndex(m) - getIndex(n))))
			.map(m => _DdnSerializer._readItem(context, type, m));
	}


	/**
	 * Reads the entries of a dictionary.
	 *
	 * @param context - Serialization context.
	 * @param keyType - Type of the keys.
	 * @param valueType - Type of the values.
	 * @param element - Element.
	 * @returns Returns the keys and values, or `undefined` if the element is invalid.
	 */
	private static _readEntries(context: SerializationContext, keyType: DdnType, valueType: DdnType, element: DdnElement): Map<unknown, unknown> | undefined
	{
		if(!element.isSection) { return undefined; }

		const rval: Map<unknown, unknown> = new Map();
		for(const i of element.elements)
		{
			if(i.name === _DdnSerializer._TYPE) { continue; }

			const key: unknown = _DdnValue.fromText(_DdnText.mask(i.name), _DdnSerializer._resolve(keyType));
			if((key === undefined) || rval.has(key)) { throw _DdnSerializer._error(context, i, "Invalid or duplicate dictionary key."); }

			rval.set(key, _DdnSerializer._readItem(context, valueType, i));
		}
		return rval;
	}


	/**
	 * Reads a collection.
	 *
	 * @param context - Serialization context.
	 * @param type - Type.
	 * @param element - Element.
	 * @returns Returns the collection, or `undefined` if the element is invalid.
	 */
	private static _readCollection(context: SerializationContext, type: readonly unknown[], element: DdnElement): object | undefined
	{
		const itemType: DdnType = (type.at(-1) as DdnType);

		if((type.length > 1) && (type[0] !== Set))
		{
			const isMap: boolean = (type[0] === Map);
			const entries: Map<unknown, unknown> | undefined = _DdnSerializer._readEntries(context, (isMap ? (type[1] as DdnType) : String), itemType, element);

			return (((entries === undefined) || isMap) ? entries : (Object.fromEntries(entries) as object));
		}

		const items: unknown[] | undefined = _DdnSerializer._readItems(context, itemType, element);
		return (((items === undefined) || (type.length === 1)) ? items : new Set(items));
	}


	/**
	 * Replaces the contents of a collection.
	 *
	 * @param target - Collection.
	 * @param source - Collection of the same kind that provides the contents.
	 */
	private static _replaceContents(target: unknown, source: unknown): void
	{
		if(Array.isArray(target) && Array.isArray(source))
		{
			target.length = 0;
			for(const i of source) { target.push(i); }
		}
		else if((target instanceof Set) && (source instanceof Set))
		{
			target.clear();
			for(const i of source) { target.add(i); }
		}
		else if((target instanceof Map) && (source instanceof Map))
		{
			target.clear();
			for(const [i, k] of source) { target.set(i, k); }
		}
		else if((typeof target === "object") && (target !== null))
		{
			for(const i of Object.keys(target)) { Reflect.deleteProperty(target, i); }
			Object.defineProperties(target, Object.getOwnPropertyDescriptors(source));
		}
	}


	/**
	 * Gets the members of an object.
	 *
	 * @param context - Serialization context.
	 * @param value - Object.
	 * @param element - Element.
	 * @returns Returns the members.
	 */
	private static _getMembers(context: SerializationContext, value: object, element: DdnElement): _DdnMember[]
	{
		const type: DdnClass | undefined = _DdnSerializer._getClass(value);
		const rval: _DdnMember[] = ((type === undefined) ? [] : _DdnMembers.get(type));

		if(rval.length === 0)
		{
			throw _DdnSerializer._error(context, element, `The class ${type?.name ?? "Object"} has no members to serialize. Mark them with @member, or register a serializer.`);
		}
		return rval;
	}


	/**
	 * Returns if a property can be set.
	 *
	 * @param value - Object.
	 * @param property - Property name.
	 * @returns Returns `true` if the property can be set, otherwise returns `false`.
	 */
	private static _isSettable(value: object, property: string): boolean
	{
		for(let i: object | null = value; i !== null; i = Object.getPrototypeOf(i) as object | null)
		{
			const rval: PropertyDescriptor | undefined = Object.getOwnPropertyDescriptor(i, property);
			if(rval !== undefined) { return ((rval.set !== undefined) || (rval.writable === true)); }
		}
		return true;
	}


	/**
	 * Reads a member.
	 *
	 * @param context - Serialization context.
	 * @param value - Object that receives the member.
	 * @param member - Member.
	 * @param element - Element; the element exists.
	 */
	private static _readMember(context: SerializationContext, value: object, member: _DdnMember, element: DdnElement): void
	{
		const target = value as Record<string, unknown>;
		const existing: unknown = target[member.property];
		if((member.type === undefined) && !_DdnValue.hasScalarType(existing) && !(existing instanceof DdnElement))
		{
			throw _DdnSerializer._error(context, element, `The member ${member.property} needs a type.`);
		}

		const type: DdnType = (member.type ?? ((existing instanceof DdnElement) ? DdnElement : _DdnValue.getType(existing)));
		const rval: unknown = _DdnSerializer.deserialize(context, type, element, existing);

		if(_DdnSerializer._isSettable(value, member.property)) { target[member.property] = rval; }
		else if(Array.isArray(_DdnSerializer._resolve(type)) && (rval !== existing) && (rval !== undefined)) { _DdnSerializer._replaceContents(existing, rval); }
	}


	/**
	 * Creates an object for deserialization.
	 *
	 * @param context - Serialization context.
	 * @param type - Class.
	 * @param element - Element.
	 * @returns Returns the object.
	 */
	private static _create(context: SerializationContext, type: DdnClass, element: DdnElement): object
	{
		try
		{
			return new (type as new () => object)();
		}
		catch(ex)
		{
			throw _DdnSerializer._error(context, element, `Cannot create an object of the class ${type.name} without parameters.`, ex);
		}
	}


	/**
	 * Writes the contents of an object or a collection.
	 *
	 * @param context - Serialization context.
	 * @param value - Object.
	 * @param type - Declared type.
	 * @param element - Element.
	 */
	private static _writeObject(context: SerializationContext, value: object, type: DdnType | undefined, element: DdnElement): void
	{
		const cls: DdnClass | undefined = _DdnSerializer._getClass(value);
		const custom: DdnSerializer<object> | undefined = _DdnSerializer._getSerializer(cls);
		const items: unknown[] | undefined = ((custom === undefined) ? _DdnSerializer._getItems(value) : undefined);

		if(items !== undefined)
		{
			const itemType: DdnType | undefined = _DdnSerializer._getItemType(type);
			if((itemType === undefined) ? items.every(m => _DdnSerializer._isScalar(m)) : _DdnSerializer._isScalarType(itemType))
			{
				const t: unknown = ((itemType === undefined) ? undefined : _DdnSerializer._resolve(itemType));
				element._setText(_DdnValue.toText(items, ((typeof t === "object") ? (t as DdnEnum) : undefined)));
				return;
			}

			element._makeSection();
			for(const [i, k] of items.entries()) { _DdnSerializer.serialize(context, k, itemType, element.element(String(i))); }
			return;
		}

		element._makeSection();
		if(value instanceof Map) { _DdnSerializer._writeEntries(context, value, type, element); }
		else if(cls === undefined) { _DdnSerializer._writeEntries(context, Object.entries(value).filter(m => typeof m[1] !== "function"), type, element); }
		else
		{
			_DdnSerializer._writeTypeName(context, cls, type, element);
			if(custom === undefined) { _DdnSerializer.serializeMembers(context, value, element); }
			else { custom.serialize(value, element, context); }
		}
	}



	//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////
	// public static methods                                                                                            //
	//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////

	/**
	 * Registers a custom serializer.
	 *
	 * @param type - Class.
	 * @param serializer - Serializer, or `undefined` to remove the serializer of the class.
	 * @returns Returns `true` if the class had a serializer before, otherwise returns `false`.
	 */
	public static register(type: DdnClass, serializer: DdnSerializer<object> | undefined): boolean
	{
		const rval: boolean = _DdnSerializer._SERIALIZERS.delete(type);

		if(serializer !== undefined) { _DdnSerializer._SERIALIZERS.set(type, serializer); }
		return rval;
	}


	/**
	 * Returns if a value is written as a ddn value and not as a section.
	 *
	 * @param value - Value.
	 * @returns Returns `true` for scalar values and collections of them, otherwise returns `false`.
	 */
	public static isValue(value: unknown): boolean
	{
		if(_DdnSerializer._isScalar(value)) { return true; }

		const obj = value as object;
		if(_DdnSerializer._getSerializer(_DdnSerializer._getClass(obj)) !== undefined) { return false; }
		return (_DdnSerializer._getItems(obj)?.every(m => _DdnSerializer._isScalar(m)) ?? false);
	}


	/**
	 * Returns if a type is read from a ddn value, without a section.
	 *
	 * @param type - Type.
	 * @returns Returns `true` for scalar types and arrays of them, otherwise returns `false`.
	 */
	public static isValueType(type: DdnType): boolean
	{
		if(Array.isArray(type)) { return ((type.length === 1) && _DdnSerializer._isScalarType(type[0] as DdnType)); }
		return _DdnSerializer._isScalarType(type);
	}


	/**
	 * Serializes a value and replaces the contents of an element.
	 *
	 * @remarks
	 * The element is only changed if the value can be serialized.
	 *
	 * @param value - Value.
	 * @param element - Element.
	 * @param create - Creates the context for the path of the element.
	 * @throws {@link SerializationError}
	 * Thrown when the value cannot be serialized.
	 */
	public static replace(value: unknown, element: DdnElement, create: (path: string) => SerializationContext): void
	{
		const context: SerializationContext = create(element.path);
		const temp: DdnElement = new DdnElement().element(_DdnSerializer._VALUE);
		const type: DdnClass | undefined = (((typeof value === "object") && (value !== null)) ? _DdnSerializer._getClass(value) : undefined);

		_DdnSerializer.serialize(context, value, type, temp);
		if(!element.isRoot || temp.isSection || ((value instanceof DdnElement) && temp.isNull))
		{
			element.assign(temp);
			return;
		}

		if(!(value instanceof DdnElement) && !_DdnSerializer.isValue(value))
		{
			throw _DdnSerializer._error(context, temp, "A root element cannot store the single value that the custom serializer has written.");
		}
		element.assign(temp.root);
	}


	/**
	 * Serializes a value.
	 *
	 * @param context - Serialization context.
	 * @param value - Value.
	 * @param declared - Declared type.
	 * @param element - Element.
	 * @throws {@link SerializationError}
	 * Thrown when the value cannot be serialized.
	 */
	public static serialize(context: SerializationContext, value: unknown, declared: DdnType | undefined, element: DdnElement): void
	{
		const type: DdnType | undefined = ((declared === undefined) ? undefined : _DdnSerializer._resolve(declared));
		if(value instanceof DdnElement)
		{
			element.assign(value);
			return;
		}

		const isScalar: boolean = _DdnSerializer._isScalar(value);
		if(!isScalar && context._stack.has(value as object)) { throw _DdnSerializer._error(context, element, "Circular reference."); }

		try
		{
			if(isScalar)
			{
				element.assign(value as DdnInput, (((typeof type === "object") && !Array.isArray(type)) ? (type as DdnEnum) : undefined));
				return;
			}

			element.assign(null);
			context._stack.add(value as object);
			_DdnSerializer._writeObject(context, value as object, type, element);
		}
		catch(ex)
		{
			if(ex instanceof SerializationError) { throw ex; }
			throw _DdnSerializer._error(context, element, "The value cannot be serialized.", ex);
		}
		finally { if(!isScalar) { context._stack.delete(value as object); } }
	}


	/**
	 * Serializes the members of an object.
	 *
	 * @param context - Serialization context.
	 * @param value - Object.
	 * @param element - Element.
	 * @throws {@link SerializationError}
	 * Thrown when a member cannot be serialized.
	 */
	public static serializeMembers(context: SerializationContext, value: object, element: DdnElement): void
	{
		for(const i of _DdnSerializer._getMembers(context, value, element))
		{
			if((i.direction & SerializationDirection.OUTBOUND) === 0) { continue; }
			_DdnSerializer.serialize(context, (value as Record<string, unknown>)[i.property], i.type, element.element(i.name));
		}
	}


	/**
	 * Deserializes a value.
	 *
	 * @param context - Serialization context.
	 * @param declared - Type.
	 * @param element - Element.
	 * @param existing - Existing value; it is returned if the element does not exist or is invalid. An object is filled.
	 * @returns Returns the value, or `undefined` if there is none.
	 * @throws {@link SerializationError}
	 * Thrown when the element cannot be deserialized.
	 */
	public static deserialize(context: SerializationContext, declared: DdnType, element: DdnElement, existing: unknown): unknown
	{
		if(!element.exists) { return existing; }
		if(element.isNull) { return ((existing === null) ? null : undefined); }

		const type: Exclude<DdnType, () => DdnClass> = _DdnSerializer._resolve(declared);
		if(type === DdnElement) { return element.clone(); }

		if(element.isRoot && element.isSection)
		{
			const value: DdnElement = element.element(_DdnSerializer._VALUE);
			const isList: boolean = (Array.isArray(type) && ((type.length === 1) || (type[0] === Set)));

			if(value.exists && (_DdnSerializer.isValueType(type) || (isList && !value.isSection)))
			{
				return _DdnSerializer.deserialize(context, type, value, existing);
			}
		}

		if(_DdnSerializer._isScalarType(type)) { return ((element.as(type) as unknown) ?? existing); }
		if(Array.isArray(type)) { return (_DdnSerializer._readCollection(context, type, element) ?? existing); }

		const cls: DdnClass = (element.isSection ? _DdnSerializer._readTypeName(context, type as DdnClass, element) : (type as DdnClass));
		const target: object | undefined = ((existing instanceof cls) ? existing : undefined);
		const custom: DdnSerializer<object> | undefined = _DdnSerializer._getSerializer(cls);

		if(custom !== undefined)
		{
			try
			{
				return custom.deserialize(element, target, context);
			}
			catch(ex)
			{
				if(ex instanceof SerializationError) { throw ex; }
				throw _DdnSerializer._error(context, element, `The custom serializer for ${cls.name} failed.`, ex);
			}
		}
		if(!element.isSection) { return existing; }

		const rval: object = (target ?? _DdnSerializer._create(context, cls, element));
		_DdnSerializer.deserializeMembers(context, rval, element);
		return rval;
	}


	/**
	 * Deserializes the members of an object.
	 *
	 * @param context - Serialization context.
	 * @param value - Object; members without element keep their values.
	 * @param element - Element.
	 * @throws {@link SerializationError}
	 * Thrown when a member cannot be deserialized.
	 */
	public static deserializeMembers(context: SerializationContext, value: object, element: DdnElement): void
	{
		for(const i of _DdnSerializer._getMembers(context, value, element))
		{
			const child: DdnElement = element.element(i.name);
			if(((i.direction & SerializationDirection.INBOUND) === 0) || !child.exists) { continue; }

			try
			{
				_DdnSerializer._readMember(context, value, i, child);
			}
			catch(ex)
			{
				if(ex instanceof SerializationError) { throw ex; }
				throw _DdnSerializer._error(context, child, `The member ${i.property} cannot be set.`, ex);
			}
		}
	}
}
