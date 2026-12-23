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
const XRegExp = require('xregexp');

const FileDownloader = require('@accordproject/concerto-util').FileDownloader;
const { MetaModelNamespace } = require('@accordproject/concerto-metamodel');
const { AssetDeclaration } = require('../src/introspect/assetdeclaration');
const { ConceptDeclaration } = require('../src/introspect/conceptdeclaration');
const { DecoratorFactory } = require('../src/introspect/decoratorfactory');
const { EnumDeclaration } = require('../src/introspect/enumdeclaration');
const { MapDeclaration } = require('../src/introspect/mapdeclaration');
const { EventDeclaration } = require('../src/introspect/eventdeclaration');
const { Factory } = require('../src/factory');
const { ModelFile } = require('../src/introspect/modelfile');
const { ModelManager } = require('../src/modelmanager');
const { ParticipantDeclaration } = require('../src/introspect/participantdeclaration');
const { Serializer } = require('../src/serializer');
const { TypeNotFoundException } = require('../src/typenotfoundexception');
const Util = require('./composer/composermodelutility');
const COMPOSER_MODEL = require('./composer/composermodel');
const ParserUtil = require('./introspect/parserutility');

const chai = require('chai');
const should = chai.should();
chai.use(require('chai-things'));
chai.use(require('chai-as-promised'));
const sinon = require('sinon');
const tmp = require('tmp-promise');
const { BaseModelManager } = require('../src/basemodelmanager');

