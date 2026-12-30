import { describe, expect, test } from "vitest";

import { FormatError, StringOp } from "../src/index.js";



describe("StringOp", () =>
{
	test("random strings", () =>
	{
		expect(StringOp.random()).toHaveLength(24);
		expect(StringOp.random(0)).toBe("");
		expect(StringOp.random(10000)).toHaveLength(10000);
		expect(StringOp.complies(StringOp.random(5000))).toBe(true);
		expect(new Set(StringOp.random(5000)).size).toBe(62);
		expect(new Set(StringOp.random(2000, "ab"))).toEqual(new Set(["a", "b"]));
		expect(new Set(Array.from({ length: 10000 }, () => StringOp.random())).size).toBe(10000);

		expect(() => StringOp.random(-1)).toThrow(RangeError);
		expect(() => StringOp.random(5, "")).toThrow(RangeError);
	});


	test.each([
		[123456789n, "8m0Kx", "111010110111100110100010101", "75bcd15", "21i3v9"],
		[638650000000000000n, "Lb1too3RBe", "100011011100111100001100101010010001110011011010000000000000", "8dcf0ca91cda000", "4uoej3ohnchs"],
		[9223372036854775807n, "aZl8N0y58M7", "1".repeat(63), "7fffffffffffffff", "1y2p0ij32e8e7"],
		[-42n, "-G", "-101010", "-2a", "-16"],
		[0n, "0", "0", "0", "0"]
	])("converts %d to several bases", (value, alpha, bin, hex, b36) =>
	{
		expect(StringOp.toAlpha(value)).toBe(alpha);
		expect(StringOp.toBase(value, 2)).toBe(bin);
		expect(StringOp.toBase(value, 16)).toBe(hex);
		expect(StringOp.toBase(value, 36)).toBe(b36);
		expect(StringOp.toLong(alpha, 62)).toBe(value);
		expect(StringOp.toLong(bin, 2)).toBe(value);
		expect(StringOp.toLong(hex.toUpperCase(), 16)).toBe(value);
		expect(StringOp.toLong(b36, 36)).toBe(value);
	});


	test("integer ranges", () =>
	{
		expect(StringOp.toBase(-(2n ** 63n), 16)).toBe("-8000000000000000");
		expect(StringOp.toLong("-8000000000000000", 16)).toBe(-(2n ** 63n));
		expect(StringOp.toInt(StringOp.toBase(-(2 ** 31), 62), 62)).toBe(-(2 ** 31));
		expect(StringOp.toInt(" +12 ")).toBe(12);
		expect(StringOp.toInt("ba", 2, "ab")).toBe(2);

		for(const i of ["1x", "", "-", "1 2", "--1"]) { expect(() => StringOp.toInt(i)).toThrow(FormatError); }
		expect(() => StringOp.toLong("12", 2)).toThrow(FormatError);
		expect(() => StringOp.toLong("9223372036854775808")).toThrow(RangeError);
		expect(() => StringOp.toLong("9".repeat(1000))).toThrow(RangeError);
		expect(() => StringOp.toInt("3000000000")).toThrow(RangeError);
		expect(() => StringOp.toBase(5, 1)).toThrow(RangeError);
		expect(() => StringOp.toBase(5, 63)).toThrow(RangeError);
		expect(() => StringOp.toBase(1.5, 10)).toThrow(RangeError);
		expect(() => StringOp.toBase((2 ** 60), 10)).toThrow(RangeError);
	});


	test("numbers", () =>
	{
		expect(["1.5", "1e3", " -.5 ", "1e300"].every(m => StringOp.isNumeric(m))).toBe(true);
		expect(["1,5", "x", "", "NaN", "Infinity", undefined].some(m => StringOp.isNumeric(m))).toBe(false);
		expect(StringOp.isNumericInteger("-15")).toBe(true);
		expect(StringOp.isNumericInteger("1.5")).toBe(false);
		expect(StringOp.isNumericInteger("9223372036854775808")).toBe(false);
		expect(StringOp.toInteger("42")).toBe(42);
		expect(StringOp.toInteger("x", 7)).toBe(7);
		expect(StringOp.toInteger(undefined)).toBe(0);
		expect(StringOp.toInteger("3000000000")).toBe(0);
	});


	test("Boolean values", () =>
	{
		expect(["true", "TRUE", "T", "yes", "Y", "On", " yes ", "1", "-3", "1.5"].every(m => StringOp.toBoolean(m))).toBe(true);
		expect(["0", "0.0", "false", "no", "off", "Tschüss", "", undefined].some(m => StringOp.toBoolean(m))).toBe(false);
	});


	test("initCap", () =>
	{
		expect(StringOp.initCap("ärger")).toBe("Ärger");
		expect(StringOp.initCap("ßa")).toBe("ßa");
		expect(StringOp.initCap("ıa")).toBe("ıa");
		expect(StringOp.initCap("")).toBe("");
	});


	test("matchesFromStart", () =>
	{
		expect(StringOp.matchesFromStart("abc", "abd")).toBe(2);
		expect(StringOp.matchesFromStart("ABC", "abd")).toBe(0);
		expect(StringOp.matchesFromStart("ABC", "abd", false)).toBe(2);
		expect(StringOp.matchesFromStart("Straße", "STRASSE", false)).toBe(4);
	});


	test.each([
		["file.txt", "*.txt", true],
		["file.txt", "*.TXT", false],
		["file.txt", "file.???", true],
		["file.txt", "file.??", false],
		["", "*", true],
		["", "", true],
		["a", "", false],
		["aab", "a+b", false],
		["a(b)[c]", "a(*)[c]", true],
		["C:\\temp\\x.log", "C:\\temp\\*.log", true],
		["abcabcabd", "a*c*d", true],
		["abcabcabd", "a*c*e", false],
		["mississippi", "m*iss*ppi", true],
		["*x", "*", true]
	])("matches %j with %j", (expression, pattern, expected) =>
	{
		expect(StringOp.matches(expression, pattern)).toBe(expected);
	});


	test("matches several patterns", () =>
	{
		expect(StringOp.matches("file.txt", "*.TXT", false)).toBe(true);
		expect(StringOp.matches("file.txt", new Set(["*.doc", "*.txt"]))).toBe(true);
		expect(StringOp.matches("file.txt", ["*.doc"])).toBe(false);
		expect(StringOp.matches("file.txt", [])).toBe(false);
	});


	test("maxLength and complies", () =>
	{
		expect(StringOp.maxLength(["a", "abc", undefined, "ab"])).toBe(3);
		expect(StringOp.maxLength([])).toBe(0);
		expect(StringOp.complies("abc123XYZ")).toBe(true);
		expect(StringOp.complies("abc-123")).toBe(false);
		expect(StringOp.complies("abc-123", "abc123-")).toBe(true);
	});


	test("parts before and after a separator", () =>
	{
		expect(StringOp.beforeFirst("a.b.c", ".")).toBe("a");
		expect(StringOp.beforeLast("a.b.c", ".")).toBe("a.b");
		expect(StringOp.afterFirst("a.b.c", "a.")).toBe("b.c");
		expect(StringOp.afterLast("a.b.c", ".c")).toBe("");
		expect([StringOp.beforeFirst("a", "x"), StringOp.beforeLast("a", "x"), StringOp.afterFirst("a", "x"), StringOp.afterLast("a", "x")]).toEqual(["a", "a", "a", "a"]);
	});


	test.each([[1, 3, "b c"], [0, 2, "a b"], [2, 0, "c d"], [3, 2, "d"], [5, 0, ""], [2, 9, "c d"], [2, 2, ""]])("snips from %d to %d", (from, to, expected) =>
	{
		expect(StringOp.snip("a b c d", from, to)).toBe(expected);
	});


	test("snips with several delimiters", () =>
	{
		expect(StringOp.snip(" a b", 0, 1)).toBe("");
		expect(StringOp.snip("a,b;c", 1, 0, ",;")).toBe("b;c");
		expect(StringOp.snip("a,b;c", 1, 2, ",;")).toBe("b");
	});


	test("replaces text", () =>
	{
		expect(StringOp.replaceAll("ab", "A", "aa", false)).toBe("aab");
		expect(StringOp.replaceAll("Hello hello", "HELLO", "$&", false)).toBe("$& $&");
		expect(StringOp.replaceAll("İx", "X", "y", false)).toBe("İy");
		expect(StringOp.replaceAll("Hello hello", "hello", "bye")).toBe("Hello bye");
		expect(StringOp.replaceFirst("a.b.c", ".", "-")).toBe("a-b.c");
		expect(StringOp.replaceFirst("A.a", "a", "x", false)).toBe("x.a");
		expect(StringOp.replaceFirst("abc", "x", "y")).toBe("abc");
		expect(StringOp.replaceStart("xxab", "x", "yz")).toBe("yzyzab");
		expect(StringOp.replaceStart("xx", "x", "")).toBe("");
		expect(StringOp.replaceEnd("abXXx", "x", "-", false)).toBe("ab---");
		expect(StringOp.replaceEnd("abXXx", "x", "-")).toBe("abXX-");
		expect(StringOp.replaceEnd("aaa", "aa", "b")).toBe("ab");

		for(const i of [StringOp.replaceAll, StringOp.replaceFirst, StringOp.replaceStart, StringOp.replaceEnd]) { expect(() => i("a", "", "x")).toThrow(RangeError); }
	});
});
