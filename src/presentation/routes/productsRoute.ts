import {Request, Response, Router } from 'express';
import { ListProductsUseCase } from '../../application/useCases/products/listProducts';

export class ProductRoute {
    constructor(
        private listProductsUseCase: ListProductsUseCase,
        readonly router = Router()
    ) {
        this.listProducts();
    }

    async listProducts() {
        this.router.get('/products', async (req: Request, res: Response) => {
            const products = await this.listProductsUseCase.execute();
            res.json(products);
        });
    }
}