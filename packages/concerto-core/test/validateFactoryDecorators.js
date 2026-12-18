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
chai.should();
const { expect } = chai;
const sinon = require('sinon');
const { Logger } = require('@accordproject/concerto-util');
const { ModelManager } = require('../src/modelmanager');
const { Decorator } = require('../src/introspect/decorator');
const { DecoratorFactory } = require('../src/introspect/decoratorfactory');
const { IllegalModelException } = require('../src/introspect/illegalmodelexception');

/**
 * A decorator with its own rule: it must have exactly one argument.
 * How it treats the generic check against the declared decorator concept
 * depends on the mode it is built with.
 */
class SingleArgumentDecorator extends Decorator {
    /**
     * Create a SingleArgumentDecorator.
     * @param {ClassDeclaration | Property} parent - the owner of this decorator
     * @param {Object} ast - The AST created by the parser
     * @param {string} mode - 'skip' to skip the generic check, 'call' to call
     * validateAgainstDecoratorDeclaration, 'super' to call super.validate()
     */
    constructor(parent, ast, mode) {
        super(parent, ast);
        this.mode = mode;
    }

    /**
     * Validate the decorator with its own rule, then the generic check if asked.
     * @throws {IllegalModelException}
     */
    validate() {
        const level = this.getParent().getModelFile().getModelManager().getDecoratorValidation().invalidDecorator;
        if (this.getArguments().length !== 1) {
            this.handleError(level, `Decorator ${this.getName()} must have exactly one argument.`);
        }
        if (this.mode === 'call') {
            this.validateAgainstDecoratorDeclaration();
        } else if (this.mode === 'super') {
            super.validate();
        }
    }
}

/**
 * A factory that builds SingleArgumentDecorator for one decorator name.
 */
class SingleArgumentDecoratorFactory extends DecoratorFactory {
    /**
     * Create the factory.
     * @param {string} name - the name of the decorator to handle
     * @param {string} mode - passed to each SingleArgumentDecorator
     */
    constructor(name, mode) {
        super();
        this.name = name;
        this.mode = mode;
    }

    /**
     * Build a SingleArgumentDecorator for the handled name, or return null.
     * @param {ClassDeclaration | Property} parent - the owner of this decorator
     * @param {Object} ast - The AST created by the parser
     * @return {Decorator | null} the decorator, or null
     */
    newDecorator(parent, ast) {
        return ast.name === this.name ? new SingleArgumentDecorator(parent, ast, this.mode) : null;
    }
}

/**
 * Create a model manager with a factory registered before any model is added.
 * @param {object} decoratorValidation - the decoratorValidation option
 * @param {string} mode - the SingleArgumentDecorator mode
 * @return {ModelManager} the model manager
 */
function createModelManager(decoratorValidation, mode) {
    const modelManager = new ModelManager({ decoratorValidation });
    modelManager.addDecoratorFactory(new SingleArgumentDecoratorFactory('Single', mode));
    return modelManager;
}

const ERRORS = { missingDecorator: 'error', invalidDecorator: 'error' };

// @Single is not declared, and its argument would not match a declaration anyway
const UNDECLARED_MODEL = `namespace test@1.0.0
concept Person {
   @Single("a")
   o String name
}`;

const TOO_MANY_ARGUMENTS_MODEL = `namespace test@1.0.0
concept Person {
   @Single("a", "b")
   o String name
}`;

// @Single is declared with a Boolean property, so a string argument is invalid
const DECLARED_MODEL = `namespace test@1.0.0
import concerto.decorator@1.0.0.Decorator
concept Single extends Decorator {
    o Boolean flag
}
concept Person {
   @Single("a")
   o String name
}`;

