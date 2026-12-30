/** Data written by another Spellbook library. */
export interface ExchangeData
{
	/** Name of the library. */
	readonly source: string;

	/** Text encrypted with a key. */
	readonly key: string;

	/** Text encrypted with a password. */
	readonly password: string;

	/** Document encrypted with the key. */
	readonly document: string;

	/** PBKDF2 hash of the text. */
	readonly pbkdf2: string;

	/** Argon2 hash of the text. */
	readonly argon2: string;

	/** Argon2 hash of the text with a secret. */
	readonly argon2Secret: string;

	/** Compressed text. */
	readonly gzip: string;
}



/** Text in all records. */
export const TEXT: string = "Grüße aus Wien 🦝";

/** Document written by .NET and Python. */
export const DOCUMENT: string = "created = 2026-10-19 08:15:30.250+02:00;\r\nlevel = High;\r\nname = Grüße aus Wien 🦝;\r\n\r\ncounts\r\n{\r\n    a\\/b = 2;\r\n    ü\\_ = -1;\r\n}\r\n\r\npackages\r\n{\r\n    0\r\n    {\r\n        name = a\\,b;\r\n        note = \\0;\r\n        versions = 0, 7;\r\n    }\r\n\r\n    1\r\n    {\r\n        name = core;\r\n        note = x \\= \\{1\\}\\;\\n\\t\\/\\/;\r\n        versions = ;\r\n    }\r\n}\r\n";

/** Encoded values and hashes written by .NET and Python. */
export const FIXED: readonly string[] = [
	"00143",
	"h32",
	"AP8Q-w",
	"feffffffffffffff",
	"GX1",
	"OQD96Z6uKA9cHzxEd0lVWk7QzOn2",
	"ac05da7688cb6423dba987d08df9f755",
	"JC5H4gqyAGuVgUaC2q8aO5vb40I",
	"esOEKVvD23vJWp2jD8n3o5veQt1MozfPQrBEpISoryi",
	"4pLiv0ZhnOr3C73rq8J9agKO48FvzUJmhlGM8yUXmKDy0FVfsIvJMx0j7c0cW2lFj",
	"74f207d2ecbe5688e6ec36dec31850262a2c0c261ff3605a35c030b384b6e02db01f53404e8329786973a4fa58174e4a370ea39de2900e52b656dffb2851b37e"
];

