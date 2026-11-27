import * as events from '../services/events.js'
import {pool} from '../config/db.js'
import {HttpError} from '../utils/errors.js'
export const eventList=async(req,res)=>res.json({events:await events.list(req.user,req.query)})
export const eventGet=async(req,res)=>res.json({event:await events.get(req.params.id)})
export const eventCreate=async(req,res)=>res.status(201).json({event:await events.create(req.user,req.body)})
export const eventUpdate=async(req,res)=>res.json({event:await events.update(req.user,req.params.id,req.body)})
export const eventDelete=async(req,res)=>{await events.remove(req.user,req.params.id);res.status(204).end()}
export const attendees=async(req,res)=>res.json({attendees:await events.attendees(req.user,req.params.id)})
export const join=async(req,res)=>res.status(201).json({registration:await events.join(req.user,req.params.id)})
export const cancel=async(req,res)=>res.json({registration:await events.cancel(req.user,req.params.id)})
export const mine=async(req,res)=>res.json({registrations:await (await import('../repositories/registrations.js')).myRegistrations(pool,req.user.id)})
export const health=async(req,res)=>{await pool.query('SELECT 1');res.json({status:'ok',requestId:req.id})}
export function asyncRoute(fn){return(req,res,next)=>Promise.resolve(fn(req,res,next)).catch(next)}
export function notFound(req,res,next){next(new HttpError(404,'Route not found'))}
export function errors(err,req,res,next){req.log?.error({err,requestId:req.id},'request failed');if(err.name==='ZodError')return res.status(400).json({error:'Invalid request',details:err.issues.map(i=>({path:i.path,message:i.message}))});res.status(err.status||500).json({error:err.status?err.message:'Internal server error',requestId:req.id})}
