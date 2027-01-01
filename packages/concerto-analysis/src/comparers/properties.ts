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

import { EnumValueDeclaration, Field, ModelUtil, Property } from '@accordproject/concerto-core';
import * as semver from 'semver';
import { getDeclarationType, getPropertyType, getValidatorType } from '../compare-utils';
import { ComparerFactory } from '../comparer';

function hasDefaultValue(property: Property): boolean {
    if (!(property instanceof Field)) {
        return false;
    }
    if (property.getDefaultValue() !== null) {
        return true;
    }
    return property.isTypeScalar() && !property.isArray() && property.getScalarField().getDefaultValue() !== null;
}

const propertyAdded: ComparerFactory = (context) => ({
    compareProperty: (a, b) => {
        if (a || !b) {
            return;
        }
        const classDeclarationType = getDeclarationType(b.getParent());
        if (b instanceof EnumValueDeclaration) {
            context.report({
                key: 'enum-value-added',
                message: `The enum value "${b.getName()}" was added to the ${classDeclarationType} "${b.getParent().getName()}"`,
                element: b,
            });
            return;
        }
        const isOptional = b.isOptional();
        const hasDefault = hasDefaultValue(b);
        const required = !isOptional && !hasDefault;
        const type = getPropertyType(b);
        if (required) {
            context.report({
                key: 'required-property-added',
                message: `The required ${type} "${b.getName()}" was added to the ${classDeclarationType} "${b.getParent().getName()}"`,
                element: b,
            });
            return;
        } else {
            context.report({
                key: 'optional-property-added',
                message: `The optional ${type} "${b.getName()}" was added to the ${classDeclarationType} "${b.getParent().getName()}"`,
                element: b,
            });
            return;
        }
    }
});

const propertyRemoved: ComparerFactory = (context) => ({
    compareProperty: (a, b) => {
        if (!a || b) {
            return;
        }
        const classDeclarationType = getDeclarationType(a.getParent());
        if (a instanceof EnumValueDeclaration) {
            context.report({
                key: 'enum-value-removed',
                message: `The enum value "${a.getName()}" was removed from the ${classDeclarationType} "${a.getParent().getName()}"`,
                element: a,
            });
            return;
        }
        const isOptional = a.isOptional();
        const hasDefault = hasDefaultValue(a);
        const required = !isOptional && !hasDefault;
        const type = getPropertyType(a);
        if (required) {
            context.report({
                key: 'required-property-removed',
                message: `The required ${type} "${a.getName()}" was removed from the ${classDeclarationType} "${a.getParent().getName()}"`,
                element: a
            });
            return;
        } else {
            context.report({
                key: 'optional-property-removed',
                message: `The optional ${type} "${a.getName()}" was removed from the ${classDeclarationType} "${a.getParent().getName()}"`,
                element: a
            });
            return;
        }
    }
});

