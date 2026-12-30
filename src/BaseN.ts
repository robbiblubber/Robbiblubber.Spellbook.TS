import { bytesToHex, hexToBytes } from "@noble/hashes/utils.js";

import { EncoderBase } from "./EncoderBase.js";
import { FormatError } from "./FormatError.js";
import { _Bytes } from "./_Bytes.js";



/**
 * This class implements an encoder for an arbitrary base.
 *
 * @remarks
 * The data is interpreted as a big-endian number and written as digits of the base. Leading zero bytes are written as leading
 * zero digits (the first character of the alphabet), so that they survive a round trip. Numbers ({@link BaseN.encodeInt},
 * {@link BaseN.encodeLong}, {@link BaseN.encodeDouble}) are written without leading zero digits.
 */
export class BaseN extends EncoderBase
{
	//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////
	// private constants                                                                                                //
	//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////

	/** Number of digits that are converted without splitting them further. */
	private static readonly _CHUNK: number = 8;



	//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////
	// private fields                                                                                                   //
	//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////

	/** Digit values by character. */
	private readonly _digits: ReadonlyMap<string, number>;

	/** Powers of the base; the power at index i has the exponent `_CHUNK * 2^i`. */
	private readonly _powers: bigint[];



	//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////
	// constructors                                                                                                     //
	//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////

	/**
	 * Creates a new instance of this class.
	 *
	 * @param base - Base; from 2 to 256.
	 * @param alphabet - Alphabet; the first characters are used as digits.
	 * @throws RangeError
	 * Thrown when the base is out of range or the alphabet is too short or contains duplicate characters.
	 */
	public constructor(public readonly base: number, alphabet: string = BaseN.DEFAULT_ALPHABET)
	{
		super();

		if(!Number.isInteger(base) || (base < 2) || (base > 256)) { throw new RangeError("The base must be between 2 and 256."); }
		if(alphabet.length < base) { throw new RangeError(`The alphabet must contain at least ${base} characters.`); }

		this.alphabet = alphabet.slice(0, base);
		this._digits = new Map(this.alphabet.split("").map((m, n) => [m, n]));
		this._powers = [BigInt(base) ** BigInt(BaseN._CHUNK)];

		if(this._digits.size !== base) { throw new RangeError("The alphabet contains duplicate characters."); }
	}



	//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////
	// private methods                                                                                                  //
	//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////

	/**
	 * Gets a power of the base.
	 *
	 * @param level - Level.
	 * @returns Returns the base to the power of `_CHUNK * 2^level`.
	 */
	private _getPower(level: number): bigint
	{
		let rval: bigint | undefined = this._powers[level];
		if(rval === undefined)
		{
			rval = this._getPower(level - 1) ** 2n;
			if(level < 16) { this._powers[level] = rval; }
		}
		return rval;
	}


	/**
	 * Writes a number with a fixed number of digits.
	 *
	 * @param value - Value; less than the power of the level.
	 * @param level - Level.
	 * @returns Returns `_CHUNK * 2^level` digits.
	 */
	private _writeDigits(value: bigint, level: number): string
	{
		if(level > 0)
		{
			const power: bigint = this._getPower(level - 1);
			return this._writeDigits(value / power, level - 1) + this._writeDigits(value % power, level - 1);
		}

		let rval: string = "";
		let rest: bigint = value;
		const base: bigint = BigInt(this.base);
		for(let i: number = 0; i < BaseN._CHUNK; i++)
		{
			rval = this.alphabet.charAt(Number(rest % base)) + rval;
			rest /= base;
		}
		return rval;
	}


