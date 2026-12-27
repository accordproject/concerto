/*
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 * http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */

import RandExp from 'randexp';
import dayjs from '../dayjs-setup';

// Types needed for TypeScript generation.
/* eslint-disable no-unused-vars */
import type { Dayjs } from 'dayjs';
/* eslint-enable no-unused-vars */

const LOREM_WORDS = ['lorem', 'ipsum', 'dolor', 'sit', 'amet', 'consectetur', 'adipiscing', 'elit', 'sed', 'do', 'eiusmod', 'tempor', 'incididunt', 'ut', 'labore', 'et', 'magna', 'aliqua', 'enim', 'ad', 'minim', 'veniam', 'quis', 'nostrud', 'exercitation', 'ullamco', 'laboris', 'nisi', 'aliquip', 'ex', 'ea', 'commodo'];

/**
 * Generate a random lorem-ipsum-like sentence of one to five words. The
 * trailing period preserves visible word boundaries when getString
 * concatenates multiple sentences to satisfy a length constraint.
 * @return {string} a non-empty sentence.
 * @private
 */
const generateSentence = () => {
    const wordCount = Math.floor(Math.random() * 5) + 1;
    const words: string[] = [];
    for (let i = 0; i < wordCount; i++) {
        words.push(LOREM_WORDS[Math.floor(Math.random() * LOREM_WORDS.length)]);
    }
    const sentence = words.join(' ');
    return sentence.charAt(0).toUpperCase() + sentence.substring(1) + '.';
};

/**
 * Restrict a range to the global limits, so that samples stay reasonably small.
 * A range that lies entirely outside the limits is kept as it is, because every
 * value inside the limits would be invalid. If such a range is open-ended, its
 * only finite bound is used for both ends.
 * @param {number|null} userMin - Lower bound on the range, inclusive. Defaults to -limit
 * @param {number|null} userMax - Upper bound on the range, inclusive. Defaults to limit
 * @param {number} limit - Global limit on the magnitude of the range
 * @return {number[]} the lower and upper bound to generate a value in
 * @private
 */
const restrictRange = (userMin: number | null, userMax: number | null, limit: number): [number, number] => {
    const hasMin = Number.isFinite(userMin);
    const hasMax = Number.isFinite(userMax);
    if (hasMin && userMin! > limit) {
        return [userMin!, hasMax ? userMax! : userMin!];
    }
    if (hasMax && userMax! < -limit) {
        return [hasMin ? userMin! : userMax!, userMax!];
    }
    return [
        Math.min(Math.max(userMin ?? -limit, -limit), limit),
        Math.max(Math.min(userMax ?? limit, limit), -limit),
    ];
};

/**
 * Generate a random number within a given range with
 * a prescribed precision
 * @param {number} userMin - Lower bound on the range, inclusive
 * @param {number} userMax - Upper bound on the range, inclusive
 * @param {number} precision - The precision of values returned, e.g. a value of `1` returns only whole numbers
 * @return {number} a number
 */
const randomNumberInRangeWithPrecision = function (userMin: number, userMax: number, precision: number) {
    userMax += precision;
    userMax = userMax / precision;
    userMin = userMin / precision;
    let randomNumber = (Math.random() * (userMax - userMin) + userMin);
    return randomNumber / (1 / precision);
};

/**
 * Get a random value from the range.
 * @param {number} lowerBound the lower bound on the range, inclusive.
 * @param {number} upperBound the upper bound on the range, inclusive.
 * @param {string} type the number type for the range,
 *  `'Long'`, `'Double'`, or `'Integer'`
 * @return {number} a number.
 * @private
 */
const getRange = (lowerBound, upperBound, type) => {
    let min = lowerBound;
    let max = upperBound;
    if (max !== null && min !== null && max < min) {
        min = upperBound;
        max = lowerBound;
    }
    switch(type){
    case 'Long': {
        const [low, high] = restrictRange(min, max, Math.pow(2, 32));
        return Math.floor(randomNumberInRangeWithPrecision(low, high, 1));
    }
    case 'Integer': {
        const [low, high] = restrictRange(min, max, Math.pow(2, 16));
        return Math.floor(randomNumberInRangeWithPrecision(low, high, 1));
    }
    case 'Double': {
        // IEEE 754 numbers can be larger,
        // but we don't need the whole range when generating a sample random number
        const [low, high] = restrictRange(min, max, Math.pow(2, 8));
        const value = Number(randomNumberInRangeWithPrecision(low, high, 0.0001).toFixed(3));
        // Rounding can move the value past a bound that has more than 3 decimal places
        return Math.min(Math.max(value, low), high);
    }
    default:
        return 0;
    }
};

