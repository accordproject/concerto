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

const XRegExp = require('xregexp');
const { Decorator } = require('../src/introspect/decorator');
const { DecoratorFactory } = require('../src/introspect/decoratorfactory');
const { DecoratorManager } = require('../src/decoratormanager');
const { ModelManager } = require('../src/modelmanager');
const { BaseModelManager } = require('../src/basemodelmanager');
const { ModelLoader } = require('../src/modelloader');

const chai = require('chai');
chai.should();
const expect = chai.expect;

const MODEL = `namespace test@1.0.0

@Custom("hello")
@Other
concept Thing {
  @Custom("prop")
  o String name
}

concept Other {
  o String value
}
`;

/**
 * A decorator built by CustomDecoratorFactory.
 */
class CustomDecorator extends Decorator {}

/**
 * Builds a CustomDecorator for every @Custom decorator.
 */
class CustomDecoratorFactory extends DecoratorFactory {
    /**
     * @param {*} parent - the owner of the decorator
     * @param {*} ast - the decorator AST
     * @returns {Decorator|null} a CustomDecorator for @Custom, otherwise null
     */
    newDecorator(parent, ast) {
        return ast.name === 'Custom' ? new CustomDecorator(parent, ast) : null;
    }
}

const DCS = {
    $class: 'org.accordproject.decoratorcommands@0.4.0.DecoratorCommandSet',
    name: 'test',
    version: '1.0.0',
    commands: [
        {
            $class: 'org.accordproject.decoratorcommands@0.4.0.Command',
            type: 'UPSERT',
            target: {
                $class: 'org.accordproject.decoratorcommands@0.4.0.CommandTarget',
                namespace: 'test@1.0.0',
                declaration: 'Thing'
            },
            decorator: {
                $class: 'concerto.metamodel@1.0.0.Decorator',
                name: 'Added',
                arguments: []
            }
        }
    ]
};

const DECORATOR_VALIDATION = { missingDecorator: 'off', invalidDecorator: 'off' };
const DEFAULT_DECORATOR_VALIDATION = { missingDecorator: undefined, invalidDecorator: undefined };

/**
 * Asserts that the @Custom decorators in a model manager were built by the factory.
 * @param {ModelManager} modelManager - the model manager to check
 */
function assertCustomDecorators(modelManager) {
    const thing = modelManager.getType('test@1.0.0.Thing');
    thing.getDecorator('Custom').should.be.an.instanceOf(CustomDecorator);
    thing.getDecorator('Other').should.not.be.an.instanceOf(CustomDecorator);
    thing.getProperty('name').getDecorator('Custom').should.be.an.instanceOf(CustomDecorator);
}

