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

const { HTTPFileLoader } = require('../../src/loaders/httpfileloader');

const chai = require('chai');
chai.should();
chai.use(require('chai-things'));
chai.use(require('chai-as-promised'));
const sinon = require('sinon');

const { Agent, MockAgent, setGlobalDispatcher } = require('undici');
const model = 'namespace org.accordproject.usa.business';

const defaultProcessFile = (name, data) => {
    return { name, data };
};

describe('HTTPModeFilelLoader', () => {
    let sandbox;
    let mockAgent;

    beforeEach(() => {
        mockAgent = new MockAgent();

        mockAgent
            .get('https://raw.githubusercontent.com')
            .intercept({ path: '/accordproject/business.cto' })
            .reply(200, model);

        mockAgent
            .get('https://missing.com')
            .intercept({ path: '/test' })
            .reply(404);

        setGlobalDispatcher(mockAgent);
        mockAgent.disableNetConnect();
        sandbox = sinon.createSandbox();
    });

    afterEach(async () => {
        await mockAgent.close();
        setGlobalDispatcher(new Agent());
        sandbox.restore();
    });

    describe('#accept', () => {
        it('should accept http URIs', () => {
            const ml = new HTTPFileLoader(defaultProcessFile);
            ml.accepts('http://goo').should.be.true;
        });

        it('should accept https URIs', () => {
            const ml = new HTTPFileLoader(defaultProcessFile);
            ml.accepts('https://goo').should.be.true;
        });

        it('should reject unknown URIs', () => {
            const ml = new HTTPFileLoader(defaultProcessFile);
            ml.accepts('foo://goo').should.be.false;
        });
    });

    describe('#load', () => {

        it('should load https URIs', () => {
            const ml = new HTTPFileLoader(defaultProcessFile);
            const url = 'https://raw.githubusercontent.com/accordproject/business.cto';
            return ml.load(url)
                .then((mf) => {
                    mf.should.be.deep.equal({
                        name: '@raw.githubusercontent.com.accordproject.business.cto',
                        data: model
                    });
                });
        });

        it('should throw on 404', () => {
            const ml = new HTTPFileLoader(defaultProcessFile);
            const url = 'https://missing.com/test';
            return ml.load(url).should.be.rejectedWith(/HTTP request failed with status: 404/);
        });

        it('should reject when request exceeds timeoutMs', () => {
            mockAgent
                .get('https://slow.example.com')
                .intercept({ path: '/slow.cto' })
                .reply(200, model)
                .delay(200);

            const ml = new HTTPFileLoader(defaultProcessFile);
            return ml.load('https://slow.example.com/slow.cto', { timeoutMs: 25 })
                .should.be.rejectedWith(/HTTP request timed out after 25ms/);
        });

        it('should reject when caller signal is already aborted', () => {
            const ml = new HTTPFileLoader(defaultProcessFile);
            const controller = new AbortController();
            controller.abort(new Error('caller aborted'));

            return ml.load('https://raw.githubusercontent.com/accordproject/business.cto', { signal: controller.signal })
                .should.be.rejectedWith(/caller aborted/);
        });

        it('should reject when caller signal aborts in-flight', () => {
            mockAgent
                .get('https://slow.example.com')
                .intercept({ path: '/abort.cto' })
                .reply(200, model)
                .delay(200);

            const ml = new HTTPFileLoader(defaultProcessFile);
            const controller = new AbortController();
            setTimeout(() => controller.abort(new Error('aborted mid-flight')), 20);

            return ml.load('https://slow.example.com/abort.cto', { signal: controller.signal, timeoutMs: 5000 })
                .should.be.rejectedWith(/aborted mid-flight/);
        });

        it('should reject when Content-Length exceeds maxBytes', () => {
            mockAgent
                .get('https://large.example.com')
                .intercept({ path: '/huge-header.cto' })
                .reply(200, 'x'.repeat(200), {
                    headers: { 'content-length': '200' }
                });

            const ml = new HTTPFileLoader(defaultProcessFile);
            return ml.load('https://large.example.com/huge-header.cto', { maxBytes: 100 })
                .should.be.rejectedWith(/Response size 200 bytes exceeds maximum allowed size of 100 bytes/);
        });

        it('should cancel stream and reject when chunked body exceeds maxBytes', async () => {
            const cancelSpy = sandbox.spy();
            const chunks = [
                { done: false, value: new Uint8Array(60).fill(97) },
                { done: false, value: new Uint8Array(60).fill(98) },
                { done: true, value: undefined }
            ];
            let index = 0;

            sandbox.stub(global, 'fetch').resolves({
                ok: true,
                status: 200,
                headers: { get: () => null },
                body: {
                    getReader: () => ({
                        read: async () => chunks[index++],
                        cancel: async () => {
                            cancelSpy();
                        }
                    })
                },
                text: async () => ''
            });

            const ml = new HTTPFileLoader(defaultProcessFile);
            await ml.load('https://stream.example.com/model.cto', { maxBytes: 100 })
                .should.be.rejectedWith(/Response size exceeds maximum allowed size of 100 bytes/);
            cancelSpy.calledOnce.should.be.true;
        });

        it('should enforce maxBytes on fallback response.text() when body stream is absent', async () => {
            sandbox.stub(global, 'fetch').resolves({
                ok: true,
                status: 200,
                text: async () => 'x'.repeat(150)
            });

            const ml = new HTTPFileLoader(defaultProcessFile);
            await ml.load('https://fallback.example.com/too-big.cto', { maxBytes: 100 })
                .should.be.rejectedWith(/Response size exceeds maximum allowed size of 100 bytes/);
        });

        it('should load successfully on fallback response.text() when within maxBytes', async () => {
            sandbox.stub(global, 'fetch').resolves({
                ok: true,
                status: 200,
                text: async () => model
            });

            const ml = new HTTPFileLoader(defaultProcessFile);
            const result = await ml.load('https://fallback.example.com/ok.cto', { maxBytes: 1024 });
            result.should.be.deep.equal({
                name: '@fallback.example.com.ok.cto',
                data: model
            });
        });
    });
});
