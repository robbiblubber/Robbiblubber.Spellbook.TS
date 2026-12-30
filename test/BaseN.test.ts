import { describe, expect, test } from "vitest";

import { Base62, BaseN, FormatError, InvertedBase62 } from "../src/index.js";



const HELLO: string = "Hello Spellbook, äöü €!";
const BASE92: BaseN = new BaseN(92);


describe("BaseN", () =>
{
	describe("compatibility with .NET", () =>
	{
		test.each([
			[Uint8Array.of(1), "1", "1", "!"],
			[Uint8Array.of(255), "47", "47", "#j"],
			[new TextEncoder().encode(HELLO), "3f2Cm8GnRPWGuSLxCDDqMCb15yvZnT91ct5NhJ", "3F2cM8gNrpwgUslXcddQmcB15YVzNt91CT5nHj", "!=K^hvgK6I;fCb+<\\nzcru^Y9)?C42 dV*d"],
			[Uint8Array.from({ length: 40 }, (m, n) => (n * 73) + 11), "x3HK5i3EI0CLACUiGGqBvL1zA7RVSzsxXGcYv5UwGkAvsgzJSDzKc", "X3hk5I3ei0clacuIggQbVl1Za7rvsZSXxgCyV5uWgKaVSGZjsdZkC",
				"&1|Fa%KMF}rA|1od&$UWP>jKM\\,@[Om,{OsAO;L8A(\\,<YCB}"],
			[new Uint8Array(17).fill(255), "WAaf8lXCcWT8aQuHrZwq5R1", "waAF8LxcCwt8AqUhRzWQ5r1", "P1;W5D+?C9%C!S~j#ydJ1"]
		])("writes the same digits: %#", (data, base62, inverted, base92) =>
		{
			expect(Base62.DEFAULT.encodeBytes(data)).toBe(base62);
			expect(InvertedBase62.DEFAULT.encodeBytes(data)).toBe(inverted);
			expect(BASE92.encodeBytes(data)).toBe(base92);

			expect(Base62.DEFAULT.decodeToBytes(base62)).toEqual(data);
			expect(InvertedBase62.DEFAULT.decodeToBytes(inverted)).toEqual(data);
			expect(BASE92.decodeToBytes(base92)).toEqual(data);
		});


		test.each([
			[0, "0", "0"], [1, "18OWG", "18owg"], [-1, "4gfFC3", "4GFfc3"], [256, "H32", "h32"], [65536, "48", "48"],
			[2147483647, "4gfF9z", "4GFf9Z"], [-2147483648, "24", "24"], [123456789, "Okm0t", "oKM0T"]
		])("writes the integer %d", (value, base62, inverted) =>
		{
			expect(Base62.DEFAULT.encodeInt(value)).toBe(base62);
			expect(InvertedBase62.DEFAULT.encodeInt(value)).toBe(inverted);
			expect(Base62.DEFAULT.decodeToInt(base62)).toBe(value);
			expect(InvertedBase62.DEFAULT.decodeToInt(inverted)).toBe(value);
		});


		test.each([[0n, "0"], [-1n, "LygHa16AHYF"], [9223372036854775807n, "LygHa16AHWB"], [1234567890123456789n, "1qTzXuT1O4n"]])("writes the long integer %d", (value, s) =>
		{
			expect(Base62.DEFAULT.encodeLong(value)).toBe(s);
			expect(Base62.DEFAULT.decodeToLong(s)).toBe(value);
		});


		test.each([[0, "0"], [3.14159, "9UJaRsSjo8m"], [-2.5e-300, "43BxPj9RXPN"]])("writes the number %d", (value, s) =>
		{
			expect(Base62.DEFAULT.encodeDouble(value)).toBe(s);
			expect(Base62.DEFAULT.decodeToDouble(s)).toBe(value);
		});
	});


	describe("round trips", () =>
	{
		test("keep leading zeros", () =>
		{
			expect(Base62.DEFAULT.encodeBytes(Uint8Array.of(0, 0, 7))).toBe("007");
			expect(Base62.DEFAULT.decodeToBytes("007")).toEqual(Uint8Array.of(0, 0, 7));
			expect(Base62.DEFAULT.decodeToBytes(Base62.DEFAULT.encodeBytes(new Uint8Array(3)))).toEqual(new Uint8Array(3));
			expect(Base62.DEFAULT.encodeBytes(new Uint8Array(1))).toBe("0");
			expect(Base62.DEFAULT.encodeBytes(new Uint8Array())).toBe("");
			expect(Base62.DEFAULT.decodeToBytes("")).toEqual(new Uint8Array());
			expect(Base62.DEFAULT.decodeToInt("0H32")).toBe(256);
			expect(Base62.DEFAULT.decodeToInt("0000")).toBe(0);
		});


		test.each([2, 3, 10, 16, 58, 62, 92, 129, 200, 255, 256])("restore data in base %d", base =>
		{
			const enc: BaseN = new BaseN(base, String.fromCharCode(...Array.from({ length: 256 }, (m, n) => 0x100 + n)));

			for(let i: number = 0; i < 100; i++)
			{
				const data: Uint8Array = crypto.getRandomValues(new Uint8Array(i * 3));
				data.fill(0, 0, i % 3);

				expect(enc.decodeToBytes(enc.encodeBytes(data))).toEqual(data);
				expect(enc.decode(enc.encode(data))).toEqual(data);
			}
		});


		test("restore large data", () =>
		{
			const data: Uint8Array = crypto.getRandomValues(new Uint8Array(60_000));
			expect(Base62.DEFAULT.decodeToBytes(Base62.DEFAULT.encodeBytes(data))).toEqual(data);
		});
	});


	describe("numbers", () =>
	{
		test("have no leading zero digits", () =>
		{
			expect(Base62.DEFAULT.encodeNumber(Uint8Array.of(0, 0, 7))).toBe("7");
			expect(Base62.DEFAULT.encodeNumber(new Uint8Array(3))).toBe("0");
			expect(Base62.DEFAULT.encodeNumber(new Uint8Array())).toBe("");
		});
	});


	describe("errors", () =>
	{
		test("name the position of an invalid character", () =>
		{
			expect(() => Base62.DEFAULT.decodeToBytes("ab!c")).toThrow(FormatError);
			expect(() => Base62.DEFAULT.decodeToBytes("ab!c")).toThrow("position 2");
			expect(() => Base62.DEFAULT.decodeToBytes("abc€")).toThrow(FormatError);
		});


		test("are thrown for an unsuitable base or alphabet", () =>
		{
			expect(() => new BaseN(1)).toThrow(RangeError);
			expect(() => new BaseN(257, "x".repeat(300))).toThrow(RangeError);
			expect(() => new BaseN(93)).toThrow(RangeError);
			expect(() => new BaseN(3, "aab")).toThrow(RangeError);
			expect(() => new Base62("0123456789")).toThrow(RangeError);
		});


		test("are thrown if a value is too long for an integer", () =>
		{
			expect(() => Base62.DEFAULT.decodeToInt(Base62.DEFAULT.encodeLong(9223372036854775807n))).toThrow(FormatError);
		});
	});


	test("takes a custom alphabet", () =>
	{
		const enc: Base62 = new Base62(InvertedBase62.ALPHABET);

		expect(enc.alphabet).toBe(InvertedBase62.ALPHABET);
		expect(enc.base).toBe(62);
		expect(enc.encodeInt(123456789)).toBe(InvertedBase62.DEFAULT.encodeInt(123456789));
	});
});
