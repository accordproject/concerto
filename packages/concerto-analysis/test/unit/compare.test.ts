import { ModelFile, ModelManager } from '@accordproject/concerto-core';
import { Parser } from '@accordproject/concerto-cto';
import * as fs from 'fs/promises';
import * as path from 'path';
import { Compare, CompareResult, compareResultToString } from '../../src';
import { defaultCompareConfig } from '../../src/compare-config';

async function getModelFile(modelManager: ModelManager, fileName: string) {
    const filePath = path.resolve(__dirname, '..', 'fixtures', fileName);
    const fileContents = await fs.readFile(filePath, 'utf-8');
    const metamodel = Parser.parse(fileContents);
    return new ModelFile(modelManager, metamodel, fileContents, filePath);
}

async function getModelFiles(
    aFileName: string,
    bFileName: string,
): Promise<[a: ModelFile, b: ModelFile]> {
    const modelManager = new ModelManager();
    const a = await getModelFile(modelManager, aFileName);
    const b = await getModelFile(modelManager, bFileName);
    return [a, b];
}

test('should convert results into readable strings', () => {
    [
        { result: CompareResult.ERROR, str: 'error' },
        { result: CompareResult.MAJOR, str: 'major' },
        { result: CompareResult.MINOR, str: 'minor' },
        { result: CompareResult.PATCH, str: 'patch' },
        { result: CompareResult.NONE, str: 'none' },
    ].forEach(({result, str}) => {
        expect(compareResultToString(result)).toBe(str);
    });
});

test('should detect no changes between two identical files', async () => {
    const [a, b] = await getModelFiles('identical.cto', 'identical.cto');
    const results = new Compare().compare(a, b);
    expect(results.findings).toHaveLength(0);
    expect(results.result).toBe(CompareResult.NONE);
});

test('should detect a change of namespace', async () => {
    const [a, b] = await getModelFiles('namespace-changed-a.cto', 'namespace-changed-b.cto');
    const results = new Compare().compare(a, b);
    expect(results.findings).toEqual(expect.arrayContaining([
        expect.objectContaining({
            key: 'namespace-changed',
            message: 'The namespace was changed from "org.accordproject.concerto.test.a" to "org.accordproject.concerto.test.b"'
        })
    ]));
    expect(results.result).toBe(CompareResult.ERROR);
});

['asset', 'concept', 'enum', 'event', 'participant', 'transaction', 'map', 'scalar'].forEach(type => {
    test(`should detect a ${type} being added`, async () => {
        const [a, b] = await getModelFiles('empty.cto', `${type}-added.cto`);
        const results = new Compare().compare(a, b);
        expect(results.findings).toEqual(expect.arrayContaining([
            expect.objectContaining({
                key: 'class-declaration-added',
                message: `The ${type} "Thing" was added`
            })
        ]));
        expect(results.result).toBe(CompareResult.MINOR);
    });

    test(`should detect a ${type} being removed`, async () => {
        const [a, b] = await getModelFiles(`${type}-added.cto`, 'empty.cto');
        const results = new Compare().compare(a, b);
        expect(results.findings).toEqual(expect.arrayContaining([
            expect.objectContaining({
                key: 'class-declaration-removed',
                message: `The ${type} "Thing" was removed`
            })
        ]));
        expect(results.result).toBe(CompareResult.MAJOR);
    });
});

test('should detect a required field being added', async () => {
    const [a, b] = await getModelFiles('required-field-added-a.cto', 'required-field-added-b.cto');
    const results = new Compare().compare(a, b);
    expect(results.findings).toEqual(expect.arrayContaining([
        expect.objectContaining({
            key: 'required-property-added',
            message: 'The required field "value" was added to the concept "Thing"'
        })
    ]));
    expect(results.result).toBe(CompareResult.MAJOR);
});

test('should detect a required field being removed', async () => {
    const [a, b] = await getModelFiles('required-field-added-b.cto', 'required-field-added-a.cto');
    const results = new Compare().compare(a, b);
    expect(results.findings).toEqual(expect.arrayContaining([
        expect.objectContaining({
            key: 'required-property-removed',
            message: 'The required field "value" was removed from the concept "Thing"'
        })
    ]));
    expect(results.result).toBe(CompareResult.MAJOR);
});

test('should detect an optional field being added', async () => {
    const [a, b] = await getModelFiles('optional-field-added-a.cto', 'optional-field-added-b.cto');
    const results = new Compare().compare(a, b);
    expect(results.findings).toEqual(expect.arrayContaining([
        expect.objectContaining({
            key: 'optional-property-added',
            message: 'The optional field "value" was added to the concept "Thing"'
        })
    ]));
    expect(results.result).toBe(CompareResult.PATCH);
});

test('should detect an optional field being removed', async () => {
    const [a, b] = await getModelFiles('optional-field-added-b.cto', 'optional-field-added-a.cto');
    const results = new Compare().compare(a, b);
    expect(results.findings).toEqual(expect.arrayContaining([
        expect.objectContaining({
            key: 'optional-property-removed',
            message: 'The optional field "value" was removed from the concept "Thing"'
        })
    ]));
    expect(results.result).toBe(CompareResult.MAJOR);
});

test('should detect an field being added with falsy default', async () => {
    const [a, b] = await getModelFiles('optional-field-changed-a.cto', 'optional-field-changed-b.cto');
    const results = new Compare().compare(a, b);
    expect(results.findings).toEqual(expect.arrayContaining([
        expect.objectContaining({
            key: 'optional-property-added',
            message: 'The optional field "value" was added to the concept "Thing"'
        })
    ]));
    expect(results.result).toBe(CompareResult.PATCH);
});

