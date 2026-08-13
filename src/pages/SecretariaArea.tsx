import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import LoginTemplate from '../components/LoginTemplate';

export default function SecretariaArea() {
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
        body: JSON.stringify({ username, password, role: 'secretaria' }),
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
        // Store user info in sessionStorage for the session
        sessionStorage.setItem('user', JSON.stringify(data.user));
        navigate('/dashboard/secretaria/frequencia');
      } else {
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
      title="Portal da Secretaria"
      subtitle="Acesso funcionários da secretaria."
      role="secretaria"
      onLogin={handleLogin}
      isLoading={isLoading}
      error={error}
      image="https://images.unsplash.com/photo-1573164713714-d95e436ab8d6?q=80&w=600&auto=format&fit=crop"
    />
  );
}
