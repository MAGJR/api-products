import { afterAll, afterEach,  beforeEach, describe, expect, it } from "@jest/globals"
import { randomUUID } from "node:crypto"

import { pool } from "../../../src/infra/database/database"
import { PostgreOrderRepository } from "../../../src/infra/repository/postgreOrderRepository"
import type { Order } from "../../../src/domain/entities/orders/orders"
import { Money } from "../../../src/domain/valueObjects/money"
import { InsufficientStockError } from "../../../src/application/errors/insufficientStockError"
import { IdempotencyConflictError } from "../../../src/application/errors/idempotencyConflictError"



describe("PostgreOrderRepository", () => {
    const repository = new PostgreOrderRepository(pool)
    let orderId: string

    beforeEach(async () => {
        orderId = randomUUID()

        await pool.query(
            "UPDATE products SET stock = 10 WHERE id = 1"
        )
    })

    afterEach(async () => {
    await pool.query(
        "DELETE FROM orders WHERE id = $1",
        [orderId]
    )

    await pool.query(
        "UPDATE products SET stock = 100 WHERE id = 1"
    )
})

    afterAll(async () => {
        await pool.end()
    })
    

    it("should persist an order, its item and decrease stock", async () => {
        const order: Order = {
            id: orderId,
            status: "pending",
            items: [
                {
                    id: randomUUID(),
                    productId: "1",
                    quantity: 2,
                    unitPrice: new Money(10.99)
                }
            ],
            total: new Money(21.98)
        }

        await repository.create(order)

        const savedOrder = await pool.query(
            "SELECT id, status, total FROM orders WHERE id = $1",
            [orderId]
        )

        const savedItem = await pool.query(
            "SELECT order_id, product_id, quantity, unit_price FROM order_items WHERE order_id = $1",
            [orderId]
        )

        const savedProduct = await pool.query(
            "SELECT stock FROM products WHERE id = 1"
        )

        expect(savedOrder.rows).toHaveLength(1)
        expect(savedOrder.rows[0].status).toBe("pending")
        expect(savedOrder.rows[0].total).toBe("21.98")

        expect(savedItem.rows).toHaveLength(1)
        expect(savedItem.rows[0].quantity).toBe(2)
        expect(savedItem.rows[0].unit_price).toBe("10.99")

        expect(savedProduct.rows[0].stock).toBe(8)
    })

    it("should find an order with its items", async () => {
        const order: Order = {
            id: orderId,
            status: "pending",
            items: [
                {
                    id: randomUUID(),
                    productId: "1",
                    quantity: 2,
                    unitPrice: new Money(10.99)
                }
            ],
            total: new Money(21.98)
        }

        await repository.create(order)

        const foundOrder = await repository.findById(orderId)

        expect(foundOrder).not.toBeNull()
        expect(foundOrder?.id).toBe(orderId)
        expect(foundOrder?.status).toBe("pending")
        expect(foundOrder?.items).toHaveLength(1)
        expect(foundOrder?.items[0].productId).toBe("1")
        expect(foundOrder?.items[0].quantity).toBe(2)
        expect(foundOrder?.items[0].unitPrice.getValue()).toBe(10.99)
        expect(foundOrder?.total.getValue()).toBe(21.98)
    })

    it("should return null when the order does not exist", async () => {
        const foundOrder = await repository.findById(randomUUID())

        expect(foundOrder).toBeNull()
    })
    
    it("should rollback when there is insufficient stock", async () => {
    await pool.query(
        "UPDATE products SET stock = 1 WHERE id = 1"
    )

    const order: Order = {
        id: orderId,
        status: "pending",
        items: [
            {
                id: randomUUID(),
                productId: "1",
                quantity: 2,
                unitPrice: new Money(10.99)
            }
        ],
        total: new Money(21.98)
    }

    await expect(
        repository.create(order)
    ).rejects.toBeInstanceOf(InsufficientStockError)

    const savedOrder = await pool.query(
        "SELECT id FROM orders WHERE id = $1",
        [orderId]
    )

    const savedItems = await pool.query(
        "SELECT id FROM order_items WHERE order_id = $1",
        [orderId]
    )

    const savedProduct = await pool.query(
        "SELECT stock FROM products WHERE id = 1"
    )

    expect(savedOrder.rows).toHaveLength(0)
    expect(savedItems.rows).toHaveLength(0)
    expect(savedProduct.rows[0].stock).toBe(1)
    })

    it("should allow only concurrent purchase of the last unit ", async () => {
        await pool.query(
            "UPDATE products SET stock = 1 WHERE id = 1"
        )

 const orderA: Order = {
        id: randomUUID(),
        status: "pending",
        items: [
            {
                id: randomUUID(),
                productId: "1",
                quantity: 1,
                unitPrice: new Money(10.99)
            }
        ],
        total: new Money(10.99)
    }

    const orderB: Order = {
        id: randomUUID(),
        status: "pending",
        items: [
            {
                id: randomUUID(),
                productId: "1",
                quantity: 1,
                unitPrice: new Money(10.99)
            }
        ],
        total: new Money(10.99)
    }


        try {
            const results= await Promise.allSettled([
                repository.create(orderA),
                repository.create(orderB)
            ])

            const fulfilled = results.filter((result) => result.status === "fulfilled" )
            const rejected = results.filter((result) =>  result.status === "rejected")
            
            expect(fulfilled).toHaveLength(1)
            expect(rejected).toHaveLength(1)

            if(rejected[0].status === "rejected") {
                expect(rejected[0].reason).toBeInstanceOf(InsufficientStockError)
            }

            const savedProduct = await pool.query(
                "SELECT stock FROM products WHERE id = 1 "
            )

            expect(savedProduct.rows[0].stock).toBe(0)

        } finally {

            await pool.query (
                "DELETE FROM orders WHERE id IN ($1, $2)",
                 [orderA.id, orderB.id]
            ) 

             await pool.query(
            "UPDATE products SET stock = 100 WHERE id = 1"
            )
            
        }
    }) 

    it("should replay the same order for a repeated idempotency key", async () => {
        const idempotencyKey = `same-request-${randomUUID()}`
        const orderA: Order = {
            id: randomUUID(), status: "pending",
            items: [{ id: randomUUID(), productId: "1", quantity: 2, unitPrice: new Money(10.99) }],
            total: new Money(21.98)
        }
        try {
            const first = await repository.createIdempotent(orderA, idempotencyKey, "hash-1")
            const second = await repository.createIdempotent(
                { ...orderA, id: randomUUID(), items: [{ ...orderA.items[0], id: randomUUID() }] },
                idempotencyKey, "hash-1"
            )
            expect(first.replayed).toBe(false)
            expect(second.replayed).toBe(true)
            expect(second.order.id).toBe(orderA.id)
            const orders = await pool.query("SELECT id FROM orders WHERE id = $1", [orderA.id])
            const product = await pool.query("SELECT stock FROM products WHERE id = 1")
            expect(orders.rows).toHaveLength(1)
            expect(product.rows[0].stock).toBe(8)
        } finally {
            await pool.query("DELETE FROM idempotency_keys WHERE idempotency_key = $1", [idempotencyKey])
            await pool.query("DELETE FROM orders WHERE id = $1", [orderA.id])
            await pool.query("UPDATE products SET stock = 100 WHERE id = 1")
        }
    })

    it("should reject a different payload that reuses an idempotency key", async () => {
        const idempotencyKey = `conflict-${randomUUID()}`
        const orderA: Order = {
            id: randomUUID(), status: "pending",
            items: [{ id: randomUUID(), productId: "1", quantity: 1, unitPrice: new Money(10.99) }],
            total: new Money(10.99)
        }
        const orderB: Order = {
            id: randomUUID(), status: "pending",
            items: [{ id: randomUUID(), productId: "1", quantity: 2, unitPrice: new Money(10.99) }],
            total: new Money(21.98)
        }
        try {
            await repository.createIdempotent(orderA, idempotencyKey, "hash-a")
            await expect(repository.createIdempotent(orderB, idempotencyKey, "hash-b"))
                .rejects.toBeInstanceOf(IdempotencyConflictError)
            const orders = await pool.query("SELECT id FROM orders WHERE id IN ($1, $2)", [orderA.id, orderB.id])
            const product = await pool.query("SELECT stock FROM products WHERE id = 1")
            expect(orders.rows).toHaveLength(1)
            expect(product.rows[0].stock).toBe(9)
        } finally {
            await pool.query("DELETE FROM idempotency_keys WHERE idempotency_key = $1", [idempotencyKey])
            await pool.query("DELETE FROM orders WHERE id IN ($1, $2)", [orderA.id, orderB.id])
            await pool.query("UPDATE products SET stock = 100 WHERE id = 1")
        }
    })

    it("should create only one order for concurrent requests with the same key", async () => {
        const idempotencyKey = `concurrent-${randomUUID()}`
        const orderA: Order = {
            id: randomUUID(), status: "pending",
            items: [{ id: randomUUID(), productId: "1", quantity: 1, unitPrice: new Money(10.99) }],
            total: new Money(10.99)
        }
        const orderB: Order = {
            id: randomUUID(), status: "pending",
            items: [{ id: randomUUID(), productId: "1", quantity: 1, unitPrice: new Money(10.99) }],
            total: new Money(10.99)
        }
        try {
            const results = await Promise.all([
                repository.createIdempotent(orderA, idempotencyKey, "same-hash"),
                repository.createIdempotent(orderB, idempotencyKey, "same-hash")
            ])
            expect(results.filter(result => !result.replayed)).toHaveLength(1)
            expect(results.filter(result => result.replayed)).toHaveLength(1)
            expect(results[0].order.id).toBe(results[1].order.id)
            const orders = await pool.query("SELECT id FROM orders WHERE id IN ($1, $2)", [orderA.id, orderB.id])
            const product = await pool.query("SELECT stock FROM products WHERE id = 1")
            expect(orders.rows).toHaveLength(1)
            expect(product.rows[0].stock).toBe(9)
        } finally {
            await pool.query("DELETE FROM idempotency_keys WHERE idempotency_key = $1", [idempotencyKey])
            await pool.query("DELETE FROM orders WHERE id IN ($1, $2)", [orderA.id, orderB.id])
            await pool.query("UPDATE products SET stock = 100 WHERE id = 1")
        }
    })

    it("should remove the idempotency key when the transaction rolls back", async () => {
        const idempotencyKey = `rollback-${randomUUID()}`
        const order: Order = {
            id: randomUUID(), status: "pending",
            items: [{ id: randomUUID(), productId: "1", quantity: 2, unitPrice: new Money(10.99) }],
            total: new Money(21.98)
        }
        try {
            await pool.query("UPDATE products SET stock = 1 WHERE id = 1")
            await expect(repository.createIdempotent(order, idempotencyKey, "rollback-hash"))
                .rejects.toBeInstanceOf(InsufficientStockError)
            const keyAfterRollback = await pool.query(
                "SELECT idempotency_key FROM idempotency_keys WHERE idempotency_key = $1", [idempotencyKey]
            )
            expect(keyAfterRollback.rows).toHaveLength(0)
            await pool.query("UPDATE products SET stock = 10 WHERE id = 1")
            const retry = await repository.createIdempotent(order, idempotencyKey, "rollback-hash")
            expect(retry.replayed).toBe(false)
        } finally {
            await pool.query("DELETE FROM idempotency_keys WHERE idempotency_key = $1", [idempotencyKey])
            await pool.query("DELETE FROM orders WHERE id = $1", [order.id])
            await pool.query("UPDATE products SET stock = 100 WHERE id = 1")
        }
    })
    
})
