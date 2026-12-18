import { randomUUID } from "node:crypto"
import { Order, OrderItem } from "../../../domain/entities/orders/orders"
import { Money } from "../../../domain/valueObjects/money"
import type { ProductRepository } from "../../repository/productRepository"
import type { OrderRepository } from "../../repository/orderRepository"
import { ProductNotFoundError } from "../../errors/productNotFoundError"
import { InvalidOrderError } from "../../errors/invalidOrderError"
import {
    hashCreateOrderRequest
} from "../../idempotency/hashCreateOrderRequest"


export type CreateOrderInput = {
    idempotencyKey: string
    items: {
        productId: string
        quantity: number
    }[]
}

export class CreateOrderUseCase {
    constructor(
        private productRepository: ProductRepository,
        private orderRepository: OrderRepository
    ) {}

    async execute(input: CreateOrderInput): Promise<Order>{
        
        if(input.items.length === 0) {
            throw new InvalidOrderError("Order must have at least one item")
        } 
        const hasInvalidQuantity = input.items.some((item) => item.quantity <= 0) 
        if(hasInvalidQuantity) {
            throw new InvalidOrderError("All items must have a valid quantity")
        }
        
        const orderItems: OrderItem[] = []
        
        for(const item of input.items) {
        const product = await this.productRepository.findById(item.productId)
        if(!product) {
            throw new ProductNotFoundError(item.productId)
        }

        orderItems.push({
            id: randomUUID(),
            productId: product.id,
            quantity: item.quantity,
            unitPrice: new Money(product.price)
        })
       }
       
       const totalAmount = orderItems.reduce((sum, item) => sum + item.unitPrice.getValue() * item.quantity, 0)
       const total = new Money(totalAmount)
        
        const order: Order = {
            id: randomUUID(),
            status: 'pending',
            items: orderItems,
            total
        }

        const requestHash = hashCreateOrderRequest(input)

        const result = await this.orderRepository.createIdempotent(
            order,
            input.idempotencyKey,
            requestHash
        )

        return result.order
    }


}