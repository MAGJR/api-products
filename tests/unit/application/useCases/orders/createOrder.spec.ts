import { CreateOrderUseCase } from "../../../../../src/application/useCases/orders/createOrder"
import { InvalidOrderError } from "../../../../../src/application/errors/invalidOrderError"
import type { ProductRepository } from "../../../../../src/application/repository/productRepository"
import type { OrderRepository } from "../../../../../src/application/repository/orderRepository"
import { ProductNotFoundError } from "../../../../../src/application/errors/productNotFoundError"
import {describe, expect, it, jest } from "@jest/globals"

describe("CreateOrderUseCase", () => {
    it("should reject an order with invalid quantity", async () => {
        const productRepository = {
            list: jest.fn(),
            findById: jest.fn()
        } as ProductRepository

        const orderRepository = {
            create: jest.fn()
        } as OrderRepository

        const sut = new CreateOrderUseCase(
            productRepository,
            orderRepository
        )

        await expect(
            sut.execute({
                items: [
                    {
                        productId: "1",
                        quantity: 0
                    }
                ]
            })
        ).rejects.toBeInstanceOf(InvalidOrderError)

        expect(productRepository.findById).not.toHaveBeenCalled()
        expect(orderRepository.create).not.toHaveBeenCalled()
    })
    it("should reject when the product does not exist", async () => {
    const productRepository = {
        list: jest.fn(),
        findById: jest.fn().mockResolvedValue(null)
    } as ProductRepository

    const orderRepository = {
        create: jest.fn(),
        createIdempotent: jest
            .fn()
            .mockImplementation(async (order) => ({
                order,
                replayed: false
            }))
    } as unknown as OrderRepository

    const sut = new CreateOrderUseCase(
        productRepository,
        orderRepository
    )

    await expect(
        sut.execute({
            idempotencyKey: "key-123",
            items: [
                {
                    productId: "999",
                    quantity: 1
                }
            ]
        })
    ).rejects.toBeInstanceOf(ProductNotFoundError)

    expect(orderRepository.create).not.toHaveBeenCalled()
})
it("should create an order successfully", async () => {
    const productRepository = {
        list: jest.fn(),
        findById: jest.fn().mockResolvedValue({
            id: "1",
            name: "Product 1",
            description: "Description",
            price: 10.99,
            stock: 10
        })
    } as ProductRepository

    const orderRepository = {
        create: jest.fn(),
        createIdempotent: jest
            .fn()
            .mockImplementation(async (order) => ({
                order,
                replayed: false
            }))
    } as unknown as OrderRepository

    const sut = new CreateOrderUseCase(
        productRepository,
        orderRepository
    )

    const order = await sut.execute({
        idempotencyKey: "key-123",
        items: [
            {
                productId: "1",
                quantity: 2
            }
        ]
    })

    expect(orderRepository.createIdempotent).toHaveBeenCalledTimes(1)
    expect(order.status).toBe("pending")
    expect(order.items).toHaveLength(1)
    expect(order.items[0].quantity).toBe(2)
    expect(order.total.getValue()).toBe(21.98)
})
})
