import type { DdnOptions } from "./DdnOptions.js";
import type { DdnEnum, DdnScalar, DdnType, DdnValueOf, DdnWiden } from "./DdnType.js";
import { SerializationContext } from "./SerializationContext.js";
import { _DdnParser } from "./_DdnParser.js";
import { _DdnSerializer } from "./_DdnSerializer.js";
import { _DdnText } from "./_DdnText.js";
import { _DdnValue } from "./_DdnValue.js";



/**
 * This type represents everything that can be written to a {@link DdnElement}.
 *
 * @remarks
 * `null` and `undefined` are written as NULL, collections of single values as ddn arrays. Other objects are serialized: maps,
 * plain objects, objects with members marked with {@link member}, and collections of them.
 */
export type DdnInput = DdnScalar | object | null | undefined;



/**
 * This class represents a ddn element.
 *
 * @remarks
 * An element is either a value or a section that contains other elements. Elements are addressed by paths
 * (`section/subsection/value`); absolute paths start with a slash, `.` denotes the current element and `..` the parent element.
 *
 * Reading a path that does not exist returns an element that is not part of the document yet ({@link DdnElement.exists} is
 * `false`). The element and its missing parents are added to the document when a value or a child element is written.
 *
 * Child elements keep their order.
 *
 * @example
 * ```ts
 * const cfg: DdnElement = new DdnElement("server { port = 5432; }");
 *
 * cfg.get("server/port", 1433);                            // 5432, or 1433 if there is no valid number
 * cfg.get("server/port", Number);                          // 5432, or undefined
 * cfg.set("window/size", [800, 600]);                      // creates the section
 *
 * for(const i of cfg.sections) { console.log(i.path); }    // /server, /window
 * ```
 */
export class DdnElement implements Iterable<DdnElement>
{
	//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////
	// private fields                                                                                                   //
	//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////

	/** Element name. */
	private _name: string = "";

	/** Parent element. */
	private _parent: DdnElement | undefined;

	/** Masked value text. */
	private _text: string = _DdnText.NULL;

	/** Child elements in order. */
	private _items: DdnElement[] = [];

	/** Child elements by name. */
	private readonly _index: Map<string, DdnElement> = new Map();

	/** Determines if the element is a section. */
	private _section: boolean = false;

	/** Determines if the element has not been added to its parent yet. */
	private _detached: boolean = false;

	/** Elements that have been defined more than once in parsed text. */
	private _duplicates: DdnElement[] = [];



	//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////
	// constructors                                                                                                     //
	//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////

	/**
	 * Creates a new instance of this class.
	 *
	 * @param text - ddn text; without text the element is empty.
	 */
	public constructor(text: string = "")
	{
		if(text !== "") { this.text = text; }
	}



	//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////
	// private static methods                                                                                           //
	//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////

	/**
	 * Creates an element.
	 *
	 * @param parent - Parent element.
	 * @param name - Name.
	 * @param detached - Determines if the element has not been added to its parent yet.
	 * @returns Returns the element.
	 */
	private static _create(parent: DdnElement | undefined, name: string, detached: boolean): DdnElement
	{
		const rval: DdnElement = new DdnElement();
		rval._parent = parent;
		rval._name = name;
		rval._detached = detached;

		return rval;
	}


	/**
	 * Compares strings by their character codes.
	 *
	 * @param a - String.
	 * @param b - String.
	 * @returns Returns a negative value if a precedes b, 0 if they are equal and a positive value if b precedes a.
	 */
	private static _compare(a: string, b: string): number
	{
		return ((a < b) ? -1 : ((a > b) ? 1 : 0));
	}


