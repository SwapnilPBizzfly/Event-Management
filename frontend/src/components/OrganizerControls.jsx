import {useState} from 'react'
import {api} from '../api/client'
import './OrganizerControls.css'

export default function OrganizerControls({event,onChanged}){
  const [attendees,setAttendees]=useState(null)
  async function edit(){
    const title=window.prompt('Event title',event.title);if(title===null)return
    const description=window.prompt('Description',event.description);if(description===null)return
    const location=window.prompt('Location',event.location);if(location===null)return
    const capacity=Number(window.prompt('Capacity',event.capacity));if(!capacity)return
    const starts_at=window.prompt('Start date and time (ISO format)',new Date(event.starts_at).toISOString());if(!starts_at)return
    try{await api.put(`/events/${event.id}`,{title,description,location,capacity,starts_at});onChanged()}
    catch(error){window.alert(error.response?.data?.error||'Could not update this event.')}
  }
  async function remove(){if(!window.confirm(`Delete “${event.title}”?`))return;try{await api.delete(`/events/${event.id}`);onChanged()}catch(error){window.alert(error.response?.data?.error||'Could not delete this event.')}}
  async function showAttendees(){if(attendees){setAttendees(null);return}try{setAttendees((await api.get(`/events/${event.id}/registrations`)).data.attendees)}catch{window.alert('Could not load attendees.')}}
  return <><div className="organizer-controls"><button onClick={edit}>Edit</button><button onClick={showAttendees}>Attendees ({event.registration_count||0})</button><button onClick={remove}>Delete</button></div>{attendees&&<div className="attendee-list">{attendees.length?attendees.map(person=><div key={person.id}>{person.name}<span>{person.email}</span></div>):<span>No registrations yet.</span>}</div>}</>
}
