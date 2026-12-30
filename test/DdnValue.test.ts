import { describe, expect, expectTypeOf, test } from "vitest";

import { Ddn, type DdnElement } from "../src/index.js";



/** Days of the week. */
enum Day
{
	SUNDAY = 0,
	MONDAY = 1,
	FRIDAY = 5
}


/** Access rights. */
enum Access
{
	NONE = 0,
	READ = 1,
	WRITE = 2,
	READ_WRITE = 3,
	EXECUTE = 4
}


/** Log levels. */
enum Level
{
	DEBUG = "dbg",
	ERROR = "err"
}


/**
 * Writes a value and reads the document again.
 *
 * @param value - Value.
 * @returns Returns the element that contains the value.
 */
function roundTrip(value: Parameters<DdnElement["assign"]>[0]): DdnElement
{
	return Ddn.create(Ddn.create().set("v", value).toString()).at("v");
}



describe("ddn values", () =>
{
	describe("types", () =>
	{
		test("have the type of the parameter", () =>
		{
			const ddn: DdnElement = Ddn.create("n = 5; s = x; a = 1, 2; d = friday;");

			expectTypeOf(ddn.get("n")).toEqualTypeOf<string | undefined>();
			expectTypeOf(ddn.get("n", 7)).toEqualTypeOf<number>();
			expectTypeOf(ddn.get("n", 7n)).toEqualTypeOf<bigint>();
			expectTypeOf(ddn.get("n", true)).toEqualTypeOf<boolean>();
			expectTypeOf(ddn.get("n", Number)).toEqualTypeOf<number | undefined>();
			expectTypeOf(ddn.get("n", Number, 7)).toEqualTypeOf<number>();
			expectTypeOf(ddn.get("a", [Number])).toEqualTypeOf<number[] | undefined>();
			expectTypeOf(ddn.get("a", [800, 600])).toEqualTypeOf<number[]>();
			expectTypeOf(ddn.get("a", [])).toEqualTypeOf<string[]>();
			expectTypeOf(ddn.get("d", Day)).toEqualTypeOf<Day | undefined>();
			expectTypeOf(ddn.get("d", Day, Day.SUNDAY)).toEqualTypeOf<Day>();
			expectTypeOf(ddn.get("d", new Date())).toEqualTypeOf<Date>();

			expect(ddn.get("n")).toBe("5");
			expect(ddn.get("n", 7)).toBe(5);
			expect(ddn.get("n", 7n)).toBe(5n);
			expect(ddn.get("n", "")).toBe("5");
			expect(ddn.get("a", [800, 600])).toEqual([1, 2]);
			expect(ddn.get("a", [])).toEqual(["1", "2"]);
			expect(ddn.get("d", Day, Day.SUNDAY)).toBe(Day.FRIDAY);

			const days: Day[] = ddn.get("d", [Day], []);
			expect(days).toEqual([Day.FRIDAY]);
		});


		test("fall back to the default if the value is missing or invalid", () =>
		{
			const ddn: DdnElement = Ddn.create("a = abc; b = 1,5; d = ; n = \\0; s { x = 1; } i = 1, x; j = 1, \\0;");

			for(const i of ["a", "b", "d", "n", "s", "missing", "missing/x"])
			{
				expect(ddn.get(i, 7)).toBe(7);
				expect(ddn.get(i, Number)).toBeUndefined();
				expect(ddn.get(i, Number, 8)).toBe(8);
			}
			expect(ddn.get("d")).toBe("");
			expect(ddn.get("n", "default")).toBe("default");
			expect(ddn.get("s")).toBeUndefined();
			expect(ddn.get("n", [Number])).toBeUndefined();
			expect(ddn.get("i", [Number])).toBeUndefined();
			expect(ddn.get("j", [9])).toEqual([9]);
			expect(ddn.get("missing", Boolean, false)).toBe(false);
		});
	});



	describe("numbers", () =>
	{
		test.each([
			{ text: "42", expected: 42 },
			{ text: "-42", expected: -42 },
			{ text: "+1.5", expected: 1.5 },
			{ text: ".5", expected: 0.5 },
			{ text: "-.25", expected: -0.25 },
			{ text: "1e3", expected: 1000 },
			{ text: "6.02214076E+23", expected: 6.02214076e23 },
			{ text: "Infinity", expected: Infinity },
			{ text: "NaN", expected: NaN },
			{ text: "0x10", expected: undefined },
			{ text: "1_000", expected: undefined },
			{ text: "1 000", expected: undefined },
			{ text: "e5", expected: undefined }
		])("are read: $text", ({ text, expected }) =>
		{
			expect(Ddn.create(`v = ${text};`).get("v", Number)).toBe(expected);
		});


		test("keep their exact value", () =>
		{
			const values: number[] = [0.1, 1 / 3, Number.MAX_VALUE, Number.MIN_VALUE, -0, 1e-300, 1e21, Number.MAX_SAFE_INTEGER, Infinity];

			expect(roundTrip(values).as([Number])).toEqual(values);
		});


		test("keep all 64 bits as bigint", () =>
		{
			const values: bigint[] = [9223372036854775807n, -9223372036854775808n, 18446744073709551615n];

			expect(roundTrip(values).as([BigInt])).toEqual(values);
			expect(Ddn.create("v = 1.5;").get("v", BigInt)).toBeUndefined();
			expect(Ddn.create("v = +5;").get("v", BigInt)).toBe(5n);
		});
	});



	describe("Booleans", () =>
	{
		test("are read from words and numbers", () =>
		{
			const read = (s: string): boolean | undefined => Ddn.create(`v = ${s};`).get("v", Boolean);

			for(const i of ["true", "True", "yes", "ON", "1", "-1"]) { expect(read(i)).toBe(true); }
			for(const i of ["false", "no", "Off", "0", "000"]) { expect(read(i)).toBe(false); }
			for(const i of ["maybe", "", "1.5"]) { expect(read(i)).toBeUndefined(); }
		});


		test("are written as words", () =>
		{
			expect(Ddn.create().set("x", [true, false]).toString()).toBe("x = true, false;\r\n");
		});
	});



	describe("strings", () =>
	{
		test.each(["plain", "  padded  ", "a=b;c,d{e}f/g\\h", "tab\there", "", " ", "   ", "//comment?", "/*x*/", "\\0", "ä€😀", "\u00a0x\u00a0y"])("are masked and read back: %j", s =>
		{
			expect(roundTrip(s).as(String, "missing")).toBe(s.replace(/^\u00a0/, ""));
		});


		test("have the line break of JavaScript", () =>
		{
			expect(roundTrip("line1\r\nline2\nline3\rline4").value).toBe("line1\nline2\nline3\nline4");
		});


		test("read arrays as they are written", () =>
		{
			const elm: DdnElement = Ddn.create(String.raw`v = Peter, Paul\, Mary, \0;`).at("v");

			expect(elm.value).toBe("Peter, Paul, Mary, ");
			expect(elm.items).toEqual(["Peter", "Paul, Mary", null]);
		});
	});



	describe("dates", () =>
	{
		test.each([
			{ text: "1977-08-14 15:27:22.926+02:00", expected: "1977-08-14T13:27:22.926Z" },
			{ text: "1977-08-14 15:27:22.926-05:30", expected: "1977-08-14T20:57:22.926Z" },
			{ text: "1977-08-14T15:27:22Z", expected: "1977-08-14T15:27:22.000Z" },
			{ text: "1977-08-14 15:27:22+0200", expected: "1977-08-14T13:27:22.000Z" },
			{ text: "2026-10-19T10:00Z", expected: "2026-10-19T10:00:00.000Z" },
			{ text: "1977-08-14 15:27:22.1234567+00:00", expected: "1977-08-14T15:27:22.123Z" },
			{ text: "0050-01-01 00:00Z", expected: "0050-01-01T00:00:00.000Z" }
		])("are read with time zone: $text", ({ text, expected }) =>
		{
			expect(Ddn.create(`v = ${text};`).get("v", Date)?.toISOString()).toBe(expected);
		});


		test("are local times without time zone", () =>
		{
			const ddn: DdnElement = Ddn.create("a = 1977-08-14; b = 1977-08-14 15:27; c = 1977-08-14 15:27:22.926;");

			expect(ddn.get("a", Date)).toEqual(new Date(1977, 7, 14));
			expect(ddn.get("b", Date)).toEqual(new Date(1977, 7, 14, 15, 27));
			expect(ddn.get("c", Date)).toEqual(new Date(1977, 7, 14, 15, 27, 22, 926));
		});


		test.each(["14.08.1977", "1977-13-01", "2025-02-29", "0000-01-01", "2025-01-01 24:00", "2025-01-01 10:60", "2025-01-01 10:00+15:00", "x"])("are invalid: %s", s =>
		{
			expect(Ddn.create(`v = ${s};`).get("v", Date)).toBeUndefined();
		});


		test("are read back", () =>
		{
			const values: Date[] = [new Date(2026, 0, 2, 3, 4, 5, 6), new Date(2026, 6, 31, 23, 59, 59, 999)];

			expect(roundTrip(values).as([Date])).toEqual(values);
			expect(roundTrip(values).value).toMatch(/^2026-01-02 03:04:05\.006[+-]\d\d:\d\d, 2026-07-31 23:59:59\.999[+-]\d\d:\d\d$/);
		});
	});



	describe("enumerations", () =>
	{
		test("are read from names and values", () =>
		{
			const ddn: DdnElement = Ddn.create(String.raw`a = friday; b = 5; c = 99; d = Nonsense; e = read\, Execute; f = Read_Write; g = debug; h = err; i = 1; l = 1, Friday;`);

			expect(ddn.get("a", Day)).toBe(Day.FRIDAY);
			expect(ddn.get("b", Day)).toBe(Day.FRIDAY);
			expect(ddn.get("c", Day)).toBe(99);
			expect(ddn.get("d", Day)).toBeUndefined();
			expect(ddn.get("e", Access)).toBe(Access.READ | Access.EXECUTE);
			expect(ddn.get("f", Access)).toBe(Access.READ_WRITE);
			expect(ddn.get("g", Level)).toBe(Level.DEBUG);
			expect(ddn.get("h", Level)).toBe(Level.ERROR);
			expect(ddn.get("i", Level)).toBeUndefined();
			expect(ddn.get("l", [Day])).toEqual([Day.MONDAY, Day.FRIDAY]);
		});


		test("are written as names if the enumeration is given", () =>
		{
			const ddn: DdnElement = Ddn.create()
				.set("a", Day.FRIDAY)
				.set("b", Day.FRIDAY, Day)
				.set("c", Access.READ | Access.EXECUTE, Access)
				.set("d", Access.READ_WRITE | Access.EXECUTE, Access)
				.set("e", 99, Day)
				.set("f", [Level.DEBUG, Level.ERROR], Level)
				.set("g", Access.NONE, Access);

			expect(ddn.toString(Ddn.SINGLE_LINE)).toBe(
				String.raw`a = 5; b = FRIDAY; c = READ\, EXECUTE; d = READ_WRITE\, EXECUTE; e = 99; f = DEBUG, ERROR; g = NONE;`);
		});
	});



	describe("collections", () =>
	{
		test("are read back", () =>
		{
			expect(roundTrip(["Peter", "Paul, Mary", " x ", ""]).as([String])).toEqual(["Peter", "Paul, Mary", " x ", ""]);
			expect(roundTrip(["a", null, undefined, "b"]).items).toEqual(["a", null, null, "b"]);
			expect(roundTrip(new Set([3, 1])).as([Number])).toEqual([3, 1]);
			expect(roundTrip(new Uint8Array([0, 128, 255])).as([Number])).toEqual([0, 128, 255]);
			expect(roundTrip([]).as([Number])).toEqual([]);
			expect(roundTrip(5).as([Number])).toEqual([5]);
			expect(Ddn.create("s { }").at("s").items).toEqual([]);
		});
	});



	describe("URLs", () =>
	{
		test("are read back", () =>
		{
			const url: URL = new URL("https://robbiblubber.org/a?b=c");

			expect(roundTrip(url).as(URL)).toEqual(url);
			expect(Ddn.create("v = no url;").get("v", URL)).toBeUndefined();
			expect(Ddn.create("v = no url;").get("v", url)).toBe(url);
		});
	});
});