describe('Decorators built by a DecoratorFactory', () => {

    let sandbox;

    beforeEach(() => {
        sandbox = sinon.createSandbox();
    });

    afterEach(() => {
        sandbox.restore();
    });

    describe('#validate with its own rule', () => {

        it('should build the factory decorator', () => {
            const modelManager = createModelManager(ERRORS, 'skip');
            modelManager.addCTOModel(UNDECLARED_MODEL, 'test.cto');
            const decorator = modelManager.getType('test@1.0.0.Person').getProperty('name').getDecorator('Single');
            decorator.should.be.an.instanceOf(SingleArgumentDecorator);
        });

        it('should throw when its own rule fails and the level is error', () => {
            const modelManager = createModelManager(ERRORS, 'skip');
            expect(() => modelManager.addCTOModel(TOO_MANY_ARGUMENTS_MODEL, 'test.cto'))
                .to.throw(IllegalModelException, /Decorator Single must have exactly one argument/);
        });

        it('should log and not throw when its own rule fails and the level is warn', () => {
            const dispatch = sandbox.stub(Logger, 'dispatch');
            const modelManager = createModelManager({ invalidDecorator: 'warn' }, 'skip');
            modelManager.addCTOModel(TOO_MANY_ARGUMENTS_MODEL, 'test.cto');
            sinon.assert.calledWith(dispatch, 'warn', 'Decorator Single must have exactly one argument.');
        });

        it('should not throw when its own rule fails and decorator validation is off', () => {
            const modelManager = createModelManager(undefined, 'skip');
            modelManager.addCTOModel(TOO_MANY_ARGUMENTS_MODEL, 'test.cto');
        });
    });

    describe('#validate skipping the generic check', () => {

        it('should accept an undeclared decorator that passes its own rule', () => {
            const modelManager = createModelManager(ERRORS, 'skip');
            modelManager.addCTOModel(UNDECLARED_MODEL, 'test.cto');
        });

        it('should accept arguments that do not match the declared decorator concept', () => {
            const modelManager = createModelManager(ERRORS, 'skip');
            modelManager.addCTOModel(DECLARED_MODEL, 'test.cto');
        });
    });

    describe('#validate calling the generic check', () => {

        ['call', 'super'].forEach(mode => {

            it(`should reject an undeclared decorator (${mode})`, () => {
                const modelManager = createModelManager(ERRORS, mode);
                expect(() => modelManager.addCTOModel(UNDECLARED_MODEL, 'test.cto'))
                    .to.throw(IllegalModelException, /Single/);
            });

            it(`should reject arguments that do not match the declared decorator concept (${mode})`, () => {
                const modelManager = createModelManager(ERRORS, mode);
                expect(() => modelManager.addCTOModel(DECLARED_MODEL, 'test.cto'))
                    .to.throw(IllegalModelException, /Decorator Single has invalid decorator argument. Expected boolean/);
            });

            it(`should accept a decorator that passes both checks (${mode})`, () => {
                const modelManager = createModelManager(ERRORS, mode);
                modelManager.addCTOModel(DECLARED_MODEL.replace('@Single("a")', '@Single(true)'), 'test.cto');
            });
        });
    });

    describe('generic decorators', () => {

        it('should still reject an undeclared decorator the factory does not handle', () => {
            const modelManager = createModelManager(ERRORS, 'skip');
            expect(() => modelManager.addCTOModel(UNDECLARED_MODEL.replace('@Single', '@Other'), 'test.cto'))
                .to.throw(IllegalModelException, /Other/);
        });

        it('should still reject an undeclared decorator when no factory is registered', () => {
            const modelManager = new ModelManager({ decoratorValidation: ERRORS });
            expect(() => modelManager.addCTOModel(UNDECLARED_MODEL, 'test.cto'))
                .to.throw(IllegalModelException, /Single/);
        });

        it('should validate against the declared decorator concept in validate()', () => {
            const spy = sandbox.spy(Decorator.prototype, 'validateAgainstDecoratorDeclaration');
            const modelManager = new ModelManager({ decoratorValidation: ERRORS });
            modelManager.addCTOModel(DECLARED_MODEL.replace('@Single("a")', '@Single(true)'), 'test.cto');
            sinon.assert.calledOnce(spy);
        });
    });
});
