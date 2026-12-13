import { Pool } from 'pg';

 const PoolConfig = {
    user: process.env.POSTGRES_USER || 'marco',
    host: process.env.POSTGRES_HOST || 'localhost',
    database: process.env.POSTGRES_DB || 'api_products',
    password: process.env.POSTGRES_PASSWORD || 'senha_local_de_estudo',
    port: Number(process.env.POSTGRES_PORT) || 5432,
    max: 20, // maximum number of clients in the pool
    idleTimeoutMillis: 30000, // close idle clients after 30 seconds
    connectionTimeoutMillis: 2000, // return an error after 2 seconds if connection could not be established
};

export const pool = new Pool(PoolConfig);
