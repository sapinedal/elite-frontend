import { createBrowserRouter, Navigate } from 'react-router-dom';
import LoginPage from '../modules/auth/pages/LoginPage';
import ForgotPasswordPage from '../modules/auth/pages/ForgotPasswordPage';
import ResetPasswordPage from '../modules/auth/pages/ResetPasswordPage';
import DashboardPage from '../modules/dashboard/pages/DashboardPage';
import PlantillasPage from '../modules/plantillas/pages/PlantillasPage';
import NuevaEvaluacionPage from '../modules/evaluacion/pages/NuevaEvaluacionPage';
import HistorialPage from '../modules/evaluacion/pages/HistorialPage';
import UsersPage from '../modules/users/pages/UsersPage';
import ConfiguracionPage from '../modules/configuracion/pages/ConfiguracionPage';
import TasksPage from '../modules/tasks/pages/TasksPage';
import TaskDashboardPage from '../modules/tasks/pages/TaskDashoardPage';
import MainLayout from '../layouts/MainLayout';
import { ProtectedRoute } from '../components/auth/ProtectedRoute';
import ParametrizacionPage from '../modules/ftra/pages/ParametrizacionPage';
import RegistroPage from '../modules/ftra/pages/RegistroPage';
import SeguimientoPage from '../modules/ftra/pages/SeguimientoPage';
import RevisionPage from '../modules/ftra/pages/RevisionPage';
import AprobacionPage from '../modules/ftra/pages/AprobacionPage';
import DocumentalPage from '../modules/documental/pages/DocumentalPage';
import DocumentEditorPage from '../modules/documental/pages/DocumentEditorPage';
import ProyectosPage from '../modules/admin/pages/ProyectosPage';
import RolesPage from '../modules/admin/pages/RolesPage';
import PermisosPage from '../modules/admin/pages/PermisosPage';
import ProveedoresPage from '../modules/admin/pages/ProveedoresPage';
import InterventoriaPage from '../modules/obra/pages/InterventoriaPage';
import PilasPage from '../modules/pilas/pages/PilasPage';
import PilasParametrizacionPage from '../modules/pilas/pages/PilasParametrizacionPage';
import BitacoraObraPage from '../modules/obra/bitacora/BitacoraObraPage';
import ProgramacionPage from '../modules/obra/programacion/ProgramacionPage';
import ContratacionPage from '../modules/contratacion/pages/ContratacionPage';
import CortesPage from '../modules/cortes/pages/CortesPage';
import CortesRedirect from '../modules/cortes/pages/CortesRedirect';
import FacturacionPage from '../modules/facturacion/pages/FacturacionPage';
import AnticiposPage from '../modules/anticipos/pages/AnticiposPage';
import CuentasCobroPage from '../modules/cuentas-cobro/pages/CuentasCobroPage';
import OrdenesPage from '../modules/ordenes/pages/OrdenesPage';
import PagosPage from '../modules/pagos/pages/PagosPage';

