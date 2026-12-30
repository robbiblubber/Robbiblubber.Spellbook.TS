import { describe, expect, test } from "vitest";

import type { DdnElement } from "../src/index.js";
import { Ddn, SerializationError } from "../src/index.js";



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
 * Creates a sample document.
 *
 * @returns Returns the document.
 */
function createSample(): DdnElement
{
	return Ddn.create()
		.set("name", "Sample")
		.set("window/size", [800, 600])
		.set("window/state", "Monday")
		.set("count", 3)
		.set("empty", null);
}



describe("DdnElement", () =>
{
	describe("paths", () =>
	{
		test("does not change the document when a missing path is read", () =>
		{
			const ddn: DdnElement = Ddn.create();
			const elm: DdnElement = ddn.at("x").at("y");

			expect(ddn.get("a/b/c", Number)).toBeUndefined();
			expect(elm.exists).toBe(false);
			expect(elm.isNull).toBe(true);
			expect(ddn.elementCount).toBe(0);
			expect(ddn.toString()).toBe("");
		});


		test("creates missing sections when a value is written", () =>
		{
			const ddn: DdnElement = Ddn.create();
			ddn.at("layout").at("main").at("window").value = [1, 2, 3];
			ddn.set("a/b/c", 5);

			expect(line(ddn)).toBe("layout { main { window = 1, 2, 3; } } a { b { c = 5; } }");
			expect(ddn.at("a/b").exists).toBe(true);
		});


		test("writes to the same element through several handles", () =>
		{
			const ddn: DdnElement = Ddn.create();
			const a: DdnElement = ddn.at("x");
			const b: DdnElement = ddn.at("x");

			a.set("p", 1);
			b.set("q", 2);
			a.set("r", 3);

			expect(ddn.at("x").elements.map(m => m.name)).toEqual(["p", "q", "r"]);
			expect(b.get("r", Number)).toBe(3);
			expect(b.elementCount).toBe(3);
		});


		test("sees an element that has been created later", () =>
		{
			const ddn: DdnElement = Ddn.create();
			const h: DdnElement = ddn.at("s/v");
			ddn.set("s/v", "hello");

			expect(h.exists).toBe(true);
			expect(h.value).toBe("hello");
		});


		test.each([
			{ path: "./c", expected: 1 },
			{ path: "../d", expected: 2 },
			{ path: "../../e", expected: 3 },
			{ path: "../../../e", expected: 3 },
			{ path: "/e", expected: 3 },
			{ path: "/a/b/c", expected: 1 },
			{ path: "/a/b/../d", expected: 2 }
		])("finds the path $path", ({ path, expected }) =>
		{
			expect(Ddn.create("a { b { c = 1; } d = 2; } e = 3;").at("a/b").get(path, Number)).toBe(expected);
		});


		test("knows path, root and parent", () =>
		{
			const ddn: DdnElement = Ddn.create("a { b { c = 1; } }");
			const c: DdnElement = ddn.at("a/b/c");

			expect(c.path).toBe("/a/b/c");
			expect(c.root).toBe(ddn);
			expect(c.at("/")).toBe(ddn);
			expect(c.parent?.name).toBe("b");
			expect(ddn.isRoot).toBe(true);
			expect(c.isRoot).toBe(false);
			expect(ddn.path).toBe("/");
			expect(ddn.at("x/y").path).toBe("/x/y");
		});


		test("distinguishes names and paths", () =>
		{
			const ddn: DdnElement = Ddn.create();
			ddn.element("a/b").value = 1;

			expect(ddn.element("a/b").path).toBe("/a\\/b");
			expect(ddn.get(ddn.element("a/b").path, Number)).toBe(1);
			expect(ddn.contains("a")).toBe(false);
		});


		test("tells if a path exists", () =>
		{
			const ddn: DdnElement = Ddn.create("a { b = 1; }");

			expect(ddn.contains("a")).toBe(true);
			expect(ddn.contains("a/b")).toBe(true);
			expect(ddn.contains("a/c")).toBe(false);
			expect(ddn.contains("x/y")).toBe(false);
			expect(ddn.at("a").contains("../a/b")).toBe(true);
		});
	});



	describe("elements", () =>
	{
		test("separates sections and values and keeps their order", () =>
		{
			const ddn: DdnElement = Ddn.create("z = 1; s { x = 1; } b = 2; t { }");

			expect([...ddn].map(m => m.name)).toEqual(["z", "s", "b", "t"]);
			expect(ddn.values.map(m => m.name)).toEqual(["z", "b"]);
			expect(ddn.sections.map(m => m.name)).toEqual(["s", "t"]);
			expect(ddn.hasElements).toBe(true);
			expect(ddn.elementCount).toBe(4);
		});


		test("can be changed while it is iterated", () =>
		{
			const ddn: DdnElement = Ddn.create("a = 1; b = 2; c = 3;");
			for(const i of ddn) { i.remove(); }

			expect(ddn.elementCount).toBe(0);
		});


		test("turns removed elements into root elements", () =>
		{
			const ddn: DdnElement = Ddn.create("a { b = 1; c = 2; }");
			const b: DdnElement = ddn.at("a/b");

			expect(b.remove()).toBe(true);
			expect(ddn.contains("a/b")).toBe(false);
			expect(b.isRoot).toBe(true);
			expect(b.as(Number)).toBe(1);
			expect(b.remove()).toBe(false);

			expect(ddn.remove("a/c")).toBe(true);
			expect(ddn.remove("a/c")).toBe(false);
			expect(ddn.remove("x/y")).toBe(false);
			expect(ddn.at("a").hasElements).toBe(false);

			const handle: DdnElement = ddn.at("a/b");
			ddn.set("a/b", 6);
			expect(handle.remove()).toBe(true);
			expect(handle.isRoot).toBe(true);
			expect(ddn.contains("a/b")).toBe(false);

			ddn.set("a/b", 7);
			expect(ddn.get("a/b", Number)).toBe(7);
			expect(b.as(Number)).toBe(1);
		});


		test("clears elements", () =>
		{
			const ddn: DdnElement = Ddn.create("a { b = 1; } c = 2;");
			ddn.at("a").clear();
			ddn.at("c").clear();
			ddn.at("missing").clear();

			expect(line(ddn)).toBe("a = \\0; c = \\0;");
		});


		test("renames elements", () =>
		{
			const ddn: DdnElement = Ddn.create("a = 1; b = 2;");
			ddn.at("a").name = "c";

			expect(line(ddn)).toBe("c = 1; b = 2;");
			expect(ddn.contains("a")).toBe(false);
			expect(() => { ddn.at("c").name = "b"; }).toThrow(RangeError);
		});


		test("moves elements", () =>
		{
			const ddn: DdnElement = Ddn.create("a { x = 1; } b { x = 2; y = 3; }");
			ddn.at("b/x").moveTo(ddn.at("a"));
			ddn.at("b/y").moveTo(ddn.at("c"));

			expect(line(ddn)).toBe("a { x = 2; } b { } c { y = 3; }");
			expect(() => { ddn.at("a").moveTo(ddn.at("a")); }).toThrow(RangeError);
			expect(() => { ddn.at("c").moveTo(ddn.at("c/y")); }).toThrow(RangeError);
			expect(() => { ddn.at("c").moveTo(ddn.at("c/new/z")); }).toThrow(RangeError);
			expect(line(ddn)).toBe("a { x = 2; } b { } c { y = 3; }");
		});


		test("copies elements", () =>
		{
			const ddn: DdnElement = Ddn.create("a { x = 1; } b { }");
			ddn.at("a").copyTo(ddn.at("b")).set("x", 5);

			expect(line(ddn)).toBe("a { x = 1; } b { a { x = 5; } }");
		});


		test("merges elements", () =>
		{
			const ddn: DdnElement = Ddn.create("a = 1; s { x = 1; y = 1; t { p = 1; } }");
			const other: DdnElement = Ddn.create("a = 2; b = 2; s { y = 2; z = 2; t { q = 2; } }");
			ddn.merge(other);

			expect(line(ddn)).toBe("a = 2; b = 2; s { x = 1; y = 2; z = 2; t { p = 1; q = 2; } }");
			expect(line(other)).toBe("a = 2; b = 2; s { y = 2; z = 2; t { q = 2; } }");
		});


		test("merges sections into values and values into sections", () =>
		{
			const ddn: DdnElement = Ddn.create("a = 1; b { x = 1; }");
			ddn.merge(Ddn.create("a { y = 2; } b = 3;"));

			expect(line(ddn)).toBe("b = 3; a { y = 2; }");

			ddn.at("a").merge(Ddn.create("x = 5;").at("x"));
			expect(line(ddn)).toBe("a = 5; b = 3;");
		});


		test("creates independent clones", () =>
		{
			const ddn: DdnElement = Ddn.create("s { a = 1; t { } }");
			const copy: DdnElement = ddn.at("s").clone();
			copy.set("a", 2);

			expect(copy.isRoot).toBe(true);
			expect(copy.name).toBe("s");
			expect(copy.at("t").isSection).toBe(true);
			expect(ddn.get("s/a", Number)).toBe(1);
		});
	});



	describe("assigning", () =>
	{
		test("replaces sections by values", () =>
		{
			const ddn: DdnElement = Ddn.create("a { b = 1; }");
			const b: DdnElement = ddn.at("a/b");
			ddn.set("a", 5);

			expect(line(ddn)).toBe("a = 5;");
			expect(b.isRoot).toBe(true);
		});


		test("copies the contents of other elements", () =>
		{
			const src: DdnElement = Ddn.create("s { a = 1; t { b = 2; } }");
			const ddn: DdnElement = Ddn.create().set("copy", src.at("s"));
			src.set("s/a", 9);

			expect(line(ddn)).toBe("copy { a = 1; t { b = 2; } }");
			expect(line(src)).toBe("s { a = 9; t { b = 2; } }");
		});


		test("copies an element to itself and to its descendants", () =>
		{
			const ddn: DdnElement = Ddn.create("s { a = 1; }");
			ddn.set("s", ddn.at("s"));
			expect(line(ddn)).toBe("s { a = 1; }");

			ddn.set("s/inner", ddn.at("s"));
			expect(ddn.get("s/inner/a", Number)).toBe(1);
			expect(ddn.get("s/a", Number)).toBe(1);
		});


		test("does not change the document when the value is invalid", () =>
		{
			const ddn: DdnElement = Ddn.create("a { b = 1; }");

			expect(() => ddn.set("a", Symbol() as never)).toThrow(TypeError);
			expect(() => ddn.set("a", new WeakMap())).toThrow(SerializationError);
			expect(() => ddn.set("x/y", [{ a: 1 }, { b: new WeakMap() }])).toThrow(SerializationError);
			expect(() => ddn.set("x/y", { a: new Date(NaN) })).toThrow(SerializationError);
			expect(() => ddn.set("x/y", new Date(NaN))).toThrow(RangeError);
			expect(line(ddn)).toBe("a { b = 1; }");
		});
	});



	describe("writing", () =>
	{
		test("writes ordered lines by default", () =>
		{
			expect(createSample().toString()).toBe([
				"count = 3;",
				"empty = \\0;",
				"name = Sample;",
				"",
				"window",
				"{",
				"    size = 800, 600;",
				"    state = Monday;",
				"}",
				""
			].join("\r\n"));
		});


		test("writes a single line", () =>
		{
			expect(createSample().toString(Ddn.SINGLE_LINE)).toBe("count = 3; empty = \\0; name = Sample; window { size = 800, 600; state = Monday; }");
			expect(line(createSample())).toBe("name = Sample; count = 3; empty = \\0; window { size = 800, 600; state = Monday; }");
		});


		test("omits NULL values on request", () =>
		{
			expect(createSample().toString({ ignoreNullElements: true })).not.toContain("empty");
		});


		test("uses indentation, line break and section spacing of the options", () =>
		{
			expect(Ddn.create("a = 1; s { b = 2; t { c = 3; } }").toString({ indent: "\t", newLine: "\n", sectionSpacing: false }))
				.toBe("a = 1;\ns\n{\n\tb = 2;\n\tt\n\t{\n\t\tc = 3;\n\t}\n}\n");
		});


		test("orders numbers in names numerically", () =>
		{
			const ddn: DdnElement = Ddn.create();
			for(const i of ["[10]", "[2]", "[1]", "b", "a10", "a9", "A", "a09"]) { ddn.set(i, 0); }

			expect(ddn.toString(Ddn.SINGLE_LINE)).toBe("A = 0; [1] = 0; [2] = 0; [10] = 0; a09 = 0; a9 = 0; a10 = 0; b = 0;");
		});


		test("writes sections and values on their own", () =>
		{
			const ddn: DdnElement = Ddn.create("s { a = 1; } v = x; e { }");

			expect(ddn.at("s").text).toBe("a = 1;\r\n");
			expect(ddn.at("v").toString(Ddn.SINGLE_LINE)).toBe("v = x;");
			expect(ddn.at("e").text).toBe("");
		});


		test("masks names", () =>
		{
			const ddn: DdnElement = Ddn.create();
			ddn.element(" a=b/c ").value = 1;

			expect(ddn.toString(Ddn.SINGLE_LINE)).toBe("\\_a\\=b\\/c\\_ = 1;");
			expect(Ddn.create(ddn.text).element(" a=b/c ").as(Number)).toBe(1);
		});


		test("writes parsed values unchanged", () =>
		{
			const text: string = "url = https://robbiblubber.org;\r\nvals = 1.2, 1.4;\r\nwinpath = \\\\\\\\svr1\\\\folder;\r\n";

			expect(Ddn.create(text).text).toBe(text);
		});


		test("reads what it has written", () =>
		{
			const ddn: DdnElement = createSample().set("deep/a/b/c/d", "x;y").set("deep/a/list", ["1,2", "3"]);

			expect(Ddn.create(ddn.text).text).toBe(ddn.text);
			expect(Ddn.create(ddn.toString(Ddn.SINGLE_LINE)).text).toBe(ddn.text);
		});
	});
});