/**
 * Get a randomly generated sample String value with lower and upper bound.
 * @param {string} seedString a String value.
 * @param {number} minLength the lower bound on the range, inclusive.
 * @param {number} maxLength the upper bound on the range, inclusive.
 * @param {Function}  stringGenFunc String gen function
 * @return {string} a String value.
 * @private
 */
const generateString = (seedString, minLength, maxLength, stringGenFunc) => {
    minLength ??= 0; //set to 0 if null or underfined
    maxLength ??= null; //set to null if null or undefined.
    const stringLength = getRange(minLength, maxLength, 'Integer');
    while(seedString.length < stringLength) {
        seedString += stringGenFunc();
    }
    return seedString.substring(0, stringLength);
};

/**
 * Get a randomly generated sample String value with lower and upper bound.
 * @param {number} minLength the lower bound on the range, inclusive.
 * @param {number} maxLength the upper bound on the range, inclusive.
 * @return {string} a String value.
 * @private
 */
const getString = (minLength, maxLength) => {
    let stringValue = generateSentence();

    if (minLength || maxLength) {
        stringValue = generateString(stringValue, minLength, maxLength, () => generateSentence());
    }
    return stringValue;
};


/**
 * Determine whether the length of a value is within the given bounds. A null or
 * undefined bound is not enforced.
 * @param {string} value the value to test.
 * @param {number} minLength the lower bound on the range, inclusive.
 * @param {number} maxLength the upper bound on the range, inclusive.
 * @return {boolean} true if the length of the value is within the bounds.
 * @private
 */
const isLengthInRange = (value, minLength, maxLength) => {
    if (minLength !== null && minLength !== undefined && value.length < minLength) {
        return false;
    }
    if (maxLength !== null && maxLength !== undefined && value.length > maxLength) {
        return false;
    }
    return true;
};

/**
 * Get a randomly generated sample regex String value with lower and upper bound.
 * @param {RegExp} regex A regular expression.
 * @param {number} minLength the lower bound on the range, inclusive.
 * @param {number} maxLength the upper bound on the range, inclusive.
 * @return {string} a String value.
 * @private
 */
const getRegexString = (regex, minLength, maxLength) => {
    if (!regex) {
        return '';
    }
    const randexp = new RandExp(regex.source, regex.flags);
    let stringValue = randexp.gen();
    // Padding or truncating the generated value to a random length in the range would
    // stop it matching the regex, so only reshape it when it is outside the range.
    // isLengthInRange treats a null or undefined bound as unenforced, so no
    // separate truthiness gate: that would also skip a legitimate bound of 0.
    if (!isLengthInRange(stringValue, minLength, maxLength)) {
        stringValue = generateString(stringValue, minLength, maxLength, () => randexp.gen());
    }
    return stringValue;
};



/**
 * Empty value generator.
 * @private
 */
class EmptyValueGenerator {
    currentDate: Dayjs;
    /**
     * This constructor should not be called directly.
     * @private
     */
    constructor() {
        this.currentDate = dayjs.utc();
    }

    /**
     * Get a default DateTime value.
     * @return {object} a date value.
     */
    getDateTime() {
        return this.currentDate;
    }

    /**
     * Get a default Integer value.
     * @return {number} an Integer value.
     */
    getInteger() {
        return 0;
    }

    /**
     * Get a default Long value.
     * @return {number} a Long value.
     */
    getLong() {
        return 0;
    }

    /**
     * Get a default Double value.
     * @return {number} a Double value.
     */
    getDouble() {
        return 0.000;
    }

    /**
     * Get a default Boolean value.
     * @return {boolean} a Boolean value.
     */
    getBoolean() {
        return false;
    }

    /**
     * Get a randomly generated sample String value with lower and upper bound.
     * @param {number} minLength the lower bound on the range, inclusive.
     * @param {number} maxLength the upper bound on the range, inclusive.
     * @return {string} a String value.
     */
    getString(minLength, maxLength) {
        if (minLength || maxLength) {
            return getString(minLength, maxLength);
        }
        return '';
    }

    /**
     * Get the first enum value from the supplied array.
     * @param {Array} enumValues Array of possible enum values.
     * @return {*} an enum value.
     */
    getEnum(enumValues) {
        return enumValues[0];
    }

    /**
     * Get an instance of an empty map.
     * @param {Function} entrySupplier - callback to obtain a map entry.
     * @return {Map} an empty map.
     */
    getMap(entrySupplier?: () => [unknown, unknown] | null): Map<unknown, unknown> {
        return new Map();
    }

