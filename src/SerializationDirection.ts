/** This enumeration defines serialization directions. */
export enum SerializationDirection
{
	/** The member is deserialized only. */
	INBOUND = 1,

	/** The member is serialized only. */
	OUTBOUND = 2,

	/** The member is serialized and deserialized. */
	BIDIRECTIONAL = 3
}
