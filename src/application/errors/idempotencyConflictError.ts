import { AppError } from "./appErrors";


export class IdempotencyConflictError extends AppError {
    constructor () {
        super ("Idempotency-Key was already used with a different request", 409)  
    }
}