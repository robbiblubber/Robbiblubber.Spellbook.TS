import { describe, expect, test } from "vitest";

import type { Encrypter } from "../src/index.js";
import { Base62, Base64, Ddn, FunnelCake, Hex, PlainText, SHA256 } from "../src/index.js";



const LONG: string = "Lorem ipsum dolor sit amet, 0123456789. ".repeat(12);


describe("FunnelCake", () =>
{
	describe("compatibility with .NET", () =>
	{
		test.each([
			["Hello", "45aOwIE", "NhdSOTI", "3617523932", "45AoWie", "7x2wKcS", "aSs8WFA"],
			["Passwort123!", "IXo33VLPA1nSKnDR", "LhNNJipeP1sMWHxF", "2e134d262a5e3f5b0c587c45", "ixO33vlpa1NskNdr", "jYUyHOnNBCwq2Q5x", "cS8jR0hOJy8QBAxJ"],
			["äöü€ Spellbook", "6YjFoTCQnWLbTp02dU6FOt9KSu", "vdb9456Nr62RShwURUxcVgFPOA", "bdd6fde39e8dafad914a1c14454c5c56014f38", "6yJfOtcqNwlBtP02Du6foT9ksU",
				"7qAHwiZWyxre0W47IqZnjrrH8C", "4uqTgvydt9mNFmwYHR5CCVM/CA"]
		])("gives the same results for '%s'", (s, base62, base64, hex, inverted, secret62, secret64) =>
		{
			const cases: [FunnelCake, string][] = [
				[FunnelCake.BASE62, base62], [FunnelCake.BASE64, base64], [FunnelCake.HEX, hex], [FunnelCake.INVERTED_BASE62, inverted],
				[new FunnelCake(Base62.DEFAULT, "geheim"), secret62], [new FunnelCake(Base64.DEFAULT, "geheim"), secret64]
			];

			for(const [enc, text] of cases)
			{
				expect(enc.encodeString(s)).toBe(text);
				expect(enc.decodeToString(text)).toBe(s);
			}
		});


		test("gives the same results for long text", () =>
		{
			expect(SHA256.HEX.hashString(FunnelCake.BASE62.encodeString(LONG))).toBe("7577af534c5e20cc29ea3ab7539d69918b9934f6e1effbf44741845864ee4769");
			expect(SHA256.HEX.hashString(FunnelCake.BASE64.encodeString(LONG))).toBe("10fdab2b03d6bc3ac0d2634ded7759928a48260878893ca566223e354bd04d4d");
			expect(SHA256.HEX.hashString(new FunnelCake(Base62.DEFAULT, "geheim").encodeString(LONG))).toBe("fd1fafaac19af1c603d36aa6b636454f33acbc477a0c969f4e0b1df19b7a833e");
			expect(FunnelCake.BASE62.decodeToString(FunnelCake.BASE62.encodeString(LONG))).toBe(LONG);
		});


		test("gives the same results for bytes and numbers", () =>
		{
			const data: Uint8Array = Uint8Array.from({ length: 300 }, (m, n) => n);

			expect(SHA256.HEX.hashString(Hex.DEFAULT.encodeBytes(new FunnelCake(undefined, "k").encrypt(data)))).toBe("8b9b8dbd686c3299188d6e63c520fd489478153b22c7a9469b34523242c768e7");
			expect(FunnelCake.BASE62.encodeInt(123456789)).toBe("1yKwl8");
			expect(FunnelCake.HEX.encodeLong(-5n)).toBe("858dc1aaa2ceb2d0");
			expect(FunnelCake.BASE62.decodeToInt("1yKwl8")).toBe(123456789);
		});


		test("gives the same results for plain text", () =>
		{
			expect(Hex.UPPER.encodeString(new FunnelCake(PlainText.DEFAULT, "geheim").encodeString("Hello ASCII"))).toBe("692B3C5850011408627F76");
			expect(Hex.UPPER.encodeString(FunnelCake.PLAINTEXT.encodeString("Hello ASCII"))).toBe("3617523932110C7C7E2306");
			expect(FunnelCake.PLAINTEXT.decodeToString(FunnelCake.PLAINTEXT.encodeString("Hello ASCII"))).toBe("Hello ASCII");
		});
	});


	test("refuses plain text that could not be restored", () =>
	{
		expect(() => FunnelCake.PLAINTEXT.encodeString("äöü€ Spellbook")).toThrow(TypeError);
		expect(() => new FunnelCake().encodeString("äöü€ Spellbook")).toThrow(TypeError);
	});


	test("keeps leading zeros", () =>
	{
		expect(FunnelCake.BASE62.encrypt(new TextEncoder().encode("~abc"))[0]).toBe(0);
		expect(FunnelCake.BASE62.decodeToString(FunnelCake.BASE62.encodeString("~abc"))).toBe("~abc");
	});


	test("works as an encrypter and for ddn text", () =>
	{
		const encoder: Encrypter = new FunnelCake(Base64.DEFAULT, "geheim");
		const data: Uint8Array = Uint8Array.of(1, 2, 3, 250);
		const s: string = Ddn.create("a = 1; s { b = text; }").toString({ encoder });

		expect(encoder.encoder).toBe(Base64.DEFAULT);
		expect(encoder.decrypt(encoder.encrypt(data))).toEqual(data);
		expect(s).not.toContain("text");
		expect(Ddn.create(s, { encoder }).get("s/b", "")).toBe("text");
	});
});
