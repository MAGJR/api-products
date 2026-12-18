import { createHash } from "node:crypto"
import type { CreateOrderInput } from "../useCases/orders/createOrder"

export function hashCreateOrderRequest(input: CreateOrderInput): string {
    const normalizedInput = [...input.items]
        .sort((a, b) => a.productId.localeCompare(b.productId))
        .map((item) => ({
            productId: item.productId,
            quantity: item.quantity
        }))

        return createHash("sha256")
            .update(JSON.stringify(normalizedInput))
            .digest("hex")
}