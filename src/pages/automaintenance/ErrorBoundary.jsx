import { Component } from 'react';

/* Class-based error boundary — prevents a render error in a subtree from
   unmounting the whole React tree. Shows the error inline so we can debug
   instead of seeing a blank page. */
export class ErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { error: null, info: null };
  }
  static getDerivedStateFromError(error) {
    return { error };
  }
  componentDidCatch(error, info) {
    /* eslint-disable-next-line no-console */
    console.error('[ErrorBoundary]', error, info);
    this.setState({ info });
  }
  reset = () => this.setState({ error: null, info: null });
  render() {
    if (this.state.error) {
      return (
        <div style={{
          position: 'fixed',
          inset: 0,
          background: 'rgba(15, 23, 42, 0.92)',
          color: '#fee',
          padding: '32px',
          zIndex: 9999,
          overflow: 'auto',
          fontFamily: 'ui-monospace, monospace',
          fontSize: 13,
        }}>
          <div style={{ maxWidth: 900, margin: '40px auto' }}>
            <h2 style={{ color: '#fca5a5', fontFamily: 'sans-serif', marginTop: 0 }}>
              Render error in {this.props.label || 'subtree'}
            </h2>
            <pre style={{
              background: '#0f172a',
              padding: 16,
              borderRadius: 6,
              border: '1px solid #334155',
              whiteSpace: 'pre-wrap',
              wordBreak: 'break-word',
            }}>{String(this.state.error?.stack || this.state.error)}</pre>
            {this.state.info?.componentStack && (
              <pre style={{
                background: '#0f172a',
                padding: 16,
                borderRadius: 6,
                border: '1px solid #334155',
                whiteSpace: 'pre-wrap',
                marginTop: 12,
                color: '#cbd5e1',
              }}>{this.state.info.componentStack}</pre>
            )}
            <button
              onClick={this.reset}
              style={{
                marginTop: 16,
                padding: '8px 16px',
                background: '#0284c7',
                color: 'white',
                border: 'none',
                borderRadius: 6,
                cursor: 'pointer',
                fontFamily: 'sans-serif',
                fontWeight: 700,
              }}
            >Dismiss</button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
