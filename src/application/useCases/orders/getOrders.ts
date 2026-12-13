import { OrderNotFoundError } from "../../errors/orderNotFoundError";
import { OrderRepository } from "../../repository/orderRepository";


export class GetOrderUseCase {
    constructor (
        private orderRepository: OrderRepository
    ) {}

    async execute (orderId: string) {
        const order = await this.orderRepository.findById(orderId)

        if(!order) {
            throw new OrderNotFoundError(orderId)
        }

        return order
    }
}