test('should detect an field being removed with falsy default', async () => {
    const [a, b] = await getModelFiles('optional-field-changed-b.cto', 'optional-field-changed-a.cto');
    const results = new Compare().compare(a, b);
    expect(results.findings).toEqual(expect.arrayContaining([
        expect.objectContaining({
            key: 'optional-property-removed',
            message: 'The optional field "value" was removed from the concept "Thing"'
        })
    ]));
    expect(results.result).toBe(CompareResult.MAJOR);
});


[{ from: 'asset', to: 'concept'}, { from: 'enum', to: 'event' }, { from: 'participant', to: 'transaction'}].forEach(({ from, to }) => {
    test(`should detect a change of declaration type (${from} to ${to})`, async () => {
        const [a, b] = await getModelFiles(`${from}-added.cto`, `${to}-added.cto`);
        const results = new Compare().compare(a, b);
        expect(results.findings).toEqual(expect.arrayContaining([
            expect.objectContaining({
                key: 'class-declaration-type-changed',
                message: `The ${from} "Thing" changed type from ${from} to ${to}`
            })
        ]));
        expect(results.result).toBe(CompareResult.MAJOR);
    });
});

test('should detect a enum value being added', async () => {
    const [a, b] = await getModelFiles('enum-value-added-a.cto', 'enum-value-added-b.cto');
    const results = new Compare().compare(a, b);
    expect(results.findings).toEqual(expect.arrayContaining([
        expect.objectContaining({
            key: 'enum-value-added',
            message: 'The enum value "BAR" was added to the enum "Thing"'
        })
    ]));
    expect(results.result).toBe(CompareResult.PATCH);
});

test('should detect an enum value being removed', async () => {
    const [a, b] = await getModelFiles('enum-value-added-b.cto', 'enum-value-added-a.cto');
    const removedValue = a.getEnumDeclarations().find(e => e.getName() === 'Thing')?.getProperty('BAR');
    expect(removedValue).toBeDefined();

    const results = new Compare().compare(a, b);
    const finding = results.findings.find(f => f.key === 'enum-value-removed');
    expect(finding).toBeDefined();
    expect(finding?.message).toBe('The enum value "BAR" was removed from the enum "Thing"');
    expect(finding?.element).toBe(removedValue);
    expect(results.result).toBe(CompareResult.MAJOR);
});

test('should detect a field changing to a relationship', async () => {
    const [a, b] = await getModelFiles('field-to-relationship-a.cto', 'field-to-relationship-b.cto');
    const results = new Compare().compare(a, b);
    expect(results.findings).toEqual(expect.arrayContaining([
        expect.objectContaining({
            key: 'property-type-changed',
            message: 'The field "bar" in the concept "Thing" changed type from field to relationship'
        })
    ]));
    expect(results.result).toBe(CompareResult.MAJOR);
});

test('should detect a relationship changing to a field', async () => {
    const [a, b] = await getModelFiles('field-to-relationship-b.cto', 'field-to-relationship-a.cto');
    const results = new Compare().compare(a, b);
    expect(results.findings).toEqual(expect.arrayContaining([
        expect.objectContaining({
            key: 'property-type-changed',
            message: 'The relationship "bar" in the concept "Thing" changed type from relationship to field'
        })
    ]));
    expect(results.result).toBe(CompareResult.MAJOR);
});

test('should detect a property changing to an array', async () => {
    const [a, b] = await getModelFiles('scalar-to-array-a.cto', 'scalar-to-array-b.cto');
    const results = new Compare().compare(a, b);
    expect(results.findings).toEqual(expect.arrayContaining([
        expect.objectContaining({
            key: 'property-type-changed',
            message: 'The scalar field "bar" in the concept "Thing" changed type from a scalar field to an array field'
        })
    ]));
    expect(results.result).toBe(CompareResult.MAJOR);
});

test('should detect an array changing to a property', async () => {
    const [a, b] = await getModelFiles('scalar-to-array-b.cto', 'scalar-to-array-a.cto');
    const results = new Compare().compare(a, b);
    expect(results.findings).toEqual(expect.arrayContaining([
        expect.objectContaining({
            key: 'property-type-changed',
            message: 'The array field "bar" in the concept "Thing" changed type from an array field to a scalar field'
        })
    ]));
    expect(results.result).toBe(CompareResult.MAJOR);
});

test('should detect a field local type name change', async () => {
    const [a, b] = await getModelFiles('field-local-type-change-a.cto', 'field-local-type-change-b.cto');
    const results = new Compare().compare(a, b);
    expect(results.findings).toEqual(expect.arrayContaining([
        expect.objectContaining({
            key: 'property-type-aliased',
            message: 'The local type name for "bar" in the concept "Thing" is changed from Bar to b'
        })
    ]));
    expect(results.result).toBe(CompareResult.PATCH);
});

test('should detect a map key type changing from x to y', async () => {
    const [a, b] = await getModelFiles('map-added.cto', 'map-changed-key.cto');
    const results = new Compare().compare(a, b);
    expect(results.findings).toEqual(expect.arrayContaining([
        expect.objectContaining({
            key: 'map-key-type-changed',
            message: 'The map key type was changed to "DateTime"'
        })
    ]));
    expect(results.findings[0].message).toBe('The map key type was changed to "DateTime"');
    expect(results.result).toBe(CompareResult.MAJOR);
});

