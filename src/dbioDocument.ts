export interface DbioMethod {
    name: string;
    inputDto: string;
    outputDto: string;
    sql: string;
}

export interface DbioData {
    packageName: string;
    className: string;
    methods: DbioMethod[];
}

export class DbioDocument {
    private data: DbioData;

    constructor(initialData?: DbioData) {
        this.data = initialData || {
            packageName: '',
            className: '',
            methods: []
        };
    }

    public getData(): DbioData {
        return this.data;
    }

    public setData(data: DbioData): void {
        this.data = data;
    }

    public addMethod(method: DbioMethod): void {
        this.data.methods.push(method);
    }

    public updateMethod(index: number, method: DbioMethod): void {
        if (index >= 0 && index < this.data.methods.length) {
            this.data.methods[index] = method;
        }
    }

    public deleteMethod(index: number): void {
        if (index >= 0 && index < this.data.methods.length) {
            this.data.methods.splice(index, 1);
        }
    }

    public toJSON(): string {
        return JSON.stringify(this.data, null, 2);
    }

    public static fromJSON(json: string): DbioDocument {
        try {
            const data = JSON.parse(json) as DbioData;
            return new DbioDocument(data);
        } catch (error) {
            return new DbioDocument();
        }
    }
}
