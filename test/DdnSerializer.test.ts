import { afterEach, describe, expect, expectTypeOf, test } from "vitest";

import { Ddn, DdnElement, FormatError, SerializationDirection, SerializationError, TypeNameHandling, member } from "../src/index.js";
import type { SerializationOptions } from "../src/index.js";



/** Days. */
enum Day
{
	SUNDAY = 0,
	MONDAY = 1,
	WEDNESDAY = 3,
	FRIDAY = 5
}



/** Address. */
class Address
{
	@member() public street: string = "";
	@member(String) public city?: string;


	public static create(street: string, city?: string): Address
	{
		const rval: Address = new Address();
		rval.street = street;
		if(city !== undefined) { rval.city = city; }

		return rval;
	}
}



/** Person. */
class Person
{
	@member() public name: string = "";
	@member() public age: number = 0;
	@member() public id: bigint = 0n;
	@member() public active: boolean = false;
	@member(Date) public birthday: Date | null = null;
	@member(Day) public dayOff: Day = Day.SUNDAY;
	@member([String]) public tags: string[] = [];
	@member(Address) public home?: Address | undefined;
	@member([Address]) public addresses: Address[] = [];
	@member([Map, String, Number]) public scores: Map<string, number> = new Map();

	public hidden: number = 9;
}



/** Class with several kinds of members. */
class Accessors
{
	#secret: number = 0;
	private _value: number = 0;

	@member([Number]) public readonly filled: number[] = [];
	@member(Address) public readonly inner: Address = new Address();
	@member(Number, { name: "renamed" }) public original: number = 0;
	@member(Number, { direction: SerializationDirection.OUTBOUND }) public writeOnly: number = 0;
	@member(Number, { direction: SerializationDirection.INBOUND }) public readOnly: number = 0;
	@member() public accessor auto: number = 0;
	@member() private _hidden: number = 0;


	@member([Set, String]) public get names(): ReadonlySet<string> { return this._names; }
	private readonly _names: Set<string> = new Set(["old"]);


	@member([Object, Number]) public get counts(): Record<string, number> { return this._counts; }
	private readonly _counts: Record<string, number> = { old: 1 };


