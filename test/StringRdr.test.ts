import { describe, expect, test } from "vitest";

import { StringRdr } from "../src/index.js";



/** Returns if a character is a letter. */
const isLetter = (c: string): boolean => /\p{L}/u.test(c);

/** Returns if a character is a digit. */
const isDigit = (c: string): boolean => /\p{Nd}/u.test(c);



describe("StringRdr", () =>
{
	describe("reading", () =>
	{
		test("reads characters one by one and stays on the last one", () =>
		{
			const re: StringRdr = new StringRdr("ab");

			expect(re.position).toBe(-1);
			expect(re.current).toBe("\0");
			expect(re.next).toBe("a");
			expect(re.more).toBe(true);

			expect(re.read()).toBe(true);
			expect(re.current).toBe("a");
			expect(re.preceding).toBe("\0");
			expect(re.more).toBe(true);

			expect(re.read()).toBe(true);
			expect(re.current).toBe("b");
			expect(re.preceding).toBe("a");
			expect(re.next).toBe("\0");
			expect(re.more).toBe(false);

			expect(re.read()).toBe(false);
			expect(re.position).toBe(1);
			expect(re.current).toBe("b");
		});


		test("handles empty strings", () =>
		{
			const re: StringRdr = new StringRdr();

			expect(re.string).toBe("");
			expect(re.more).toBe(false);
			expect(re.read()).toBe(false);
			expect(re.current).toBe("\0");
			expect(re.readTo(",")).toBe("");
			expect(re.readWhile(isLetter)).toBe("");
			expect(re.read(3)).toBe("");
			expect(re.position).toBe(-1);
		});


		test("reads several characters at once", () =>
		{
			const re: StringRdr = new StringRdr("abcde");

			expect(re.read(2)).toBe("ab");
			expect(re.current).toBe("b");
			expect(re.read(10)).toBe("cde");
			expect(re.read(1)).toBe("");
			expect(re.read(0)).toBe("");
			expect(() => re.read(-1)).toThrow(RangeError);
			expect(() => re.read(1.5)).toThrow(RangeError);
		});


		test("peeks without changing the position", () =>
		{
			const re: StringRdr = new StringRdr("abc");
			re.read();

			expect(re.peek()).toBe("b");
			expect(re.peek(2)).toBe("c");
			expect(re.peek(3)).toBe("\0");
			expect(re.peek(-1)).toBe("\0");
			expect(re.peek(0)).toBe("a");
			expect(re.peek(Number.MAX_SAFE_INTEGER)).toBe("\0");
			expect(re.peek(Number.MIN_SAFE_INTEGER)).toBe("\0");
			expect(re.position).toBe(0);
		});


		test("splits the string into lead and tail", () =>
		{
			const re: StringRdr = new StringRdr("abc");

			expect(re.lead).toBe("");
			expect(re.tail).toBe("abc");

			re.read();
			expect(re.lead).toBe("a");
			expect(re.tail).toBe("bc");
		});


		test("rejects positions outside the string", () =>
		{
			const re: StringRdr = new StringRdr("ab");

			re.position = 1;
			expect(re.current).toBe("b");
			re.position = -1;
			expect(re.current).toBe("\0");

			expect(() => { re.position = 2; }).toThrow(RangeError);
			expect(() => { re.position = -2; }).toThrow(RangeError);
			expect(() => { re.position = 0.5; }).toThrow(RangeError);
			expect(() => { new StringRdr().position = 0; }).toThrow(RangeError);
		});
	});



	describe("parsing helpers", () =>
	{
		test("reads characters while a condition holds", () =>
		{
			const re: StringRdr = new StringRdr("abc123 x");

			expect(re.readWhile(isLetter)).toBe("abc");
			expect(re.current).toBe("c");
			expect(re.readWhile(isLetter)).toBe("");
			expect(re.readWhile(isDigit)).toBe("123");
			expect(re.skipWhiteSpace()).toBe(1);
			expect(re.skipWhiteSpace()).toBe(0);
			expect(re.readWhile(isLetter)).toBe("x");
			expect(re.more).toBe(false);
		});


		test.each([
			{ name: "blank, tab and line break", text: " \t\r\n", count: 4 },
			{ name: "next line (white space in .NET only)", text: "\u0085", count: 1 },
			{ name: "byte order mark (white space in JavaScript only)", text: "\ufeff", count: 0 }
		])("skips the same white space as .NET: $name", ({ text, count }) =>
		{
			expect(new StringRdr(text).skipWhiteSpace()).toBe(count);
		});


		test("matches and reads text", () =>
		{
			const re: StringRdr = new StringRdr("SELECT * FROM t");

			expect(re.isNext("select")).toBe(false);
			expect(re.isNext("select", false)).toBe(true);
			expect(re.tryRead("FROM")).toBe(false);
			expect(re.position).toBe(-1);
			expect(re.tryRead("SELECT")).toBe(true);
			expect(re.current).toBe("T");
			expect(re.isNext(" * FROM t and more")).toBe(false);
			expect(re.isNext(" * from t and more", false)).toBe(false);
			expect(re.isNext("")).toBe(true);
		});


		test("compares character by character when ignoring case", () =>
		{
			expect(new StringRdr("STRASSE").isNext("straße", false)).toBe(false);
			expect(new StringRdr("GRÜSSE").isNext("grüsse", false)).toBe(true);
		});


		test("reads up to a delimiter, including the last part", () =>
		{
			const re: StringRdr = new StringRdr("a,bc,,d");

			expect(re.readTo(",")).toBe("a");
			expect(re.delimiter).toBe(",");
			expect(re.readTo(",")).toBe("bc");
			expect(re.readTo(",")).toBe("");
			expect(re.more).toBe(true);
			expect(re.readTo(",")).toBe("d");
			expect(re.delimiter).toBeUndefined();
			expect(re.more).toBe(false);
		});


		test("uses the longest of several delimiters at the same position", () =>
		{
			const re: StringRdr = new StringRdr("line1\r\nline2\nline3");

			expect(re.readTo("\r", "\n", "\r\n")).toBe("line1");
			expect(re.delimiter).toBe("\r\n");
			expect(re.readTo("\r", "\n", "\r\n")).toBe("line2");
			expect(re.delimiter).toBe("\n");
			expect(re.readTo("\r", "\n", "\r\n")).toBe("line3");
			expect(re.delimiter).toBeUndefined();

			expect(new StringRdr("a\r\nb").readTo("\n")).toBe("a\r");
		});


		test("rejects missing and empty delimiters", () =>
		{
			const re: StringRdr = new StringRdr("abc");

			expect(() => re.readTo("")).toThrow(TypeError);
			expect(() => re.readTo()).toThrow(TypeError);
		});


		test("is sufficient for a small tokenizer", () =>
		{
			const re: StringRdr = new StringRdr("  sum(12, x) ");
			const tokens: string[] = [];

			for(re.skipWhiteSpace(); re.more; re.skipWhiteSpace())
			{
				if(isLetter(re.next)) { tokens.push(re.readWhile(m => isLetter(m) || isDigit(m))); }
				else if(isDigit(re.next)) { tokens.push(re.readWhile(isDigit)); }
				else { tokens.push(re.read(1)); }
			}

			expect(tokens).toEqual(["sum", "(", "12", ",", "x", ")"]);
		});
	});



	describe("misc", () =>
	{
		test("moves before the first character on reset", () =>
		{
			const re: StringRdr = new StringRdr("a,b");
			re.readTo(",");
			re.reset();

			expect(re.position).toBe(-1);
			expect(re.delimiter).toBeUndefined();
		});


		test("converts to a string", () =>
		{
			const re: StringRdr = new StringRdr("abc");

			expect(re.toString()).toBe("abc");
			expect(`${re}`).toBe("abc");
			expect(re.length).toBe(3);
		});
	});
});
