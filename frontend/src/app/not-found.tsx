import Link from 'next/link';

export default function NotFound() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-gray-950 text-white">
      <div className="text-center space-y-6 p-8">
        <div className="text-6xl font-bold text-gray-600">404</div>
        <h1 className="text-2xl font-semibold">Page not found</h1>
        <p className="text-gray-400 max-w-md mx-auto">
          The page you are looking for does not exist or has been moved.
        </p>
        <Link
          href="/"
          className="inline-block px-6 py-3 bg-cyan-600 hover:bg-cyan-500 rounded-lg font-medium transition-colors"
        >
          Go home
        </Link>
      </div>
    </div>
  );
}
