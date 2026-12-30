import { describe, expect, test } from "vitest";

import type { Pbkdf2Algorithm } from "../src/index.js";
import { Base64, Hex, Pbkdf2, SHA256 } from "../src/index.js";



describe("Pbkdf2", () =>
{
	test.each([
		[1, "120fb6cffcf8b32c43e7225256c4f837a86548c92ccc35480805987cb70be17b"],
		[2, "ae4d0c95af6b46d32d0adff928f06dd02a303f8ef3c251dfd6e2d85a95474c43"],
		[4096, "c5e478d59288c841aa530db6845c4c8d962893a001ce4e11a4963873aa98134a"]
	])("matches the test vector with %d iterations", (iterations, hex) =>
	{
		const hash: string = `$pbkdf2-sha256$i=${iterations}$${Base64.DEFAULT.encodeString("salt")}$${Base64.DEFAULT.encodeBytes(Hex.DEFAULT.decodeToBytes(hex))}`;

		expect(Pbkdf2.DEFAULT.verify("password", hash)).toBe(true);
		expect(Pbkdf2.DEFAULT.verify("Password", hash)).toBe(false);
	});


	test.each<Pbkdf2Algorithm>(["sha256", "sha384", "sha512"])("hashes and verifies with %s", algorithm =>
	{
		const p: Pbkdf2 = new Pbkdf2({ algorithm, iterations: 1000 });
		const hash: string = p.hash("geheim ä");

		expect(hash.startsWith(`$pbkdf2-${algorithm}$i=1000$`)).toBe(true);
		expect(p.hash("geheim ä")).not.toBe(hash);
		expect(Pbkdf2.DEFAULT.verify("geheim ä", hash)).toBe(true);
		expect(p.verify("Geheim ä", hash)).toBe(false);
	});


	test("knows when a password has to be hashed again", () =>
	{
		const weak: Pbkdf2 = new Pbkdf2({ iterations: 1000 });
		const strong: Pbkdf2 = new Pbkdf2({ iterations: 2000 });
		const hash: string = weak.hash("x");

		expect(weak.needsRehash(hash)).toBe(false);
		expect(strong.needsRehash(hash)).toBe(true);
		expect(new Pbkdf2({ algorithm: "sha512", iterations: 1000 }).needsRehash(hash)).toBe(true);
		expect(new Pbkdf2({ iterations: 1000, hashSize: 64 }).needsRehash(hash)).toBe(true);
	});


	test.each([
		SHA256.HEX.hashString("x"), "$pbkdf2-sha256$i=abc$AAAA$AAAA", "$pbkdf2-md5$i=1$AAAA$AAAA", "$pbkdf2-sha256$i=0$AAAA$AAAA", "$pbkdf2-sha256$i=1$AAAA$A!",
		"$pbkdf2-sha256$i=9999999999$AAAA$AAAA", "$pbkdf2-sha256$i=1$=$AAAA", ""
	])("does not accept the hash '%s'", hash =>
	{
		expect(Pbkdf2.DEFAULT.verify("x", hash)).toBe(false);
		expect(Pbkdf2.DEFAULT.needsRehash(hash)).toBe(true);
	});


	test("has secure defaults and checks its parameters", () =>
	{
		expect(Pbkdf2.DEFAULT).toMatchObject({ algorithm: "sha256", iterations: 600_000, saltSize: 16, hashSize: 32 });
		expect(new Pbkdf2({ algorithm: "sha512" }).iterations).toBe(210_000);

		expect(() => new Pbkdf2({ algorithm: "md5" as Pbkdf2Algorithm })).toThrow(RangeError);
		expect(() => new Pbkdf2({ iterations: 0 })).toThrow(RangeError);
		expect(() => new Pbkdf2({ iterations: 1.5 })).toThrow(RangeError);
		expect(() => new Pbkdf2({ saltSize: 4 })).toThrow(RangeError);
		expect(() => new Pbkdf2({ hashSize: 8 })).toThrow(RangeError);
	});
});
