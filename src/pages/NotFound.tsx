import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import { NotFoundPage } from '@/components/states/ErrorBoundary';

const NotFound = () => {
  const location = useLocation();

  useEffect(() => {
    console.error('404 Error: User attempted to access non-existent route:', location.pathname);
  }, [location.pathname]);

  return <NotFoundPage blocksPrerender={false} />;
};

export default NotFound;