test('should detect a map value type changing from x to y', async () => {
    const [a, b] = await getModelFiles('map-added.cto', 'map-changed-value.cto');
    const results = new Compare().compare(a, b);
    expect(results.findings).toEqual(expect.arrayContaining([
        expect.objectContaining({
            key: 'map-value-type-changed',
            message: 'The map value type was changed to "DateTime"'
        })
    ]));
    expect(results.findings[0].message).toBe('The map value type was changed to "DateTime"');
    expect(results.result).toBe(CompareResult.MAJOR);
});

test('should detect a scalar extends changing from x to y', async () => {
    const [a, b] = await getModelFiles('scalar-added.cto', 'scalar-changed-extends.cto');
    const results = new Compare().compare(a, b);
    expect(results.findings).toEqual(expect.arrayContaining([
        expect.objectContaining({
            key: 'scalar-extends-changed',
            message: 'The scalar extends was changed from "String" to "Integer"'
        })
    ]));
    expect(results.findings[0].message).toBe('The scalar extends was changed from "String" to "Integer"');
    expect(results.result).toBe(CompareResult.MAJOR);
});

test('should detect a primitive typed field changing to a declaration typed field', async () => {
    const [a, b] = await getModelFiles('primitive-to-declaration-a.cto', 'primitive-to-declaration-b.cto');
    const results = new Compare().compare(a, b);
    expect(results.findings).toEqual(expect.arrayContaining([
        expect.objectContaining({
            key: 'property-type-changed',
            message: 'The field "bar" in the concept "Thing" changed type from "String" to "org.accordproject.concerto.test@1.2.3.Bar" (type name differs)'
        })
    ]));
    expect(results.result).toBe(CompareResult.MAJOR);
});

test('should detect a declaration typed field changing to a primitive typed field', async () => {
    const [a, b] = await getModelFiles('primitive-to-declaration-b.cto', 'primitive-to-declaration-a.cto');
    const results = new Compare().compare(a, b);
    expect(results.findings).toEqual(expect.arrayContaining([
        expect.objectContaining({
            key: 'property-type-changed',
            message: 'The field "bar" in the concept "Thing" changed type from "org.accordproject.concerto.test@1.2.3.Bar" to "String" (type name differs)'
        })
    ]));
    expect(results.result).toBe(CompareResult.MAJOR);
});

test('should detect a declaration typed field namespace change', async () => {
    const [a, b] = await getModelFiles('field-namespace-changed-a.cto', 'field-namespace-changed-b.cto');
    const results = new Compare().compare(a, b);
    expect(results.findings).toEqual(expect.arrayContaining([
        expect.objectContaining({
            key: 'property-type-changed',
            message: 'The field "bar" in the concept "Thing" changed type from "org.accordproject.concerto.test.other@2.3.4.Bar" to "org.accordproject.concerto.test.another@2.3.4.Bar" (type namespace differs)'
        })
    ]));
    expect(results.result).toBe(CompareResult.MAJOR);
});

test('should not detect a declaration typed field namespace patch version change', async () => {
    const [a, b] = await getModelFiles('field-namespace-changed-a.cto', 'field-namespace-changed-patch-b.cto');
    const results = new Compare().compare(a, b);
    expect(results.findings).toHaveLength(0);
    expect(results.result).toBe(CompareResult.NONE);
});

test('should not detect a declaration typed field namespace minor version change', async () => {
    const [a, b] = await getModelFiles('field-namespace-changed-a.cto', 'field-namespace-changed-minor-b.cto');
    const results = new Compare().compare(a, b);
    expect(results.findings).toHaveLength(0);
    expect(results.result).toBe(CompareResult.NONE);
});

test('should detect a declaration typed field namespace major version change', async () => {
    const [a, b] = await getModelFiles('field-namespace-changed-a.cto', 'field-namespace-changed-major-b.cto');
    const results = new Compare().compare(a, b);
    expect(results.findings).toEqual(expect.arrayContaining([
        expect.objectContaining({
            key: 'property-type-changed',
            message: 'The field "bar" in the concept "Thing" changed type from "org.accordproject.concerto.test.other@2.3.4.Bar" to "org.accordproject.concerto.test.other@3.0.0.Bar" (type version incompatible)'
        })
    ]));
    expect(results.result).toBe(CompareResult.MAJOR);
});

test('should detect a number validator being added to a property', async () => {
    const [a, b] = await getModelFiles('validators.cto', 'number-validator-added.cto');
    const results = new Compare().compare(a, b);
    expect(results.findings).toEqual(expect.arrayContaining([
        expect.objectContaining({
            key: 'property-validator-added',
            message: 'A number validator was added to the field "number" in the concept "Thing"'
        })
    ]));
    expect(results.result).toBe(CompareResult.MAJOR);
});

test('should detect a number validator being removed from a property', async () => {
    const [a, b] = await getModelFiles('number-validator-added.cto', 'validators.cto');
    const results = new Compare().compare(a, b);
    expect(results.findings).toEqual(expect.arrayContaining([
        expect.objectContaining({
            key: 'property-validator-removed',
            message: 'A number validator was removed from the field "number" in the concept "Thing"'
        })
    ]));
    expect(results.result).toBe(CompareResult.PATCH);
});

test('should not detect a number validator being changed on a property (compatible lower bound)', async () => {
    const [a, b] = await getModelFiles('number-validator-added.cto', 'number-validator-changed-lowercompat.cto');
    const results = new Compare().compare(a, b);
    expect(results.findings).toEqual([]);
    expect(results.result).toBe(CompareResult.NONE);
});

