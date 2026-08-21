/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate, useLocation } from 'react-router-dom';
import Layout from './components/Layout';
import Home from './pages/Home';
import About from './pages/About';
import Activities from './pages/Activities';
import Contact from './pages/Contact';
import StudentArea from './pages/StudentArea';
import TeacherArea from './pages/TeacherArea';
import ManagementArea from './pages/ManagementArea';
import Signup from './pages/Signup';
import StudentDashboard from './pages/StudentDashboard';
import StudentReportCard from './pages/StudentReportCard';
import StudentAttendance from './pages/StudentAttendance';
import TeacherDashboard from './pages/TeacherDashboard';
import TeacherClassCouncil from './pages/TeacherClassCouncil';
import TeacherOccurrences from './pages/TeacherOccurrences';
import TeacherReports from './pages/TeacherReports';
import TeacherAttendance from './pages/TeacherAttendance';
import TeacherReportCards from './pages/TeacherReportCards';
import ManagementDashboard from './pages/ManagementDashboard';
import ManagementOccurrences from './pages/ManagementOccurrences';
import ManagementOccurrenceReports from './pages/ManagementOccurrenceReports';
import ManagementAttendance from './pages/ManagementAttendance';
import ManagementReports from './pages/ManagementReports';
import ManagementReportCards from './pages/ManagementReportCards';
import ManagementClassCouncil from './pages/ManagementClassCouncil';
import ManagementSubstitutions from './pages/ManagementSubstitutions';
import TeacherSubstitutions from './pages/TeacherSubstitutions';

import SecretariaArea from './pages/SecretariaArea';
import SecretariaAttendance from './pages/SecretariaAttendance';
import SecretariaReportCards from './pages/SecretariaReportCards';

function ProtectedRoute({ children, role }: { children: React.ReactNode; role: string }) {
  const userStr = sessionStorage.getItem('user');
  
  if (!userStr) {
    // Determine login path based on role
    const loginPaths: Record<string, string> = {
      'estudante': '/estudante',
      'docente': '/docente',
      'gestao': '/gestao',
      'secretaria': '/secretaria'
    };
    return <Navigate to={loginPaths[role] || '/'} replace />;
  }

  try {
    const user = JSON.parse(userStr);
    if (!user || user.role !== role) {
      return <Navigate to="/" replace />;
    }
  } catch (e) {
    return <Navigate to="/" replace />;
  }

  return <>{children}</>;
}

export default function App() {
  return (
    <Router>
      <Routes>
        {/* Public Routes with Layout */}
        <Route path="/" element={<Layout><Home /></Layout>} />
        <Route path="/sobre" element={<Layout><About /></Layout>} />
        <Route path="/atividades" element={<Layout><Activities /></Layout>} />
        <Route path="/contato" element={<Layout><Contact /></Layout>} />
        <Route path="/estudante" element={<Layout><StudentArea /></Layout>} />
        <Route path="/docente" element={<Layout><TeacherArea /></Layout>} />
        <Route path="/gestao" element={<Layout><ManagementArea /></Layout>} />
        <Route path="/secretaria" element={<Layout><SecretariaArea /></Layout>} />
        <Route path="/signup" element={<Layout><Signup /></Layout>} />

        {/* Student Dashboard Routes */}
        <Route path="/dashboard/estudante" element={<ProtectedRoute role="estudante"><StudentDashboard /></ProtectedRoute>} />
        <Route path="/dashboard/estudante/boletim" element={<ProtectedRoute role="estudante"><StudentReportCard /></ProtectedRoute>} />
        <Route path="/dashboard/estudante/frequencia" element={<ProtectedRoute role="estudante"><StudentAttendance /></ProtectedRoute>} />
        <Route path="/dashboard/estudante/ocorrencias" element={<ProtectedRoute role="estudante"><div className="p-10"><h1 className="text-2xl font-black">Ocorrências</h1><p>Página em desenvolvimento.</p></div></ProtectedRoute>} />
        <Route path="/dashboard/estudante/horarios" element={<ProtectedRoute role="estudante"><div className="p-10"><h1 className="text-2xl font-black">Horários</h1><p>Página em desenvolvimento.</p></div></ProtectedRoute>} />

        {/* Teacher Dashboard Routes */}
        <Route path="/dashboard/docente" element={<ProtectedRoute role="docente"><TeacherDashboard /></ProtectedRoute>} />
        <Route path="/dashboard/docente/conselho" element={<ProtectedRoute role="docente"><TeacherClassCouncil /></ProtectedRoute>} />
        <Route path="/dashboard/docente/substituicoes" element={<ProtectedRoute role="docente"><TeacherSubstitutions /></ProtectedRoute>} />
        <Route path="/dashboard/docente/ocorrencias" element={<ProtectedRoute role="docente"><TeacherOccurrences /></ProtectedRoute>} />
        <Route path="/dashboard/docente/frequencia" element={<ProtectedRoute role="docente"><TeacherAttendance /></ProtectedRoute>} />
        <Route path="/dashboard/docente/boletins" element={<ProtectedRoute role="docente"><TeacherReportCards /></ProtectedRoute>} />
        <Route path="/dashboard/docente/estatisticas" element={<ProtectedRoute role="docente"><TeacherReports /></ProtectedRoute>} />

        {/* Management Dashboard Routes */}
        <Route path="/dashboard/gestao" element={<ProtectedRoute role="gestao"><ManagementDashboard /></ProtectedRoute>} />
        <Route path="/dashboard/gestao/substituicoes" element={<ProtectedRoute role="gestao"><ManagementSubstitutions /></ProtectedRoute>} />
        <Route path="/dashboard/gestao/ocorrencias" element={<ProtectedRoute role="gestao"><ManagementOccurrences /></ProtectedRoute>} />
        <Route path="/dashboard/gestao/frequencia" element={<ProtectedRoute role="gestao"><ManagementAttendance /></ProtectedRoute>} />
        <Route path="/dashboard/gestao/boletins" element={<ProtectedRoute role="gestao"><ManagementReportCards /></ProtectedRoute>} />
        <Route path="/dashboard/gestao/relatorio-ocorrencias" element={<ProtectedRoute role="gestao"><ManagementOccurrenceReports /></ProtectedRoute>} />
        <Route path="/dashboard/gestao/relatorios" element={<ProtectedRoute role="gestao"><ManagementReports /></ProtectedRoute>} />
        <Route path="/dashboard/gestao/conselho" element={<ProtectedRoute role="gestao"><ManagementClassCouncil /></ProtectedRoute>} />

        {/* Secretariat Dashboard Routes */}
        <Route path="/dashboard/secretaria" element={<Navigate to="/dashboard/secretaria/frequencia" replace />} />
        <Route path="/dashboard/secretaria/frequencia" element={<ProtectedRoute role="secretaria"><SecretariaAttendance /></ProtectedRoute>} />
        <Route path="/dashboard/secretaria/boletins" element={<ProtectedRoute role="secretaria"><SecretariaReportCards /></ProtectedRoute>} />
      </Routes>
    </Router>
  );
}
