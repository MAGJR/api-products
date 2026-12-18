import { Order } from "../../domain/entities/orders/orders"


export type IdempotentOrderResult = {
    order: Order
    replayed: boolean
}

export type OrderRepository = {
    create(order: Order): Promise<void>
    findById(id: string): Promise<Order | null>

    createIdempotent(
        order: Order,
        idempotencyKey: string,
        requestHash: string
    ): Promise<IdempotentOrderResult>
}