test('should detect a number validator being changed on a property (incompatible lower bound)', async () => {
    const [a, b] = await getModelFiles('number-validator-added.cto', 'number-validator-changed-lowerincompat.cto');
    const results = new Compare().compare(a, b);
    expect(results.findings).toEqual(expect.arrayContaining([
        expect.objectContaining({
            key: 'property-validator-changed',
            message: 'A number validator for the field "number" in the concept "Thing" was changed and is no longer compatible'
        })
    ]));
    expect(results.result).toBe(CompareResult.MAJOR);
});

test('should not detect a number validator being changed on a property (compatible upper bound)', async () => {
    const [a, b] = await getModelFiles('number-validator-added.cto', 'number-validator-changed-uppercompat.cto');
    const results = new Compare().compare(a, b);
    expect(results.findings).toEqual([]);
    expect(results.result).toBe(CompareResult.NONE);
});

test('should detect a number validator being changed on a property (incompatible upper bound)', async () => {
    const [a, b] = await getModelFiles('number-validator-added.cto', 'number-validator-changed-upperincompat.cto');
    const results = new Compare().compare(a, b);
    expect(results.findings).toEqual(expect.arrayContaining([
        expect.objectContaining({
            key: 'property-validator-changed',
            message: 'A number validator for the field "number" in the concept "Thing" was changed and is no longer compatible'
        })
    ]));
    expect(results.result).toBe(CompareResult.MAJOR);
});

test('should detect a string validator being added to a property', async () => {
    const [a, b] = await getModelFiles('validators.cto', 'string-validator-added.cto');
    const results = new Compare().compare(a, b);
    expect(results.findings).toEqual(expect.arrayContaining([
        expect.objectContaining({
            key: 'property-validator-added',
            message: 'A string validator was added to the field "string" in the concept "Thing"'
        })
    ]));
    expect(results.result).toBe(CompareResult.MAJOR);
});

test('should detect a string validator being removed from a property', async () => {
    const [a, b] = await getModelFiles('string-validator-added.cto', 'validators.cto');
    const results = new Compare().compare(a, b);
    expect(results.findings).toEqual(expect.arrayContaining([
        expect.objectContaining({
            key: 'property-validator-removed',
            message: 'A string validator was removed from the field "string" in the concept "Thing"'
        })
    ]));
    expect(results.result).toBe(CompareResult.PATCH);
});

test('should detect a string validator being changed on a property', async () => {
    const [a, b] = await getModelFiles('string-validator-added.cto', 'string-validator-changed.cto');
    const results = new Compare().compare(a, b);
    expect(results.findings).toEqual(expect.arrayContaining([
        expect.objectContaining({
            key: 'property-validator-changed',
            message: 'A string validator for the field "string" in the concept "Thing" was changed and is no longer compatible'
        })
    ]));
    expect(results.result).toBe(CompareResult.MAJOR);
});

test('should detect a string length validator being added to a property', async () => {
    const [a, b] = await getModelFiles('validators.cto', 'string-validator-length-added.cto');
    const results = new Compare().compare(a, b);
    expect(results.findings).toEqual(expect.arrayContaining([
        expect.objectContaining({
            key: 'property-validator-added',
            message: 'A string validator was added to the field "string" in the concept "Thing"'
        })
    ]));
    expect(results.result).toBe(CompareResult.MAJOR);
});

test('should detect a string length validator being removed from a property', async () => {
    const [a, b] = await getModelFiles('string-validator-length-added.cto', 'validators.cto');
    const results = new Compare().compare(a, b);
    expect(results.findings).toEqual(expect.arrayContaining([
        expect.objectContaining({
            key: 'property-validator-removed',
            message: 'A string validator was removed from the field "string" in the concept "Thing"'
        })
    ]));
    expect(results.result).toBe(CompareResult.PATCH);
});

test('should not detect a string length validator being changed on a property (compatible minLength bound)', async () => {
    const [a, b] = await getModelFiles('string-validator-length-added.cto', 'string-validator-length-changed-lowercompat.cto');
    const results = new Compare().compare(a, b);
    expect(results.findings).toEqual([]);
    expect(results.result).toBe(CompareResult.NONE);
});

test('should detect a string length validator being changed on a property (incompatible minLength bound)', async () => {
    const [a, b] = await getModelFiles('string-validator-length-added.cto', 'string-validator-length-changed-lowerincompat.cto');
    const results = new Compare().compare(a, b);
    expect(results.findings).toEqual(expect.arrayContaining([
        expect.objectContaining({
            key: 'property-validator-changed',
            message: 'A string validator for the field "string" in the concept "Thing" was changed and is no longer compatible'
        })
    ]));
    expect(results.result).toBe(CompareResult.MAJOR);
});

test('should not detect a string validator being changed on a property (compatible maxLength bound)', async () => {
    const [a, b] = await getModelFiles('string-validator-length-added.cto', 'string-validator-length-changed-uppercompat.cto');
    const results = new Compare().compare(a, b);
    expect(results.findings).toEqual([]);
    expect(results.result).toBe(CompareResult.NONE);
});

test('should detect a string validator being changed on a property (incompatible maxLength bound)', async () => {
    const [a, b] = await getModelFiles('string-validator-length-added.cto', 'string-validator-length-changed-upperincompat.cto');
    const results = new Compare().compare(a, b);
    expect(results.findings).toEqual(expect.arrayContaining([
        expect.objectContaining({
            key: 'property-validator-changed',
            message: 'A string validator for the field "string" in the concept "Thing" was changed and is no longer compatible'
        })
    ]));
    expect(results.result).toBe(CompareResult.MAJOR);
});

