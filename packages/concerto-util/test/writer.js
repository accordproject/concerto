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

const chai = require('chai');
const should = chai.should();
chai.use(require('chai-as-promised'));
chai.use(require('chai-things'));
const sinon = require('sinon');
const { Writer } = require('../src/writer');

describe('Writer', function () {

    let sandbox;

    beforeEach(() => {
        sandbox = sinon.createSandbox();
    });

    afterEach(() => {
        sandbox.restore();
    });

    describe('#constructor', function() {
        it('main path', function() {
            let writer = new Writer();
            should.exist(writer);
            writer.clearBuffer();

        });
    });

    describe('#writeBeforeLine', function() {
        it('main path', function() {
            let writer = new Writer();
            should.exist(writer);
            writer.writeBeforeLine(1,'Hello World');
            writer.beforeBuffer.should.equal('   Hello World\n');
            writer.linesWritten.should.equal(1);
            writer.getLineCount().should.equal(1);
        });

        it('counts an empty line', function() {
            let writer = new Writer();
            writer.writeBeforeLine(0,'');
            writer.beforeBuffer.should.equal('\n');
            writer.getLineCount().should.equal(1);
        });

        it('counts each line when text contains newlines', function() {
            let writer = new Writer();
            writer.writeBeforeLine(0,'line1\nline2');
            writer.beforeBuffer.should.equal('line1\nline2\n');
            writer.getLineCount().should.equal(2);
        });

        it('counts \\r\\n as a single newline and handles mixed line endings', function() {
            let writer = new Writer();
            writer.writeBeforeLine(0,'a\r\nb\rc');
            writer.beforeBuffer.should.equal('a\r\nb\rc\n');
            writer.getLineCount().should.equal(3);
        });

        it('counts trailing and leading newlines in text', function() {
            let writer = new Writer();
            writer.writeBeforeLine(0,'a\nb\n');
            writer.beforeBuffer.should.equal('a\nb\n\n');
            writer.getLineCount().should.equal(3);

            let writer2 = new Writer();
            writer2.writeBeforeLine(0,'\nfoo');
            writer2.beforeBuffer.should.equal('\nfoo\n');
            writer2.getLineCount().should.equal(2);
        });

        it('does not disturb line tracking for write()', function() {
            let writer = new Writer();
            writer.write('first');
            writer.writeBeforeLine(0,'h1\nh2');
            writer.write(' second\n');
            writer.getBuffer().should.equal('h1\nh2\nfirst second\n');
            writer.getLineCount().should.equal(3);
        });
    });


    describe('#writeLine', function() {
        it('main path', function() {
            let writer = new Writer();
            should.exist(writer);
            writer.writeLine(1,'Hello World');
            writer.buffer.should.equal('   Hello World\n');
            writer.linesWritten.should.equal(1);
            writer.getBuffer().should.equal('   Hello World\n');
        });

        it('counts one line per call, whatever the indentation', function() {
            let writer = new Writer();
            writer.writeLine(0,'a');
            writer.writeLine(3,'b');
            writer.writeLine(1,'c');
            writer.getLineCount().should.equal(3);
        });

        it('counts the same as writeBeforeLine for the same line', function() {
            let writer = new Writer();
            writer.writeBeforeLine(2,'Hello World');
            writer.writeLine(2,'Hello World');
            writer.getLineCount().should.equal(2);
        });
    });
    describe('#writeIndented', function() {
        it('main path', function() {
            let writer = new Writer();
            should.exist(writer);
            writer.writeIndented(1,'Hello World');

            writer.linesWritten.should.equal(1);
            writer.getBuffer().should.equal('   Hello World');
        });

        it('counts a line once when writeLine finishes it', function() {
            let writer = new Writer();
            writer.writeIndented(1,'Hello');
            writer.writeLine(0,' World');
            writer.getBuffer().should.equal('   Hello World\n');
            writer.getLineCount().should.equal(1);
        });
    });

    describe('#write', ()=>{
        it('writes a line that is not a string', ()=>{
            (()=>{
                let writer = new Writer();
                should.exist(writer);
                writer.write(false);
            }).should.throws(/Can only append strings/);

        });

        it('does not count empty text as a line', ()=>{
            let writer = new Writer();
            writer.write('');
            writer.getLineCount().should.equal(0);
        });

        it('counts text without a newline as one line, however many writes it takes', ()=>{
            let writer = new Writer();
            writer.write('Hel');
            writer.write('lo');
            writer.getLineCount().should.equal(1);
            writer.write('\n');
            writer.getLineCount().should.equal(1);
        });

        it('counts empty lines', ()=>{
            let writer = new Writer();
            writer.write('\n\n');
            writer.getLineCount().should.equal(2);
        });

        it('counts each line in the text', ()=>{
            let writer = new Writer();
            writer.write('a\nb\nc\n');
            writer.getLineCount().should.equal(3);
            writer.write('d');
            writer.getLineCount().should.equal(4);
        });

        it('counts \\r\\n as a single newline and handles mixed line endings', ()=>{
            let writer = new Writer();
            writer.write('a\r\nb\rc\n');
            writer.getLineCount().should.equal(3);
        });
    });

    describe('#clearBuffer', ()=>{
        it('resets the line count', ()=>{
            let writer = new Writer();
            writer.writeLine(1,'Hello World');
            writer.writeBeforeLine(1,'Hello World');
            writer.clearBuffer();
            writer.getLineCount().should.equal(0);
            writer.getBuffer().should.equal('');
        });
    });
});
