import { Component, type ReactNode } from "react";
/** If something breaks, say so and offer a way on. A blank page helps nobody. */
export class Oops extends Component<{ children: ReactNode }, { broke: boolean }> {
  state = { broke: false };
  static getDerivedStateFromError() { return { broke: true }; }
  render() { return this.state.broke ? <main className="oops"><h1>Something broke on our side</h1><p>Your saved lessons are safe in this browser.</p><button className="solid" onClick={() => { location.hash = ""; location.reload(); }}>Go to the start</button></main> : this.props.children; }
}
