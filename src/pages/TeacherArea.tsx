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
      try {
        data = await response.json();
      } catch (e) {
        throw new Error('O servidor não retornou um JSON válido.');
      }

      if (response.ok && data.success) {
        localStorage.setItem('user', JSON.stringify(data.user));
        navigate('/dashboard/docente');
      } else {
        setError(data.error || 'Falha na autenticação');
      }
    } catch (err: any) {
      console.error('Login connection error:', err);
      const errorMessage = err.message || 'Erro desconhecido';
      setError(`Erro ao conectar com o servidor: ${errorMessage}. Verifique as variáveis no painel da Vercel.`);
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