test('should detect a number validator being added to a scalar', async () => {
    const [a, b] = await getModelFiles('scalar-number-validators.cto', 'scalar-number-validator-added.cto');
    const results = new Compare().compare(a, b);
    expect(results.findings).toEqual(expect.arrayContaining([
        expect.objectContaining({
            key: 'scalar-validator-added',
            message: 'A number validator was added to the scalar "Thing"'
        })
    ]));
    expect(results.result).toBe(CompareResult.MAJOR);
});

test('should detect a number validator being removed from a scalar', async () => {
    const [a, b] = await getModelFiles('scalar-number-validator-added.cto', 'scalar-number-validators.cto');
    const results = new Compare().compare(a, b);
    expect(results.findings).toEqual(expect.arrayContaining([
        expect.objectContaining({
            key: 'scalar-validator-removed',
            message: 'A number validator was removed from the scalar "Thing"'
        })
    ]));
    expect(results.result).toBe(CompareResult.PATCH);
});

test('should not detect a number validator being changed on a scalar (compatible lower bound)', async () => {
    const [a, b] = await getModelFiles('scalar-number-validator-added.cto', 'scalar-number-validator-changed-lowercompat.cto');
    const results = new Compare().compare(a, b);
    expect(results.findings).toEqual([]);
    expect(results.result).toBe(CompareResult.NONE);
});

test('should detect a number validator being changed on a property (incompatible lower bound)', async () => {
    const [a, b] = await getModelFiles('number-validator-added.cto', 'number-validator-changed-lowerincompat.cto');
    const results = new Compare().compare(a, b);
    expect(results.findings).toEqual(expect.arrayContaining([
        expect.objectContaining({
            key: 'property-validator-changed',
            message: 'A number validator for the field "number" in the concept "Thing" was changed and is no longer compatible'
        })
    ]));
    expect(results.result).toBe(CompareResult.MAJOR);
});

test('should not detect a number validator being changed on a scalar (compatible upper bound)', async () => {
    const [a, b] = await getModelFiles('scalar-number-validator-added.cto', 'scalar-number-validator-changed-uppercompat.cto');
    const results = new Compare().compare(a, b);
    expect(results.findings).toEqual([]);
    expect(results.result).toBe(CompareResult.NONE);
});

test('should detect a number validator being changed on a property (incompatible upper bound)', async () => {
    const [a, b] = await getModelFiles('scalar-number-validator-added.cto', 'scalar-number-validator-changed-upperincompat.cto');
    const results = new Compare().compare(a, b);
    expect(results.findings).toEqual(expect.arrayContaining([
        expect.objectContaining({
            key: 'scalar-validator-changed',
            message: 'A number validator for the scalar "Thing" was changed and is no longer compatible'
        })
    ]));
    expect(results.result).toBe(CompareResult.MAJOR);
});

test('should detect a string validator being added to a scalar', async () => {
    const [a, b] = await getModelFiles('scalar-string-validators.cto', 'scalar-string-validator-added.cto');
    const results = new Compare().compare(a, b);
    expect(results.findings).toEqual(expect.arrayContaining([
        expect.objectContaining({
            key: 'scalar-validator-added',
            message: 'A string validator was added to the scalar "Thing"'
        })
    ]));
    expect(results.result).toBe(CompareResult.MAJOR);
});

test('should detect a string validator being removed from a scalar', async () => {
    const [a, b] = await getModelFiles('scalar-string-validator-added.cto', 'scalar-string-validators.cto');
    const results = new Compare().compare(a, b);
    expect(results.findings).toEqual(expect.arrayContaining([
        expect.objectContaining({
            key: 'scalar-validator-removed',
            message: 'A string validator was removed from the scalar "Thing"'
        })
    ]));
    expect(results.result).toBe(CompareResult.PATCH);
});

test('should detect a string validator being changed on a scalar', async () => {
    const [a, b] = await getModelFiles('scalar-string-validator-added.cto', 'scalar-string-validator-changed.cto');
    const results = new Compare().compare(a, b);
    expect(results.findings).toEqual(expect.arrayContaining([
        expect.objectContaining({
            key: 'scalar-validator-changed',
            message: 'A string validator for the scalar "Thing" was changed and is no longer compatible'
        })
    ]));
    expect(results.result).toBe(CompareResult.MAJOR);
});

test('should detect a string length validator being added to a scalar', async () => {
    const [a, b] = await getModelFiles('scalar-string-validators.cto', 'scalar-string-validator-length-added.cto');
    const results = new Compare().compare(a, b);
    expect(results.findings).toEqual(expect.arrayContaining([
        expect.objectContaining({
            key: 'scalar-validator-added',
            message: 'A string validator was added to the scalar "Thing"'
        })
    ]));
    expect(results.result).toBe(CompareResult.MAJOR);
});

test('should detect a string length validator being removed from a scalar', async () => {
    const [a, b] = await getModelFiles('scalar-string-validator-length-added.cto', 'scalar-string-validators.cto');
    const results = new Compare().compare(a, b);
    expect(results.findings).toEqual(expect.arrayContaining([
        expect.objectContaining({
            key: 'scalar-validator-removed',
            message: 'A string validator was removed from the scalar "Thing"'
        })
    ]));
    expect(results.result).toBe(CompareResult.PATCH);
});

