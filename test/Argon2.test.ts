import { describe, expect, test } from "vitest";

import type { Argon2Options } from "../src/index.js";
import { Argon2, Argon2Type, Hex, Pbkdf2 } from "../src/index.js";



/** Converts text to UTF-8. */
function utf8(s: string): Uint8Array
{
	return new TextEncoder().encode(s);
}


describe("Argon2", () =>
{
	describe("keys", () =>
	{
		test.each([
			[Argon2Type.ARGON2D, "512b391b6f1162975371d30919734294f868e3be3984f3c1a13a4db9fabe4acb"],
			[Argon2Type.ARGON2I, "c814d9d1dc7f37aa13f0d77f2494bda1c8de6b016dd388d29952a4c4672b6ce8"],
			[Argon2Type.ARGON2ID, "0d640df58d78766c08c037a34a8b53c9d01ef0452d75b65eb52520e96b01e659"]
		])("match RFC 9106 for %s", (type, hex) =>
		{
			const a: Argon2 = new Argon2({ type, memory: 32, iterations: 3, parallelism: 4, secret: new Uint8Array(8).fill(3) });
			const key: Uint8Array = a.deriveKey(new Uint8Array(32).fill(1), new Uint8Array(16).fill(2), new Uint8Array(12).fill(4));

			expect(Hex.DEFAULT.encodeBytes(key)).toBe(hex);
		});


		test("match the reference implementation", () =>
		{
			const long: Argon2 = new Argon2({ memory: 256, iterations: 2, parallelism: 3, hashSize: 100 });
			expect(Hex.DEFAULT.encodeBytes(long.deriveKey(utf8("password"), utf8("somesalt")))).toBe(
				"452f4f83130e7bb2dbc1fe343f627784da5829b0f047537428666e2d1dccfe716c0546debc1890b7f504805e91ab9f3e3c2951d617cfb4162ccf" +
				"62952356ad13a9b3aff9a2d6f2cffe577be4f8eadcea9ef618999956fdabf24cce8fe2c3e5ccc60f1f4c");

			const short: Argon2 = new Argon2({ type: Argon2Type.ARGON2I, memory: 100, iterations: 1, parallelism: 3, hashSize: 16 });
			expect(Hex.DEFAULT.encodeBytes(short.deriveKey(utf8("pw"), utf8("saltsalt")))).toBe("e81a955bf680a3ebb88879c8f8cfbd33");
		});


		test("need a salt", () =>
		{
			expect(() => Argon2.DEFAULT.deriveKey(utf8("x"), new Uint8Array(3))).toThrow(RangeError);
		});
	});


	describe("password hashes", () =>
	{
		test.each([
			["Spellbook äöü", "$argon2id$v=19$m=1024,t=3,p=2$MDEyMzQ1Njc4OWFiY2RlZg$IdDAQ6bTzw4c/9roK0I/cUC7gGffcbI+rvgnsdqlBMk"],
			["Spellbook äöü", "$argon2i$v=19$m=1024,t=3,p=2$MDEyMzQ1Njc4OWFiY2RlZg$mKDv86mPkVtELoKnXI197DJQzd2gSLQN2QeaJZsYPOY"],
			["Spellbook äöü", "$argon2d$v=19$m=1024,t=3,p=2$MDEyMzQ1Njc4OWFiY2RlZg$vvpUMZIpncfWnjsDh8j+IHzQkiqVTu+esdBAoQ4X1xM"],
			["", "$argon2id$v=19$m=8,t=1,p=1$c2FsdHNhbHQ$R3u9vA"]
		])("of the reference implementation are verified: %#", (password, hash) =>
		{
			expect(Argon2.DEFAULT.verify(password, hash)).toBe(true);
			expect(Argon2.DEFAULT.verify(password + "x", hash)).toBe(false);
		});


		test("are created and verified", () =>
		{
			const a: Argon2 = new Argon2({ memory: 64, iterations: 1, parallelism: 2 });
			const hash: string = a.hash("geheim");

			expect(hash).toMatch(/^\$argon2id\$v=19\$m=64,t=1,p=2\$[A-Za-z0-9+/]{22}\$[A-Za-z0-9+/]{43}$/);
			expect(a.hash("geheim")).not.toBe(hash);
			expect(Argon2.DEFAULT.verify("geheim", hash)).toBe(true);
			expect(a.verify("Geheim", hash)).toBe(false);
		});


		test("have secure defaults", () =>
		{
			expect(Argon2.DEFAULT.hash("geheim").startsWith("$argon2id$v=19$m=19456,t=2,p=1$")).toBe(true);
		});


		test("depend on the secret", () =>
		{
			const options: Argon2Options = { memory: 32, iterations: 1 };
			const a: Argon2 = new Argon2({ ...options, secret: utf8("pepper") });
			const hash: string = a.hash("geheim");

			expect(a.verify("geheim", hash)).toBe(true);
			expect(new Argon2(options).verify("geheim", hash)).toBe(false);
			expect(new Argon2({ ...options, secret: utf8("salt") }).verify("geheim", hash)).toBe(false);
		});


		test("are replaced if they are weaker", () =>
		{
			const weak: Argon2 = new Argon2({ memory: 32, iterations: 1 });
			const strong: Argon2 = new Argon2({ memory: 64, iterations: 2 });
			const hash: string = weak.hash("geheim");

			expect(weak.needsRehash(hash)).toBe(false);
			expect(strong.needsRehash(hash)).toBe(true);
			expect(weak.needsRehash(strong.hash("geheim"))).toBe(false);
			expect(new Argon2({ type: Argon2Type.ARGON2I, memory: 32, iterations: 1 }).needsRehash(hash)).toBe(true);
			expect(new Argon2({ memory: 32, iterations: 1, parallelism: 2 }).needsRehash(hash)).toBe(true);
			expect(weak.needsRehash(new Pbkdf2({ iterations: 1 }).hash("geheim"))).toBe(true);
		});


		test.each([
			"", "geheim", "$argon2id$v=16$m=8,t=1,p=1$c2FsdHNhbHQ$R3u9vA", "$argon2x$v=19$m=8,t=1,p=1$c2FsdHNhbHQ$R3u9vA", "$argon2id$v=19$m=8,t=1$c2FsdHNhbHQ$R3u9vA",
			"$argon2id$v=19$m=7,t=1,p=1$c2FsdHNhbHQ$R3u9vA", "$argon2id$v=19$m=8,t=0,p=1$c2FsdHNhbHQ$R3u9vA", "$argon2id$v=19$m=8,t=1,p=1$c2FsdA$R3u9vA",
			"$argon2id$v=19$m=8,t=1,p=1$c2FsdHNhbHQ$R3u9v!", "$pbkdf2-sha256$i=1000$c2FsdHNhbHQ$R3u9vA"
		])("are not accepted if invalid: '%s'", hash =>
		{
			expect(Argon2.DEFAULT.verify("", hash)).toBe(false);
			expect(Argon2.DEFAULT.needsRehash(hash)).toBe(true);
		});
	});


	test.each<Argon2Options>([
		{ memory: 7 }, { memory: 15, parallelism: 2 }, { memory: Argon2.MAX_MEMORY + 1 }, { iterations: 0 }, { parallelism: 0 }, { parallelism: 256 }, { saltSize: 7 },
		{ hashSize: 15 }, { type: "x" as Argon2Type }
	])("rejects the parameters %o", options =>
	{
		expect(() => new Argon2(options)).toThrow(RangeError);
	});
});