    /**
     * Get an array using the supplied callback to obtain array values.
     * @param {Function} valueSupplier - callback to obtain values.
     * @return {Array} an array
     */
        getArray<T>(valueSupplier: () => T): T[] {
            return [];
    }

    /**
     * Get a randomly generated sample regex String value with lower and upper bound.
     * @param {RegExp} regex A regular expression.
     * @param {number} minLength the lower bound on the range, inclusive.
     * @param {number} maxLength the upper bound on the range, inclusive.
     * @return {string} a String value.
     */
    getRegex(regex, minLength, maxLength) {
        return getRegexString(regex, minLength, maxLength);
    }

    /**
     * Get a random value from the range.
     * @param {number} lowerBound the lower bound on the range, inclusive.
     * @param {number} upperBound the upper bound on the range, inclusive.
     * @param {string} type the number type for the range,
     *  `'Long'`, `'Double'`, or `'Integer'`
     * @return {number} a number.
     */
    getRange(lowerBound, upperBound, type) {
        return getRange(lowerBound, upperBound, type);
    }
}

/**
 * Sample data value generator.
 * @private
 */
class SampleValueGenerator extends EmptyValueGenerator {
    /**
     * This constructor should not be called directly.
     * @private
     */
    constructor() {
        super();
    }

    /**
     * Get a randomly generated sample Integer value.
     * @return {number} an Integer value.
     */
    getInteger() {
        return Math.round(Math.random() * Math.pow(2, 16));
    }

    /**
     * Get a randomly generated sample Long value.
     * @return {number} a Long value.
     */
    getLong() {
        return Math.round(Math.random() * Math.pow(2, 32));
    }

    /**
     * Get a randomly generated sample Double value.
     * @return {number} a Double value.
     */
    getDouble() {
        return Number((Math.random() * Math.pow(2, 8)).toFixed(3));
    }

    /**
     * Get a randomly generated sample Boolean value.
     * @return {boolean} a Boolean value.
     */
    getBoolean() {
        return Math.round(Math.random()) === 1;
    }

    /**
     * Get a randomly generated sample String value with lower and upper bound.
     * @param {number} minLength the lower bound on the range, inclusive.
     * @param {number} maxLength the upper bound on the range, inclusive.
     * @return {string} a String value.
     */
    getString(minLength, maxLength) {
        return getString(minLength, maxLength);
    }


    /**
     * Get a randomly selected enum value from the supplied array.
     * @param {Array} enumValues Array of possible enum values.
     * @return {*} an enum value.
     */
    getEnum(enumValues) {
        return enumValues[Math.floor(Math.random() * enumValues.length)];
    }

    /**
     * Get a map holding the entry obtained from the supplied callback.
     * @param {Function} entrySupplier - callback to obtain a [key, value] entry,
     * or null if no entry can be generated.
     * @return {Map} a map with at most one entry.
     */
    getMap(entrySupplier?: () => [unknown, unknown] | null): Map<unknown, unknown> {
        const entry = entrySupplier?.();
        return new Map(entry ? [entry] : []);
    }

    /**
     * Get an array using the supplied callback to obtain array values.
     * @param {Function} valueSupplier - callback to obtain values.
     * @return {Array} an array
     */
    getArray<T>(valueSupplier: () => T): T[] {
        return [valueSupplier()];
    }

    /**
     * Get a randomly generated sample regex String value with lower and upper bound.
     * @param {RegExp} regex A regular expression.
     * @param {number} minLength the lower bound on the range, inclusive.
     * @param {number} maxLength the upper bound on the range, inclusive.
     * @return {string} a String value.
     */
    getRegex(regex, minLength, maxLength) {
        return getRegexString(regex, minLength, maxLength);
    }

    /**
     * Get a random value from the range.
     * @param {number} lowerBound the lower bound on the range, inclusive.
     * @param {number} upperBound the upper bound on the range, inclusive.
     * @param {string} type the number type for the range,
     *  `'Long'`, `'Double'`, or `'Integer'`
     * @return {number} a number.
     */
    getRange(lowerBound, upperBound, type) {
        return getRange(lowerBound, upperBound, type);
    }
}

/**
 * Factory providing static methods to create ValueGenerator instances.
 * @private
 */
class ValueGeneratorFactory {
    /**
     * Create a value generator that supplies empty values.
     * @return {ValueGenerator} a value generator.
     */
    static empty() {
        return new EmptyValueGenerator();
    }

    /**
     * Create a value generator that supplies randomly generated sample values.
     * @return {ValueGenerator} a value generator.
     */
    static sample() {
        return new SampleValueGenerator();
    }
}

export { ValueGeneratorFactory, EmptyValueGenerator, SampleValueGenerator };
export default ValueGeneratorFactory;
