import { describe, it, expect, jest } from "@jest/globals"
import { Money } from "../../../../../src/domain/valueObjects/money"
import { GetOrderUseCase } from "../../../../../src/application/useCases/orders/getOrders"
import { OrderNotFoundError } from "../../../../../src/application/errors/orderNotFoundError"
import type { OrderRepository } from "../../../../../src/application/repository/orderRepository"

describe("GetOrderUseCase", () => {
    it("returns the order when it exists", async () => {
        const fakeOrder = {
            id: "order-1",
            status: "pending" as const,
            items: [{ id: "item-1", productId: "1", quantity: 2, unitPrice: new Money(10.99) }],
            total: new Money(21.98)
        }
        const orderRepository = {
            create: jest.fn(),
            findById: jest.fn().mockResolvedValue(fakeOrder)
        } as unknown as OrderRepository
        const useCase = new GetOrderUseCase(orderRepository)

        const result = await useCase.execute("order-1")

        expect(result).toEqual(fakeOrder)
        expect(orderRepository.findById).toHaveBeenCalledWith("order-1")
    })

    it("throws when the order does not exist", async () => {
        const orderRepository = {
            create: jest.fn(),
            findById: jest.fn().mockResolvedValue(null)
        } as unknown as OrderRepository
        const useCase = new GetOrderUseCase(orderRepository)

        await expect(useCase.execute("order-999")).rejects.toBeInstanceOf(OrderNotFoundError)
        expect(orderRepository.findById).toHaveBeenCalledWith("order-999")
    })
})