/** Data written by .NET and Python. */
export const RECORDS: readonly ExchangeData[] = [
	{
		source: ".NET",
		key: "AQUYw3HxjpXo6CdqIiHPU9gmtN8ouLc37r6lf4W5vvZTA5sWGxbEl3DESGuiAXJFXcI",
		password: "AgAABLCTfNgVxHCZUU02vJ2kWzDab30ln7Ay86yu5PF54bXs+OtQwI5zEpCFEhnKwY0ZAdHnFQnEi4BRAoCyfvfyrouOEw",
		document: "AVldt9SuJKKFcyrbkZYWZavDGCY8HlAwvQNexAaExb9955ZnbY6w4PdYOFFiBN4cDFpOtYKjaoXUhqXCY0IqeXJRYer3Ybfhwq7baQ/57UnhzvjJcFS0YyEZHKbeRstsxSdUfVcI6iH32tSKl2PNtbBQ6wHtC1GgC+IkTyEWG2pap13v9s0XMHOeHuvCFIdDOgX0rowWQGidJzaSr4LCbU84y3pOUvvUkY1JYrFqq/zZSGyZgSLq6HYlxxdtuoB7WiM86V22kcLO6Zjgcdc6uSI25SbfSAejD6JSRIvq1wxEnnl0wKDCt7x3Qy0dUQB3QAGnyr4dU6mqbRB/eea0Fcz4XPnGg+1ITBjn0DASARW790O2LkNKLN6ddXG84iPxmvwaehrIEz25EF8gLmhTTfX7hPizEUZzJwdG2TQtcjqTw5e2WIvL17vraHxF49l3hJn+FO2v9KWOrs1/qzoZu4YyYnPYWXmioQ6OFw1OuAc9kMMyB1rrDg",
		pbkdf2: "$pbkdf2-sha384$i=1200$KdOW4gHbjcz5RISfN7FUmQ$4ukR5sUjc8ZhtuUS7ZLzM8gTnzFUJ8q7ddRv33VMOr8",
		argon2: "$argon2id$v=19$m=64,t=2,p=1$dnuezOpS7iZwgssPlh0ugA$0lmK/lU8pY9JKirnuPMHl7V0VFvo2+9VT1egXQI+jKU",
		argon2Secret: "$argon2id$v=19$m=64,t=2,p=1$X+PWBCPRsz7NeS5hdvN1Vg$TdQaQqXMudDEFqT+gCitf9/fIjNRFHqccLZ+aTx2egc",
		gzip: "jCnOMMaKCPvVY7e2pgezD0MWolhXlg9pYyoGptoy0mb6QzoShhEXtRNg"
	},
	{
		source: "Python",
		key: "Af3djxlE5YHzxX/JFGYUsics3isupBzB9DTLH0vj7T+i63kRoZIuXrL+Ii4FvI533Gc",
		password: "AgAABLD7+JqS+YoECzM17EjaLlQ3gBPhybwvQHAIj8Fw6m6dDVHYybxROeJVJSrmvY0lzx/swtt7aiGHVYxSWQ/eHJHp9A",
		document: "Ab9qq1PS0LR1vWLEe1WGUA5s89+260wx3IT4Q+ZoUR0HVoN0eMOwSMqLl53lZrRQgp5Rgm+CmtxdSXPuwNZq0E0oLnRLWY/j4kM27jyftPgG8fZbUA8ahLHz9WLd4DAFTCp8MdG4x6kpZj88NR0LXTONrgP7TOiDwsl4rkwDPDgXbnuS7U6JQxeNn9I0u/BCHmJiALErNA8cIoZEHDEdRM+BV9Ecukukl5jZpc/CmIHB9yi6ISpn+veoETeW2arRp4RIZQtGk9yhTh29iwkChwHlhgVZ04GpjF0pKafXl/FcIthVPuCgTFVltkvak8lDkEW69hiuZI1gi5TfZe/VUGGGeNjTeeXlC62vnhONFbQqg5mW9MKViMBuBmW839NG2KzcRMbt+5dRmn27/KiAAdFHU8V9+F5uhNHxwPBs/RMs8QQgjn8s1uDH3+3//jVFpqa4dVgKCtfn7LKr01tvdkegqbP33SytHHmI9cxVIJ56Ffn3T+BWYQ",
		pbkdf2: "$pbkdf2-sha384$i=1200$g6h99hKCuR2QtXCqXgKRfg$x5T2bY+FeSsduhWyK0pooGmxJw+n1IJ8AmUgrcv6Sxw",
		argon2: "$argon2id$v=19$m=64,t=2,p=1$TAMsH0LkHm+5Y/15TtJo9Q$Z6h4sUz22Im+ZiCO8bAW7SovbZdy4+W1K6uhVPtgFik",
		argon2Secret: "$argon2id$v=19$m=64,t=2,p=1$5gGsICiHc74GLrFPWKYCGA$xOABfcBGXapzNntKSqTXryM+ecNVEF+XNkbNmbZ+QAY",
		gzip: "jCnOMMaKCPvZWrQXOUyAH0CrYn9t7vODyCSBaJKa6xRVrotkWkaqcuno"
	}
];

/** Text in the records written by Java. */
export const JAVA_TEXT: string = "Spellbook äöü 🦝";

/** Data written by Java: text encrypted with a key and a password, PBKDF2 hash, Argon2 hash and compressed text. */
export const JAVA_RECORDS: readonly [string, string, string, string, string] = [
	"ASRJCUyBxNia6j7mkdApGMCa7agxdIULR/VPFLfRkP69N8bjKqeggR6l8Pz3M9NQFRg",
	"AgAABLDboufT4dF1/1CjMj1LvRgWbGc0D+KJV9Xq5dYBtG06mzOULuPmiQuDfrosdxEJnw2FnzfBGvY9RD31I+4md+btHg",
	"$pbkdf2-sha384$i=1200$Cx5OEG13u4CPEyVFCcsTVA$QnWlMZ7m6YG3M11Wi4CXtFmE7LWolT4Obp+j8NeW0Zo",
	"$argon2id$v=19$m=64,t=2,p=1$9fL0wxnKR60pxgEOJR2zIw$ZxhKQtIv2ASAoDM+XNOnzNmiEe/0Ai4NXVJuzH8zclA",
	"jCnOMMaKCPvZWSlSpJEnCnQbxpJ3JoACRI3xfjiw83Fmc0UluywNhH3g"
];

/** Document written by Java. */
export const JAVA_DOCUMENT: string = "name = Räuber\\;🦝;\r\n\r\ncounts\r\n{\r\n    a\\/b = 2;\r\n}\r\n\r\npackages\r\n{\r\n    0\r\n    {\r\n        name = core;\r\n        versions = 1, 2;\r\n    }\r\n\r\n    1\r\n    {\r\n        name = a\\,b;\r\n        versions = 3;\r\n    }\r\n}\r\n";
