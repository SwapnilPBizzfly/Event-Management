import {Router} from 'express'
import bcrypt from 'bcrypt'
import jwt from 'jsonwebtoken'
import {pool} from '../config/db.js'
import {auth,roles} from '../middleware/auth.js'
import {registerSchema,loginSchema,eventSchema} from '../validators/schemas.js'
import {asyncRoute as wrap,eventList,eventGet,eventCreate,eventUpdate,eventDelete,attendees,join,cancel,mine,health} from '../controllers/handlers.js'
import {HttpError} from '../utils/errors.js'
const router=Router();const parse=schema=>(req,res,next)=>{try{req.body=schema.parse(req.body);next()}catch(e){next(e)}}
const token=user=>jwt.sign({id:user.id,role:user.role,name:user.name,created_at:user.created_at},process.env.JWT_SECRET||'development-secret-change-me',{expiresIn:'7d'})
router.get('/health',wrap(health))
router.post('/auth/register',parse(registerSchema),wrap(async(req,res)=>{const password_hash=await bcrypt.hash(req.body.password,12);try{const user=(await pool.query('INSERT INTO users(name,email,password_hash,role) VALUES($1,LOWER($2),$3,$4) RETURNING id,name,email,role,created_at',[req.body.name,req.body.email,password_hash,req.body.role])).rows[0];res.status(201).json({user,token:token(user)})}catch(e){if(e.code==='23505')throw new HttpError(409,'Email is already registered');throw e}}))
router.post('/auth/login',parse(loginSchema),wrap(async(req,res)=>{const user=(await pool.query('SELECT * FROM users WHERE email=LOWER($1)',[req.body.email])).rows[0];if(!user||!await bcrypt.compare(req.body.password,user.password_hash))throw new HttpError(401,'Invalid email or password');const safe={id:user.id,name:user.name,email:user.email,role:user.role,created_at:user.created_at};res.json({user:safe,token:token(safe)})}))
router.get('/events',wrap(eventList));router.get('/events/:id',wrap(eventGet));router.post('/events',auth,roles('organizer'),parse(eventSchema),wrap(eventCreate));router.put('/events/:id',auth,roles('organizer'),parse(eventSchema),wrap(eventUpdate));router.delete('/events/:id',auth,roles('organizer'),wrap(eventDelete));router.get('/events/:id/registrations',auth,roles('organizer'),wrap(attendees));router.post('/events/:id/register',auth,roles('participant'),wrap(join));router.get('/registrations/me',auth,roles('participant'),wrap(mine));router.delete('/registrations/:id',auth,roles('participant'),wrap(cancel));export default router
