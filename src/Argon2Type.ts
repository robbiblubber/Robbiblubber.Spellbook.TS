/** This enumeration defines the Argon2 variants. */
export enum Argon2Type
{
	/** Argon2d; uses data-dependent memory access. Resistant against GPU attacks, but vulnerable to side channels. */
	ARGON2D = "argon2d",

	/** Argon2i; uses data-independent memory access. Resistant against side channels. */
	ARGON2I = "argon2i",

	/** Argon2id; combines both. This is the recommended variant for password hashing. */
	ARGON2ID = "argon2id"
}
