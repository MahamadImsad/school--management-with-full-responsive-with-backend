import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import Login from './pages/Login';
import Signup from './pages/Signup';
import Dashboard from './pages/Dashboard';
import Billing from './pages/Billing';
import AddStudent from './pages/AddStudent';
import ClassResults from './pages/ClassResults';
import Layout from './components/Layout';
import ProtectedRoute from './components/ProtectedRoute';
import SchoolSettings from './pages/SchoolSettings'; // Imported here

function App() {
  return (
    <BrowserRouter>
      <Routes>
        {/* Public Routes */}
        <Route path="/login" element={<Login />} />
        <Route path="/signup" element={<Signup />} />

        {/* Protected Routes (Inside Sidebar Layout) */}
        <Route path="/" element={
          <ProtectedRoute>
            <Layout />
          </ProtectedRoute>
        }>
          <Route index element={<Dashboard />} />
          <Route path="billing" element={<Billing />} />
          <Route path="admission" element={<AddStudent />} />
          <Route path="results" element={<ClassResults />} />
          
          {/* --- ADDED SETTINGS ROUTE HERE --- */}
          <Route path="settings" element={<SchoolSettings />} />
          
          {/* Catch-all redirect */}
          <Route path="*" element={<Navigate to="/" replace />} />
        </Route>
      </Routes>
    </BrowserRouter>
  );
}

export default App;