# Robbiblubber TypeScript Libraries – Conventions and Working Agreement

This document is the TypeScript counterpart of the Java conventions. It applies to handwritten TypeScript code. Where
TypeScript has a feature that Java lacks (properties, optional parameters), the C# conventions are the model.

## 1. Goal and principles

- The libraries are written in **TypeScript 7** and target **Node.js 24** (LTS) as minimum, and current browsers.
- They are **ES modules** only, there is no CommonJS build.
- **Breaking changes are allowed**, as in the Java libraries: no `@deprecated` transition, no migration notes.
- The user takes care of versioning (`version` in `package.json`).
- Files and data formats are compatible with the libraries for .NET, Java and Python. Where the languages differ, the format
  wins.
- Runtime dependencies need to be agreed. Agreed so far: `@noble/hashes`, `@noble/ciphers` and `fflate`. They have no
  dependencies of their own and work in Node.js and browsers.


## 2. Project layout

- One folder per solution, named like the .NET project: `Robbiblubber.Spellbook.TS`. The npm package is
  `@robbiblubber/<library>` in lower case.

  ```
  Robbiblubber.Spellbook.TS/
  	README.md                 introduction, shown on npm
  	reference.md              details of the library
  	ddn.md                    specification of the format, the same file as in .NET
  	package.json
  	tsconfig.json             editor and check, includes the tests
  	tsconfig.build.json       build, only src
  	tsconfig.browser.json     check without the types of Node.js
  	eslint.config.js
  	vitest.config.ts
  	src/
  		index.ts              public classes
  		StringRdr.ts
  		node/                 everything that needs Node.js
  	test/
  		StringRdr.test.ts
  		node/                 tests that need Node.js
  ```
- Code outside `src/node` runs in browsers as well and must not use Node.js. `npm run check` finds
  violations. Only `_Kdf` asks at runtime for the faster PBKDF2 of Node.js, without importing it.
- `index.ts` contains exports only. A class that is not exported there is internal.
- `dist` is generated and does not belong to the repository.


## 3. Code style

### Files

- UTF-8 **without BOM**, **CRLF** line endings, **tabs** for indentation (width 4).
- One top-level type per file, and the file is named like the type: `DdnElement.ts`, `_DdnParser.ts`. A type that belongs
  to exactly one class (an options interface, a callback type) may be in the file of this class.
- A function is only exported on its own if the language needs it that way, as for decorators. The file is then named like the
  function: `member.ts`.
- Imports in groups separated by one blank line: `node:*`, other packages, own files. Then three blank lines before the type.
- Own files are imported with their relative path and the extension `.js`, as Node.js requires it. Types that are only needed
  for declarations are imported with `import type`.
- Named exports only, no `export default` (except in configuration files that require it), no `namespace`.
- Files must not need each other while they are loaded. A base class, or a class whose constants are used in a static
  initialization, must not import the class that uses it.

### Sections

- Members are grouped in sections with block headers, in this order (only the sections that are needed):
  `private constants`, `private static fields`, `private fields`, `constructors`, `private static methods`,
  `private properties`, `private methods`, `protected fields`, `protected properties`, `protected methods`,
  `public constants`, `public fields`, `public static methods`, `public properties`, `public methods`, `event handlers`,
  `[override] <BaseClass>`, `[interface] <Interface>`, `[override] Object`.
- Static fields are initialized from top to bottom. A constant that needs another constant must be below it, even if this
  breaks the order above.
- Block header (width 118 at class level, so that it ends in column 122):

  ```
  	//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////
  	// private fields                                                                                                   //
  	//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////
  ```
- Three blank lines between sections, two between members, one between fields. A getter and its setter, and the overloads of a
  method, are separated by one blank line. Lines are at most 130 characters long where practical.
- Interfaces and enumerations have no block headers.

### Naming

- Classes, interfaces, enumerations and type aliases: `PascalCase`. Methods, properties, fields, parameters and locals:
  `camelCase`.
- Interfaces have no `I` prefix: `Encoder`, not `IEncoder`. An abstract base class ends with `Base`.
- Private, protected and internal members and types start with `_`: `_position`, `_toUpper()`, `_DdnParser`.
- Constants (`static readonly` with immutable values) and **enum values** in `UPPER_SNAKE_CASE`. Enum values are set
  explicitly.
