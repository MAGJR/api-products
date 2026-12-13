

export class AppError extends Error {
    constructor(
        readonly message: string,
        readonly statusCode: number
    ) {
        super(message);
    }
    
}