import 'dotenv/config'
import {pool} from './config/db.js'

const api=process.env.SMOKE_API_URL||'http://localhost:4000/api/v1'
const suffix=`${Date.now()}-${Math.random().toString(36).slice(2)}`
const emails=[`smoke-host-${suffix}@example.invalid`,...Array.from({length:3},(_,i)=>`smoke-guest-${i}-${suffix}@example.invalid`)]
const check=(condition,message)=>{if(!condition)throw new Error(message)}
const post=async(path,body,token)=>fetch(`${api}${path}`,{method:'POST',headers:{'content-type':'application/json',...(token?{authorization:`Bearer ${token}`}:{})},body:JSON.stringify(body)})

try{
  const hostResponse=await post('/auth/register',{name:'Smoke Host',email:emails[0],password:'smoke-password-123',role:'organizer'})
  check(hostResponse.status===201,'Organizer registration failed')
  const host=(await hostResponse.json()).user
  const hostLogin=await post('/auth/login',{email:emails[0],password:'smoke-password-123'})
  check(hostLogin.status===200,'Organizer login failed')
  const hostToken=(await hostLogin.json()).token
  const guests=[]
  for(let i=0;i<3;i++){
    const res=await post('/auth/register',{name:`Smoke Guest ${i}`,email:emails[i+1],password:'smoke-password-123',role:'participant'})
    check(res.status===201,`Participant ${i} registration failed`)
    guests.push(await res.json())
  }
  const invalid=await post('/auth/login',{email:emails[0],password:'wrong-password'})
  check(invalid.status===401,'Invalid login was accepted')
  const eventResponse=await post('/events',{title:`Capacity smoke ${suffix}`,description:'Temporary API verification event',location:'Local test venue',starts_at:new Date(Date.now()+86400000).toISOString(),capacity:2},hostToken)
  check(eventResponse.status===201,'Organizer event creation failed')
  const event=(await eventResponse.json()).event
  const participantEvent=await post('/events',{title:'Forbidden',description:'This should not be created',location:'Nowhere',starts_at:new Date(Date.now()+86400000).toISOString(),capacity:2},guests[0].token)
  check(participantEvent.status===403,'Participant was allowed to create an event')
  const outcomes=await Promise.all(guests.map(g=>post(`/events/${event.id}/register`,{},g.token)))
  check(outcomes.filter(r=>r.status===201).length===2,'Expected exactly two successful registrations')
  check(outcomes.filter(r=>r.status===409).length===1,'Expected the remaining concurrent registration to be rejected')
  const count=await pool.query("SELECT COUNT(*)::int AS count FROM registrations WHERE event_id=$1 AND status='registered'",[event.id])
  check(count.rows[0].count===2,'Database capacity was exceeded')
  const successIndex=outcomes.findIndex(r=>r.status===201)
  const registration=(await outcomes[successIndex].json()).registration
  const ownerToken=guests[successIndex].token
  const otherToken=guests[(successIndex+1)%guests.length].token
  check((await post(`/events/${event.id}/register`,{},ownerToken)).status===409,'Duplicate registration was accepted')
  const unauthorized=await fetch(`${api}/registrations/${registration.id}`,{method:'DELETE',headers:{authorization:`Bearer ${otherToken}`}})
  check(unauthorized.status===404,'A different participant cancelled the registration')
  const cancelled=await fetch(`${api}/registrations/${registration.id}`,{method:'DELETE',headers:{authorization:`Bearer ${ownerToken}`}})
  check(cancelled.status===200,'Registration owner could not cancel')
  console.log('Smoke checks passed: auth, role access, event creation, concurrent capacity, duplicate prevention, and owner-only cancellation.')
}finally{
  try{await pool.query('DELETE FROM users WHERE email = ANY($1::text[])',[emails])}finally{await pool.end()}
}
