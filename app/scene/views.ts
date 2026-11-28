import * as THREE from 'three'
import type { Place } from './shared'

type Shot = { target: THREE.Vector3; dir: THREE.Vector3; size: number }

export const PLACE_SHOTS: Record<Place, Shot> = {
  works: { target: new THREE.Vector3(-1.63, 0.95, 0.8), dir: new THREE.Vector3(1, 0.22, 0.12).normalize(), size: 1.0 },
  about: { target: new THREE.Vector3(-0.05, 0.853, -1.612), dir: new THREE.Vector3(0, 0.257, 0.966), size: 0.1 },
  contact: { target: new THREE.Vector3(0.72, 0.62, -1.25), dir: new THREE.Vector3(0.4, 0.38, 1).normalize(), size: 0.72 },
}

export const CONTACT_PHONE: Shot = { target: new THREE.Vector3(0.78, 0.5, -1.2), dir: new THREE.Vector3(0.45, 1.3, 1).normalize(), size: 0.95 }

export const CONTACT_PHONE_FILL = { v: 0.3 }
let CONTACT_PHONE_Y = 0.17
export const setContactY = (v: number) => (CONTACT_PHONE_Y = v)

export const shotFor = (place: Place, w: number) => (place === 'contact' && w < 768 ? CONTACT_PHONE : PLACE_SHOTS[place])

export function placeAnchor(w: number, h: number, place?: Place) {
  if (place === 'about') return { x: w / 2, y: h / 2, fill: 1.15 }
  if (w >= 768) return { x: w * 0.3, y: h * 0.5, fill: 0.8 }
  if (place === 'contact') return { x: w * 0.5, y: h * CONTACT_PHONE_Y, fill: CONTACT_PHONE_FILL.v }
  return { x: w * 0.5, y: h * 0.25, fill: 0.4 }
}
