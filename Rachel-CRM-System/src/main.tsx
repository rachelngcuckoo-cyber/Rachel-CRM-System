import { useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import type { Session } from '@supabase/supabase-js';
import { supabase } from './supabase';
import App from './App.tsx';
import LoginPage from './components/LoginPage';
import './index.css';

function AuthGate() {
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const { data: { subscription } } =
      supabase.auth.onAuthStateChange((_event, session) => {
        setSession(session);
        setLoading(false);
      });

    return () => subscription.unsubscribe();
  }, []);

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#F5F5F5]">
        <div className="text-center font-[Arial]">
          <h1 className="text-2xl font-bold text-[#79121C]">
            CUCKOO CRM
          </h1>
          <p className="mt-3 text-gray-500">
            Loading...
          </p>
        </div>
      </div>
    );
  }

  if (!session) {
    return <LoginPage />;
  }

  return <App key={session.user.id} userId={session.user.id} />;
}

createRoot(document.getElementById('root')!).render(
  <AuthGate />
);