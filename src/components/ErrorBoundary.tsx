import React from 'react';

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  State
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): State {
    return {
      hasError: true,
      message: error?.message || 'Erro inesperado no cliente.',
    };
  }

  componentDidCatch(error: Error) {
    console.error('1337 ErrorBoundary caught:', error);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="fixed inset-0 flex items-center justify-center bg-[#090d14] text-slate-100 p-6">
          <div className="max-w-md w-full hud-surface rounded-xl p-6 space-y-4">
            <h1 className="font-display font-bold text-xl text-rose-400">
              Falha de Conexão / Interface
            </h1>
            <p className="text-sm text-slate-300 break-words">{this.state.message}</p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="px-4 py-2 rounded-lg bg-sky-500 text-slate-950 font-semibold text-sm cursor-pointer"
            >
              Recarregar Sessão
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
