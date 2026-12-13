import { Order } from "../../domain/entities/orders/orders"

export type OrderRepository = {
    create(order: Order): Promise<void>
    findById(id: string): Promise<Order | null>
}