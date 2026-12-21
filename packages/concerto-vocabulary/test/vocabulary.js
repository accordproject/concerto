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

'use strict';

const chai = require('chai');

// eslint-disable-next-line no-unused-vars
const should = chai.should();
chai.use(require('chai-things'));
chai.use(require('chai-as-promised'));

const { Vocabulary } = require('../src');

describe('Vocabulary', () => {

    it('constructor - missing vocabulary manager', () => {
        should.Throw(() => new Vocabulary(), Error);
    });

    it('constructor - missing vocabulary object', () => {
        const vocabularyManager = {};
        should.Throw(() => new Vocabulary(vocabularyManager), Error);
    });

    it('constructor - missing vocabulary declarations', () => {
        const vocabularyManager = {};
        const voc = {};
        should.Throw(() => new Vocabulary(vocabularyManager, voc), Error);
    });

    it('constructor - missing vocabulary locale', () => {
        const vocabularyManager = {};
        const voc = {
            declarations: []
        };
        should.Throw(() => new Vocabulary(vocabularyManager, voc), Error);
    });

    it('constructor - missing vocabulary namespace', () => {
        const vocabularyManager = {};
        const voc = {
            declarations: [],
            locale: 'en'
        };
        should.Throw(() => new Vocabulary(vocabularyManager, voc), Error);
    });

    it('constructor - invalid locale', () => {
        const vocabularyManager = {};
        const voc = {
            declarations: [],
            locale: 'en_US',
            namespace: 'org.acme@1.0.0'
        };
        should.Throw(() => new Vocabulary(vocabularyManager, voc), Error);
    });

    it('constructor - invalid locale case', () => {
        const vocabularyManager = {};
        const voc = {
            declarations: [],
            locale: 'en-US',
            namespace: 'org.acme@1.0.0'
        };
        should.Throw(() => new Vocabulary(vocabularyManager, voc), Error);
    });

    it('constructor', () => {
        const vocabularyManager = {};
        const obj = {
            declarations: [],
            locale: 'en-us',
            namespace: 'org.acme@1.0.0'
        };
        const voc = new Vocabulary(vocabularyManager, obj);
        voc.should.not.be.null;
    });

    it('toJSON', () => {
        const vocabularyManager = {};
        const obj = {
            declarations: [],
            locale: 'en',
            namespace: 'org.acme@1.0.0'
        };
        const voc = new Vocabulary(vocabularyManager, obj);
        const json = voc.toJSON();
        json.should.not.be.null;
    });

    it('isValidLocale - invalid locale', () => {
        should.Throw(() => Vocabulary.validateLocale('en-US'), Error);
    });

    it('isValidLocale - valid locale', () => {
        should.not.Throw(() => Vocabulary.validateLocale('en-us'), Error);
    });

    it('getTerm - without namespace term', () => {
        const vocabularyManager = {};
        const obj = {
            declarations: [],
            locale: 'en',
            namespace: 'org.acme'
        };
        const voc = new Vocabulary(vocabularyManager, obj);
        const term = voc.getTerm();
        should.not.exist(term);
    });

    it('getTerm - namespace term', () => {
        const vocabularyManager = {};
        const obj = {
            declarations: [],
            locale: 'en',
            namespace: 'org.acme',
            term: 'term of org.acme'
        };
        const voc = new Vocabulary(vocabularyManager, obj);
        const term = voc.getTerm();
        should.equal(term, obj.term);
    });

    describe('getTerm / getElementTerms - falsy property values', () => {
        let voc;
        beforeEach(() => {
            voc = new Vocabulary({}, {
                locale: 'en',
                namespace: 'org.falsy@1.0.0',
                declarations: [
                    {
                        Widget: 'A widget',
                        properties: [
                            { enabled: false },
                            { count: 0 },
                            { label: '' }
                        ]
                    },
                    { Flag: false }
                ]
            });
        });

        it('getTerm - property with boolean false value', () => {
            const term = voc.getTerm('Widget', 'enabled');
            term.should.equal(false);
        });

        it('getTerm - property with numeric 0 value', () => {
            const term = voc.getTerm('Widget', 'count');
            term.should.equal(0);
        });

        it('getTerm - property with empty string value', () => {
            const term = voc.getTerm('Widget', 'label');
            term.should.equal('');
        });

        it('getTerm - declaration with boolean false value', () => {
            const term = voc.getTerm('Flag');
            term.should.equal(false);
        });

        it('getElementTerms - property with boolean false value', () => {
            const terms = voc.getElementTerms('Widget', 'enabled');
            should.exist(terms);
            terms.enabled.should.equal(false);
        });

        it('getElementTerms - property with numeric 0 value', () => {
            const terms = voc.getElementTerms('Widget', 'count');
            should.exist(terms);
            terms.count.should.equal(0);
        });

        it('getElementTerms - property with empty string value', () => {
            const terms = voc.getElementTerms('Widget', 'label');
            should.exist(terms);
            terms.label.should.equal('');
        });
    });

    describe('getTerm / getElementTerms - property names that shadow Object.prototype', () => {
        let voc;
        beforeEach(() => {
            voc = new Vocabulary({}, {
                locale: 'en',
                namespace: 'org.proto@1.0.0',
                declarations: [
                    {
                        Book: 'A book',
                        properties: [
                            { title: 'The title' },
                            { constructor: 'Constructor term' },
                            { toString: 'ToString term' },
                            { hasOwnProperty: 'HasOwnProperty term' }
                        ]
                    }
                ]
            });
        });

        it('getTerm - returns the term for a property named constructor', () => {
            const term = voc.getTerm('Book', 'constructor');
            term.should.equal('Constructor term');
        });

        it('getTerm - returns the term for a property named toString', () => {
            const term = voc.getTerm('Book', 'toString');
            term.should.equal('ToString term');
        });

        it('getTerm - returns the term for a property named hasOwnProperty', () => {
            const term = voc.getTerm('Book', 'hasOwnProperty');
            term.should.equal('HasOwnProperty term');
        });

        it('getTerm - returns null for an undeclared Object.prototype property name', () => {
            const term = voc.getTerm('Book', 'valueOf');
            should.equal(term, null);
        });

        it('getElementTerms - returns the property for a name that shadows Object.prototype', () => {
            const terms = voc.getElementTerms('Book', 'toString');
            should.exist(terms);
            terms.toString.should.equal('ToString term');
        });

        it('getElementTerms - returns null for an undeclared Object.prototype property name', () => {
            const terms = voc.getElementTerms('Book', 'valueOf');
            should.not.exist(terms);
        });
    });

    describe('getTerm - identifiers that shadow Object.prototype', () => {
        let voc;
        beforeEach(() => {
            voc = new Vocabulary({}, {
                locale: 'en',
                namespace: 'org.proto@1.0.0',
                term: 'Proto',
                declarations: [
                    {
                        Book: 'A book',
                        description: 'About a book',
                        properties: [
                            { title: 'The title', description: 'About the title' }
                        ]
                    }
                ]
            });
        });

        it('returns the term for a declared identifier', () => {
            voc.getTerm(undefined, undefined, 'term').should.equal('Proto');
            voc.getTerm('Book', undefined, 'description').should.equal('About a book');
            voc.getTerm('Book', 'title', 'description').should.equal('About the title');
        });

        it('does not return a built-in for a namespace identifier', () => {
            should.not.exist(voc.getTerm(undefined, undefined, 'constructor'));
        });

        it('does not return a built-in for a declaration identifier', () => {
            should.not.exist(voc.getTerm('Book', undefined, 'toString'));
        });

        it('does not return a built-in for a property identifier', () => {
            should.not.exist(voc.getTerm('Book', 'title', 'hasOwnProperty'));
        });

        it('does not fail on a namespace identifier when there are no namespace terms', () => {
            const bare = new Vocabulary({}, { locale: 'en', namespace: 'org.bare@1.0.0', declarations: [] });
            should.not.exist(bare.getTerm(undefined, undefined, 'toString'));
        });
    });
});
