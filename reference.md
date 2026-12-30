# @robbiblubber/spellbook reference

This document describes the details of the library. For an introduction see the
[readme](README.md). The editor shows the documentation of each class and method.

Classes from `@robbiblubber/spellbook` work in Node.js and in browsers, classes from
`@robbiblubber/spellbook/node` need Node.js.


## ddn

ddn is a hierarchical key-value format. The complete format is described in the
[ddn specification](ddn.md).

### Reading and writing

```ts
import { Ddn } from "@robbiblubber/spellbook";

const cfg = Ddn.create("window { size = 1280, 800; }");

cfg.get("window/size", [Number]);                    // [1280,800]
cfg.get("window/title", "Untitled");                 // "Untitled"
cfg.at("window/title").exists;                       // false

cfg.set("window/title", "Spellbook");
cfg.at("window").set("size", [1024, 768]);
cfg.get("window/size");                              // "1024, 768"
```

- `get(path)` returns the text of a value, `get(path, type)` a typed value, and `get(path, defaultValue)` a value with
  the type of the default. All of them can be combined as `get(path, type, defaultValue)`. NULL, missing and invalid
  values result in the default value or in `undefined`.
- `set(path, value)` writes a value and creates missing sections. `null` and `undefined` are written as NULL.
- `at(path)` returns an element, `element(name)` a child with this exact name, for names that contain a slash. The element
  itself has `as()` and `assign()` in place of `get()` and `set()`.
- Reading never changes a document. An element of a path that does not exist is added when something is written to it.
- Paths are relative to the element (`a/b`) or absolute (`/a/b`). `.` is the element itself, `..` its parent.

### Types

Types are given with their constructors:

| Type | Value |
| --- | --- |
| `String`, `Number`, `Boolean`, `Date`, `URL` | Single value |
| `BigInt` | 64-bit integer; `Number` is only exact up to 2^53 |
| `Color` | Value of the enumeration `Color`, or object of the class `Color` |
| `[Number]` | Array |
| `[Set, Number]` | Set |
| `[Map, String, Number]` | Map with the types of keys and values |
| `[Object, Number]` | Object used as a dictionary, with the type of its values |
| `DdnElement` | Copy of a section |
| `() => Contact` | Class that is defined later, or that refers to itself |

An enumeration is written with its names if `set()` knows it. Names and numbers are read:

```ts
import { Ddn } from "@robbiblubber/spellbook";

enum Day { MONDAY = 1, FRIDAY = 5 }

const cfg = Ddn.create();
cfg.set("backup/day", Day.FRIDAY, Day);
cfg.get("backup/day");                               // "FRIDAY"
cfg.get("backup/day", Day);                          // 5
```

Dates are written in the local time zone with its offset. A timestamp without time zone is a local time.

### Working with elements

```ts
import { Ddn } from "@robbiblubber/spellbook";

const doc = Ddn.create("a = 1; s { x = 1; t { } }");

for(const i of doc.at("s")) { console.log(i.path); } // /s/x, /s/t
doc.at("s").sections.map(m => m.name);               // ["t"]

doc.at("s/x").name = "y";                            // rename
doc.at("s/y").moveTo(doc.at("other"));               // move, creates the target section
doc.at("s").copyTo(doc.at("backup"));                // deep copy
doc.remove("a");
doc.merge(Ddn.create("other { y = 2; }"));           // replaces existing values
doc.get("other/y", 0);                               // 2
```

`elements`, `sections` and `values` return the children, `name`, `path`, `parent` and `root` the position. `clone()` creates
an independent copy. If a name occurs twice in a text, a value replaces the earlier one and a section is merged;
`parsedDuplicates` lists these elements.

### Formatting and files

`toString()` and `DdnFile.save()` take options: `multiLine`, `sectionSpacing`, `ordered`, `ignoreNullElements`, `indent`,
`newLine` and `encoder`. `Ddn.SINGLE_LINE` writes a document in one line:

```ts
import { Ddn, GZip } from "@robbiblubber/spellbook";

const cfg = Ddn.create("b { c = 2; } a = 1;");
cfg.toString(Ddn.SINGLE_LINE);                       // "a = 1; b { c = 2; }"

const packed = cfg.toString({ encoder: GZip.BASE62 });
Ddn.create(packed, { encoder: GZip.BASE62 }).get("a", 0); // 1
```

