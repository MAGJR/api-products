import type { Product } from "../../../domain/entities/products";
import type { ProductRepository } from "../../repository/productRepository";

export class ListProductsUseCase {
   constructor(private productsRepository: ProductRepository) {}
   
   execute(): Promise<Product[]> {
       return this.productsRepository.list();
   }
} 