export const router = createBrowserRouter([
  {
    path: '/',
    element: <LoginPage />,
  },
  {
    path: '/login',
    element: <LoginPage />,
  },
  // Restablecer la contraseña (el enlace del correo lleva a /restablecer-clave?token=...&email=...)
  {
    path: '/recuperar-clave',
    element: <ForgotPasswordPage />,
  },
  {
    path: '/restablecer-clave',
    element: <ResetPasswordPage />,
  },
  // Editor de documentos a pantalla completa (fuera del layout, se abre en una pestaña nueva)
  {
    path: '/documental/editor',
    element: (
      <ProtectedRoute permission="documental.ver">
        <DocumentEditorPage />
      </ProtectedRoute>
    ),
  },
  {
    path: '/app',
    element: (
      <ProtectedRoute>
        <MainLayout />
      </ProtectedRoute>
    ),
    children: [
      {
        path: 'obra/interventoria',
        element: (
          <ProtectedRoute permission="obra.ver">
            <InterventoriaPage />
          </ProtectedRoute>
        ),
      },
      {
        path: 'obra/programacion',
        element: (
          <ProtectedRoute permission="programacion.ver">
            <ProgramacionPage />
          </ProtectedRoute>
        ),
      },
      {
        path: 'obra/bitacora',
        element: (
          <ProtectedRoute permission="bitacora_obra.ver">
            <BitacoraObraPage />
          </ProtectedRoute>
        ),
      },
      {
        path: 'obra/pilas',
        element: (
          <ProtectedRoute permission="pilas.ver">
            <PilasPage />
          </ProtectedRoute>
        ),
      },
      {
        path: 'obra/pilas/parametrizacion',
        element: (
          <ProtectedRoute permission="pilas.parametrizar">
            <PilasParametrizacionPage />
          </ProtectedRoute>
        ),
      },
      {
        path: 'kpi/dashboard',
        element: (
          <ProtectedRoute permission="kpi.ver">
            <DashboardPage />
          </ProtectedRoute>
        ),
      },
      {
        path: 'kpi/plantillas',
        element: (
          <ProtectedRoute permission="kpi.parametrizar">
            <PlantillasPage />
          </ProtectedRoute>
        ),
      },
      {
        path: 'kpi/evaluacion',
        element: (
          <ProtectedRoute permission="kpi.evaluar">
            <NuevaEvaluacionPage />
          </ProtectedRoute>
        ),
      },
      {
        path: 'kpi/historial',
        element: (
          <ProtectedRoute permission="kpi.historial">
            <HistorialPage />
          </ProtectedRoute>
        ),
      },
      {
        path: 'usuarios',
        element: (
          <ProtectedRoute permission="usuarios.ver">
            <UsersPage />
          </ProtectedRoute>
        ),
      },
      {
        path: 'roles',
        element: (
          <ProtectedRoute permission="roles.ver">
            <RolesPage />
          </ProtectedRoute>
        ),
      },
      {
        path: 'permisos',
        element: (
          <ProtectedRoute permission="permisos.ver">
            <PermisosPage />
          </ProtectedRoute>
        ),
      },
      {
        path: 'proveedores',
        element: (
          <ProtectedRoute permission="proveedores.ver">
            <ProveedoresPage />
          </ProtectedRoute>
        ),
      },
      {
        path: 'configuracion',
        element: (
          <ProtectedRoute permission="configuracion.ver">
            <ConfiguracionPage />
          </ProtectedRoute>
        ),
      },
      {
        path: 'task/dashboard',
        element: (
          <ProtectedRoute permission="bitacora.ver">
            <TaskDashboardPage />
          </ProtectedRoute>
        ),
      },
      {
        path: 'task/bitacora',
        element: (
          <ProtectedRoute permission="bitacora.ver">
            <TasksPage />
          </ProtectedRoute>
        ),
      },
      {
        path: 'ftra/registro',
        element: (
          <ProtectedRoute permission="ftra.crear">
            <RegistroPage />
          </ProtectedRoute>
        ),
      },
      {
        path: 'ftra/seguimiento',
        element: (
          <ProtectedRoute permission="ftra.ver">
            <SeguimientoPage />
          </ProtectedRoute>
        ),
      },
      {
        path: 'ftra/revision/:id',
        element: (
          <ProtectedRoute permission="ftra.revisar">
            <RevisionPage />
          </ProtectedRoute>
        ),
      },
      {
        path: 'ftra/aprobacion/:id',
        element: (
          <ProtectedRoute permission="ftra.aprobar">
            <AprobacionPage />
          </ProtectedRoute>
        ),
      },
      {
        path: 'ftra/parametrizacion',
        element: (
          <ProtectedRoute permission="ftra.parametrizar">
            <ParametrizacionPage />
          </ProtectedRoute>
        ),
      },
      {
        path: 'documental',
        element: (
          <ProtectedRoute permission="documental.ver">
            <DocumentalPage />
          </ProtectedRoute>
        ),
      },
      // Módulo Jurídica oculto por ahora: sus rutas llevan a Contratación
      { path: 'juridica/contratos', element: <Navigate to="/app/contratacion" replace /> },
      { path: 'contratos', element: <Navigate to="/app/contratacion" replace /> },
      {
        path: 'contratacion',
        element: (
          <ProtectedRoute permission="contratacion.ver">
            <ContratacionPage />
          </ProtectedRoute>
        ),
      },
      {
        path: 'contratacion/cortes',
        element: (
          <ProtectedRoute permission="cortes.ver">
            <CortesPage />
          </ProtectedRoute>
        ),
      },
      {
        path: 'contratacion/ordenes',
        element: (
          <ProtectedRoute permission="ordenes.ver">
            <OrdenesPage />
          </ProtectedRoute>
        ),
      },
      {
        path: 'contratacion/facturas',
        element: (
          <ProtectedRoute permissions={['cortes.facturar', 'cortes.crear', 'cortes.eliminar', 'ordenes.crear', 'cuentas_cobro.crear', 'anticipos.crear', 'facturacion.aprobar_indirecto']}>
            <FacturacionPage />
          </ProtectedRoute>
        ),
      },
      {
        path: 'contratacion/anticipos',
        element: (
          <ProtectedRoute permission="anticipos.ver">
            <AnticiposPage />
          </ProtectedRoute>
        ),
      },
      {
        path: 'contratacion/cuentas-cobro',
        element: (
          <ProtectedRoute permission="cuentas_cobro.ver">
            <CuentasCobroPage />
          </ProtectedRoute>
        ),
      },
      {
        path: 'contratacion/cuentas-por-pagar',
        element: (
          <ProtectedRoute permission="pagos.ver">
            <PagosPage />
          </ProtectedRoute>
        ),
      },
      // Ruta anterior de Registro de Corte (conserva el ?corte=<id> de los correos ya enviados)
      { path: 'cortes', element: <CortesRedirect /> },
      {
        path: 'proyectos',
        element: (
          <ProtectedRoute permission="proyectos.ver">
            <ProyectosPage />
          </ProtectedRoute>
        ),
      }
    ],
  },
  {
    path: '*',
    element: <div className="flex h-screen items-center justify-center font-bold text-slate-400">404 - Página no encontrada</div>,
  },
]);
