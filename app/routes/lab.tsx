import { useEffect, useState } from 'react'
import { Lab } from '../lab/Lab'

export function meta() {
  return [{ title: 'Prototype Lab' }]
}

export default function LabRoute() {
  const [mounted, setMounted] = useState(false)
  useEffect(() => setMounted(true), [])
  return mounted ? (
    <div className="fixed inset-0 z-10 overflow-auto bg-mizu-50">
      <Lab />
    </div>
  ) : null
}
