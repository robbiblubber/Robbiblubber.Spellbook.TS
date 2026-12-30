import { describe, expect, test } from "vitest";

import { Base64, FormatError } from "../src/index.js";



describe("Base64", () =>
{
	test("gives the same results as in .NET", () =>
	{
		expect(Base64.DEFAULT.encodeString("Hello Spellbook, äöü €!")).toBe("SGVsbG8gU3BlbGxib29rLCDDpMO2w7wg4oKsIQ");
		expect(Base64.DEFAULT.encodeInt(123456789)).toBe("Fc1bBw");
		expect(Base64.DEFAULT.encodeInt(-1)).toBe("/////w");
		expect(Base64.DEFAULT.decodeToInt("Fc1bBw")).toBe(123456789);
	});


	test("pads on demand and reads both", () =>
	{
		expect(Base64.DEFAULT.encodeString("ab")).toBe("YWI");
		expect(Base64.DEFAULT.encodeString("ab", true)).toBe("YWI=");
		expect(Base64.DEFAULT.encodeBytes(Uint8Array.of(1), true)).toBe("AQ==");
		expect(Base64.DEFAULT.encode(Uint8Array.of(1), true)).toEqual(new TextEncoder().encode("AQ=="));
		expect(Base64.DEFAULT.decodeToString("YWI=")).toBe("ab");
		expect(Base64.DEFAULT.decodeToString("YWI")).toBe("ab");
	});


	test("writes and reads the URL-safe alphabet", () =>
	{
		const data: Uint8Array = Uint8Array.of(251, 255, 191);

		expect(Base64.DEFAULT.encodeBytes(data)).toBe("+/+/");
		expect(Base64.URL.encodeBytes(data)).toBe("-_-_");
		expect(Base64.URL.urlSafe).toBe(true);
		expect(Base64.DEFAULT.decodeToBytes("-_-_")).toEqual(data);
		expect(Base64.DEFAULT.decodeToBytes("+/ +/\r\n")).toEqual(data);
	});


	test("restores data of any length", () =>
	{
		for(let i: number = 0; i < 100; i++)
		{
			const data: Uint8Array = crypto.getRandomValues(new Uint8Array(i));

			expect(Base64.DEFAULT.encodeBytes(data, true)).toBe(btoa(String.fromCharCode(...data)));
			expect(Base64.DEFAULT.decodeToBytes(Base64.DEFAULT.encodeBytes(data))).toEqual(data);
			expect(Base64.URL.decode(Base64.URL.encode(data))).toEqual(data);
		}
	});


	test.each(["abcde", "ab$d", "ab€d"])("rejects '%s'", s =>
	{
		expect(() => Base64.DEFAULT.decodeToBytes(s)).toThrow(FormatError);
	});
});
