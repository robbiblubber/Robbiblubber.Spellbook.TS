import { describe, expect, test } from "vitest";

import { Base62, Hex, MD5, PlainText, SHA1, SHA256, SHA384, SHA512 } from "../src/index.js";



describe("HashBase", () =>
{
	test.each([
		["abc", "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad", "iDUK5mbjE0q8kxKur8d0acwb3mlMY7nzH5i6WpR5bav",
			"Iduk5MBJe0Q8KXkUR8D0ACWB3MLmy7NZh5I6wPr5BAV", "ungWv48Bz+pBQUDeXa4iI7ADYaOWF3qctBD/YfIAFa0", "4NjUkTaz87FZto8hbWIO6E", "OCL0sP18XM6bXxMmNhRtCAUAlXJ"],
		["", "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855", "rzWtdMwJelxEeMmeB0EiiEGkAYggupnSUjWEepHLxI5",
			"RZwTDmWjELXeEmMEb0eIIegKayGGUPNsuJweEPhlXi5", "47DEQpj8HBSa+/TImW+5JCeuQeRkm5NMpJWZG3hSuFU", "6SFsQFoWZKg7DZ3I6vLDPK", "V8Va6wNpvtoe1O39WAnfvMaQejJ"],
		["äöü€", "1dd197a44296eb8305cc81951cbf2ade302ca09d5924013631e2e42103e0f2b6", "74OgG812x8sQX8fIp5UpCZFIew0ZJI2Aj8ZhRfY562A",
			"74oGg812X8Sqx8FiP5uPczfiEW0zji2aJ8zHrFy562a", "HdGXpEKW64MFzIGVHL8q3jAsoJ1ZJAE2MeLkIQPg8rY", "6ojuBiClwuVpNGTJbp1j1h", "72lDoyNryddlsobXRKP4ZmX6OYT"],
		["pw142", "00dba10ee7253edc99748d5b0435e5516c52b09d263737fef1733a7f7d61446c", "Cc1csipN5OIWDk6jflFtilwBKxcxG4r4e6CtZFU5fA",
			"cC1CSIPn5oiwdK6JFLfTILWbkXCXg4R4E6cTzfu5Fa", "ANuhDuclPtyZdI1bBDXlUWxSsJ0mNzf+8XM6f31hRGw", "2x0JqRN9EGfDZFVVkxYR3S", "3uBIH5aPl24rK58fiKB1T8kL6a"],
		["pw280", "0070b0c577e77657071706ac8312d37648632a00408ccb3d7d9c7d5936f8b867", "6TFi6cBbf0RUlU1g8UBBM4KgP9vlOyLqzH4pdPchUt",
			"6tfI6CbBF0ruLu1G8ubbm4kGp9VLoYlQZh4PDpCHuT", "AHCwxXfndlcHFwasgxLTdkhjKgBAjMs9fZx9WTb4uGc", "33YP6fHrCQRXUHe7rRDwoK", "EdTxLzlutO4IxFpyAo6zqSPAckH"]
	])("gives the same hashes for '%s' as in .NET", (value, hex, base62, inverted, base64, md5, sha1) =>
	{
		expect(SHA256.HEX.hashString(value)).toBe(hex);
		expect(SHA256.BASE62.hashString(value)).toBe(base62);
		expect(SHA256.INVERTED_BASE62.hashString(value)).toBe(inverted);
		expect(SHA256.BASE64.hashString(value)).toBe(base64);
		expect(MD5.BASE62.hashString(value)).toBe(md5);
		expect(SHA1.BASE62.hashString(value)).toBe(sha1);
		expect(SHA256.BASE62.verify(value, base62)).toBe(true);
	});


	test("supports all algorithms", () =>
	{
		expect(MD5.HEX.hashString("abc")).toBe("900150983cd24fb0d6963f7d28e17f72");
		expect(SHA1.HEX.hashString("abc")).toBe("a9993e364706816aba3e25717850c26c9cd0d89d");
		expect(SHA384.HEX.hashString("abc")).toBe("cb00753f45a35e8bb5a03d699ac65007272c32ab0eded1631a8b605a43ff5bed8086072ba1e7cc2358baeca134c825a7");
		expect(SHA512.HEX.hashString("abc")).toBe("ddaf35a193617abacc417349ae20413112e6fa4e89a97ea20a9eeee64b55d39a2192992a274fc1a836ba3c23a3feebbd454d4423643ce80e2a9ac94fa54ca49f");
		expect(SHA512.BASE62.hashString("abc")).toBe("pTB2uLHVjZnV5fgkAz4uofSJjsROB6qP8qQxoESSwuId4xoouXhO04gZe5T1XQYXLu9yRVqEEe3fmp5Wlbvy6J");
	});


	test("hashes bytes and numbers", () =>
	{
		const bytes = (s: string): Uint8Array => Hex.DEFAULT.decodeToBytes(s);

		expect(SHA256.HEX.hashBytes(new TextEncoder().encode("abc"))).toBe(SHA256.HEX.hashString("abc"));
		expect(SHA256.HEX.hashInt(42)).toBe("e8a4b2ee7ede79a3afb332b5b6cc3d952a65fd8cffb897f5d18016577c33d7cc");
		expect(SHA256.BASE62.hashInt(42)).toBe("tALa6HuT3qdyWwpSWow1x3JOo9vgJkkG0k8fmnbq2FI");
		expect(SHA256.HEX.hashLong(42n)).toBe(SHA256.HEX.hashBytes(bytes("2a00000000000000")));
		expect(SHA256.HEX.hashDouble(1.5)).toBe(SHA256.HEX.hashBytes(bytes("000000000000f83f")));
	});


	test("detects wrong hashes and encoders", () =>
	{
		expect(SHA256.BASE62.verify("abd", "iDUK5mbjE0q8kxKur8d0acwb3mlMY7nzH5i6WpR5bav")).toBe(false);
		expect(SHA256.BASE62.verify("abc", "short")).toBe(false);
		expect(new SHA256().encoder).toBe(Hex.DEFAULT);
		expect(new SHA256(Base62.DEFAULT).hashString("abc")).toBe(SHA256.BASE62.hashString("abc"));
		expect(() => new SHA256(PlainText.DEFAULT)).toThrow(TypeError);
	});
});