	@member() public get secret(): number { return this.#secret; }
	public set secret(value: number) { this.#secret = value; }


	@member() public get computed(): string { return `${this._value}!`; }


	public get hidden(): number { return this._hidden; }
	public set hidden(value: number) { this._hidden = value; }
}



/** Animal. */
abstract class Animal
{
	@member() public name: string = "";
}



/** Dog. */
class Dog extends Animal
{
	@member() public barks: boolean = false;
}



/** Cat. */
class Cat extends Animal
{
	@member() public lives: number = 0;
}



/** Zoo. */
class Zoo
{
	@member([Animal]) public animals: Animal[] = [];
	@member(Animal) public star?: Animal;
}



/** Linked node. */
class Node
{
	@member(() => Node) public next?: Node;
	@member([() => Node]) public children: Node[] = [];
}



/** Collections. */
class Collections
{
	@member([[Number]]) public nested: number[][] = [];
	@member([Set, String]) public set: Set<string> = new Set();
	@member([String]) public readOnly: readonly string[] = [];
	@member([Map, Number, Address]) public byNumber: Map<number, Address> = new Map();
	@member([Object, String]) public record: Record<string, string> = {};
	@member([Map, String, [Number]]) public lists: ReadonlyMap<string, readonly number[]> = new Map();
	@member([Map, Day, Boolean]) public days: Map<Day, boolean> = new Map();
	@member([Day]) public dayList: Day[] = [];
	@member() public data: DdnElement = Ddn.create();
}



/** Color without marked members. */
class Color
{
	public constructor(public readonly r: number, public readonly g: number)
	{}
}



/** Theme. */
class Theme
{
	@member(Color) public fore: Color = new Color(1, 2);
	@member([Color]) public palette: Color[] = [];
}



/**
 * Writes and reads a value.
 *
 * @param element - Element.
 * @returns Returns an element parsed from the text of the element.
 */
function reparse(element: DdnElement): DdnElement
{
	return Ddn.create(element.toString());
}


/**
 * Gets the text of an element in a single line.
 *
 * @param element - Element.
 * @returns Returns the text.
 */
function line(element: DdnElement): string
{
	return element.toString({ ...Ddn.SINGLE_LINE, ordered: false });
}


/**
 * Gets the error a function throws.
 *
 * @param action - Function.
 * @returns Returns the error.
 */
function catchError(action: () => unknown): SerializationError
{
	try
	{
		action();
	}
	catch(ex)
	{
		expect(ex).toBeInstanceOf(SerializationError);
		return (ex as SerializationError);
	}
	throw new Error("No error has been thrown.");
}


/**
 * Creates a person.
 *
 * @returns Returns the person.
 */
function createPerson(): Person
{
	const rval: Person = new Person();

	rval.name = "Debbie / \"Deb\"; {x} = y";
	rval.age = 37;
	rval.id = 9007199254740993n;
	rval.active = true;
	rval.birthday = new Date(1988, 3, 3);
	rval.dayOff = Day.FRIDAY;
	rval.tags = ["a", "b, c", ""];
	rval.home = Address.create("Main Street 1", "Vienna");
	rval.addresses = [Address.create("One"), Address.create("Two", "Graz")];
	rval.scores = new Map([["math", 1], ["a/b", 2], ["x y", 3]]);

	return rval;
}



describe("DdnSerializer", () =>
{
	afterEach(() =>
	{
		Ddn.unregisterSerializer(Color);
		Ddn.unregisterSerializer(Animal);
		Ddn.unregisterSerializer(Date);
	});



	describe("objects", () =>
	{
		test("round trip", () =>
		{
			const person: Person = createPerson();
			const result: Person | undefined = Ddn.deserialize(Person, reparse(Ddn.serialize(person)));

			expect(result).toBeInstanceOf(Person);
			expect(result).toEqual(person);
			expect(result?.addresses[0]).toBeInstanceOf(Address);
		});


		test("structure", () =>
		{
			const ddn: DdnElement = Ddn.serialize(createPerson());

			expect(ddn.get("age")).toBe("37");
			expect(ddn.get("dayOff")).toBe("FRIDAY");
			expect(ddn.get("home/city")).toBe("Vienna");
			expect(ddn.at("addresses").element("1").get("street")).toBe("Two");
			expect(ddn.at("scores").element("a/b").as(Number)).toBe(2);
			expect(ddn.at("tags").isSection).toBe(false);
			expect(ddn.at("hidden").exists).toBe(false);
			expect(ddn.at("$type").exists).toBe(false);
		});


		test("missing and invalid elements keep defaults, unknown elements are ignored", () =>
		{
			const person: Person | undefined = Ddn.deserialize(Person, Ddn.create("name = n; age = abc; x = 1; y { z = 2; } home = 5; tags { }"));

			expect(person?.name).toBe("n");
			expect(person?.age).toBe(0);
			expect(person?.home).toBeUndefined();
			expect(person?.tags).toEqual([]);
		});


		test("fills an existing object", () =>
		{
			const person: Person = createPerson();
			const home: Address | undefined = person.home;
			Ddn.deserializeInto(person, Ddn.create("age = 6; home { city = Linz; }"));

			expect(person.age).toBe(6);
			expect(person.home).toBe(home);
			expect(home?.street).toBe("Main Street 1");
			expect(home?.city).toBe("Linz");
			expect(person.tags).toHaveLength(3);
		});


		test("NULL members", () =>
		{
			const ddn: DdnElement = Ddn.serialize(new Person());
			expect(ddn.at("home").isNull).toBe(true);
			expect(ddn.at("birthday").isNull).toBe(true);

			const person: Person = createPerson();
			Ddn.deserializeInto(person, reparse(ddn));
			expect(person.home).toBeUndefined();
			expect(person.birthday).toBeUndefined();
			expect(Ddn.deserialize(Person, ddn)?.birthday).toBeNull();
		});


		test("plain objects", () =>
		{
			const ddn: DdnElement = Ddn.serialize({ a: 1, b: [1, 2], c: { d: "x", e: undefined }, f: (): number => 1, g: [{ h: 1 }], i: createPerson().home });

			expect(line(ddn)).toBe("a = 1; b = 1, 2; c { d = x; e = \\0; } g { 0 { h = 1; } } i { street = Main Street 1; city = Vienna; }");
			expect(line(Ddn.serialize(Object.assign(Object.create(null) as object, { a: 1 })))).toBe("a = 1;");
		});


		test("classes without members", () =>
		{
			expect(catchError(() => Ddn.serialize({ a: { b: new Color(1, 2) } })).message).toMatch(/Color.*@member.*\(\/a\/b\)$/);
			expect(catchError(() => Ddn.deserialize(Color, Ddn.create("r = 1;"))).message).toMatch(/Color.*@member/);
		});


		test("classes that cannot be created", () =>
		{
			/** Class with a constructor that needs a parameter. */
			class Strict
			{
				@member() public length: number;

				public constructor(text: string) { this.length = text.length; }
			}

			expect(catchError(() => Ddn.deserialize(Strict, Ddn.create("length = 1;"))).cause).toBeInstanceOf(TypeError);
		});
	});



	describe("root elements", () =>
	{
		test("single values and arrays use the element value", () =>
		{
			expect(line(Ddn.serialize(42))).toBe("value = 42;");
			expect(Ddn.deserialize(Number, reparse(Ddn.serialize(42)))).toBe(42);
			expect(Ddn.deserialize(String, Ddn.serialize("hello"))).toBe("hello");
			expect(line(Ddn.serialize([1, 2, 3]))).toBe("value = 1, 2, 3;");
			expect(Ddn.deserialize([Number], Ddn.serialize([1, 2, 3]))).toEqual([1, 2, 3]);
			expect(Ddn.deserialize([Set, Number], Ddn.serialize(new Set([1, 2])))).toEqual(new Set([1, 2]));
			expect(Ddn.deserialize([Address], reparse(Ddn.serialize([])))).toEqual([]);
			expect(line(Ddn.serialize(null))).toBe("value = \\0;");
			expect(Ddn.deserialize(Number, Ddn.serialize(null))).toBeUndefined();
		});


		test("collections", () =>
		{
			const list: Address[] = [Address.create("A"), Address.create("B")];
			expect(Ddn.deserialize([Address], reparse(Ddn.serialize(list)))).toEqual(list);
			expect(Ddn.deserialize([Set, Address], reparse(Ddn.serialize(new Set(list))))).toEqual(new Set(list));

			const map: Map<string, number> = new Map([["pi", 3.14], ["value", 2.72]]);
			expect(Ddn.deserialize([Map, String, Number], reparse(Ddn.serialize(map)))).toEqual(map);
			expect(Ddn.deserialize([Object, Number], reparse(Ddn.serialize({ value: 1 })))).toEqual({ value: 1 });
		});


		test("elements", () =>
		{
			expect(line(Ddn.serialize(Ddn.create("a = 1;")))).toBe("a = 1;");
			expect(line(Ddn.serialize(Ddn.create("a = 1;").at("a")))).toBe("value = 1;");
			expect(line(Ddn.serialize(Ddn.create()))).toBe("");
		});


		test("missing elements", () =>
		{
			expect(Ddn.deserialize(Person, Ddn.create().at("nothing"))).toBeUndefined();
			expect(Ddn.deserialize(Number, Ddn.create().at("nothing"))).toBeUndefined();
			expect(Ddn.deserialize(Person, Ddn.create())).toBeUndefined();
		});


		test("replaces the contents of an element", () =>
		{
			const ddn: DdnElement = Ddn.create("old = 1; s { x = 2; }");
			Ddn.serializeTo(Address.create("a"), ddn.at("s"));
			Ddn.serializeTo(5, ddn.at("a/b"));
			expect(line(ddn)).toBe("old = 1; s { street = a; city = \\0; } a { b = 5; }");

			const error: SerializationError = catchError(() => { Ddn.serializeTo({ x: { y: new WeakMap() } }, ddn.at("s")); });
			expect(error.message).toMatch(/\(\/s\/x\/y\)$/);
			expect(ddn.get("s/street")).toBe("a");
		});
	});



	describe("members", () =>
	{
		test("are written", () =>
		{
			const value: Accessors = new Accessors();
			value.filled.push(1);
			value.inner.street = "S";
			value.original = 7;
			value.writeOnly = 8;
			value.auto = 5;
			value.hidden = 6;
			value.secret = 4;

			const ddn: DdnElement = Ddn.serialize(value);
			expect(ddn.elements.map(m => m.name).sort()).toEqual(["_hidden", "auto", "computed", "counts", "filled", "inner", "names", "renamed", "secret", "writeOnly"]);
			expect(ddn.get("filled")).toBe("1");
			expect(ddn.get("inner/street")).toBe("S");
			expect(ddn.get("renamed")).toBe("7");
			expect(ddn.get("secret")).toBe("4");
			expect(ddn.get("computed")).toBe("0!");
		});


		test("are read", () =>
		{
			const value: Accessors = new Accessors();
			const { filled, inner, names, counts } = value;
			filled.push(1, 2, 3);
			Ddn.deserializeInto(value, Ddn.create("filled = 9; inner { street = s; } renamed = 6; writeOnly = 7; readOnly = 8; auto = 5; _hidden = 4; " +
				"names = a, b; counts { x = 2; } secret = 3; computed = x;"));

			expect(value.filled).toEqual([9]);
			expect(value.inner).toBe(inner);
			expect(inner.street).toBe("s");
			expect(value.original).toBe(6);
			expect(value.writeOnly).toBe(0);
			expect(value.readOnly).toBe(8);
			expect(value.auto).toBe(5);
			expect(value.hidden).toBe(4);
			expect(value.names).toBe(names);
			expect(names).toEqual(new Set(["a", "b"]));
			expect(value.counts).toBe(counts);
			expect(counts).toEqual({ x: 2 });
			expect(value.secret).toBe(3);
			expect(value.computed).toBe("0!");
		});


		test("are inherited and can be replaced", () =>
		{
			/** Derived class. */
			class Derived extends Address
			{
				@member(String, { name: "road" }) public override street: string = "x";
				@member() public zip: number = 1;
			}

			expect(line(Ddn.serialize(new Derived()))).toBe("road = x; city = \\0; zip = 1;");
			expect(line(Ddn.serialize(new Address()))).toBe("street = ; city = \\0;");
		});


		test("setters that throw", () =>
		{
			/** Class with a setter that throws. */
			class Throwing
			{
				@member() public get value(): number { return 1; }
				public set value(_: number) { throw new RangeError("Too large."); }
			}

			const error: SerializationError = catchError(() => Ddn.deserialize(Throwing, Ddn.create("value = 2;")));
			expect(error.cause).toBeInstanceOf(RangeError);
			expect(error.message).toMatch(/value/);
		});


		test("invalid declarations", () =>
		{
			expect(() => class { @member(Number) public static a: number = 1; }).toThrow(TypeError);
			expect(() => class { @member(Number) #a: number = 1; public get a(): number { return this.#a; } }).toThrow(TypeError);
			expect(() => class { @member(Number, { name: "" }) public a: number = 1; }).toThrow(TypeError);
			expect(() => class { @member(Number, { name: "$type" }) public a: number = 1; }).toThrow(TypeError);
			expect(() => class { @member() public a: number = 1; @member(Number, { name: "a" }) public b: number = 1; }).toThrow(TypeError);
		});


		test("types are checked by the compiler", () =>
		{
			/** Class with wrong types. */
			class Wrong
			{
				// @ts-expect-error A string is not a number.
				@member(Number) public a: string = "";

				// @ts-expect-error Optional members need a type.
				@member() public b?: string;

				// @ts-expect-error Enumerations need a type.
				@member() public c: Day = Day.MONDAY;

				// @ts-expect-error Arrays need a type.
				@member() public d: number[] = [];

				// @ts-expect-error The class is different.
				@member([Person]) public e: Address[] = [];
			}
			expect(new Wrong().a).toBe("");

			expectTypeOf(Ddn.deserialize(Person, Ddn.create())).toEqualTypeOf<Person | undefined>();
			expectTypeOf(Ddn.deserialize([Address], Ddn.create())).toEqualTypeOf<Address[] | undefined>();
			expectTypeOf(Ddn.deserialize([Map, Number, [Address]], Ddn.create())).toEqualTypeOf<Map<number, Address[]> | undefined>();
			expectTypeOf(Ddn.deserialize(() => Address, Ddn.create())).toEqualTypeOf<Address | undefined>();
			expectTypeOf(Ddn.create().get("a", Address)).toEqualTypeOf<Address | undefined>();
		});
	});



	describe("collections", () =>
	{
		test("round trip", () =>
		{
			const value: Collections = new Collections();
			value.nested = [[1, 2], [], [3]];
			value.set = new Set(["x", "y"]);
			value.readOnly = ["r1", "r2"];
			value.byNumber = new Map([[10, Address.create("ten")], [2, Address.create("two")]]);
			value.record = { k: "v", "{odd} = key;": "w", "\\0": "z" };
			value.lists = new Map([["a", [1, 2]], ["b", []]]);
			value.days = new Map([[Day.FRIDAY, true]]);
			value.dayList = [Day.MONDAY, Day.FRIDAY];
			value.data = Ddn.create("a = 1; b { c = 2; }");

			const ddn: DdnElement = Ddn.serialize(value);
			expect(ddn.get("days/FRIDAY")).toBe("true");
			expect(ddn.get("dayList")).toBe("MONDAY, FRIDAY");

			const result: Collections | undefined = Ddn.deserialize(Collections, reparse(ddn));
			expect(result?.data.toString()).toBe(value.data.toString());
			expect(result?.data.isRoot).toBe(true);
			expect({ ...result, data: undefined }).toEqual({ ...value, data: undefined });
		});


		test("items are ordered by index", () =>
		{
			const list: Address[] | undefined = Ddn.deserialize([Address], Ddn.create("10 { street = c; } 2 { street = b; } x { street = d; } 1 { street = a; }"));
			expect(list?.map(m => m.street)).toEqual(["a", "b", "c", "d"]);
			expect(Ddn.create("x { 1 = 6; 0 = 5; }").at("x").as([Set, Number])).toEqual(new Set([5, 6]));
		});


		test("invalid items and keys", () =>
		{
			expect(catchError(() => Ddn.deserialize([Map, Number, Number], Ddn.create("abc = 1;"))).message).toMatch(/\(\/abc\)$/);
			expect(catchError(() => Ddn.deserialize([Map, Number, Number], Ddn.create("1 = 1; 01 = 1;"))).message).toMatch(/01/);
			expect(catchError(() => Ddn.deserialize([Object, Number], Ddn.create("a = x;"))).message).toMatch(/\(\/a\)$/);
			expect(catchError(() => Ddn.deserialize([Address], Ddn.create("0 { street = a; } 1 = \\0;"))).message).toMatch(/\(\/1\)$/);
			catchError(() => Ddn.serialize(new Map([[new Address(), 1]])));
			catchError(() => Ddn.serialize(new Map([["", 1]])));
			catchError(() => Ddn.serialize({ $type: 1 }));
			catchError(() => Ddn.serialize(new Map<unknown, number>([[1, 1], ["1", 2]])));
		});


		test("does not change prototypes", () =>
		{
			const result: Record<string, unknown> | undefined = Ddn.deserialize([Object, [Object, Number]], Ddn.create("__proto__ { polluted = 1; } a { b = 1; }"));

			expect(Object.getPrototypeOf(result)).toBe(Object.prototype);
			expect(Object.keys(result ?? {}).sort()).toEqual(["__proto__", "a"]);
			expect(({} as Record<string, unknown>).polluted).toBeUndefined();
		});
	});



	describe("type names", () =>
	{
		const options: SerializationOptions = { typeNames: TypeNameHandling.AUTO, types: { dog: Dog, cat: Cat, zoo: Zoo, address: Address } };


		/**
		 * Creates a zoo.
		 *
		 * @returns Returns the zoo.
		 */
		function createZoo(): Zoo
		{
			const rval: Zoo = new Zoo();
			rval.animals = [Object.assign(new Dog(), { name: "Rex", barks: true }), Object.assign(new Cat(), { name: "Kit" })];
			rval.star = Object.assign(new Cat(), { name: "Tom", lives: 9 });

			return rval;
		}


		test("are written when needed and read", () =>
		{
			const ddn: DdnElement = Ddn.serialize(createZoo(), options);
			expect(ddn.at("$type").exists).toBe(false);
			expect(ddn.get("star/$type")).toBe("cat");

			const result: Zoo | undefined = Ddn.deserialize(Zoo, reparse(ddn), options);
			expect(result).toEqual(createZoo());
			expect(result?.star).toBeInstanceOf(Cat);
		});


		test("are written for all objects", () =>
		{
			const ddn: DdnElement = Ddn.serialize(createZoo(), { ...options, typeNames: TypeNameHandling.ALL });
			expect(ddn.get("$type")).toBe("zoo");
			expect(Ddn.deserialize(Zoo, ddn, options)).toEqual(createZoo());
			expect(Ddn.deserialize(Address, Ddn.create("$type = nothing; street = s;"))?.street).toBe("s");
		});


		test("errors", () =>
		{
			const read = (text: string): SerializationError => catchError(() => Ddn.deserialize(Zoo, Ddn.create(text), options));

			expect(read("star { $type = unknown; }").message).toMatch(/unknown.*\(\/star\)$/);
			expect(read("star { $type = toString; }").message).toMatch(/toString/);
			expect(read("star { $type = address; }").message).toMatch(/Address.*Animal/);
			expect(catchError(() => Ddn.serialize(createZoo(), { typeNames: TypeNameHandling.AUTO })).message).toMatch(/Dog.*\(\/animals\/0\)$/);
			catchError(() => Ddn.serialize(createZoo(), { typeNames: TypeNameHandling.ALL }));
		});
	});



	describe("references", () =>
	{
		test("nested objects of the same class", () =>
		{
			const node: Node = new Node();
			node.next = new Node();
			node.children = [new Node(), new Node()];

			expect(Ddn.deserialize(Node, reparse(Ddn.serialize(node)))).toEqual(node);
		});


		test("circular references", () =>
		{
			const node: Node = new Node();
			node.next = new Node();
			node.next.next = node;
			expect(catchError(() => Ddn.serialize(node)).message).toMatch(/\(\/next\/next\)$/);

			const list: unknown[] = [];
			list.push(list);
			catchError(() => Ddn.serialize(list));
		});


		test("shared references", () =>
		{
			const address: Address = Address.create("same");
			expect(Ddn.serialize([address, address]).get("1/street")).toBe("same");
		});
	});



	describe("custom serializers", () =>
	{
		/** Registers a serializer for colors. */
		function registerColor(): void
		{
			Ddn.registerSerializer(Color, {
				serialize: (value, element) => { element.assign([value.r, value.g]); },
				deserialize: element =>
				{
					const [r, g] = element.as([Number], []);
					if((r === undefined) || (g === undefined)) { throw new FormatError("Invalid color."); }

					return new Color(r, g);
				}
			});
		}


		test("write single values", () =>
		{
			registerColor();
			const theme: Theme = new Theme();
			theme.palette = [new Color(3, 4)];

			const ddn: DdnElement = Ddn.serialize(theme);
			expect(line(ddn)).toBe("fore = 1, 2; palette { 0 = 3, 4; }");
			expect(Ddn.deserialize(Theme, reparse(ddn))).toEqual(theme);
			expect(Ddn.create().set("a", new Color(5, 6)).get("a", Color)).toEqual(new Color(5, 6));
			catchError(() => Ddn.serialize(new Color(1, 2)));

			expect(Ddn.unregisterSerializer(Color)).toBe(true);
			expect(Ddn.unregisterSerializer(Color)).toBe(false);
		});


		test("are used for derived classes and can use the members", () =>
		{
			Ddn.registerSerializer(Animal, {
				serialize: (value, element, context) =>
				{
					context.serializeMembers(value, element);
					element.set("kind", value.constructor.name);
					context.serialize(Address.create("s"), element.at("place"));
				},
				deserialize: (element, existing, context) =>
				{
					const rval: Animal = (existing ?? ((element.get("kind") === "Dog") ? new Dog() : new Cat()));
					context.deserializeMembers(rval, element);
					rval.name += context.deserialize(Address, element.at("place"))?.street;

					return rval;
				}
			});

			const zoo: Zoo = new Zoo();
			zoo.star = Object.assign(new Dog(), { name: "Rex", barks: true });

			const result: Zoo | undefined = Ddn.deserialize(Zoo, reparse(Ddn.serialize(zoo)));
			expect(result?.star).toEqual(Object.assign(new Dog(), { name: "Rexs", barks: true }));
		});


		test("replace the format of single values", () =>
		{
			Ddn.registerSerializer(Date, {
				serialize: (value, element) => { element.assign(value.getTime()); },
				deserialize: element => new Date(element.as(0))
			});

			const person: Person = new Person();
			person.birthday = new Date(5000);
			const ddn: DdnElement = Ddn.serialize(person);
			expect(ddn.get("birthday")).toBe("5000");
			expect(Ddn.deserialize(Person, ddn)?.birthday).toEqual(new Date(5000));
		});


		test("errors are wrapped", () =>
		{
			registerColor();
			const error: SerializationError = catchError(() => Ddn.deserialize(Theme, Ddn.create("fore = bad;")));
			expect(error.cause).toBeInstanceOf(FormatError);
			expect(error.message).toMatch(/Color.*\(\/fore\)$/);
		});
	});



	describe("elements", () =>
	{
		test("get and set objects", () =>
		{
			const ddn: DdnElement = Ddn.create();
			ddn.set("people/debbie", createPerson());
			ddn.set("scores", new Map([["a", 1]]));
			ddn.set("list", [1, 2].values());
			ddn.set("addresses", [Address.create("a")].values());

			expect(ddn.get("people/debbie/home/city")).toBe("Vienna");
			expect(ddn.get("people/debbie", Person)).toEqual(createPerson());
			expect(ddn.get("scores", [Map, String, Number])?.get("a")).toBe(1);
			expect(ddn.get("people/nobody", Person)).toBeUndefined();
			expect(ddn.get("people/nobody", Address, Address.create("x")).street).toBe("x");
			expect(ddn.get("list")).toBe("1, 2");
			expect(ddn.get("addresses", [Address])?.[0]?.street).toBe("a");
			expect(ddn.get("scores", Number)).toBeUndefined();
			expect(ddn.get("scores")).toBeUndefined();
		});


		test("copies elements between documents", () =>
		{
			const copy: unknown = Ddn.create("a { b = 1; }").get("a", DdnElement);
			expect(copy).toBeInstanceOf(DdnElement);
			expect((copy as DdnElement).get("b", Number)).toBe(1);
		});
	});
});