- Abbreviations that are the name of a class keep their spelling from .NET (`AESGCM`, `SHA256`, `GZip`), in member names they
  are words (`toHex`, `parseDdn`).
- State is a property, not a method: `re.position`, not `re.getPosition()`. Boolean properties are named like in .NET (`more`,
  `exists`, `isSection`).
- Events: `addXxxListener(listener)` / `removeXxxListener(listener)`, event classes `XxxEvent`.
- Event handlers: `_source_event` (`_writer_writeError`).
- An asynchronous method that has a synchronous counterpart ends with `Async`.
- Return variable `rval`, for-of variable `i`, lambda parameters `m`, `n`.

### Formatting

- Braces on their own line (Allman), as in C# and Java:

  ```ts
  public get length(): number
  {
  	return this.string.length;
  }
  ```
- **Exception:** the brace of an object literal is on the same line. After `return` this is mandatory, because JavaScript ends
  the statement at the line break and returns `undefined`:

  ```ts
  return {
  	name: "a"
  };
  ```
- `if(x) { ... }` without space after `if`, `for`, `while`, `switch` and `catch`; single-statement blocks on one line. Always
  braces, also for single statements.
- Always semicolons. Strings in double quotes, template strings where values are inserted.
- Parentheses around boolean sub-expressions and conditional expressions: `((a > 0) ? b : c)`.
- `===` and `!==` only.

### Types

- `private`, `protected` and `public` are always written, also for constructors. `#name` is not used.
- `const` for locals, `let` only for variables that change, never `var`. Fields that are assigned once are `readonly`.
- Parameters and return types are always declared. Fields and locals have a type as well, except loop variables and locals
  whose type is obvious from the right side.
- Constructor parameters that are only stored are declared as fields (`public readonly limit: number`).
- `unknown` instead of `any`. A cast (`as`) needs a reason, `!` is not used.
- Optional parameters have a default value where possible. Methods with more than three optional parameters take an options
  object.
- Overloads only if the return type depends on the parameters. Otherwise use a union type (`string | Uint8Array`).
- Overriding methods have the keyword `override`.
- Decorators are standard decorators; `experimentalDecorators` stays off. A decorator is on the line of its member:
  `@member() public name: string = "";`.
- Classes that are serialized mark their members with `@member`. The type is given for optional members, enumerations,
  collections and classes: `@member([Address]) public addresses: Address[] = [];`.
- Binary data is `Uint8Array`, not `Buffer`. 64-bit integers are `bigint`, all other numbers `number`.

### Missing values and errors

- A missing value is `undefined`. `null` is only used where it is a value of its own, such as NULL in ddn.
- Argument checks throw `RangeError` (value out of range) or `TypeError` (unsuitable argument). Errors of the library are
  classes derived from `Error` whose name ends with `Error`.
- Every promise is awaited or returned.
- Classes that hold resources implement `Disposable` or `AsyncDisposable` and are used with `using`.


## 4. Documentation

The documentation is written in **TSDoc**, in English. ESLint checks the syntax (`eslint-plugin-tsdoc`), and VS Code shows it
as a tooltip.

- Every type and member has a comment, including private ones: "This class …", "Gets …", "Gets or sets …", "Creates a new
  instance of this class.". `index.ts`, configuration files and test cases need none.
- Types are not repeated in the comment. TypeScript knows them from the declaration.
- A short comment is written on one line: `/** Gets the string length. */`. Longer comments have `/**` and `*/` on their own
  line, and a blank line before the first tag.

The order of the tags:

| Tag | Use |
| --- | --- |
| `@remarks` | Details below the summary, on the next line. |
| `@example` | Example, as a code block with `ts`. |
| `@typeParam T - …` | Type parameter. |
| `@param name - …` | Every parameter, with a hyphen. |
| `@returns Returns …` | Every method that returns a value. Not for properties. |
| `@throws RangeError` | Error, followed by "Thrown when …" on the next line. Errors of the library as a link: `@throws {@link DdnError}`. |

- Links: `{@link StringRdr.position}`, always with the class. Code and values in backticks: `` `true` ``, `` `undefined` ``.
- **Overrides and implementations have no comment** if the inherited one fits. Editors take it from the base class or
  interface. `{@inheritDoc}` is not used, because VS Code shows it as plain text.
- A property is documented on the getter only. In overloads, every signature has its own comment, the implementation has
  none.
