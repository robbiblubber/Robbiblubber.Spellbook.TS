# robbiblubber.org Spellbook for TypeScript

Spellbook is a library for the everyday work in applications:

- **Configuration files** that are easy to read and to edit, with typed values and sections
- **Serialization** of your own classes
- **Encryption and password hashing** with safe defaults (AES-GCM, Argon2, PBKDF2)
- **Encodings and hashes** like Base62, Base64, GZip and SHA-256
- **Helpers** for strings, dates, files and application directories

It works in Node.js and in browsers. Files and encrypted data can be exchanged with the
Spellbook libraries for .NET, Java and Python.


## Installation

```sh
npm install @robbiblubber/spellbook
```

Node.js 24 or a current browser is required, and TypeScript 5.4 or later. The package
contains ES modules. Everything that works with files is in the separate module
`@robbiblubber/spellbook/node`.


## Configuration files

Spellbook stores data in ddn (Diabolic Data Notation), a simple text format with sections
and values:

```text
server
{
    host = example.org;
    port = 5432;
}

window
{
    size = 1280, 800;
}
```

Read values with their path. The default value determines the type:

```ts
import { DdnFile } from "@robbiblubber/spellbook/node";

const cfg = DdnFile.open("settings.ddn", { ignoreErrors: true });   // empty if the file is missing

const host = cfg.get("server/host");                                // string | undefined
const port = cfg.get("server/port", 5432);                          // number
const size = cfg.get("window/size", [800, 600]);                    // number[]
const started = cfg.get("server/started", Date);                    // Date | undefined
```

Change values and save the file. Sections are created when they are needed:

```ts
import { DdnFile } from "@robbiblubber/spellbook/node";

const cfg = DdnFile.open("settings.ddn", { ignoreErrors: true });

cfg.set("server/port", 5433);
cfg.set("log/level", "debug");
DdnFile.save(cfg, "settings.ddn");
```

In a browser, `Ddn.create(text)` reads a document and `cfg.toString()` writes it.


## Saving objects

Mark the members of your classes with `@member`. Optional members, enumerations, collections
and classes need their type:

```ts
import { Ddn, member } from "@robbiblubber/spellbook";
import { DdnFile } from "@robbiblubber/spellbook/node";

class Contact
{
	@member() public name: string = "";
	@member(Number) public age?: number;
}

class AddressBook
{
	@member() public owner: string = "";
	@member([Contact]) public contacts: Contact[] = [];
}

const contact = new Contact();
contact.name = "Bob";

const book = new AddressBook();
book.owner = "Alice";
book.contacts.push(contact);
DdnFile.save(Ddn.serialize(book), "contacts.ddn");

const loaded = Ddn.deserialize(AddressBook, DdnFile.open("contacts.ddn"));
loaded?.contacts[0]?.name;                                          // "Bob"
```

These are the standard decorators of the language, so the compiler option
`experimentalDecorators` must be off.


## Encryption

Encrypt text or bytes with a password:

```ts
import { AESGCM } from "@robbiblubber/spellbook";

const cipher = new AESGCM("my password");
const secret = cipher.encodeString("Hello!");
cipher.decodeToString(secret);                                      // "Hello!"
```

Instead of a password you can use a random key from `AESGCM.generateKey()`. To encrypt an
entire configuration file, pass the cipher when you save and open it:

```ts
import { AESGCM, Ddn } from "@robbiblubber/spellbook";
import { DdnFile } from "@robbiblubber/spellbook/node";

const encoder = new AESGCM("my password");
DdnFile.save(Ddn.create("port = 5432;"), "settings.enc", { encoder });
DdnFile.open("settings.enc", { encoder }).get("port", Number);      // 5432
```


## Passwords

Never store the passwords of your users, only their hashes:

```ts
import { Argon2 } from "@robbiblubber/spellbook";

const stored = Argon2.DEFAULT.hash("swordfish");                    // store this text
Argon2.DEFAULT.verify("swordfish", stored);                         // true
```


## Hashes and encodings

```ts
import { Base62, GZip, SHA256 } from "@robbiblubber/spellbook";

SHA256.BASE64.hashString("abc");                                    // "ungWv48Bz+pBQUDeXa4iI7ADYaOWF3qctBD/YfIAFa0"
Base62.DEFAULT.encodeString("Hello");                               // "5TP3P3v"
Base62.DEFAULT.decodeToString("5TP3P3v");                           // "Hello"

const packed = GZip.BASE64.encodeString("a long text ".repeat(100));
GZip.BASE64.decodeToString(packed).length;                          // 1200
```


## Helpers

```ts
import { SHA256, StringOp } from "@robbiblubber/spellbook";
import { FileOp, PathOp } from "@robbiblubber/spellbook/node";

StringOp.random(12);                                                // random letters and digits
StringOp.afterLast("archive.tar.gz", ".");                          // "gz"
StringOp.matches("report-2026.pdf", ["*.pdf", "*.txt"]);            // true

PathOp.applicationPart = "robbiblubber.org/MyApp";
const directory = FileOp.createTempPath();
FileOp.copyFiles("*.ddn", directory);
FileOp.hashFile("settings.ddn", SHA256.HEX);
```

There is also `BufferedFileWriter` for log files, `ErrorLog` for errors that nobody handles,
and `StringRdr` for simple parsers.


## More

- [Reference](reference.md): all the details, e.g. types, custom serializers and file options
- [ddn specification](ddn.md)
- [Conventions](conventions-typescript.md): for everyone who changes the source code, with the commands for tests and build
- [robbiblubber.org](https://robbiblubber.org/)

Spellbook is provided under the [MIT license](LICENSE).