const propertyTypeChanged: ComparerFactory = (context) => ({
    compareProperty: (a, b) => {
        if (!a || !b) {
            return;
        }
        const aType = getPropertyType(a);
        const bType = getPropertyType(b);
        const classDeclarationType = getDeclarationType(a.getParent());
        if (aType !== bType) {
            context.report({
                key: 'property-type-changed',
                message: `The ${aType} "${a.getName()}" in the ${classDeclarationType} "${a.getParent().getName()}" changed type from ${aType} to ${bType}`,
                element: a
            });
            return;
        } else if (a instanceof EnumValueDeclaration || b instanceof EnumValueDeclaration) {
            return;
        }
        const aIsArray = a.isArray();
        const bIsArray = b.isArray();
        if (aIsArray && !bIsArray) {
            context.report({
                key: 'property-type-changed',
                message: `The array ${aType} "${a.getName()}" in the ${classDeclarationType} "${a.getParent().getName()}" changed type from an array ${aType} to a scalar ${aType}`,
                element: a
            });
            return;
        } else if (!aIsArray && bIsArray) {
            context.report({
                key: 'property-type-changed',
                message: `The scalar ${aType} "${a.getName()}" in the ${classDeclarationType} "${a.getParent().getName()}" changed type from a scalar ${aType} to an array ${aType}`,
                element: a
            });
            return;
        }
        const aFQTN = a.getFullyQualifiedTypeName();
        const bFQTN = b.getFullyQualifiedTypeName();
        const aTypeName = ModelUtil.getShortName(aFQTN);
        const bTypeName = ModelUtil.getShortName(bFQTN);
        if (aTypeName !== bTypeName) {
            context.report({
                key: 'property-type-changed',
                message: `The ${aType} "${a.getName()}" in the ${classDeclarationType} "${a.getParent().getName()}" changed type from "${aFQTN}" to "${bFQTN}" (type name differs)`,
                element: a
            });
            return;
        }
        const aTypeFullNamespace = ModelUtil.getNamespace(aFQTN);
        const bTypeFullNamespace = ModelUtil.getNamespace(bFQTN);
        if (!aTypeFullNamespace && !bTypeFullNamespace) {
            return;
        }
        // Removing until we support type aliasing. Until then it's not possible to have an empty namespace
        // (i.e. a primitive type) and to have the namespace change between versions
        // else if (!aTypeFullNamespace || !bTypeFullNamespace) {
        //     context.report({
        //         key: 'property-type-changed',
        //         message: `The ${aType} "${a.getName()}" in the ${classDeclarationType} "${a.getParent().getName()}" changed type from "${aFQTN}" to "${bFQTN}" (type namespace differs)`,
        //         element: a
        //     });
        //     return;
        // }
        const { name: aTypeNamespace, version: aTypeVersion } = ModelUtil.parseNamespace(aTypeFullNamespace);
        const { name: bTypeNamespace, version: bTypeVersion } = ModelUtil.parseNamespace(bTypeFullNamespace);
        if (aTypeNamespace !== bTypeNamespace) {
            context.report({
                key: 'property-type-changed',
                message: `The ${aType} "${a.getName()}" in the ${classDeclarationType} "${a.getParent().getName()}" changed type from "${aFQTN}" to "${bFQTN}" (type namespace differs)`,
                element: a
            });
            return;
        }
        // Removing until the Compare.compare function supports a non-strict modelManager
        // if (!aTypeVersion && !bTypeVersion) {
        //     return;
        // } else if (!aTypeVersion || !bTypeVersion) {
        //     context.report({
        //         key: 'property-type-changed',
        //         message: `The ${aType} "${a.getName()}" in the ${classDeclarationType} "${a.getParent().getName()}" changed type from "${aFQTN}" to "${bFQTN}" (type version incompatible)`,
        //         element: a
        //     });
        //     return;
        // }
        const versionDiff = semver.diff(aTypeVersion as string, bTypeVersion as string);
        if (versionDiff === 'major' || versionDiff === 'premajor') {
            context.report({
                key: 'property-type-changed',
                message: `The ${aType} "${a.getName()}" in the ${classDeclarationType} "${a.getParent().getName()}" changed type from "${aFQTN}" to "${bFQTN}" (type version incompatible)`,
                element: a
            });
            return;
        }
        // Up to this point, 'a' and 'b' have identical fully qualified type names with matching major and premajor versions.
        // Next, we verify whether their types differ locally, which would indicate aliasing.
        if (!versionDiff && (a.getType() !== b.getType())) {
            context.report({
                key: 'property-type-aliased',
                message: `The local type name for "${a.getName()}" in the ${classDeclarationType} "${a.getParent().getName()}" is changed from ${a.getType()} to ${b.getType()}`,
                element: a
            });
            return;
        }
    },
});

const propertyValidatorChanged: ComparerFactory = (context) => ({
    compareProperty: (a, b) => {
        if (!a || !b) {
            return;
        } else if (!(a instanceof Field)) {
            return;
        } else if (!(b instanceof Field)) {
            return;
        }
        const aValidator = a.getValidator();
        const bValidator = b.getValidator();
        const classDeclarationType = getDeclarationType(a.getParent());
        if (!aValidator && !bValidator) {
            return;
        } else if (!aValidator && bValidator) {
            const bValidatorType = getValidatorType(bValidator);
            context.report({
                key: 'property-validator-added',
                message: `A ${bValidatorType} validator was added to the field "${a.getName()}" in the ${classDeclarationType} "${a.getParent().getName()}"`,
                element: a
            });
            return;
        } else if (aValidator && !bValidator) {
            const aValidatorType = getValidatorType(aValidator);
            context.report({
                key: 'property-validator-removed',
                message: `A ${aValidatorType} validator was removed from the field "${a.getName()}" in the ${classDeclarationType} "${a.getParent().getName()}"`,
                element: a
            });
            return;
        } else if (!aValidator!.compatibleWith(bValidator)) {
            const aValidatorType = getValidatorType(aValidator!);
            context.report({
                key: 'property-validator-changed',
                message: `A ${aValidatorType} validator for the field "${a.getName()}" in the ${classDeclarationType} "${a.getParent().getName()}" was changed and is no longer compatible`,
                element: a
            });
            return;
        }
    }
});

