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

const fs = require('fs');
const chai = require('chai');
const sinon = require('sinon');

// eslint-disable-next-line no-unused-vars
const should = chai.should();
chai.use(require('chai-things'));
chai.use(require('chai-as-promised'));

const parser = require('../src/parser');
const Parser = require('../src').Parser;
const ParseException = require('../src').ParseException;

/**
 * Get the name and content of all cto files
 * @returns {*} an array of name/content tuples
 */
function getCTOFiles() {
    const result = [];
    const files = fs.readdirSync('./test/cto');

    files.forEach(function(file) {
        if(file.endsWith('.cto')) {
            const astFile = file.split('.').slice(0, -1).join('.') + '.json';
            const content = fs.readFileSync('./test/cto/' + file, 'utf8');
            const ast = fs.readFileSync('./test/cto/' + astFile, 'utf8');
            result.push({file, content, ast});
        }
    });

    return result;
}

describe('parser', () => {
    it('Should not parse a length validator with no bounds', () => {
        (() => {
            Parser.parse('namespace t@1.0.0\nconcept A { o String x length=[,] }');
        }).should.throw();
    });

    getCTOFiles().forEach(({ file, content, ast }) => {
        it(`Should parse ${file}`, () => {
            const mm = Parser.parse(content, undefined, { skipLocationNodes: true });
            mm.should.deep.equal(JSON.parse(ast));
        });
    });

    it('Should parse multiple files', () => {
        const mm = Parser.parseModels(getCTOFiles().map(({ content }) => content), { skipLocationNodes: true });
        mm.should.deep.equal(
            {
                $class: 'concerto.metamodel@1.0.0.Models',
                models: getCTOFiles().map(({ ast }) => JSON.parse(ast)),
            }
        );
    });

    it('Should default skipLocationNodes to true for multiple files, matching parse', () => {
        const cto = 'namespace t@1.0.0\nconcept A { o String s }';
        const parsed = Parser.parse(cto);

        const parsedModels = Parser.parseModels([cto]);
        parsedModels.models[0].should.deep.equal(parsed);
        parsedModels.models[0].declarations[0].should.not.have.property('location');

        const emptyOptions = {};
        const parsedModelsWithEmptyOptions = Parser.parseModels([cto], emptyOptions);
        parsedModelsWithEmptyOptions.models[0].should.deep.equal(parsed);
        emptyOptions.should.deep.equal({});

        const fixturesFromDefault = Parser.parseModels(getCTOFiles().map(({ content }) => content));
        fixturesFromDefault.models.should.deep.equal(getCTOFiles().map(({ ast }) => JSON.parse(ast)));
    });

    it('Should include location nodes when requested for multiple files', () => {
        const cto = 'namespace t@1.0.0\nconcept A { o String s }';
        const mm = Parser.parseModels([cto], { skipLocationNodes: false });
        mm.models[0].declarations[0].should.have.property('location');
        mm.models[0].declarations[0].properties[0].should.have.property('location');
        mm.models[0].should.deep.equal(Parser.parse(cto, undefined, { skipLocationNodes: false }));
    });

    describe('maps', () => {
        it('Should not parse bad map type', () => {
            let content = fs.readFileSync('./test/cto/bad/map.bad.cto', 'utf8');
            (() => {
                Parser.parse(content);
            }).should.throw(/Expected .+ but /);
        });

        it('Should not parse a map with identifiers', () => {
            let content = fs.readFileSync('./test/cto/bad/map.bad.identifiers.cto', 'utf8');
            (() => {
                Parser.parse(content);
            }).should.throw(/Expected .+ but /);
        });
    });

    describe('alias-imports',()=>{
        it('Should not parse bad import alias: No parenthesis',()=>{
            const content = fs.readFileSync('./test/cto/bad/aliasImport.bad.single.cto','utf-8');
            (()=>{
                Parser.parse(content);
            }).should.throw(/Expected .+ but/);
        });
        it('Should not parse bad import alias: alias missing',()=>{
            const content = fs.readFileSync('./test/cto/bad/aliasImport.bad.alias-missing.cto','utf-8');
            (()=>{
                Parser.parse(content);
            }).should.throw(/Expected .+ but/);
        });
        it('Should throw when type is alias to a pimitive type',()=>{
            const model=`
            namespace org.saluja
            
            import org.ece.{doc as String}
            `;
            (() => {
                Parser.parse(model);
            }).should.throw(/cannot be aliased to a Primitive type/);
        });
    });

    describe('self-extending', () => {
        const declarationTypes = [
            'asset',
            'participant',
            'transaction',
            'event',
            'concept',
        ];
        declarationTypes.forEach(declarationType => {
            it(`Should not parse a self-extending ${declarationType}`, () => {
                let content = fs.readFileSync(`./test/cto/bad/self-extending-${declarationType}.bad.cto`, 'utf8');
                (() => {
                    Parser.parse(content);
                }).should.throw(new RegExp(`The ${declarationType} ".+" cannot extend itself.`));
            });
        });
    });

    describe('collection size validator', () => {
        it('Should not parse size with missing brackets', () => {
            (() => Parser.parse('namespace t@1.0.0\nconcept A { o String[] x size=1,5 }'))
                .should.throw();
        });

        it('Should not parse size with missing comma', () => {
            (() => Parser.parse('namespace t@1.0.0\nconcept A { o String[] x size=[1 5] }'))
                .should.throw();
        });

        it('Should not parse size with non-integer values', () => {
            (() => Parser.parse('namespace t@1.0.0\nconcept A { o String[] x size=[1.5,3] }'))
                .should.throw();
        });

        it('Should parse size with various spacing', () => {
            const variants = [
                'o String[] x size=[1,5]',
                'o String[] x size=[ 1, 5 ]',
                'o String[] x size=[1 , 5]',
                'o String[] x size=[ 1 ,5 ]',
            ];
            variants.forEach(v => {
                const ast = Parser.parse(`namespace t@1.0.0\nconcept A { ${v} }`, undefined, { skipLocationNodes: true });
                const prop = ast.declarations[0].properties[0];
                prop.sizeValidator.minSize.should.equal(1);
                prop.sizeValidator.maxSize.should.equal(5);
            });
        });

        it('Should parse size before other modifiers', () => {
            const ast = Parser.parse('namespace t@1.0.0\nconcept A { o String[] x size=[1,5] optional }', undefined, { skipLocationNodes: true });
            const prop = ast.declarations[0].properties[0];
            prop.sizeValidator.minSize.should.equal(1);
            prop.isOptional.should.equal(true);
        });

        it('Should parse size after range validator', () => {
            const ast = Parser.parse('namespace t@1.0.0\nconcept A { o Integer[] x range=[0,100] size=[1,5] }', undefined, { skipLocationNodes: true });
            const prop = ast.declarations[0].properties[0];
            prop.validator.lower.should.equal(0);
            prop.sizeValidator.minSize.should.equal(1);
        });

        it('Should parse size after length validator', () => {
            const ast = Parser.parse('namespace t@1.0.0\nconcept A { o String[] x length=[,50] size=[1,5] }', undefined, { skipLocationNodes: true });
            const prop = ast.declarations[0].properties[0];
            prop.lengthValidator.maxLength.should.equal(50);
            prop.sizeValidator.minSize.should.equal(1);
        });

        it('Should parse size with min only', () => {
            const ast = Parser.parse('namespace t@1.0.0\nconcept A { o String[] x size=[3,] }', undefined, { skipLocationNodes: true });
            const prop = ast.declarations[0].properties[0];
            prop.sizeValidator.minSize.should.equal(3);
            should.not.exist(prop.sizeValidator.maxSize);
        });

        it('Should parse size with max only', () => {
            const ast = Parser.parse('namespace t@1.0.0\nconcept A { o String[] x size=[,10] }', undefined, { skipLocationNodes: true });
            const prop = ast.declarations[0].properties[0];
            should.not.exist(prop.sizeValidator.minSize);
            prop.sizeValidator.maxSize.should.equal(10);
        });
    });

    describe('validator ordering', () => {

        it('Should parse length before regex on String field', () => {
            const ast = Parser.parse('namespace t@1.0.0\nconcept A { o String x length=[1,10] regex=/abc/ }', undefined, { skipLocationNodes: true });
            const prop = ast.declarations[0].properties[0];
            prop.validator.pattern.should.equal('abc');
            prop.lengthValidator.minLength.should.equal(1);
            prop.lengthValidator.maxLength.should.equal(10);
        });

        it('Should parse size before regex and length on String array field', () => {
            const ast = Parser.parse('namespace t@1.0.0\nconcept A { o String[] x size=[1,5] length=[2,50] regex=/abc/ }', undefined, { skipLocationNodes: true });
            const prop = ast.declarations[0].properties[0];
            prop.validator.pattern.should.equal('abc');
            prop.lengthValidator.minLength.should.equal(2);
            prop.lengthValidator.maxLength.should.equal(50);
            prop.sizeValidator.minSize.should.equal(1);
            prop.sizeValidator.maxSize.should.equal(5);
        });

        it('Should parse size before range on Integer field', () => {
            const ast = Parser.parse('namespace t@1.0.0\nconcept A { o Integer[] x size=[1,5] range=[0,100] }', undefined, { skipLocationNodes: true });
            const prop = ast.declarations[0].properties[0];
            prop.validator.lower.should.equal(0);
            prop.validator.upper.should.equal(100);
            prop.sizeValidator.minSize.should.equal(1);
        });

        it('Should parse size before range on Double field', () => {
            const ast = Parser.parse('namespace t@1.0.0\nconcept A { o Double[] x size=[1,5] range=[0.0,100.0] }', undefined, { skipLocationNodes: true });
            const prop = ast.declarations[0].properties[0];
            prop.validator.lower.should.equal(0);
            prop.validator.upper.should.equal(100);
            prop.sizeValidator.minSize.should.equal(1);
        });

        it('Should parse size before range on Long field', () => {
            const ast = Parser.parse('namespace t@1.0.0\nconcept A { o Long[] x size=[1,5] range=[0,100] }', undefined, { skipLocationNodes: true });
            const prop = ast.declarations[0].properties[0];
            prop.validator.lower.should.equal(0);
            prop.validator.upper.should.equal(100);
            prop.sizeValidator.minSize.should.equal(1);
        });

        it('Should parse length before regex on String scalar', () => {
            const ast = Parser.parse('namespace t@1.0.0\nscalar S extends String length=[1,100] regex=/.*/', undefined, { skipLocationNodes: true });
            const decl = ast.declarations[0];
            decl.validator.pattern.should.equal('.*');
            decl.lengthValidator.minLength.should.equal(1);
            decl.lengthValidator.maxLength.should.equal(100);
        });

        it('Should produce identical AST regardless of validator order', () => {
            const ast1 = Parser.parse('namespace t@1.0.0\nconcept A { o String[] x regex=/abc/ length=[1,10] size=[1,5] }', undefined, { skipLocationNodes: true });
            const ast2 = Parser.parse('namespace t@1.0.0\nconcept A { o String[] x size=[1,5] length=[1,10] regex=/abc/ }', undefined, { skipLocationNodes: true });
            ast1.should.deep.equal(ast2);
        });

        it('Should not parse a duplicate regex validator on a String field', () => {
            (() => {
                Parser.parse('namespace t@1.0.0\nconcept A { o String x regex=/a/ regex=/b/ }');
            }).should.throw(/Duplicate regex validator/);
        });

        it('Should not parse a duplicate length validator on a String field', () => {
            (() => {
                Parser.parse('namespace t@1.0.0\nconcept A { o String x length=[1,2] length=[30,40] }');
            }).should.throw(/Duplicate length validator/);
        });

        it('Should not parse a duplicate range validator on an Integer field', () => {
            (() => {
                Parser.parse('namespace t@1.0.0\nconcept A { o Integer x range=[0,10] range=[500,600] }');
            }).should.throw(/Duplicate range validator/);
        });

        it('Should not parse a duplicate range validator on a Double field', () => {
            (() => {
                Parser.parse('namespace t@1.0.0\nconcept A { o Double x range=[0.5,1.5] range=[2.5,3.5] }');
            }).should.throw(/Duplicate range validator/);
        });

        it('Should not parse a duplicate range validator on a Long field', () => {
            (() => {
                Parser.parse('namespace t@1.0.0\nconcept A { o Long x range=[0,10] range=[500,600] }');
            }).should.throw(/Duplicate range validator/);
        });

        it('Should not parse a duplicate size validator on a String array field', () => {
            (() => {
                Parser.parse('namespace t@1.0.0\nconcept A { o String[] x size=[1,2] size=[9,10] }');
            }).should.throw(/Duplicate size validator/);
        });

        it('Should not parse a duplicate regex validator on a String scalar', () => {
            (() => {
                Parser.parse('namespace t@1.0.0\nscalar S extends String regex=/a/ regex=/b/');
            }).should.throw(/Duplicate regex validator/);
        });
    });

    describe('identifiers', () => {

        const acceptedIdentifiers = [
            // Leading Characters
            'a',        // Letter, lowercase
            'ՠ',        // Letter, lowercase. Unicode 11.0
            'A',        // Letter, uppercase
            'ĦĔĽĻŎ',    // Letter, uppercase
            'ǅ',        // Letter, titlecase
            'ᾩ',        // Letter, titlecase
            '〱〱〱〱',  // Letter, modifier
            'जावास्क्रिप्ट',  // Letter, other
            'Ⅶ',      // Number, letter
            '$class',   // leading $
            '_class',   // leading _
            '\u03C9',   // Escaped Unicode Code Point, ᾧ

            // Other
            'abc',      // Letter, lowercase
            'a123',     // Number, digit
            'foo$bar',  // $ separator
            'foo_bar',  // _ separator
            'αβγδεζηθ', // Letter, lowercase
            'foo\u03C9bar', // Escaped Unicode Code Point, fooᾧbar
            'foo\u03c9bar', // Escaped Unicode Code Point lowercase, fooᾧbar
            'foo‿bar',  // Punctuation, connector
            'पः',        // Mark, combining character
            'CharlesⅢ', // Number, letter
            'true',     // reserved words
            'false',
            'null',
            'while',
            'for',
            'nully',    // leading reserved word
            'foo‌bar',   // unescaped zero-width non-joiner
            'foo‍bar',   // unescaped zero-width joiner
        ];
        acceptedIdentifiers.forEach(id => {

            it(`Should parse identifier '${id}'`, () => {
                const content = `namespace ${id}
            concept ${id} {
                o String ${id}
            }`;
                const mm = Parser.parse(content);
                mm.namespace.should.equal(id);
                mm.declarations[0].name.should.equal(id);
                mm.declarations[0].properties[0].name.should.equal(id);
            });
        });

        const rejectedNamespaceIdentifiers = [
            '',
            '123',
            '1st',
            'foo bar',
            'foo\u0020bar', // Escaped Unicode, space
            'foo\x3Dbar',   // Escaped Hex Sequence, foo=bar
            'foo\x3Dbar',   // Escaped Hex Sequence, foo=bar
            '‍foo', // leading unescaped zero-width joiner
            'foo-bar',
            'foo‐bar', // U+2010 HYPHEN'
            'foo−bar', // U+2212 MINUS
            'foo|bar',
            'foo@bar',
            'foo#bar',
            'foo/bar',
            'foo>bar',
            '\x3D',     // Escaped Hex Sequence, =
            '😄',       // Surrogate pair, Emoji
            '\u{1F604}',  // Escaped surrogate pair, Emoji
            '𐴓𐴠𐴑𐴤𐴝', // Surrogate pairs, Hanifi Rohingya RTL
        ];
        const rejectedIdentifiers = [
            ...rejectedNamespaceIdentifiers,
            'foo.bar',
        ];
        rejectedNamespaceIdentifiers.forEach(id => {
            it(`Should not parse identifier '${id}' for namespace`, () => {
                const content = `namespace ${id}`;
                (() => {
                    Parser.parse(content);
                }).should.throw(/Expected .+ but /);
            });
        });
        rejectedIdentifiers.forEach(id => {
            it(`Should not parse identifier '${id}' for concept`, () => {
                const content = `namespace com.test@1.0.0
            concept ${id} {}`;
                (() => {
                    Parser.parse(content);
                }).should.throw(/Expected .+ but /);
            });

            it(`Should not parse identifier '${id}' for property`, () => {
                const content = `namespace com.test@1.0.0
            concept Test {
                o String ${id}
            }`;
                (() => {
                    Parser.parse(content);
                }).should.throw(/Expected .+ but /);
            });
        });
    });
});

describe('parser-exception', () => {
    let sandbox;

    beforeEach(() => {
        sandbox = sinon.createSandbox();
    });

    afterEach(() => {
        sandbox.restore();
    });

    it('should handle a normal parsing exception', () => {
        sandbox.stub(parser, 'parse').throws({
            location: {
                start: {
                    line: 99,
                    column: 99
                }
            }
        });
        (() => {
            Parser.parse('fake definitions');
        }).should.throw(ParseException, /Line 99 column 99/);
    });

    it('should handle a normal parsing exception with a file name', () => {
        sandbox.stub(parser, 'parse').throws({
            location: {
                start: {
                    line: 99,
                    column: 99
                }
            }
        });
        (() => {
            Parser.parse('fake definitions', 'mf1.cto');
        }).should.throw(ParseException, /File mf1.cto line 99 column 99/);
    });

    it('should handle any other parsing exception', () => {
        sandbox.stub(parser, 'parse').throws(new Error('fake error'));
        (() => {
            Parser.parse('fake definitions');
        }).should.throw(/fake error/);
        let error = new Error('fake error 2');
        error.location = {};
        parser.parse.throws(error);
        (() => {
            Parser.parse('fake definitions');
        }).should.throw(/fake error 2/);
    });
});
