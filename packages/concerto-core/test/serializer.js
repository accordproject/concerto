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

const { Factory } = require('../src/factory');
const { ModelManager } = require('../src/modelmanager');
const { Relationship } = require('../src/model/relationship');
const { Resource } = require('../src/model/resource');
const { Serializer } = require('../src/serializer');
const { TypeNotFoundException } = require('../src/typenotfoundexception');
const { ValidationException } = require('../src/serializer/validationexception');
const Util = require('./composer/composermodelutility');

const should = require('chai').should();
const sinon = require('sinon');

describe('Serializer', () => {

    let sandbox;
    let factory;
    let modelManager;
    let serializer;

    beforeEach(() => {
        sandbox = sinon.createSandbox();

        modelManager = new ModelManager();
        Util.addComposerModel(modelManager);
        modelManager.addCTOModel(`
        namespace org.acme.sample@1.0.0

        scalar PostalCode extends String

        asset SampleAsset identified by assetId {
        o String assetId
        --> SampleParticipant owner
        o String stringValue
        o Double doubleValue
        }

        participant SampleParticipant identified by participantId {
        o String participantId
        o String firstName
        o String lastName
        }

        transaction SampleTransaction identified by transactionId {
        o String transactionId
        --> SampleAsset asset
        o String newValue
        }

        concept Address {
            o String city
            o String country
            o Double elevation
            o PostalCode postcode optional
            o Boolean isResidential default=true
            o Boolean isPrivate default=false
        }

        concept DateTimeTest {
            o DateTime date
        }

        event SampleEvent identified by eventId {
        o String eventId
        --> SampleAsset asset
        o String newValue
        }

        `);
        factory = new Factory(modelManager);
        serializer = new Serializer(factory, modelManager);
    });

    afterEach(() => {
        sandbox.restore();
    });

    describe('#constructor', () => {

        it('should throw if factory not specified', () => {
            (() => {
                new Serializer(null, modelManager);
            }).should.throw(/"Factory" cannot be "null"./);
        });

        it('should throw if modelManager not specified', () => {
            (() => {
                new Serializer(factory, null);
            }).should.throw(/"ModelManager" cannot be "null"./);
        });

    });

    describe('#toJSON', () => {

        it('should throw if resource not a Resource', () => {
            (() => {
                serializer.toJSON([{}]);
            }).should.throw(/only accepts/);
        });

        it('should throw if the class declaration cannot be found', () => {
            let mockResource = sinon.createStubInstance(Resource);
            mockResource.getFullyQualifiedType.returns('org.acme.sample@1.0.0.NoSuchAsset');
            (() => {
                serializer.toJSON(mockResource);
            }).should.throw(TypeNotFoundException, /NoSuchAsset/);
        });

        it('should generate a JSON object and validate if the validate flag is set to true', () => {
            let resource = factory.newResource('org.acme.sample@1.0.0', 'SampleAsset', '1');
            resource.owner = factory.newRelationship('org.acme.sample@1.0.0', 'SampleParticipant', 'alice@email.com');
            resource.stringValue = 'the value';
            resource.doubleValue = 3.14;
            let json = serializer.toJSON(resource, {
                validate: true
            });
            json.should.deep.equal({
                $class: 'org.acme.sample@1.0.0.SampleAsset',
                $identifier: '1',
                assetId: '1',
                owner: 'resource:org.acme.sample@1.0.0.SampleParticipant#alice@email.com',
                stringValue: 'the value',
                doubleValue: 3.14
            });
        });

        it('should throw validation errors during JSON object generation if Double is NaN', () => {
            let resource = factory.newResource('org.acme.sample@1.0.0', 'SampleAsset', '1');
            resource.owner = factory.newRelationship('org.acme.sample@1.0.0', 'SampleParticipant', 'alice@email.com');
            resource.stringValue = 'the value';
            resource.doubleValue = NaN;
            (() => {
                serializer.toJSON(resource);
            }).should.throw(/Model violation in the "org.acme.sample@1.0.0.SampleAsset#1" instance. The field "doubleValue" has a value of "NaN"./);
        });

        it('should throw validation errors during JSON object generation if Double is Infinity', () => {
            let resource = factory.newResource('org.acme.sample@1.0.0', 'SampleAsset', '1');
            resource.owner = factory.newRelationship('org.acme.sample@1.0.0', 'SampleParticipant', 'alice@email.com');
            resource.stringValue = 'the value';
            resource.doubleValue = Infinity;
            (() => {
                serializer.toJSON(resource);
            }).should.throw(/Model violation in the "org.acme.sample@1.0.0.SampleAsset#1" instance. The field "doubleValue" has a value of "Infinity"./);
        });

        it('should throw validation errors during JSON object generation if Double is -Infinity', () => {
            let resource = factory.newResource('org.acme.sample@1.0.0', 'SampleAsset', '1');
            resource.owner = factory.newRelationship('org.acme.sample@1.0.0', 'SampleParticipant', 'alice@email.com');
            resource.stringValue = 'the value';
            resource.doubleValue = -Infinity;
            (() => {
                serializer.toJSON(resource);
            }).should.throw(/Model violation in the "org.acme.sample@1.0.0.SampleAsset#1" instance. The field "doubleValue" has a value of "-Infinity"./);
        });

        it('should throw validation errors during JSON object generation if the validate flag is not specified and errors are present', () => {
            let resource = factory.newResource('org.acme.sample@1.0.0', 'SampleAsset', '1');
            (() => {
                serializer.toJSON(resource);
            }).should.throw('The instance "org.acme.sample@1.0.0.SampleAsset#1" is missing the required field "owner".');
        });

        it('should throw validation errors during JSON object generation if the validate flag is set to true and errors are present', () => {
            let resource = factory.newResource('org.acme.sample@1.0.0', 'SampleAsset', '1');
            (() => {
                serializer.toJSON(resource, {
                    validate: true
                });
            }).should.throw('The instance "org.acme.sample@1.0.0.SampleAsset#1" is missing the required field "owner".');
        });

        it('should generate a JSON object if errors are present but the validate flag is set to false', () => {
            let resource = factory.newResource('org.acme.sample@1.0.0', 'SampleAsset', '1');
            let json = serializer.toJSON(resource, {
                validate: false
            });
            json.should.deep.equal({
                $class: 'org.acme.sample@1.0.0.SampleAsset',
                $identifier: '1',
                assetId: '1'
            });
        });

        it('should not validate during JSON object generation if the default options specifies the validate flag set to false', () => {
            serializer.setDefaultOptions({ validate: false });
            let resource = factory.newResource('org.acme.sample@1.0.0', 'SampleAsset', '1');
            let json = serializer.toJSON(resource);
            json.should.deep.equal({
                $class: 'org.acme.sample@1.0.0.SampleAsset',
                $identifier: '1',
                assetId: '1'
            });
        });

        it('should validate during JSON object generation if the default options specifies the validate flag set to false but the input options specify true', () => {
            serializer.setDefaultOptions({ validate: false });
            let resource = factory.newResource('org.acme.sample@1.0.0', 'SampleAsset', '1');
            (() => {
                serializer.toJSON(resource, {
                    validate: true
                });
            }).should.throw('The instance "org.acme.sample@1.0.0.SampleAsset#1" is missing the required field "owner".');
        });

        it('should generate a concept', () => {
            let address = factory.newConcept('org.acme.sample@1.0.0', 'Address');
            address.city = 'Winchester';
            address.country = 'UK';
            address.elevation = 3.14;
            address.postcode = 'SO21 2JN';
            const json = serializer.toJSON(address);
            json.should.deep.equal({
                $class: 'org.acme.sample@1.0.0.Address',
                country: 'UK',
                elevation: 3.14,
                city: 'Winchester',
                postcode: 'SO21 2JN',
                isPrivate: false,
                isResidential: true,
            });
        });

        it('should generate a field if an empty string is specififed', () => {
            let resource = factory.newResource('org.acme.sample@1.0.0', 'SampleAsset', '1');
            resource.owner = factory.newRelationship('org.acme.sample@1.0.0', 'SampleParticipant', 'alice@email.com');
            resource.stringValue = '';
            resource.doubleValue = 3.14;
            let json = serializer.toJSON(resource, {
                validate: true
            });
            json.should.deep.equal({
                $class: 'org.acme.sample@1.0.0.SampleAsset',
                $identifier: '1',
                assetId: '1',
                owner: 'resource:org.acme.sample@1.0.0.SampleParticipant#alice@email.com',
                stringValue: '',
                doubleValue: 3.14
            });
        });
    });

    describe('#fromJSON', () => {

        it('should throw if object is not a class', () => {
            let serializer = new Serializer(factory, modelManager);
            (() => {
                serializer.fromJSON({});
            }).should.throw(/Does not contain a \$class type identifier/);
        });

        it('should throw if the class declaration cannot be found', () => {
            let mockResource = sinon.createStubInstance(Resource);
            mockResource.$class = 'org.acme.sample@1.0.0.NoSuchAsset';
            let serializer = new Serializer(factory, modelManager);
            (() => {
                serializer.fromJSON(mockResource);
            }).should.throw(TypeNotFoundException, /NoSuchAsset/);
        });

        it('should deserialize a valid asset', () => {
            let json = {
                $class: 'org.acme.sample@1.0.0.SampleAsset',
                assetId: '1',
                owner: 'resource:org.acme.sample@1.0.0.SampleParticipant#alice@email.com',
                stringValue: 'the value',
                doubleValue: 3.14
            };
            let resource = serializer.fromJSON(json);
            resource.should.be.an.instanceOf(Resource);
            resource.assetId.should.equal('1');
            resource.$identifier.should.equal('1');
            resource.owner.should.be.an.instanceOf(Relationship);
            resource.stringValue.should.equal('the value');
            resource.doubleValue.should.equal(3.14);
        });

        it('should deserialize a valid transaction', () => {
            let json = {
                $class: 'org.acme.sample@1.0.0.SampleTransaction',
                transactionId: '111',
                asset: 'resource:org.acme.sample@1.0.0.SampleAsset#1',
                newValue: 'the value'
            };
            let resource = serializer.fromJSON(json);
            resource.should.be.an.instanceOf(Resource);
            resource.transactionId.should.exist;
            resource.$timestamp.should.exist;
            resource.asset.should.be.an.instanceOf(Relationship);
            resource.newValue.should.equal('the value');
        });

        it('should deserialize a valid event', () => {
            let json = {
                $class: 'org.acme.sample@1.0.0.SampleEvent',
                eventId: '111',
                asset: 'resource:org.acme.sample@1.0.0.SampleAsset#1',
                newValue: 'the value'
            };
            let resource = serializer.fromJSON(json);
            resource.$timestamp.should.exist;
            resource.should.be.an.instanceOf(Resource);
            resource.eventId.should.exist;
            resource.asset.should.be.an.instanceOf(Relationship);
            resource.newValue.should.equal('the value');
        });

        it('should deserialize a valid concept', () => {
            let json = {
                $class: 'org.acme.sample@1.0.0.Address',
                city: 'Winchester',
                country: 'UK',
                elevation: 3.14,
                postcode: 'SO21 2JN',
            };
            let resource = serializer.fromJSON(json);
            resource.should.be.an.instanceOf(Resource);
            resource.city.should.equal('Winchester');
            resource.country.should.equal('UK');
            resource.elevation.should.equal(3.14);
            resource.postcode.should.equal('SO21 2JN');
        });


        it('should throw validation errors if the validate flag is not specified', () => {
            let json = {
                $class: 'org.acme.sample@1.0.0.SampleAsset',
                assetId: '1',
                owner: 'resource:org.acme.sample@1.0.0.SampleParticipant#alice@email.com'
            };
            (() => {
                serializer.fromJSON(json);
            }).should.throw('The instance "org.acme.sample@1.0.0.SampleAsset#1" is missing the required field "stringValue".');
        });

        it('should throw validation errors if the validate flag is set to true', () => {
            let json = {
                $class: 'org.acme.sample@1.0.0.SampleAsset',
                assetId: '1',
                owner: 'resource:org.acme.sample@1.0.0.SampleParticipant#alice@email.com'
            };
            (() => {
                serializer.fromJSON(json, { validate: true });
            }).should.throw('The instance "org.acme.sample@1.0.0.SampleAsset#1" is missing the required field "stringValue".');
        });

        it('should not validate if the validate flag is set to false', () => {
            let json = {
                $class: 'org.acme.sample@1.0.0.SampleAsset',
                assetId: '1',
                owner: 'resource:org.acme.sample@1.0.0.SampleParticipant#alice@email.com'
            };
            let resource = serializer.fromJSON(json, { validate: false });
            resource.should.be.an.instanceOf(Resource);
            resource.assetId.should.equal('1');
            resource.$identifier.should.equal('1');
            resource.owner.should.be.an.instanceOf(Relationship);
            should.equal(resource.stringValue, undefined);
        });

        it('should not validate if the default options specifies the validate flag set to false', () => {
            serializer.setDefaultOptions({ validate: false });
            let json = {
                $class: 'org.acme.sample@1.0.0.SampleAsset',
                assetId: '1',
                owner: 'resource:org.acme.sample@1.0.0.SampleParticipant#alice@email.com'
            };
            let resource = serializer.fromJSON(json);
            resource.should.be.an.instanceOf(Resource);
            resource.assetId.should.equal('1');
            resource.$identifier.should.equal('1');
            resource.owner.should.be.an.instanceOf(Relationship);
            should.equal(resource.stringValue, undefined);
        });

        it('should validate if the default options specifies the validate flag set to false but the input options specify true', () => {
            serializer.setDefaultOptions({ validate: false });
            let json = {
                $class: 'org.acme.sample@1.0.0.SampleAsset',
                assetId: '1',
                owner: 'resource:org.acme.sample@1.0.0.SampleParticipant#alice@email.com'
            };
            (() => {
                serializer.fromJSON(json, { validate: true });
            }).should.throw('The instance "org.acme.sample@1.0.0.SampleAsset#1" is missing the required field "stringValue".');
        });

        it('should error on unexpected properties', () => {
            const json = {
                $class: 'org.acme.sample@1.0.0.SampleParticipant',
                participantId: 'alphablock',
                firstName: 'Block',
                lastName: 'Norris',
                WRONG: 'blah'
            };
            (() => serializer.fromJSON(json))
                .should.throw(/WRONG/);
        });

        it('should error on unexpected properties that start with $', () => {
            const json = {
                $class: 'org.acme.sample@1.0.0.SampleParticipant',
                participantId: 'alphablock',
                firstName: 'Block',
                lastName: 'Norris',
                $WRONG: 'blah',
            };
            (() =>
                serializer.fromJSON(json)
            ).should.throw(/Unexpected properties for type org.acme.sample@1.0.0.SampleParticipant: \$WRONG/);
        });

        it('should error on unexpected properties that start with reserved keywords', () => {
            const json = {
                $class: 'org.acme.sample@1.0.0.SampleParticipant',
                participantId: 'alphablock',
                firstName: 'Block',
                lastName: 'Norris',
                $validator: 'blah',
            };
            (() =>
                serializer.fromJSON(json)
            ).should.throw(/Unexpected reserved properties for type org.acme.sample@1.0.0.SampleParticipant: \$validator/);
        });

        it('should error on unexpected $timestamp property when the model doesn\'t require them', () => {
            const json = {
                $class: 'org.acme.sample@1.0.0.Address',
                country: 'UK',
                elevation: 3.14,
                city: 'Winchester',
                postcode: 'SO21 2JN',
                $timestamp: 'now',
            };
            (() =>
                serializer.fromJSON(json)
            ).should.throw(/Unexpected property for type org.acme.sample@1.0.0.Address: \$timestamp/);
        });

        it('should not error on unexpected $identifier property when the model doesn\'t require them', () => {
            const json = {
                $class: 'org.acme.sample@1.0.0.SampleEvent',
                eventId: '111',
                asset: 'resource:org.acme.sample@1.0.0.SampleAsset#1',
                newValue: 'the value',
                $timestamp: '2022-11-28T01:02:03.987Z',
                $identifier: '111',
            };
            const result = serializer.fromJSON(json);
            result.should.be.an.instanceOf(Resource);
        });

        it('should not error when shadowed $identifier does not match explicit identifier value', () => {
            const json = {
                $class: 'org.acme.sample@1.0.0.SampleEvent',
                eventId: '111',
                asset: 'resource:org.acme.sample@1.0.0.SampleAsset#1',
                newValue: 'the value',
                $timestamp: '2022-11-28T01:02:03.987Z',
                $identifier: '222',
            };
            const result = serializer.fromJSON(json);
            result.should.be.an.instanceOf(Resource);
            result.$identifier = '111';
        });

        it('should not error on unexpected properties if their value is undefined', () => {
            const json = {
                $class: 'org.acme.sample@1.0.0.SampleParticipant',
                participantId: 'alphablock',
                firstName: 'Block',
                lastName: 'Norris',
                WRONG: undefined
            };
            const result = serializer.fromJSON(json);
            result.should.be.an.instanceOf(Resource);
        });

        it('should not error for boolean properties with default values without optional modifier', () => {
            serializer.setDefaultOptions({ validate: false });
            let json = {
                $class: 'org.acme.sample@1.0.0.Address',
                country: 'UK',
                elevation: 3.14,
                city: 'Winchester',
                postcode: 'SO21 2JN',
            };
            const result = serializer.fromJSON(json, { validate: true });
            result.should.be.an.instanceOf(Resource);
            const roundTrip = serializer.toJSON(result, { validate: true });
            roundTrip.isResidential.should.be.true;
            roundTrip.isPrivate.should.be.false;
        });

        const json = {
            $class : 'org.acme.sample@1.0.0.DateTimeTest',
        };

        const DEFAULT_EXPECTED_VALUE =  '2022-11-28T01:02:03.987Z';

        describe('legacy datetime formats', () => {

            // Test Structure
            // [TEST_STRING, DESCRIPTION, EXPECTED_VALUE, EXPLICIT_UTC_OFFSET]
            // For a comparison of formats see the visualization at https://ijmacd.github.io/rfc3339-iso8601/
            const dateTests = [
                // RFC 3339 & ISO 8601
                ['2022-11-28', 'YYYY-MM-DD', '2022-11-28T00:00:00.000Z'],
                ['2022-11-28', 'YYYY-MM-DD', '2022-11-28T00:00:00.000Z', 'Z'],
                ['2022-11-28', 'YYYY-MM-DD', '2022-11-28T00:00:00.000Z', 0],
                ['2022-11-28', 'YYYY-MM-DD', '2022-11-27T19:00:00.000-05:00', '-05:00'],
                ['2022-11-28T01:02:03Z', 'YYYY-MM-DDTHH:mm:ssZ', '2022-11-28T01:02:03.000Z'],
                ['2022-11-28T01:02:03Z', 'YYYY-MM-DDTHH:mm:ssZ', '2022-11-28T01:02:03.000Z', 'Z'],
                ['2022-11-28T01:02:03Z', 'YYYY-MM-DDTHH:mm:ssZ', '2022-11-28T01:02:03.000Z', 0],
                ['2022-11-28T01:02:03Z', 'YYYY-MM-DDTHH:mm:ssZ', '2022-11-27T20:02:03.000-05:00', '-05:00'],
                ['2022-11-28T01:02:03-05:00', 'YYYY-MM-DDTHH:mm:ss-HH:mm', '2022-11-28T01:02:03.000-05:00', '-05:00'],
                ['2022-11-28T01:02:03-08:00', 'YYYY-MM-DDTHH:mm:ss-HH:mm', '2022-11-28T09:02:03.000Z'],
                ['2022-11-28T01:02:03.9Z', 'YYYY-MM-DDTHH:mm:ss.SZ', '2022-11-28T01:02:03.900Z'],
                ['2022-11-28T01:02:03.98Z', 'YYYY-MM-DDTHH:mm:ss.SSZ', '2022-11-28T01:02:03.980Z'],
                ['2022-11-28T01:02:03.987Z', 'YYYY-MM-DDTHH:mm:ss.SSSZ'],
                ['2022-11-28T01:02:03+08:00', 'YYYY-MM-DDTHH:mm:ss+HH:mm', '2022-11-27T17:02:03.000Z'],
                ['2022-11-28T01:02:03.987+08:00', 'YYYY-MM-DDTHH:mm:ss.SSS+HH:mm', '2022-11-27T17:02:03.987Z'],
                ['2022-11-28T01:02:03.98765+08:00', 'YYYY-MM-DDTHH:mm:ss.SSSSSS+HH:mm', '2022-11-27T17:02:03.987Z'],
                ['2022-11-28T01:02:03-08:00', 'YYYY-MM-DDTHH:mm:ss-HH:mm', '2022-11-28T09:02:03.000Z'],
                ['2022-11-28T01:02:03.987-08:00', 'YYYY-MM-DDTHH:mm:ss.SSS-HH:mm', '2022-11-28T09:02:03.987Z'],
                ['2022-11-28T01:02:03.98765-08:00', 'YYYY-MM-DDTHH:mm:ss.SSSSSS-HH:mm', '2022-11-28T09:02:03.987Z'],

                // Tests below this line are accepted but fall outside the specification for Concerto
                // Future failures of these tests are not considered breaking changes.

                // Truncated nanoseconds
                ['2022-11-28T01:02:03.98765Z', 'YYYY-MM-DDTHH:mm:ss.SSSSSS'],

                // RFC 3339 && HTML Living Standard
                ['2022-11-28 01:02:03.987Z', 'YYYY-MM-DD HH:mm:ss.SSSZ'],

                // RFC 3339
                ['2022-11-28t01:02:03.987Z', 'Lowercase t'],
                ['2022-11-28T01:02:03.987z', 'Lowercase z'],

                // ISO 8601
                ['2022', 'YYYY', '2022-01-01T00:00:00.000Z'],
                ['2022', 'YYYY', '2022-01-01T00:00:00.000Z', 0],
                ['+002022-11-28', '+YYYYYY-MM-DD', '2022-11-28T00:00:00.000Z'],
                ['+002022-11-28', '+YYYYYY-MM-DD', '2022-11-28T00:00:00.000Z', 0],

                // ISO 8601 & HTML Living Standard
                ['2022-11-28T01:02:03', 'YYYY-MM-DDTHH:mm:ss', '2022-11-28T01:02:03.000Z'],
                ['2022-11-28T01:02:03', 'YYYY-MM-DDTHH:mm:ss', '2022-11-28T01:02:03.000Z', 'Z'],
                ['2022-11-28T01:02:03', 'YYYY-MM-DDTHH:mm:ss', '2022-11-28T01:02:03.000Z', 0],
                ['2022-11-28T01:02:03', 'YYYY-MM-DDTHH:mm:ss', '2022-11-27T20:02:03.000-05:00', '-05:00'],
                ['2022-11-28T01:02:03.987', 'YYYY-MM-DDTHH:mm:ss.SSS'],
                ['2022-11-28T01:02:03.987', 'YYYY-MM-DDTHH:mm:ss.SSS', DEFAULT_EXPECTED_VALUE, 0],
                ['2022-11-28T01:02:03.987', 'YYYY-MM-DDTHH:mm:ss.SSS', '2022-11-27T20:02:03.987-05:00' ,'-05:00'],
                ['2022-11', 'YYYY-MM', '2022-11-01T00:00:00.000Z'],
                ['2022-11', 'YYYY-MM', '2022-10-31T19:00:00.000-05:00', '-05:00'],

                // HTML Living Standard
                ['2022-11-28 01:02:03.987', 'No separator, no offset information'],
                ['2022-11-28 01:02:03.987', 'No separator, no offset information', '2022-11-27T20:02:03.987-05:00', '-05:00'],
                ['--11-28', '--MM-DD', '2001-11-28T00:00:00.000Z'],
                ['11-28', 'MM-DD', '2001-11-28T00:00:00.000Z'],
            ];
            dateTests.forEach(([dateValue, message, expected, utcOffset]) => {
                it(`should accept date-time values with the format '${message}' and offset '${utcOffset}'`, () => {
                    json.date = dateValue;
                    const options = utcOffset !== undefined ? { utcOffset, strictQualifiedDateTimes: false } : { strictQualifiedDateTimes: false };
                    const result = serializer.toJSON(serializer.fromJSON(json, options), options);
                    result.date.should.equal(expected || DEFAULT_EXPECTED_VALUE);
                });
            });

            const negativeDateTests =[
                // ISO 8601
                ['2022‐11‐28T01:02:03.987Z', 'U+2010 HYPHEN'],
                ['2022−11−28T01:02:03.987Z', 'U+2212 MINUS'],
                ['2022-11-28T11,7', 'YYYY-MM-DDTHH,1h'],
                ['2022-W48', 'YYYY-Ww'],
                ['2022-W48-1', 'YYYY-Ww-z'],
                ['20', 'YYY'],
                ['+0020221128T115723Z', '+YYYYYYMMDDTHHMMSSZ'],

                // RFC 3339
                ['2022-11-28_01:02:03.987Z', 'Underscore separator'],
            ];

            negativeDateTests.forEach(([dateValue, message, utcOffset = 0]) => {
                it(`should not accept invalid dates or dateTime values, ${message}`, () => {
                    json.date = dateValue;
                    (() => {
                        const options = { utcOffset, strictQualifiedDateTimes: false };
                        serializer.toJSON(serializer.fromJSON(json, options), options);
                    }).should.throw('Expected value at path `$.date` to be of type `DateTime`');
                });
            });
        });

        describe('strict datetime format, strictQualifiedDateTimes parameter', () => {
            // Test Structure
            // [TEST_STRING, DESCRIPTION, EXPECTED_VALUE, EXPLICIT_UTC_OFFSET]
            const dateTests = [
                // RFC 3339 & ISO 8601
                ['2022-11-28T01:02:03Z', 'YYYY-MM-DDTHH:mm:ssZ', '2022-11-28T01:02:03.000Z'],
                ['2022-11-28T01:02:03Z', 'YYYY-MM-DDTHH:mm:ssZ', '2022-11-28T01:02:03.000Z', 'Z'],
                ['2022-11-28T01:02:03Z', 'YYYY-MM-DDTHH:mm:ssZ', '2022-11-28T01:02:03.000Z', 0],
                ['2022-11-28T01:02:03Z', 'YYYY-MM-DDTHH:mm:ssZ', '2022-11-27T20:02:03.000-05:00', '-05:00'],
                ['2022-11-28T01:02:03-05:00', 'YYYY-MM-DDTHH:mm:ss-HH:mm', '2022-11-28T01:02:03.000-05:00', '-05:00'],
                ['2022-11-28T01:02:03-08:00', 'YYYY-MM-DDTHH:mm:ss-HH:mm', '2022-11-28T09:02:03.000Z'],
                ['2022-11-28T01:02:03.9Z', 'YYYY-MM-DDTHH:mm:ss.SZ', '2022-11-28T01:02:03.900Z'],
                ['2022-11-28T01:02:03.98Z', 'YYYY-MM-DDTHH:mm:ss.SSZ', '2022-11-28T01:02:03.980Z'],
                ['2022-11-28T01:02:03.987Z', 'YYYY-MM-DDTHH:mm:ss.SSSZ'],
                ['2022-11-28T01:02:03+08:00', 'YYYY-MM-DDTHH:mm:ss+HH:mm', '2022-11-27T17:02:03.000Z'],
                ['2022-11-28T01:02:03.987+08:00', 'YYYY-MM-DDTHH:mm:ss.SSS+HH:mm', '2022-11-27T17:02:03.987Z'],
                ['2022-11-28T01:02:03.98765+08:00', 'YYYY-MM-DDTHH:mm:ss.SSSSSS+HH:mm', '2022-11-27T17:02:03.987Z'],
                ['2022-11-28T01:02:03-08:00', 'YYYY-MM-DDTHH:mm:ss-HH:mm', '2022-11-28T09:02:03.000Z'],
                ['2022-11-28T01:02:03.987-08:00', 'YYYY-MM-DDTHH:mm:ss.SSS-HH:mm', '2022-11-28T09:02:03.987Z'],
                ['2022-11-28T01:02:03.98765-08:00', 'YYYY-MM-DDTHH:mm:ss.SSSSSS-HH:mm', '2022-11-28T09:02:03.987Z'],
                ['2022-11-28T01:02:03.98765Z', 'YYYY-MM-DDTHH:mm:ss.SSSSSS'],

            ];
            dateTests.forEach(([dateValue, message, expected, utcOffset]) => {
                it(`should accept date-time values with the format '${message}' and offset '${utcOffset}'`, () => {
                    json.date = dateValue;
                    const options = utcOffset !== undefined ? { utcOffset } : {};
                    options.strictQualifiedDateTimes = true;
                    const result = serializer.toJSON(serializer.fromJSON(json, options), options);
                    result.date.should.equal(expected || DEFAULT_EXPECTED_VALUE);
                });
            });

            const negativeDateTests =[
                // RFC 3339 & ISO 8601
                ['2022-11-28', 'YYYY-MM-DD'],
                ['2022-11-28', 'YYYY-MM-DD'],
                ['2022-11-28', 'YYYY-MM-DD'],
                ['2022-11-28', 'YYYY-MM-DD'],

                // RFC 3339 && HTML Living Standard
                ['2022-11-28 01:02:03.987Z', 'YYYY-MM-DD HH:mm:ss.SSSZ'],

                // RFC 3339
                ['2022-11-28t01:02:03.987Z', 'Lowercase t'],
                ['2022-11-28T01:02:03.987z', 'Lowercase z'],
                ['2022-11-28_01:02:03.987Z', 'Underscore separator'],

                // ISO 8601
                ['2022', 'YYYY'],
                ['2022', 'YYYY'],
                ['+002022-11-28', '+YYYYYY-MM-DD'],
                ['+002022-11-28', '+YYYYYY-MM-DD'],
                ['2022‐11‐28T01:02:03.987Z', 'U+2010 HYPHEN'],
                ['2022−11−28T01:02:03.987Z', 'U+2212 MINUS'],
                ['2022-11-28T11,7', 'YYYY-MM-DDTHH,1h'],
                ['2022-W48', 'YYYY-Ww'],
                ['2022-W48-1', 'YYYY-Ww-z'],
                ['20', 'YYY'],
                ['+0020221128T115723Z', '+YYYYYYMMDDTHHMMSSZ'],

                // ISO 8601 & HTML Living Standard
                ['2022-11-28T01:02:03', 'YYYY-MM-DDTHH:mm:ss'],
                ['2022-11-28T01:02:03', 'YYYY-MM-DDTHH:mm:ss'],
                ['2022-11-28T01:02:03', 'YYYY-MM-DDTHH:mm:ss'],
                ['2022-11-28T01:02:03', 'YYYY-MM-DDTHH:mm:ss'],
                ['2022-11-28T01:02:03.987', 'YYYY-MM-DDTHH:mm:ss.SSS'],
                ['2022-11-28T01:02:03.987', 'YYYY-MM-DDTHH:mm:ss.SSS'],
                ['2022-11-28T01:02:03.987', 'YYYY-MM-DDTHH:mm:ss.SSS'],
                ['2022-11', 'YYYY-MM'],
                ['2022-11', 'YYYY-MM'],

                // HTML Living Standard
                ['2022-11-28 01:02:03.987', 'No separator, no offset information'],
                ['2022-11-28 01:02:03.987', 'No separator, no offset information'],
                ['--11-28', '--MM-DD'],
                ['11-28', 'MM-DD'],

                // Other
                ['2022-11-28T01:02:03.987-08', 'YYYY-MM-DDTHH:mm:ss.SSS-HH'],
                ['2024-02-30T00:00:00Z', 'Impossible date Feb 30'],
                ['2023-02-29T00:00:00Z', 'Impossible date non-leap Feb 29'],
                ['2024-01-01T24:00:00Z', 'Hour 24:00'],
                ['2024-04-31T00:00:00Z', 'Impossible date April 31'],

            ];

            negativeDateTests.forEach(([dateValue, message, utcOffset = 0]) => {
                it(`should not accept invalid dates or dateTime values, ${message}`, () => {
                    json.date = dateValue;
                    (() => {
                        const options = { utcOffset, strictQualifiedDateTimes: true };
                        serializer.toJSON(serializer.fromJSON(json, options), options);
                    }).should.throw('Expected value at path `$.date` to be of type `DateTime`');
                });
            });
        });

        describe('default fromJSON datetime strictness', () => {
            it('should reject date-only strings by default', () => {
                json.date = '2024-05-01';
                (() => {
                    serializer.fromJSON(json);
                }).should.throw(ValidationException, /format YYYY-MM-DDTHH:mm:ss\[Z\]/);
            });

            it('should reject impossible dates by default', () => {
                json.date = '2024-02-30T00:00:00Z';
                (() => {
                    serializer.fromJSON(json);
                }).should.throw(ValidationException, /is not a valid date-time/);
            });
        });
    });

    describe('__proto__ property handling', () => {
        let protoModelManager;
        let protoFactory;
        let protoSerializer;
        const protoKey = '__proto__';

        beforeEach(() => {
            protoModelManager = new ModelManager();
            protoModelManager.addCTOModel(`namespace org.example.proto@1.0.0

            concept Payload {
                o String __proto__ optional
                o String normalField optional
            }

            concept RequiredPayload {
                o String __proto__
            }

            concept NumericPayload {
                o Integer __proto__
            }

            concept DefaultPayload {
                o String __proto__ default="def-val"
            }

            concept Nested {
                o String inner
            }

            concept ObjectPayload {
                o Nested __proto__ optional
            }

            concept ArrayPayload {
                o String[] __proto__ optional
            }

            asset IdentifiedPayload identified by __proto__ {
                o String __proto__
                o String label optional
            }

            concept HolderWithIdentified {
                o IdentifiedPayload item optional
                --> IdentifiedPayload ref optional
            }

            map ProtoMap {
                o String
                o String
            }

            concept MapHolder {
                o ProtoMap dict
            }`, 'proto.cto');
            protoFactory = new Factory(protoModelManager);
            protoSerializer = new Serializer(protoFactory, protoModelManager);
        });

        it('should preserve String __proto__ across deserialization, serialization, and JSON round-trip', () => {
            const input = JSON.parse('{"$class":"org.example.proto@1.0.0.Payload","__proto__":"preserved-value","normalField":"ok"}');
            const resource = protoSerializer.fromJSON(input);

            Object.getPrototypeOf(resource).should.equal(Object.getPrototypeOf(protoFactory.newConcept('org.example.proto@1.0.0', 'Payload')));
            Object.prototype.hasOwnProperty.call(resource, protoKey).should.equal(true);
            resource[protoKey].should.equal('preserved-value');
            resource.normalField.should.equal('ok');

            const serialized = protoSerializer.toJSON(resource);
            Object.getPrototypeOf(serialized).should.equal(Object.prototype);
            Object.prototype.hasOwnProperty.call(serialized, protoKey).should.equal(true);
            serialized[protoKey].should.equal('preserved-value');
            serialized.normalField.should.equal('ok');

            const jsonString = JSON.stringify(serialized);
            const reparsed = JSON.parse(jsonString);
            Object.prototype.hasOwnProperty.call(reparsed, protoKey).should.equal(true);
            reparsed[protoKey].should.equal('preserved-value');

            const rehydrated = protoSerializer.fromJSON(reparsed);
            Object.prototype.hasOwnProperty.call(rehydrated, protoKey).should.equal(true);
            rehydrated[protoKey].should.equal('preserved-value');

            rehydrated.setPropertyValue(protoKey, 'updated-value');
            rehydrated[protoKey].should.equal('updated-value');
            (() => {
                rehydrated.setPropertyValue(protoKey, 123);
            }).should.throw(ValidationException);

            const numInput = JSON.parse('{"$class":"org.example.proto@1.0.0.NumericPayload","__proto__":42}');
            const numRes = protoSerializer.fromJSON(numInput);
            Object.prototype.hasOwnProperty.call(numRes, protoKey).should.equal(true);
            numRes[protoKey].should.equal(42);
            const numSer = protoSerializer.toJSON(numRes);
            Object.prototype.hasOwnProperty.call(numSer, protoKey).should.equal(true);
            numSer[protoKey].should.equal(42);
        });

        it('should preserve object-valued __proto__ without mutating prototype of resource or serialized JSON', () => {
            const input = JSON.parse('{"$class":"org.example.proto@1.0.0.ObjectPayload","__proto__":{"$class":"org.example.proto@1.0.0.Nested","inner":"abc"}}');
            const resource = protoSerializer.fromJSON(input);
            const expectedProto = Object.getPrototypeOf(protoFactory.newConcept('org.example.proto@1.0.0', 'ObjectPayload'));

            Object.getPrototypeOf(resource).should.equal(expectedProto);
            Object.prototype.hasOwnProperty.call(resource, protoKey).should.equal(true);
            should.equal(resource.inner, undefined);
            resource[protoKey].inner.should.equal('abc');

            const serialized = protoSerializer.toJSON(resource);
            Object.getPrototypeOf(serialized).should.equal(Object.prototype);
            Object.prototype.hasOwnProperty.call(serialized, protoKey).should.equal(true);
            serialized[protoKey].should.deep.equal({
                $class: 'org.example.proto@1.0.0.Nested',
                inner: 'abc',
            });

            const reparsed = JSON.parse(JSON.stringify(serialized));
            const rehydrated = protoSerializer.fromJSON(reparsed);
            rehydrated[protoKey].inner.should.equal('abc');
            Object.getPrototypeOf(rehydrated).should.equal(expectedProto);
        });

        it('should handle omitted optional __proto__ and reject missing required or undeclared __proto__', () => {
            const optionalResource = protoSerializer.fromJSON({ $class: 'org.example.proto@1.0.0.Payload' });
            Object.prototype.hasOwnProperty.call(optionalResource, protoKey).should.equal(false);
            const optionalSerialized = protoSerializer.toJSON(optionalResource);
            Object.prototype.hasOwnProperty.call(optionalSerialized, protoKey).should.equal(false);
            optionalSerialized.should.deep.equal({ $class: 'org.example.proto@1.0.0.Payload' });

            (() => {
                protoSerializer.fromJSON({ $class: 'org.example.proto@1.0.0.RequiredPayload' });
            }).should.throw(ValidationException, /missing the required field "__proto__"/);

            (() => {
                const undeclaredInput = JSON.parse('{"$class":"org.example.proto@1.0.0.Nested","inner":"ok","__proto__":"evil"}');
                protoSerializer.fromJSON(undeclaredInput);
            }).should.throw(ValidationException, /Unexpected properties/);
        });

        it('should support default values for __proto__', () => {
            const resource = protoFactory.newConcept('org.example.proto@1.0.0', 'DefaultPayload');
            Object.prototype.hasOwnProperty.call(resource, protoKey).should.equal(true);
            resource[protoKey].should.equal('def-val');

            const serialized = protoSerializer.toJSON(resource);
            Object.prototype.hasOwnProperty.call(serialized, protoKey).should.equal(true);
            serialized[protoKey].should.equal('def-val');
        });

        it('should generate sample and empty instances with __proto__ fields safely', () => {
            const sample = protoFactory.newConcept('org.example.proto@1.0.0', 'RequiredPayload', undefined, { generate: 'sample' });
            Object.prototype.hasOwnProperty.call(sample, protoKey).should.equal(true);
            sample[protoKey].should.be.a('string');
            const serializedSample = protoSerializer.toJSON(sample);
            Object.prototype.hasOwnProperty.call(serializedSample, protoKey).should.equal(true);
            serializedSample[protoKey].should.equal(sample[protoKey]);

            const sampleObj = protoFactory.newConcept('org.example.proto@1.0.0', 'ObjectPayload', undefined, {
                generate: 'sample',
                includeOptionalFields: true,
            });
            Object.prototype.hasOwnProperty.call(sampleObj, protoKey).should.equal(true);
            Object.getPrototypeOf(sampleObj).should.equal(Object.getPrototypeOf(protoFactory.newConcept('org.example.proto@1.0.0', 'ObjectPayload')));
            sampleObj[protoKey].inner.should.be.a('string');

            const empty = protoFactory.newConcept('org.example.proto@1.0.0', 'RequiredPayload', undefined, { generate: 'empty' });
            Object.prototype.hasOwnProperty.call(empty, protoKey).should.equal(true);
            empty[protoKey].should.equal('');
        });

        it('should support array __proto__ via addArrayValue on ValidatedResource and Resource', () => {
            const validated = protoFactory.newConcept('org.example.proto@1.0.0', 'ArrayPayload');
            validated.addArrayValue(protoKey, 'a');
            validated.addArrayValue(protoKey, 'b');
            Object.prototype.hasOwnProperty.call(validated, protoKey).should.equal(true);
            validated[protoKey].should.deep.equal(['a', 'b']);

            const serialized = protoSerializer.toJSON(validated);
            Object.prototype.hasOwnProperty.call(serialized, protoKey).should.equal(true);
            serialized[protoKey].should.deep.equal(['a', 'b']);

            const unvalidated = protoFactory.newConcept('org.example.proto@1.0.0', 'ArrayPayload', undefined, { disableValidation: true });
            unvalidated.addArrayValue(protoKey, 'x');
            unvalidated.addArrayValue(protoKey, 'y');
            unvalidated[protoKey].should.deep.equal(['x', 'y']);

            const reparsed = protoSerializer.fromJSON(JSON.parse(JSON.stringify(serialized)));
            Object.prototype.hasOwnProperty.call(reparsed, protoKey).should.equal(true);
            reparsed[protoKey].should.deep.equal(['a', 'b']);
        });

        it('should support explicit identifier named __proto__', () => {
            const resource = protoFactory.newResource('org.example.proto@1.0.0', 'IdentifiedPayload', 'id-123');
            Object.prototype.hasOwnProperty.call(resource, protoKey).should.equal(true);
            resource.getIdentifier().should.equal('id-123');
            resource[protoKey].should.equal('id-123');

            const serialized = protoSerializer.toJSON(resource);
            Object.prototype.hasOwnProperty.call(serialized, protoKey).should.equal(true);
            serialized[protoKey].should.equal('id-123');

            const reparsed = JSON.parse(JSON.stringify(serialized));
            const rehydrated = protoSerializer.fromJSON(reparsed);
            rehydrated.getIdentifier().should.equal('id-123');
            rehydrated[protoKey].should.equal('id-123');

            (() => {
                protoSerializer.fromJSON({ $class: 'org.example.proto@1.0.0.IdentifiedPayload' });
            }).should.throw(/Invalid or missing identifier/);

            const nestedInput = JSON.parse('{"$class":"org.example.proto@1.0.0.HolderWithIdentified","item":{"$class":"org.example.proto@1.0.0.IdentifiedPayload","__proto__":"nested-id"},"ref":{"$class":"org.example.proto@1.0.0.IdentifiedPayload","__proto__":"rel-id"}}');
            const holder = protoSerializer.fromJSON(nestedInput, { acceptResourcesForRelationships: true, validate: false });
            holder.item.getIdentifier().should.equal('nested-id');
            holder.ref.getIdentifier().should.equal('rel-id');

            (() => {
                const missingNestedId = JSON.parse('{"$class":"org.example.proto@1.0.0.HolderWithIdentified","item":{"$class":"org.example.proto@1.0.0.IdentifiedPayload"}}');
                protoSerializer.fromJSON(missingNestedId);
            }).should.throw(/Invalid or missing identifier/);

            (() => {
                const missingRelId = JSON.parse('{"$class":"org.example.proto@1.0.0.HolderWithIdentified","ref":{"$class":"org.example.proto@1.0.0.IdentifiedPayload"}}');
                protoSerializer.fromJSON(missingRelId, { acceptResourcesForRelationships: true });
            }).should.throw(/Invalid or missing identifier/);
        });

        it('should preserve __proto__ keys inside Map properties', () => {
            const input = JSON.parse('{"$class":"org.example.proto@1.0.0.MapHolder","dict":{"__proto__":"map-val"}}');
            const resource = protoSerializer.fromJSON(input);
            resource.dict.get(protoKey).should.equal('map-val');

            const serialized = protoSerializer.toJSON(resource);
            Object.getPrototypeOf(serialized.dict).should.equal(Object.prototype);
            Object.prototype.hasOwnProperty.call(serialized.dict, protoKey).should.equal(true);
            serialized.dict[protoKey].should.equal('map-val');
        });
    });

});
