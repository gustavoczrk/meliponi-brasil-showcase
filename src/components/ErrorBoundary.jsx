import { Component } from 'react';
import { AlertCircle, RefreshCw } from 'lucide-react';

/**
 * Captura erros de renderização e exibe fallback em vez de tela branca.
 */
export default class ErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  componentDidCatch(error, errorInfo) {
    console.error('Erro não tratado na aplicação:', error, errorInfo);
  }

  handleReload = () => {
    window.location.reload();
  };

  render() {
    if (this.state.hasError) {
      return (
        <div className="flex min-h-screen items-center justify-center bg-slate-50 px-6">
          <div className="w-full max-w-md rounded-3xl border border-slate-200 bg-white p-8 text-center shadow-sm">
            <AlertCircle className="mx-auto mb-4 h-12 w-12 text-amber-500" aria-hidden="true" />
            <h1 className="text-xl font-bold text-slate-900">Algo deu errado</h1>
            <p className="mt-2 text-sm text-slate-600">
              Ocorreu um erro inesperado. Tente recarregar a página ou voltar ao login.
            </p>
            <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:justify-center">
              <button
                type="button"
                onClick={this.handleReload}
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-emerald-700 focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:ring-offset-1"
              >
                <RefreshCw className="h-4 w-4" />
                Recarregar página
              </button>
              <a
                href="/login"
                className="inline-flex items-center justify-center rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50 focus:outline-none focus:ring-2 focus:ring-slate-400 focus:ring-offset-1"
              >
                Ir para o login
              </a>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
