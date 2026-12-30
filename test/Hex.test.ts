import { describe, expect, test } from "vitest";

import { FormatError, Hex } from "../src/index.js";



describe("Hex", () =>
{
	test("encodes and decodes", () =>
	{
		expect(Hex.DEFAULT.encodeInt(123456789)).toBe("15cd5b07");
		expect(Hex.DEFAULT.encodeString("Hi!")).toBe("486921");
		expect(Hex.UPPER.encodeBytes(Uint8Array.of(171, 205))).toBe("ABCD");
		expect(Hex.DEFAULT.decodeToBytes("abCD")).toEqual(Uint8Array.of(171, 205));
		expect(Hex.DEFAULT.decodeToInt("15CD5B07")).toBe(123456789);
		expect(Hex.DEFAULT.decode(Hex.UPPER.encode(Uint8Array.of(0, 255)))).toEqual(Uint8Array.of(0, 255));
	});


	test("handles single bytes and characters", () =>
	{
		expect(Hex.DEFAULT.encodeByte(10)).toBe("0a");
		expect(Hex.DEFAULT.encodeByte(10, false)).toBe("a");
		expect(Hex.UPPER.encodeByte(10)).toBe("0A");
		expect(Hex.DEFAULT.encodeChar("A")).toBe("41");
		expect(Hex.DEFAULT.encodeChar("€")).toBe("20ac");
		expect(Hex.DEFAULT.encodeChar("\t", false)).toBe("9");
		expect(Hex.DEFAULT.decodeToByte("ff")).toBe(255);
		expect(Hex.DEFAULT.decodeToChar("20AC")).toBe("€");
	});


	test("rejects invalid input", () =>
	{
		expect(() => Hex.DEFAULT.decodeToBytes("abc")).toThrow(FormatError);
		expect(() => Hex.DEFAULT.decodeToBytes("zz")).toThrow(FormatError);
		expect(() => Hex.DEFAULT.decodeToByte("1ff")).toThrow(FormatError);
		expect(() => Hex.DEFAULT.decodeToByte("")).toThrow(FormatError);
		expect(() => Hex.DEFAULT.decodeToChar("0x1")).toThrow(FormatError);
		expect(() => Hex.DEFAULT.encodeByte(256)).toThrow(RangeError);
		expect(() => Hex.DEFAULT.encodeChar("ab")).toThrow(RangeError);
	});
});
