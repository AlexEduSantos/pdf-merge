import React from 'react'

interface ErrorBoundaryState {
  hasError: boolean
  errorMessage: string
  errorStack?: string
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props)
    this.state = { hasError: false, errorMessage: '' }
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      errorMessage: error.message || 'Erro inesperado na interface',
      errorStack: error.stack
    }
  }

  componentDidCatch(error: Error, info: React.ErrorInfo): void {
    console.error('[ErrorBoundary] Erro capturado na interface:', error.message, {
      stack: error.stack,
      componentStack: info.componentStack
    })
  }

  render(): React.ReactNode {
    if (!this.state.hasError) {
      return this.props.children
    }

    return (
      <div className="flex h-screen items-center justify-center bg-slate-100 p-6 text-slate-900 dark:bg-zinc-950 dark:text-zinc-100">
        <div className="w-full max-w-xl rounded-xl border border-red-200 bg-white p-6 shadow-lg dark:border-red-900/60 dark:bg-zinc-900">
          <h1 className="text-base font-bold text-red-700 dark:text-red-400">
            Ocorreu um erro inesperado na interface
          </h1>
          <p className="mt-2 text-sm text-slate-700 dark:text-zinc-300">{this.state.errorMessage}</p>
          {this.state.errorStack && (
            <pre className="mt-3 max-h-48 overflow-auto rounded-md bg-slate-900 p-3 text-[11px] text-slate-100 dark:bg-zinc-950">
              {this.state.errorStack}
            </pre>
          )}
          <p className="mt-3 text-xs text-slate-500 dark:text-zinc-400">
            Detalhes salvos em: <code>%APPDATA%\pdf-merge\logs\app.log</code>
          </p>
          <div className="mt-4 flex gap-2">
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="rounded-lg bg-blue-700 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-800 dark:bg-blue-600 dark:hover:bg-blue-500"
            >
              Recarregar aplicativo
            </button>
          </div>
        </div>
      </div>
    )
  }
}
