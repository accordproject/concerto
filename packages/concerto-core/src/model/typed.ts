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

import dayjs from '../dayjs-setup';
import { NullUtil as Util } from '@accordproject/concerto-util';
import ValidationException from '../serializer/validationexception';
import { checkStrictDateTime } from '../datetimeutil';

// Types needed for TypeScript generation.
/* eslint-disable no-unused-vars */
import type ClassDeclaration from '../introspect/classdeclaration';
import type BaseModelManager from '../basemodelmanager';
import type Field from '../introspect/field';
/* eslint-enable no-unused-vars */

/**
 * Factory option key for the JSON that is about to populate a new instance. Only
 * the Serializer and JSONPopulator set it; it is not exported from the package.
 * @private
 */
const POPULATION = Symbol('population');

type Population = {
    json: { [key: string]: unknown };
    strict: boolean;
};

/**
 * Object is an instance with a namespace and a type.
 *
 * This class is abstract.
 * @abstract
 * @class
 * @memberof module:concerto-core
 */
class Typed {
    $modelManager: BaseModelManager;
    $classDeclaration: ClassDeclaration;
    $namespace: string;
    $type: string;
    /**
     * Create an instance.
     * <p>
     * <strong>Note: Only to be called by framework code. Applications should
     * retrieve instances from {@link Factory}</strong>
     * </p>
     *
     * @param {ModelManager} modelManager - The ModelManager for this instance
     * @param {ClassDeclaration} classDeclaration - The class declaration for this instance.
     * @param {string} ns - The namespace this instance.
     * @param {string} type - The type this instance.
     * @protected
     */
    constructor(modelManager: BaseModelManager, classDeclaration: ClassDeclaration, ns: string, type: string) {
        this.$modelManager = modelManager;
        this.$classDeclaration = classDeclaration;
        this.$namespace = ns;
        this.$type = type;
    }

    /**
     * Visitor design pattern
     * @param {Object} visitor - the visitor
     * @param {Object} parameters  - the parameter
     * @return {Object} the result of visiting or null
     * @private
     */
    accept(visitor, parameters) {
        return visitor.visit(this, parameters);
    }

    /**
     * Get the ModelManager for this instance
     * @return {ModelManager} The ModelManager for this object
     * @private
     */
    getModelManager(): BaseModelManager {
        return this.$modelManager;
    }

    /**
     * Get the type of the instance (a short name, not including namespace).
     * @return {string} The type of this object
     */
    getType(): string {
        return this.$type;
    }

    /**
     * Get the fully-qualified type name of the instance (including namespace).
     * @return {string} The fully-qualified type name of this object
     */
    getFullyQualifiedType(): string {
        return this.$classDeclaration.getFullyQualifiedName();
    }

    /**
     * Get the namespace of the instance.
     * @return {string} The namespace of this object
     */
    getNamespace(): string {
        return this.$namespace;
    }

    /**
     * Returns the class declaration for this instance object.
     *
     * @return {ClassDeclaration} - the class declaration for this instance
     * @private
     */
    getClassDeclaration(): ClassDeclaration {
        return this.$classDeclaration;
    }

    /**
     * Sets a property on this Resource
     * @param {string} propName - the name of the field
     * @param {string} value - the value of the property
     */
    setPropertyValue(propName, value) {
        this[propName] = value;
    }

    /**
     * Adds a value to an array property on this Resource
     * @param {string} propName - the name of the field
     * @param {string} value - the value of the property
     */
    addArrayValue(propName, value) {
        if(this[propName]) {
            this[propName].push(value);
        }
        else {
            this[propName] = [value];
        }
    }

    /**
     * Sets the fields to their default values, based on the model
     * @param {Object} [population] - the JSON about to populate this instance, and
     * whether its DateTimes must be strictly formatted
     * @throws {ValidationException} if a DateTime default that is used is not valid
     * @private
     */
    assignFieldDefaults(population?: Population): void {
        let classDeclaration = this.getClassDeclaration();
        let fields = classDeclaration.getProperties();

        for (let n = 0; n < fields.length; n++) {
            // isTypeScalar/isField/getDefaultValue/getScalarField are Field-only
            // members, absent on other Property subtypes (e.g. relationships) -
            // the optional chaining below guards those cases at runtime.
            let field = fields[n] as Field;
            if(field.isTypeScalar?.()) {
                field = field.getScalarField();
            }
            let defaultValue;
            let type;
            if (field.isField?.()) {
                defaultValue = field.getDefaultValue();
                type = field.getType();
            }
            if (!Util.isNull(defaultValue)) {
                if (type === 'String') {
                    this.setPropertyValue(field.getName(), defaultValue);
                } else if (type === 'Integer') {
                    this.setPropertyValue(field.getName(), parseInt(defaultValue));
                } else if (type === 'Long') {
                    this.setPropertyValue(field.getName(), parseInt(defaultValue));
                } else if (type === 'Double') {
                    this.setPropertyValue(field.getName(), parseFloat(defaultValue));
                } else if (type === 'Boolean') {
                    this.setPropertyValue(field.getName(), (defaultValue === true));
                } else if (type === 'DateTime') {
                    const json = population?.json;
                    const name = field.getName();
                    // a value in the JSON replaces the default, so the default is not used
                    if (json && Object.prototype.hasOwnProperty.call(json, name) && !Util.isNull(json[name])) {
                        continue;
                    }
                    const dateTime = dayjs.utc(defaultValue);
                    const valid = population?.strict === false
                        ? dateTime.isValid()
                        : checkStrictDateTime(String(defaultValue));
                    if (!valid) {
                        throw new ValidationException(`Invalid default value '${defaultValue}' for DateTime field '${field.getFullyQualifiedName()}'. Expected an existing date and time in the format YYYY-MM-DDTHH:mm:ss[Z].`);
                    }
                    this.setPropertyValue(name, dateTime);
                } else {
                    // following precident set in jsonpopulator.js - if we get this far the field should be an enum
                    this.setPropertyValue(field.getName(), defaultValue);
                }
            }
        }
    }

    /**
     * Check to see if this instance is an instance of the specified fully qualified
     * type name.
     * @param {String} fqt The fully qualified type name.
     * @returns {boolean} True if this instance is an instance of the specified fully
     * qualified type name, false otherwise.
     */
    instanceOf(fqt: string): boolean {
        // Check to see if this is an exact instance of the specified type.
        const classDeclaration = this.getClassDeclaration();
        if (classDeclaration.getFullyQualifiedName() === fqt) {
            return true;
        }
        // Now walk the class hierarchy looking to see if it's an instance of the specified type.
        let superTypeDeclaration = classDeclaration.getSuperTypeDeclaration();
        while (superTypeDeclaration) {
            if (superTypeDeclaration.getFullyQualifiedName() === fqt) {
                return true;
            }
            superTypeDeclaration = superTypeDeclaration.getSuperTypeDeclaration();
        }
        return false;
    }

    /**
     * Overridden to prevent people accidentally converting a resource to JSON
     * without using the Serializer.
     * @protected
     */
    toJSON() {
        throw new Error('Use Serializer.toJSON to convert resource instances to JSON objects.');
    }
}

export { Typed, POPULATION };
export default Typed;
