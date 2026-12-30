import { describe, expect, test } from "vitest";

import type { Encoder } from "../src/index.js";
import { Base62, Base64, EncoderBase, FormatError, GZip, Hex, PlainText } from "../src/index.js";



/** This class implements a simple encoder. */
class XorEncoder extends EncoderBase
{
	public override encode(data: Uint8Array): Uint8Array
	{
		return Hex.DEFAULT.encode(data.map(m => m ^ 0x5a));
	}


	public override decode(data: Uint8Array): Uint8Array
	{
		return Hex.DEFAULT.decode(data).map(m => m ^ 0x5a);
	}
}


describe("EncoderBase", () =>
{
	test.each<[string, Encoder]>([
		["XorEncoder", new XorEncoder()], ["Base62", Base62.DEFAULT], ["Base64", Base64.DEFAULT], ["Hex", Hex.DEFAULT], ["GZip", GZip.BASE64], ["PlainText", PlainText.DEFAULT]
	])("restores all kinds of values with %s", (name, enc) =>
	{
		expect(enc.decodeToString(enc.encodeString("\ufeffHello €"))).toBe("\ufeffHello €");
		for(const i of [0, 1, -42, 2147483647, -2147483648]) { expect(enc.decodeToInt(enc.encodeInt(i))).toBe(i); }
		for(const i of [0n, -5n, 9223372036854775807n, -9223372036854775808n]) { expect(enc.decodeToLong(enc.encodeLong(i))).toBe(i); }
		for(const i of [0, -0, 0.1, -2.5e-300, 1e21, Infinity, NaN]) { expect(enc.decodeToDouble(enc.encodeDouble(i))).toBe(i); }

		expect(enc.decodeToBytes(enc.encodeBytes(Uint8Array.of(1, 2)), 4)).toEqual(Uint8Array.of(0, 0, 1, 2));
		expect(enc.decodeToBytes(enc.encodeBytes(Uint8Array.of(0, 1, 2)), 2)).toEqual(Uint8Array.of(1, 2));
		expect(() => enc.decodeToBytes(enc.encodeBytes(Uint8Array.of(1, 2, 3)), 2)).toThrow(FormatError);

		expect(() => enc.encodeInt(2147483648)).toThrow(RangeError);
		expect(() => enc.encodeInt(1.5)).toThrow(RangeError);
		expect(() => enc.encodeLong(9223372036854775808n)).toThrow(RangeError);
	});
});


describe("PlainText", () =>
{
	test("does not change text and writes decimal numbers", () =>
	{
		expect(PlainText.DEFAULT.encodeString("x")).toBe("x");
		expect(PlainText.DEFAULT.encodeInt(-5)).toBe("-5");
		expect(PlainText.DEFAULT.encodeLong(-5000000000n)).toBe("-5000000000");
		expect(PlainText.DEFAULT.encodeDouble(-1.5)).toBe("-1.5");
		expect(PlainText.DEFAULT.decodeToInt(" +5 ")).toBe(5);
	});


	test("rejects text that is not a number", () =>
	{
		expect(() => PlainText.DEFAULT.decodeToInt("2147483648")).toThrow(FormatError);
		expect(() => PlainText.DEFAULT.decodeToInt("1.5")).toThrow(FormatError);
		expect(() => PlainText.DEFAULT.decodeToLong("")).toThrow(FormatError);
		expect(() => PlainText.DEFAULT.decodeToDouble("1,5")).toThrow(FormatError);
	});
});
