'use client';
import { useRouter } from 'next/navigation';
import VerifiedScene from './VerifiedScene';

// Shown after a Google sign-in (the server redirects here), then continues to the user's home page.
export default function WelcomeScene({ name, home }) {
  const router = useRouter();
  return <VerifiedScene name={name} onDone={() => router.replace(home)} />;
}
