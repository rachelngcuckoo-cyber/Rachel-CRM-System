import { useState } from 'react';
import type { FormEvent } from 'react';
import { supabase } from '../supabase';

const hepiImage = new URL(
  '../assets/images/hepi-mascot.webp',
  import.meta.url
).href;

const cuckooLogo = new URL(
  '../assets/images/cuckoo-logo.webp',
  import.meta.url
).href;

export default function LoginPage() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  const handleLogin = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      const { error } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
      });

      if (error) {
        setError('Unable to sign in. Please check your email and password.');
      }
    } catch {
      setError('Connection failed. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-[#F5F5F5] p-5 font-[Arial]">

      <div className="w-full max-w-[420px] overflow-hidden rounded-2xl bg-white shadow-xl">

        <div className="bg-[#79121C] px-8 py-7 text-center text-white">

          <img
            src={cuckooLogo}
            alt="CUCKOO"
            className="mx-auto w-[210px] object-contain"
            style={{ filter: 'brightness(0) invert(1)' }}
          />

          <h1 className="text-2xl font-bold tracking-[4px]">
            CRM
          </h1>

        </div>

        <form onSubmit={handleLogin} className="space-y-5 px-8 pb-8 pt-6">

          <div className="text-center">

            <img
              src={hepiImage}
              alt="HEPI"
              className="mx-auto mb-4 h-[115px] w-[115px] object-contain"
            />

            <h2 className="text-xl font-bold text-[#79121C]">
              Welcome Back
            </h2>

            <p className="mt-2 text-sm text-gray-500">
              Sign in to your CRM account
            </p>

          </div>

          <div>

            <label
              htmlFor="email"
              className="mb-2 block text-sm font-semibold text-gray-700"
            >
              Email Address
            </label>

            <input
              id="email"
              type="email"
              autoComplete="username"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="Enter your email"
              required
              className="w-full rounded-lg border border-gray-300 px-4 py-3 outline-none focus:border-[#79121C]"
            />

          </div>

          <div>

            <label
              htmlFor="password"
              className="mb-2 block text-sm font-semibold text-gray-700"
            >
              Password
            </label>

            <div className="relative">

              <input
                id="password"
                type={showPassword ? 'text' : 'password'}
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter your password"
                required
                className="w-full rounded-lg border border-gray-300 px-4 py-3 pr-16 outline-none focus:border-[#79121C]"
              />

              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute right-4 top-3 text-sm text-[#79121C]"
              >
                {showPassword ? 'Hide' : 'Show'}
              </button>

            </div>

          </div>

          {error && (
            <div
              role="alert"
              className="rounded-lg bg-red-50 p-3 text-sm text-red-700"
            >
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-lg bg-[#79121C] py-3 font-bold text-white transition hover:bg-[#641018] disabled:opacity-50"
          >
            {loading ? 'Signing In...' : 'Sign In'}
          </button>

          <p className="pt-2 text-center text-xs text-gray-500">
            Authorized Users Only
          </p>

        </form>

      </div>

    </div>
  );
}