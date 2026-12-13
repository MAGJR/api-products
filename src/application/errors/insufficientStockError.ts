import { AppError } from "./appErrors";


export class InsufficientStockError extends AppError {
    constructor(productId: string) 
    {
        super(`Insufficient stock for product: ${productId}`, 409)
    }

}