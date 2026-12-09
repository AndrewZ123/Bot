import Link from 'next/link';

export default function NotFound() {
  return (
    <main className="min-h-dvh flex flex-col items-center justify-center px-6 text-center bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest text-light-on-surface dark:text-dark-on-surface">
      <h1 className="text-[24px] font-semibold tracking-tight mb-2">Page not found</h1>
      <p className="text-[14px] text-light-on-surface-variant dark:text-dark-on-surface-variant mb-6">
        The requested route does not exist in Hermes Companion.
      </p>
      <Link
        href="/"
        className="px-4 py-2 rounded-full bg-light-primary-container text-white text-[13px] font-medium hover:bg-light-primary transition-colors"
      >
        Return to workspace
      </Link>
    </main>
  );
}
