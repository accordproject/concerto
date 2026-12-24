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

import { ClassDeclaration, ModelUtil } from '@accordproject/concerto-core';
import * as semver from 'semver';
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

const classDeclarationSuperTypeChanged: ComparerFactory = (context) => ({
    compareClassDeclaration: (a, b) => {
        if (!a || !b || !a.isClassDeclaration?.() || !b.isClassDeclaration?.()) {
            return;
        }
        const aType = getDeclarationType(a);
        const bType = getDeclarationType(b);
        if (aType !== bType) {
            return;
        }

        const aSuper = (a as ClassDeclaration).getSuperType();
        const bSuper = (b as ClassDeclaration).getSuperType();
        if (aSuper === bSuper) {
            return;
        }

        if (!aSuper && bSuper) {
            context.report({
                key: 'class-declaration-supertype-changed',
                message: `The ${aType} "${a.getName()}" added supertype "${bSuper}"`,
                element: a
            });
            return;
        }

        if (aSuper && !bSuper) {
            context.report({
                key: 'class-declaration-supertype-changed',
                message: `The ${aType} "${a.getName()}" removed supertype "${aSuper}"`,
                element: a
            });
            return;
        }

        // Both aSuper and bSuper are non-null strings here; check FQTN compatibility.
        const aShort = ModelUtil.getShortName(aSuper!);
        const bShort = ModelUtil.getShortName(bSuper!);
        if (aShort !== bShort) {
            context.report({
                key: 'class-declaration-supertype-changed',
                message: `The ${aType} "${a.getName()}" changed supertype from "${aSuper}" to "${bSuper}"`,
                element: a
            });
            return;
        }

        const { name: aNsName, version: aVersion } = ModelUtil.parseNamespace(ModelUtil.getNamespace(aSuper!));
        const { name: bNsName, version: bVersion } = ModelUtil.parseNamespace(ModelUtil.getNamespace(bSuper!));
        if (aNsName !== bNsName) {
            context.report({
                key: 'class-declaration-supertype-changed',
                message: `The ${aType} "${a.getName()}" changed supertype from "${aSuper}" to "${bSuper}"`,
                element: a
            });
            return;
        }

        const versionDiff = aVersion && bVersion ? semver.diff(aVersion, bVersion) : null;
        if (versionDiff === 'major' || versionDiff === 'premajor') {
            context.report({
                key: 'class-declaration-supertype-changed',
                message: `The ${aType} "${a.getName()}" changed supertype from "${aSuper}" to "${bSuper}"`,
                element: a
            });
        }
    }
});

export const classDeclarationComparerFactories = [classDeclarationAdded, classDeclarationRemoved, classDeclarationTypeChanged, classDeclarationSuperTypeChanged];
