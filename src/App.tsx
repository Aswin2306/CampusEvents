
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'

import Home from './pages/Home'
import Login from './pages/Login'
import Signup from './pages/Signup'
import StudentDashboard from './pages/StudentDashboard'
import StudentEvents from './pages/StudentEvents'
import OrganizerDashboard from './pages/OrganizerDashboard'
import CreateEvent from './pages/CreateEvent'
import EventParticipants from './pages/EventParticipants'
import MyRegistrations from './pages/MyRegistrations'
import StudentEventDetails from './pages/StudentEventDetails'
import StudentCalendar from './pages/StudentCalendar'
import FacultyDashboard from './pages/FacultyDashboard'
import AdminDashboard from './pages/AdminDashboard'
import Notifications from './pages/Notifications'

import ProtectedRoute from './components/ProtectedRoute'
import RoleProtectedRoute from './components/RoleProtectedRoute'

import AdminUsers from './pages/AdminUsers'
import AdminEvents from './pages/AdminEvents'
import AdminRegistrations from './pages/AdminRegistrations'

function App() {
  return (
    <BrowserRouter>
      <Routes>
        {/* Public pages */}
        <Route path="/" element={<Home />} />
        <Route path="/login" element={<Login />} />
        <Route path="/signup" element={<Signup />} />

        {/* Shared notifications page */}
        <Route
          path="/notifications"
          element={
            <RoleProtectedRoute
              allowedRoles={['student', 'organizer', 'faculty', 'admin']}
            >
              <Notifications />
            </RoleProtectedRoute>
          }
        />

        {/* Student portal */}
        <Route
          path="/student"
          element={
            <ProtectedRoute>
              <StudentDashboard />
            </ProtectedRoute>
          }
        />

        <Route
          path="/student/events"
          element={
            <RoleProtectedRoute allowedRoles={['student']}>
              <StudentEvents />
            </RoleProtectedRoute>
          }
        />

        <Route
          path="/student/events/:id"
          element={
            <RoleProtectedRoute allowedRoles={['student']}>
              <StudentEventDetails />
            </RoleProtectedRoute>
          }
        />

        <Route
          path="/student/registrations"
          element={
            <RoleProtectedRoute allowedRoles={['student']}>
              <MyRegistrations />
            </RoleProtectedRoute>
          }
        />

        <Route
          path="/student/calendar"
          element={
            <RoleProtectedRoute allowedRoles={['student']}>
              <StudentCalendar />
            </RoleProtectedRoute>
          }
        />

        {/* Organizer portal */}
        <Route
          path="/organizer"
          element={
            <RoleProtectedRoute allowedRoles={['organizer']}>
              <OrganizerDashboard />
            </RoleProtectedRoute>
          }
        />

        <Route
          path="/organizer/create"
          element={
            <RoleProtectedRoute allowedRoles={['organizer']}>
              <CreateEvent />
            </RoleProtectedRoute>
          }
        />

        <Route
          path="/organizer/edit/:id"
          element={
            <RoleProtectedRoute allowedRoles={['organizer']}>
              <CreateEvent />
            </RoleProtectedRoute>
          }
        />

        <Route
          path="/organizer/event/:id/participants"
          element={
            <RoleProtectedRoute allowedRoles={['organizer']}>
              <EventParticipants />
            </RoleProtectedRoute>
          }
        />

        {/* Faculty portal */}
        <Route
          path="/faculty"
          element={
            <RoleProtectedRoute allowedRoles={['faculty', 'admin']}>
              <FacultyDashboard />
            </RoleProtectedRoute>
          }
        />

        {/* Admin portal */}
        <Route
          path="/admin"
          element={
            <RoleProtectedRoute allowedRoles={['admin']}>
              <AdminDashboard />
            </RoleProtectedRoute>
          }
        />

        <Route
          path="/admin/users"
          element={
            <RoleProtectedRoute allowedRoles={['admin']}>
              <AdminUsers />
            </RoleProtectedRoute>
          }
        />

        <Route
          path="/admin/events"
          element={
            <RoleProtectedRoute allowedRoles={['admin']}>
              <AdminEvents />
            </RoleProtectedRoute>
          }
        />

        <Route
          path="/admin/registrations"
          element={
            <RoleProtectedRoute allowedRoles={['admin']}>
              <AdminRegistrations />
            </RoleProtectedRoute>
          }
        />

        {/* Fallback */}
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  )
}

export default App
