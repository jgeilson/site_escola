import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import LoginTemplate from '../components/LoginTemplate';

export default function TeacherArea() {
  const navigate = useNavigate();
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleLogin = async (username: string, password: string) => {
    setIsLoading(true);
    setError(null);
    try {
      const response = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, password, role: 'docente' }),
      });

      let data;
      const contentType = response.headers.get('content-type');
      if (contentType && contentType.includes('application/json')) {
        data = await response.json();
      } else {
        const text = await response.text();
        console.error('Non-JSON response:', text, 'Status:', response.status);
        if (response.status === 403) {
          setError('Acesso não autorizado.');
        } else {
          setError(`Erro do servidor (${response.status}). Tente novamente mais tarde.`);
        }
        return;
      }

      if (response.ok && data.success) {
        sessionStorage.setItem('user', JSON.stringify(data.user));
        navigate('/dashboard/docente');
      } else {
        // Specifically handle 403 if it came as JSON
        if (response.status === 403) {
          setError('Acesso não autorizado.');
        } else {
          setError(data.error || 'Falha na autenticação');
        }
      }
    } catch (err: any) {
      console.error('Login connection error:', err);
      setError(`Erro de conexão: ${err.message || 'Verifique sua internet'}`);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <LoginTemplate
      title="Portal do Docente"
      subtitle="Gerencie suas turmas, diários e planos de aula."
      role="docente"
      onLogin={handleLogin}
      isLoading={isLoading}
      error={error}
      image="https://lh3.googleusercontent.com/aida-public/AB6AXuAa3Azr8CrEvdFBhirtVfO7IoV8PclGNdaylaN3FEBtYItObeagrbH2p7SmIh6wXNNK_Ylt3Me2wdMXOpnbYaip9EKv5cJ2HujYsISiFNTbmzZf3XgShqUYOqpu5Nnu-VMZFBLCt-LJFoYRdaSqrYX_vC9Io-dz_-3C1_ZLdBLoy8bUuP17F_bCbG3NcwpMfapryuSJmnWb8PIHA33DG5Z8GDScM9MmMK-G_FVri8_cG9ZS4DO_uVjVQN7pms2DLVEZMec2Jxw1GLY"
    />
  );
}
