import axios from 'axios'

const packagesApi = axios.create({ baseURL: '/api', withCredentials: true, headers: { 'Content-Type': 'application/json' } })
export default packagesApi
