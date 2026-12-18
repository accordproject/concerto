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

const { DecoratorFactory } = require('../../src/introspect/decoratorfactory');

require('chai').should();

describe('DecoratorFactory', () => {

    let decoratorFactory;

    beforeEach(() => {
        decoratorFactory = new DecoratorFactory();
    });

    describe('#newDecorator', () => {

        it('should throw as abstract', () => {
            (() => {
                decoratorFactory.newDecorator();
            }).should.throw(/abstract function called/);
        });

        it('should throw when a subclass does not override it', () => {
            const factory = new (class extends DecoratorFactory {})();
            (() => {
                factory.newDecorator();
            }).should.throw(/abstract function called/);
        });

        it('should use the implementation of a subclass', () => {
            const decorator = {};
            const factory = new (class extends DecoratorFactory {
                /**
                 * Return the decorator.
                 * @return {Decorator} the decorator
                 */
                newDecorator() {
                    return decorator;
                }
            })();
            factory.should.be.an.instanceOf(DecoratorFactory);
            factory.newDecorator().should.equal(decorator);
        });

    });

});