test('should not detect a string length validator being changed on a property (compatible minLength bound)', async () => {
    const [a, b] = await getModelFiles('string-validator-length-added.cto', 'string-validator-length-changed-lowercompat.cto');
    const results = new Compare().compare(a, b);
    expect(results.findings).toEqual([]);
    expect(results.result).toBe(CompareResult.NONE);
});

test('should detect a string length validator being changed on a scalar (incompatible minLength bound)', async () => {
    const [a, b] = await getModelFiles('scalar-string-validator-length-added.cto', 'scalar-string-validator-length-changed-lowerincompat.cto');
    const results = new Compare().compare(a, b);
    expect(results.findings).toEqual(expect.arrayContaining([
        expect.objectContaining({
            key: 'scalar-validator-changed',
            message: 'A string validator for the scalar "Thing" was changed and is no longer compatible'
        })
    ]));
    expect(results.result).toBe(CompareResult.MAJOR);
});

test('should not detect a string validator being changed on a scalar (compatible maxLength bound)', async () => {
    const [a, b] = await getModelFiles('scalar-string-validator-length-added.cto', 'scalar-string-validator-length-changed-uppercompat.cto');
    const results = new Compare().compare(a, b);
    expect(results.findings).toEqual([]);
    expect(results.result).toBe(CompareResult.NONE);
});

test('should detect a string validator being changed on a scalar (incompatible maxLength bound)', async () => {
    const [a, b] = await getModelFiles('scalar-string-validator-length-added.cto', 'scalar-string-validator-length-changed-upperincompat.cto');
    const results = new Compare().compare(a, b);
    expect(results.findings).toEqual(expect.arrayContaining([
        expect.objectContaining({
            key: 'scalar-validator-changed',
            message: 'A string validator for the scalar "Thing" was changed and is no longer compatible'
        })
    ]));
    expect(results.result).toBe(CompareResult.MAJOR);
});

test('should give a MAJOR CompareResult for Map Type compare config rules)', async () => {
    expect(defaultCompareConfig.rules['map-key-type-changed']).toBe(CompareResult.MAJOR);
    expect(defaultCompareConfig.rules['map-value-type-changed']).toBe(CompareResult.MAJOR);
});

test('should detect a required property changed to optional', async () => {
    const [a, b] = await getModelFiles('required-to-optional-a.cto', 'required-to-optional-b.cto');
    const results = new Compare().compare(a, b);
    const findings = results.findings.map(finding => ({
        key: finding.key,
        message: finding.message,
    }));
    expect(findings).toEqual(expect.arrayContaining([
        expect.objectContaining({
            key: 'required-to-optional-property',
            message: 'The required field "value" was changed to be optional in the concept "Thing"',
        }),
    ]));
    expect(results.result).toBe(CompareResult.PATCH);
});

test('should detect an optional property changed to required', async () => {
    const [a, b] = await getModelFiles('optional-to-required-a.cto', 'optional-to-required-b.cto');
    const results = new Compare().compare(a, b);
    const findings = results.findings.map(finding => ({
        key: finding.key,
        message: finding.message,
    }));
    expect(findings).toEqual(expect.arrayContaining([
        expect.objectContaining({
            key: 'optional-to-required-property',
            message: 'The optional field "value" was changed to be required in the concept "Thing"',
        }),
    ]));
    expect(results.result).toBe(CompareResult.MAJOR);
});

test('should detect a default value being added to a scalar', async () => {
    const [a, b] = await getModelFiles('scalar-added.cto', 'scalar-default-value-added.cto');
    const results = new Compare().compare(a, b);
    const findings = results.findings.map(finding => ({
        key: finding.key,
        message: finding.message,
    }));
    expect(findings).toEqual(expect.arrayContaining([
        expect.objectContaining({
            key: 'scalar-default-value-added',
            message: 'Default value "hello" added to scalar "Thing"',
        }),
    ]));
    expect(results.result).toBe(CompareResult.MINOR);
});

test('should detect a default value being removed from a scalar', async () => {
    const [a, b] = await getModelFiles('scalar-default-value-added.cto','scalar-added.cto');
    const results = new Compare().compare(a, b);
    const findings = results.findings.map(finding => ({
        key: finding.key,
        message: finding.message,
    }));
    expect(findings).toEqual(expect.arrayContaining([
        expect.objectContaining({
            key: 'scalar-default-value-removed',
            message: 'Default value "hello" removed from scalar "Thing"',
        }),
    ]));
    expect(results.result).toBe(CompareResult.MAJOR);
});

test('should detect a default value being removed from a scalar', async () => {
    const [a, b] = await getModelFiles('scalar-default-value-added.cto','scalar-default-value-changed.cto');
    const results = new Compare().compare(a, b);
    const findings = results.findings.map(finding => ({
        key: finding.key,
        message: finding.message,
    }));
    expect(findings).toEqual(expect.arrayContaining([
        expect.objectContaining({
            key: 'scalar-default-value-changed',
            message: 'Default value changed from "hello" to "bye" in scalar "Thing"',
        }),
    ]));
    expect(results.result).toBe(CompareResult.PATCH);
});

test('should detect a falsy default value being removed from a scalar', async () => {
    const [a, b] = await getModelFiles('scalar-default-value-zero.cto','scalar-changed-extends.cto');
    const results = new Compare().compare(a, b);
    const findings = results.findings.map(finding => ({
        key: finding.key,
        message: finding.message,
    }));
    expect(findings).toEqual(expect.arrayContaining([
        expect.objectContaining({
            key: 'scalar-default-value-removed',
            message: 'Default value "0" removed from scalar "Thing"',
        }),
    ]));
    expect(results.result).toBe(CompareResult.MAJOR);
});

