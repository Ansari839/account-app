import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { AuthUtils } from '@/lib/auth-utils';

export default async function Home() {
  const cookieStore = await cookies();
  const sessionCookie = cookieStore.get('__session')?.value;
  if (sessionCookie) {
    const payload = await AuthUtils.verifyToken(sessionCookie);
    if (payload) {
      redirect('/finance/dashboard');
    }
  }
  redirect('/auth/login');
}
