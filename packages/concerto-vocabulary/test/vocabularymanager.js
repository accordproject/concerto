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

'use strict';

const fs = require('fs');
const chai = require('chai');
const { jestSnapshotPlugin } = require('mocha-chai-jest-snapshot');

// eslint-disable-next-line no-unused-vars
const should = chai.should();
const expect = chai.expect;
chai.use(require('chai-things'));
chai.use(require('chai-as-promised'));
chai.use(jestSnapshotPlugin());

const { VocabularyManager } = require('../src');
const { ModelManager, DecoratorManager } = require('@accordproject/concerto-core');

let modelManager = null;
let vocabularyManager = null;

describe('VocabularyManager', () => {
    beforeEach(() => {
        modelManager = new ModelManager();
        const model = fs.readFileSync('./test/org.acme@1.0.0.cto', 'utf-8');
        modelManager.addCTOModel(model);
        const model2 = fs.readFileSync('./test/org.accordproject@1.0.0.cto', 'utf-8');
        modelManager.addCTOModel(model2);
        vocabularyManager = new VocabularyManager();
        vocabularyManager.should.not.be.null;
        const enVocString = fs.readFileSync('./test/org.acme@1.0.0_en.voc', 'utf-8');
        vocabularyManager.addVocabulary(enVocString);
        const enGbVocString = fs.readFileSync('./test/org.acme@1.0.0_en-gb.voc', 'utf-8');
        vocabularyManager.addVocabulary(enGbVocString);
        const frVocString = fs.readFileSync('./test/org.acme@1.0.0_fr.voc', 'utf-8');
        vocabularyManager.addVocabulary(frVocString);
        const zhVocString = fs.readFileSync('./test/org.acme@1.0.0_zh-cn.voc', 'utf-8');
        vocabularyManager.addVocabulary(zhVocString);
        const enVoc2String = fs.readFileSync('./test/com.example@1.0.0_en.voc', 'utf-8');
        vocabularyManager.addVocabulary(enVoc2String);
    });

    afterEach(() => {
        modelManager = null;
        vocabularyManager = null;
    });

    it('addVocabulary (null)', () => {
        should.Throw(() => vocabularyManager.addVocabulary(), Error);
    });

    it('addVocabulary', () => {
        const enVocString = fs.readFileSync('./test/test.voc', 'utf-8');
        const voc = vocabularyManager.addVocabulary(enVocString);
        voc.should.not.be.null;
        voc.getNamespace().should.equal('com.test@1.0.0');
    });

    it('addVocabulary (duplicate)', () => {
        const enVocString = fs.readFileSync('./test/org.acme@1.0.0_en.voc', 'utf-8');
        should.Throw(() => vocabularyManager.addVocabulary(enVocString), Error);
    });

    it('getVocabulary', () => {
        const voc = vocabularyManager.getVocabulary('org.acme@1.0.0', 'en');
        voc.should.not.be.null;
    });

    it('getVocabulary - undefined', () => {
        const voc = vocabularyManager.getVocabulary('foo', 'en');
        (voc === null).should.be.true;
    });

    it('getVocabulary - missing locale', () => {
        const voc = vocabularyManager.getVocabulary('org.acme@1.0.0', 'foo');
        (voc === null).should.be.true;
    });

    it('getVocabulary - lookup', () => {
        const voc = vocabularyManager.getVocabulary('org.acme@1.0.0', 'en-us', { localeMatcher: 'lookup' });
        voc.should.not.be.null;
    });

    it('getVocabulary - lookup fail case insensitive', () => {
        const voc = vocabularyManager.getVocabulary('org.acme@1.0.0', 'en-US');
        (voc === null).should.be.true;
    });

    it('getVocabulary - case insensitive', () => {
        const voc = vocabularyManager.getVocabulary('org.acme@1.0.0', 'en-GB');
        voc.should.not.be.null;
    });

    it('getVocabulary - lookup fail', () => {
        const voc = vocabularyManager.getVocabulary('org.acme@1.0.0', 'zh', { localeMatcher: 'lookup' });
        (voc === null).should.be.true;
    });

    it('getVocabulariesForNamespace', () => {
        const voc = vocabularyManager.getVocabulariesForNamespace('org.acme@1.0.0');
        voc.length.should.equal(4); // en, en-gb, fr, zh-cn
    });

    it('getVocabulariesForLocale', () => {
        const voc = vocabularyManager.getVocabulariesForLocale('en');
        voc.length.should.equal(2);
        const vocFr = vocabularyManager.getVocabulariesForLocale('fr');
        vocFr.length.should.equal(1);
        const missing = vocabularyManager.getVocabulariesForLocale('foo');
        missing.length.should.equal(0);
    });

    it('getTerms - en', () => {
        const voc = vocabularyManager.getVocabulary('org.acme@1.0.0', 'en');
        voc.should.not.be.null;
        const terms = voc.getTerms();
        terms.length.should.equal(5);
    });

    it('getTerms - fr', () => {
        const voc = vocabularyManager.getVocabulary('org.acme@1.0.0', 'fr');
        voc.should.not.be.null;
        const terms = voc.getTerms();
        terms.length.should.equal(2);
    });

    it('getTerms - lookup declaration', () => {
        const terms = vocabularyManager.getTerms('org.acme@1.0.0', 'en', 'Truck');
        terms.Truck.should.equal('A truck');
        terms.description.should.equal('A vehicle capable of carrying cargo');
        terms.tooltip.should.equal('Truck');
    });

    it('getTerms - lookup property', () => {
        const terms = vocabularyManager.getTerms('org.acme@1.0.0', 'en', 'Truck', 'weight');
        terms.weight.should.equal('The weight of the truck');
        terms.description.should.equal('The weight of the truck in KG');
        terms.tooltip.should.equal('Truck weight');
    });

    it('getTerms - lookup unicode', () => {
        const terms = vocabularyManager.getTerms('org.acme@1.0.0', 'zh-cn', 'Color');
        terms.Color.should.equal('颜色');
    });

    it('getTerms - lookup unicode property', () => {
        let terms = vocabularyManager.getTerms('org.acme@1.0.0', 'zh-cn', 'Color', 'RED');
        terms.RED.should.equal('红色');

        terms = vocabularyManager.getTerms('org.acme@1.0.0', 'zh-cn', 'Color', 'GREEN');
        terms.GREEN.should.equal('绿色');

        terms = vocabularyManager.getTerms('org.acme@1.0.0', 'zh-cn', 'Color', 'BLUE');
        terms.BLUE.should.equal('蓝色');
    });

    it('getTerms - lookup missing property', () => {
        const terms = vocabularyManager.getTerms('org.acme@1.0.0', 'en-gb', 'Vehicle', 'foo');
        (terms === null).should.be.true;
    });

    it('getTerms - lookup missing locale', () => {
        const terms = vocabularyManager.getTerms('org.acme@1.0.0', 'zh', 'Vehicle', 'vin');
        (terms === null).should.be.true;
    });

    it('getTerms - missingTermGenerator', () => {
        vocabularyManager = new VocabularyManager({
            missingTermGenerator: VocabularyManager.englishMissingTermGenerator
        });
        let terms = vocabularyManager.getTerms('org.acme@1.0.0', 'en', 'Truck', 'grossWeight');
        terms.grossWeight.should.equal('Gross Weight of the Truck');
    });

    it('getTerm - en', () => {
        const voc = vocabularyManager.getVocabulary('org.acme@1.0.0', 'en');
        voc.should.not.be.null;
        const term = voc.getTerm('Vehicle');
        term.should.equal('A road vehicle');
        const term2 = voc.getTerm('Vehicle', 'vin');
        term2.should.equal('Vehicle Identification Number');
    });

    it('getTerm - fr', () => {
        const voc = vocabularyManager.getVocabulary('org.acme@1.0.0', 'fr');
        voc.should.not.be.null;
        const term = voc.getTerm('Vehicle');
        term.should.equal('Véhicule');
        const term2 = voc.getTerm('Vehicle', 'vin');
        term2.should.equal('Le numéro d\'identification du véhicule (NIV)');
    });

    it('findVocabulary', () => {
        const voc = VocabularyManager.findVocabulary('en-gb', vocabularyManager.getVocabulariesForNamespace('org.acme@1.0.0'));
        voc.should.not.be.null;
    });

    it('getTerm - lookup declaration', () => {
        const term = vocabularyManager.getTerm('org.acme@1.0.0', 'en-gb', 'Truck');
        term.should.equal('A lorry');
    });

    it('getTerm - lookup declaration with identifier', () => {
        const term = vocabularyManager.getTerm('org.acme@1.0.0', 'en', 'Truck', null, 'description');
        term.should.equal('A vehicle capable of carrying cargo');
    });

    it('getTerm - lookup declaration', () => {
        const term = vocabularyManager.getTerm('org.acme@1.0.0', 'en-gb', 'Color');
        term.should.equal('A colour');
    });

    it('getTerm - lookup property', () => {
        const term = vocabularyManager.getTerm('org.acme@1.0.0', 'en-gb', 'Vehicle', 'vin');
        term.should.equal('Vehicle Identification Number');
    });

    it('getTerm - lookup property with identifier', () => {
        const term = vocabularyManager.getTerm('org.acme@1.0.0', 'en-gb', 'Vehicle', 'vin', 'tooltip');
        term.should.equal('VIN');
    });

    it('getTerm - lookup unicode', () => {
        const term = vocabularyManager.getTerm('org.acme@1.0.0', 'zh-cn', 'Color');
        term.should.equal('颜色');
    });

    it('getTerm - lookup unicode property', () => {
        let term = vocabularyManager.getTerm('org.acme@1.0.0', 'zh-cn', 'Color', 'RED');
        term.should.equal('红色');

        term = vocabularyManager.getTerm('org.acme@1.0.0', 'zh-cn', 'Color', 'GREEN');
        term.should.equal('绿色');

        term = vocabularyManager.getTerm('org.acme@1.0.0', 'zh-cn', 'Color', 'BLUE');
        term.should.equal('蓝色');
    });

    it('getTerm - lookup missing property', () => {
        const term = vocabularyManager.getTerm('org.acme@1.0.0', 'en-gb', 'Vehicle', 'foo');
        (term === null).should.be.true;
    });

    it('getTerm - lookup missing locale', () => {
        const term = vocabularyManager.getTerm('org.acme@1.0.0', 'zh', 'Vehicle', 'vin');
        (term === null).should.be.true;
    });

    it('getTerm - missingTermGenerator', () => {
        vocabularyManager = new VocabularyManager({
            missingTermGenerator: VocabularyManager.englishMissingTermGenerator
        });
        let term = vocabularyManager.getTerm('org.acme@1.0.0', 'en', 'Truck', 'grossWeight');
        term.should.equal('Gross Weight of the Truck');
    });

    it('getTerms - missingTermGenerator for namespace', () => {
        vocabularyManager = new VocabularyManager({
            missingTermGenerator: VocabularyManager.englishMissingTermGenerator
        });
        let terms = vocabularyManager.getTerms('org.acme@1.0.0', 'en', null, null);
        terms.term.should.equal('Org.acme');
    });

    it('resolveTerms - class', () => {
        const terms = vocabularyManager.resolveTerms(modelManager, 'org.acme@1.0.0', 'en-gb', 'Truck');
        terms.Truck.should.equal('A lorry');
    });

    it('resolveTerms - class with identifier', () => {
        const terms = vocabularyManager.resolveTerms(modelManager, 'org.acme@1.0.0', 'en-gb', 'Truck');
        terms.description.should.equal('A heavy goods vehicle');
    });

    it('resolveTerms - property', () => {
        const terms = vocabularyManager.resolveTerms(modelManager, 'org.acme@1.0.0', 'en-gb', 'Truck', 'weight');
        terms.weight.should.equal('The weight of the truck');
    });

    it('resolveTerms - property with identifier', () => {
        const terms = vocabularyManager.resolveTerms(modelManager, 'org.acme@1.0.0', 'en-gb', 'Truck', 'weight', 'description');
        terms.description.should.equal('The weight of the truck in KG');
    });

    it('resolveTerms - property on super type', () => {
        const terms = vocabularyManager.resolveTerms(modelManager, 'org.acme@1.0.0', 'en-gb', 'Truck', 'vin');
        terms.vin.should.equal('Vehicle Identification Number');
    });

    it('resolveTerms - missing property', () => {
        const terms = vocabularyManager.resolveTerms(modelManager, 'org.acme@1.0.0', 'en-gb', 'Truck', 'foo');
        (terms === null).should.be.true;
    });

    it('resolveTerms - missing class', () => {
        const terms = vocabularyManager.resolveTerms(modelManager, 'org.acme@1.0.0', 'en-gb', 'Dog');
        (terms === null).should.be.true;
    });

    it('resolveTerms - missing namespace', () => {
        const terms = vocabularyManager.resolveTerms(modelManager, 'org.foo', 'en-gb', 'Dog');
        (terms === null).should.be.true;
    });

    it('resolveTerm - class', () => {
        const term = vocabularyManager.resolveTerm(modelManager, 'org.acme@1.0.0', 'en-gb', 'Truck');
        term.should.equal('A lorry');
    });

    it('resolveTerm - class with identifier', () => {
        const term = vocabularyManager.resolveTerm(modelManager, 'org.acme@1.0.0', 'en-gb', 'Truck', null, 'description');
        term.should.equal('A heavy goods vehicle');
    });

    it('resolveTerm - property', () => {
        const term = vocabularyManager.resolveTerm(modelManager, 'org.acme@1.0.0', 'en-gb', 'Truck', 'weight');
        term.should.equal('The weight of the truck');
    });

    it('resolveTerm - property with identifier', () => {
        const term = vocabularyManager.resolveTerm(modelManager, 'org.acme@1.0.0', 'en-gb', 'Truck', 'weight', 'description');
        term.should.equal('The weight of the truck in KG');
    });

    it('resolveTerm - property on super type', () => {
        const term = vocabularyManager.resolveTerm(modelManager, 'org.acme@1.0.0', 'en-gb', 'Truck', 'vin');
        term.should.equal('Vehicle Identification Number');
    });

    it('resolveTerm - missing property', () => {
        const term = vocabularyManager.resolveTerm(modelManager, 'org.acme@1.0.0', 'en-gb', 'Truck', 'foo');
        (term === null).should.be.true;
    });

    it('resolveTerm - missing class', () => {
        const term = vocabularyManager.resolveTerm(modelManager, 'org.acme@1.0.0', 'en-gb', 'Dog');
        (term === null).should.be.true;
    });

    it('resolveTerm - missing namespace', () => {
        const term = vocabularyManager.resolveTerm(modelManager, 'org.foo', 'en-gb', 'Dog');
        (term === null).should.be.true;
    });

    it('clear', () => {
        vocabularyManager.clear();
        const voc = vocabularyManager.getVocabulary('org.acme@1.0.0', 'en');
        (voc === null).should.be.true;
    });

    it('removeVocabulary', () => {
        vocabularyManager.removeVocabulary('org.acme@1.0.0', 'en');
        const voc = vocabularyManager.getVocabulary('org.acme@1.0.0', 'en');
        (voc === null).should.be.true;
    });

    it('validate', () => {
        const result = vocabularyManager.validate(modelManager);
        result.missingVocabularies.length.should.equal(1);
        result.missingVocabularies[0].should.equal('org.accordproject@1.0.0');
        result.additionalVocabularies.length.should.equal(1);
        result.additionalVocabularies[0].getNamespace().should.equal('com.example@1.0.0');
        result.vocabularies['org.acme@1.0.0/en'].additionalTerms.should.have.members(['Vehicle.model', 'Truck.horsePower']);
        result.vocabularies['org.acme@1.0.0/en'].missingTerms.should.have.members(['Color.RED', 'Color.BLUE', 'Color.GREEN', 'SSN', 'Vehicle.color', 'namespace']);
        result.vocabularies['org.acme@1.0.0/en-gb'].additionalTerms.should.have.members(['Milkfloat', 'Address.BAD_KEY']);
        result.vocabularies['org.acme@1.0.0/fr'].missingTerms.should.have.members(['Color', 'SSN', 'VIN', 'Vehicle.color', 'Address.VALUE', 'Truck', 'namespace']);
        result.vocabularies['org.acme@1.0.0/fr'].additionalTerms.should.have.members([]);
        result.vocabularies['org.acme@1.0.0/zh-cn'].missingTerms.should.have.members(['SSN', 'VIN', 'Address', 'Truck', 'namespace']);
        result.vocabularies['org.acme@1.0.0/zh-cn'].additionalTerms.should.have.members([]);
    });

    it('validate - including namespace terms', () => {
        const result = vocabularyManager.validate(modelManager);
        result.missingVocabularies.length.should.equal(1);
        result.missingVocabularies[0].should.equal('org.accordproject@1.0.0');
        result.additionalVocabularies.length.should.equal(1);
        result.additionalVocabularies[0].getNamespace().should.equal('com.example@1.0.0');
        result.vocabularies['org.acme@1.0.0/en'].additionalTerms.should.have.members(['Vehicle.model', 'Truck.horsePower']);
        result.vocabularies['org.acme@1.0.0/en'].missingTerms.should.have.members(['Color.RED', 'Color.BLUE', 'Color.GREEN', 'SSN', 'Vehicle.color', 'namespace']);
        result.vocabularies['org.acme@1.0.0/en-gb'].additionalTerms.should.have.members(['Milkfloat', 'Address.BAD_KEY']);
        result.vocabularies['org.acme@1.0.0/fr'].missingTerms.should.have.members(['Color', 'SSN', 'VIN', 'Vehicle.color', 'Address.VALUE', 'Truck', 'namespace']);
        result.vocabularies['org.acme@1.0.0/fr'].additionalTerms.should.have.members([]);
        result.vocabularies['org.acme@1.0.0/zh-cn'].missingTerms.should.have.members(['SSN', 'VIN', 'Address', 'Truck', 'namespace']);
        result.vocabularies['org.acme@1.0.0/zh-cn'].additionalTerms.should.have.members([]);
    });

    describe('getTerm / getTerms - falsy term values (no locale fallback)', () => {
        let falsyVocManager;
        const FALSY_VOC_EN = `
locale: en
namespace: org.falsy@1.0.0
declarations:
  - Widget: en-fallback-should-not-appear
    properties:
      - enabled: en-fallback-should-not-appear
`;
        const FALSY_VOC_EN_GB = `
locale: en-gb
namespace: org.falsy@1.0.0
declarations:
  - Widget: false
    properties:
      - enabled: false
      - count: 0
      - label: ""
      - countString: "0"
`;

        beforeEach(() => {
            falsyVocManager = new VocabularyManager();
            falsyVocManager.addVocabulary(FALSY_VOC_EN);
            falsyVocManager.addVocabulary(FALSY_VOC_EN_GB);
        });

        it('getTerm - declaration with boolean false does not fall back to parent locale', () => {
            const term = falsyVocManager.getTerm('org.falsy@1.0.0', 'en-gb', 'Widget');
            term.should.equal(false);
        });

        it('getTerm - property with boolean false does not fall back to parent locale', () => {
            const term = falsyVocManager.getTerm('org.falsy@1.0.0', 'en-gb', 'Widget', 'enabled');
            term.should.equal(false);
        });

        it('getTerm - property with numeric 0 does not fall back to parent locale', () => {
            const term = falsyVocManager.getTerm('org.falsy@1.0.0', 'en-gb', 'Widget', 'count');
            term.should.equal(0);
        });

        it('getTerm - property with empty string does not fall back to parent locale', () => {
            const term = falsyVocManager.getTerm('org.falsy@1.0.0', 'en-gb', 'Widget', 'label');
            term.should.equal('');
        });

        it('getTerms - declaration with boolean false does not fall back to parent locale', () => {
            const terms = falsyVocManager.getTerms('org.falsy@1.0.0', 'en-gb', 'Widget');
            should.exist(terms);
            terms.Widget.should.equal(false);
        });

        it('getTerms - property with boolean false does not fall back to parent locale', () => {
            const terms = falsyVocManager.getTerms('org.falsy@1.0.0', 'en-gb', 'Widget', 'enabled');
            should.exist(terms);
            terms.enabled.should.equal(false);
        });

        it('getTerms - property with numeric 0 does not fall back to parent locale', () => {
            const terms = falsyVocManager.getTerms('org.falsy@1.0.0', 'en-gb', 'Widget', 'count');
            should.exist(terms);
            terms.count.should.equal(0);
        });

        it('getTerms - property with empty string does not fall back to parent locale', () => {
            const terms = falsyVocManager.getTerms('org.falsy@1.0.0', 'en-gb', 'Widget', 'label');
            should.exist(terms);
            terms.label.should.equal('');
        });
        it('getTerms - property with string "0" does not fall back to parent locale', () => {
            const terms = falsyVocManager.getTerms('org.falsy@1.0.0', 'en-gb', 'Widget', 'countString');
            should.exist(terms);
            terms.countString.should.equal('0');
        });
    });

    it('decorateModels', () => {
        vocabularyManager = new VocabularyManager({
            missingTermGenerator: VocabularyManager.englishMissingTermGenerator
        });
        const enVocString = fs.readFileSync('./test/org.acme@1.0.0_en.voc', 'utf-8');
        vocabularyManager.addVocabulary(enVocString);
        const enGbVocString = fs.readFileSync('./test/org.acme@1.0.0_en-gb.voc', 'utf-8');
        vocabularyManager.addVocabulary(enGbVocString);
        const commandSet = vocabularyManager.generateDecoratorCommands(modelManager, 'en-GB');
        expect(commandSet).toMatchSnapshot();
        const newModelManager = DecoratorManager.decorateModels( modelManager, commandSet,
            {validate: true, migrate: true, validateCommands: true});
        const mf = newModelManager.getModelFile('org.acme@1.0.0');
        const vehicleDecl = mf.getAssetDeclaration('Vehicle');
        const decorator = vehicleDecl.getDecorator('Term');
        decorator.getArguments()[0].should.equal('A road vehicle');
        vehicleDecl.getProperty('vin').getDecorator('Term').getArguments()[0].should.equal('Vehicle Identification Number');

        const scalarDeclarations = mf.getScalarDeclarations();
        const ssnDeclaration = scalarDeclarations[0];
        const ssnDecorator = ssnDeclaration.getDecorator('Term');
        ssnDecorator.getArguments()[0].should.equal('SSN');
    });

    it('addVocabulary - preserves flow-style collections as strings', () => {
        const yaml = `locale: en
namespace: org.test@1.0.0
declarations:
  - Person: "{Човек}"
  - Vehicle: A road vehicle
`;
        const vm = new VocabularyManager();
        const voc = vm.addVocabulary(yaml);
        voc.getTerm('Person').should.equal('{Човек}');
        voc.getTerm('Vehicle').should.equal('A road vehicle');
    });

    it('addVocabulary - converts unquoted flow collections to strings with enableSafeVocabParsing', () => {
        const yaml = `locale: en
namespace: org.test@1.0.0
declarations:
  - Person: {name: value}
  - Vehicle: [car, truck]
`;
        const vm = new VocabularyManager();
        const voc = vm.addVocabulary(yaml, { enableSafeVocabParsing: true });
        voc.getTerm('Person').should.equal('{name: value}');
        voc.getTerm('Vehicle').should.equal('[car, truck]');
    });

    it('addVocabulary - throws on malformed YAML', () => {
        const { parseVocabularyYaml } = require('../src/yamlparser');
        should.Throw(() => parseVocabularyYaml('{{{{invalid'), Error);
    });

    it('addVocabulary - enableSafeVocabParsing coerces non-string scalars to strings', () => {
        const yaml = `locale: en
namespace: org.test@1.0.0
declarations:
  - Active: true
  - Count: 42
`;
        const vm = new VocabularyManager();
        const voc = vm.addVocabulary(yaml, { enableSafeVocabParsing: true });
        voc.getTerm('Active').should.equal('true');
        voc.getTerm('Count').should.equal('42');
    });

    it('addVocabulary - enableVocValidator accepts valid YAML', () => {
        const yaml = `namespace: org.test@1.0.0
locale: en
declarations:
  - Vehicle: A road vehicle
`;
        const vm = new VocabularyManager({ enableVocValidator: true });
        const voc = vm.addVocabulary(yaml);
        voc.getTerm('Vehicle').should.equal('A road vehicle');
    });

    it('addVocabulary - enableVocValidator throws on invalid YAML', () => {
        const yaml = `namespace: org.test@1.0.0
locale: en
declarations:
  - Vehicle: true
`;
        const vm = new VocabularyManager({ enableVocValidator: true });
        (() => vm.addVocabulary(yaml)).should.throw();
    });

    it('generateDecoratorCommands - targets property instead of mapElement for enum values named KEY or VALUE', () => {
        const mm = new ModelManager();
        mm.addCTOModel(`namespace org.acme.enumkv@1.0.0

@Term("Sort order")
enum SortOrder {
  @Term("Sort by key")
  @Term_description("Orders entries by their key")
  o KEY
  @Term("Sort by value")
  o VALUE
  @Term("Sort by timestamp")
  o TIMESTAMP
}`, 'enumkv.cto');

        const extracted = DecoratorManager.extractVocabularies(mm, {
            removeDecoratorsFromModel: true,
            locale: 'en',
        });

        const vm = new VocabularyManager();
        vm.addVocabulary(extracted.vocabularies[0]);

        const commandSet = vm.generateDecoratorCommands(extracted.modelManager, 'en');
        const keyCommands = commandSet.commands.filter(
            (c) => c.target.declaration === 'SortOrder' && c.target.property === 'KEY'
        );
        keyCommands.should.have.lengthOf(2);
        keyCommands.forEach((c) => {
            should.not.exist(c.target.mapElement);
        });

        const valueCommands = commandSet.commands.filter(
            (c) => c.target.declaration === 'SortOrder' && c.target.property === 'VALUE'
        );
        valueCommands.should.have.lengthOf(1);
        should.not.exist(valueCommands[0].target.mapElement);

        const redecorated = DecoratorManager.decorateModels(
            extracted.modelManager,
            commandSet,
            { validate: true, validateCommands: true }
        );
        const sortOrder = redecorated.getModelFile('org.acme.enumkv@1.0.0').getType('SortOrder');
        sortOrder.getProperty('KEY').getDecorator('Term').getArguments()[0].should.equal('Sort by key');
        sortOrder.getProperty('KEY').getDecorator('Term_description').getArguments()[0].should.equal('Orders entries by their key');
        sortOrder.getProperty('VALUE').getDecorator('Term').getArguments()[0].should.equal('Sort by value');
        sortOrder.getProperty('TIMESTAMP').getDecorator('Term').getArguments()[0].should.equal('Sort by timestamp');
    });

    it('generateDecoratorCommands - distinguishes concept properties named KEY or VALUE from MapDeclaration elements', () => {
        const mm = new ModelManager();
        mm.addCTOModel(`namespace org.acme.mixedkv@1.0.0

concept BaseEntry {
  o String KEY
}

concept HeaderEntry extends BaseEntry {
  o String VALUE
  o String UNMAPPED
}

concept UntranslatedEntry {
  o String KEY
}

map LookupTable {
  o String
  o String
}`, 'mixedkv.cto');

        const vm = new VocabularyManager();
        vm.addVocabulary(`locale: en
namespace: org.acme.mixedkv@1.0.0
declarations:
  - BaseEntry: Base Entry
    properties:
      - KEY: Entry Key
  - HeaderEntry: Header Entry
    properties:
      - VALUE: Entry Value
  - LookupTable: Lookup Table
    properties:
      - KEY: Lookup Key
      - VALUE: Lookup Value
`);

        const commandSet = vm.generateDecoratorCommands(mm, 'en');

        const untranslatedCommands = commandSet.commands.filter(
            (c) => c.target.declaration === 'UntranslatedEntry'
        );
        untranslatedCommands.should.have.lengthOf(0);

        const headerPropCommands = commandSet.commands.filter(
            (c) => c.target.declaration === 'HeaderEntry' && c.target.property
        );
        headerPropCommands.map((c) => c.target.property).should.deep.equal(['VALUE', 'KEY']);
        headerPropCommands.forEach((c) => {
            should.not.exist(c.target.mapElement);
        });

        const mapCommands = commandSet.commands.filter(
            (c) => c.target.declaration === 'LookupTable' && c.target.mapElement
        );
        mapCommands.map((c) => c.target.mapElement).should.deep.equal(['KEY', 'VALUE']);
        mapCommands.forEach((c) => {
            should.not.exist(c.target.property);
        });

        const decorated = DecoratorManager.decorateModels(
            mm,
            commandSet,
            { validate: true, validateCommands: true }
        );
        const mf = decorated.getModelFile('org.acme.mixedkv@1.0.0');
        const headerDecl = mf.getType('HeaderEntry');
        headerDecl.getOwnProperty('VALUE').getDecorator('Term').getArguments()[0].should.equal('Entry Value');
        headerDecl.getProperty('KEY').getDecorator('Term').getArguments()[0].should.equal('Entry Key');

        const mapDecl = mf.getType('LookupTable');
        mapDecl.getKey().getDecorator('Term').getArguments()[0].should.equal('Lookup Key');
        mapDecl.getValue().getDecorator('Term').getArguments()[0].should.equal('Lookup Value');
    });
});
