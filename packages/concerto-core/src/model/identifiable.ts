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

import ResourceId from './resourceid';
import Typed from './typed';
import ModelUtil from '../modelutil';

// Types needed for TypeScript generation.
/* eslint-disable no-unused-vars */
import type BaseModelManager from '../basemodelmanager';
import type ClassDeclaration from '../introspect/classdeclaration';
import type { Dayjs } from 'dayjs';
/* eslint-enable no-unused-vars */


/**
 * Identifiable is an entity with a namespace, type and an identifier.
 * Applications should retrieve instances from {@link Factory}
 * This class is abstract.
 * @extends Typed
 * @abstract
 * @class
 * @memberof module:concerto-core
 */
class Identifiable extends Typed {
    $identifierFieldName: string;
    // Set via setIdentifier(), called from this constructor rather than
    // assigned directly, so TS can't see the assignment for definite-assignment
    // analysis; the field is genuinely absent for non-identified instances.
    $identifier!: string | undefined;
    // Every DateTime value in the object model is held as a Dayjs, not a
    // string; JSONGenerator formats it on the way out and JSONPopulator
    // rebuilds one on the way in.
    $timestamp?: Dayjs | null;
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
     * @param {string} id - The identifier of this instance.
     * @param {Dayjs} [timestamp] - The timestamp of this instance
     * @protected
     */
    constructor(modelManager: BaseModelManager, classDeclaration: ClassDeclaration, ns: string, type: string, id?: string, timestamp?: Dayjs | null) {
        super(modelManager, classDeclaration, ns, type);

        // Cache the identifier field name
        const modelFile = this.$modelManager.getModelFile(this.getNamespace());
        const typeDeclaration = modelFile?.getType(this.getFullyQualifiedType());
        this.$identifierFieldName = typeDeclaration?.getIdentifierFieldName() || '$identifier';

        this.setIdentifier(id);
        this.$timestamp = timestamp;
    }

    /**
     * Get the timestamp of this instance
     * @return {Dayjs} The timestamp for this object
     */
    getTimestamp(): Dayjs | null | undefined {
        return this.$timestamp;
    }

    /**
     * Get the identifier of this instance
     * @return {string} The identifier for this object
     */
    getIdentifier() {
        return ModelUtil.getOwnProperty(this, this.$identifierFieldName);
    }

    /**
     * Set the identifier of this instance
     * @param {string} id - the new identifier for this object
     */
    setIdentifier(id) {
        this.$identifier = id;
        ModelUtil.setOwnProperty(this, this.$identifierFieldName, id);
    }

    /**
     * Get the fully qualified identifier of this instance.
     * (namespace '.' type '#' identifier).
     * @return {string} the fully qualified identifier of this instance
     */
    getFullyQualifiedIdentifier() {
        if (this.getIdentifier()) {
            return this.getFullyQualifiedType() + '#' + this.getIdentifier();
        }
        return this.getFullyQualifiedType();
    }

    /**
     * Returns the string representation of this class
     * @return {String} the string representation of the class
     */
    toString() {
        return 'Identifiable {id=' + this.getFullyQualifiedIdentifier() +'}';
    }

    /**
     * Determine if this identifiable is a relationship.
     * @return {boolean} True if this identifiable is a relationship,
     * false if not.
     */
    isRelationship() {
        return false;
    }

    /**
     * Determine if this identifiable is a resource.
     * @return {boolean} True if this identifiable is a resource,
     * false if not.
     */
    isResource() {
        return false;
    }

    /**
     * Returns a URI representation of a reference to this identifiable
     * @return {String} the URI for the identifiable
     */
    toURI() {
        const resourceId = new ResourceId(this.getNamespace(), this.getType(), this.getIdentifier());
        const result = resourceId.toURI();
        return result;
    }
}

export { Identifiable };
export default Identifiable;
