import { testRules } from '../test-rule';
import abstractMustSubclassed from '../../src/abstract-must-subclassed';
import { hasConcreteSubclass } from '../../src/functions/find-abstract-declaration';

describe('Abstract Must Be Subclassed Rule', () => {
    test('should not report any violations when all abstract declarations have concrete subclasses', async () => {
        const results = await testRules({
            rules: {
                'abstract-must-subclassed': abstractMustSubclassed,
            }
        }, 'abstract-must-subclassed-valid.cto');
        expect(results).toHaveLength(0);
    });

    test('should not report violations for multi-level abstract inheritance with a concrete descendant', async () => {
        const results = await testRules({
            rules: {
                'abstract-must-subclassed': abstractMustSubclassed,
            }
        }, 'abstract-must-subclassed-multilevel-valid.cto');
        expect(results).toHaveLength(0);
    });

    test('should report violations when abstract declarations have no concrete subclasses', async () => {
        const results = await testRules({
            rules: {
                'abstract-must-subclassed': abstractMustSubclassed,
            }
        }, 'abstract-must-subclassed-invalid.cto');

        // We expect multiple violations - one for each abstract declaration without concrete subclass
        expect(results.length).toBeGreaterThan(0);

        // Check that the rule code is correct
        results.forEach(result => {
            expect(result.code).toBe('abstract-must-subclassed');
        });

        // Check that the message contains the expected text
        const messageText = results.map(r => r.message).join(' ');
        expect(messageText).toContain('must have concrete subclasses');
    });

    test('should only report abstract branches that lack a concrete descendant', async () => {
        const results = await testRules({
            rules: {
                'abstract-must-subclassed': abstractMustSubclassed,
            }
        }, 'abstract-must-subclassed-branching-invalid.cto');

        expect(results).toHaveLength(1);
        expect(results[0].code).toBe('abstract-must-subclassed');
        expect(results[0].message).toBe('Abstract declaration \'Reptile\' must have concrete subclasses');
    });

    test('should ignore external namespace superTypes and guard against cycles', () => {
        const externalMatchResults = hasConcreteSubclass(
            {
                namespace: 'org.example@1.0.0',
                declarations: [
                    { name: 'Animal', isAbstract: true },
                    { name: 'LocalWrapper', isAbstract: false, superType: { name: 'Animal', namespace: 'org.other@1.0.0' } },
                ],
            },
            null,
            { path: ['models', 0], document: {} as never, documentInventory: {} as never, rule: {} as never }
        );
        expect(externalMatchResults).toEqual([
            { message: 'Abstract declaration \'Animal\' must have concrete subclasses' },
        ]);

        const cyclicResults = hasConcreteSubclass(
            {
                namespace: 'org.example@1.0.0',
                declarations: [
                    { name: 'CycleA', isAbstract: true, superType: { name: 'CycleB' } },
                    { name: 'CycleB', isAbstract: true, superType: { name: 'CycleA' } },
                    { name: 'ConcreteC', isAbstract: false, superType: { name: 'CycleA' } },
                ],
            },
            null,
            { path: ['models', 0], document: {} as never, documentInventory: {} as never, rule: {} as never }
        );
        expect(cyclicResults).toEqual([]);
    });
});
