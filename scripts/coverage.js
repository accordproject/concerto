#!/usr/bin/env node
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

const fs = require('fs');
const path = require('path');
const glob = require('glob');

/**
 * Normalizes a directory path to POSIX separators without leading/trailing slashes.
 * @param {string} dir - directory path
 * @returns {string} normalized path
 */
function normalizeDir(dir) {
    return dir.split(path.sep).join('/').replace(/^\.\//, '').replace(/\/+$/, '');
}

/**
 * Checks whether a directory is a tested package (has package.json with a test script).
 * Non-package directories such as legacy `packages/concerto-types` are skipped.
 * @param {string} dir - directory path
 * @returns {boolean} true if the directory contains a package.json with scripts.test
 */
function isTestedPackage(dir) {
    const pkgPath = path.join(dir, 'package.json');
    if (!fs.existsSync(pkgPath)) {
        return false;
    }
    const pkg = JSON.parse(fs.readFileSync(pkgPath, 'utf8'));
    return Boolean(pkg && pkg.scripts && pkg.scripts.test);
}

/**
 * Builds a collision-free output filename for a package directory.
 * @param {string} dir - normalized package directory path
 * @returns {string} destination JSON filename
 */
function getDestinationFileName(dir) {
    const normalized = normalizeDir(dir).replace(/^packages\//, '');
    return `${normalized.replace(/\//g, '-')}.json`;
}

/**
 * Resolves coverage-final.json source/destination entries for all tested packages
 * matching the supplied glob patterns.
 * @param {string[]} patterns - glob patterns for workspace directories
 * @param {string} [cwd=process.cwd()] - working directory for glob resolution
 * @returns {Array<{source: string, destination: string}>} files to copy
 */
function resolveCoverageFiles(patterns, cwd = process.cwd()) {
    const seenDirs = new Set();
    const files = [];

    for (const pattern of patterns) {
        const matches = glob.sync(pattern, { cwd });
        for (const match of matches) {
            const normalized = normalizeDir(match);
            if (seenDirs.has(normalized)) {
                continue;
            }
            seenDirs.add(normalized);

            const fullDir = path.resolve(cwd, normalized);
            if (!fs.existsSync(fullDir) || !fs.statSync(fullDir).isDirectory()) {
                continue;
            }
            if (!isTestedPackage(fullDir)) {
                continue;
            }

            files.push({
                source: path.join(fullDir, 'coverage', 'coverage-final.json'),
                destination: getDestinationFileName(normalized),
            });
        }
    }

    return files;
}

/**
 * Copies package coverage JSON files into destDir.
 * @param {Array<{source: string, destination: string}>} files - files to copy
 * @param {string} destDir - destination directory
 * @returns {Promise<void>} resolves once all files are copied
 */
async function copyFiles(files, destDir) {
    fs.mkdirSync(destDir, { recursive: true });
    await Promise.all(
        files.map((file) => fs.promises.copyFile(file.source, path.join(destDir, file.destination)))
    );
}

/**
 * Collects coverage-final.json files for all tested packages matching patterns.
 * @param {string[]} patterns - glob patterns
 * @param {string} [destDir='coverage'] - output directory
 * @param {string} [cwd=process.cwd()] - working directory
 * @returns {Promise<Array<{source: string, destination: string}>>} copied file descriptors
 */
async function runCoverageCollection(patterns, destDir = 'coverage', cwd = process.cwd()) {
    if (!Array.isArray(patterns) || patterns.length === 0) {
        throw new Error('At least one workspace glob pattern is required.');
    }

    const files = resolveCoverageFiles(patterns, cwd);
    if (files.length === 0) {
        throw new Error(`No tested packages matched patterns: ${patterns.join(', ')}`);
    }

    const resolvedDest = path.isAbsolute(destDir) ? destDir : path.resolve(cwd, destDir);
    if (fs.existsSync(resolvedDest)) {
        for (const entry of fs.readdirSync(resolvedDest)) {
            if (entry.endsWith('.json')) {
                fs.rmSync(path.join(resolvedDest, entry));
            }
        }
    }

    await copyFiles(files, resolvedDest);
    return files;
}

if (require.main === module) {
    runCoverageCollection(process.argv.slice(2), 'coverage')
        .then((files) => {
            process.stdout.write(`Copied ${files.length} coverage file(s).\n`);
        })
        .catch((err) => {
            process.stderr.write(`${err instanceof Error ? err.stack || err.message : String(err)}\n`);
            process.exitCode = 1;
        });
}

module.exports = {
    copyFiles,
    getDestinationFileName,
    isTestedPackage,
    normalizeDir,
    resolveCoverageFiles,
    runCoverageCollection,
};