	/**
	 * Compares element names, comparing digit sequences numerically.
	 *
	 * @param a - Element.
	 * @param b - Element.
	 * @returns Returns a negative value if a precedes b, 0 if they are equal and a positive value if b precedes a.
	 */
	private static _compareNames(a: DdnElement, b: DdnElement): number
	{
		const pa: string[] = (a._name.match(/[0-9]+|[^0-9]/g) ?? []);
		const pb: string[] = (b._name.match(/[0-9]+|[^0-9]/g) ?? []);

		for(const [i, m] of pa.entries())
		{
			const n: string | undefined = pb[i];
			if(n === undefined) { return 1; }

			let rval: number;
			if(/[0-9]/.test(m) && /[0-9]/.test(n))
			{
				const na: string = m.replace(/^0+/, "");
				const nb: string = n.replace(/^0+/, "");
				rval = ((na.length - nb.length) || DdnElement._compare(na, nb));
			}
			else { rval = DdnElement._compare(m.charAt(0), n.charAt(0)); }

			if(rval !== 0) { return rval; }
		}

		return ((pa.length < pb.length) ? -1 : DdnElement._compare(a._name, b._name));
	}



	//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////
	// private properties                                                                                               //
	//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////

	/** Gets the existing element this element represents, adding it to the document if necessary. */
	private get _target(): DdnElement
	{
		if(!this._detached || (this._parent === undefined)) { return this; }

		const parent: DdnElement = this._parent._target;
		const existing: DdnElement | undefined = parent._index.get(this._name);
		if(existing !== undefined) { return existing; }

		parent._add(this);
		return this;
	}


	/**
	 * Gets the existing element this element represents.
	 *
	 * @remarks
	 * This is the element itself if it is part of the document, the element with the same path if this element has not been
	 * added yet but the path exists, or `undefined`.
	 */
	private get _existing(): DdnElement | undefined
	{
		return (this._detached ? this._parent?._existing?._index.get(this._name) : this);
	}


	/** Gets the element that provides the contents of this element. */
	private get _source(): DdnElement
	{
		return (this._existing ?? this);
	}



	//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////
	// private methods                                                                                                  //
	//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////

	/**
	 * Adds a child element. An existing element with the same name is replaced.
	 *
	 * @param child - Element.
	 */
	private _add(child: DdnElement): void
	{
		const existing: DdnElement | undefined = this._index.get(child._name);

		if(existing === undefined) { this._items.push(child); }
		else
		{
			this._items[this._items.indexOf(existing)] = child;
			existing._parent = undefined;
		}

		this._index.set(child._name, child);
		child._parent = this;
		child._detached = false;
		this._section = true;
	}


	/** Removes all child elements. */
	private _clearItems(): void
	{
		for(const i of this._items) { i._parent = undefined; }

		this._items = [];
		this._index.clear();
	}


	/**
	 * Copies the contents of an element to this element.
	 *
	 * @param source - Source element.
	 */
	private _copyFrom(source: DdnElement): void
	{
		const copy: DdnElement = source.clone();

		this._clearItems();
		this._text = copy._text;
		this._section = copy._section;

		for(const i of copy._items) { this._add(i); }
	}