- A constructor parameter that declares a field is documented with `@param`; this applies to the field as well.
- An exported class that is not meant for users is marked with `@internal`. It is removed from the type declarations.


## 5. Tests

- The tests use **Vitest**. In VS Code, the extension *Vitest* (`vitest.explorer`) shows them in the Test Explorer and next to
  the code, where they can be run and debugged one by one.
- One file per class: `test/StringRdr.test.ts`. It imports the class from `src/index.js`, like a user would. Internal classes
  are imported directly.
- `describe` with the class name, inside it `describe` for each group. The groups replace the block headers and are the
  folders in the Test Explorer.
- The name of a test completes the sentence "The class …": `test("handles empty strings", …)`. Several cases of the same
  test are written with `test.each`.
- Test vectors are the same as in .NET, Java and Python. `test/Exchange.test.ts` reads data that these libraries have written.
- The tests of everything outside `src/node` must pass in Node.js and in a browser.
- Tests that write files use a temporary directory and clean up afterwards.


## 6. Commands

| Command | Use |
| --- | --- |
| `npm install` | Installs the tools, once after unpacking. |
| `npm test` | Runs the tests in Node.js. |
| `npm run test:watch` | Runs them again after every change. |
| `npm run test:browser` | Runs them in a browser: Edge on Windows, otherwise Chromium from Playwright. |
| `npm run test:coverage` | Shows which code is not tested. |
| `npm run check` | Checks types, code style and documentation. |
| `npm run build` | Creates `dist`. |

ESLint and Vitest do not check everything: section order, block headers and naming are up to the author.

`package.json` contains two compilers. `tsc` is TypeScript 7. The package `typescript` is version 6, because ESLint does not
work with version 7 yet.


## 7. Delivery

- Deliveries are zips with the solution folder structure, complete files, plus a short note on files to delete.
- Before a delivery, `check`, `test`, `test:browser` and `build` must pass.


## 8. Example

```ts
import { CounterBase } from "./CounterBase.js";
import { CounterMode } from "./CounterMode.js";



/**
 * This class implements a counter with an upper limit.
 *
 * @remarks
 * What happens at the limit is determined by its {@link CounterMode}.
 *
 * @example
 * ```ts
 * const counter: Counter = new Counter(3, CounterMode.WRAP);
 * counter.increment(4);                                    // 0
 * ```
 */
export class Counter extends CounterBase implements Disposable
{
	//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////
	// private fields                                                                                                   //
	//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////

	/** Current value. */
	private _value: number = 0;



	//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////
	// constructors                                                                                                     //
	//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////

	/**
	 * Creates a new instance of this class.
	 *
	 * @param limit - Highest value of the counter.
	 * @param mode - Determines what happens at the limit.
	 * @throws RangeError
	 * Thrown when the limit is negative or not an integer.
	 */
	public constructor(public readonly limit: number = Counter.DEFAULT_LIMIT, public readonly mode: CounterMode = CounterMode.CLAMP)
	{
		super();
		if(!Number.isSafeInteger(limit) || (limit < 0)) { throw new RangeError("The limit must not be negative."); }
	}



	//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////
	// public constants                                                                                                 //
	//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////

	/** Limit that is used if no other limit is given. */
	public static readonly DEFAULT_LIMIT: number = 100;



	//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////
	// public properties                                                                                                //
	//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////

	/** Gets or sets the current value. Values outside the range are clamped. */
	public get value(): number
	{
		return this._value;
	}

	public set value(value: number)
	{
		this._value = Math.min(Math.max(value, 0), this.limit);
	}



	//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////
	// public methods                                                                                                   //
	//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////

	/**
	 * Increments the counter.
	 *
	 * @param steps - Number of steps.
	 * @returns Returns the new value.
	 */
	public increment(steps: number = 1): number
	{
		const target: number = this._value + steps;

		if((target > this.limit) && (this.mode === CounterMode.WRAP))
		{
			this.value = target % (this.limit + 1);
		}
		else { this.value = target; }

		return this._value;
	}



	//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////
	// [override] CounterBase                                                                                           //
	//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////

	public override reset(): void
	{
		this._value = 0;
	}



	//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////
	// [interface] Disposable                                                                                           //
	//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////

	/** Resets the counter at the end of the block. */
	public [Symbol.dispose](): void
	{
		this.reset();
	}
}
```
