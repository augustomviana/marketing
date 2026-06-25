// src/components/Header.tsx
import React from 'react';
import { useNavigate } from 'react-router-dom';
import { logout } from '../services/authFrontendService';  // ✅ Caminho correto

const Header: React.FC = () => {
  const navigate = useNavigate();

  const handleLogout = async () => {
    try {
      await logout();  // Faz logout e limpa o token
      navigate('/login');  // Redireciona o usuário para o login
    } catch (error) {
      console.error('Erro ao fazer logout:', error);
      navigate('/login');  // Mesmo com erro, força logout local
    }
  };

  return (
    <header style={{ padding: '10px', backgroundColor: '#f1f1f1', display: 'flex', justifyContent: 'flex-end' }}>
      <button onClick={handleLogout} style={{ padding: '8px 16px', cursor: 'pointer' }}>
        Logout
      </button>
    </header>
  );
};

export default Header;
