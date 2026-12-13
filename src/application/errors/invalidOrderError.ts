import { AppError } from "./appErrors";


export class InvalidOrderError extends AppError {
    constructor(message: string) {
        super(message, 400);
    }
}