`DdnFile` reads UTF-8 and UTF-16 and writes UTF-8 with byte order mark. Unless `append` is set, a file is replaced only when
it has been written completely. `openAsync()` and `saveAsync()` do the same without blocking.


## Serialization

`Ddn.serialize()` writes an object, `Ddn.deserialize()` creates one. `Ddn.serializeTo()` writes into an existing section, and
`Ddn.deserializeInto()` changes an existing object. `set()` and `get()` accept objects as well.

- Members are marked with `@member`: fields, accessors, and getters with or without setter. Members of base classes are
  included. The name in TypeScript can be private, but not `#private`.
- `@member()` takes the type from the value. It is sufficient for members that always are a string, number, `bigint`, Boolean,
  `Date`, `URL` or `DdnElement`. All others need a type; the compiler reports if it is missing or wrong.
- `@member(type, { name, direction })` changes the name of the element, or only writes (`SerializationDirection.OUTBOUND`) or
  only reads (`INBOUND`) a member.
- Plain objects are written with all their properties, but they cannot be read as such. Use a class, or `[Object, type]`.
- Objects are created without parameters. A member that is missing in the document or has an invalid value keeps the value it
  has after that, so default values survive.
- Read-only objects and collections are filled.
- Circular references, dictionary keys that are not single values, and NULL as an item of a collection throw a
  `SerializationError`, whose message contains the path.

### Derived classes

Type names are not written by default. With `TypeNameHandling.AUTO`, they are written where the class of an object differs
from the declared class. Only the classes listed in `types` can be written and created by name:

```ts
import { Ddn, TypeNameHandling, member } from "@robbiblubber/spellbook";
import type { SerializationOptions } from "@robbiblubber/spellbook";

class Animal { @member() public name: string = ""; }
class Dog extends Animal { @member() public barks: boolean = true; }
class Zoo { @member([Animal]) public animals: Animal[] = [new Dog()]; }

const options: SerializationOptions = { typeNames: TypeNameHandling.AUTO, types: { "MyApp.Dog, MyApp": Dog } };
const data = Ddn.serialize(new Zoo(), options);

data.get("animals/0/$type");                         // "MyApp.Dog, MyApp"
Ddn.deserialize(Zoo, data, options)?.animals[0] instanceof Dog; // true
```

For files that are exchanged with .NET, use the type names written there, as in the example. .NET also writes type names for
collections when all type names are requested; they are ignored.

### Custom serializers

A custom serializer handles classes that need a special format or parameters for their constructor. It is also used for
derived classes:

```ts
import { Ddn } from "@robbiblubber/spellbook";

class Size
{
	public constructor(public readonly width: number, public readonly height: number)
	{}
}

Ddn.registerSerializer(Size, {
	serialize: (value, element) => { element.assign([value.width, value.height]); },
	deserialize: element =>
	{
		const [width = 0, height = 0] = element.as([Number], []);
		return new Size(width, height);
	}
});

const cfg = Ddn.create();
cfg.set("window/size", new Size(800, 600));
cfg.get("window/size");                              // "800, 600"
cfg.get("window/size", Size)?.width;                 // 800
```

Both methods receive a context as last parameter. It serializes nested values, and its methods `serializeMembers()` and
`deserializeMembers()` apply the default serialization.


## Encoding

Encoders convert bytes, strings and numbers to text and back:

- `Base62` and `InvertedBase62` use digits and letters only, so the result can be used in file names and URLs. `BaseN` encodes
  to any base with an own alphabet.
- `Base64` writes standard Base64 without padding, `Base64.URL` the alphabet for URLs. Both alphabets are read.
- `Hex` writes lower case digits, `Hex.UPPER` upper case digits.
- `GZip` compresses data and encodes it with another encoder. `PlainText` leaves text unchanged.

```ts
import { Base62, Base64, Hex } from "@robbiblubber/spellbook";

const text = Base62.DEFAULT.encodeInt(123456789);    // "Okm0t"
Base62.DEFAULT.decodeToInt(text);                    // 123456789

const bytes = Hex.DEFAULT.decodeToBytes("00ff10");
Base64.URL.encodeBytes(bytes);                       // "AP8Q"
```

Invalid input throws a `FormatError`. Own encoders derive from `EncoderBase`. `FileOp.encodeFile()` encodes the contents of a
file.


## Hashing

`MD5`, `SHA1`, `SHA256`, `SHA384` and `SHA512` have instances for hexadecimal, Base64, Base62 and inverted Base62 output:

