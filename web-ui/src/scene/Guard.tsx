import { Component, type ReactNode } from 'react';
import { carStatus } from './status.ts';

/** Any problem with the 3D ends here, and the rest of the screen carries on. */
export class Guard extends Component<{ children: ReactNode }, { failed: boolean }> {
  override state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  override componentDidCatch() {
    carStatus.set({ state: 'failed' });
  }
  override render() {
    return this.state.failed ? null : this.props.children;
  }
}
