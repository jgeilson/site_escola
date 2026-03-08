import { useNavigate } from 'react-router-dom';
import LoginTemplate from '../components/LoginTemplate';

export default function TeacherArea() {
  const navigate = useNavigate();

  const handleLogin = () => {
    navigate('/dashboard/docente');
  };

  return (
    <LoginTemplate
      title="Portal do Docente"
      subtitle="Gerencie suas turmas, diários e planos de aula."
      role="docente"
      onLogin={handleLogin}
      image="https://lh3.googleusercontent.com/aida-public/AB6AXuAa3Azr8CrEvdFBhirtVfO7IoV8PclGNdaylaN3FEBtYItObeagrbH2p7SmIh6wXNNK_Ylt3Me2wdMXOpnbYaip9EKv5cJ2HujYsISiFNTbmzZf3XgShqUYOqpu5Nnu-VMZFBLCt-LJFoYRdaSqrYX_vC9Io-dz_-3C1_ZLdBLoy8bUuP17F_bCbG3NcwpMfapryuSJmnWb8PIHA33DG5Z8GDScM9MmMK-G_FVri8_cG9ZS4DO_uVjVQN7pms2DLVEZMec2Jxw1GLY"
    />
  );
}
