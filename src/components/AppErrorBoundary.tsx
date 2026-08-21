import { Component, type ErrorInfo, type ReactNode } from "react";
import { reportCaughtError } from "@/lib/error-logging";
import { AlertTriangle } from "lucide-react";

type Props = { children: ReactNode };
type State = { hasError: boolean };

/**
 * Captura erros de renderização em qualquer parte da árvore de componentes
 * abaixo, registra em app_error_logs (via error-logging.ts) e mostra uma
 * tela de fallback amigável em vez de deixar a página em branco.
 */
export class AppErrorBoundary extends Component<Props, State> {
  state: State = { hasError: false };

  static getDerivedStateFromError(): State {
    return { hasError: true };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    reportCaughtError(error, "react-error-boundary");
    if (import.meta.env.DEV) {
      console.error("AppErrorBoundary capturou um erro:", error, info);
    }
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center bg-background px-4">
          <div className="max-w-md text-center">
            <div className="w-14 h-14 rounded-2xl bg-destructive/10 text-destructive mx-auto flex items-center justify-center">
              <AlertTriangle className="w-7 h-7" />
            </div>
            <h1 className="mt-5 text-xl font-semibold text-foreground">Algo deu errado</h1>
            <p className="mt-2 text-sm text-muted-foreground">
              Já registramos o problema e vamos olhar com atenção. Tente recarregar a página.
            </p>
            <button
              onClick={() => window.location.reload()}
              className="mt-6 inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
            >
              Recarregar página
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
