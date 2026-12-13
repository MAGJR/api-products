import { Money } from "../../valueObjects/money";

export type OrderStatus = 'pending' | 'processing' | 'completed' | 'cancelled';

export type OrderItem = {
    id: string;
    productId: string;
    quantity: number;
    unitPrice: Money;
}

export type Order = {
    id: string;
    status: OrderStatus;
    items: OrderItem[];
    total: Money;
}

