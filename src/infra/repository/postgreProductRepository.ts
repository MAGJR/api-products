import { ProductRepository } from "../../application/repository/productRepository";
import { Product } from "../../domain/entities/products";
import { Pool }  from "pg"

export class PostgreProductRepository implements ProductRepository {
    constructor(
        private pool: Pool,
    ) {}

    async list(): Promise<Product[]> {
       const result = await this.pool.query(
        `SELECT id, name, description, price, stock
        FROM products
        ORDER BY id
        `
    );
       return result.rows.map(row => ({
            id: row.id,
            name: row.name,
            description: row.description,
            price: Number(row.price),
            stock: row.stock
       }))
    }

    async findById(id: string): Promise<Product | null> {
        const result = await this.pool.query(
        `SELECT id, name, description, price, stock
         FROM products
         WHERE id = $1`,
        [id]
        )
        
        const row = result.rows[0]
        if(!row) {
            return null
        }
        
        return {
            id: row.id,
            name: row.name,
            description: row.description,
            price: Number(row.price),
            stock: row.stock
        }
    }

}