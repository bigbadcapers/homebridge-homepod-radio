import { promises as fs } from 'fs';
import * as path from 'path';
export class Storage {
    filePath;
    constructor(filePath) {
        this.filePath = filePath;
    }
    async write(data) {
        await fs.mkdir(path.dirname(this.filePath), { recursive: true });
        await fs.writeFile(this.filePath, JSON.stringify(data), 'utf8');
    }
    async read() {
        try {
            const data = await fs.readFile(this.filePath);
            return JSON.parse(data.toString());
        }
        catch (err) {
            return null;
        }
    }
}
//# sourceMappingURL=storage.js.map