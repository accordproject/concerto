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

import { MapKeyType, MapValueType } from '@accordproject/concerto-core';
import { ComparerFactory } from '../comparer';
import { getFullyQualifiedTypeNameChange, TYPE_NAME_CHANGE_REASONS } from '../compare-utils';

/**
 * Builds the finding message for a map key or value whose type changed incompatibly,
 * or returns undefined if the change is compatible. A change of short type name keeps
 * the original message; a change of namespace or major namespace version (where the
 * short name is unchanged) reports both fully qualified type names.
 * @param {string} element 'key' or 'value'
 * @param {MapKeyType | MapValueType} a the map element in the original model
 * @param {MapKeyType | MapValueType} b the map element in the new model
 * @returns {string | undefined} the finding message, or undefined if compatible
 */
function getMapTypeChangeMessage(element: 'key' | 'value', a: MapKeyType | MapValueType, b: MapKeyType | MapValueType): string | undefined {
    if (a.getType() !== b.getType()) {
        return `The map ${element} type was changed to "${b.getType()}"`;
    }
    const aFQTN = a.getFullyQualifiedTypeName();
    const bFQTN = b.getFullyQualifiedTypeName();
    const typeNameChange = getFullyQualifiedTypeNameChange(aFQTN, bFQTN);
    if (!typeNameChange) {
        return undefined;
    }
    return `The map ${element} type was changed from "${aFQTN}" to "${bFQTN}" (${TYPE_NAME_CHANGE_REASONS[typeNameChange]})`;
}

const mapDeclarationTypeChanged: ComparerFactory = (context) => ({
    compareMapDeclaration: (a, b) => {

        if (!a || !b) {
            return;
        }

        const keyMessage = getMapTypeChangeMessage('key', a.getKey(), b.getKey());
        if (keyMessage) {
            context.report({
                key: 'map-key-type-changed',
                message: keyMessage,
                element: b
            });
        }

        const valueMessage = getMapTypeChangeMessage('value', a.getValue(), b.getValue());
        if (valueMessage) {
            context.report({
                key: 'map-value-type-changed',
                message: valueMessage,
                element: b
            });
        }
    },
});

export const mapDeclarationComparerFactories = [mapDeclarationTypeChanged];
