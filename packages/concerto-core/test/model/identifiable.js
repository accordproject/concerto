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

const { ModelManager } = require('../../src/modelmanager');
const { Identifiable } = require('../../src/model/identifiable');
const sinon = require('sinon');
const chai = require('chai');
chai.should();
chai.use(require('chai-things'));
const Util = require('../composer/composermodelutility');

describe('Identifiable', function () {

    let modelManager;
    let classDecl;
    before(function () {
        modelManager = new ModelManager();
        Util.addComposerModel(modelManager);
        modelManager.addCTOModel(`namespace com.composer@1.0.0
        participant Farmer identified by farmerId {
            o String farmerId
        }`);
        classDecl = modelManager.getType('com.composer@1.0.0.Farmer');
    });

    beforeEach(function () {
    });

    afterEach(function () {
    });

    describe('#toString', function() {
        it('should be able to call toString', function () {
            const id = new Identifiable(modelManager, classDecl, 'com.composer@1.0.0', 'Farmer', '123' );
            id.toString().should.equal('Identifiable {id=com.composer@1.0.0.Farmer#123}');
        });
    });

    describe('#setIdentifier', () => {
        it('should be able to set identifier', function () {
            let id = new Identifiable(modelManager, modelManager.getType('com.composer@1.0.0.Farmer'), 'com.composer@1.0.0', 'Farmer', '123' );
            id.setIdentifier('321');
            id.getIdentifier().should.equal('321');
        });

        it('should preserve explicit identifier named __proto__ without altering prototype', function () {
            modelManager.addCTOModel(`namespace com.composer.proto@1.0.0
            asset ProtoAsset identified by __proto__ {
                o String __proto__
            }`);
            const protoDecl = modelManager.getType('com.composer.proto@1.0.0.ProtoAsset');
            const protoKey = '__proto__';
            const id = new Identifiable(modelManager, protoDecl, 'com.composer.proto@1.0.0', 'ProtoAsset', 'init-id');
            const originalProto = Object.getPrototypeOf(id);

            Object.prototype.hasOwnProperty.call(id, protoKey).should.be.true;
            id.getIdentifier().should.equal('init-id');
            id[protoKey].should.equal('init-id');
            Object.getPrototypeOf(id).should.equal(originalProto);

            id.setIdentifier('updated-id');
            id.getIdentifier().should.equal('updated-id');
            id[protoKey].should.equal('updated-id');
            Object.getPrototypeOf(id).should.equal(originalProto);
        });
    });

    describe('#accept', () => {
        it('should be able to accept visitor', function () {
            const id = new Identifiable(modelManager, classDecl, 'com.composer@1.0.0', 'Farmer', '123' );
            const visitor = {visit: function(obj,parameters){}};
            const spy = sinon.spy(visitor, 'visit');
            id.accept(visitor, {});
            spy.calledOnce.should.be.true;
        });
    });

    describe('#toJSON', () => {
        it('should throw is toJSON is called', function () {
            const id = new Identifiable(modelManager, classDecl, 'com.composer@1.0.0', 'Farmer', '123' );
            (function () {
                id.toJSON();
            }).should.throw(/Use Serializer.toJSON to convert resource instances to JSON objects./);
        });
    });

    describe('#isRelationship', () => {
        it('should be false', () => {
            const id = new Identifiable(modelManager, classDecl, 'com.composer@1.0.0', 'Farmer', '123' );
            id.isRelationship().should.be.false;
        });
    });

    describe('#isResource', () => {
        it('should be false', () => {
            const id = new Identifiable(modelManager, classDecl, 'com.composer@1.0.0', 'Farmer', '123' );
            id.isResource().should.be.false;
        });
    });
});
