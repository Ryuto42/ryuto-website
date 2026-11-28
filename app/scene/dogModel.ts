import * as THREE from 'three'

const SAMPLE_FPS = 60
export const ONCE = new Set(['bark', 'jump', 'lie', 'wake'])

export function smoothClips(clips: THREE.AnimationClip[]) {
  const q = [new THREE.Quaternion(), new THREE.Quaternion(), new THREE.Quaternion(), new THREE.Quaternion()]
  const out = new THREE.Quaternion()
  const cr = (p0: number, p1: number, p2: number, p3: number, t: number) =>
    0.5 * (2 * p1 + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t * t + (-p0 + 3 * p1 - 3 * p2 + p3) * t * t * t)
  for (const clip of clips) {
    const loop = !ONCE.has(clip.name)
    clip.tracks = clip.tracks.map((track) => {
      const times = track.times
      const n = times.length
      const size = track.getValueSize()
      if (n < 3) return track
      const at = (i: number) => {
        if (loop) {
          const m = n - 1
          return ((i % m) + m) % m
        }
        return Math.min(n - 1, Math.max(0, i))
      }
      const dur = times[n - 1]
      const count = Math.max(2, Math.round(dur * SAMPLE_FPS) + 1)
      const nt = new Float32Array(count)
      const nv = new Float32Array(count * size)
      let seg = 0
      for (let k = 0; k < count; k++) {
        const t = (dur * k) / (count - 1)
        while (seg < n - 2 && times[seg + 1] < t) seg++
        const u = (t - times[seg]) / (times[seg + 1] - times[seg] || 1)
        const idx = [seg - 1, seg, seg + 1, seg + 2].map(at)
        nt[k] = t
        if (track instanceof THREE.QuaternionKeyframeTrack) {
          idx.forEach((ix, j) => q[j].fromArray(track.values, ix * 4))
          for (let j = 0; j < 4; j++) if (j !== 1 && q[j].dot(q[1]) < 0) q[j].set(-q[j].x, -q[j].y, -q[j].z, -q[j].w)
          out.set(
            cr(q[0].x, q[1].x, q[2].x, q[3].x, u),
            cr(q[0].y, q[1].y, q[2].y, q[3].y, u),
            cr(q[0].z, q[1].z, q[2].z, q[3].z, u),
            cr(q[0].w, q[1].w, q[2].w, q[3].w, u),
          ).normalize()
          out.toArray(nv, k * 4)
        } else {
          for (let c = 0; c < size; c++) nv[k * size + c] = cr(...(idx.map((ix) => track.values[ix * size + c]) as [number, number, number, number]), u)
        }
      }
      const Track = track.constructor as new (name: string, times: Float32Array, values: Float32Array) => THREE.KeyframeTrack
      return new Track(track.name, nt, nv)
    })
  }
  return clips
}

export function noseAnchor(scene: THREE.Object3D, head: THREE.Object3D) {
  scene.updateMatrixWorld(true)
  let nose: THREE.Mesh | undefined
  scene.traverse((o) => {
    const m = o as THREE.Mesh
    if (m.isMesh && (m.material as THREE.Material).name === 'DogNose') nose = m
  })
  const tip = new THREE.Vector3(0, 0.282, 0.201)
  if (nose) {
    const mesh = nose as THREE.SkinnedMesh
    const v = new THREE.Vector3()
    const min = new THREE.Vector3(Infinity, Infinity, Infinity)
    const max = new THREE.Vector3(-Infinity, -Infinity, -Infinity)
    const n = mesh.geometry.attributes.position.count
    for (let i = 0; i < n; i++) {
      mesh.getVertexPosition(i, v)
      v.applyMatrix4(mesh.matrixWorld)
      min.min(v)
      max.max(v)
    }
    tip.set((min.x + max.x) / 2 + 0.006, (min.y + max.y) / 2 - 0.002, max.z)
  }
  const local = (v: THREE.Vector3) => head.worldToLocal(v.clone())
  const at = local(tip)
  const forward = local(tip.clone().add(new THREE.Vector3(0, 0, 1))).sub(at).normalize()
  const up = local(tip.clone().add(new THREE.Vector3(0, 1, 0))).sub(at).normalize()
  const unit = scene.getWorldScale(new THREE.Vector3()).x / head.getWorldScale(new THREE.Vector3()).x
  return { at, forward, up, unit }
}
