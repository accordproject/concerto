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

import { ComparerFactory } from '../comparer';

const mapDeclarationTypeChanged: ComparerFactory = (context) => ({
    compareMapDeclaration: (a, b) => {

        if (!a || !b) {
            return;
        }

        if(a.getKey().getType() !== b.getKey().getType()) {
            context.report({
                key: 'map-key-type-changed',
                message: `The map key type was changed to "${b.getKey().getType()}"`,
                element: a
            });
        }

        const aVal = a.getValue();
        const bVal = b.getValue();

        if(aVal.getType() !== bVal.getType()) {
            context.report({
                key: 'map-value-type-changed',
                message: `The map value type was changed to "${bVal.getType()}"`,
                element: a
            });
        } else if (aVal.isRelationship() !== bVal.isRelationship()) {
            const aType = aVal.isRelationship() ? 'relationship' : 'field';
            const bType = bVal.isRelationship() ? 'relationship' : 'field';
            context.report({
                key: 'map-value-type-changed',
                message: `The map value type was changed from ${aType} to ${bType}`,
                element: a
            });
        }
    },
});

export const mapDeclarationComparerFactories = [mapDeclarationTypeChanged];
