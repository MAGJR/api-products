import { ProductRoute } from "./presentation/routes/productsRoute";
import { OrderRoute } from "./presentation/routes/orderRoute";
import express, { type Express } from "express"


export function createApp (productRoute: ProductRoute, orderRoute: OrderRoute): Express {

    const app = express()
    
    app.use(express.json())
    app.use(productRoute.router)
    app.use(orderRoute.router)

    return app
}