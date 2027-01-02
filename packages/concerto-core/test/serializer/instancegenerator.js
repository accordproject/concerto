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

const TypedStack = require('@accordproject/concerto-util').TypedStack;
const { Factory } = require('../../src/factory');
const { InstanceGenerator } = require('../../src/serializer/instancegenerator');
const { ModelManager } = require('../../src/modelmanager');
const { Relationship } = require('../../src/model/relationship');
const { Serializer } = require('../../src/serializer');
const ValueGenerator = require('../../src/serializer/valuegenerator').default;
const Util = require('../composer/composermodelutility');
const dayjs = require('dayjs');
const utc = require('dayjs/plugin/utc');
dayjs.extend(utc);

const chai = require('chai');
const should = chai.should();

describe('InstanceGenerator', () => {
    let factory;
    let modelManager;
    let parameters;
    let visitor;

    const useEmptyGenerator = () => {
        parameters.valueGenerator = ValueGenerator.empty();
    };

    const useSampleGenerator = () => {
        parameters.valueGenerator = ValueGenerator.sample();
    };

    beforeEach(() => {
        modelManager = new ModelManager();
        Util.addComposerModel(modelManager);
        factory = new Factory(modelManager);
        parameters = {
            modelManager: modelManager,
            factory: factory,
        };
        useSampleGenerator();
        visitor = new InstanceGenerator();
    });

    const test = (modelFile) => {
        modelManager.addCTOModel(modelFile);
        let resource = factory.newResource('org.acme.test@1.0.0', 'MyAsset', 'asset1');
        parameters.stack = new TypedStack(resource);
        parameters.seen = [resource.getFullyQualifiedType()];
        let classDeclaration = resource.getClassDeclaration();
        return classDeclaration.accept(visitor, parameters);
    };

    describe('#visitMapDeclaration', () => {

        // generates a Holder, validates it, and returns the entries of its map
        const generate = (declarations, key, value, mode = 'sample') => {
            modelManager.addCTOModel(`namespace org.acme.test@1.0.0
            ${declarations}
            map Dictionary {
                ${key}
                ${value}
            }
            concept Holder {
                o Dictionary dictionary
            }`);
            const resource = factory.newResource('org.acme.test@1.0.0', 'Holder', undefined, { generate: mode });
            new Serializer(factory, modelManager).toJSON(resource);
            return [...resource.dictionary];
        };

        ['String', 'Integer', 'Long', 'Double', 'Boolean', 'DateTime'].forEach(type => {
            it(`should generate a valid ${type} value`, () => {
                generate('', 'o String', `o ${type}`).should.have.lengthOf(1);
            });
        });

        it('should generate a valid DateTime key', () => {
            generate('', 'o DateTime', 'o String').should.have.lengthOf(1);
        });

        it('should generate a valid DateTime scalar key', () => {
            generate('scalar Day extends DateTime', 'o Day', 'o String').should.have.lengthOf(1);
        });

        it('should honour the validators of scalar keys and values', () => {
            const [[key, value]] = generate(`scalar Code extends String regex=/^[A-Z]{3}$/
                scalar Rating extends Integer range=[1,5]`, 'o Code', 'o Rating');
            key.should.match(/^[A-Z]{3}$/);
            value.should.be.within(1, 5);
        });

        it('should generate an enum value', () => {
            const [[, value]] = generate('enum Color { o RED o GREEN }', 'o String', 'o Color');
            value.should.be.oneOf(['RED', 'GREEN']);
        });

        it('should generate a concrete concept with an id matching its regex', () => {
            const [[, value]] = generate(`abstract concept Item identified by itemId {
                    o String itemId regex=/^ID-[0-9]{3}$/
                }
                concept Book extends Item { }`, 'o String', 'o Item');
            value.getType().should.equal('Book');
            value.getIdentifier().should.match(/^ID-[0-9]{3}$/);
        });

        it('should generate a relationship', () => {
            const [[, value]] = generate(`concept Item identified by itemId {
                    o String itemId
                }`, 'o String', '--> Item');
            value.should.be.an.instanceOf(Relationship);
        });

        it('should leave the map empty when the value is the enclosing type', () => {
            generate('', 'o String', 'o Holder').should.be.empty;
        });

        it('should leave a nested map empty when it recurses into itself', () => {
            const [[, child]] = generate('concept Child { o Dictionary children }', 'o String', 'o Child');
            [...child.children].should.be.empty;
        });

        it('should generate an empty map for the empty option', () => {
            generate('', 'o String', 'o Integer', 'empty').should.be.empty;
        });

        it('should throw when the value type has no concrete subclass', () => {
            (() => generate('abstract concept Item { }', 'o String', 'o Item'))
                .should.throw('No concrete extending type for "org.acme.test@1.0.0.Item".');
        });

        it('should throw when the relationship type has no concrete subclass', () => {
            (() => generate('abstract asset Item identified by itemId { o String itemId }', 'o String', '--> Item'))
                .should.throw('No concrete extending type for "org.acme.test@1.0.0.Item".');
        });
    });

    describe('array size', () => {

        // generates a Holder, validates it, and returns its values array
        const generate = (property, mode) => {
            modelManager.addCTOModel(`namespace org.acme.test@1.0.0
            asset Item identified by itemId {
                o String itemId
            }
            concept Child {
                o String name
            }
            concept Holder {
                ${property}
            }`);
            const resource = factory.newResource('org.acme.test@1.0.0', 'Holder', undefined, { generate: mode });
            new Serializer(factory, modelManager).toJSON(resource);
            return resource.values;
        };

        ['sample', 'empty'].forEach(mode => {
            describe(`with the ${mode} generator`, () => {
                it('should add items up to the minimum size', () => {
                    generate('o String[] values size=[2,]', mode).should.have.lengthOf(2);
                });

                it('should generate an exact size', () => {
                    generate('o Integer[] values size=[3,3]', mode).should.have.lengthOf(3);
                });

                it('should generate no items for a maximum size of zero', () => {
                    generate('o String[] values size=[0,0]', mode).should.be.empty;
                });

                it('should stay within a maximum size', () => {
                    generate('o String[] values size=[,2]', mode).should.have.length.at.most(2);
                });

                it('should stay within a size range', () => {
                    generate('o String[] values size=[2,4]', mode).should.have.length.within(2, 4);
                });

                it('should generate no relationships for a maximum size of zero', () => {
                    generate('--> Item[] values size=[0,0]', mode).should.be.empty;
                });

                it('should size an array of concepts', () => {
                    const values = generate('o Child[] values size=[2,]', mode);
                    values.should.have.lengthOf(2);
                    values.forEach(value => value.getType().should.equal('Child'));
                });

                it('should size an array of relationships', () => {
                    const values = generate('--> Item[] values size=[2,]', mode);
                    values.should.have.lengthOf(2);
                    values.forEach(value => value.should.be.an.instanceOf(Relationship));
                });
            });
        });
    });

    describe('#visit', () => {

        it('should throw on unrecognized thing', () => {
            (() => {
                visitor.visit(dayjs.utc(), {});
            }).should.throw(/Unrecognised/);
        });

        it('should generate a default value for a string property', () => {
            let resource = test(`namespace org.acme.test@1.0.0
            asset MyAsset identified by assetId {
                o String assetId
                o String theValue
            }`);
            resource.theValue.should.be.a('string');
        });

        it('should generate a default value for a string property with a regex', () => {
            let resource = test(`namespace org.acme.test@1.0.0
            asset MyAsset identified by assetId {
                o String assetId
                o String theValue regex = /foo/
            }`);
            resource.theValue.should.be.a('string');
        });

        it('should generate default value for a Map', function () {
            let resource = test(`namespace org.acme.test@1.0.0

            map Foo {
                o String
                o String
            }

            concept MyAsset identified by assetId {
                o String assetId
                o Foo bar
            }
            `);
            resource.bar.should.be.an.instanceOf(Map);
            resource.bar.size.should.be.equal(1);

            const iterator1 = resource.bar.entries();
            let values = iterator1.next().value;

            values[0].should.be.a('string');
            values[1].should.be.a('string');
        });

        it('should generate a value with specified lentgh constraint for a string property', () => {
            useSampleGenerator();
            let resource = test(`namespace org.acme.test@1.0.0
            asset MyAsset identified by assetId {
                o String assetId
                o String valueWithRegexAndLength regex = /^[a-zA-Z0-9_]*$/ length=[1,100]
                o String valueWthLength length=[1,100]
                o String valueWithMinLength length=[1,]
                o String valueWithMaxLength length=[,100]
                o String valueWithExactLength length=[100,100]
            }`);
            resource.valueWithRegexAndLength.should.be.a('string');
            resource.valueWithRegexAndLength.length.should.be.below(101).and.to.be.above(0);
            resource.valueWthLength.should.be.a('string');
            resource.valueWthLength.length.should.be.below(101).and.to.be.above(0);
            resource.valueWithMinLength.should.be.a('string');
            resource.valueWithMinLength.length.should.be.above(0);
            resource.valueWithMaxLength.should.be.a('string');
            resource.valueWithMaxLength.length.should.be.below(101);
            resource.valueWithExactLength.should.be.a('string');
            resource.valueWithExactLength.should.have.lengthOf(100);
        });

        it('should not throw a recursion error', () => {
            let resource = test(`namespace org.acme.test@1.0.0
            participant MyParticipant identified by participantId{
                o String participantId
                o String value
            }
            asset MyAsset identified by assetId {
                o String assetId
                o String theValue
                o MyParticipant test1
                o MyParticipant test2
            }`);
            should.exist(resource.theValue);
        });

        it('should generate empty array value for array property with empty generator ', () => {
            useEmptyGenerator();
            let resource = test(`namespace org.acme.test@1.0.0
            asset MyAsset identified by assetId {
                o String assetId
                o String[] theValues
            }`);
            resource.theValues.should.be.a('Array').that.is.empty;
        });
        it('should return null for optional recursive field ', () => {
            parameters.includeOptionalFields = true;
            let resource = test(`namespace org.acme.test@1.0.0
            asset MyAsset identified by assetId {
                o String assetId
                o MyAsset theValues optional
            }`);
            should.not.exist(resource.theValues);
        });

        it('should generate one default value for a string array property with sample generator ', () => {
            useSampleGenerator();
            let resource = test(`namespace org.acme.test@1.0.0
            asset MyAsset identified by assetId {
                o String assetId
                o String[] theValues
            }`);
            resource.theValues.should.be.a('Array').and.have.lengthOf(1);
            resource.theValues[0].should.be.a('String');
        });
        it('should return an empty array with sample generator, when empty array is recursive ', () => {
            useSampleGenerator();
            let resource = test(`namespace org.acme.test@1.0.0
            asset MyAsset identified by assetId {
                o String assetId
                o MyAsset[] theValues
            }`);
            resource.theValues.should.be.a('Array').and.have.lengthOf(0);
        });
        it('should throw an error when field is recursive ', () => {
            try {

                test(`namespace org.acme.test@1.0.0
            asset MyAsset identified by assetId {
                o String assetId
                o MyAsset theValues
            }`);

            } catch (error) {
                error.should.match(/Model is recursive./);
            }

        });
        it('should generate a default value for a date/time property', () => {
            let resource = test(`namespace org.acme.test@1.0.0
            asset MyAsset identified by assetId {
                o String assetId
                o DateTime theValue
            }`);
            resource.theValue.should.be.an.instanceOf(dayjs);
        });

        it('should generate one default value for a date/time array property', () => {
            let resource = test(`namespace org.acme.test@1.0.0
            asset MyAsset identified by assetId {
                o String assetId
                o DateTime[] theValues
            }`);
            resource.theValues.should.be.a('Array').and.have.lengthOf(1);
            resource.theValues[0].should.be.an.instanceOf(dayjs);
        });

        it('should generate a default value for an integer property', () => {
            let resource = test(`namespace org.acme.test@1.0.0
            asset MyAsset identified by assetId {
                o String assetId
                o Integer theValue
            }`);
            resource.theValue.should.be.a('number');
        });

        it('should generate a default value for an integer property with a range', () => {
            let resource = test(`namespace org.acme.test@1.0.0
            asset MyAsset identified by assetId {
                o String assetId
                o Integer theValue range = [-1,1]
            }`);
            resource.theValue.should.be.a('number');
        });

        it('should generate a default value for an integer array property', () => {
            let resource = test(`namespace org.acme.test@1.0.0
            asset MyAsset identified by assetId {
                o String assetId
                o Integer[] theValues
            }`);
            resource.theValues.should.be.a('Array').and.have.lengthOf(1);
            resource.theValues[0].should.be.a('Number');
        });

        it('should generate a default value for a long property', () => {
            let resource = test(`namespace org.acme.test@1.0.0
            asset MyAsset identified by assetId {
                o String assetId
                o Long theValue
            }`);
            resource.theValue.should.be.a('number');
        });

        it('should generate a default value for a long property with a range', () => {
            let resource = test(`namespace org.acme.test@1.0.0
            asset MyAsset identified by assetId {
                o String assetId
                o Long theValue range = [-1,1]
            }`);
            resource.theValue.should.be.a('number');
        });

        it('should generate a default value for a long array property', () => {
            let resource = test(`namespace org.acme.test@1.0.0
            asset MyAsset identified by assetId {
                o String assetId
                o Long[] theValues
            }`);
            resource.theValues.should.be.a('Array').and.have.lengthOf(1);
            resource.theValues[0].should.be.a('Number');
        });

        it('should generate a default value for a double property', () => {
            let resource = test(`namespace org.acme.test@1.0.0
            asset MyAsset identified by assetId {
                o String assetId
                o Double theValue
            }`);
            resource.theValue.should.be.a('number');
        });

        it('should generate a default value for a double property with a range', () => {
            let resource = test(`namespace org.acme.test@1.0.0
            asset MyAsset identified by assetId {
                o String assetId
                o Double theValue range = [-3.142, 3.143]
            }`);
            resource.theValue.should.be.a('number');
        });

        it('should generate a default value for a double array property', () => {
            let resource = test(`namespace org.acme.test@1.0.0
            asset MyAsset identified by assetId {
                o String assetId
                o Double[] theValues
            }`);
            resource.theValues.should.be.a('Array').and.have.lengthOf(1);
            resource.theValues[0].should.be.a('Number');
        });

        it('should generate a default value for a boolean property', () => {
            let resource = test(`namespace org.acme.test@1.0.0
            asset MyAsset identified by assetId {
                o String assetId
                o Boolean theValue
            }`);
            resource.theValue.should.be.a('boolean');
        });

        it('should generate a default value for a boolean array property', () => {
            let resource = test(`namespace org.acme.test@1.0.0
            asset MyAsset identified by assetId {
                o String assetId
                o Boolean[] theValues
            }`);
            resource.theValues.should.be.a('Array').and.have.lengthOf(1);
            resource.theValues[0].should.be.a('Boolean');
        });

        it('should generate a default value for an enum property', () => {
            let resource = test(`namespace org.acme.test@1.0.0
            enum MyEnum {
                o ENUM_VAL1
                o ENUM_VAL2
                o ENUM_VAL3
            }
            asset MyAsset identified by assetId {
                o String assetId
                o MyEnum theValue
            }`);
            resource.theValue.should.be.oneOf(['ENUM_VAL1', 'ENUM_VAL2', 'ENUM_VAL3']);
        });

        it('should generate a default value for an enum array property', () => {
            let resource = test(`namespace org.acme.test@1.0.0
            enum MyEnum {
                o ENUM_VAL1
                o ENUM_VAL2
                o ENUM_VAL3
            }
            asset MyAsset identified by assetId {
                o String assetId
                o MyEnum[] theValues
            }`);
            resource.theValues.should.be.a('Array').and.have.lengthOf(1);
            resource.theValues[0].should.be.oneOf(['ENUM_VAL1', 'ENUM_VAL2', 'ENUM_VAL3']);
        });

        it('should generate a default value for a relationship property', () => {
            let resource = test(`namespace org.acme.test@1.0.0
            asset MyAsset identified by assetId {
                o String assetId
                --> MyAsset theValue
            }`);
            resource.theValue.getIdentifier().should.match(/^\d{4}$/);
        });

        it('should generate a default value for a relationship array property', () => {
            let resource = test(`namespace org.acme.test@1.0.0
            asset MyAsset identified by assetId {
                o String assetId
                --> MyAsset[] theValues
            }`);
            resource.theValues.should.be.a('Array').and.have.lengthOf(1);
            resource.theValues[0].getIdentifier().should.match(/^\d{4}$/);
        });

        it('should generate a default value for a resource property', () => {
            let resource = test(`namespace org.acme.test@1.0.0
            asset MyInnerAsset identified by innerAssetId {
                o String innerAssetId
                o String theValue
            }
            asset MyAsset identified by assetId {
                o String assetId
                o MyInnerAsset theValue
            }`);
            resource.theValue.getIdentifier().should.match(/^\d{4}$/);
            resource.theValue.theValue.should.be.a('string');
        });

        it('should generate a default value for a resource array property', () => {
            let resource = test(`namespace org.acme.test@1.0.0
            asset MyInnerAsset identified by innerAssetId {
                o String innerAssetId
                o String theValue
            }
            asset MyAsset identified by assetId {
                o String assetId
                o MyInnerAsset[] theValues
            }`);
            resource.theValues.should.be.a('Array').and.have.lengthOf(1);
            resource.theValues[0].getIdentifier().should.match(/^\d{4}$/);
            resource.theValues[0].theValue.should.be.a('string');
        });

        it('should generate a default value for base class properties', () => {
            let resource = test(`namespace org.acme.test@1.0.0
            abstract asset BaseAsset {
                o String inheritedValue
            }
            asset MyAsset identified by assetId extends BaseAsset {
                o String assetId
            }`);
            resource.inheritedValue.should.be.a('string');
        });

        it('should generate a concrete class for an abstract type if one is available', () => {
            let resource = test(`namespace org.acme.test@1.0.0
            abstract concept BaseConcept {
                o String inheritedValue
            }
            concept MyConcept extends BaseConcept {
                o String concreteConceptValue
            }
            asset MyAsset identified by id {
                o String id
                o BaseConcept aConcept
            }`);
            resource.aConcept.getType().should.equal('MyConcept');
        });

        it('should throw an error when trying to generate a resource from a model that uses an Abstract type with no concrete Implementing type', () => {
            try {
                test(`namespace org.acme.test@1.0.0
                    abstract concept BaseConcept {
                        o String inheritedValue
                    }
                    asset MyAsset identified by id {
                        o String id
                        o BaseConcept aConcept
                    }`);
            } catch (error) {
                error.should.match(/^Error: No concrete extending type for "org.acme.test@1.0.0.BaseConcept".$/);
            }
        });

        it('should not generate default value for optional property if not requested', () => {
            parameters.includeOptionalFields = false;
            const resource = test(`namespace org.acme.test@1.0.0
            asset MyAsset identified by assetId {
                o String assetId
                o String theValue optional
            }`);
            should.equal(resource.theValue, undefined);
        });

        it('should generate default value for optional property if requested', () => {
            parameters.includeOptionalFields = true;
            const resource = test(`namespace org.acme.test@1.0.0
            asset MyAsset identified by assetId {
                o String assetId
                o String theValue optional
            }`);
            resource.theValue.should.be.a('String');
        });

        it('should generate concrete subclass for abstract reference', function () {
            let resource = test(`namespace org.acme.test@1.0.0
            event MyEvent identified by eventId {
                o String eventId
            }
            asset MyAsset identified by id {
                o String id
                --> MyEvent theValue
            }`);
            resource.theValue.getType().should.equal('MyEvent');
        });

        it('should generate default value for a Scalar field', function () {
            let resource = test(`namespace org.acme.test@1.0.0

            scalar SSN extends String regex=/^\\d{3}-\\d{2}-\\d{4}$/
            scalar ScalarWithDefault extends String default="000-00-0000"

            asset MyAsset identified by id {
                o String id
                o SSN ssn
                o ScalarWithDefault ssn2
            }`);
            resource.ssn.should.be.a('String');
            resource.ssn2.should.be.a('String');
            resource.ssn.should.match(/^\d{3}-\d{2}-\d{4}$/);
            resource.ssn2.should.equal('000-00-0000');
        });

        it('should generate with appropritate string length value for a Scalar field', function () {
            let resource = test(`namespace org.acme.test@1.0.0

            scalar ScalarValueWithRegexAndLength extends String regex=/^[a-zA-Z0-9_]*$/ length=[1,100]
            scalar ScalarValueWthLength extends String length=[1,100]
            scalar ScalarValueWithMinLength extends String length=[1,]
            scalar ScalarValueWithMaxLength extends String length=[,100]
            scalar ScalarValueWithExactLength extends String length=[100,100]

            asset MyAsset identified by id {
                o String id
                o ScalarValueWithRegexAndLength scalarValueWithRegexAndLength
                o ScalarValueWthLength scalarValueWthLength
                o ScalarValueWithMinLength scalarValueWithMinLength
                o ScalarValueWithMaxLength scalarValueWithMaxLength
                o ScalarValueWithExactLength scalarValueWithExactLength
            }`);
            resource.scalarValueWithRegexAndLength.should.be.a('String');
            resource.scalarValueWithRegexAndLength.should.match(/^[a-zA-Z0-9_]*$/);
            resource.scalarValueWithRegexAndLength.length.should.be.below(101).and.to.be.above(0);
            resource.scalarValueWthLength.should.be.a('string');
            resource.scalarValueWthLength.length.should.be.below(101).and.to.be.above(0);
            resource.scalarValueWithMinLength.should.be.a('string');
            resource.scalarValueWithMinLength.length.should.be.above(0);
            resource.scalarValueWithMaxLength.should.be.a('string');
            resource.scalarValueWithMaxLength.length.should.be.below(101);
            resource.scalarValueWithExactLength.should.be.a('string');
            resource.scalarValueWithExactLength.should.have.lengthOf(100);
        });

        it('should generate a value matching a fixed length regex for a Scalar field with a length', function () {
            let resource = test(`namespace org.acme.test@1.0.0

            scalar Code extends String regex=/^[a-z]{3}$/ length=[1,10]

            asset MyAsset identified by id {
                o String id
                o Code code
            }`);
            resource.code.should.match(/^[a-z]{3}$/);
        });

        it('should enforce a length bound of zero on a regex Scalar field', function () {
            let resource = test(`namespace org.acme.test@1.0.0

            scalar Empty extends String regex=/^[a-z]*$/ length=[0,0]

            asset MyAsset identified by id {
                o String id
                o Empty empty
            }`);
            resource.empty.should.equal('');
        });

        it('should throw an error when id provided does not match regex on id field', function () {
            (() => test(`namespace org.acme.test@1.0.0

            scalar SSN extends String regex=/^\\d{3}-\\d{2}-\\d{4}$/

            asset MyAsset identified by ssn {
                o String id
                o SSN ssn
            }`)).should.throw(/Provided id does not match regex/);
        });

        it('should generate an id matching the regex on the id field of a nested type', function () {
            let resource = test(`namespace org.acme.test@1.0.0

            scalar SSN extends String regex=/^\\d{3}-\\d{2}-\\d{4}$/

            participant MyParticipant identified by ssn {
                o SSN ssn
            }

            asset MyAsset identified by assetId {
                o String assetId
                o MyParticipant owner
            }`);
            resource.owner.ssn.should.match(/^\d{3}-\d{2}-\d{4}$/);
        });

        it('should respect length bounds alongside the regex on a nested id field', function () {
            modelManager.addCTOModel(`namespace org.acme.test@1.0.0

            scalar Tag extends String regex=/^[a-z]+$/ length=[2,4]

            participant MyParticipant identified by tag {
                o Tag tag
            }

            asset MyAsset identified by assetId {
                o String assetId
                o MyParticipant owner
            }`);
            // The generated value is random, so sample repeatedly to keep the
            // bounds check meaningful.
            for (let i = 0; i < 15; i++) {
                let resource = factory.newResource('org.acme.test@1.0.0', 'MyAsset', 'asset1');
                parameters.stack = new TypedStack(resource);
                parameters.seen = [resource.getFullyQualifiedType()];
                let generated = resource.getClassDeclaration().accept(visitor, parameters);
                generated.owner.tag.should.match(/^[a-z]+$/);
                generated.owner.tag.length.should.be.within(2, 4);
            }
        });
    });

    describe('#findConcreteSubclass', () => {
        it('should return the same declaration if it is abstract', () => {
            const declaration = {
                isAbstract: () => {
                    return false;
                }
            };
            visitor.findConcreteSubclass(declaration).should.deep.equal(declaration);
        });
    });
});
