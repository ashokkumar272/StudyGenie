import { useContext, useEffect } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { AuthContext } from '../context/authContext';
import { ChatContext } from '../context/chatContext';

const Home = () => {
  const { isAuthenticated } = useContext(AuthContext);
  const { currentSessionId, startNewSession } = useContext(ChatContext);
  const navigate = useNavigate();

  useEffect(() => {
    if (isAuthenticated) {
      if (currentSessionId) {
        navigate(`/chat/${currentSessionId}`, { replace: true });
      } else {
        const newSessionId = startNewSession();
        if (newSessionId) {
          navigate(`/chat/${newSessionId}`, { replace: true });
        } else {
          navigate('/chat', { replace: true });
        }
      }
    }
  }, [isAuthenticated, currentSessionId, navigate, startNewSession]);

  if (!isAuthenticated) {
    return <Navigate to="/" replace />;
  }

  return null;
};

export default Home;
