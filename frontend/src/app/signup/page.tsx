import { Suspense } from 'react';
import { AuthForm } from '@/components/auth/AuthForm';
import { LoadingState } from '@/components/ui/StateBanner';

export default function SignupPage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-md px-4 py-16">
          <LoadingState label="Loading signup..." />
        </div>
      }
    >
      <AuthForm mode="signup" />
    </Suspense>
  );
}
