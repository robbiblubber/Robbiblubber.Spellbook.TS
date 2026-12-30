import { describe, expect, test } from "vitest";

import { AESGCM, Argon2, Base62, Base64, Ddn, FunnelCake, GZip, Hex, InvertedBase62, MD5, Pbkdf2, SHA1, SHA256, SHA384, SHA512, member } from "../src/index.js";
import type { DdnElement } from "../src/index.js";
import { DOCUMENT, FIXED, JAVA_DOCUMENT, JAVA_RECORDS, JAVA_TEXT, RECORDS, TEXT } from "./ExchangeData.js";



/** Level. */
enum Level
{
	Low = 0,
	High = 5
}



/** Package. */
class Package
{
	@member() public name: string = "";
	@member([Number]) public versions: number[] = [];
	@member(String) public note?: string | undefined;
}



/** Project. */
class Project
{
	@member() public name: string = "";
	@member() public created: Date = new Date(0);
	@member(Level) public level: Level = Level.Low;
	@member([Package]) public packages: Package[] = [];
	@member([Map, String, Number]) public counts: Map<string, number> = new Map();
}



/**
 * Checks the project in a document.
 *
 * @param document - Document.
 */
function checkProject(document: DdnElement): void
{
	const project: Project | undefined = Ddn.deserialize(Project, document);

	expect(project?.name).toBe(TEXT);
	expect(project?.created.toISOString()).toBe("2026-10-19T06:15:30.250Z");
	expect(project?.level).toBe(Level.High);
	expect(project?.packages.map(m => [m.name, m.versions, m.note])).toEqual([["a,b", [0, 7], undefined], ["core", [], "x = {1};\n\t//"]]);
	expect(project?.counts).toEqual(new Map([["a/b", 2], ["ü ", -1]]));
}



describe("Exchange", () =>
{
	const key: AESGCM = new AESGCM(Uint8Array.from({ length: 32 }, (_, n) => n));


	test("reads and writes documents of .NET and Python", () =>
	{
		checkProject(Ddn.create(DOCUMENT));

		// The offset of the timestamp depends on the time zone of the system.
		const normalize = (s: string): string => s.replace(/^created = .*;/m, "");
		expect(normalize(Ddn.serialize(Ddn.deserialize(Project, Ddn.create(DOCUMENT))).toString())).toBe(normalize(DOCUMENT));
	});


	test("writes the same encoded values and hashes", () =>
	{
		expect([
			Base62.DEFAULT.encodeBytes(Uint8Array.of(0, 0, 15, 255)),
			InvertedBase62.DEFAULT.encodeInt(256),
			Base64.URL.encodeBytes(Uint8Array.of(0, 255, 16, 251)),
			Hex.DEFAULT.encodeLong(-2n),
			Base62.DEFAULT.encodeDouble(1.5),
			FunnelCake.BASE64.encodeString(TEXT),
			MD5.HEX.hashString(TEXT),
			SHA1.BASE64.hashString(TEXT),
			SHA256.BASE62.hashString(TEXT),
			SHA384.INVERTED_BASE62.hashString(TEXT),
			SHA512.HEX.hashString(TEXT)
		]).toEqual(FIXED);
	});


	test.each(RECORDS)("reads the records of $source", data =>
	{
		expect(key.decodeToString(data.key)).toBe(TEXT);
		expect(new AESGCM("Paßwort").decodeToString(data.password)).toBe(TEXT);
		checkProject(Ddn.create(data.document, { encoder: key }));
		expect(GZip.BASE62.decodeToString(data.gzip)).toBe(TEXT);

		expect(Pbkdf2.DEFAULT.verify(TEXT, data.pbkdf2)).toBe(true);
		expect(Pbkdf2.DEFAULT.verify("x", data.pbkdf2)).toBe(false);
		expect(Argon2.DEFAULT.verify(TEXT, data.argon2)).toBe(true);
		expect(new Argon2({ secret: Uint8Array.of(1, 2, 3) }).verify(TEXT, data.argon2Secret)).toBe(true);
		expect(Argon2.DEFAULT.verify(TEXT, data.argon2Secret)).toBe(false);
	});


	test("reads the document and records of Java", () =>
	{
		const [encrypted, password, pbkdf2, argon2, gzip] = JAVA_RECORDS;
		expect(new AESGCM(new Uint8Array(32)).decodeToString(encrypted)).toBe(JAVA_TEXT);
		expect(new AESGCM("geheim").decodeToString(password)).toBe(JAVA_TEXT);
		expect(Pbkdf2.DEFAULT.verify(JAVA_TEXT, pbkdf2)).toBe(true);
		expect(Argon2.DEFAULT.verify(JAVA_TEXT, argon2)).toBe(true);
		expect(GZip.BASE62.decodeToString(gzip)).toBe(JAVA_TEXT);

		const project: Project | undefined = Ddn.deserialize(Project, Ddn.create(JAVA_DOCUMENT));
		expect(project?.packages.map(m => [m.name, m.versions])).toEqual([["core", [1, 2]], ["a,b", [3]]]);
		expect(Ddn.create(JAVA_DOCUMENT).toString()).toBe(JAVA_DOCUMENT);
	});
});
