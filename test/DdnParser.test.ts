import { describe, expect, test } from "vitest";

import { Ddn, type DdnElement } from "../src/index.js";



/** Sample from the ddn specification. */
const SAMPLE: string = String.raw`
type = T;                                   // value
time = 2022-11-19 05:33:20+00:00;
winpath = \\\\svr1\\folder;
sec1                                        // section
{
    type = S;
    fab = Cotton;
    n = 20;
    sub1                                    // subsection
    {
        vals = 1.2, 1.4, 1.3;
    }
    sub2
    {
        vals = 2.3, 2.6, 1.7;
    }
}
sec2
{
    /* a multi-line comment in a single line */
    type = X;
    unused = true;
}`;



describe("Ddn parser", () =>
{
	describe("specification", () =>
	{
		test("reads the sample", () =>
		{
			const ddn: DdnElement = Ddn.create(SAMPLE);

			expect(ddn.get("type")).toBe("T");
			expect(ddn.get("time", Date)).toEqual(new Date("2022-11-19T05:33:20Z"));
			expect(ddn.get("winpath")).toBe("\\\\svr1\\folder");
			expect(ddn.get("sec1/fab")).toBe("Cotton");
			expect(ddn.get("sec1/n", Number)).toBe(20);
			expect(ddn.get("sec1/sub1/vals", [Number])).toEqual([1.2, 1.4, 1.3]);
			expect(ddn.get("/sec1/sub2/vals", [Number])).toEqual([2.3, 2.6, 1.7]);
			expect(ddn.at("sec1").get("../sec2/type")).toBe("X");
			expect(ddn.get("sec2/unused", Boolean)).toBe(true);
			expect(ddn.elementCount).toBe(5);
			expect(ddn.at("sec1").sections.map(m => m.name)).toEqual(["sub1", "sub2"]);
		});


		test("reads leniently", () =>
		{
			const ddn: DdnElement = Ddn.create("n; s { a = 1 } d = 1; d = 2; q { a = 1; } q { b = 2; } e = f");

			expect(ddn.at("n").exists).toBe(true);
			expect(ddn.at("n").isNull).toBe(true);
			expect(ddn.get("s/a", Number)).toBe(1);
			expect(ddn.get("d", Number)).toBe(2);
			expect(ddn.at("q").elementCount).toBe(2);
			expect(ddn.get("e")).toBe("f");
		});
	});



	describe("masking", () =>
	{
		test("reads masked characters", () =>
		{
			const ddn: DdnElement = Ddn.create(String.raw`a = x\=y\;z\,w\{v\}u\/t\\s; b = \_padded\_; c = line1\nline2\ttab; d = \0; e = ;`);

			expect(ddn.get("a")).toBe("x=y;z,w{v}u/t\\s");
			expect(ddn.get("b")).toBe(" padded ");
			expect(ddn.get("c")).toBe("line1\nline2\ttab");
			expect(ddn.at("d").isNull).toBe(true);
			expect(ddn.get("d")).toBeUndefined();
			expect(ddn.at("e").isNull).toBe(false);
			expect(ddn.get("e")).toBe("");
		});


		test("reads masked names", () =>
		{
			const ddn: DdnElement = Ddn.create(String.raw`a\/b = 1; \_x\_ = 2; s\=t { [0] = 3; }`);

			expect(ddn.element("a/b").as(Number)).toBe(1);
			expect(ddn.get("a\\/b", Number)).toBe(1);
			expect(ddn.element(" x ").as(Number)).toBe(2);
			expect(ddn.get("s=t/[0]", Number)).toBe(3);
		});
	});



	describe("comments", () =>
	{
		test("skips comments", () =>
		{
			const ddn: DdnElement = Ddn.create(`
				// comment at start
				a = 1; // trailing comment
				b = 2;// directly after semicolon
				/* multi
				   line */ c = 3;
				d = x /* inside */ y;
				e = 5;/* after semicolon */`);

			expect(ddn.get("a", Number)).toBe(1);
			expect(ddn.get("b", Number)).toBe(2);
			expect(ddn.get("c", Number)).toBe(3);
			expect(ddn.get("d")).toBe("x   y");
			expect(ddn.get("e", Number)).toBe(5);
			expect(ddn.elementCount).toBe(5);
		});


		test("keeps slashes in values", () =>
		{
			const ddn: DdnElement = Ddn.create("url = https://robbiblubber.org/path; file = c:/temp//x; next = 1;");

			expect(ddn.get("url")).toBe("https://robbiblubber.org/path");
			expect(ddn.get("file")).toBe("c:/temp//x");
			expect(ddn.get("next", Number)).toBe(1);
		});


		test("skips a comment after an equals sign", () =>
		{
			const ddn: DdnElement = Ddn.create("a =// comment\n5; b = 6;");

			expect(ddn.get("a", Number)).toBe(5);
			expect(ddn.get("b", Number)).toBe(6);
		});


		test("ends at an unterminated comment", () =>
		{
			expect(Ddn.create("a = 1; /* b = 2;").toString(Ddn.SINGLE_LINE)).toBe("a = 1;");
			expect(Ddn.create("a = 1; // b = 2;").toString(Ddn.SINGLE_LINE)).toBe("a = 1;");
		});
	});



	describe("structure", () =>
	{
		test.each([
			{ name: "missing semicolons", text: "s { a = 1 } b = 2", expected: "b = 2; s { a = 1; }" },
			{ name: "statement without equals sign", text: "flag; a = 1;", expected: "a = 1; flag = \\0;" },
			{ name: "obsolete equals sign of a section", text: "s = { a = 1; }", expected: "s { a = 1; }" },
			{ name: "unbalanced brackets", text: "} a = 1; s { b = 2;", expected: "a = 1; s { b = 2; }" },
			{ name: "section without name", text: "{ a = 1; } b = 2;", expected: "a = 1; b = 2;" },
			{ name: "value without name", text: "= 5; a = 1;", expected: "a = 1;" },
			{ name: "empty section", text: "s { }", expected: "s { }" },
			{ name: "white space", text: "\t my name \t=\r\n  some  value \t;", expected: "my name = some  value;" },
			{ name: "names of object members", text: "__proto__ = 1; constructor = 2;", expected: "__proto__ = 1; constructor = 2;" }
		])("accepts: $name", ({ text, expected }) =>
		{
			expect(Ddn.create(text).toString(Ddn.SINGLE_LINE)).toBe(expected);
		});


		test("reads arrays across lines", () =>
		{
			expect(Ddn.create("vals = 1,\r\n       2,\r\n       3;").get("vals", [Number])).toEqual([1, 2, 3]);
		});


		test("replaces duplicate values and reports them", () =>
		{
			const ddn: DdnElement = Ddn.create("a = 1; b = 2; a = 3;");

			expect(ddn.get("a", Number)).toBe(3);
			expect(ddn.elements.map(m => m.name)).toEqual(["a", "b"]);
			expect(ddn.parsedDuplicates.map(m => m.path)).toEqual(["/a"]);
		});


		test("merges duplicate sections and reports them", () =>
		{
			const ddn: DdnElement = Ddn.create("s { a = 1; t { x = 1; } } s { b = 2; t { y = 2; } }");

			expect(ddn.toString(Ddn.SINGLE_LINE)).toBe("s { a = 1; b = 2; t { x = 1; y = 2; } }");
			expect(ddn.parsedDuplicates.map(m => m.path)).toEqual(["/s", "/s/t"]);
		});


		test("replaces the contents when the text is set", () =>
		{
			const ddn: DdnElement = Ddn.create("a = 1;");
			ddn.text = "b = 2;";

			expect(ddn.text).toBe("b = 2;\r\n");
		});
	});
});
