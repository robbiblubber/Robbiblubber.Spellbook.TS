import { describe, expect, test } from "vitest";

import type { DdnElement } from "../src/index.js";
import { AESGCM, Base62, Base64, CryptoError, Ddn, Hex, PlainText } from "../src/index.js";



const FAST: number = 1000;
const DATA: Uint8Array<ArrayBuffer> = new TextEncoder().encode("Hello Spellbook, äöü €!");


describe("AESGCM", () =>
{
	describe("with a key", () =>
	{
		test.each([16, 24, 32])("encrypts and decrypts with %d bytes", size =>
		{
			const c: AESGCM = new AESGCM(AESGCM.generateKey(size));
			const enc: Uint8Array = c.encrypt(DATA);

			expect(enc.length).toBe(1 + 12 + DATA.length + 16);
			expect(enc[0]).toBe(1);
			expect(c.decrypt(enc)).toEqual(DATA);
			expect(c.decrypt(c.encrypt(new Uint8Array()))).toEqual(new Uint8Array());
			expect(c.encrypt(DATA)).not.toEqual(enc);
			expect(c.iterations).toBe(0);
		});


		test("is not affected by later changes of the key", () =>
		{
			const key: Uint8Array = AESGCM.generateKey();
			const c: AESGCM = new AESGCM(key);
			const enc: Uint8Array = c.encrypt(DATA);
			key.fill(0);

			expect(c.decrypt(enc)).toEqual(DATA);
		});


		test("writes a format that WebCrypto can read", async () =>
		{
			const raw: Uint8Array<ArrayBuffer> = new Uint8Array(AESGCM.generateKey());
			const enc: Uint8Array<ArrayBuffer> = new Uint8Array(new AESGCM(raw).encrypt(DATA));
			const key: CryptoKey = await crypto.subtle.importKey("raw", raw, "AES-GCM", false, ["decrypt"]);

			const dec: ArrayBuffer = await crypto.subtle.decrypt({ name: "AES-GCM", iv: enc.slice(1, 13), additionalData: enc.slice(0, 1) }, key, enc.slice(13));
			expect(new Uint8Array(dec)).toEqual(DATA);
		});


		test("detects modified data and wrong keys", () =>
		{
			const c: AESGCM = new AESGCM(AESGCM.generateKey());
			const enc: Uint8Array = c.encrypt(DATA);

			for(let i: number = 0; i < enc.length; i++)
			{
				const modified: Uint8Array = enc.slice();
				modified[i] = ((modified[i] ?? 0) ^ 1);
				expect(() => c.decrypt(modified)).toThrow(CryptoError);
			}

			expect(() => new AESGCM(AESGCM.generateKey()).decrypt(enc)).toThrow(CryptoError);
			expect(() => c.decrypt(enc.subarray(0, -1))).toThrow(CryptoError);
			expect(() => c.decrypt(new Uint8Array())).toThrow(CryptoError);
			expect(() => c.decrypt(new Uint8Array(20))).toThrow(CryptoError);
		});
	});


	describe("with a password", () =>
	{
		test("encrypts and decrypts", () =>
		{
			const a: AESGCM = new AESGCM("geheim", undefined, FAST);
			const b: AESGCM = new AESGCM("geheim", undefined, FAST + 1);
			const s: string = a.encodeString("Hello, äöü €!");

			expect(a.decodeToString(s)).toBe("Hello, äöü €!");
			expect(b.decodeToString(s)).toBe("Hello, äöü €!");
			expect(a.encodeString("Hello, äöü €!")).not.toBe(s);
			expect(a.decodeToInt(a.encodeInt(-42))).toBe(-42);
			expect(a.iterations).toBe(FAST);
			expect(() => new AESGCM("Geheim", undefined, FAST).decodeToString(s)).toThrow(CryptoError);
		});


		test("writes the parameters into the header", () =>
		{
			const enc: Uint8Array = new AESGCM("geheim").encrypt(DATA);

			expect(Hex.DEFAULT.encodeBytes(enc.subarray(0, 5))).toBe("02000927c0");
			expect(enc.length).toBe(21 + 12 + DATA.length + 16);
		});


		test("reads data from .NET", () =>
		{
			const c: AESGCM = new AESGCM("geheim ä", Base62.DEFAULT);
			expect(c.decodeToString("1uspFHJMyL0GNQeTVAxBffI47mnVPPi4K5eozV1yCBVuq3uB2ld3F93j6qScuk1l68VGJZ4B187m00xtvyCuOQv")).toBe("Grüße aus .NET");
		});


		test("does not try excessive iterations", () =>
		{
			const enc: Uint8Array = new AESGCM("geheim", undefined, FAST).encrypt(DATA);
			enc[1] = 0x7f;

			expect(() => new AESGCM("geheim", undefined, FAST).decrypt(enc)).toThrow(CryptoError);
		});
	});


	test("does not mix keys and passwords", () =>
	{
		const k: AESGCM = new AESGCM(AESGCM.generateKey());
		const p: AESGCM = new AESGCM("geheim", undefined, FAST);

		expect(() => p.decrypt(k.encrypt(new Uint8Array(50)))).toThrow(CryptoError);
		expect(() => k.decrypt(p.encrypt(new Uint8Array(50)))).toThrow(CryptoError);
	});


	test("encrypts ddn text", () =>
	{
		const encoder: AESGCM = new AESGCM(AESGCM.generateKey(), Base62.DEFAULT);
		const ddn: DdnElement = Ddn.create("a = 1; s { b = text; }");
		const s: string = ddn.toString({ encoder });

		expect(s).toMatch(/^[0-9A-Za-z]+$/);
		expect(Ddn.create(` ${s}\r\n`, { encoder }).get("s/b", "")).toBe("text");
		expect(() => Ddn.create(s, { encoder: new AESGCM(AESGCM.generateKey(), Base62.DEFAULT) })).toThrow(CryptoError);
	});


	test("checks its parameters", () =>
	{
		expect(new AESGCM("x").encoder).toBe(Base64.DEFAULT);
		expect(() => new AESGCM(new Uint8Array(15))).toThrow(RangeError);
		expect(() => new AESGCM(AESGCM.generateKey(), PlainText.DEFAULT)).toThrow(TypeError);
		expect(() => new AESGCM("x", undefined, 0)).toThrow(RangeError);
		expect(() => new AESGCM("x", undefined, AESGCM.MAX_ITERATIONS + 1)).toThrow(RangeError);
		expect(() => AESGCM.generateKey(20)).toThrow(RangeError);
	});
});
