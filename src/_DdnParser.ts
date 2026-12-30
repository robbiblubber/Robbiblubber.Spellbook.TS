import type { DdnElement } from "./DdnElement.js";
import { _DdnText } from "./_DdnText.js";
import { _Text } from "./_Text.js";



/**
 * This class parses ddn text.
 *
 * @remarks
 * The parser is lenient: a missing semicolon before a closing bracket or at the end of the text, a statement without equals
 * sign (NULL value), unbalanced brackets and the obsolete equals sign in section declarations are accepted.
 *
 * Values are kept in their masked form; comments inside values are replaced by a space.
 */
export class _DdnParser
{
	//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////
	// private fields                                                                                                   //
	//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////

	/** Statement buffer. */
	private _statement: string = "";

	/** Position of the first unmasked equals sign in the statement buffer. */
	private _equals: number = -1;



	//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////
	// constructors                                                                                                     //
	//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////

	/**
	 * Creates a new instance of this class.
	 *
	 * @param _text - Text.
	 * @param _duplicates - List that receives elements that are defined more than once.
	 */
	private constructor(private readonly _text: string, private readonly _duplicates: DdnElement[])
	{}



	//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////
	// private methods                                                                                                  //
	//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////

	/** Clears the statement buffer. */
	private _reset(): void
	{
		this._statement = "";
		this._equals = -1;
	}


	/**
	 * Adds the value statement in the buffer to a section.
	 *
	 * @param section - Section.
	 */
	private _addValue(section: DdnElement): void
	{
		const stmt: string = this._statement;
		const eq: number = this._equals;
		this._reset();

		if(_Text.trim(stmt) === "") { return; }

		const name: string = _DdnText.unmask(_DdnText.trim((eq < 0) ? stmt : stmt.slice(0, eq)));
		const text: string = ((eq < 0) ? _DdnText.NULL : _DdnText.trim(stmt.slice(eq + 1)));

		if(name === "") { return; }

		const { element, duplicate } = section._parseChild(name, false);
		element._setText(text);

		if(duplicate) { this._duplicates.push(element); }
	}


	/**
	 * Opens a section for the section declaration in the buffer.
	 *
	 * @param section - Parent section.
	 * @returns Returns the new section; a section without name returns the parent section, its elements are added there.
	 */
	private _openSection(section: DdnElement): DdnElement
	{
		let stmt: string = this._statement;
		if((this._equals >= 0) && (_Text.trim(stmt.slice(this._equals + 1)) === "")) { stmt = stmt.slice(0, this._equals); }
		this._reset();

		const name: string = _DdnText.unmask(_DdnText.trim(stmt));
		if(name === "") { return section; }

		const { element, duplicate } = section._parseChild(name, true);
		if(duplicate) { this._duplicates.push(element); }

		return element;
	}


	/**
	 * Parses the text into an element.
	 *
	 * @param root - Root element.
	 */
	private _parse(root: DdnElement): void
	{
		const t: string = this._text;
		const sections: DdnElement[] = [];
		let cur: DdnElement = root;

		for(let i = 0; i < t.length; i++)
		{
			const c: string = t.charAt(i);

			if((c === "/") && _DdnText.isCommentStart(t, i))
			{
				const single: boolean = (t[i + 1] === "/");
				const end: number = t.indexOf((single ? "\n" : "*/"), i + 2);

				i = ((end < 0) ? t.length : (single ? (end - 1) : (end + 1)));
				this._statement += " ";
				continue;
			}

			switch(c)
			{
				case "\\":
					this._statement += c + t.charAt(++i);
					break;
				case "=":
					if(this._equals < 0) { this._equals = this._statement.length; }
					this._statement += c;
					break;
				case ";":
					this._addValue(cur);
					break;
				case "{":
					sections.push(cur);
					cur = this._openSection(cur);
					break;
				case "}":
					this._addValue(cur);
					cur = (sections.pop() ?? cur);
					break;
				default:
					this._statement += c;
			}
		}

		this._addValue(cur);
	}



	//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////
	// public static methods                                                                                            //
	//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////

	/**
	 * Parses ddn text into an element.
	 *
	 * @param text - Text.
	 * @param root - Element that receives the parsed elements.
	 * @returns Returns the elements that are defined more than once.
	 */
	public static parse(text: string, root: DdnElement): DdnElement[]
	{
		const rval: DdnElement[] = [];
		new _DdnParser(text, rval)._parse(root);

		return rval;
	}
}
