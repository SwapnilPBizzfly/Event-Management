import {z} from 'zod'
export const registerSchema=z.object({name:z.string().trim().min(2).max(100),email:z.string().email().max(255),password:z.string().min(8).max(72),role:z.enum(['organizer','participant']).default('participant')})
export const loginSchema=z.object({email:z.string().email(),password:z.string().min(1)})
export const eventSchema=z.object({title:z.string().trim().min(3).max(200),description:z.string().trim().min(5).max(5000),location:z.string().trim().min(2).max(300),starts_at:z.coerce.date(),capacity:z.coerce.number().int().positive().max(100000)})
