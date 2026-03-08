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
      try {
        data = await response.json();
      } catch (e) {
        throw new Error('O servidor não retornou um JSON válido.');
      }

      if (response.ok && data.success) {
        // Store user info in localStorage for the session
        localStorage.setItem('user', JSON.stringify(data.user));
        navigate('/dashboard/gestao');
      } else {
        setError(data.error || 'Falha na autenticação');
      }
    } catch (err: any) {
      console.error('Login connection error:', err);
      const errorMessage = err.message || 'Erro desconhecido';
      setError(`Erro ao conectar com o servidor: ${errorMessage}. Verifique se as variáveis de ambiente estão configuradas no painel da Vercel.`);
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
