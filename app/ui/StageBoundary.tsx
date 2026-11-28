import { Component, type ReactNode } from 'react'
import { setScene } from '../scene/store'

export class StageBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false }
  static getDerivedStateFromError() {
    return { failed: true }
  }
  componentDidCatch() {
    setScene({ lite: true })
  }
  render() {
    return this.state.failed ? null : this.props.children
  }
}
