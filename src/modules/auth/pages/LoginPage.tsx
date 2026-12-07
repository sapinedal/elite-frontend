import { useState } from 'react';
import { useAuth } from '../../../context/AuthContext';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { authService } from '../services/authService';
import { useNotification } from '../../../context/NotificationContext';
import { Mail, Lock, LogIn, Eye, EyeOff } from 'lucide-react';
import { getErrorMessage } from '../../../lib/apiError';
import { AuthShell } from '../components/AuthShell';

/** Página de inicio según permisos: el Kanban de tareas, o el dashboard de KPI para quien no tiene acceso a él */
function homePath(permissions?: string[]): string {
  return permissions?.includes('bitacora.ver') ? '/app/task/bitacora' : '/app/kpi/dashboard';
}

/** Ruta protegida que el usuario intentaba abrir antes de llegar al login (ProtectedRoute la guarda en state.from) */
function requestedPath(state: unknown): string | null {
  const from = (state as { from?: { pathname?: string; search?: string; hash?: string } } | null)?.from;
  if (!from?.pathname || (!from.pathname.startsWith('/app') && !from.pathname.startsWith('/documental'))) return null;
  return `${from.pathname}${from.search ?? ''}${from.hash ?? ''}`;
}

export default function LoginPage() {
  const { login, isAuthenticated, isLoading: isCheckingSession, user } = useAuth();
  const location = useLocation();
  const { showNotification } = useNotification();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const navigate = useNavigate();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    try {
      const data = await authService.login({ email, password });
      const me = await login({ token: data.token });
      showNotification(`Bienvenido de nuevo, ${data.user.name}`, 'success');
      // Vuelve a la página que se intentaba abrir; si no hay, a la de inicio según permisos
      navigate(requestedPath(location.state) ?? homePath(me.permissions), { replace: true });
    } catch (error: any) {
      console.error(error);
      const message = getErrorMessage(error, 'Error al iniciar sesión. Verifica tus credenciales.');
      showNotification(message, 'error');
    } finally {
      setIsLoading(false);
    }
  };

  // Sesión guardada en este navegador: mientras se valida el token no se muestra el formulario
  if (isCheckingSession) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50">
        <div className="h-10 w-10 rounded-full border-4 border-[#004C6C]/20 border-t-[#004C6C] animate-spin" aria-label="Validando sesión" />
      </div>
    );
  }

  // Token válido: no se piden credenciales otra vez
  if (isAuthenticated && !isLoading) {
    return <Navigate to={requestedPath(location.state) ?? homePath(user?.permissions)} replace />;
  }

  return (
    <AuthShell title="Iniciar sesión" subtitle="Ingresa con tu correo corporativo para continuar.">
      <form onSubmit={handleSubmit} className="space-y-6">
        <div className="space-y-4">
          <div className="group space-y-2">
            <label className="text-[11px] font-black text-slate-400 uppercase tracking-widest ml-1 transition-colors group-focus-within:text-[#004C6C]">Correo corporativo</label>
            <div className="relative">
              <div className="absolute left-5 top-1/2 -translate-y-1/2 text-slate-300 group-focus-within:text-[#004C6C] transition-colors">
                <Mail size={18} />
              </div>
              <input
                type="email"
                required
                placeholder="nombre@inverconstruccion.com"
                autoComplete="email"
                autoFocus
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full bg-slate-50 border border-slate-100 rounded-2xl pl-14 pr-6 py-4 text-sm font-bold text-slate-700 outline-none focus:bg-white focus:border-[#004C6C] focus:ring-4 focus:ring-blue-50 transition-all placeholder:text-slate-300"
              />
            </div>
          </div>

          <div className="group space-y-2">
            <label className="text-[11px] font-black text-slate-400 uppercase tracking-widest ml-1 transition-colors group-focus-within:text-[#EE9D4C]">Contraseña</label>
            <div className="relative">
              <div className="absolute left-5 top-1/2 -translate-y-1/2 text-slate-300 group-focus-within:text-[#EE9D4C] transition-colors">
                <Lock size={18} />
              </div>
              <input
                type={showPassword ? 'text' : 'password'}
                required
                autoComplete="current-password"
                placeholder="••••••••"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full bg-slate-50 border border-slate-100 rounded-2xl pl-14 pr-14 py-4 text-sm font-bold text-slate-700 outline-none focus:bg-white focus:border-[#EE9D4C] focus:ring-4 focus:ring-orange-50 transition-all placeholder:text-slate-300"
              />
              <button
                type="button"
                onClick={() => setShowPassword(v => !v)}
                className="absolute right-4 top-1/2 -translate-y-1/2 p-1.5 rounded-lg text-slate-300 hover:text-[#004C6C] hover:bg-slate-100 transition-colors cursor-pointer"
                aria-label={showPassword ? 'Ocultar contraseña' : 'Mostrar contraseña'}
              >
                {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
              </button>
            </div>
          </div>
        </div>

        <div className="flex items-center justify-end px-1">
          <Link to="/recuperar-clave" className="text-xs font-bold text-[#004C6C] hover:underline">¿Olvidaste tu contraseña?</Link>
        </div>

        <button
          type="submit"
          disabled={isLoading}
          className="w-full bg-[#004C6C] text-white rounded-2xl py-4 font-black text-sm uppercase tracking-[0.2em] shadow-xl shadow-blue-900/10 hover:bg-[#003a53] hover:shadow-blue-900/20 transition-all flex items-center justify-center gap-3 group disabled:opacity-50 active:scale-95"
        >
          {isLoading ? (
            <div className="h-5 w-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
          ) : (
            <>
              Ingresar
              <LogIn size={18} className="transition-transform group-hover:translate-x-1" />
            </>
          )}
        </button>
      </form>
    </AuthShell>
  );
}
