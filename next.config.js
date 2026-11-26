/** @type {import('next').NextConfig} */

const securityHeaders = [
  {
    key: 'X-Content-Type-Options',
    value: 'nosniff',
  },
  {
    key: 'X-Frame-Options',
    value: 'DENY',
  },
  {
    key: 'X-XSS-Protection',
    value: '1; mode=block',
  },
  {
    key: 'Referrer-Policy',
    value: 'strict-origin-when-cross-origin',
  },
  {
    key: 'Permissions-Policy',
    value: 'geolocation=(), microphone=(), camera=()',
  },
  {
    key: 'Content-Security-Policy',
    value: [
      "default-src 'self'",
      // Next.js requires 'unsafe-inline' for its hydration scripts and the theme init script.
      // 'unsafe-eval' is only added in development (React needs it for call-stack reconstruction).
      `script-src 'self' 'unsafe-inline'${process.env.NODE_ENV === 'development' ? " 'unsafe-eval'" : ''} https://*.clerk.accounts.dev https://*.clerk.com https://challenges.cloudflare.com`,
      // Tailwind / CSS-in-JS inline styles
      "style-src 'self' 'unsafe-inline'",
      // DiceBear avatars; Clerk avatar CDN; data: for inline SVGs; blob: for generated content
      "img-src 'self' data: blob: https://api.dicebear.com https://img.clerk.com",
      "font-src 'self'",
      // Clerk API + hosted auth flows + telemetry + Turnstile CAPTCHA
      "connect-src 'self' https://*.clerk.accounts.dev https://*.clerk.com wss://*.clerk.accounts.dev https://clerk-telemetry.com https://challenges.cloudflare.com",
      // Clerk hosted sign-in/sign-up iframes
      "frame-src 'self' https://*.clerk.accounts.dev https://*.clerk.com https://challenges.cloudflare.com",
      // Service worker registration
      "worker-src 'self' blob:",
      "object-src 'none'",
      "base-uri 'self'",
      "form-action 'self'",
      "frame-ancestors 'none'",
    ].join('; '),
  },
];

const nextConfig = {
  experimental: {
    optimizeCss: true,
  },
  images: {
    remotePatterns: [
      {
        protocol: 'https',
        hostname: 'api.dicebear.com',
      },
    ],
  },
  async headers() {
    return [
      {
        source: '/(.*)',
        headers: securityHeaders,
      },
    ];
  },
  ...(process.env.E2E_MODE
    ? {
      webpack: (config) => {
        config.devtool = 'source-map';
        config.optimization = {
          ...config.optimization,
          minimize: false,
        };

        return config;
      },
    }
    : {}),
};

module.exports = nextConfig;
