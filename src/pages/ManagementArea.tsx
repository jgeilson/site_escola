import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import LoginTemplate from '../components/LoginTemplate';

export default function ManagementArea() {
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
        body: JSON.stringify({ username, password, role: 'gestao' }),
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
        navigate('/dashboard/gestao');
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
      title="Gestão Administrativa"
      subtitle="Acesso restrito para coordenação e diretoria."
      role="gestao"
      onLogin={handleLogin}
      isLoading={isLoading}
      error={error}
      image="https://lh3.googleusercontent.com/aida-public/AB6AXuAKXYaQaq6l37-VaEc6gUpqmrYlYpMsZS6eGDgXXMdcopG8ZCywmBFRMuJwYpaGkfmLQgmGXSpS7DKEdagszvSYUgTpdCIf0_4QpLTfMGXPLgtkUtVIQkZORc9ew_MOVvVNZdBtyuvvphuHM2UEwTphyminLcKqwpy0KEZ3-DSE_7T9-iMQxHIX5Xkyt6uGG_skjSO6F5nco0APRXpk_zUVVOrcR5MSGPiw4ZyCRqL12uMwJE1XqBcpQBEFhYfiBV90yw7BWUKkXhE"
    />
  );
}