const propertyOptionalChanged: ComparerFactory = (context) => ({
    compareProperty: (a, b) => {
        if (!a || !b) {
            return;
        }
        const aIsOptional = a.isOptional();
        const bIsOptional = b.isOptional();
        if (aIsOptional === bIsOptional) {
            return;
        }
        if(aIsOptional && !bIsOptional) {
            const classDeclarationType = getDeclarationType(a.getParent());
            const type = getPropertyType(a);
            context.report({
                key: 'optional-to-required-property',
                message: `The optional ${type} "${a.getName()}" was changed to be required in the ${classDeclarationType} "${a.getParent().getName()}"`,
                element: a,
            });
            return;
        }else{
            const classDeclarationType = getDeclarationType(a.getParent());
            const type = getPropertyType(a);
            context.report({
                key: 'required-to-optional-property',
                message: `The required ${type} "${a.getName()}" was changed to be optional in the ${classDeclarationType} "${a.getParent().getName()}"`,
                element: a,
            });
            return;
        }
    }
});

const propertyDefaultChanged: ComparerFactory = (context) => ({
    compareProperty: (a, b) => {
        if (!a || !b) {return;}

        const aAST = JSON.parse(JSON.stringify(a.ast));
        const bAST = JSON.parse(JSON.stringify(b.ast));
        const aDefaultValue = aAST.defaultValue ?? null;
        const bDefaultValue = bAST.defaultValue ?? null;

        if (aDefaultValue === bDefaultValue) {return;}

        const changeType = aDefaultValue === null ? 'added'
            : bDefaultValue === null ? 'removed' : 'changed';
        const classDeclarationType = getDeclarationType(a.getParent());
        context.report({
            key: `property-default-value-${changeType}`,
            message: changeType === 'added' ? `Default value "${bDefaultValue}" added to property "${a.getName()}" in the ${classDeclarationType} "${a.getParent().getName()}"`
                : changeType === 'removed' ? `Default value "${aDefaultValue}" removed from property "${a.getName()}" in the ${classDeclarationType} "${a.getParent().getName()}"`
                    : `Default value changed from "${aDefaultValue}" to "${bDefaultValue}" in property "${a.getName()}" in the ${classDeclarationType} "${a.getParent().getName()}"`,
            element: a.getName()
        });
    }
});

const propertySizeValidatorChanged: ComparerFactory = (context) => ({
    compareProperty: (a, b) => {
        if (!a || !b || a instanceof EnumValueDeclaration || b instanceof EnumValueDeclaration) {
            return;
        }
        const aValidator = a.getSizeValidator();
        const bValidator = b.getSizeValidator();
        const classDeclarationType = getDeclarationType(a.getParent());
        if (!aValidator && !bValidator) {
            return;
        } else if (!aValidator && bValidator) {
            context.report({
                key: 'property-validator-added',
                message: `A collection size validator was added to the ${getPropertyType(a)} "${a.getName()}" in the ${classDeclarationType} "${a.getParent().getName()}"`,
                element: a
            });
        } else if (aValidator && !bValidator) {
            context.report({
                key: 'property-validator-removed',
                message: `A collection size validator was removed from the ${getPropertyType(a)} "${a.getName()}" in the ${classDeclarationType} "${a.getParent().getName()}"`,
                element: a
            });
        } else if (!aValidator!.compatibleWith(bValidator)) {
            context.report({
                key: 'property-validator-changed',
                message: `A collection size validator for the ${getPropertyType(a)} "${a.getName()}" in the ${classDeclarationType} "${a.getParent().getName()}" was changed and is no longer compatible`,
                element: a
            });
        } else if (aValidator!.getMinSize() !== bValidator!.getMinSize() || aValidator!.getMaxSize() !== bValidator!.getMaxSize()) {
            context.report({
                key: 'property-validator-loosened',
                message: `A collection size validator for the ${getPropertyType(a)} "${a.getName()}" in the ${classDeclarationType} "${a.getParent().getName()}" was loosened`,
                element: a
            });
        }
    }
});

export const propertyComparerFactories = [propertyAdded, propertyRemoved, propertyTypeChanged, propertyValidatorChanged, propertySizeValidatorChanged, propertyOptionalChanged, propertyDefaultChanged];