test('should detect a default value being added to a property', async () => {
    const [a, b] = await getModelFiles('property-added.cto', 'property-default-value-added.cto');
    const results = new Compare().compare(a, b);
    const findings = results.findings.map(finding => ({
        key: finding.key,
        message: finding.message,
    }));
    expect(findings).toEqual(expect.arrayContaining([
        expect.objectContaining({
            key: 'property-default-value-added',
            message: 'Default value "Fred" added to property "name" in the concept "Thing"',
        }),
    ]));
    expect(results.result).toBe(CompareResult.MINOR);
});

test('should detect a default value being removed from a property', async () => {
    const [a, b] = await getModelFiles('property-default-value-added.cto','property-added.cto');
    const results = new Compare().compare(a, b);
    const findings = results.findings.map(finding => ({
        key: finding.key,
        message: finding.message,
    }));
    expect(findings).toEqual(expect.arrayContaining([
        expect.objectContaining({
            key: 'property-default-value-removed',
            message: 'Default value "Fred" removed from property "name" in the concept "Thing"',
        }),
    ]));
    expect(results.result).toBe(CompareResult.MAJOR);
});

test('should detect a falsy default value being removed from a property', async () => {
    const [a, b] = await getModelFiles('optional-field-changed-b.cto','property-default-value-zero-removed.cto');
    const results = new Compare().compare(a, b);
    const findings = results.findings.map(finding => ({
        key: finding.key,
        message: finding.message,
    }));
    expect(findings).toEqual(expect.arrayContaining([
        expect.objectContaining({
            key: 'property-default-value-removed',
            message: 'Default value "0" removed from property "value" in the concept "Thing"',
        }),
    ]));
    expect(results.result).toBe(CompareResult.MAJOR);
});

test('should detect a default value being removed from a property', async () => {
    const [a, b] = await getModelFiles('property-default-value-added.cto','property-default-value-changed.cto');
    const results = new Compare().compare(a, b);
    const findings = results.findings.map(finding => ({
        key: finding.key,
        message: finding.message,
    }));
    expect(findings).toEqual(expect.arrayContaining([
        expect.objectContaining({
            key: 'property-default-value-changed',
            message: 'Default value changed from "Fred" to "NotFred" in property "name" in the concept "Thing"',
        }),
    ]));
    expect(results.result).toBe(CompareResult.PATCH);
});

test('should detect a size validator being added to a property', async () => {
    const [a, b] = await getModelFiles('size-validators.cto', 'size-validator-added.cto');
    const results = new Compare().compare(a, b);
    expect(results.findings).toEqual(expect.arrayContaining([
        expect.objectContaining({
            key: 'property-validator-added',
            message: 'A collection size validator was added to the field "values" in the concept "Thing"'
        })
    ]));
    expect(results.result).toBe(CompareResult.MAJOR);
});

test('should detect a size validator being removed from a property', async () => {
    const [a, b] = await getModelFiles('size-validator-added.cto', 'size-validators.cto');
    const results = new Compare().compare(a, b);
    expect(results.findings).toEqual(expect.arrayContaining([
        expect.objectContaining({
            key: 'property-validator-removed',
            message: 'A collection size validator was removed from the field "values" in the concept "Thing"'
        })
    ]));
    expect(results.result).toBe(CompareResult.PATCH);
});

test('should detect a size validator being tightened on a property (incompatible)', async () => {
    const [a, b] = await getModelFiles('size-validator-added.cto', 'size-validator-changed-tightened.cto');
    const results = new Compare().compare(a, b);
    expect(results.findings).toEqual(expect.arrayContaining([
        expect.objectContaining({
            key: 'property-validator-changed',
            message: 'A collection size validator for the field "values" in the concept "Thing" was changed and is no longer compatible'
        })
    ]));
    expect(results.result).toBe(CompareResult.MAJOR);
});

test('should detect a size validator being loosened on a property', async () => {
    const [a, b] = await getModelFiles('size-validator-added.cto', 'size-validator-changed-loosened.cto');
    const results = new Compare().compare(a, b);
    expect(results.findings).toEqual(expect.arrayContaining([
        expect.objectContaining({
            key: 'property-validator-loosened',
            message: 'A collection size validator for the field "values" in the concept "Thing" was loosened'
        })
    ]));
    expect(results.result).toBe(CompareResult.PATCH);
});

test('should not detect a size validator change when identical', async () => {
    const [a, b] = await getModelFiles('size-validator-added.cto', 'size-validator-added.cto');
    const results = new Compare().compare(a, b);
    expect(results.findings).toEqual([]);
    expect(results.result).toBe(CompareResult.NONE);
});