	/**
	 * Reads a number.
	 *
	 * @param s - Digit string.
	 * @param start - Position of the first digit.
	 * @param end - Position after the last digit.
	 * @param level - Level; the number must not have more than `_CHUNK * 2^level` digits.
	 * @returns Returns the number.
	 * @throws {@link FormatError}
	 * Thrown when the string contains characters that are not digits.
	 */
	private _readDigits(s: string, start: number, end: number, level: number): bigint
	{
		if(level > 0)
		{
			const mid: number = end - (BaseN._CHUNK * (2 ** (level - 1)));
			if(mid <= start) { return this._readDigits(s, start, end, level - 1); }

			return (this._readDigits(s, start, mid, level - 1) * this._getPower(level - 1)) + this._readDigits(s, mid, end, level - 1);
		}

		let rval: bigint = 0n;
		for(let i: number = start; i < end; i++)
		{
			const digit: number | undefined = this._digits.get(s.charAt(i));
			if(digit === undefined) { throw new FormatError(`Invalid character '${s.charAt(i)}' at position ${i}.`); }

			rval = (rval * BigInt(this.base)) + BigInt(digit);
		}
		return rval;
	}



	//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////
	// public constants                                                                                                 //
	//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////

	/** Default alphabet; it contains 92 characters. */
	public static readonly DEFAULT_ALPHABET: string =
		" !#$%&()*+,-./0123456789:;<=>?@ABCDEFGHIJKLMNOPQRSTUVWXYZ[\\]^_abcdefghijklmnopqrstuvwxyz{|}~";



	//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////
	// public fields                                                                                                    //
	//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////

	/** Alphabet; the character at index i stands for the digit i. */
	public readonly alphabet: string;



	//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////
	// public methods                                                                                                   //
	//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////

	/**
	 * Converts bytes to an encoded string as a number.
	 *
	 * @remarks
	 * Leading zero bytes are lost, so the bytes cannot be restored exactly. Hashes are written this way.
	 *
	 * @param value - Bytes, interpreted as a big-endian number.
	 * @returns Returns the encoded string without leading zero digits; a value of zero is written as a single zero digit.
	 */
	public encodeNumber(value: Uint8Array): string
	{
		if(value.length === 0) { return ""; }

		const number: bigint = BigInt("0x" + bytesToHex(value));
		let level: number = 0;
		while(this._getPower(level) <= number) { level++; }

		const rval: string = this._writeDigits(number, level);
		let start: number = 0;
		while((start < (rval.length - 1)) && (rval.charAt(start) === this.alphabet.charAt(0))) { start++; }

		return rval.slice(start);
	}



	//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////
	// [override] EncoderBase                                                                                           //
	//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////

	public override encode(data: Uint8Array): Uint8Array
	{
		return _Bytes.fromText(this.encodeBytes(data));
	}


	public override decode(data: Uint8Array): Uint8Array
	{
		return this.decodeToBytes(_Bytes.toText(data));
	}


	public override encodeBytes(value: Uint8Array): string
	{
		let lead: number = value.findIndex(m => m !== 0);
		if(lead < 0) { lead = value.length; }

		return this.alphabet.charAt(0).repeat(lead) + this.encodeNumber(value.subarray(lead));
	}


	public override encodeInt(value: number): string
	{
		return this.encodeNumber(_Bytes.fromInt(value));
	}


	public override encodeLong(value: bigint): string
	{
		return this.encodeNumber(_Bytes.fromLong(value));
	}


	public override encodeDouble(value: number): string
	{
		return this.encodeNumber(_Bytes.fromDouble(value));
	}


	public override decodeToBytes(s: string, length?: number): Uint8Array
	{
		let lead: number = 0;
		while((lead < s.length) && (s.charAt(lead) === this.alphabet.charAt(0))) { lead++; }

		let rval: Uint8Array = new Uint8Array(lead);
		if(lead < s.length)
		{
			const level: number = Math.max(Math.ceil(Math.log2((s.length - lead) / BaseN._CHUNK)), 0);
			const hex: string = this._readDigits(s, lead, s.length, level).toString(16);

			rval = _Bytes.concat(rval, hexToBytes(((hex.length % 2) === 0) ? hex : ("0" + hex)));
		}
		return ((length === undefined) ? rval : _Bytes.fit(rval, length));
	}
}
