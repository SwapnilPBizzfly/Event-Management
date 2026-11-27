import axios from 'axios'
export const api=axios.create({baseURL:import.meta.env.VITE_API_URL||'/api/v1'})
export const getToken=()=>localStorage.getItem('token')
export function setToken(value){if(value)localStorage.setItem('token',value);else localStorage.removeItem('token')}
api.interceptors.request.use(config=>{const token=getToken();if(token)config.headers.Authorization=`Bearer ${token}`;return config})
