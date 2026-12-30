import { _Text } from "./_Text.js";



/**
 * This class reads a string character by character, for example to write a small parser.
 *
 * @remarks
 * {@link StringRdr.position} is the index of the current character; it is -1 before the first character has been
 * read. Read methods consume characters up to and including the new position. At the end of the string the reader
 * stays on the last character.
 *
 * Characters are UTF-16 code units; a character outside the Basic Multilingual Plane (e.g. an emoji) is read as two
 * characters.
 *
 * @example
 * ```ts
 * const re: StringRdr = new StringRdr("name = value");
 * re.readTo("=");                                          // "name "
 * re.skipWhiteSpace();
 * re.tail;                                                 // "value"
 * ```
 */
export class StringRdr
{
	//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////
	// private fields                                                                                                   //
	//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////

	/** Position. */
	private _position: number = -1;

	/** Delimiter found by the last call of {@link StringRdr.readTo}. */
	private _delimiter: string | undefined;



	//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////
	// constructors                                                                                                     //
	//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////

	/**
	 * Creates a new instance of this class.
	 *
	 * @param string - Underlying string.
	 */
	public constructor(public readonly string: string = "")
	{}



	//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////
	// public properties                                                                                                //
	//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////

	/** Gets the string length. */
	public get length(): number
	{
		return this.string.length;
	}


	/**
	 * Gets or sets the position of the current character; -1 before the first character.
	 *
	 * @throws RangeError
	 * Thrown when the position is not an integer, less than -1 or not less than the length.
	 */
	public get position(): number
	{
		return this._position;
	}

	public set position(value: number)
	{
		if(!Number.isInteger(value) || (value < -1) || (value >= this.length))
		{
			throw new RangeError(`The position must be between -1 and ${this.length - 1}.`);
		}
		this._position = value;
	}


	/** Gets if more characters can be read. */
	public get more(): boolean
	{
		return (this._position < (this.length - 1));
	}


	/** Gets the current character; `"\0"` before the first character. */
	public get current(): string
	{
		return this.peek(0);
	}


	/** Gets the character before the current character; `"\0"` if there is none. */
	public get preceding(): string
	{
		return this.peek(-1);
	}


	/** Gets the next character; `"\0"` at the end of the string. */
	public get next(): string
	{
		return this.peek(1);
	}


	/** Gets the part of the string from the beginning up to and including the current character. */
	public get lead(): string
	{
		return this.string.slice(0, this._position + 1);
	}


	/** Gets the part of the string after the current character. */
	public get tail(): string
	{
		return this.string.slice(this._position + 1);
	}


	/**
	 * Gets the delimiter found by the last call of {@link StringRdr.readTo}; `undefined` if the end of the string has
	 * been reached.
	 */
	public get delimiter(): string | undefined
	{
		return this._delimiter;
	}



	//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////
	// public methods                                                                                                   //
	//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////

	/**
	 * Gets a character relative to the current position without reading it.
	 *
	 * @param offset - Offset; 1 for the next character, -1 for the preceding character.
	 * @returns Returns the character, or `"\0"` if the position is outside the string.
	 */
	public peek(offset: number = 1): string
	{
		return (this.string[this._position + offset] ?? "\0");
	}


	/**
	 * Returns if the string continues with the given text after the current character.
	 *
	 * @param text - Text.
	 * @param caseSensitive - Determines if upper and lower case are distinguished.
	 * @returns Returns `true` if the next characters match the text, otherwise returns `false`.
	 */
	public isNext(text: string, caseSensitive: boolean = true): boolean
	{
		const start: number = this._position + 1;

		if(caseSensitive) { return this.string.startsWith(text, start); }
		if(text.length > (this.length - start)) { return false; }

		for(let i = 0; i < text.length; i++)
		{
			if(_Text.toUpper(text.charAt(i)) !== _Text.toUpper(this.string.charAt(start + i))) { return false; }
		}
		return true;
	}


	/**
	 * Reads the next character.
	 *
	 * @returns Returns `true` if a character has been read, `false` at the end of the string.
	 */
	public read(): boolean;

	/**
	 * Reads a number of characters.
	 *
	 * @param count - Number of characters.
	 * @returns Returns the characters read; fewer at the end of the string.
	 * @throws RangeError
	 * Thrown when the count is negative or not an integer.
	 */
	public read(count: number): string;

	public read(count?: number): boolean | string
	{
		if(count === undefined)
		{
			if(!this.more) { return false; }

			this._position++;
			return true;
		}
		if(!Number.isInteger(count) || (count < 0)) { throw new RangeError("The count must not be negative."); }

		const rval: string = this.string.slice(this._position + 1, this._position + 1 + count);
		this._position += rval.length;

		return rval;
	}


	/**
	 * Reads the given text if the string continues with it.
	 *
	 * @param text - Text.
	 * @param caseSensitive - Determines if upper and lower case are distinguished.
	 * @returns Returns `true` if the text has been read, otherwise returns `false` and the position is unchanged.
	 */
	public tryRead(text: string, caseSensitive: boolean = true): boolean
	{
		if(!this.isNext(text, caseSensitive)) { return false; }

		this._position += text.length;
		return true;
	}


	/**
	 * Reads characters as long as they match a condition.
	 *
	 * @param predicate - Condition.
	 * @returns Returns the characters read.
	 */
	public readWhile(predicate: (c: string) => boolean): string
	{
		const start: number = this._position + 1;
		while(this.more && predicate(this.next)) { this._position++; }

		return this.string.slice(start, this._position + 1);
	}


	/**
	 * Skips white space.
	 *
	 * @returns Returns the number of characters skipped.
	 */
	public skipWhiteSpace(): number
	{
		return this.readWhile(m => _Text.isWhiteSpace(m)).length;
	}


	/**
	 * Reads up to the next occurrence of any of the delimiters and reads the delimiter as well.
	 *
	 * @remarks
	 * The delimiter is stored in {@link StringRdr.delimiter}.
	 *
	 * @param delimiters - Delimiters. If several delimiters occur at the same position, the longest is used.
	 * @returns Returns the characters before the delimiter, or the rest of the string if no delimiter occurs.
	 * @throws TypeError
	 * Thrown when no delimiter is given or a delimiter is empty.
	 */
	public readTo(...delimiters: string[]): string
	{
		if(delimiters.length === 0) { throw new TypeError("At least one delimiter is required."); }
		if(delimiters.includes("")) { throw new TypeError("Delimiters must not be empty."); }

		const start: number = this._position + 1;
		let end: number = this.length;
		let delimiter: string | undefined;

		for(const i of delimiters)
		{
			const n: number = this.string.indexOf(i, start);
			if((n < 0) || (n > end)) { continue; }

			if((n < end) || (i.length > (delimiter?.length ?? 0)))
			{
				end = n;
				delimiter = i;
			}
		}

		this._delimiter = delimiter;
		this._position = end + (delimiter?.length ?? 0) - 1;

		return this.string.slice(start, end);
	}


	/** Moves the reader before the first character. */
	public reset(): void
	{
		this._position = -1;
		this._delimiter = undefined;
	}



	//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////
	// [override] Object                                                                                                //
	//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////

	/**
	 * Returns the underlying string.
	 *
	 * @returns Returns the string.
	 */
	public toString(): string
	{
		return this.string;
	}
}
