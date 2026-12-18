import express from "express"
import { describe, it, expect, jest } from "@jest/globals"
import request from "supertest"
import { OrderRoute } from "../../../src/presentation/routes/orderRoute"
import type { CreateOrderUseCase } from "../../../src/application/useCases/orders/createOrder"
import type { GetOrderUseCase } from "../../../src/application/useCases/orders/getOrders"
import { InsufficientStockError } from "../../../src/application/errors/insufficientStockError"
import { OrderNotFoundError } from "../../../src/application/errors/orderNotFoundError"
import { IdempotencyConflictError } from "../../../src/application/errors/idempotencyConflictError"

describe("Order routes", () => {
    it("returns 201 when the order is valid", async () => {
        const fakeOrder = {
            id: "order-1",
            status: "pending",
            items: [{ id: "item-1", productId: 1, quantity: 2, unitPrice: { amount: 10.99 } }],
            total: { amount: 21.98 }
        }
        const createOrderUseCase = { execute: jest.fn().mockResolvedValue(fakeOrder) } as unknown as CreateOrderUseCase
        const getOrderUseCase = { execute: jest.fn() } as unknown as GetOrderUseCase
        const orderRoute = new OrderRoute(createOrderUseCase, getOrderUseCase)
        const app = express()
        app.use(express.json())
        app.use(orderRoute.router)

        const response = await request(app)
            .post("/orders")
            .set("Idempotency-Key", "key-123")
            .send({ items: [{ productId: "1", quantity: 2 }] })

        expect(response.status).toBe(201)
        expect(response.body).toEqual(fakeOrder)
        expect(createOrderUseCase.execute).toHaveBeenCalledWith({
            items: [{ productId: "1", quantity: 2 }],
            idempotencyKey: "key-123"
        })
    })

    it("returns 409 when stock is insufficient", async () => {
        const createOrderUseCase = { execute: jest.fn().mockRejectedValue(new InsufficientStockError("1")) } as unknown as CreateOrderUseCase
        const getOrderUseCase = { execute: jest.fn() } as unknown as GetOrderUseCase
        const orderRoute = new OrderRoute(createOrderUseCase, getOrderUseCase)
        const app = express()
        app.use(express.json())
        app.use(orderRoute.router)

        const response = await request(app)
            .post("/orders")
            .set("Idempotency-Key", "key-123")
            .send({ items: [{ productId: "1", quantity: 999 }] })

        expect(response.status).toBe(409)
        expect(response.body).toEqual({ error: "Insufficient stock for product: 1" })
    })

    it("requires an Idempotency-Key header", async () => {
        const createOrderUseCase = { execute: jest.fn() } as unknown as CreateOrderUseCase
        const getOrderUseCase = { execute: jest.fn() } as unknown as GetOrderUseCase
        const orderRoute = new OrderRoute(createOrderUseCase, getOrderUseCase)
        const app = express()
        app.use(express.json())
        app.use(orderRoute.router)

        const response = await request(app)
            .post("/orders")
            .send({ items: [{ productId: "1", quantity: 1 }] })

        expect(response.status).toBe(400)
        expect(response.body).toEqual({ error: "Idempotency-Key header is required" })
        expect(createOrderUseCase.execute).not.toHaveBeenCalled()
    })

    it("forwards the same Idempotency-Key on a repeated request", async () => {
        const fakeOrder = { id: "order-1", status: "pending", items: [], total: { amount: 10.99 } }
        const createOrderUseCase = {
            execute: jest.fn().mockResolvedValue(fakeOrder)
        } as unknown as CreateOrderUseCase
        const getOrderUseCase = { execute: jest.fn() } as unknown as GetOrderUseCase
        const orderRoute = new OrderRoute(createOrderUseCase, getOrderUseCase)
        const app = express()
        app.use(express.json())
        app.use(orderRoute.router)

        const payload = { items: [{ productId: "1", quantity: 1 }] }
        const first = await request(app).post("/orders").set("Idempotency-Key", "repeat-key").send(payload)
        const second = await request(app).post("/orders").set("Idempotency-Key", "repeat-key").send(payload)

        expect(first.status).toBe(201)
        expect(second.status).toBe(201)
        expect(second.body).toEqual(fakeOrder)
        expect(createOrderUseCase.execute).toHaveBeenNthCalledWith(2, {
            ...payload,
            idempotencyKey: "repeat-key"
        })
    })

    it("returns 409 when the use case detects an idempotency conflict", async () => {
        const createOrderUseCase = {
            execute: jest.fn().mockRejectedValue(new IdempotencyConflictError())
        } as unknown as CreateOrderUseCase
        const getOrderUseCase = { execute: jest.fn() } as unknown as GetOrderUseCase
        const orderRoute = new OrderRoute(createOrderUseCase, getOrderUseCase)
        const app = express()
        app.use(express.json())
        app.use(orderRoute.router)

        const response = await request(app)
            .post("/orders")
            .set("Idempotency-Key", "conflict-key")
            .send({ items: [{ productId: "1", quantity: 2 }] })

        expect(response.status).toBe(409)
        expect(response.body).toEqual({
            error: "Idempotency-Key was already used with a different request"
        })
    })

    it("returns 200 when the order exists", async () => {
        const fakeOrder = { id: "order-1", status: "pending", items: [], total: { amount: 21.98 } }
        const createOrderUseCase = { execute: jest.fn() } as unknown as CreateOrderUseCase
        const getOrderUseCase = { execute: jest.fn().mockResolvedValue(fakeOrder) } as unknown as GetOrderUseCase
        const orderRoute = new OrderRoute(createOrderUseCase, getOrderUseCase)
        const app = express()
        app.use(express.json())
        app.use(orderRoute.router)

        const response = await request(app).get("/orders/order-1")

        expect(response.status).toBe(200)
        expect(response.body).toEqual(fakeOrder)
        expect(getOrderUseCase.execute).toHaveBeenCalledWith("order-1")
    })

    it("returns 404 when the order does not exist", async () => {
        const createOrderUseCase = { execute: jest.fn() } as unknown as CreateOrderUseCase
        const getOrderUseCase = { execute: jest.fn().mockRejectedValue(new OrderNotFoundError("order-999")) } as unknown as GetOrderUseCase
        const orderRoute = new OrderRoute(createOrderUseCase, getOrderUseCase)
        const app = express()
        app.use(express.json())
        app.use(orderRoute.router)

        const response = await request(app).get("/orders/order-999")

        expect(response.status).toBe(404)
        expect(response.body).toEqual({ error: "Order not found: order-999" })
    })
})
