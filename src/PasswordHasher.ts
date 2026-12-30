/**
 * Classes that hash passwords for storage implement this interface.
 *
 * @remarks
 * Password hashes contain the algorithm, its parameters and a random salt, so they can be verified later even if the default
 * parameters change.
 */
export interface PasswordHasher
{
	/**
	 * Hashes a password.
	 *
	 * @param password - Password.
	 * @returns Returns the password hash.
	 */
	hash(password: string): string;


	/**
	 * Returns if a password matches a password hash.
	 *
	 * @param password - Password.
	 * @param hash - Password hash.
	 * @returns Returns `true` if the password matches the hash, `false` if it does not match or the hash has not been created
	 * by this algorithm.
	 */
	verify(password: string, hash: string): boolean;


	/**
	 * Returns if a password hash should be replaced by a new hash.
	 *
	 * @remarks
	 * Check this after a successful {@link PasswordHasher.verify} and store a new hash of the password.
	 *
	 * @param hash - Password hash.
	 * @returns Returns `true` if the hash uses a different algorithm or weaker parameters than this instance, otherwise returns
	 * `false`.
	 */
	needsRehash(hash: string): boolean;
}
