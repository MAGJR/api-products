import { InsufficientStockError } from "../../application/errors/insufficientStockError";
import { IdempotentOrderResult, OrderRepository } from "../../application/repository/orderRepository";
import { Order } from "../../domain/entities/orders/orders"
import { Pool, PoolClient }  from "pg"
import { Money } from "../../domain/valueObjects/money";
import { IdempotencyConflictError } from "../../application/errors/idempotencyConflictError";

export class PostgreOrderRepository implements OrderRepository {
    constructor(
        private pool: Pool,
    ) {}
    
    // ACID  Atomicity because the entire operation is treated as a single unit of work. If any part of the operation fails, the entire transaction is rolled back, ensuring that the database remains in a consistent state.

   async create(order: Order): Promise<void> {
    const client = await this.pool.connect();
    
    try {
        await client.query('BEGIN');
        await this.insertOrderWithClient(client, order)

        await client.query("COMMIT")
        console.log("Order inserted successfully:", order.id);

    } catch (error) {
        await client.query('ROLLBACK');
        throw error;
        
    } finally {
        client.release();
    }
    }

    async createIdempotent(
        order: Order,
        idempotencyKey: string,
        requestHash: string
    ): Promise<IdempotentOrderResult> {
        const client = await this.pool.connect()
        
        try {
         await client.query("BEGIN")

         const idempotencyResult = await client.query(
           `
        INSERT INTO idempotency_keys (
          idempotency_key,
          request_hash
         )
        VALUES ($1, $2)
        ON CONFLICT (idempotency_key) DO NOTHING
        RETURNING idempotency_key, request_hash, order_id
           `,
           [idempotencyKey, requestHash]
        )
        
        if(idempotencyResult.rows.length === 0) {
            const existingResult = client.query (
                `
                SELECT request_hash, order_id
                FROM idempotency_keys
                WHERE idempotency_key = $1
                FOR UPDATE
                `,
                [idempotencyKey]
            )
            const existing = (await existingResult).rows[0]

            if(!existing) {
                throw new Error("Idempotency record not found")
                 
            }

            if(existing.request_hash !== requestHash) {
                throw new IdempotencyConflictError()
            }

            if(!existing.order_id) {
                 throw new Error("Idempotency operation is still in progress")
            }

            const existingOrder = await this.findById(existing.order_id)

            if(!existingOrder) {
                throw new Error ("Order linked to idempotency key was not found")
            }

            await client.query("COMMIT")

            return {
                order: existingOrder,
                replayed: true
            }
        }

        await this.insertOrderWithClient(client, order)

        await client.query(
            `
            UPDATE idempotency_keys
            SET order_id = $1
            WHERE idempotency_key = $2
            `,
            [order.id, idempotencyKey]
        )

        await client.query("COMMIT")

        return {
            order,
            replayed: false
        }

        } catch (error) {
         await client.query("ROLLBACK")
         throw error   
        } finally {
            client.release()
        }
        
    }

    private async  insertOrderWithClient(
        client: PoolClient,
        order: Order
    ): Promise<void> {
        await client.query(
            `
            INSERT INTO orders (id, status, total)
            VALUES ($1, $2, $3)
            `, 
            [
                order.id,
                order.status,
                order.total.getValue()
            ]
        )
        for (const item of order.items) {
            const stockResult = await client.query(
                `
                UPDATE products
                SET stock = stock - $1
                WHERE id = $2
                    AND stock >= $1
                `,
                [item.quantity, item.productId]
            )

         if(stockResult.rowCount === 0) {
            throw new InsufficientStockError(item.productId)
         }

         await client.query(
            `
            INSERT INTO order_items (
                id,
                order_id,
                product_id,
                quantity,
                unit_price
            )
            VALUES ($1, $2, $3, $4, $5)
            `,
            [
                item.id,
                order.id,
                item.productId,
                item.quantity,
                item.unitPrice.getValue()
            ]
         )
        }

    }

    async findById(id: string): Promise<Order | null> {
        const result = await this.pool.query(
            `SELECT
            o.id AS order_id,
            o.status AS order_status,
            o.total AS order_total,
            oi.id AS item_id,
            oi.product_id,
            oi.quantity,
            oi.unit_price
        FROM orders o
        LEFT JOIN order_items oi
            ON oi.order_id = o.id
        WHERE o.id = $1
        ORDER BY oi.id`,
        [id]
        )   

        if(result.rows.length === 0) {
            return null
        }

        const firstRow = result.rows[0]

        return {
        id: firstRow.order_id,
        status: firstRow.order_status,
        total: new Money(Number(firstRow.order_total)),
        items: result.rows
            .filter(row => row.item_id !== null)
            .map(row => ({
                id: row.item_id,
                productId: String(row.product_id),
                quantity: row.quantity,
                unitPrice: new Money(Number(row.unit_price))
            }))
    }
    }
}
