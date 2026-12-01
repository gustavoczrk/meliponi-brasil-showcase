import { createBrowserRouter, RouterProvider, Routes, Route, Navigate } from 'react-router-dom';
import Login from './pages/Login';
import ForgotPassword from './pages/ForgotPassword';
import ResetPassword from './pages/ResetPassword';
import RastreioPublico from './pages/RastreioPublico';
import ProtectedRoute from './components/ProtectedRoute';
import Layout from './components/Layout';
import PainelEmpresa from './pages/empresa/PainelEmpresa';
import Colmeias from './pages/empresa/Colmeias';
import ColmeiaDetalhes from './pages/empresa/ColmeiaDetalhes';
import EquipeCampo from './pages/empresa/EquipeCampo';
import ProdutorDashboard from './pages/produtor/ProdutorDashboard';
import ProdutorScanner from './pages/produtor/ProdutorScanner';
import ProdutorRegistros from './pages/produtor/ProdutorRegistros';
import ProdutorSession from './pages/produtor/ProdutorSession';
import { AuthProvider } from './context/AuthContext';
import AdminDashboard from './pages/admin/AdminDashboard';
import GestaoEmpresas from './pages/admin/GestaoEmpresas';
import AdminClientes from './pages/admin/AdminClientes';
import AdminClienteUsuarios from './pages/admin/AdminClienteUsuarios';
import AdminClienteIndicadores from './pages/admin/AdminClienteIndicadores';
import AdminAdocoes from './pages/admin/AdminAdocoes';
import AdminColmeias from './pages/admin/AdminColmeias';
import AdminColmeiaDetalhes from './pages/admin/AdminColmeiaDetalhes';
import AdminPropriedades from './pages/admin/AdminPropriedades';
import AdminOperacao from './pages/admin/AdminOperacao';
import ToastProvider from './components/ToastProvider';
import GuiaDeUso from './pages/GuiaDeUso';
import ClienteHome from './pages/cliente/ClienteHome';
import ClienteAdocaoHistorico from './pages/cliente/ClienteAdocaoHistorico';
import AuthInvite from './pages/AuthInvite';

const router = createBrowserRouter([{ path: "*", element: <AppRoutes /> }]);
export default function App() { return <RouterProvider router={router} />; }

function AppRoutes() {
  return (
    <>
      <AuthProvider>
        <ToastProvider />
        <Routes>
          <Route path="/login" element={<Login />} />
          <Route path="/esqueci-senha" element={<ForgotPassword />} />
          <Route path="/redefinir-senha" element={<ResetPassword />} />
          <Route path="/auth/invite" element={<AuthInvite />} />
          <Route path="/rastreio/:id" element={<RastreioPublico />} />

          <Route element={<ProtectedRoute allowedRoles={['admin', 'empresa', 'produtor']} />}>
            <Route element={<Layout />}>
              <Route path="/guia" element={<GuiaDeUso />} />

              <Route element={<ProtectedRoute allowedRoles={['admin']} />}>
                <Route path="/admin" element={<AdminDashboard />} />
                <Route path="/admin/dashboard" element={<AdminDashboard />} />
                <Route path="/admin/gestao" element={<GestaoEmpresas />} />
                <Route path="/admin/clientes" element={<AdminClientes />} />
                <Route path="/admin/clientes/:clienteId/usuarios" element={<AdminClienteUsuarios />} />
                <Route path="/admin/clientes/:clienteId/indicadores" element={<AdminClienteIndicadores />} />
                <Route path="/admin/adocoes" element={<AdminAdocoes />} />
                <Route path="/admin/propriedades" element={<AdminPropriedades />} />
                <Route path="/admin/operacao" element={<AdminOperacao />} />
                <Route path="/admin/empresas/:empresa_id/colmeias" element={<AdminColmeias />} />
                <Route path="/admin/colmeias/:id" element={<AdminColmeiaDetalhes />} />
              </Route>

              <Route element={<ProtectedRoute allowedRoles={['empresa']} />}>
                <Route path="/empresa/painel" element={<PainelEmpresa />} />
                <Route path="/empresa/colmeias" element={<Colmeias />} />
                <Route path="/empresa/colmeias/:id" element={<ColmeiaDetalhes />} />
                <Route path="/empresa/equipe" element={<EquipeCampo />} />
              </Route>

              <Route element={<ProtectedRoute allowedRoles={['produtor']} />}>
                <Route element={<ProdutorSession />}>
                <Route path="/produtor" element={<ProdutorDashboard />} />
                <Route path="/produtor/scanner" element={<ProdutorScanner />} />
                <Route path="/produtor/registros" element={<ProdutorRegistros />} />
                </Route>
              </Route>

            </Route>
          </Route>

          <Route element={<ProtectedRoute allowedRoles={['cliente']} />}>
            <Route element={<Layout />}>
              <Route path="/cliente" element={<ClienteHome />} />
              <Route path="/cliente/adocoes/:adocaoId" element={<ClienteAdocaoHistorico />} />
            </Route>
          </Route>

          <Route path="*" element={<Navigate to="/login" replace />} />
        </Routes>
      </AuthProvider>
    </>
  );
}
