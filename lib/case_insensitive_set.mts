/**
 * case_insensitive_set.mts
 *
 *  DVB-I-tools
 *  Copyright (c) 2021-2026, Paul Higgs
 *  BSD-2-Clause license, see LICENSE.txt file
 *
 * A case insensitive set of strings
 */

/**
 * A set of strings in which values that differ only in case are the same value. Each value is kept in lower case, so
 * iterating over the set gives the values in lower case, not as they were added.
 *
 * It is used to find values that are repeated in a document, such as CRIDs, which are compared without case.
 *
 * @example
 * const crids = new CaseInsensitiveSet(["crid://example.com/A"])
 * crids.has("CRID://EXAMPLE.COM/a") // true
 */
export class CaseInsensitiveSet extends Set<string> {
	/**
	 * makes a set with the given values
	 *
	 * @param {string[]} values  the values the set starts with, if any
	 */
	constructor(values?: string[]) {
		super(Array.from(values || [], (it) => it.toLowerCase()))
	}

	/**
	 * adds a value to the set, unless it already has the value in any case
	 *
	 * @param {string} str  the value to add
	 * @returns {this} the set, so that calls can be chained
	 */
	add(str: string): this {
		return super.add(str.toLowerCase())
	}

	/**
	 * whether the set has a value, in any case
	 *
	 * @param {string} str  the value to look for
	 * @returns {boolean} true if the set has the value
	 */
	has(str: string): boolean {
		return super.has(str.toLowerCase())
	}

	/**
	 * removes a value from the set, in any case
	 *
	 * @param {string} str  the value to remove
	 * @returns {boolean} true if the set had the value, false if it did not
	 */
	delete(str: string): boolean {
		return super.delete(str.toLowerCase())
	}

	/**
	 * adds a value to the set, and says whether it was already there: a value that is repeated in a document is found by
	 * calling this for each occurrence
	 *
	 * @param {string} str  the value to add
	 * @returns {boolean} true if the set already had the value (in any case), false if it was added
	 */
	isDuplicate(str: string): boolean {
		const existed = this.has(str)
		this.add(str)
		return existed
	}
}
