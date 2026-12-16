import { freightYard, readYard } from '../freight.ts'
import yard from './yard.json' with { type: 'json' }

export const switchyard = freightYard('switchyard', 'Switchyard', 1, readYard(yard))