describe('class declaration supertype changes', () => {
    test('should detect a supertype being removed from a concept', () => {
        const mmA = new ModelManager();
        const mfA = mmA.addCTOModel(`namespace org.test@1.0.0
        concept Base { o String id }
        concept Child extends Base { o String name }`, 'a.cto');

        const mmB = new ModelManager();
        const mfB = mmB.addCTOModel(`namespace org.test@1.0.0
        concept Base { o String id }
        concept Child { o String name }`, 'b.cto');

        const results = new Compare().compare(mfA, mfB);
        expect(results.findings).toEqual(expect.arrayContaining([
            expect.objectContaining({
                key: 'class-declaration-supertype-changed',
                message: 'The concept "Child" changed supertype from "org.test@1.0.0.Base" to "concerto@1.0.0.Concept"',
                element: mfA.getLocalType('Child'),
            })
        ]));
        expect(results.result).toBe(CompareResult.MAJOR);
    });

    test('should detect a supertype being added to a concept', () => {
        const mmA = new ModelManager();
        const mfA = mmA.addCTOModel(`namespace org.test@1.0.0
        concept Base { o String id }
        concept Child { o String name }`, 'a.cto');

        const mmB = new ModelManager();
        const mfB = mmB.addCTOModel(`namespace org.test@1.0.0
        concept Base { o String id }
        concept Child extends Base { o String name }`, 'b.cto');

        const results = new Compare().compare(mfA, mfB);
        expect(results.findings).toEqual(expect.arrayContaining([
            expect.objectContaining({
                key: 'class-declaration-supertype-changed',
                message: 'The concept "Child" changed supertype from "concerto@1.0.0.Concept" to "org.test@1.0.0.Base"',
                element: mfA.getLocalType('Child'),
            })
        ]));
        expect(results.result).toBe(CompareResult.MAJOR);
    });

    test('should detect a supertype changing to a different local type', () => {
        const mmA = new ModelManager();
        const mfA = mmA.addCTOModel(`namespace org.test@1.0.0
        concept BaseA { o String id }
        concept BaseB { o String id }
        concept Child extends BaseA { o String name }`, 'a.cto');

        const mmB = new ModelManager();
        const mfB = mmB.addCTOModel(`namespace org.test@1.0.0
        concept BaseA { o String id }
        concept BaseB { o String id }
        concept Child extends BaseB { o String name }`, 'b.cto');

        const results = new Compare().compare(mfA, mfB);
        expect(results.findings).toEqual(expect.arrayContaining([
            expect.objectContaining({
                key: 'class-declaration-supertype-changed',
                message: 'The concept "Child" changed supertype from "org.test@1.0.0.BaseA" to "org.test@1.0.0.BaseB"',
                element: mfA.getLocalType('Child'),
            })
        ]));
        expect(results.result).toBe(CompareResult.MAJOR);
    });

    test('should detect a supertype changing across different namespaces', () => {
        const mmA = new ModelManager();
        mmA.addCTOModel('namespace org.baseA@1.0.0\nconcept Base { o String id }', 'baseA.cto');
        const mfA = mmA.addCTOModel(`namespace org.test@1.0.0
        import org.baseA@1.0.0.Base
        concept Child extends Base { o String name }`, 'a.cto');

        const mmB = new ModelManager();
        mmB.addCTOModel('namespace org.baseB@1.0.0\nconcept Base { o String id }', 'baseB.cto');
        const mfB = mmB.addCTOModel(`namespace org.test@1.0.0
        import org.baseB@1.0.0.Base
        concept Child extends Base { o String name }`, 'b.cto');

        const results = new Compare().compare(mfA, mfB);
        expect(results.findings).toEqual(expect.arrayContaining([
            expect.objectContaining({
                key: 'class-declaration-supertype-changed',
                message: 'The concept "Child" changed supertype from "org.baseA@1.0.0.Base" to "org.baseB@1.0.0.Base"',
                element: mfA.getLocalType('Child'),
            })
        ]));
        expect(results.result).toBe(CompareResult.MAJOR);
    });

    test('should detect a supertype changing major version', () => {
        const mmA = new ModelManager();
        mmA.addCTOModel('namespace org.base@1.0.0\nconcept Base { o String id }', 'base1.cto');
        const mfA = mmA.addCTOModel(`namespace org.test@1.0.0
        import org.base@1.0.0.Base
        concept Child extends Base { o String name }`, 'a.cto');

        const mmB = new ModelManager();
        mmB.addCTOModel('namespace org.base@2.0.0\nconcept Base { o String id }', 'base2.cto');
        const mfB = mmB.addCTOModel(`namespace org.test@1.0.0
        import org.base@2.0.0.Base
        concept Child extends Base { o String name }`, 'b.cto');

        const results = new Compare().compare(mfA, mfB);
        expect(results.findings).toEqual(expect.arrayContaining([
            expect.objectContaining({
                key: 'class-declaration-supertype-changed',
                message: 'The concept "Child" changed supertype from "org.base@1.0.0.Base" to "org.base@2.0.0.Base"',
                element: mfA.getLocalType('Child'),
            })
        ]));
        expect(results.result).toBe(CompareResult.MAJOR);
    });

    test('should not report breaking change for minor supertype version bump', () => {
        const mmA = new ModelManager();
        mmA.addCTOModel('namespace org.base@1.0.0\nconcept Base { o String id }', 'base1.cto');
        const mfA = mmA.addCTOModel(`namespace org.test@1.0.0
        import org.base@1.0.0.Base
        concept Child extends Base { o String name }`, 'a.cto');

        const mmB = new ModelManager();
        mmB.addCTOModel('namespace org.base@1.1.0\nconcept Base { o String id }', 'base11.cto');
        const mfB = mmB.addCTOModel(`namespace org.test@1.0.0
        import org.base@1.1.0.Base
        concept Child extends Base { o String name }`, 'b.cto');

        const results = new Compare().compare(mfA, mfB);
        expect(results.findings).toEqual([]);
        expect(results.result).toBe(CompareResult.NONE);
    });
});
