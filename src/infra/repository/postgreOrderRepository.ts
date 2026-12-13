import { InsufficientStockError } from "../../application/errors/insufficientStockError";
import { OrderRepository } from "../../application/repository/orderRepository";
import { Order } from "../../domain/entities/orders/orders"
import { Pool }  from "pg"
import { Money } from "../../domain/valueObjects/money";

export class PostgreOrderRepository implements OrderRepository {
    constructor(
        private pool: Pool,
    ) {}
    
    // ACID  Atomicity because the entire operation is treated as a single unit of work. If any part of the operation fails, the entire transaction is rolled back, ensuring that the database remains in a consistent state.

   async create(order: Order): Promise<void> {
    const client = await this.pool.connect();
    
    try {
        await client.query('BEGIN');

        const updateStockQuery = `
        UPDATE products
        SET stock = stock - $1
        WHERE id = $2 AND stock >= $1
        `
        
        const orderInsertQuery = `
            INSERT INTO orders (id, status, total)
            VALUES ($1, $2, $3)
        `;

        const itemInsertQuery = `
            INSERT INTO order_items
            (id, order_id, product_id, quantity, unit_price)
            VALUES ($1, $2, $3, $4, $5)
        `

        await client.query(orderInsertQuery, [
            order.id, 
            order.status, 
            order.total.getValue()
        ]);
        
        
        for (const item of order.items) {
            const stockResult = await client.query(
            updateStockQuery,
            [item.quantity, item.productId]
            )

         if (stockResult.rowCount === 0) {
            throw new InsufficientStockError(item.productId)
         };

            await client.query(itemInsertQuery, [
            item.id,
            order.id,
            item.productId,
            item.quantity,
            item.unitPrice.getValue()
            ])
        }

        await client.query("COMMIT")
        console.log("Order inserted successfully:", order.id);

    } catch (error) {
        await client.query('ROLLBACK');
        throw error;
        
    } finally {
        client.release();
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