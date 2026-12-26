import fsPromises from 'node:fs/promises';

/**
 * Some sandboxed file systems (not Vercel) intermittently fail directory reads with EAGAIN.
 * Next's app-route scanner swallows that error as "empty folder", so pages randomly vanish
 * ("Can't resolve private-next-app-dir/..."). Read directories eagerly with a short retry.
 */
function withEagainRetry(fn) {
  return async (...args) => {
    for (let attempt = 0; ; attempt++) {
      try {
        return await fn(...args);
      } catch (err) {
        if (err?.code !== 'EAGAIN' || attempt >= 20) throw err;
        await new Promise((r) => setTimeout(r, 20 * (attempt + 1)));
      }
    }
  };
}

if (!process.env.VERCEL && !fsPromises.opendir.__eagainRetry) {
  const readdir = withEagainRetry(fsPromises.readdir.bind(fsPromises));
  const opendir = async (path) => {
    const entries = await readdir(path, { withFileTypes: true });
    let index = 0;
    const dir = {
      path: String(path),
      read: async () => entries[index++] ?? null,
      close: async () => {},
      async *[Symbol.asyncIterator]() {
        while (index < entries.length) yield entries[index++];
      },
    };
    return dir;
  };
  opendir.__eagainRetry = true;
  fsPromises.opendir = opendir;
}

/** @type {import('next').NextConfig} */
const nextConfig = {
  serverExternalPackages: ['@electric-sql/pglite'],
  allowedDevOrigins: ['*.e2b.app'],
  async headers() {
    return [
      {
        source: '/:path*',
        headers: [
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
          { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=(), payment=(), usb=()' },
        ],
      },
    ];
  },
};

export default nextConfig;
