import express from 'express'
import helmet from 'helmet'
import cors from 'cors'
import {rateLimit} from 'express-rate-limit'
import pinoHttp from 'pino-http'
import {randomUUID} from 'node:crypto'
import api from './routes/api.js'
import {notFound,errors} from './controllers/handlers.js'
const app=express();app.use((req,res,next)=>{req.id=req.headers['x-request-id']||randomUUID();res.setHeader('X-Request-ID',req.id);next()});app.use(pinoHttp({genReqId:req=>req.id}));app.use(helmet());app.use(cors({origin:process.env.FRONTEND_ORIGIN||'http://localhost:5173'}));app.use(express.json({limit:'1mb'}));const limiter=rateLimit({windowMs:15*60*1000,limit:30,standardHeaders:true,legacyHeaders:false});app.use('/api/v1/auth/login',limiter);app.use('/api/v1/auth/register',limiter);app.use('/api/v1',api);app.use(notFound);app.use(errors);export default app