describe('Decorator factories as a ModelManager option', () => {

    describe('#constructor', () => {
        it('should apply a factory passed as an option to models added afterwards', () => {
            const modelManager = new ModelManager({ decoratorFactories: [new CustomDecoratorFactory()] });
            modelManager.addCTOModel(MODEL, 'test.cto');
            assertCustomDecorators(modelManager);
        });

        it('should apply a factory passed as an option to a BaseModelManager', () => {
            const factory = new CustomDecoratorFactory();
            const modelManager = new BaseModelManager({ decoratorFactories: [factory] });
            modelManager.getDecoratorFactories().should.have.ordered.members([factory]);
        });

        it('should copy the option array rather than alias it', () => {
            const factory = new CustomDecoratorFactory();
            const factories = [factory];
            const modelManager = new ModelManager({ decoratorFactories: factories });
            modelManager.getDecoratorFactories().should.not.equal(factories);

            modelManager.addDecoratorFactory(new CustomDecoratorFactory());
            factories.should.have.length(1);

            factories.push(new CustomDecoratorFactory());
            modelManager.getDecoratorFactories().should.have.length(2);
        });

        it('should have no factories when the option is undefined', () => {
            const modelManager = new ModelManager({ decoratorFactories: undefined });
            modelManager.getDecoratorFactories().should.deep.equal([]);
            modelManager.addCTOModel(MODEL, 'test.cto');
            modelManager.getType('test@1.0.0.Thing').getDecorator('Custom').should.not.be.an.instanceOf(CustomDecorator);
        });

        it('should have no factories when the option is an empty array', () => {
            const modelManager = new ModelManager({ decoratorFactories: [] });
            modelManager.getDecoratorFactories().should.deep.equal([]);
            modelManager.addCTOModel(MODEL, 'test.cto');
            modelManager.getType('test@1.0.0.Thing').getDecorator('Custom').should.not.be.an.instanceOf(CustomDecorator);
        });

        it('should keep factories added with addDecoratorFactory after the option', () => {
            const first = new CustomDecoratorFactory();
            const second = new CustomDecoratorFactory();
            const modelManager = new ModelManager({ decoratorFactories: [first] });
            modelManager.addDecoratorFactory(second);
            modelManager.getDecoratorFactories().should.have.ordered.members([first, second]);
        });
    });

    describe('#ModelLoader', () => {
        it('should pass the factories through to the model manager it creates', async () => {
            const modelManager = await ModelLoader.loadModelManagerFromModelFiles([MODEL], ['test.cto'], {
                offline: true,
                decoratorFactories: [new CustomDecoratorFactory()]
            });
            assertCustomDecorators(modelManager);
        });
    });

    describe('derived model managers', () => {
        const createWithOption = () => {
            const modelManager = new ModelManager({
                decoratorFactories: [new CustomDecoratorFactory()],
                decoratorValidation: DECORATOR_VALIDATION,
                regExp: XRegExp
            });
            modelManager.addCTOModel(MODEL, 'test.cto');
            return modelManager;
        };

        const createWithAddDecoratorFactory = () => {
            const modelManager = new ModelManager({
                decoratorValidation: DECORATOR_VALIDATION,
                regExp: XRegExp
            });
            modelManager.addDecoratorFactory(new CustomDecoratorFactory());
            modelManager.addCTOModel(MODEL, 'test.cto');
            return modelManager;
        };

        [
            ['the decoratorFactories option', createWithOption],
            ['addDecoratorFactory', createWithAddDecoratorFactory]
        ].forEach(([how, create]) => {
            describe(`with a factory registered through ${how}`, () => {
                it('should keep factories in BaseModelManager.filter', () => {
                    const source = create();
                    assertCustomDecorators(source);
                    const filtered = source.filter(() => true);
                    filtered.getDecoratorFactories().should.have.ordered.members(source.getDecoratorFactories());
                    filtered.getDecoratorFactories().should.not.equal(source.getDecoratorFactories());
                    assertCustomDecorators(filtered);
                });

                it('should keep factories in DecoratorManager.decorateModels', () => {
                    const source = create();
                    const decorated = DecoratorManager.decorateModels(source, DCS);
                    decorated.should.not.equal(source);
                    decorated.getType('test@1.0.0.Thing').getDecorator('Added').should.not.be.null;
                    decorated.getDecoratorFactories().should.have.ordered.members(source.getDecoratorFactories());
                    assertCustomDecorators(decorated);
                });

                it('should keep factories, but not decorator validation, in DecoratorManager.extractDecorators', () => {
                    const source = create();
                    const result = DecoratorManager.extractDecorators(source, { removeDecoratorsFromModel: false });
                    result.modelManager.getDecoratorFactories().should.have.ordered.members(source.getDecoratorFactories());
                    result.modelManager.getDecoratorValidation().should.deep.equal(DEFAULT_DECORATOR_VALIDATION);
                    result.modelManager.options.regExp.should.equal(XRegExp);
                    assertCustomDecorators(result.modelManager);
                });

                it('should keep factories, but not decorator validation, in DecoratorManager.extractVocabularies', () => {
                    const source = create();
                    const result = DecoratorManager.extractVocabularies(source, { removeDecoratorsFromModel: true });
                    result.modelManager.getDecoratorFactories().should.have.ordered.members(source.getDecoratorFactories());
                    result.modelManager.getDecoratorValidation().should.deep.equal(DEFAULT_DECORATOR_VALIDATION);
                    assertCustomDecorators(result.modelManager);
                });

                it('should keep factories, but not decorator validation, in DecoratorManager.extractNonVocabDecorators', () => {
                    const source = create();
                    const result = DecoratorManager.extractNonVocabDecorators(source, { removeDecoratorsFromModel: false });
                    result.modelManager.getDecoratorFactories().should.have.ordered.members(source.getDecoratorFactories());
                    result.modelManager.getDecoratorValidation().should.deep.equal(DEFAULT_DECORATOR_VALIDATION);
                    assertCustomDecorators(result.modelManager);
                });
            });
        });

        it('should not share the factory array between a source and a derived manager', () => {
            const source = createWithOption();
            const filtered = source.filter(() => true);
            filtered.addDecoratorFactory(new CustomDecoratorFactory());
            source.getDecoratorFactories().should.have.length(1);
            filtered.getDecoratorFactories().should.have.length(2);
        });

        it('should derive managers with no factories when the source has none', () => {
            const source = new ModelManager();
            source.addCTOModel(MODEL, 'test.cto');
            source.filter(() => true).getDecoratorFactories().should.deep.equal([]);
            DecoratorManager.decorateModels(source, DCS).getDecoratorFactories().should.deep.equal([]);
            const extracted = DecoratorManager.extractDecorators(source, {}).modelManager;
            extracted.getDecoratorFactories().should.deep.equal([]);
            expect(extracted.getType('test@1.0.0.Thing').getDecorator('Custom')).to.not.be.an.instanceOf(CustomDecorator);
        });

        it('should give a derived manager its own copy of the factories in its options', () => {
            const source = createWithOption();
            const filtered = source.filter(() => true);
            const decorated = DecoratorManager.decorateModels(source, DCS);
            filtered.options.decoratorFactories.should.not.equal(source.getDecoratorFactories());
            decorated.options.decoratorFactories.should.not.equal(source.getDecoratorFactories());
            source.addDecoratorFactory(new CustomDecoratorFactory());
            filtered.options.decoratorFactories.should.have.length(1);
            decorated.options.decoratorFactories.should.have.length(1);
        });

        ['extractDecorators', 'extractVocabularies', 'extractNonVocabDecorators'].forEach(method => {
            it(`should not reject, in ${method}, a model the source accepted without validating it`, () => {
                const source = new ModelManager({
                    decoratorFactories: [new CustomDecoratorFactory()],
                    decoratorValidation: { missingDecorator: 'error', invalidDecorator: 'error' }
                });
                // @Undeclared has no declaring concept, so validation at 'error' would reject it
                source.addCTOModel('namespace test@1.0.0\n@Undeclared("x")\nconcept Thing { o String name }', 'test.cto', true);
                const result = DecoratorManager[method](source, { removeDecoratorsFromModel: false });
                result.modelManager.getType('test@1.0.0.Thing').should.not.be.null;
            });
        });
    });

    describe('system models', () => {
        /**
         * Builds a CustomDecorator for every decorator, whatever its name.
         */
        class CatchAllDecoratorFactory extends DecoratorFactory {
            /**
             * @param {*} parent - the owner of the decorator
             * @param {*} ast - the decorator AST
             * @returns {Decorator} a CustomDecorator
             */
            newDecorator(parent, ast) {
                return new CustomDecorator(parent, ast);
            }
        }

        /**
         * Returns every decorator in the model manager's system model files.
         * @param {ModelManager} modelManager - the model manager
         * @returns {Decorator[]} the decorators
         */
        function systemDecorators(modelManager) {
            const files = modelManager.getModelFiles(true).filter(mf => mf.isSystemModelFile());
            files.should.not.be.empty;
            return files.flatMap(mf => [
                ...mf.getDecorators(),
                ...mf.getAllDeclarations().flatMap(d => [
                    ...d.getDecorators(),
                    ...(d.getProperties ? d.getProperties().flatMap(p => p.getDecorators()) : [])
                ])
            ]);
        }

        it('should not apply factories to system models, whether registered as an option or after a filter', () => {
            const modelManager = new ModelManager({ decoratorFactories: [new CatchAllDecoratorFactory()] });
            modelManager.addCTOModel(MODEL, 'test.cto');
            modelManager.getType('test@1.0.0.Thing').getDecorator('Other').should.be.an.instanceOf(CustomDecorator);

            const decorators = systemDecorators(modelManager);
            decorators.should.not.be.empty;
            decorators.forEach(d => d.should.not.be.an.instanceOf(CustomDecorator));
            systemDecorators(modelManager.filter(() => true)).forEach(d => d.should.not.be.an.instanceOf(CustomDecorator));
        });
    });
});
