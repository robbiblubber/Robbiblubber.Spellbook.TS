import type { Encoder } from "./Encoder.js";



/**
 * Classes that encrypt data implement this interface.
 *
 * @remarks
 * As an {@link Encoder}, an encrypter encrypts data and writes it as text with its {@link Encrypter.encoder}, so it can be used
 * wherever an encoder is accepted, for example to store ddn files.
 */
export interface Encrypter extends Encoder
{
	/** Gets the encoder that converts encrypted data to text. */
	readonly encoder: Encoder;


	/**
	 * Encrypts data.
	 *
	 * @param data - Data.
	 * @returns Returns the encrypted data.
	 */
	encrypt(data: Uint8Array): Uint8Array;


	/**
	 * Decrypts data.
	 *
	 * @param data - Encrypted data.
	 * @returns Returns the decrypted data.
	 * @throws {@link CryptoError}
	 * Thrown when the data is invalid or cannot be decrypted with this instance.
	 */
	decrypt(data: Uint8Array): Uint8Array;
}