```ts
import { SHA256 } from "@robbiblubber/spellbook";

const hash = SHA256.HEX.hashString("abc");
SHA256.HEX.verify("abc", hash);                      // true
```

`FileOp.hashFile()` hashes files, also very large ones.

These hashes are fast, which makes them unsuitable for passwords. `Argon2` and `Pbkdf2` hash passwords with a random salt and
store everything that is needed for verification in one string. Their parameters follow the recommendations of OWASP.
`needsRehash()` tells whether a stored hash uses other parameters:

```ts
import { Argon2 } from "@robbiblubber/spellbook";

const hasher = new Argon2({ memory: 32768, iterations: 3 });
const stored = Argon2.DEFAULT.hash("swordfish");
hasher.verify("swordfish", stored);                  // true
hasher.needsRehash(stored);                          // true
```

Hashing a password takes a noticeable time and blocks the thread. A server with many logins should do it in a worker.


## Encryption

`AESGCM` encrypts data with AES-GCM. Modified data and wrong keys are detected and throw a `CryptoError`. The key is given
directly (16, 24 or 32 bytes) or derived from a password (PBKDF2-SHA256, 600,000 iterations):

```ts
import { AESGCM, Base62 } from "@robbiblubber/spellbook";

const cipher = new AESGCM(AESGCM.generateKey(), Base62.DEFAULT);
const encrypted = cipher.encrypt(Uint8Array.of(1, 2, 3));
[...cipher.decrypt(encrypted)];                      // [1,2,3]
cipher.decodeToString(cipher.encodeString("text"));  // "text"
```

`FunnelCake` obfuscates data and is not secure encryption. It exists for data of older Spellbook applications.


## Helpers

- `StringOp`: random strings, number conversion with any base, wildcards, parts of strings and replacements, optionally without
  regard to case
- `StringRdr`: reads a string character by character, for small parsers
- `CalendarOp`: writes and reads the timestamps used in ddn
- `CollectionOp`: random items and shuffling

```ts
import { StringOp, StringRdr } from "@robbiblubber/spellbook";

StringOp.toBase(255, 16);                            // "ff"
StringOp.toLong("ff", 16) === 255n;                  // true
StringOp.toBoolean("Yes");                           // true
StringOp.snip("a b c d", 1, 3);                      // "b c"
StringOp.replaceAll("Hello hello", "HELLO", "bye", false); // "bye bye"

const re = new StringRdr("sum(12, x)");
re.readTo("(");                                      // "sum"
re.readTo(",", ")");                                 // "12"
re.delimiter;                                        // ","
```

### Files

- `PathOp`: directories for configuration and temporary files. Set `PathOp.applicationPart` once at startup. The directories are
  the same as in .NET.
- `FileOp`: copies, deletes, hashes and encodes files, and copies and purges directories. Links to directories are not followed
  when files are deleted.
- `BufferedFileWriter`: collects text and appends it to a file in regular intervals. Nothing is lost, unless the process is
  ended with `process.exit()`.

```ts
import { BufferedFileWriter, PathOp } from "@robbiblubber/spellbook/node";

const writer = new BufferedFileWriter(PathOp.getTempFile("log"));
writer.addWriteErrorListener(e => { console.error(e.error); });
writer.start();
writer.writeLine("started");
writer.stop();
```

### Errors

`ErrorLog` is the error log of the application. `ErrorLog.write()` writes an error that has been handled, `ErrorLog.report()` an
error that nobody handles, and informs the listeners. `TaskOp.forget()` reports the error of a promise that nobody waits for.
`FileErrorLog` writes a text file per day:

```ts
import { ErrorLog, TaskOp } from "@robbiblubber/spellbook";
import { FileErrorLog } from "@robbiblubber/spellbook/node";

ErrorLog.current = new FileErrorLog("log", "myapp");
ErrorLog.addReportedListener(e => { console.error(e.error); });

TaskOp.forget(Promise.resolve(), "synchronization");
```


## Differences from .NET

- Only members marked with `@member` are serialized, because types do not exist at runtime in TypeScript.
- Missing values are `undefined`. `null` only stands for NULL items in `DdnElement.items`, and for members that already were `null`.
- Classes that depend on .NET (`PluginLoader`, `SingleInstance`, `ClassOp`, `VersionOp`, `Disposal`, `StreamOp`) are missing. The
  language offers `using` to release resources.
- `StringOp.isNumeric()` accepts all finite numbers, .NET only those of the type `decimal`.