	/**
	 * Writes the element.
	 *
	 * @param indent - Indentation level; -1 for a section whose elements are written without brackets.
	 * @param options - Options.
	 * @returns Returns the text.
	 */
	private _write(indent: number, options: Required<Omit<DdnOptions, "encoder">>): string
	{
		const ind: string = (options.multiLine ? options.indent.repeat(Math.max(indent, 0)) : "");
		const nl: string = (options.multiLine ? options.newLine : " ");

		if(!this._section && (indent >= 0))
		{
			if((this._name === "") || ((this._text === _DdnText.NULL) && options.ignoreNullElements)) { return ""; }
			return `${ind}${_DdnText.mask(this._name)} = ${this._text};${nl}`;
		}

		const items: DdnElement[] = this._items.filter(m => m._name !== "");
		if(options.ordered) { items.sort((m, n) => DdnElement._compareNames(m, n)); }

		let rval: string = "";
		let written: boolean = false;

		for(const i of [...items.filter(m => !m._section), ...items.filter(m => m._section)])
		{
			if(i._section && written && options.multiLine && options.sectionSpacing) { rval += nl; }
			rval += i._write(indent + 1, options);
			written = true;
		}

		if(indent < 0) { return rval; }
		return `${ind}${_DdnText.mask(this._name)}${options.multiLine ? `${nl}${ind}{${nl}` : " { "}${rval}${ind}}${nl}`;
	}



	//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////
	// public properties                                                                                                //
	//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////

	/**
	 * Gets or sets the element name.
	 *
	 * @throws RangeError
	 * Thrown when the parent element already contains an element with this name.
	 */
	public get name(): string
	{
		return this._name;
	}

	public set name(value: string)
	{
		if(value === this._name) { return; }

		const existing: DdnElement | undefined = this._existing;
		if((existing !== undefined) && (existing !== this)) { existing.name = value; }

		if(!this._detached && (this._parent !== undefined))
		{
			const index: Map<string, DdnElement> = this._parent._index;
			if(index.has(value)) { throw new RangeError(`An element named "${value}" already exists.`); }

			index.delete(this._name);
			index.set(value, this);
		}

		this._name = value;
	}


	/** Gets the parent element, or `undefined` for a root element. */
	public get parent(): DdnElement | undefined
	{
		return this._parent;
	}


	/** Gets the root element. */
	public get root(): DdnElement
	{
		return (this._parent?.root ?? this);
	}


	/** Gets the absolute path of the element. */
	public get path(): string
	{
		if(this._parent === undefined) { return "/"; }

		const parent: string = this._parent.path;
		return `${(parent === "/") ? "" : parent}/${_DdnText.mask(this._name)}`;
	}


	/** Gets if the element is a root element. */
	public get isRoot(): boolean
	{
		return (this._parent === undefined);
	}


	/**
	 * Gets if the element is part of the document.
	 *
	 * @remarks
	 * Elements returned for paths that do not exist are added to the document when a value or child is written.
	 */
	public get exists(): boolean
	{
		return (this._existing !== undefined);
	}


	/** Gets if the element is a section. This is the case if it contains elements or has been declared as a section in parsed text. */
	public get isSection(): boolean
	{
		return this._source._section;
	}


	/** Gets if the element has child elements. */
	public get hasElements(): boolean
	{
		return (this.elementCount > 0);
	}


	/** Gets the number of child elements. */
	public get elementCount(): number
	{
		return this._source._items.length;
	}


	/** Gets the child elements. The array is a copy, so the document can be changed in a loop. */
	public get elements(): DdnElement[]
	{
		return [...this._source._items];
	}


	/** Gets the child elements that are sections. */
	public get sections(): DdnElement[]
	{
		return this._source._items.filter(m => m._section);
	}


	/** Gets the child elements that are values. */
	public get values(): DdnElement[]
	{
		return this._source._items.filter(m => !m._section);
	}


	/** Gets if the element is NULL. Elements that do not exist are NULL, sections are not. */
	public get isNull(): boolean
	{
		const src: DdnElement = this._source;
		return ((src._text === _DdnText.NULL) && !src._section);
	}


	/**
	 * Gets or sets the element value.
	 *
	 * @remarks
	 * The value is read as a plain string; it is `undefined` for NULL and for sections. Arrays are returned as they are
	 * written, with comma-separated items. {@link DdnElement.as} returns other types.
	 *
	 * Every type that is supported by {@link DdnElement.assign} can be written.
	 */
	public get value(): string | undefined
	{
		return this.as();
	}

	public set value(value: DdnInput)
	{
		this.assign(value);
	}


	/** Gets the items of an array value as plain strings; NULL items are `null`. */
	public get items(): (string | null)[]
	{
		const src: DdnElement = this._source;
		if(src.isNull || src._section) { return []; }

		return _DdnText.splitList(src._text).map(m => ((m === _DdnText.NULL) ? null : _DdnText.unmask(m)));
	}


	/** Gets or sets the ddn text of the element. Setting the text replaces the contents of the element with the parsed elements. */
	public get text(): string
	{
		return this.toString();
	}

	public set text(value: string)
	{
		const tar: DdnElement = this._target;

		tar._clearItems();
		tar._text = _DdnText.NULL;
		tar._section = false;
		tar._duplicates = _DdnParser.parse(value, tar);
	}


	/**
	 * Gets the elements that have been defined more than once in the parsed text.
	 *
	 * @remarks
	 * Duplicate values replace the earlier value, duplicate sections are merged.
	 */
	public get parsedDuplicates(): DdnElement[]
	{
		return [...this._source._duplicates];
	}



	//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////
	// public methods                                                                                                   //
	//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////

	/**
	 * Gets a child element for the parser, creating it if necessary.
	 *
	 * @remarks
	 * A section that has been defined before is reused and receives the new elements; a value replaces an existing element of the
	 * same name.
	 *
	 * @param name - Name.
	 * @param section - Determines if the child is a section.
	 * @returns Returns the element, and if it has been defined before.
	 * @internal
	 */
	public _parseChild(name: string, section: boolean): { element: DdnElement, duplicate: boolean }
	{
		const existing: DdnElement | undefined = this._index.get(name);
		const element: DdnElement = (existing ?? DdnElement._create(this, name, false));

		if(existing === undefined) { this._add(element); }

		if(section) { element._text = _DdnText.NULL; }
		else { element._clearItems(); }
		element._section = section;

		return { element, duplicate: (existing !== undefined) };
	}


	/**
	 * Sets the masked value text of a value element.
	 *
	 * @param text - Masked text.
	 * @internal
	 */
	public _setText(text: string): void
	{
		this._target._text = text;
	}


	/**
	 * Makes the element a section, also if it has no elements.
	 *
	 * @internal
	 */
	public _makeSection(): void
	{
		const tar: DdnElement = this._target;

		tar._text = _DdnText.NULL;
		tar._section = true;
	}


	/**
	 * Gets an element by its path.
	 *
	 * @param path - Path.
	 * @returns Returns the element; if the path does not exist, an element that is not part of the document yet.
	 */
	public at(path: string): DdnElement
	{
		const { names, absolute } = _DdnText.parsePath(path);
		let rval: DdnElement = (absolute ? this.root : this);

		for(const i of names)
		{
			if(i === ".") { continue; }
			rval = ((i === "..") ? (rval._parent ?? rval) : rval.element(i));
		}

		return rval;
	}


	/**
	 * Gets a child element by name.
	 *
	 * @param name - Name; the name is not interpreted as a path.
	 * @returns Returns the element; if it does not exist, an element that is not part of the document yet.
	 */
	public element(name: string): DdnElement
	{
		return (this._source._index.get(name) ?? DdnElement._create(this, name, true));
	}


	/**
	 * Gets the element value as a string.
	 *
	 * @returns Returns the value, or `undefined` if the element is NULL, a section or does not exist.
	 */
	public as(): string | undefined;

	/**
	 * Gets the element value.
	 *
	 * @param type - Type, for example `Number`, `[Number]`, an enumeration or a class; see {@link DdnType}.
	 * @returns Returns the value, or `undefined` if the element is NULL, does not exist or cannot be converted.
	 * @throws {@link SerializationError}
	 * Thrown when a section cannot be deserialized into the type.
	 */
	public as<const T extends DdnType>(type: T): DdnValueOf<T> | undefined;

	/**
	 * Gets the element value.
	 *
	 * @param type - Type.
	 * @param defaultValue - Default value.
	 * @returns Returns the value, or the default value if the element has no value of the type.
	 */
	public as<const T extends DdnType>(type: T, defaultValue: NoInfer<DdnValueOf<T>>): DdnValueOf<T>;

	/**
	 * Gets the element value as an array of strings.
	 *
	 * @param defaultValue - Empty array.
	 * @returns Returns the items, or the empty array if the element has no value.
	 */
	public as(defaultValue: readonly never[]): string[];

	/**
	 * Gets the element value.
	 *
	 * @param defaultValue - Default value; it determines the type.
	 * @returns Returns the value, or the default value if the element has no value of the type.
	 */
	public as<T extends DdnScalar | readonly DdnScalar[]>(defaultValue: T): DdnWiden<T>;

	public as(type: DdnType | DdnScalar | readonly DdnScalar[] = String, defaultValue?: unknown): unknown
	{
		const typed: boolean = _DdnValue.isType(type);
		const t: DdnType = (typed ? type as DdnType : _DdnValue.getType(type));

		if(!_DdnSerializer.isValueType(t))
		{
			return (_DdnSerializer.deserialize(new SerializationContext({}), t, this, undefined) ?? defaultValue);
		}

		const src: DdnElement = this._source;
		const rval: unknown = (src._section ? undefined : _DdnValue.fromText(src._text, t));
		return (rval ?? (typed ? defaultValue : type));
	}


	/**
	 * Sets the element value.
	 *
	 * @param value - Value; elements are copied, objects are serialized, see {@link DdnInput}.
	 * @param type - Enumeration the value belongs to; its names are written instead of the values.
	 * @returns Returns this element.
	 * @throws TypeError
	 * Thrown when the value cannot be stored in ddn.
	 * @throws {@link SerializationError}
	 * Thrown when an object cannot be serialized.
	 */
	public assign(value: DdnInput, type?: DdnEnum): this
	{
		if(value instanceof DdnElement)
		{
			const src: DdnElement = value._source;
			const dst: DdnElement = this._target;
			if(src !== dst) { dst._copyFrom(src); }

			return this;
		}

		// An iterator can be read only once.
		const input: DdnInput = (((typeof value === "object") && (value !== null) && (Symbol.iterator in value) && ("next" in value)) ? [...(value as Iterable<unknown>)] : value);
		if(!_DdnSerializer.isValue(input))
		{
			_DdnSerializer.replace(input, this, m => new SerializationContext({}, m));
			return this;
		}

		// The value is converted first, so an invalid value does not change the document.
		const text: string = _DdnValue.toText(input, type);
		const tar: DdnElement = this._target;

		tar._clearItems();
		tar._section = false;
		tar._text = text;

		return this;
	}


	/**
	 * Gets the value of an element as a string.
	 *
	 * @param path - Path.
	 * @returns Returns the value, or `undefined` if the element is NULL, a section or does not exist.
	 */
	public get(path: string): string | undefined;

	/**
	 * Gets the value of an element.
	 *
	 * @param path - Path.
	 * @param type - Type, for example `Number`, `[Number]`, an enumeration or a class; see {@link DdnType}.
	 * @returns Returns the value, or `undefined` if the element is NULL, does not exist or cannot be converted.
	 * @throws {@link SerializationError}
	 * Thrown when a section cannot be deserialized into the type.
	 */
	public get<const T extends DdnType>(path: string, type: T): DdnValueOf<T> | undefined;

	/**
	 * Gets the value of an element.
	 *
	 * @param path - Path.
	 * @param type - Type.
	 * @param defaultValue - Default value.
	 * @returns Returns the value, or the default value if the element has no value of the type.
	 */
	public get<const T extends DdnType>(path: string, type: T, defaultValue: NoInfer<DdnValueOf<T>>): DdnValueOf<T>;

	/**
	 * Gets the value of an element as an array of strings.
	 *
	 * @param path - Path.
	 * @param defaultValue - Empty array.
	 * @returns Returns the items, or the empty array if the element has no value.
	 */
	public get(path: string, defaultValue: readonly never[]): string[];

	/**
	 * Gets the value of an element.
	 *
	 * @param path - Path.
	 * @param defaultValue - Default value; it determines the type.
	 * @returns Returns the value, or the default value if the element has no value of the type.
	 */
	public get<T extends DdnScalar | readonly DdnScalar[]>(path: string, defaultValue: T): DdnWiden<T>;

	public get(path: string, type: DdnType | DdnScalar | readonly DdnScalar[] = String, defaultValue?: unknown): unknown
	{
		return this.at(path).as(type as DdnType, defaultValue as never);
	}


	/**
	 * Sets the value of an element.
	 *
	 * @param path - Path; missing sections are created.
	 * @param value - Value; elements are copied, objects are serialized, see {@link DdnInput}.
	 * @param type - Enumeration the value belongs to; its names are written instead of the values.
	 * @returns Returns this element.
	 * @throws TypeError
	 * Thrown when the value cannot be stored in ddn.
	 * @throws {@link SerializationError}
	 * Thrown when an object cannot be serialized.
	 */
	public set(path: string, value: DdnInput, type?: DdnEnum): this
	{
		this.at(path).assign(value, type);
		return this;
	}


	/**
	 * Returns if an element exists.
	 *
	 * @param path - Path.
	 * @returns Returns `true` if the element exists, otherwise returns `false`.
	 */
	public contains(path: string): boolean
	{
		return this.at(path).exists;
	}


	/**
	 * Removes this element from its parent, or an element with a path.
	 *
	 * @remarks
	 * The removed element becomes a root element.
	 *
	 * @param path - Path; the default is this element.
	 * @returns Returns `true` if the element has been removed, `false` if it was not part of a document.
	 */
	public remove(path: string = "."): boolean
	{
		const elm: DdnElement = this.at(path);
		const src: DdnElement | undefined = elm._existing;
		const parent: DdnElement | undefined = src?._parent;

		if((src === undefined) || (parent === undefined)) { return false; }

		parent._items.splice(parent._items.indexOf(src), 1);
		parent._index.delete(src._name);
		src._parent = undefined;

		if(src !== elm)
		{
			elm._parent = undefined;
			elm._detached = false;
		}
		return true;
	}


	/** Removes all child elements and sets the value to NULL. */
	public clear(): void
	{
		const src: DdnElement | undefined = this._existing;
		if(src === undefined) { return; }

		src._clearItems();
		src._section = false;
		src._text = _DdnText.NULL;
	}


	/**
	 * Moves the element to another element.
	 *
	 * @param target - Target element; an existing element with the same name is replaced.
	 * @throws RangeError
	 * Thrown when the target is the element itself or one of its descendants.
	 */
	public moveTo(target: DdnElement): void
	{
		const src: DdnElement = this._source;

		for(let i: DdnElement | undefined = target._source; i !== undefined; i = i._parent?._source)
		{
			if(i === src) { throw new RangeError("An element cannot be moved into itself."); }
		}

		const tar: DdnElement = target._target;
		src.remove();
		tar._add(src);
	}


	/**
	 * Copies the element to another element.
	 *
	 * @param target - Target element; an existing element with the same name is replaced.
	 * @returns Returns the copy.
	 */
	public copyTo(target: DdnElement): DdnElement
	{
		const rval: DdnElement = this.clone();
		target._target._add(rval);

		return rval;
	}


	/**
	 * Merges the contents of another element into this element.
	 *
	 * @remarks
	 * Values of the source replace values of this element, sections are merged recursively. Elements that only exist in this
	 * element are kept.
	 *
	 * @param source - Source element.
	 */
	public merge(source: DdnElement): void
	{
		const src: DdnElement = source.clone();
		const tar: DdnElement = this._target;

		if(!src._section)
		{
			tar.assign(src);
			return;
		}

		if(!tar._section) { tar._text = _DdnText.NULL; }
		tar._section = true;

		for(const i of src._items)
		{
			const existing: DdnElement | undefined = tar._index.get(i._name);

			if(i._section && (existing !== undefined)) { existing.merge(i); }
			else { tar._add(i); }
		}
	}


	/**
	 * Creates a deep copy of the element.
	 *
	 * @returns Returns the copy; the copy is a root element.
	 */
	public clone(): DdnElement
	{
		const src: DdnElement = this._source;
		const rval: DdnElement = DdnElement._create(undefined, src._name, false);

		rval._text = src._text;
		for(const i of src._items) { rval._add(i.clone()); }
		rval._section = src._section;

		return rval;
	}



	//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////
	// [interface] Iterable                                                                                             //
	//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////

	/**
	 * Iterates over the child elements.
	 *
	 * @returns Returns an iterator; the document can be changed in the loop.
	 */
	public [Symbol.iterator](): Iterator<DdnElement>
	{
		return this.elements[Symbol.iterator]();
	}



	//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////
	// [override] Object                                                                                                //
	//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////

	/**
	 * Returns the ddn text of the element.
	 *
	 * @remarks
	 * For sections the text contains the child elements, for values the value statement (`name = value;`).
	 *
	 * @param options - Options.
	 * @returns Returns the text.
	 */
	public toString(options: DdnOptions = {}): string
	{
		const { multiLine = true, sectionSpacing = true, ignoreNullElements = false, ordered = true, indent = "    ", newLine = "\r\n" } = options;

		const src: DdnElement = this._source;
		const rval: string = src._write((src._section ? -1 : 0), { multiLine, sectionSpacing, ignoreNullElements, ordered, indent, newLine });

		const text: string = (multiLine ? rval : rval.trimEnd());

		return ((options.encoder === undefined) ? text : options.encoder.encodeString(text));
	}
}
