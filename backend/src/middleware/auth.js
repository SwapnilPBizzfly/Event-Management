import jwt from 'jsonwebtoken'
import {HttpError} from '../utils/errors.js'
export function auth(req,res,next){try{const value=req.headers.authorization||'';if(!value.startsWith('Bearer '))throw new Error();req.user=jwt.verify(value.slice(7),process.env.JWT_SECRET||'development-secret-change-me');next()}catch{next(new HttpError(401,'Authentication required'))}}
export const roles=(...allowed)=>(req,res,next)=>allowed.includes(req.user?.role)?next():next(new HttpError(403,'You do not have permission for this action'))
