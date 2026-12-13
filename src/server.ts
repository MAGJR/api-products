
import type { Express } from "express"

export class Server {    
    constructor(private app: Express ) {}

    start(port: number) {
        this.app.listen(port, () => {
            console.log(`Server is running on port ${port}`);
        })
    }
}
