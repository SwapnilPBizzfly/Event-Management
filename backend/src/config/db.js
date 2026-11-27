import pg from 'pg'
const { Pool }=pg
export const pool=new Pool({connectionString:process.env.DATABASE_URL||'postgres://postgres:postgres@localhost:5432/gather',max:20})
export async function transaction(fn){const client=await pool.connect();try{await client.query('BEGIN');const result=await fn(client);await client.query('COMMIT');return result}catch(error){await client.query('ROLLBACK');throw error}finally{client.release()}}
