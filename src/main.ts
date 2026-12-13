import { pool } from "./infra/database/database"
import { createApp } from "./app"
import { Server } from "./server"

import { ProductRoute } from "./presentation/routes/productsRoute"
import { OrderRoute } from "./presentation/routes/orderRoute"

import { ListProductsUseCase } from "./application/useCases/products/listProducts"
import { CreateOrderUseCase } from "./application/useCases/orders/createOrder"

import { PostgreProductRepository } from "./infra/repository/postgreProductRepository"
import { PostgreOrderRepository } from "./infra/repository/postgreOrderRepository"
import { GetOrderUseCase } from "./application/useCases/orders/getOrders"

const productRepository = new PostgreProductRepository(pool)
const orderRepository = new PostgreOrderRepository(pool)

const listProductsUseCase = new ListProductsUseCase(
    productRepository
)

const createOrderUseCase = new CreateOrderUseCase(
    productRepository,
    orderRepository
)

const getOrderUseCase = new GetOrderUseCase(
    orderRepository
)

const productRoute = new ProductRoute(
    listProductsUseCase
)

const orderRoute = new OrderRoute(
    createOrderUseCase,
    getOrderUseCase
)

const app = createApp(
    productRoute,
    orderRoute
)

const server = new Server(app)

server.start(3000)