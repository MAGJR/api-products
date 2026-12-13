import { Product } from "../../domain/entities/products";



export type ProductRepository = {
    list(): Promise<Product[]>

    findById(id: string): Promise<Product | null>
}