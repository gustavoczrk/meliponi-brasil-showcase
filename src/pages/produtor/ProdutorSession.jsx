import { Fragment } from 'react';
import { Outlet } from 'react-router-dom';
import { useAuth } from '../../hooks/useAuth';

// A changed identity must not inherit a form, camera or open child QR.
// Durable queues/receipts remain in the existing user-scoped storage.
export default function ProdutorSession() {
  const { user } = useAuth();
  return <Fragment key={user?.id || 'no-user'}><Outlet /></Fragment>;
}
