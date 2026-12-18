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

// Types needed for TypeScript generation.
/* eslint-disable no-unused-vars */
import type Decorated from './decorated';
import type { AstNode } from './decorated';
import type Decorator from './decorator';
/* eslint-enable no-unused-vars */

/**
 * A base class for a factory that processes a decorator and returns a
 * specific implementation class for that decorator.
 *
 * Register a factory with the `decoratorFactories` model manager option, or
 * with `ModelManager.addDecoratorFactory()` before adding the models whose
 * decorators it should build. The decorators it returns can
 * override {@link Decorator#validate} to add their own validation.
 * @abstract
 * @class
 * @memberof module:concerto-core
 */
class DecoratorFactory {
    /**
     * Process the decorator, and return a specific implementation class for that
     * decorator, or return null if this decorator is not handled by this processor.
     * @abstract
     * @param {ClassDeclaration | Property} parent - the owner of this property
     * @param {Object} ast - The AST created by the parser
     * @return {Decorator | null} The decorator, or null if this factory does not handle it.
     */
    newDecorator(parent: Decorated, ast: AstNode): Decorator | null {
        throw new Error('abstract function called');
    }

}

export { DecoratorFactory };
export default DecoratorFactory;
