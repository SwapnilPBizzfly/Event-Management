import request from 'supertest'
import bcrypt from 'bcrypt'
import jwt from 'jsonwebtoken'
import app from '../src/app.js'
import {pool} from '../src/config/db.js'

const suffix=`${Date.now()}-${Math.random().toString(36).slice(2)}`
let organizer,participants,event,orgToken,tokens
const newEmail=`new-${suffix}@test.invalid`
beforeAll(async()=>{
  organizer=(await pool.query("INSERT INTO users(name,email,password_hash,role) VALUES('Test Host',$1,$2,'organizer') RETURNING *",[`host-${suffix}@test.invalid`,await bcrypt.hash('password-test-123',4)])).rows[0]
  participants=[]
  for(let i=0;i<4;i++)participants.push((await pool.query("INSERT INTO users(name,email,password_hash,role) VALUES($1,$2,$3,'participant') RETURNING *",[`Guest ${i}`,`guest-${i}-${suffix}@test.invalid`,await bcrypt.hash('password-test-123',4)])).rows[0])
  event=(await pool.query("INSERT INTO events(organizer_id,title,description,location,starts_at,capacity) VALUES($1,$2,'A test gathering','Test Hall',NOW()+INTERVAL '3 days',2) RETURNING *",[organizer.id,`Capacity test ${suffix}`])).rows[0]
  orgToken=jwt.sign({id:organizer.id,role:'organizer'},process.env.JWT_SECRET||'development-secret-change-me')
  tokens=participants.map(u=>jwt.sign({id:u.id,role:'participant'},process.env.JWT_SECRET||'development-secret-change-me'))
})
afterAll(async()=>{await pool.query('DELETE FROM users WHERE email=$1',[newEmail]);if(participants?.length)await pool.query('DELETE FROM users WHERE id=ANY($1::bigint[])',[participants.map(p=>p.id)]);if(organizer)await pool.query('DELETE FROM users WHERE id=$1',[organizer.id]);await pool.end()})

describe('event registration API',()=>{
  it('reports health with a request ID',async()=>{const res=await request(app).get('/api/v1/health');expect(res.status).toBe(200);expect(res.body.status).toBe('ok');expect(res.headers['x-request-id']).toBeTruthy()})
  it('registers users, logs them in, and rejects invalid credentials',async()=>{
    const created=await request(app).post('/api/v1/auth/register').send({name:'New Participant',email:newEmail,password:'safe-password-123',role:'participant'})
    expect(created.status).toBe(201);expect(created.body.token).toBeTruthy();expect(created.body.user.role).toBe('participant')
    expect((await request(app).post('/api/v1/auth/register').send({name:'New Participant',email:newEmail,password:'safe-password-123',role:'participant'})).status).toBe(409)
    expect((await request(app).post('/api/v1/auth/login').send({email:newEmail,password:'safe-password-123'})).status).toBe(200)
    expect((await request(app).post('/api/v1/auth/login').send({email:newEmail,password:'wrong-password'})).status).toBe(401)
  })
  it('requires authentication to create events and restricts creation to organizers',async()=>{
    const body={title:'Valid Event',description:'A lovely gathering',location:'Test Hall',starts_at:new Date(Date.now()+86400000).toISOString(),capacity:10}
    expect((await request(app).post('/api/v1/events').send(body)).status).toBe(401)
    expect((await request(app).post('/api/v1/events').set('Authorization',`Bearer ${tokens[0]}`).send(body)).status).toBe(403)
    const created=await request(app).post('/api/v1/events').set('Authorization',`Bearer ${orgToken}`).send(body)
    expect(created.status).toBe(201);expect(created.body.event.organizer_id).toBe(organizer.id)
    await pool.query('DELETE FROM events WHERE id=$1',[created.body.event.id])
  })
  it('prevents organizer registration and overbooking concurrent participants',async()=>{
    expect((await request(app).post(`/api/v1/events/${event.id}/register`).set('Authorization',`Bearer ${orgToken}`)).status).toBe(403)
    const results=await Promise.all(tokens.map(token=>request(app).post(`/api/v1/events/${event.id}/register`).set('Authorization',`Bearer ${token}`)))
    expect(results.filter(r=>r.status===201)).toHaveLength(2)
    const count=await pool.query("SELECT COUNT(*)::int AS count FROM registrations WHERE event_id=$1 AND status='registered'",[event.id])
    expect(count.rows[0].count).toBe(2)
    expect(results.filter(r=>r.status===409)).toHaveLength(2)
  })
  it('blocks duplicate registrations and restricts cancellation to its owner',async()=>{
    const first=await pool.query("SELECT * FROM registrations WHERE event_id=$1 AND status='registered' ORDER BY id LIMIT 1",[event.id])
    const owner=participants.findIndex(p=>p.id===first.rows[0].participant_id)
    expect((await request(app).post(`/api/v1/events/${event.id}/register`).set('Authorization',`Bearer ${tokens[owner]}`)).status).toBe(409)
    const other=(owner+1)%participants.length
    expect((await request(app).delete(`/api/v1/registrations/${first.rows[0].id}`).set('Authorization',`Bearer ${tokens[other]}`)).status).toBe(404)
    expect((await request(app).delete(`/api/v1/registrations/${first.rows[0].id}`).set('Authorization',`Bearer ${tokens[owner]}`)).status).toBe(200)
  })
})
