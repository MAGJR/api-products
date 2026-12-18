import { describe, it, expect } from "@jest/globals"
import {
    hashCreateOrderRequest
} from "../../../../src/application/idempotency/hashCreateOrderRequest"
import type { CreateOrderInput } from "../../../../src/application/useCases/orders/createOrder"

describe("hashCreateOrderRequest", () => {
    const input: CreateOrderInput = {
        idempotencyKey: "key-123",
        items: [
            {
                productId: "1",
                quantity: 2
            },
            {
                productId: "2",
                quantity: 1
            }
        ]
    }

    it("returns the same hash for the same payload", () => {
        const firstHash = hashCreateOrderRequest(input)
        const secondHash = hashCreateOrderRequest(input)

        expect(firstHash).toBe(secondHash)
    })

    it("returns a different hash for a different payload", () => {
        const differentInput: CreateOrderInput = {
            ...input,
            items: [
                {
                    productId: "1",
                    quantity: 3
                },
                {
                    productId: "2",
                    quantity: 1
                }
            ]
        }

        expect(hashCreateOrderRequest(input))
            .not
            .toBe(hashCreateOrderRequest(differentInput))
    })

    it("returns the same hash when items have a different order", () => {
        const reorderedInput: CreateOrderInput = {
            ...input,
            items: [
                {
                    productId: "2",
                    quantity: 1
                },
                {
                    productId: "1",
                    quantity: 2
                }
            ]
        }

        expect(hashCreateOrderRequest(input))
            .toBe(hashCreateOrderRequest(reorderedInput))
    })
})