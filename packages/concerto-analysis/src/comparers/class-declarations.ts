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

import { ClassDeclaration } from '@accordproject/concerto-core';
import { getDeclarationType } from '../compare-utils';
import { ComparerFactory } from '../comparer';

// todo rename to declaration.ts , rename all classDeclaration -> declaration
const classDeclarationAdded: ComparerFactory = (context) => ({
    compareClassDeclaration: (a, b) => {
        if (a || !b) {
            return;
        }
        const type = getDeclarationType(b);
        context.report({
            key: 'class-declaration-added',
            message: `The ${type} "${b.getName()}" was added`,
            element: b
        });
    }
});

const classDeclarationRemoved: ComparerFactory = (context) => ({
    compareClassDeclaration: (a, b) => {
        if (!a || b) {
            return;
        }
        const type = getDeclarationType(a);
        context.report({
            key: 'class-declaration-removed',
            message: `The ${type} "${a.getName()}" was removed`,
            element: a
        });
    }
});

const classDeclarationTypeChanged: ComparerFactory = (context) => ({
    compareClassDeclaration: (a, b) => {
        if (!a || !b) {
            return;
        }
        const aType = getDeclarationType(a);
        const bType = getDeclarationType(b);
        if (aType === bType) {
            return;
        }
        context.report({
            key: 'class-declaration-type-changed',
            message: `The ${aType} "${a.getName()}" changed type from ${aType} to ${bType}`,
            element: a
        });
    }
});

// Only the field named by the declaration's own `identified by` clause: an identifier that comes
// from a super type is not considered, and neither is a bare `identified`, because that adds a
// `$identifier` property whose addition or removal the property comparers already report.
const getOwnIdentifyingField = (declaration: ClassDeclaration) =>
    declaration.isExplicitlyIdentified() ? declaration.getIdentifierFieldName() : null;

const classDeclarationIdentifierChanged: ComparerFactory = (context) => ({
    compareClassDeclaration: (a, b) => {
        if (!(a instanceof ClassDeclaration) || !(b instanceof ClassDeclaration)) {
            return;
        }
        const aField = getOwnIdentifyingField(a);
        const bField = getOwnIdentifyingField(b);
        if (aField === bField) {
            return;
        }
        const subject = `The ${getDeclarationType(a)} "${a.getName()}"`;
        let message = `${subject} is now identified by "${bField}" instead of "${aField}"`;
        if (!aField) {
            message = `${subject} is now identified by "${bField}"`;
        } else if (!bField) {
            message = `${subject} is no longer identified by "${aField}"`;
        }
        context.report({ key: 'class-declaration-identifier-changed', message, element: a });
    }
});

const classDeclarationAbstractChanged: ComparerFactory = (context) => ({
    compareClassDeclaration: (a, b) => {
        if (!(a instanceof ClassDeclaration) || !(b instanceof ClassDeclaration)) {
            return;
        }
        if (a.isAbstract() === b.isAbstract()) {
            return;
        }
        const [from, to] = a.isAbstract() ? ['abstract', 'concrete'] : ['concrete', 'abstract'];
        context.report({
            key: `class-declaration-${from}-to-${to}`,
            message: `The ${getDeclarationType(a)} "${a.getName()}" was changed from ${from} to ${to}`,
            element: a
        });
    }
});

export const classDeclarationComparerFactories = [
    classDeclarationAdded,
    classDeclarationRemoved,
    classDeclarationTypeChanged,
    classDeclarationIdentifierChanged,
    classDeclarationAbstractChanged
];
