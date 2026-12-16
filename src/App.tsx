import { HashRouter, Route, Routes, Navigate } from 'react-router-dom';
import { AuthProvider } from './lib/auth';
import { UiProvider } from './lib/ui';
import { Layout, Guard } from './components/Layout';
import Home from './pages/Home';
import Login from './pages/Login';
import Signup from './pages/Signup';
import Reset from './pages/Reset';
import Univ from './pages/Univ';
import MyGrades from './pages/MyGrades';
import Record from './pages/Record';
import Strategy from './pages/Strategy';
import Students from './pages/Students';
import Admin from './pages/admin/Admin';
import Account from './pages/Account';

// GitHub Pages는 서버 라우팅이 없어서 HashRouter(#/univ) 사용
export default function App() {
  return (
    <HashRouter>
      <AuthProvider>
        <UiProvider>
          <Layout>
            <Routes>
              <Route path="/" element={<Home />} />
              <Route path="/login" element={<Login />} />
              <Route path="/signup" element={<Signup />} />
              <Route path="/reset" element={<Reset />} />
              <Route path="/grades" element={<Guard need="member"><MyGrades /></Guard>} />
              <Route path="/univ" element={<Guard need="member"><Univ /></Guard>} />
              <Route path="/record" element={<Guard need="member"><Record /></Guard>} />
              <Route path="/strategy" element={<Guard need="member"><Strategy /></Guard>} />
              <Route path="/students" element={<Guard need="teacher"><Students /></Guard>} />
              <Route path="/account" element={<Guard need="member"><Account /></Guard>} />
              <Route path="/admin/*" element={<Guard need="admin"><Admin /></Guard>} />
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </Layout>
        </UiProvider>
      </AuthProvider>
    </HashRouter>
  );
}