describe('ModelManager', () => {

    let modelBase = fs.readFileSync('./test/data/model/model-base.cto', 'utf8');
    let farm2fork = fs.readFileSync('./test/data/model/farm2fork.cto', 'utf8');
    let composerModel = fs.readFileSync('./test/data/model/composer.cto', 'utf8');
    let invalidModel = fs.readFileSync('./test/data/model/invalid.cto', 'utf8');
    let invalidModel2 = fs.readFileSync('./test/data/model/invalid2.cto', 'utf8');
    let concertoModel = fs.readFileSync('./test/data/model/concerto.cto', 'utf8');
    let modelManager;
    let sandbox;

    beforeEach(() => {
        sandbox = sinon.createSandbox();
        modelManager = new ModelManager();
        Util.addComposerModel(modelManager);
    });

    afterEach(() => {
        sandbox.restore();
    });

    describe('#isModelManager', () => {
        it('should return true', () => {
            modelManager.isModelManager().should.be.true;
        });
    });

    describe('#accept', () => {

        it('should call the visitor', () => {
            let visitor = {
                visit: sinon.stub()
            };
            modelManager.accept(visitor, ['some', 'args']);
            sinon.assert.calledOnce(visitor.visit);
            sinon.assert.calledWith(visitor.visit, modelManager, ['some', 'args']);
        });

    });

    describe('#validateModelFile', () => {

        it('should validate model files from strings', () => {
            modelBase.should.not.be.null;
            modelManager.validateModelFile(modelBase);
        });

        it('should validate model files from objects', () => {
            modelBase.should.not.be.null;
            modelManager.validateModelFile(modelBase, 'model-base.cto');
        });

        it('should fail validation of invalid model files from objects', () => {
            invalidModel.should.not.be.null;
            (() => {
                modelManager.validateModelFile(invalidModel);
            }).should.throw();
        });

        it('should fail and set end column to start column and end offset to start offset', () => {
            invalidModel2.should.not.be.null;
            try {
                modelManager.validateModelFile(invalidModel2);
            } catch (err) {
                err.getFileLocation().start.column.should.equal(err.getFileLocation().end.column);
                err.getFileLocation().start.offset.should.equal(err.getFileLocation().start.offset);
            }
        });

        it('should cope with object as modelfile', ()=>{
            let mockModelFile = sinon.createStubInstance(ModelFile);
            modelManager.validateModelFile(mockModelFile);
            sinon.assert.calledOnce(mockModelFile.validate);
        });
    });

    describe('#concerto namespace', () => {

        it('should contain Asset', () => {
            const fqn = 'concerto@1.0.0.Asset';
            const type = modelManager.getType(fqn);
            type.getFullyQualifiedName().should.equal(fqn);
        });

        it('should contain Participant', () => {
            const fqn = 'concerto@1.0.0.Participant';
            const type = modelManager.getType(fqn);
            type.getFullyQualifiedName().should.equal(fqn);
        });

        it('should contain Event', () => {
            const fqn = 'concerto@1.0.0.Event';
            const type = modelManager.getType(fqn);
            type.getFullyQualifiedName().should.equal(fqn);
        });

        it('should contain Transaction', () => {
            const fqn = 'concerto@1.0.0.Transaction';
            const type = modelManager.getType(fqn);
            type.getFullyQualifiedName().should.equal(fqn);
        });

        it('should contain Concept', () => {
            const fqn = 'concerto@1.0.0.Concept';
            const type = modelManager.getType(fqn);
            type.getFullyQualifiedName().should.equal(fqn);
        });
    });

    describe('#addCTOModel', () => {

        it('should add a model file from a string', () => {
            let res = modelManager.addCTOModel(modelBase);
            modelManager.getModelFile('org.acme.base@1.0.0').getNamespace().should.equal('org.acme.base@1.0.0');
            res.should.be.an.instanceOf(ModelFile);
        });

        it('should support associating a file name with a model file', () => {
            let res = modelManager.addCTOModel(modelBase, 'model-base.cto');
            modelManager.getModelFile('org.acme.base@1.0.0').getNamespace().should.equal('org.acme.base@1.0.0');
            modelManager.getModelFileByFileName('model-base.cto').getNamespace().should.equal('org.acme.base@1.0.0');
            res.should.be.an.instanceOf(ModelFile);
            res.getName().should.equal('model-base.cto');
        });

        it('should add a model file from an object', () => {
            let mf1 = sinon.createStubInstance(ModelFile);
            mf1.getNamespace.returns('org.doge@1.0.0');
            mf1.getVersion.returns('1.0.0');
            mf1.isModelFile.returns(true);
            mf1.getAst.returns({$class: `${MetaModelNamespace}.Model`});
            let res = modelManager.addModelFile(mf1);
            sinon.assert.calledOnce(mf1.validate);
            modelManager.modelFiles['org.doge@1.0.0'].should.equal(mf1);
            res.should.equal(mf1);
        });

        it('should add a model file with parsing options', () => {
            const modelManagerWithOptions = new ModelManager({ skipLocationNodes: true });
            Util.addComposerModel(modelManagerWithOptions);

            modelManagerWithOptions.addCTOModel(`namespace org.acme@1.0.0
        concept Bar {
            o Foo foo
        }`, 'internal.cto', true);

            const ast = modelManagerWithOptions.modelFiles['org.acme@1.0.0'].ast;
            JSON.stringify(ast).should.not.contain('location');
        });

        it('should add a model file with alternative RegExp option', () => {
            XRegExp.install('astral');
            const regExp = XRegExp;
            const modelManagerWithOptions = new ModelManager({ regExp });
            Util.addComposerModel(modelManagerWithOptions);

            modelManagerWithOptions.addCTOModel(`namespace org.acme@1.0.0
        concept Bar {
            o String foo regex=/\\p{S}/
        }`, 'internal.cto', true);

            const bar = {
                $class : 'org.acme@1.0.0.Bar',
                foo : '😊'
            };

            const factory = new Factory(modelManagerWithOptions);
            const serializer = new Serializer(factory, modelManagerWithOptions);
            const object = serializer.fromJSON(bar, { utcOffset: 0 });
            return serializer.toJSON(object, { utcOffset: 0 });
        });

        it('should return error for duplicate namespaces for a string', () => {
            modelManager.addCTOModel(modelBase);
            let mf1 = sinon.createStubInstance(ModelFile);
            mf1.getNamespace.returns('org.acme.base@1.0.0');
            mf1.isModelFile.returns(true);
            (() => {
                modelManager.addCTOModel(modelBase);
            }).should.throw(/Namespace org.acme.base@1.0.0 is already declared/);
        });

        it('should return error for duplicate namespaces from an object', () => {
            modelManager.addCTOModel(modelBase);
            let mf1 = sinon.createStubInstance(ModelFile);
            mf1.getNamespace.returns('org.acme.base@1.0.0');
            mf1.getVersion.returns('1.0.0');
            mf1.isModelFile.returns(true);
            (() => {
                modelManager.addModelFile(mf1);
            }).should.throw(/Namespace org.acme.base@1.0.0 is already declared/);
        });

        it('should return error for duplicate namespaces from an model file with a filename', () => {
            modelManager.addCTOModel(modelBase);
            let mf1 = sinon.createStubInstance(ModelFile);
            mf1.getNamespace.returns('org.acme.base@1.0.0');
            mf1.getVersion.returns('1.0.0');
            mf1.isModelFile.returns(true);
            mf1.getName.returns('duplFile');
            (() => {
                modelManager.addModelFile(mf1);
            }).should.throw(/Namespace org.acme.base@1.0.0 specified in file duplFile is already declared/);
        });

        it('should return error for duplicate namespaces from an model file where original filename was provided', () => {
            modelManager.addCTOModel(modelBase, 'origFile');
            let mf1 = sinon.createStubInstance(ModelFile);
            mf1.getVersion.returns('1.0.0');
            mf1.getNamespace.returns('org.acme.base@1.0.0');
            mf1.isModelFile.returns(true);
            (() => {
                modelManager.addModelFile(mf1);
            }).should.throw(/Namespace org.acme.base@1.0.0 is already declared in file origFile/);
        });

        it('should return error for duplicate namespaces from an model file where original filename and new filename were provided', () => {
            modelManager.addCTOModel(modelBase, 'origFile');
            let mf1 = sinon.createStubInstance(ModelFile);
            mf1.getNamespace.returns('org.acme.base@1.0.0');
            mf1.getVersion.returns('1.0.0');
            mf1.isModelFile.returns(true);
            mf1.getName.returns('duplFile');
            (() => {
                modelManager.addModelFile(mf1);
            }).should.throw(/Namespace org.acme.base@1.0.0 specified in file duplFile is already declared in file origFile/);
        });

    });

    describe('canonical namespace versions', () => {
        it('should reject a non-canonical namespace version in ModelFile construction', () => {
            const ast = {
                $class: `${MetaModelNamespace}.Model`,
                namespace: 'org.acme@v1.0.0',
                undeclared: []
            };

            (() => new ModelFile(modelManager, ast)).should.throw(/Invalid namespace/);
        });

        it('should reject a namespace version with trailing whitespace in ModelFile construction', () => {
            const ast = {
                $class: `${MetaModelNamespace}.Model`,
                namespace: 'org.acme@1.0.0 ',
                undeclared: []
            };

            (() => new ModelFile(modelManager, ast)).should.throw(/Invalid namespace/);
        });
    });
    describe('#addModel', () => {
        it('should throw for a bad metamodel AST', () => {
            const basemodelmanager = new BaseModelManager({ metamodelValidation: true });
            const ast = {
                $class: `${MetaModelNamespace}.Model`,
                namespace: 'org.acme@1.0.0',
                undeclared: []
            };
            (() => {
                basemodelmanager.addModel(ast, undefined, 'origFile');
            }).should.throw('Unexpected properties for type concerto.metamodel@1.0.0.Model: undeclared');
        });


        it('should reject a non-canonical namespace version when adding a model', () => {
            const basemodelmanager = new BaseModelManager({ metamodelValidation: true });
            const ast = {
                $class: `${MetaModelNamespace}.Model`,
                namespace: 'org.acme@v1.0.0',
                undeclared: []
            };

            (() => {
                basemodelmanager.addModel(ast, undefined, 'origFile');
            }).should.throw(/Invalid namespace/);
        });
        it('should throw when using an unknown metamodel version', () => {
            const basemodelmanager = new BaseModelManager({ metamodelValidation: true });
            const ast = {
                $class: 'concerto.metamodel@99.0.0.Model',
                namespace: 'org.acme@1.0.0',
                undeclared: []
            };
            (() => {
                basemodelmanager.addModel(ast, undefined, 'origFile');
            }).should.throw('Model file version 99.0.0 does not match metamodel version 1.0.0');
        });
    });

    describe('#addModelFiles', () => {
        describe('metamodel validation consistency (#1763)', () => {
            /**
             * Creates a model file for metamodel validation tests.
             * @param {BaseModelManager} manager - The model manager
             * @param {string} namespace - The model namespace
             * @param {boolean} invalid - Whether to add an undeclared property
             * @returns {ModelFile} The model file
             */
            function createModel(manager, namespace, invalid = false) {
                const ast = {
                    $class: `${MetaModelNamespace}.Model`,
                    namespace,
                    imports: [],
                    declarations: []
                };

                if (invalid) {
                    ast.undeclared = [];
                }

                return new ModelFile(manager, ast);
            }

            it('accepts valid models with metamodel validation enabled', () => {
                const manager = new BaseModelManager({
                    metamodelValidation: true
                });
                const model = createModel(manager, 'org.batch.valid@1.0.0');

                manager.addModelFiles([model]);

                manager.getModelFile(model.getNamespace()).should.equal(model);
                should.not.exist(manager.getModelFile(MetaModelNamespace));
            });

            it('rejects invalid ASTs when metamodel validation is enabled', () => {
                const manager = new BaseModelManager({
                    metamodelValidation: true
                });
                const model = createModel(manager, 'org.batch.invalid@1.0.0', true);

                (() => manager.addModelFiles([model])).should.throw(
                    /Unexpected properties.*undeclared/
                );

                should.not.exist(manager.getModelFile(model.getNamespace()));
                should.not.exist(manager.getModelFile(MetaModelNamespace));
            });

            it('accepts invalid ASTs when metamodel validation is disabled', () => {
                const manager = new BaseModelManager({
                    metamodelValidation: false
                });
                const model = createModel(manager, 'org.batch.disabled@1.0.0', true);

                manager.addModelFiles([model]);

                manager.getModelFile(model.getNamespace()).should.equal(model);
            });

            it('honors explicit validation bypass', () => {
                const manager = new BaseModelManager({
                    metamodelValidation: true
                });
                const model = createModel(manager, 'org.batch.bypass@1.0.0', true);

                manager.addModelFiles([model], undefined, true);

                manager.getModelFile(model.getNamespace()).should.equal(model);
            });

            it('rolls back the entire batch and preserves existing models', () => {
                const manager = new BaseModelManager({
                    metamodelValidation: true
                });

                const existing = createModel(manager, 'org.batch.existing@1.0.0');
                manager.addModelFile(existing);

                const before = manager.getNamespaces().slice().sort();

                const valid = createModel(manager, 'org.batch.first@1.0.0');
                const invalid = createModel(manager, 'org.batch.second@1.0.0', true);

                (() => manager.addModelFiles([valid, invalid])).should.throw(
                    /Unexpected properties.*undeclared/
                );

                manager.getNamespaces().slice().sort().should.deep.equal(before);
                manager.getModelFile(existing.getNamespace()).should.equal(existing);
                should.not.exist(manager.getModelFile(valid.getNamespace()));
                should.not.exist(manager.getModelFile(invalid.getNamespace()));
                should.not.exist(manager.getModelFile(MetaModelNamespace));
            });

            it('leaves no temporary metamodel after a valid batch', () => {
                const manager = new BaseModelManager({
                    metamodelValidation: true
                });

                const first = createModel(manager, 'org.batch.cleanfirst@1.0.0');
                const second = createModel(manager, 'org.batch.cleansecond@1.0.0');

                manager.addModelFiles([first, second]);

                should.not.exist(manager.getModelFile(MetaModelNamespace));
                manager.getModelFile(first.getNamespace()).should.equal(first);
                manager.getModelFile(second.getNamespace()).should.equal(second);
            });

            it('preserves an explicitly registered metamodel on success', () => {
                const manager = new BaseModelManager({
                    metamodelValidation: true,
                    addMetamodel: true
                });

                const metamodel = manager.getModelFile(MetaModelNamespace);
                should.exist(metamodel);

                const model = createModel(manager, 'org.batch.explicitsuccess@1.0.0');

                manager.addModelFiles([model]);

                manager.getModelFile(MetaModelNamespace).should.equal(metamodel);
                manager.getModelFile(model.getNamespace()).should.equal(model);
            });

            it('supports reverse dependency ordering with metamodel validation', () => {
                const manager = new ModelManager({
                    metamodelValidation: true
                });

                const dependent = `
namespace org.batch.dependent@1.0.0
import org.batch.dependency@1.0.0.Base
concept Child extends Base {}
`;

                const dependency = `
namespace org.batch.dependency@1.0.0
concept Base {
    o String name
}
`;

                const added = manager.addModelFiles([dependent, dependency]);

                added.should.have.lengthOf(2);
                should.exist(manager.getModelFile('org.batch.dependent@1.0.0'));
                should.exist(manager.getModelFile('org.batch.dependency@1.0.0'));
                should.not.exist(manager.getModelFile(MetaModelNamespace));
            });

            it('preserves semantic validation and registry rollback', () => {
                const manager = new ModelManager({
                    metamodelValidation: true
                });

                const existing = `
namespace org.batch.semanticexisting@1.0.0
concept Existing {
    o String name
}
`;

                manager.addCTOModel(existing);

                const before = manager.getNamespaces().slice().sort();

                const valid = `
namespace org.batch.semanticvalid@1.0.0
concept Valid {
    o String name
}
`;

                const invalid = `
namespace org.batch.semanticinvalid@1.0.0
concept Invalid {
    o MissingType value
}
`;

                (() => manager.addModelFiles([valid, invalid])).should.throw(
                    /MissingType/
                );

                manager.getNamespaces().slice().sort().should.deep.equal(before);
                should.exist(manager.getModelFile('org.batch.semanticexisting@1.0.0'));
                should.not.exist(manager.getModelFile('org.batch.semanticvalid@1.0.0'));
                should.not.exist(manager.getModelFile('org.batch.semanticinvalid@1.0.0'));
                should.not.exist(manager.getModelFile(MetaModelNamespace));
            });

            it('does not structurally revalidate previously bypassed models', () => {
                const manager = new BaseModelManager({
                    metamodelValidation: true
                });

                const existing = createModel(
                    manager, 'org.batch.previousbypass@1.0.0', true
                );

                manager.addModelFiles([existing], undefined, true);

                const model = createModel(
                    manager, 'org.batch.newvalid@1.0.0'
                );

                manager.addModelFiles([model]);

                manager.getModelFile(existing.getNamespace()).should.equal(existing);
                manager.getModelFile(model.getNamespace()).should.equal(model);
                should.not.exist(manager.getModelFile(MetaModelNamespace));
            });

            it('preserves the registry when adding an empty batch', () => {
                const manager = new BaseModelManager({
                    metamodelValidation: true
                });

                const before = manager.getNamespaces().slice().sort();

                manager.addModelFiles([]).should.deep.equal([]);

                manager.getNamespaces().slice().sort().should.deep.equal(before);
                should.not.exist(manager.getModelFile(MetaModelNamespace));
            });

            it('preserves an explicitly registered metamodel on failure', () => {
                const manager = new BaseModelManager({
                    metamodelValidation: true,
                    addMetamodel: true
                });

                const metamodel = manager.getModelFile(MetaModelNamespace);
                should.exist(metamodel);

                const invalid = createModel(manager, 'org.batch.explicit@1.0.0', true);

                (() => manager.addModelFiles([invalid])).should.throw(
                    /Unexpected properties.*undeclared/
                );

                manager.getModelFile(MetaModelNamespace).should.equal(metamodel);
                should.not.exist(manager.getModelFile(invalid.getNamespace()));
            });
        });


        it('should add model files from strings', () => {
            farm2fork.should.not.be.null;

            composerModel.should.not.be.null;

            let res = modelManager.addModelFiles([composerModel, modelBase, farm2fork]);
            modelManager.getModelFile('org.acme.base@1.0.0').getNamespace().should.equal('org.acme.base@1.0.0');
            res.should.all.be.an.instanceOf(ModelFile);
            res.should.have.lengthOf(3);
        });

        it('should add model files from objects', () => {
            let mf1 = sinon.createStubInstance(ModelFile);
            mf1.getNamespace.returns('org.doge@1.0.0');
            mf1.getVersion.returns('1.0.0');
            mf1.isModelFile.returns(true);
            let mf2 = sinon.createStubInstance(ModelFile);
            mf2.getNamespace.returns('org.fry@1.0.0');
            mf2.getVersion.returns('1.0.0');
            mf2.isModelFile.returns(true);
            let res = modelManager.addModelFiles([mf1, mf2]);
            sinon.assert.calledOnce(mf1.validate);
            sinon.assert.calledOnce(mf2.validate);
            modelManager.modelFiles['org.doge@1.0.0'].should.equal(mf1);
            modelManager.modelFiles['org.fry@1.0.0'].should.equal(mf2);
            res.should.deep.equal([mf1, mf2]);
        });

        it('should add to existing model files from strings', () => {
            modelManager.addCTOModel(modelBase);
            modelManager.getModelFile('org.acme.base@1.0.0').getNamespace().should.equal('org.acme.base@1.0.0');
            modelManager.addModelFiles([composerModel, farm2fork]);
            modelManager.getModelFile('org.acme.base@1.0.0').getNamespace().should.equal('org.acme.base@1.0.0');
            modelManager.getModelFile('org.acme@1.0.0').getNamespace().should.equal('org.acme@1.0.0');
        });

        it('should be able to add model files without validation', () => {
            modelManager.addModelFiles([composerModel, ParserUtil.newModelFile(modelManager, 'namespace foo@1.0.0 concept Foo{o Missing m}', 'invalid.cto')], ['1.cto', '2.cto'], true);
        });

        it('should add to existing model files from objects', () => {
            let mf1 = sinon.createStubInstance(ModelFile);
            mf1.getNamespace.returns('org.doge@1.0.0');
            mf1.getVersion.returns('1.0.0');
            mf1.isModelFile.returns(true);
            modelManager.addModelFiles([mf1]);
            sinon.assert.calledOnce(mf1.validate);
            modelManager.modelFiles['org.doge@1.0.0'].should.equal(mf1);
            let mf2 = sinon.createStubInstance(ModelFile);
            mf2.getNamespace.returns('org.fry@1.0.0');
            mf2.getVersion.returns('1.0.0');
            mf2.isModelFile.returns(true);
            modelManager.addModelFiles([mf2]);
            sinon.assert.calledTwice(mf1.validate);
            sinon.assert.calledOnce(mf2.validate);
            modelManager.modelFiles['org.doge@1.0.0'].should.equal(mf1);
            modelManager.modelFiles['org.fry@1.0.0'].should.equal(mf2);
        });

        it('should restore existing model files on validation error from strings', () => {
            modelManager.addCTOModel(modelBase);
            modelManager.getModelFile('org.acme.base@1.0.0').getNamespace().should.equal('org.acme.base@1.0.0');

            try {
                modelManager.addModelFiles([composerModel, 'invalid file']);
            }
            catch(err) {
                // ignore
            }

            modelManager.getModelFile('org.acme.base@1.0.0').getNamespace().should.equal('org.acme.base@1.0.0');
            modelManager.getModelFiles().length.should.equal(2);
        });

        it('should restore existing model files on validation error', () => {
            let mf1 = sinon.createStubInstance(ModelFile);
            mf1.getNamespace.returns('org.doge@1.0.0');
            mf1.getVersion.returns('1.0.0');
            mf1.isModelFile.returns(true);
            modelManager.addModelFiles([mf1]);
            sinon.assert.calledOnce(mf1.validate);
            modelManager.modelFiles['org.doge@1.0.0'].should.equal(mf1);
            let mf2 = sinon.createStubInstance(ModelFile);
            mf2.validate.throws(new Error('validation error'));
            mf2.getNamespace.returns('org.fry@1.0.0');
            mf2.getVersion.returns('1.0.0');
            mf2.isModelFile.returns(true);
            (() => {
                modelManager.addModelFiles([mf2]);
            }).should.throw(/validation error/);
            sinon.assert.calledTwice(mf1.validate);
            sinon.assert.calledOnce(mf2.validate);
            modelManager.modelFiles['org.doge@1.0.0'].should.equal(mf1);
            should.equal(modelManager.modelFiles['org.fry@1.0.0'], undefined);
        });

        it('should return an error for duplicate namespace from strings', () => {
            (() => {
                modelManager.addModelFiles([composerModel, modelBase, farm2fork, modelBase]);
            }).should.throw(/Namespace org.acme.base@1.0.0 is already declared/);
        });

        it('should return an error for duplicate namespace from strings that have filenames', () => {
            (() => {
                modelManager.addModelFiles([composerModel, modelBase, farm2fork, modelBase], ['cm', 'mb', 'f2f', 'mb2']);
            }).should.throw(/Namespace org.acme.base@1.0.0 specified in file mb2 is already declared in file mb/);
        });

        it('should return an error for duplicate namespace from objects', () => {
            let mf1 = sinon.createStubInstance(ModelFile);
            mf1.getNamespace.returns('org.doge@1.0.0');
            mf1.getVersion.returns('1.0.0');
            mf1.isModelFile.returns(true);
            let mf2 = sinon.createStubInstance(ModelFile);
            mf2.getNamespace.returns('org.doge.base@1.0.0');
            mf2.getVersion.returns('1.0.0');
            mf2.isModelFile.returns(true);
            modelManager.addModelFiles([mf1,mf2]);
            (() => {
                modelManager.addModelFiles([mf1]);
            }).should.throw(/Namespace org.doge@1.0.0 is already declared/);
        });

        it('should return an error for duplicate namespace from objects, with filenames', () => {
            let mf1 = sinon.createStubInstance(ModelFile);
            mf1.getNamespace.returns('org.doge@1.0.0');
            mf1.getVersion.returns('1.0.0');
            mf1.getName.returns('mf1');
            mf1.isModelFile.returns(true);
            let mf2 = sinon.createStubInstance(ModelFile);
            mf2.getNamespace.returns('org.doge.base');
            mf2.getVersion.returns('1.0.0');
            mf2.getName.returns('mf2');
            mf2.isModelFile.returns(true);
            let mf3 = sinon.createStubInstance(ModelFile);
            mf3.getNamespace.returns('org.doge@1.0.0');
            mf3.getVersion.returns('1.0.0');
            mf3.getName.returns('mf1-again');
            mf3.isModelFile.returns(true);
            modelManager.addModelFiles([mf1,mf2]);
            (() => {
                modelManager.addModelFiles([mf3]);
            }).should.throw(/Namespace org.doge@1.0.0 specified in file mf1-again is already declared in file mf1/);
        });


        it('should return the error message for an invalid model file', () => {
            const mf1 = `namespace org.acme1@1.0.0
            asset MyAsset identified by assetId {
                o String assetId
            }`;
            const mf2 = `namespace org.acme2@1.0.0
            asset MyAsset identified /* by */ assetId {
                o String assetId
            }`;
            (() => {
                modelManager.addModelFiles([mf1, mf2]);
            }).should.throw(/Expected.* line 2 column 47/);
        });

        it('should return the error message for an invalid model file with a file name', () => {
            const mf1 = `namespace org.acme1@1.0.0
            asset MyAsset identified by assetId {
                o String assetId
            }`;
            const mf2 = `namespace org.acme2@1.0.0
            asset MyAsset identified /* by */ assetId {
                o String assetId
            }`;
            (() => {
                modelManager.addModelFiles([mf1, mf2], ['mf1.cto', 'mf2.cto']);
            }).should.throw(/Expected.* File mf2.cto line 2 column 47/);
        });

        it('should handle model files with assets passed in the wrong logical order', () => {
            const mf1 = `namespace ns1@1.0.0
            import ns2@1.0.0.BaseThing
            asset ExtThing extends BaseThing {
            }`;
            const mf2 = `namespace ns2@1.0.0
            abstract asset BaseThing identified by thingId {
                o String thingId
            }`;
            modelManager.addModelFiles([mf1, mf2], ['mf1.cto', 'mf2.cto']);
        });

        it('should handle model files with events passed in the wrong logical order', () => {
            const mf1 = `namespace ns1@1.0.0
            import ns2@1.0.0.BaseThing
            event ExtThing extends BaseThing {
            }`;
            const mf2 = `namespace ns2@1.0.0
            abstract event BaseThing {
            }`;
            modelManager.addModelFiles([mf1, mf2], ['mf1.cto', 'mf2.cto']);
        });

        it('should handle model files with participants passed in the wrong logical order', () => {
            const mf1 = `namespace ns1@1.0.0
            import ns2@1.0.0.BaseThing
            participant ExtThing identified by thingId extends BaseThing {
                o String thingId
            }`;
            const mf2 = `namespace ns2@1.0.0
            abstract participant BaseThing {
            }`;
            modelManager.addModelFiles([mf1, mf2], ['mf1.cto', 'mf2.cto']);
        });

        it('should handle model files with transactions passed in the wrong logical order', () => {
            const mf1 = `namespace ns1@1.0.0
            import ns2@1.0.0.BaseThing
            transaction ExtThing extends BaseThing {
            }`;
            const mf2 = `namespace ns2@1.0.0
            abstract transaction BaseThing {
            }`;
            modelManager.addModelFiles([mf1, mf2], ['mf1.cto', 'mf2.cto']);
        });

    });

    describe('#updateModelFile', () => {

        it('throw if the namespace from an object does not exist', () => {
            let mf1 = sinon.createStubInstance(ModelFile);
            mf1.getNamespace.returns('org.doge@1.0.0');
            mf1.getVersion.returns('1.0.0');
            mf1.isModelFile.returns(true);
            (() => {
                modelManager.updateModelFile(mf1);
            }).should.throw(/Model file for namespace org.doge@1.0.0 not found/);
        });

        it('throw if the namespace from a string does not exist', () => {
            let model = 'namespace org.doge@1.0.0\nasset TestAsset identified by assetId { o String assetId }';
            (() => {
                modelManager.updateModelFile(model);
            }).should.throw(/Model file for namespace org.doge@1.0.0 not found/);
        });

        it('should update from an object', () => {
            let mf1 = sinon.createStubInstance(ModelFile);
            mf1.getNamespace.returns('org.doge@1.0.0');
            mf1.getVersion.returns('1.0.0');
            mf1.isModelFile.returns(true);
            mf1.getAst.returns({$class: `${MetaModelNamespace}.Model`});
            mf1.$marker = 'mf1';
            let res = modelManager.addModelFile(mf1);
            sinon.assert.calledOnce(mf1.validate);
            modelManager.modelFiles['org.doge@1.0.0'].should.equal(mf1);
            res.should.equal(mf1);

            let mf2 = sinon.createStubInstance(ModelFile);
            mf2.getNamespace.returns('org.doge@1.0.0');
            mf2.getVersion.returns('1.0.0');
            mf2.isModelFile.returns(true);
            mf2.getAst.returns({$class: `${MetaModelNamespace}.Model`});
            mf2.$marker = 'mf2';
            res = modelManager.updateModelFile(mf2);
            sinon.assert.calledOnce(mf2.validate);
            modelManager.modelFiles['org.doge@1.0.0'].should.equal(mf2);
            res.should.equal(mf2);
        });

        it('should update from a string', () => {
            let model = 'namespace org.doge@1.0.0\nasset TestAsset identified by assetId { o String assetId }';
            modelManager.addCTOModel(model);
            modelManager.modelFiles['org.doge@1.0.0'].definitions.should.equal(model);

            model = 'namespace org.doge@1.0.0\nasset TestAsset2 identified by assetId2 { o String assetId2 }';
            modelManager.updateModelFile(model);
            modelManager.modelFiles['org.doge@1.0.0'].definitions.should.equal(model);
        });

        it('should keep the original if an update from an object throws', () => {
            let mf1 = sinon.createStubInstance(ModelFile);
            mf1.getNamespace.returns('org.doge@1.0.0');
            mf1.getVersion.returns('1.0.0');
            mf1.isModelFile.returns(true);
            mf1.getAst.returns({$class: `${MetaModelNamespace}.Model`});
            mf1.$marker = 'mf1';
            let res = modelManager.addModelFile(mf1);
            sinon.assert.calledOnce(mf1.validate);
            modelManager.modelFiles['org.doge@1.0.0'].should.equal(mf1);
            res.should.equal(mf1);

            let mf2 = sinon.createStubInstance(ModelFile);
            mf2.getNamespace.returns('org.doge@1.0.0');
            mf2.getVersion.returns('1.0.0');
            mf2.isModelFile.returns(true);
            mf2.$marker = 'mf2';
            mf2.validate.throws(new Error('fake error'));
            (() => {
                modelManager.updateModelFile(mf2);
            }).should.throw(/fake error/);
            sinon.assert.calledOnce(mf2.validate);
            modelManager.modelFiles['org.doge@1.0.0'].should.equal(mf1);
        });

        it('should keep the original if an update from an string throws', () => {
            let model = 'namespace org.doge@1.0.0\nasset TestAsset identified by assetId { o String assetId }';
            modelManager.addCTOModel(model);
            modelManager.modelFiles['org.doge@1.0.0'].definitions.should.equal(model);

            let model2 = 'not a verb org.doge@1.0.0\nasset TestAsset2 identified by assetId2 { o String assetId2 }';
            (() => {
                modelManager.updateModelFile(model2);
            }).should.throw();
            modelManager.modelFiles['org.doge@1.0.0'].definitions.should.equal(model);
        });

    });

    describe('#deleteModelFile', () => {

        it('throw if the model file does not exist', () => {
            let mf1 = sinon.createStubInstance(ModelFile);
            mf1.getNamespace.returns('org.doge@1.0.0');
            mf1.isModelFile.returns(true);
            (() => {
                modelManager.deleteModelFile(mf1);
            }).should.throw(/Model file does not exist/);
        });

        it('delete the model file', () => {
            let mf1 = sinon.createStubInstance(ModelFile);
            mf1.getNamespace.returns('org.doge@1.0.0');
            mf1.getVersion.returns('1.0.0');
            mf1.isModelFile.returns(true);
            mf1.getAst.returns({$class: `${MetaModelNamespace}.Model`});
            mf1.$marker = 'mf1';
            let res = modelManager.addModelFile(mf1);
            sinon.assert.calledOnce(mf1.validate);
            modelManager.modelFiles['org.doge@1.0.0'].should.equal(mf1);
            res.should.equal(mf1);
            modelManager.deleteModelFile('org.doge@1.0.0');
            should.equal(modelManager.modelFiles['org.doge@1.0.0'], undefined);
        });
    });

    describe('#updateExternalModels', () => {

        it('should update external models', () => {

            const externalModelFile = ParserUtil.newModelAst(modelManager, `namespace org.external@1.0.0
concept Foo{ o String baz }`, '@external.cto');
            const mfd = sinon.createStubInstance(FileDownloader);
            mfd.downloadExternalDependencies.returns(Promise.resolve([externalModelFile]));

            // disable validation, we are using an external model
            modelManager.addCTOModel(`namespace org.acme@1.0.0
import org.external@1.0.0.Foo from github://external.cto

concept Bar {
    o Foo foo
}`, 'internal.cto', true);
            modelManager.getModelFile('org.acme@1.0.0').should.not.be.null;

            // import all external models
            const options = {};
            return modelManager.updateExternalModels(options, mfd)
                .then(() => {
                // model should be loaded and tagged as external
                    modelManager.getModelFile('org.external@1.0.0').isExternal().should.be.true;

                    modelManager.getModelFile('org.external@1.0.0').isSystemModelFile().should.be.false;

                    // root model should still be there, and tagged as internal
                    modelManager.getModelFile('org.acme@1.0.0').isExternal().should.be.false;

                    // second update, with the external model already loaded
                    return modelManager.updateExternalModels(options, mfd)
                        .then(() => {
                            // model should be loaded and tagged as external
                            modelManager.getModelFile('org.acme@1.0.0').isExternal().should.be.false;

                            // root model should still be there, and tagged as internal
                            modelManager.getModelFile('org.external@1.0.0').isExternal().should.be.true;
                        });
                });
        });

        it('should rollback changes on error', () => {

            const externalModelFile = ParserUtil.newModelAst(modelManager, `namespace org.external@1.0.0
concept Foo{ o String baz }`, '@external.cto');
            const mfd = sinon.createStubInstance(FileDownloader);
            mfd.downloadExternalDependencies.returns(Promise.resolve([externalModelFile]));

            // disable validation, we are using an external model
            modelManager.addCTOModel(`namespace org.acme@1.0.0
import org.external@1.0.0.Foo from github://external.cto

concept Bar {
    o Missing foo // this type is not defined in the external model
}`, 'internal.cto', true);
            modelManager.getModelFile('org.acme@1.0.0').should.not.be.null;

            // import all external models
            const options = {};
            return modelManager.updateExternalModels(options, mfd)
                .catch((err) => {
                    // external model should not be loaded (changes should have been rolled back)
                    (!modelManager.getModelFile('org.external@1.0.0')).should.be.true;

                    // root model should still be there, and tagged as internal
                    modelManager.getModelFile('org.acme@1.0.0').isExternal().should.be.false;
                });
        });

        it('should fail using bad URL and default model file loader', () => {

            // disable validation, we are using an external model
            modelManager.addCTOModel(`namespace org.acme@1.0.0
import org.external@1.0.0.Foo from github://external.cto

concept Bar {
    o Foo foo
}`, 'internal.cto', true);
            modelManager.getModelFile('org.acme@1.0.0').should.not.be.null;

            // import all external models. The exact HTTP status returned by GitHub
            // for the bad URL can vary (e.g. 400 vs 404), so assert on the stable
            // failure message rather than pinning a specific status code.
            return modelManager.updateExternalModels().should.be.rejectedWith(Error, /Failed to load model file\. Job: github:\/\/external\.cto Details: Error: HTTP request failed with status: \d+/);
        });

        it('should fail using bad protocol and default model file loader', () => {

            // disable validation, we are using an external model
            modelManager.addCTOModel(`namespace org.acme@1.0.0
import org.external@1.0.0.Foo from foo://external.cto

concept Bar {
    o Foo foo
}`, 'internal.cto', true);
            modelManager.getModelFile('org.acme@1.0.0').should.not.be.null;

            // import all external models
            return modelManager.updateExternalModels().should.be.rejectedWith(Error, 'Failed to find a model file loader that can handle: foo://external.cto');
        });
    });

    describe('#writeModelsToFileSystem', () => {
        beforeEach(async () => {
            const externalModelFile = ParserUtil.newModelAst(modelManager, `namespace org.external@1.0.0
            concept Foo{ o String baz }`, '@external.cto');
            const mfd = sinon.createStubInstance(FileDownloader);
            mfd.downloadExternalDependencies.returns(Promise.resolve([externalModelFile]));

            // disable validation, we are using an external model
            modelManager.addCTOModel(`namespace org.acme@1.0.0
import org.external@1.0.0.Foo from github://external.cto

concept Bar {
    o Foo foo
}`, 'internal.cto', true);
            modelManager.getModelFile('org.acme@1.0.0').should.not.be.null;

            // import all external models
            const options = {};
            await modelManager.updateExternalModels(options, mfd);
        });

        it('should write models to the file system', async () => {
            const dir = await tmp.dir({ unsafeCleanup: true});
            modelManager.writeModelsToFileSystem(dir.path);
            fs.readdirSync(dir.path).should.eql([
                '@external.cto',
                'internal.cto',
                'system.cto',
            ]);
            dir.cleanup();
        });

        it('should write models to the file system, without external models', async () => {
            const dir = await tmp.dir({ unsafeCleanup: true});
            modelManager.writeModelsToFileSystem(dir.path, {
                includeExternalModels: false
            });
            fs.readdirSync(dir.path).should.eql([
                'internal.cto',
                'system.cto',
            ]);
            dir.cleanup();
        });

        it('should write models to the file system', async () => {
            const dir = await tmp.dir({ unsafeCleanup: true});
            modelManager.writeModelsToFileSystem(dir.path, {
            });
            fs.readdirSync(dir.path).should.eql([
                '@external.cto',
                'internal.cto',
                'system.cto'
            ]);
            dir.cleanup();
        });

        it('should throw an error if the path is not provided', async () => {
            (() => modelManager.writeModelsToFileSystem(null)).should.throw('`path` is a required parameter of writeModelsToFileSystem');
        });
    });

    describe('#getModels', () => {
        it('should return a list of name / content pairs', () => {
            modelManager.addCTOModel(modelBase);
            const models = modelManager.getModels();
            models.length.should.equal(2);
            models[0].should.deep.equal({
                name: 'system.cto', content: COMPOSER_MODEL.contents
            }, {
                name: 'org.acme.base.cto', content: modelBase
            });
        });

        it('should use the last segment for slash-delimited file identifiers', () => {
            modelManager.addCTOModel(modelBase, 'https://example.org/models/org.acme.base.cto');
            const models = modelManager.getModels();
            models[1].should.deep.equal({
                name: 'org.acme.base.cto', content: modelBase
            });
        });

        it('should use the last segment for backslash-delimited file identifiers', () => {
            modelManager.addCTOModel(modelBase, 'dir\\subdir\\org.acme.base.cto');
            const models = modelManager.getModels();
            models[1].should.deep.equal({
                name: 'org.acme.base.cto', content: modelBase
            });
        });

        it('should use the last non-empty segment for slash-delimited file identifiers with trailing separators', () => {
            modelManager.addCTOModel(modelBase, 'https://example.org/models/');
            const models = modelManager.getModels();
            models[1].should.deep.equal({
                name: 'models', content: modelBase
            });
        });

        it('should use the last non-empty segment for backslash-delimited file identifiers with trailing separators', () => {
            modelManager.addCTOModel(modelBase, 'dir\\subdir\\');
            const models = modelManager.getModels();
            models[1].should.deep.equal({
                name: 'subdir', content: modelBase
            });
        });
        it('should fall back to the namespace when the file name is UNKNOWN', () => {
            const modelFile = sinon.createStubInstance(ModelFile);
            modelFile.getNamespace.returns('org.example@1.0.0');
            modelFile.getVersion.returns('1.0.0');
            modelFile.isModelFile.returns(true);
            modelFile.getAst.returns({ $class: `${MetaModelNamespace}.Model` });
            modelFile.isExternal.returns(false);
            modelFile.fileName = 'UNKNOWN';
            modelFile.namespace = 'org.example@1.0.0';
            modelFile.definitions = 'namespace org.example@1.0.0';

            modelManager.addModelFile(modelFile);

            const models = modelManager.getModels();
            models.find((model) => model.content === 'namespace org.example@1.0.0').should.deep.equal({
                name: 'org.example@1.0.0.cto',
                content: 'namespace org.example@1.0.0'
            });
        });

        it('should return a list of name / content pairs, with External Models', async () => {
            const externalModelFile = ParserUtil.newModelAst(modelManager, `namespace org.external@1.0.0
            concept Foo{ o String baz }`, '@external.cto');
            const mfd = sinon.createStubInstance(FileDownloader);
            mfd.downloadExternalDependencies.returns(Promise.resolve([externalModelFile]));

            // disable validation, we are using an external model
            modelManager.addCTOModel(`namespace org.acme@1.0.0
import org.external@1.0.0.Foo from github://external.cto

concept Bar {
    o Foo foo
}`, 'internal.cto', true);
            modelManager.getModelFile('org.acme@1.0.0').should.not.be.null;

            // import all external models
            const options = {};
            await modelManager.updateExternalModels(options, mfd);
            const models = modelManager.getModels();
            models.length.should.equal(3);
        });

        it('should return a list of name / content pairs, without External Models', async () => {
            const externalModelFile = ParserUtil.newModelAst(modelManager, `namespace org.external@1.0.0
            concept Foo{ o String baz }`, '@external.cto');
            const mfd = sinon.createStubInstance(FileDownloader);
            mfd.downloadExternalDependencies.returns(Promise.resolve([externalModelFile]));

            // disable validation, we are using an external model
            modelManager.addCTOModel(`namespace org.acme@1.0.0
import org.external@1.0.0.Foo from github://external.cto

concept Bar {
    o Foo foo
}`, 'internal.cto', true);
            modelManager.getModelFile('org.acme@1.0.0').should.not.be.null;

            // import all external models
            const options = {};
            await modelManager.updateExternalModels(options, mfd);
            const models = modelManager.getModels({
                includeExternalModels: false
            });
            models.length.should.equal(2);
        });
    });

    describe('#getNamespaces', () => {

        it('should list all of the namespaces', () => {
            let mf1 = sinon.createStubInstance(ModelFile);
            mf1.getNamespace.returns('org.wow@1.0.0');
            mf1.getVersion.returns('1.0.0');
            mf1.isModelFile.returns(true);
            mf1.getAst.returns({$class: `${MetaModelNamespace}.Model`});
            modelManager.addModelFile(mf1);
            let mf2 = sinon.createStubInstance(ModelFile);
            mf2.getNamespace.returns('org.such@1.0.0');
            mf2.getVersion.returns('1.0.0');
            mf2.isModelFile.returns(true);
            mf2.getAst.returns({$class: `${MetaModelNamespace}.Model`});
            modelManager.addModelFile(mf2);
            let ns = modelManager.getNamespaces();
            ns.should.include('org.wow@1.0.0');
            ns.should.include('org.such@1.0.0');
        });

    });

    describe('#getDeclarations', () => {
        const numberModelBaseAssets = 12;
        const numberModelBaseEnums = 2;
        const numberModelBaseParticipants = 4;
        const numberModelBaseEvents = 0;
        const numberModelBaseTransactions = 20;
        const numberModelBaseConcepts = 2;

        describe('#getAssetDeclarations', () => {

            it('should return all of the asset declarations', () => {
                modelManager.addCTOModel(modelBase);
                let decls = modelManager.getAssetDeclarations();
                decls.should.all.be.an.instanceOf(AssetDeclaration);
                decls.length.should.equal(numberModelBaseAssets);
            });

        });

        describe('#getEnumDeclarations', () => {

            it('should return all of the enum declarations', () => {
                modelManager.addCTOModel(modelBase);
                let decls = modelManager.getEnumDeclarations();
                decls.should.all.be.an.instanceOf(EnumDeclaration);
                decls.length.should.equal(numberModelBaseEnums);
            });

        });

        describe('#getParticipantDeclarations', () => {

            it('should return all of the participant declarations', () => {
                modelManager.addCTOModel(modelBase);
                let decls = modelManager.getParticipantDeclarations();
                decls.should.all.be.an.instanceOf(ParticipantDeclaration);
                decls.length.should.equal(numberModelBaseParticipants);
            });

        });

        describe('#getEventDeclarations', () => {

            it('should return all of the event declarations', () => {
                modelManager.addCTOModel(modelBase);
                let decls = modelManager.getEventDeclarations();
                decls.should.all.be.an.instanceOf(EventDeclaration);
                decls.length.should.equal(numberModelBaseEvents);
            });

        });

        describe('#getMapDeclarations', () => {

            it('should return all of the map declarations', () => {
                modelManager.addCTOModel(modelBase);
                let decls = modelManager.getMapDeclarations();
                decls.should.all.be.an.instanceOf(MapDeclaration);
                decls.length.should.equal(1);
            });

        });

        describe('#getTransactionDeclarations', () => {

            it('should return all of the transaction declarations', () => {
                modelManager.addCTOModel(modelBase);
                let decls = modelManager.getTransactionDeclarations();
                decls.length.should.equal(numberModelBaseTransactions);
            });

        });

        describe('#getConceptDeclarations', () => {

            it('should return all of the concept declarations', () => {
                modelManager.addCTOModel(modelBase);
                let decls = modelManager.getConceptDeclarations();
                decls.should.all.be.an.instanceOf(ConceptDeclaration);
                decls.length.should.equal(numberModelBaseConcepts);
            });
        });
    });

    describe('#resolveType', () => {

        it('should pass through primitive types', () => {
            modelManager.addCTOModel(modelBase);
            modelManager.resolveType('org.acme.base@1.0.0.SimpleAsset', 'String').should.equal('String');
        });

        it('should throw an error for a namespace that does not exist', () => {
            modelManager.addCTOModel(modelBase);
            (() => {
                modelManager.resolveType('org.acme.base@1.0.0.SimpleAsset', 'org.acme.nosuchns.SimpleAsset');
            }).should.throw(/No registered namespace/);
        });

        it('should throw an error for a type that does not exist', () => {
            modelManager.addCTOModel(modelBase);
            (() => {
                modelManager.resolveType('org.acme.base@1.0.0.SimpleAsset', 'org.acme.base@1.0.0.NoSuchAsset');
            }).should.throw(/No type/);
        });

        it('should return the fully qualified type', () => {
            modelManager.addCTOModel(modelBase);
            let fqt = modelManager.resolveType('org.acme.base@1.0.0.SimpleAsset', 'org.acme.base@1.0.0.AbstractAsset');
            fqt.should.equal('org.acme.base@1.0.0.AbstractAsset');
        });

    });

    describe('#getType', function() {
        it('should throw an error for a primitive type', function() {
            modelManager.addCTOModel(modelBase);
            (function() {
                modelManager.getType('String');
            }).should.throw(TypeNotFoundException);
        });

        it('should throw an error for a namespace that does not exist', function() {
            modelManager.addCTOModel(modelBase);
            (function() {
                modelManager.getType('org.acme.nosuchns.SimpleAsset');
            }).should.throw(TypeNotFoundException, /org.acme.nosuchns/);
        });

        it('should throw an error for an empty namespace', function() {
            modelManager.addCTOModel(modelBase);
            (function() {
                modelManager.getType('NoSuchAsset');
            }).should.throw(TypeNotFoundException, /NoSuchAsset/);
        });

        it('should throw an error for a type that does not exist', function() {
            modelManager.addCTOModel(modelBase);
            (function() {
                modelManager.getType('org.acme.base@1.0.0.NoSuchAsset');
            }).should.throw(TypeNotFoundException, /NoSuchAsset/);
        });

        it('should return the class declaration for a valid type', function() {
            modelManager.addCTOModel(modelBase);
            const declaration = modelManager.getType('org.acme.base@1.0.0.AbstractAsset');
            declaration.getFullyQualifiedName().should.equal('org.acme.base@1.0.0.AbstractAsset');
        });
    });

    describe('#getFactory', () => {

        it('should return a factory', () => {
            modelManager.getFactory().should.be.an.instanceOf(Factory);
        });

    });

    describe('#getSerializer', () => {

        it('should return a serializer', () => {
            modelManager.getSerializer().should.be.an.instanceOf(Serializer);
        });

    });

    describe('#getDecoratorFactories', () => {

        it('should return an empty array by default', () => {
            modelManager.getDecoratorFactories().should.deep.equal([]);
        });

        it('should return an array of processors', () => {
            const factory1 = sinon.createStubInstance(DecoratorFactory);
            const factory2 = sinon.createStubInstance(DecoratorFactory);
            modelManager.decoratorFactories = [factory1, factory2];
            modelManager.getDecoratorFactories().should.deep.equal([factory1, factory2]);
        });

    });

    describe('#addDecoratorFactory', () => {

        it('should add a factory to the array', () => {
            modelManager.decoratorFactories.should.deep.equal([]);
            const factory1 = sinon.createStubInstance(DecoratorFactory);
            modelManager.addDecoratorFactory(factory1);
            modelManager.decoratorFactories.should.deep.equal([factory1]);
        });

    });

    describe('#hasInstance', () => {
        it('should return true for a valid ModelManager', () => {
            (modelManager instanceof ModelManager).should.be.true;
        });
    });

    describe('#derivesFrom', () => {

        it('should get derivesFrom for sub type', () => {
            modelManager.addCTOModel(concertoModel);
            const result = modelManager.derivesFrom('org.accordproject.test@1.0.0.Customer', 'org.accordproject.test@1.0.0.Person');
            result.should.be.true;
        });

        it('should get derivesFrom for sub-sub type', () => {
            modelManager.addCTOModel(concertoModel);
            const result = modelManager.derivesFrom('org.accordproject.test@1.0.0.Manager', 'org.accordproject.test@1.0.0.Person');
            result.should.be.true;
        });

        it('should get derivesFrom for type', () => {
            modelManager.addCTOModel(concertoModel);
            const result = modelManager.derivesFrom('org.accordproject.test@1.0.0.Customer', 'org.accordproject.test@1.0.0.Customer');
            result.should.be.true;
        });

        it('should not get derivesFrom for derived type', () => {
            modelManager.addCTOModel(concertoModel);
            const result = modelManager.derivesFrom('org.accordproject.test@1.0.0.Person', 'org.accordproject.test@1.0.0.Customer');
            result.should.be.false;
        });

        it('should be an instance of concerto.Participant', () => {
            modelManager.addCTOModel(concertoModel);
            const result = modelManager.derivesFrom('org.accordproject.test@1.0.0.Person', 'concerto@1.0.0.Participant');
            result.should.be.true;
        });

        it('all types should be an instance of concerto.Concept', () => {
            modelManager.addCTOModel(concertoModel);
            const result = modelManager.derivesFrom('org.accordproject.test@1.0.0.Person', 'concerto@1.0.0.Concept');
            result.should.be.true;
        });
    });

    describe('#getAssignableConcreteTypes', () => {

        it('should get assignable concrete types for an abstract base type', () => {
            modelManager.addCTOModel(concertoModel);
            const result = modelManager.getAssignableConcreteTypes('org.accordproject.test@1.0.0.Person');
            result.length.should.equal(3);
            result.map(d => d.getName()).should.include.members(['Employee', 'Manager', 'Customer']);
        });

        it('should get assignable concrete types for a concrete base type', () => {
            modelManager.addCTOModel(concertoModel);
            const result = modelManager.getAssignableConcreteTypes('org.accordproject.test@1.0.0.Employee');
            result.length.should.equal(1);
            result[0].getName().should.equal('Employee');
        });

        it('should return empty array for an absent base type', () => {
            modelManager.addCTOModel(concertoModel);
            const result = modelManager.getAssignableConcreteTypes('org.accordproject.test@1.0.0.DoesNotExist');
            result.length.should.equal(0);
        });

    });

    describe('#isAssignableTo', () => {

        it('should return true when fqn is a subclass of the base type', () => {
            modelManager.addCTOModel(concertoModel);
            const result = modelManager.isAssignableTo('org.accordproject.test@1.0.0.Employee', 'org.accordproject.test@1.0.0.Person');
            result.should.be.true;
        });

        it('should return true when fqn is the same concrete base type', () => {
            modelManager.addCTOModel(concertoModel);
            const result = modelManager.isAssignableTo('org.accordproject.test@1.0.0.Employee', 'org.accordproject.test@1.0.0.Employee');
            result.should.be.true;
        });

        it('should return false when fqn is abstract', () => {
            modelManager.addCTOModel(concertoModel);
            const result = modelManager.isAssignableTo('org.accordproject.test@1.0.0.Person', 'org.accordproject.test@1.0.0.Person');
            result.should.be.false;
        });

        it('should return false for unrelated types', () => {
            modelManager.addCTOModel(concertoModel);
            const result = modelManager.isAssignableTo('org.accordproject.test@1.0.0.Product', 'org.accordproject.test@1.0.0.Person');
            result.should.be.false;
        });

        it('should return false for an absent candidate type', () => {
            modelManager.addCTOModel(concertoModel);
            const result = modelManager.isAssignableTo('org.accordproject.test@1.0.0.DoesNotExist', 'org.accordproject.test@1.0.0.Person');
            result.should.be.false;
        });
    });

    describe('#filter', () => {
        it('should return true for a valid ModelManager', () => {
            modelManager.addModelFiles([composerModel, modelBase, farm2fork, concertoModel]);

            modelManager.getModelFiles().length.should.equal(5);
            modelManager.getModelFiles().map(mf => mf.getAllDeclarations()).flat().length.should.equal(65);

            const filtered = modelManager.filter(declaration => declaration.getFullyQualifiedName() === 'org.accordproject.test@1.0.0.Product');

            filtered.getModelFiles().length.should.equal(1);
            filtered.getModelFiles().map(mf => mf.getAllDeclarations()).flat().length.should.equal(1);

            filtered.validateModelFiles();
        });

        it('should skip validation when disableValidation option is set', () => {
            modelManager.addCTOModel(`namespace org.skip@1.0.0
            concept Kept {}
            concept Removed {}
            `, 'skip.cto');

            const filtered = modelManager.filter(
                decl => decl.getFullyQualifiedName() === 'org.skip@1.0.0.Kept',
                { disableValidation: true }
            );

            filtered.getModelFiles().length.should.equal(1);
            filtered.getModelFiles()[0].getAllDeclarations().length.should.equal(1);
            filtered.getModelFiles()[0].getAllDeclarations()[0].getName().should.equal('Kept');
        });

        it('should remove imports for filtered types', () => {
            modelManager.addCTOModel(`namespace child@1.0.0
            concept Used {}
            concept Unused {}
            `, 'child.cto', true);

            modelManager.addCTOModel(`namespace cousin@1.0.0
            concept AlsoUsed {}
            `, 'cousin.cto', true);

            modelManager.addCTOModel(`namespace orphan@1.0.0
            concept Orphan {}
            `, 'orphan.cto', true);

            modelManager.addCTOModel(`namespace test@1.0.0
            import child@1.0.0.Unused
            import child@1.0.0.Used
            import cousin@1.0.0.AlsoUsed
            import child@1.0.0.{Used,Unused}
            concept Person {
                o Used used
                o AlsoUsed alsoUsed
            }
            `, 'test.cto');
            const filtered = modelManager.filter(declaration =>
                ['concerto@1.0.0.Concept','test@1.0.0.Person','child@1.0.0.Used', 'cousin@1.0.0.AlsoUsed'].includes(declaration.getFullyQualifiedName()));
            filtered.validateModelFiles();
        });

        it('should filter with filter(() => true) without throwing already declared for built-in models', () => {
            modelManager.addCTOModel(`namespace org.acme@1.0.0
            concept Person { o String name }
            concept Other {}`, 'test.cto');
            const filtered = modelManager.filter(() => true);
            filtered.getNamespaces().should.include('org.acme@1.0.0');
            filtered.getNamespaces().should.include('concerto.decorator@1.0.0');
            filtered.getNamespaces().should.include('concerto@1.0.0');
            filtered.validateModelFiles();
        });

        it('should filter models extending Decorator when predicate targets user namespace', () => {
            modelManager.addCTOModel(`namespace org.acme@1.0.0
            import concerto.decorator@1.0.0.Decorator
            concept Person { o String name }
            concept MyDeco extends Decorator {}`, 'test.cto');
            const filtered = modelManager.filter(d => d.getNamespace() === 'org.acme@1.0.0');
            filtered.getNamespaces().should.include('org.acme@1.0.0');
            filtered.validateModelFiles();
            const person = filtered.getType('org.acme@1.0.0.Person');
            const myDeco = filtered.getType('org.acme@1.0.0.MyDeco');
            person.getName().should.equal('Person');
            myDeco.getName().should.equal('MyDeco');
        });

        it('should filter with filter(() => true) when addMetamodel option is enabled', () => {
            const mmWithMetamodel = new ModelManager({ strict: true, addMetamodel: true });
            mmWithMetamodel.addCTOModel(`namespace org.acme@1.0.0
            concept Person { o String name }`, 'test.cto');
            const filtered = mmWithMetamodel.filter(() => true);
            filtered.getNamespaces().should.include('org.acme@1.0.0');
            filtered.getNamespaces().should.include('concerto.metamodel@1.0.0');
            filtered.validateModelFiles();
        });

        it('should never call predicate on built-in declarations', () => {
            const mmWithMetamodel = new ModelManager({ strict: true, addMetamodel: true });
            mmWithMetamodel.addCTOModel(`namespace org.acme@1.0.0
            concept Person { o String name }`, 'test.cto');

            const visitedDeclarations = [];
            mmWithMetamodel.filter(decl => {
                visitedDeclarations.push(decl.getFullyQualifiedName());
                return true;
            });

            visitedDeclarations.should.deep.equal(['org.acme@1.0.0.Person']);
        });

        it('should not treat user namespaces starting with "concerto." as internal', () => {
            modelManager.addCTOModel(`namespace concerto.scalar@1.0.0
            concept Measurement { o String unit }
            concept Temperature extends Measurement {}`, 'concerto.scalar.cto');

            modelManager.addCTOModel(`namespace org.acme@1.0.0
            import concerto.scalar@1.0.0.{Measurement, Temperature}
            concept Reading {
                o Measurement m
            }`, 'acme.cto');

            const filtered = modelManager.filter(
                decl => ['org.acme@1.0.0.Reading', 'concerto.scalar@1.0.0.Measurement'].includes(decl.getFullyQualifiedName())
            );

            filtered.validateModelFiles();

            const scalarFile = filtered.getModelFile('concerto.scalar@1.0.0');
            scalarFile.getAllDeclarations().length.should.equal(1);
            scalarFile.getAllDeclarations()[0].getName().should.equal('Measurement');
        });
    });
});
