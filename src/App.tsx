/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { BrowserRouter as Router, Routes, Route } from 'react-router-dom';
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
import TeacherOccurrences from './pages/TeacherOccurrences';
import TeacherReports from './pages/TeacherReports';
import TeacherReportCards from './pages/TeacherReportCards';
import ManagementDashboard from './pages/ManagementDashboard';
import ManagementOccurrences from './pages/ManagementOccurrences';
import ManagementOccurrenceReports from './pages/ManagementOccurrenceReports';
import ManagementAttendance from './pages/ManagementAttendance';
import ManagementReports from './pages/ManagementReports';
import ManagementReportCards from './pages/ManagementReportCards';
import ManagementClassCouncil from './pages/ManagementClassCouncil';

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
        <Route path="/signup" element={<Layout><Signup /></Layout>} />

        {/* Student Dashboard Routes */}
        <Route path="/dashboard/estudante" element={<StudentDashboard />} />
        <Route path="/dashboard/estudante/boletim" element={<StudentReportCard />} />
        <Route path="/dashboard/estudante/frequencia" element={<StudentAttendance />} />
        <Route path="/dashboard/estudante/ocorrencias" element={<div className="p-10"><h1 className="text-2xl font-black">Ocorrências</h1><p>Página em desenvolvimento.</p></div>} />
        <Route path="/dashboard/estudante/horarios" element={<div className="p-10"><h1 className="text-2xl font-black">Horários</h1><p>Página em desenvolvimento.</p></div>} />

        {/* Teacher Dashboard Routes */}
        <Route path="/dashboard/docente" element={<TeacherDashboard />} />
        <Route path="/dashboard/docente/ocorrencias" element={<TeacherOccurrences />} />
        <Route path="/dashboard/docente/boletins" element={<TeacherReportCards />} />
        <Route path="/dashboard/docente/estatisticas" element={<TeacherReports />} />
        <Route path="/dashboard/docente/planos" element={<div className="p-10"><h1 className="text-2xl font-black">Planos de Aula</h1><p>Página em desenvolvimento.</p></div>} />

        {/* Management Dashboard Routes */}
        <Route path="/dashboard/gestao" element={<ManagementDashboard />} />
        <Route path="/dashboard/gestao/ocorrencias" element={<ManagementOccurrences />} />
        <Route path="/dashboard/gestao/frequencia" element={<ManagementAttendance />} />
        <Route path="/dashboard/gestao/boletins" element={<ManagementReportCards />} />
        <Route path="/dashboard/gestao/relatorio-ocorrencias" element={<ManagementOccurrenceReports />} />
        <Route path="/dashboard/gestao/relatorios" element={<ManagementReports />} />
        <Route path="/dashboard/gestao/conselho" element={<ManagementClassCouncil />} />
      </Routes>
    </Router>
  );
}
