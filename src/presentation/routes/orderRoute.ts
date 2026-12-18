import {Request, Response, Router } from 'express';
import { CreateOrderUseCase } from '../../application/useCases/orders/createOrder';
import { AppError } from '../../application/errors/appErrors';
import { GetOrderUseCase } from '../../application/useCases/orders/getOrders';

export class OrderRoute {
    constructor(
        private createOrderUseCase: CreateOrderUseCase,
        private getOrderUseCase: GetOrderUseCase,
        readonly router = Router()
    ) {
        this.createOrder();
        this.getOrder();
    }

    private createOrder () {
        this.router.post("/orders", async (req: Request, res: Response) => {
          try {
            const idempotencyKey = req.header("Idempotency-Key")
                if(!idempotencyKey) {
                    return res.status(400).json({
                        error: 'Idempotency-Key header is required'
                    })
                }

            const order = await this.createOrderUseCase.execute({
                ...req.body,
                idempotencyKey
            });
            res.status(201).json(order);
            
          } catch (error) {

           if(error instanceof AppError) {
             return res.status(error.statusCode).json({error: error.message})
           }

           return res.status(500).json({ error: "Internal Server Error" });
        }
        })
    }

    private getOrder () {
        this.router.get('/orders/:id', async (req: Request, res: Response) => {
            try {
                const orderId = Array.isArray(req.params.id)
                    ? req.params.id[0]
                    : req.params.id

                if (!orderId) {
                    return res.status(400).json({ error: "Order id is required" })
                }

                const order = await this.getOrderUseCase.execute(orderId)
                return res.status(200).json(order)
            } catch (error) {
                if(error instanceof AppError) {
                    return res
                    .status(error.statusCode)
                    .json({error: error.message})
                } 
                return res
                    .status(500)
                    .json({error: "Internal Server Error"})
            }
        })
    }
}
