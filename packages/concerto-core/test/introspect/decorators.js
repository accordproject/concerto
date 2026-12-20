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

const { Decorator } = require('../../src/introspect/decorator');
const { DecoratorFactory } = require('../../src/introspect/decoratorfactory');
const { ModelManager } = require('../../src/modelmanager');
const { Introspector } = require('../../src/introspect/introspector');
const fs = require('fs');
const Util = require('../composer/composermodelutility');
const { Logger } = require('@accordproject/concerto-util');

const should = require('chai').should();
const sinon = require('sinon');

describe('Decorators', () => {

    let sandbox;

    beforeEach(() => {
        sandbox = sinon.createSandbox();
    });

    afterEach(() => {
        sandbox.restore();
    });

    /**
     * Check the decorations on a model element
     * @param {Decorated} element the model element to check
     * @param {string} type the type of the element
     */
    const checkAll = (element, type) => {
        element.getDecorators().length.should.equal(10);
        element.getDecorator('noargs').should.not.be.null;
        element.getDecorator('noargs').getArguments().length.should.equal(0);

        element.getDecorator('parens').should.not.be.null;
        element.getDecorator('parens').getArguments().length.should.equal(0);

        element.getDecorator('bar').should.not.be.null;
        element.getDecorator('bar').getArguments()[0].should.equal(type);

        element.getDecorator('positiveInteger').should.not.be.null;
        element.getDecorator('positiveInteger').getArguments()[0].should.equal(1);

        element.getDecorator('negativeInteger').should.not.be.null;
        element.getDecorator('negativeInteger').getArguments()[0].should.equal(-1);

        element.getDecorator('positiveDouble').should.not.be.null;
        element.getDecorator('positiveDouble').getArguments()[0].should.equal(10.2);

        element.getDecorator('negativeDouble').should.not.be.null;
        element.getDecorator('negativeDouble').getArguments()[0].should.equal(-10.2);

        element.getDecorator('booleanFalse').should.not.be.null;
        element.getDecorator('booleanFalse').getArguments()[0].should.equal(false);

        element.getDecorator('booleanTrue').should.not.be.null;
        element.getDecorator('booleanTrue').getArguments()[0].should.equal(true);

        element.getDecorator('all').should.not.be.null;
        element.getDecorator('all').getArguments().length.should.equal(7);

        (element.getDecorator('missing') === null).should.be.true;
    };

    describe('#grammar', () => {

        it('should allow all valid syntax and attach to model elements', () => {

            const modelManager = new ModelManager();
            Util.addComposerModel(modelManager);
            let modelDefinitions = fs.readFileSync('test/data/decorators/model.cto', 'utf8');
            const modelFile = modelManager.addCTOModel(modelDefinitions);
            const introspector = new Introspector(modelManager);

            modelFile.getDecorators().length.should.equal(2);
            modelFile.getDecorator('noargs').should.not.be.null;
            modelFile.getDecorator('noargs').getArguments().length.should.equal(0);
            modelFile.getDecorator('parens').should.not.be.null;
            modelFile.getDecorator('parens').getArguments().length.should.equal(0);

            const car = introspector.getClassDeclaration('org.acme@1.0.0.Car');
            checkAll(car, 'asset');

            const driver = introspector.getClassDeclaration('org.acme@1.0.0.Driver');
            driver.getDecorator('bar').getArguments()[0].should.equal('participant');

            const email = driver.getProperty('email');
            checkAll(email, 'string');

            const myDouble = driver.getProperty('myDouble');
            myDouble.getDecorator('bar').getArguments()[0].should.equal('double');

            const myInt = driver.getProperty('myInt');
            myInt.getDecorator('bar').getArguments()[0].should.equal('integer');

            const myLong = driver.getProperty('myLong');
            myLong.getDecorator('bar').getArguments()[0].should.equal('long');

            const myDateTime = driver.getProperty('myDateTime');
            myDateTime.getDecorator('bar').getArguments()[0].should.equal('dateTime');

            const myBoolean = driver.getProperty('myBoolean');
            myBoolean.getDecorator('bar').getArguments()[0].should.equal('boolean');

            const myConcept = driver.getProperty('myConcept');
            myConcept.getDecorator('bar').getArguments()[0].should.equal('concept');

            const myRegulator = driver.getProperty('myRegulator');
            myRegulator.getDecorator('bar').getArguments()[0].should.equal('relationship');

            const transaction = introspector.getClassDeclaration('org.acme@1.0.0.MyTransaction');
            transaction.getDecorator('bar').getArguments()[0].should.equal('transaction');

            const event = introspector.getClassDeclaration('org.acme@1.0.0.MyEvent');
            event.getDecorator('bar').getArguments()[0].should.equal('event');

            const concept = introspector.getClassDeclaration('org.acme@1.0.0.MyConcept');
            concept.getDecorator('bar').getArguments()[0].should.equal('concept');

            const enm = introspector.getClassDeclaration('org.acme@1.0.0.MyEnum');
            enm.getDecorator('bar').getArguments()[0].should.equal('enum');
            enm.getProperty('VALUE').getDecorator('bar').getArguments()[0].should.equal('enumValue');

            const tx1 = introspector.getClassDeclaration('org.acme@1.0.0.MyTransactionIdentifier1');
            tx1.getDecorator('returns').getArguments()[0].should.deep.equal({
                name: 'MyConcept',
                type: 'Identifier',
                array: false
            });

            const tx2 = introspector.getClassDeclaration('org.acme@1.0.0.MyTransactionIdentifier2');
            tx2.getDecorator('returns').getArguments()[0].should.deep.equal({
                name: 'MyConcept',
                type: 'Identifier',
                array: true
            });

            const tx3 = introspector.getClassDeclaration('org.acme@1.0.0.MyTransactionIdentifier3');
            tx3.getDecorator('returns').getArguments()[0].should.deep.equal({
                name: 'String',
                type: 'Identifier',
                array: false
            });

            const tx4 = introspector.getClassDeclaration('org.acme@1.0.0.MyTransactionIdentifier4');
            tx4.getDecorator('returns').getArguments()[0].should.deep.equal({
                name: 'String',
                type: 'Identifier',
                array: true
            });

            const tx5 = introspector.getClassDeclaration('org.acme@1.0.0.MyTransactionIdentifier5');
            tx5.getDecorator('returns').getArguments()[0].should.be.true;
        });
    });

    describe('#validate', () => {

        it('should prevent attaching the same decorator twice', () => {

            (() => {
                const modelManager = new ModelManager();
                Util.addComposerModel(modelManager);
                let modelDefinitions = fs.readFileSync('test/data/decorators/invalid.cto', 'utf8');
                modelManager.addCTOModel(modelDefinitions);
            }).should.throw(/Duplicate decorator/);
        });

        it('should not duplicate the error message when validating an undefined type', () => {
            let error;
            try {
                const modelManager = new ModelManager({
                    decoratorValidation: {
                        missingDecorator: 'error'
                    }
                });
                Util.addComposerModel(modelManager);
                const modelDefinitions = fs.readFileSync('test/data/decorators/invalid-typeref.cto', 'utf8');
                modelManager.addCTOModel(modelDefinitions);
            } catch (err) {
                error = err;
            }
            error.should.be.an.instanceOf(Error);
            error.message.should.match(/Undeclared type "docs" in "system@1.0.0.ComposerParticipant"/);
            (error.message.match(/IllegalModelException:/g) || []).length.should.equal(0);
            (error.message.match(/File 'system\.cto'/g) || []).length.should.equal(1);
        });
        it('should not duplicate the error message when decorator has an invalid argument', () => {
            let error;
            try {
                const modelManager = new ModelManager({
                    strict: true,
                    decoratorValidation: {
                        missingDecorator: 'error',
                        invalidDecorator: 'error'
                    }
                });
                modelManager.addCTOModel(`namespace org.acme@1.0.0
concept Foo {
  o String x
}
@Foo(1)
concept A {}`, 'test.cto');
            } catch (err) {
                error = err;
            }
            error.should.be.an.instanceOf(Error);
            error.message.should.match(/Decorator Foo has invalid decorator argument/);
            (error.message.match(/IllegalModelException:/g) || []).length.should.equal(0);
            (error.message.match(/File 'test\.cto'/g) || []).length.should.equal(1);
        });
        it('should continue when a decorated type is missing and validation is set to warning', () => {
            const modelManager = new ModelManager({
                decoratorValidation: {
                    missingDecorator: 'warning'
                }
            });
            Util.addComposerModel(modelManager);
            const modelDefinitions = fs.readFileSync('test/data/decorators/invalid-typeref.cto', 'utf8');

            (() => modelManager.addCTOModel(modelDefinitions)).should.not.throw();
        });

        const missingDecorator = `namespace test@1.0.0
@Unknown
concept Person {}`;
        const invalidDecorator = `namespace test@1.0.0
import concerto.decorator@1.0.0.Decorator
concept Term extends Decorator { o String name }
@Term(1)
concept Person {}`;

        // Watch the transports, not Logger.dispatch: a level without a transport prints nothing
        const logWith = (option, level, model) => {
            const transport = { error: sandbox.stub(), warn: sandbox.stub(), info: sandbox.stub() };
            sandbox.replace(Logger, 'transports', [transport]);
            new ModelManager({ decoratorValidation: { [option]: level } }).addCTOModel(model, 'test.cto');
            return transport;
        };

        ['warn', 'warning'].forEach(level => {
            it(`should log a warning for a missing decorator when validation is set to ${level}`, () => {
                logWith('missingDecorator', level, missingDecorator).warn.calledOnce.should.be.true;
            });

            it(`should log a warning for an invalid decorator when validation is set to ${level}`, () => {
                logWith('invalidDecorator', level, invalidDecorator).warn.calledOnce.should.be.true;
            });
        });

        it('should log nothing when validation is set to off', () => {
            const transport = logWith('invalidDecorator', 'off', invalidDecorator);
            Object.values(transport).forEach(log => log.called.should.be.false);
        });
        it('should fail to validate type refs that are not defined locally', () => {

            (() => {
                const modelManager = new ModelManager({
                    decoratorValidation: {
                        missingDecorator: 'error'
                    }
                });
                Util.addComposerModel(modelManager);
                let modelDefinitions = fs.readFileSync('test/data/decorators/invalid-typeref.cto', 'utf8');
                modelManager.addCTOModel(modelDefinitions);
            }).should.throw(/Undeclared type "docs" in "system@1.0.0.ComposerParticipant"/);
        });

        it('should fail to validate type refs that are not in imported namespace', () => {

            (() => {
                const modelManager = new ModelManager();
                Util.addComposerModel(modelManager);
                let modelDefinitions = fs.readFileSync('test/data/decorators/categories-empty.cto', 'utf8');
                modelManager.addCTOModel(modelDefinitions);
                modelDefinitions = fs.readFileSync('test/data/decorators/valid-typeref-imported.cto', 'utf8');
                modelManager.addCTOModel(modelDefinitions);
            }).should.throw(/Type "Ok" is not defined in namespace/);
        });

        it('should valdiate type refs that are defined locally', () => {
            const modelManager = new ModelManager();
            Util.addComposerModel(modelManager);
            let modelDefinitions = fs.readFileSync('test/data/decorators/valid-typeref.cto', 'utf8');
            modelManager.addCTOModel(modelDefinitions);
        });

        it('should valdiate type refs that are imported', () => {
            const modelManager = new ModelManager();
            Util.addComposerModel(modelManager);
            let modelDefinitions = fs.readFileSync('test/data/decorators/categories.cto', 'utf8');
            modelManager.addCTOModel(modelDefinitions);
            modelDefinitions = fs.readFileSync('test/data/decorators/valid-typeref-imported.cto', 'utf8');
            modelManager.addCTOModel(modelDefinitions);
        });
    });

    describe('#factories', () => {

        it('should let a factory specify a decorator implementation', () => {

            const decoratorFactory = new (class MyDecoratorFactory extends DecoratorFactory {
                /**
                 * Process the decorator, and return a specific implementation class for that
                 * decorator, or return null if this decorator is not handled by this processor.
                 * @abstract
                 * @param {ClassDeclaration | Property} parent - the owner of this property
                 * @param {Object} ast - The AST created by the parser
                 * @return {Decorator} The decorator.
                 */
                newDecorator(parent, ast) {
                    if (ast.name !== 'bar') {
                        return null;
                    }
                    return new (class MyDecorator extends Decorator {
                        /**
                         * Create a Decorator.
                         * @param {ClassDeclaration | Property} parent - the owner of this property
                         * @param {Object} ast - The AST created by the parser
                         * @throws {IllegalModelException}
                         */
                        constructor(parent, ast) {
                            super(parent, ast);
                        }
                        /**
                         * My method.
                         * @returns {string} returns 'woop'.
                         */
                        myMethod() {
                            return 'woop';
                        }
                    })(parent, ast);
                }
            });

            const modelManager = new ModelManager();
            Util.addComposerModel(modelManager);
            modelManager.addDecoratorFactory(decoratorFactory);
            let modelDefinitions = fs.readFileSync('test/data/decorators/model.cto', 'utf8');
            modelManager.addCTOModel(modelDefinitions);
            const introspector = new Introspector(modelManager);

            const driver = introspector.getClassDeclaration('org.acme@1.0.0.Driver');
            driver.getDecorator('bar').myMethod().should.equal('woop');

            const tx1 = introspector.getClassDeclaration('org.acme@1.0.0.MyTransactionIdentifier1');
            should.equal(tx1.getDecorator('returns').myMethod, undefined);

        });

    });

});
