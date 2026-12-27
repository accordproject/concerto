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

/**
 * Writer buffers text to be written in memory. It handles simple
 * indentation and tracks the number of lines written.
 * @private
 * @class
 * @memberof module:concerto-util
 */
class Writer {
    public beforeBuffer: string;
    public buffer: string;
    public linesWritten: number;
    private atLineStart: boolean;

    /**
     * Create a Writer.
     */
    constructor() {
        this.beforeBuffer = '';
        this.buffer = '';
        this.linesWritten = 0;
        this.atLineStart = true;
    }

    /**
     * Writes text to the start of the buffer
     * @param tabs - the number of tabs to use
     * @param text - the text to write
     */
    writeBeforeLine(tabs: number, text: string): void {
        for(let n=0; n < tabs; n++) {
            this.beforeBuffer += '   ';
        }
        this.beforeBuffer += text;
        this.beforeBuffer += '\n';
        // Does not update this.atLineStart because beforeBuffer is separate
        // from buffer and always ends with a newline.
        this.countLines(text + '\n', true);
    }

    /**
     * Append text to the buffer
     * @param tabs - the number of tabs to use
     * @param text - the text to write
     */
    writeLine(tabs: number, text: string): void {
        for(let n=0; n < tabs; n++) {
            this.write('   ');
        }
        this.write(text);
        this.write('\n');
    }

    /**
     * Returns the number of lines that have been written to the buffer.
     * @return the number of lines written to the buffer.
     */
    getLineCount(): number {
        return this.linesWritten;
    }


    /**
     * Append text to the buffer, prepending tabs
     * @param tabs - the number of tabs to use
     * @param text - the text to write
     */
    writeIndented(tabs: number, text: string): void {
        for(let n=0; n < tabs; n++) {
            this.write('   ');
        }
        this.write(text);
    }

    /**
     * Append text to the buffer (no automatic newline). The
     * text may contain newlines. Each line the text starts increments the
     * linesWritten counter, including a last line with no newline.
     * @param msg - the text to write
     */
    write(msg: string): void {
        if(typeof msg !== 'string' ) {
            throw new Error('Can only append strings. Argument ' + msg + ' has type ' + typeof msg);
        }

        this.buffer += msg;
        this.atLineStart = this.countLines(msg, this.atLineStart);
    }

    /**
     * Updates linesWritten for each line started in text, including a last
     * line with no newline, and returns whether text ends at a line start.
     * @param text - the text being written
     * @param atLineStart - whether the text begins at the start of a line
     * @return whether the text ends at the start of a line
     * @private
     */
    private countLines(text: string, atLineStart: boolean): boolean {
        // A line is counted when something is written at its start, so a
        // line without a trailing newline still counts, and the newline that
        // ends a line does not count it again.
        for (const part of text.split(/(\r\n|\r|\n)/)) {
            if (part === '') {
                continue;
            }
            if (atLineStart) {
                this.linesWritten++;
            }
            atLineStart = part === '\r\n' || part === '\r' || part === '\n';
        }
        return atLineStart;
    }

    /**
     * Returns the text that has been buffered in this Writer.
     * @return the buffered text.
     */
    getBuffer(): string {
        return this.beforeBuffer + this.buffer;
    }

    /**
     * Empties the underyling buffer and resets the line count.
     */
    clearBuffer(): void {
        this.beforeBuffer = '';
        this.buffer = '';
        this.linesWritten = 0;
        this.atLineStart = true;
    }
}

export { Writer };
export default Writer;
