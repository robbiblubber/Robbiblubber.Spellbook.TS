import { describe, expect, test } from "vitest";

import { FormatError, GZip } from "../src/index.js";



const TEXT: string = "Hello Spellbook, äöü €! ".repeat(50);


/** Joins data. */
function join(...parts: Uint8Array[]): Uint8Array
{
	return Uint8Array.from(parts.flatMap(m => Array.from(m)));
}


describe("GZip", () =>
{
	test.each([
		["BASE64", GZip.BASE64], ["BASE62", GZip.BASE62], ["INVERTED_BASE62", GZip.INVERTED_BASE62], ["HEX", GZip.HEX], ["PLAINTEXT", GZip.PLAINTEXT], ["new", new GZip()]
	])("compresses and restores with %s", (name, enc) =>
	{
		const s: string = enc.encodeString(TEXT);
		const data: Uint8Array = new TextEncoder().encode(TEXT);

		expect(s.length).toBeLessThan(TEXT.length);
		expect(enc.decodeToString(s)).toBe(TEXT);
		expect(enc.decode(enc.encode(data))).toEqual(data);
	});


	test("compresses bytes", () =>
	{
		const data: Uint8Array = Uint8Array.from({ length: 300_000 }, (m, n) => (n * n) >> 7);

		expect(GZip.decompress(GZip.compress(data))).toEqual(data);
		expect(GZip.compress(data)).toEqual(GZip.compress(data));
		expect(GZip.decompress(GZip.compress(new Uint8Array()))).toEqual(new Uint8Array());
		expect(GZip.decompress(new Uint8Array())).toEqual(new Uint8Array());
	});


	test("reads data that consists of several parts", () =>
	{
		const parts: Uint8Array[] = [Uint8Array.of(1, 2), new Uint8Array(), Uint8Array.of(3)];
		expect(GZip.decompress(join(...parts.map(m => GZip.compress(m))))).toEqual(Uint8Array.of(1, 2, 3));
	});


	test("detects any change of the data and the trailer", () =>
	{
		const data: Uint8Array = GZip.compress(new TextEncoder().encode("Hello Spellbook"));

		for(let i: number = 10; i < data.length; i++)
		{
			const damaged: Uint8Array = data.slice();
			damaged[i] = ((damaged[i] ?? 0) ^ 0x10);

			expect(() => GZip.decompress(damaged)).toThrow(FormatError);
			expect(() => GZip.decompress(data.subarray(0, i))).toThrow(FormatError);
		}
	});


	test("rejects other data", () =>
	{
		const data: Uint8Array = GZip.compress(Uint8Array.of(1, 2, 3));

		expect(() => GZip.decompress(Uint8Array.of(1, 2, 3))).toThrow(FormatError);
		expect(() => GZip.decompress(new Uint8Array(100))).toThrow(FormatError);
		expect(() => GZip.decompress(join(data, new Uint8Array(3).fill(7)))).toThrow(FormatError);
		expect(() => GZip.decompress(join(data, new Uint8Array(50).fill(7)))).toThrow(FormatError);
	});
});
