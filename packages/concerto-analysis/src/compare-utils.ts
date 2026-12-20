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

import { ClassDeclaration, Declaration, EnumValueDeclaration, Field, MapDeclaration, ModelUtil, ScalarDeclaration, NumberValidator, Property, RelationshipDeclaration, StringValidator, Validator } from '@accordproject/concerto-core';
import * as semver from 'semver';

/**
 * The way in which a fully qualified type name changed between two model versions.
 * - `type-name`: the short type name differs
 * - `namespace`: the short type name is the same but the namespace name differs
 * - `major-version`: the namespace name is the same but its version changed by a major (or premajor) increment
 */
export type FullyQualifiedTypeNameChange = 'type-name' | 'namespace' | 'major-version';

/**
 * Human readable reasons for each kind of fully qualified type name change,
 * used as a suffix in finding messages.
 */
export const TYPE_NAME_CHANGE_REASONS: Record<FullyQualifiedTypeNameChange, string> = {
    'type-name': 'type name differs',
    'namespace': 'type namespace differs',
    'major-version': 'type version incompatible',
};

/**
 * Compares two fully qualified type names and reports whether the change between
 * them is incompatible. Minor and patch namespace version changes are compatible.
 * Primitive types have no namespace and are compared by name only.
 * @param {string} aFQTN the fully qualified type name in the original model
 * @param {string} bFQTN the fully qualified type name in the new model
 * @returns {FullyQualifiedTypeNameChange | undefined} the incompatible change, or undefined if compatible
 */
export function getFullyQualifiedTypeNameChange(aFQTN: string, bFQTN: string): FullyQualifiedTypeNameChange | undefined {
    if (ModelUtil.getShortName(aFQTN) !== ModelUtil.getShortName(bFQTN)) {
        return 'type-name';
    }
    const aTypeFullNamespace = ModelUtil.getNamespace(aFQTN);
    const bTypeFullNamespace = ModelUtil.getNamespace(bFQTN);
    if (!aTypeFullNamespace && !bTypeFullNamespace) {
        return undefined;
    }
    const { name: aTypeNamespace, version: aTypeVersion } = ModelUtil.parseNamespace(aTypeFullNamespace);
    const { name: bTypeNamespace, version: bTypeVersion } = ModelUtil.parseNamespace(bTypeFullNamespace);
    if (aTypeNamespace !== bTypeNamespace) {
        return 'namespace';
    }
    const versionDiff = semver.diff(aTypeVersion as string, bTypeVersion as string);
    if (versionDiff === 'major' || versionDiff === 'premajor') {
        return 'major-version';
    }
    return undefined;
}

export function getDeclarationType(declaration: Declaration) {
    if (declaration instanceof ClassDeclaration) {
        if (declaration.isAsset()) {
            return 'asset';
        } else if (declaration.isConcept()) {
            return 'concept';
        } else if (declaration.isEnum()) {
            return 'enum';
        } else if (declaration.isEvent()) {
            return 'event';
        } else if (declaration.isParticipant()) {
            return 'participant';
        } else if (declaration.isTransaction()) {
            return 'transaction';
        } else {
            throw new Error(`unknown class declaration type "${declaration}"`);
        }
    } else if (declaration instanceof MapDeclaration) {
        return 'map';
    } else if (declaration instanceof ScalarDeclaration) {
        return 'scalar';
    }
    else {
        throw new Error(`unknown declaration type "${declaration}"`);
    }
}

export function getPropertyType(property: Property) {
    if (property instanceof Field) {
        return 'field';
    } else if (property instanceof RelationshipDeclaration) {
        return 'relationship';
    } else if (property instanceof EnumValueDeclaration) {
        return 'enum value';
    } else {
        throw new Error(`unknown property type "${property}"`);
    }
}

export function getValidatorType(validator: Validator) {
    if (validator instanceof NumberValidator) {
        return 'number';
    } else if (validator instanceof StringValidator) {
        return 'string';
    } else {
        throw new Error(`unknown validator type "${validator}"`);
    }
}
