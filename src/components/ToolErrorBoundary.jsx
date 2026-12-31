import { Component } from 'react';
import { Link } from 'react-router-dom';
import { AlertTriangle, RotateCcw } from 'lucide-react';

/**
 * Per-tool React ErrorBoundary so one crashing tool never blanks the whole app.
 */
export class ToolErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error) {
    return {
      hasError: true,
      message: error?.message || 'An unexpected error occurred inside this tool.',
    };
  }

  componentDidCatch(error) {
    // Keep failure visible only inside this boundary
    if (typeof this.props.onError === 'function') {
      this.props.onError(error);
    }
  }

  reset = () => {
    this.setState({ hasError: false, message: '' });
  };

  render() {
    if (this.state.hasError) {
      return (
        <div className="stage-card" style={{ padding: 32, maxWidth: 640, margin: '24px auto', textAlign: 'center' }} role="alert">
          <AlertTriangle size={36} color="var(--danger)" style={{ margin: '0 auto 12px' }} aria-hidden="true" />
          <h2 style={{ fontSize: '1.25rem', marginBottom: 8 }}>
            {this.props.toolName ? `${this.props.toolName} encountered an error` : 'This tool encountered an error'}
          </h2>
          <p style={{ fontSize: 14, marginBottom: 20 }}>{this.state.message}</p>
          <div style={{ display: 'flex', justifyContent: 'center', gap: 10, flexWrap: 'wrap' }}>
            <button type="button" className="btn btn-primary btn-sm" onClick={this.reset}>
              <RotateCcw size={15} /> Reload tool
            </button>
            <Link to={this.props.studioRoute || '/'} className="btn btn-secondary btn-sm">
              Back to studio
            </Link>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
