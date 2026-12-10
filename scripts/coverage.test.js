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

/* eslint-disable strict */
'use strict';

const { describe, it, beforeEach, afterEach } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawnSync } = require('child_process');

const {
    getDestinationFileName,
    resolveCoverageFiles,
    runCoverageCollection,
} = require('./coverage');

/**
 * Creates a directory tree inside the test root.
 * @param {string} rootDir - base temporary directory
 * @param {string} relPath - relative file path
 * @param {string} content - file contents
 */
function writeTempFile(rootDir, relPath, content) {
    const fullPath = path.join(rootDir, relPath);
    fs.mkdirSync(path.dirname(fullPath), { recursive: true });
    fs.writeFileSync(fullPath, content, 'utf8');
}

describe('scripts/coverage.js', () => {
    let tmpDir;

    beforeEach(() => {
        tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'concerto-coverage-test-'));
    });

    afterEach(() => {
        fs.rmSync(tmpDir, { recursive: true, force: true });
    });

    it('derives collision-free destination names for top-level and nested packages', () => {
        assert.equal(getDestinationFileName('packages/concerto-core'), 'concerto-core.json');
        assert.equal(
            getDestinationFileName('packages/concerto-linter/default-ruleset'),
            'concerto-linter-default-ruleset.json'
        );
    });

    it('skips directories without package.json or scripts.test and deduplicates overlapping globs', async () => {
        writeTempFile(tmpDir, 'packages/concerto-types/src/index.ts', 'export {};');
        writeTempFile(
            tmpDir,
            'packages/concerto-notest/package.json',
            JSON.stringify({ name: 'no-test', scripts: { build: 'tsc' } })
        );
        writeTempFile(
            tmpDir,
            'packages/concerto-a/package.json',
            JSON.stringify({ name: 'a', scripts: { test: 'jest --coverage' } })
        );
        writeTempFile(
            tmpDir,
            'packages/concerto-a/coverage/coverage-final.json',
            '{"a":1}'
        );
        writeTempFile(
            tmpDir,
            'packages/concerto-linter/default-ruleset/package.json',
            JSON.stringify({ name: 'ruleset', scripts: { test: 'jest --coverage' } })
        );
        writeTempFile(
            tmpDir,
            'packages/concerto-linter/default-ruleset/coverage/coverage-final.json',
            '{"ruleset":2}'
        );

        writeTempFile(tmpDir, 'out-cov/stale.json', '{"stale":true}');

        const resolved = resolveCoverageFiles(
            ['packages/concerto-*', 'packages/concerto-a', 'packages/concerto-linter/default-ruleset'],
            tmpDir
        );
        assert.equal(resolved.length, 2);

        const copied = await runCoverageCollection(
            ['packages/concerto-*', 'packages/concerto-linter/default-ruleset'],
            'out-cov',
            tmpDir
        );
        assert.equal(copied.length, 2);
        assert.equal(fs.existsSync(path.join(tmpDir, 'out-cov/stale.json')), false);
        assert.equal(fs.readFileSync(path.join(tmpDir, 'out-cov/concerto-a.json'), 'utf8'), '{"a":1}');
        assert.equal(
            fs.readFileSync(path.join(tmpDir, 'out-cov/concerto-linter-default-ruleset.json'), 'utf8'),
            '{"ruleset":2}'
        );
    });

    it('rejects when no patterns or no tested packages match', async () => {
        await assert.rejects(
            runCoverageCollection([], 'coverage', tmpDir),
            /At least one workspace glob pattern is required/
        );

        writeTempFile(tmpDir, 'packages/concerto-types/src/index.ts', 'export {};');
        await assert.rejects(
            runCoverageCollection(['packages/concerto-*'], 'coverage', tmpDir),
            /No tested packages matched patterns/
        );
    });

    it('fails with non-zero exit code when a tested package is missing coverage-final.json', async () => {
        writeTempFile(
            tmpDir,
            'packages/concerto-analysis/package.json',
            JSON.stringify({ name: '@accordproject/concerto-analysis', scripts: { test: 'jest --coverage' } })
        );

        await assert.rejects(
            runCoverageCollection(['packages/concerto-*'], 'coverage', tmpDir),
            (err) => err && err.code === 'ENOENT'
        );

        const scriptPath = path.resolve(__dirname, 'coverage.js');
        const result = spawnSync(process.execPath, [scriptPath, 'packages/concerto-*'], {
            cwd: tmpDir,
            encoding: 'utf8',
        });
        assert.equal(result.status, 1);
        assert.match(result.stderr, /ENOENT/);
    });
});
