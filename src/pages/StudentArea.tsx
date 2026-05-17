import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import LoginTemplate from '../components/LoginTemplate';

export default function StudentArea() {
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
        body: JSON.stringify({ username, password, role: 'estudante' }),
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
        navigate('/dashboard/estudante');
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
      title="Portal do Aluno"
      subtitle="Acesse suas notas, faltas e materiais de aula."
      role="estudante"
      onLogin={handleLogin}
      isLoading={isLoading}
      error={error}
      hideSignup={true}
      image="https://lh3.googleusercontent.com/aida-public/AB6AXuBWMsmpb2OkpwUDtwBOUl844aEmZsbP-zVuFvgEUmBFOU20NhBBOtBxza-f5LB80yfeyS6LZkd3Wb-1C0YeYLNA1OPZZM5Phlz3dX_eSn-C-bmeVlLbNS9mTYDWbMffU519BC0iSXcDA3B4oq4jM_qEalEjiModjVOad3miFy7UcTcjKyigz19Tcrdu_eVQr6y839-wUuU0HpPNJYsmiCgbiKXcmdzNAOWFbNh71Y3aCaAlb3lqU50GLBgdut1Xk_YhE98BMqgaXkM"
    />
  );
}
